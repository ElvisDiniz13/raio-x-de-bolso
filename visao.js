// Detecção: mãos, corpo, rosto e animais (MediaPipe, tudo no aparelho).

const ANIMAIS = { bird: 'Ave', cat: 'Gato', dog: 'Cachorro', horse: 'Cavalo', sheep: 'Ovelha', cow: 'Vaca', elephant: 'Elefante', bear: 'Urso', zebra: 'Zebra', giraffe: 'Girafa' };
// Modelos do MediaPipe, baixados dos endereços oficiais na primeira vez.
const MODELOS = 'https://storage.googleapis.com/mediapipe-models/';
const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm/vision_wasm_internal.wasm';

const VOC_ANIMAL = new Set([3, 8, 10, 12, 13, 17]), VOC_NOME = { 3: 'bird', 8: 'cat', 10: 'cow', 12: 'dog', 13: 'horse', 17: 'sheep' };

// Acompanha detecções entre quadros: suaviza o tremor e faz aparecer/sumir aos poucos.
class Trilha {
  constructor(raio, vida) { this.raio = raio; this.vida = vida; this.itens = []; }
  receber(dets, agora) {
    const livres = new Set(this.itens);
    for (const d of dets) {
      let m = null, md = this.raio;
      for (const i of livres) { if (i.tipo !== d.tipo) continue; const q = Math.hypot(i.alvo[0][0] - d.pts[0][0], i.alvo[0][1] - d.pts[0][1]); if (q < md) { md = q; m = i; } }
      if (m) { livres.delete(m); m.alvo = d.pts; m.visto = agora; m.extra = d.extra; }
      else this.itens.push({ tipo: d.tipo, alvo: d.pts, pts: d.pts.map(p => p.slice()), visto: agora, a: 0, extra: d.extra });
    }
  }
  passo(agora, dt, ref, minimo) { // minimo: aparelho lento espera mais pela próxima detecção
    const vida = Math.max(this.vida, minimo);
    for (const i of this.itens) {
      const vivo = agora - i.visto < vida;
      i.a = clamp(i.a + (vivo ? dt * 6 : -dt * 5), 0, 1);
      // parado: filtra bastante; movimento rápido: segue de perto
      const d = Math.hypot(i.alvo[0][0] - i.pts[0][0], i.alvo[0][1] - i.pts[0][1]) / ref;
      const k = 1 - Math.pow(1 - clamp(.3 + d * 14, .3, .92), dt * 60);
      i.pts.forEach((p, n) => { const q = i.alvo[n]; for (let j = 0; j < p.length; j++) p[j] += (q[j] - p[j]) * k; });
    }
    this.itens = this.itens.filter(i => i.a > 0 || agora - i.visto < vida);
  }
  limpar() { this.itens = []; }
}

