// Junta tudo: fonte de imagem, laço de quadros e controles.
{
  const $ = i => document.getElementById(i);
  const palco = $('palco'), tela = $('tela'), video = $('video');
  const novo = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d', { willReadFrequently: false })]; };
  const [src, sx] = novo(), [det, dx] = novo(), [mini, mx] = novo(), [bor, bx] = novo(), [carne, fx] = novo(), [osso, ox] = novo(), [bicho, ax] = novo();
  const med = document.createElement('canvas'); med.width = med.height = 16; const medx = med.getContext('2d', { willReadFrequently: true });
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let filme = null;
  try { filme = criarFilme(tela); } catch (e) { console.error(e); }

  const est = { modo: 'demo', imagem: null, espelho: false, lado: 'environment', stream: null, estilo: 0, k: .45, lente: false, lx: .5, ly: .45, media: .5, desvio: .2, W: 0, H: 0, quadro: 0 };
  try { Object.assign(est, JSON.parse(localStorage.getItem('raiox') || '{}')); } catch {}
  const guardar = () => { try { localStorage.setItem('raiox', JSON.stringify({ estilo: est.estilo, k: est.k, lado: est.lado })); } catch {} };

  function medir() {
    const r = palco.getBoundingClientRect(); let a = r.width / Math.max(1, r.height);
    if (est.modo === 'arquivo') { const f = est.imagem || video, w = f.videoWidth || f.naturalWidth, h = f.videoHeight || f.naturalHeight; if (w) a = w / h; }
    const lado = est.modo === 'demo' ? 1100 : 960, W = Math.round(a >= 1 ? lado : lado * a), H = Math.round(a >= 1 ? lado / a : lado);
    if (W === est.W && H === est.H) return;
    est.W = W; est.H = H;
    const R = Math.max(W, H), pôr = (c, l) => { c.width = Math.max(2, Math.round(W * l / R)); c.height = Math.max(2, Math.round(H * l / R)); };
    tela.width = src.width = osso.width = W; tela.height = src.height = osso.height = H;
    pôr(det, 512); pôr(mini, 288); pôr(bor, 72); pôr(carne, 360); pôr(bicho, 256);
    visao.limpar();
  }
  new ResizeObserver(medir).observe(palco);

  function copiarFonte() {
    const f = est.imagem || video, w = f.videoWidth || f.naturalWidth, h = f.videoHeight || f.naturalHeight;
    if (!w || (!est.imagem && video.readyState < 2)) return false;
    const { W, H } = est, e = Math.max(W / w, H / h), a = w * e, b = h * e;
    sx.save(); if (est.espelho) { sx.translate(W, 0); sx.scale(-1, 1); }
    sx.drawImage(f, (W - a) / 2, (H - b) / 2, a, b); sx.restore();
    dx.drawImage(src, 0, 0, det.width, det.height); mx.drawImage(src, 0, 0, mini.width, mini.height); bx.drawImage(det, 0, 0, bor.width, bor.height);
    if (est.quadro % 12 === 0) {
      medx.drawImage(bor, 0, 0, 16, 16); const d = medx.getImageData(0, 0, 16, 16).data; let s = 0, q = 0;
      for (let i = 0; i < 1024; i += 4) { const l = (d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114) / 255; s += l; q += l * l; }
      s /= 256; est.media = lerp(est.media, s, .4); est.desvio = lerp(est.desvio, Math.max(.07, Math.sqrt(Math.max(0, q / 256 - s * s))), .4);
    }
    return true;
  }

  function letra(txt, x, y, s, al) { // marcador de chumbo, como nas radiografias
    ox.save(); ox.globalAlpha = al; ox.font = `700 ${s}px Barlow, sans-serif`; ox.textAlign = 'center'; ox.textBaseline = 'middle'; ox.fillStyle = '#fff';
    ox.fillText(txt, x, y); ox.lineWidth = s * .08; ox.strokeStyle = '#fff'; ox.beginPath(); ox.arc(x, y - s * .03, s * .75, 0, 6.3); ox.stroke(); ox.restore();
  }

  function desenhar(agora, t, dt) {
    const { W, H } = est, R = Math.max(W, H); est.fantasmas = 0;
    ox.clearRect(0, 0, W, H); lote.clear();
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, carne.width, carne.height); fx.setTransform(carne.width / W, 0, 0, carne.height / H, 0, 0);
    if (est.modo === 'demo') {
      const largo = W > H, S = largo ? H * .335 : Math.min(W * .47, H * .235), p = demoHand(largo ? W * .7 : W * .5, largo ? H * .79 : H * .52, S, calmo ? 0 : t);
      mao(fx, p, 1); letra('D', p[4][0] - S * .05, p[4][1] + S * .75, S * .16, .95);
      return;
    }
    const v = visao; for (const k of ['maos', 'corpos', 'rostos', 'bichos']) v[k].passo(agora, dt, 1, est.ritmo * 9);
    const P = i => i.pts.map(p => p.map(q => q * R));
    if (agora - v.temMascara < Math.max(450, est.ritmo * 9) && v.corpos.itens.length) fx.drawImage(v.mascara, 0, 0, W, H);
    if (v.bichos.itens.length && v.bichoMasc && agora - v.bichoMasc.t < 1600) {
      const m = v.bichoMasc;
      if (!m.feito) { bicho.width = m.w; bicho.height = m.h; const im = ax.createImageData(m.w, m.h); for (let i = 0; i < m.a.length; i++) if (VOC_ANIMAL.has(m.a[i])) { im.data.fill(255, i * 4, i * 4 + 3); im.data[i * 4 + 3] = 200; } ax.putImageData(im, 0, 0); m.feito = true; }
      fx.drawImage(bicho, 0, 0, W, H);
    }
    for (const b of v.bichos.itens) { const p = P(b); p[9] = [b.pts[9][0] * R, b.pts[9][1], b.pts[9][2], b.pts[9][3] * R]; animal(p, b.a, b.extra.k, b.extra.c.map(x => x * R)); }

    const maos = v.maos.itens.map(i => ({ i, p: P(i), cot: null })), corpos = v.corpos.itens.map(i => ({ i, p: P(i), v: i.extra, maos: {}, rosto: false }));
    for (const m of maos) {
      const S = len2(sub(m.p[9], m.p[0])) + len2(sub(m.p[5], m.p[17])); let melhor = S * .75;
      for (const c of corpos) for (const [w, e, l] of [[15, 13, 'e'], [16, 14, 'd']]) {
        const d = len2(sub(m.p[0], c.p[w])); if (d < melhor && !c.maos[l]) { melhor = d; m.dono = [c, e, l]; }
      }
      if (m.dono) { const [c, e, l] = m.dono; c.maos[l] = true; if (c.v[e] > .35) m.cot = c.p[e]; }
    }
    const rostos = v.rostos.itens.map(i => ({ i, p: P(i), nk: null }));
    for (const r of rostos) for (const c of corpos) if (len2(sub(r.p[1], c.p[0])) < len(sub(r.p[234], r.p[454])) * .8) { c.rosto = true; if (Math.min(c.v[11], c.v[12]) > .4) r.nk = neckOf(c.p); }
    // descarta corpo imaginado: mão grande demais para ele, ou é um bicho
    for (const c of corpos) {
      const U = Math.max(len2(sub(c.p[11], c.p[12])), len2(sub(neckOf(c.p), mix(c.p[23], c.p[24], .5))) * .5), n = c.i.pts[0];
      const enorme = maos.some(m => Math.max(len(sub(m.p[9], m.p[0])), len(sub(m.p[5], m.p[17])) * 1.4) > U * .62 && (m.dono?.[0] === c || !c.rosto));
      const bicho = !c.rosto && v.bichos.itens.some(b => { const q = b.extra.c; return b.a > .2 && n[0] > q[0] && n[0] < q[0] + q[2] && n[1] > q[1] && n[1] < q[1] + q[3]; });
      c.falso = enorme || bicho;
      if (c.falso) { est.fantasmas++; for (const m of maos) if (m.dono?.[0] === c) { m.cot = null; m.bicho = bicho; } }
    }
    for (const c of corpos) if (!c.falso) corpo(fx, c.p, c.v, c.i.a, c);
    for (const r of rostos) cranioDoRosto(fx, r.p, r.i.a, r.nk);
    for (const m of maos) if (!m.bicho) {
      mao(fx, m.p, m.i.a, m.cot);
      const S = len2(sub(m.p[9], m.p[0]));
      if (S > R * .13) { const dir = (m.i.extra === 'Right') !== est.espelho; letra(dir ? 'D' : 'E', m.p[17][0] + (m.p[17][0] - m.p[5][0]) * .75, m.p[17][1] + (m.p[17][1] - m.p[5][1]) * .75, S * .17, m.i.a * .9); }
    }
  }

  let ultRotulo = '';
  function rotulos() {
    const n = {}, soma = (k, q = 1) => n[k] = (n[k] || 0) + q, v = visao, b = (i) => i.a > .3;
    const pes = Math.max(v.corpos.itens.filter(b).length - (est.fantasmas || 0), v.rostos.itens.filter(b).length), mao = v.maos.itens.filter(b).length;
    const out = [];
    if (pes) out.push(pes > 1 ? pes + ' pessoas' : 'Pessoa');
    if (mao) out.push(mao > 1 ? mao + ' mãos' : 'Mão');
    v.bichos.itens.filter(b).forEach(i => soma(ANIMAIS[i.extra.k]));
    for (const k in n) out.push(n[k] > 1 ? `${k} ×${n[k]}` : k);
    const s = est.modo === 'demo' ? '' : !v.pronto ? '' : out.length ? out.join(', ') : 'Procurando ossos…';
    if (s !== ultRotulo) { ultRotulo = s; $('achados').textContent = s; $('achados').hidden = !s; }
  }

  let ant = 0, falhas = 0;
  function quadro(ms) {
    requestAnimationFrame(quadro);
    const dtReal = ms - ant, dt = Math.min(.25, dtReal / 1000 || .016), agora = performance.now(); ant = ms; est.ritmo = lerp(est.ritmo || 16, Math.min(700, dtReal), .2);
    if (!est.W || est.congelado) return;
    est.quadro++;
    const tem = est.modo !== 'demo' && copiarFonte();
    if (tem) { try { visao.detectar(det, mini, est.W, est.H, agora); } catch (e) { if (falhas++ < 3) console.error(e); } }
    desenhar(agora, ms / 1000, dt);
    if (est.quadro % 8 === 0) rotulos();
    const a = est.W / est.H, lw = a > 1 ? .2 : .36;
    filme?.([src, bor, carne, osso], lote, { t: calmo ? 0 : ms / 1000, k: est.k, tem: tem ? 1 : 0, media: est.media, desvio: est.desvio, estilo: est.estilo, lente: est.lente && tem ? [est.lx, est.ly, lw, Math.min(.42, lw * a * 1.25)] : [0, 0, 0, 0] });
  }

  /* ---------- fontes ---------- */

  const aviso = (txt, erro) => { $('aviso').textContent = txt || ''; $('aviso').hidden = !txt; $('aviso').classList.toggle('erro', !!erro); };
  function pararCamera() { est.stream?.getTracks().forEach(t => t.stop()); est.stream = null; video.srcObject = null; }
  function mudarModo(m) {
    est.modo = m; document.body.dataset.modo = m; est.W = 0; medir();
    for (const b of ['virar', 'lente', 'foto']) $(b).disabled = m === 'demo' || (b === 'virar' && m !== 'camera');
  }
  function carregarIA() {
    $('carga').hidden = visao.pronto;
    return visao.carregar((p, lido, tot) => {
      $('barra').style.width = p * 100 + '%';
      $('cargatxt').textContent = p < 1 ? `Baixando o detector de ossos: ${(lido / 1e6).toFixed(0)} de ${(tot / 1e6).toFixed(0)} MB` : 'Aquecendo o tubo de raio-X…';
    }).then(() => { $('carga').hidden = true; }, e => { console.error(e); $('carga').hidden = true; aviso('O detector de ossos não carregou neste navegador. Recarregue a página ou abra pelo Chrome ou Safari.', true); });
  }

  async function ligarCamera() {
    aviso('');
    if (!navigator.mediaDevices?.getUserMedia) return aviso('Este navegador não libera a câmera aqui. Abra o link no Chrome ou Safari, ou use uma foto.', true);
    try {
      pararCamera();
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: est.lado, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      est.stream = s; est.imagem = null; soltarUrl();
      const fm = s.getVideoTracks()[0].getSettings().facingMode; est.espelho = fm ? fm === 'user' : est.lado === 'user' || !/Mobi|Android|iPhone|iPad/.test(navigator.userAgent);
      video.srcObject = s; await video.play(); mudarModo('camera'); carregarIA(); guardar();
    } catch (e) {
      mudarModo('demo');
      aviso(e.name === 'NotFoundError' ? 'Nenhuma câmera encontrada neste aparelho. Dá para usar uma foto ou vídeo.'
        : e.name === 'NotReadableError' ? 'A câmera está ocupada por outro aplicativo. Feche-o e tente de novo.'
        : 'A câmera não foi liberada. Autorize no cadeado da barra de endereço, ou use uma foto.', true);
    }
  }

  let url = null; const soltarUrl = () => { if (url) URL.revokeObjectURL(url); url = null; };
  async function abrirArquivo(f) {
    if (!f) return; aviso(''); pararCamera(); soltarUrl(); est.espelho = false; url = URL.createObjectURL(f);
    try {
      if (f.type.startsWith('video/')) { est.imagem = null; video.src = url; video.loop = true; await video.play(); }
      else { const im = new Image(); im.src = url; await im.decode(); video.removeAttribute('src'); est.imagem = im; }
      mudarModo('arquivo'); carregarIA();
    } catch (e) { mudarModo('demo'); aviso('Não consegui abrir esse arquivo. Tente uma foto JPG ou PNG, ou um vídeo MP4.', true); }
  }

  /* ---------- controles ---------- */

  $('ligar').onclick = ligarCamera;
  for (const i of ['arquivo', 'arquivo2']) $(i).onchange = e => { abrirArquivo(e.target.files[0]); e.target.value = ''; };
  $('virar').onclick = () => { est.lado = est.lado === 'user' ? 'environment' : 'user'; ligarCamera(); };
  $('lente').onclick = () => { est.lente = !est.lente; $('lente').setAttribute('aria-pressed', est.lente); };
  $('sair').onclick = () => { pararCamera(); soltarUrl(); est.imagem = null; video.removeAttribute('src'); aviso(''); mudarModo('demo'); };
  const mostrarEstilo = () => document.querySelectorAll('[name=estilo]').forEach(r => r.checked = +r.value === est.estilo);
  document.querySelectorAll('[name=estilo]').forEach(r => r.onchange = () => { est.estilo = +r.value; guardar(); });
  $('potencia').value = est.k * 100; $('potencia').oninput = e => { est.k = e.target.value / 100; guardar(); };
  mostrarEstilo();

  const mover = e => {
    if (!est.lente) return; const r = tela.getBoundingClientRect(), e2 = Math.min(r.width / est.W, r.height / est.H), w = est.W * e2, h = est.H * e2;
    est.lx = clamp((e.clientX - r.left - (r.width - w) / 2) / w, .05, .95); est.ly = clamp((e.clientY - r.top - (r.height - h) / 2) / h, .05, .95);
  };
  tela.onpointerdown = e => { tela.setPointerCapture(e.pointerId); mover(e); }; tela.onpointermove = e => { if (e.buttons) mover(e); };

  let chapa = null;
  $('foto').onclick = () => {
    est.congelado = true; $('flash').classList.remove('vai'); void $('flash').offsetWidth; $('flash').classList.add('vai');
    const c = document.createElement('canvas'), m = Math.round(est.W * .035), pe = Math.round(Math.max(est.W, est.H) * .05); c.width = est.W + 2 * m; c.height = est.H + m + pe;
    const x = c.getContext('2d'); x.fillStyle = '#04090d'; x.fillRect(0, 0, c.width, c.height); x.drawImage(tela, m, m);
    x.fillStyle = '#cfe3ec'; x.font = `600 ${pe * .42}px Barlow, sans-serif`; x.textBaseline = 'middle'; x.fillText('Raio-X de bolso', m, c.height - pe / 2);
    x.textAlign = 'right'; x.fillText(new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }), c.width - m, c.height - pe / 2);
    c.toBlob(b => { chapa = b; const f = new FileReader(); f.onload = () => { $('chapaimg').src = f.result; $('chapa').hidden = false; $('fechar').focus(); }; f.readAsDataURL(b); }, 'image/jpeg', .93);
  };
  $('vercred').onclick = () => { $('creditos').hidden = false; $('fechacred').focus(); };
  $('fechacred').onclick = () => { $('creditos').hidden = true; $('vercred').focus(); };
  const fechar = () => { $('chapa').hidden = true; est.congelado = false; };
  $('fechar').onclick = fechar; addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('chapa').hidden) fechar(); $('creditos').hidden = true; });
  $('salvar').onclick = () => { const a = document.createElement('a'), u = URL.createObjectURL(chapa); a.href = u; a.download = 'raio-x.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  addEventListener('pagehide', pararCamera);

  if (!filme) aviso('Este navegador não tem WebGL 2, necessário para o efeito. Tente o Chrome ou Safari atualizado.', true);
  mudarModo('demo'); requestAnimationFrame(quadro);
  self.raiox = { est, abrirArquivo };
}