const visao = {
  pronto: false, vez: 0, geracao: 0, ultObj: 0, tempos: {},
  maos: new Trilha(.3, 300), corpos: new Trilha(.4, 550), rostos: new Trilha(.25, 450), bichos: new Trilha(.45, 1700),
  mascara: document.createElement('canvas'), temMascara: 0,

  async carregar(avisar) {
    if (this.pronto) return;
    return this.carga ??= (async () => {
      const arq = { hand: [MODELOS + 'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', 7819105], pose: [MODELOS + 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', 5777746], face: [MODELOS + 'face_landmarker/face_landmarker/float16/1/face_landmarker.task', 3758596], obj: [MODELOS + 'object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite', 7254339], seg: [MODELOS + 'image_segmenter/deeplab_v3/float32/1/deeplab_v3.tflite', 2780176], wasm: [WASM, 9574032] };
      const total = Object.values(arq).reduce((s, a) => s + a[1], 0), dados = {}; let lido = 0;
      await Promise.all(Object.entries(arq).map(async ([k, [url]]) => {
        const r = await fetch(url); if (!r.ok) throw new Error('Arquivo não carregou: ' + url);
        const partes = [], rd = r.body.getReader();
        for (;;) { const { done, value } = await rd.read(); if (done) break; partes.push(value); lido += value.length; avisar(Math.min(1, lido / total), lido, total); }
        dados[k] = new Uint8Array(await new Blob(partes).arrayBuffer());
      }));
      avisar(1, total, total);
      const base = new URL('.', document.baseURI).href;
      const abrir = async (...ks) => {
        const w = new Worker('olheiro.js');
        await new Promise((ok, no) => {
          w.onerror = e => no(new Error(e.message || 'O detector não iniciou'));
          w.onmessage = ({ data: m }) => { if (m.erro) no(new Error(m.erro)); else { Object.assign(this.tempos, m.modo); ok(); } };
          w.postMessage({ criar: Object.fromEntries(ks.map(k => [k, dados[k]])), base, wasm: WASM });
        });
        const o = { w, livre: true }; w.onmessage = ({ data: m }) => { o.livre = true; if (m.erro) console.warn(m.tarefa, m.erro); else if (m.vez === this.geracao) this.receber(m.tarefa, m.r); };
        return o;
      };
      [this.wMao, this.wCorpo, this.wCena] = await Promise.all([abrir('hand'), abrir('pose', 'face'), abrir('obj', 'seg')]);
      this.pronto = true;
    })().catch(e => { this.carga = null; throw e; });
  },

  limpar() {
    for (const k of ['maos', 'corpos', 'rostos', 'bichos']) this[k].limpar();
    this.temMascara = 0; this.ultObj = 0; this.caixas = null; this.bichoMasc = null; this.geracao++;
    if (this.pronto) for (const o of [this.wMao, this.wCorpo]) o.w.postMessage({ zerar: true });
  },

  // Manda um quadro novo para cada processo que estiver livre.
  detectar(det, mini, W, H, agora) {
    if (!this.pronto) return;
    this.dim = { W, H, R: Math.max(W, H) };
    const enviar = async (o, tarefa, c) => { o.livre = false; const im = await createImageBitmap(c); o.w.postMessage({ tarefa, im, vez: this.geracao }, [im]); };
    if (this.wMao.livre) enviar(this.wMao, 'hand', det);
    if (this.wCorpo.livre) { const face = this.vez++ % 2; enviar(this.wCorpo, face ? 'face' : 'pose', face ? det : mini); }
    if (this.wCena.livre) {
      if (this.caixas?.length) enviar(this.wCena, 'seg', mini);
      else if (agora - this.ultObj > 600) { this.ultObj = agora; enviar(this.wCena, 'obj', det); }
    }
  },

  receber(tarefa, r) {
    const { W, H, R } = this.dim, agora = performance.now(), norm = pts => pts.map(p => [p.x * W / R, p.y * H / R, (p.z || 0) * W / R]);
    if (tarefa === 'hand') this.maos.receber(r.pts.map((l, i) => ({ tipo: 'm', pts: norm(l), extra: r.lado[i] })), agora);
    else if (tarefa === 'face') this.rostos.receber(r.pts.map(l => ({ tipo: 'f', pts: norm(l) })), agora);
    else if (tarefa === 'pose') {
      this.corpos.receber(r.pts.map(l => ({ tipo: 'p', pts: norm(l), extra: l.map(p => (p.x < -.15 || p.x > 1.15 || p.y < -.2 || p.y > 1.5 ? .2 : p.visibility)) })), agora);
      if (r.masc) { const c = this.mascara, m = r.masc; c.width = m.w; c.height = m.h; c.getContext('2d').putImageData(new ImageData(m.px, m.w, m.h), 0, 0); this.temMascara = agora; }
    } else if (tarefa === 'obj') {
      const bichos = [], e = W / r.w / R;
      for (const { k, b, s } of r.dets) {
        const c = [b.originX * e, b.originY * e, b.width * e, b.height * e];
        if (ANIMAIS[k] && !bichos.some(o => sobrepoe(o.c, c) > .6)) bichos.push({ k, c, s });
      }
      this.caixas = bichos;
    } else if (tarefa === 'seg') {
      const cx = (this.caixas || []).filter(b => confirmado(r, b, W / R, H / R)); this.caixas = null;
      this.bichos.receber(cx.map(b => ({ tipo: 'b', pts: ajustarBicho(r.a, r.w, r.h, b.c, W / R, H / R, !/cat|dog|bear/.test(b.k)), extra: { k: especie(r, b, W / R, H / R), c: b.c } })), agora);
      this.bichoMasc = { ...r, t: agora };
    }
  }
};

function sobrepoe(a, b) { const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h / Math.min(a[2] * a[3], b[2] * b[3]) : 0; }

// Só aceita o bicho se o segundo modelo também vir um animal ali; evita que um objeto vire bicho.
// Elefante, urso, zebra e girafa ele não conhece: esses passam com nota alta.
function confirmado({ a, w, h }, { k, c, s }, fx, fy) {
  let n = 0, tot = 0;
  for (let y = Math.max(0, c[1] / fy * h | 0); y < Math.min(h, (c[1] + c[3]) / fy * h); y += 2) for (let x = Math.max(0, c[0] / fx * w | 0); x < Math.min(w, (c[0] + c[2]) / fx * w); x += 2) { tot++; if (VOC_ANIMAL.has(a[y * w + x])) n++; }
  return n > tot * .12 || (s > .65 && !Object.values(VOC_NOME).includes(k));
}

// Confere a espécie com o segundo modelo, que distingue melhor gato de cachorro.
function especie({ a, w, h }, { k, c }, fx, fy) {
  if (k !== 'cat' && k !== 'dog') return k;
  const n = {}; let tot = 0;
  for (let y = Math.max(0, c[1] / fy * h | 0); y < Math.min(h, (c[1] + c[3]) / fy * h); y += 2) for (let x = Math.max(0, c[0] / fx * w | 0); x < Math.min(w, (c[0] + c[2]) / fx * w); x += 2) { const q = VOC_NOME[a[y * w + x]]; if (q) { n[q] = (n[q] || 0) + 1; tot++; } }
  const m = Object.entries(n).sort((p, q) => q[1] - p[1])[0];
  return m && (m[0] === 'cat' || m[0] === 'dog') && m[1] > tot * .7 && tot > 20 ? m[0] : k;
}

// Encaixa um esqueleto de quadrúpede no recorte do animal.
// Entrada e saída em coordenadas normalizadas pelo maior lado da imagem.
function ajustarBicho(a, w, h, [bx, by, bw, bh], fx, fy, grande) {
  const gx = x => clamp(Math.round(x / fx * w), 0, w - 1), gy = y => clamp(Math.round(y / fy * h), 0, h - 1);
  const x0 = gx(bx), x1 = gx(bx + bw), y0 = gy(by), y1 = gy(by + bh), nx = Math.max(2, x1 - x0), ny = Math.max(2, y1 - y0);
  const on = (x, y) => VOC_ANIMAL.has(a[y * w + x]);
  const P = (x, y) => [x / w * fx, y / h * fy];
  let area = 0; const top = [], bot = [], cnt = [];
  for (let x = x0; x <= x1; x++) {
    let t = -1, b = -1, c = 0;
    for (let y = y0; y <= y1; y++) if (on(x, y)) { if (t < 0) t = y; b = y; c++; }
    top.push(t); bot.push(b); cnt.push(c); area += c;
  }
  const tem = area > nx * ny * .18, frente = bw < bh * (grande ? .6 : 1.02);
  const media = (x2, x3, y2, y3) => { let sx = 0, sy = 0, n = 0; for (let y = Math.floor(y2); y <= y3; y++) for (let x = Math.floor(x2); x <= x3; x++) if (on(x, y)) { sx += x; sy += y; n++; } return n > 2 ? [sx / n, sy / n, n] : null; };
  const dst = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  if (frente) {
    const m = tem && media(x0, x1, y0, y0 + ny * .26) || [x0 + nx / 2, y0 + ny * .17];
    const corpo = tem && media(x0, x1, y0 + ny * .5, y0 + ny * .85) || [x0 + nx / 2, y0 + ny * .65];
    const base = y0 + ny * .97, r = Math.min(bw * .3, bh * .17);
    const c = P(m[0], Math.max(m[1], y0 + ny * .16)), pe = P(lerp(m[0], corpo[0], .3), y0 + ny * .36), ce = P(lerp(m[0], corpo[0], .5), y0 + ny * .43), ga = P(corpo[0], y0 + ny * .8);
    return [c, pe, ce, ga, P(corpo[0] + nx * .38, y0 + ny * .93), P(corpo[0] - nx * .15, base), P(corpo[0] + nx * .13, base), P(corpo[0] - nx * .33, base), P(corpo[0] + nx * .33, base), [r, 1, 1, 0]];
  }
  const s = Math.max(1, Math.round(nx * .24)), midY = (y0 + y1) / 2; let e = 0, d = 0;
  for (let i = 0; i < s; i++) { const j = top.length - 1 - i; if (cnt[i]) e += cnt[i] + (midY - top[i]) * .9; if (cnt[j]) d += cnt[j] + (midY - top[j]) * .9; }
  const dir = d >= e ? 1 : -1, X = u => dir > 0 ? x1 - u * nx : x0 + u * nx; // u=0 no focinho, 1 na cauda
  const topo = (u, falta) => { const xs = [-.04, -.02, 0, .02, .04].map(q => top[clamp(Math.round(X(u + q)) - x0, 0, top.length - 1)]).filter(t => t >= 0).sort((a, b) => a - b); return tem && xs.length ? xs[xs.length >> 1] : y0 + ny * falta; };
  const faixa = [X(0), X(.27)].sort((a, b) => a - b), m = tem && media(faixa[0], faixa[1], y0, y0 + ny * .38) || [X(.13), y0 + ny * .22];
  const tc = topo(.36, .22), tg = topo(.8, .25), corpoH = ny * .5;
  const ce = P(X(.37), tc + corpoH * .16), ga = P(X(.82), tg + corpoH * .2);
  const pes = (u0, u1) => { const [q, z] = [X(u0), X(u1)].sort((a, b) => a - b), xs = []; let baixo = 0; const em = x => bot[clamp(x - x0, 0, bot.length - 1)]; for (let x = Math.floor(q); x <= z; x++) baixo = Math.max(baixo, em(x)); for (let x = Math.floor(q); x <= z; x++) if (em(x) > baixo - ny * .1) xs.push(x); return tem && xs.length > 2 ? [P(xs[Math.floor(xs.length * .2)], baixo - ny * .03), P(xs[Math.floor(xs.length * .8)], baixo - ny * .03)] : [P(lerp(q, z, .35), y1 - ny * .03), P(lerp(q, z, .65), y1 - ny * .03)]; };
  const g = []; for (let u = .45; u < .66; u += .02) { const i = clamp(Math.round(X(u)) - x0, 0, top.length - 1); if (top[i] >= 0) g.push(bot[i] - top[i]); } g.sort((a, b) => a - b);
  const grosso = (tem && g.length ? g[g.length >> 1] * .72 : ny * .36) / h * fy;
  const r = Math.min(bh * .19, bw * .115), c = P(m[0] - dir * nx * .02, m[1] - ny * .03);
  return [c, mix(c, ce, .55).slice(0, 2), ce, ga, P(X(1), topo(.96, .4) + ny * .08), ...pes(.2, .5), ...pes(.66, .98), [r, 0, dir, grosso]];
}
