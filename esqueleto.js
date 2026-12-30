// Veste o corpo detectado com pedaços de radiografias reais (pasta chapas/).
// Três formas de encaixe:
//   fita  – tira reta que se dobra ao longo de uma cadeia de juntas (dedos, coluna)
//   eixo  – peça rígida presa em duas juntas (fêmur, úmero...)
//   malha – grade deformada por vários pontos de controle (palma, crânio)
// f = canvas do tecido mole (a silhueta translúcida em volta do osso).

const lote = new Map();            // peça -> vértices [x, y, u, v, densidade]
let dens = 1;
const PESO = { umero: .72, femur: .75, tibia: .75, antebraco: .8, pelve: .85, cranio: 1.12, vertebra: .7, g_costelas: .9 };
const vertices = n => { let a = lote.get(n); if (!a) lote.set(n, a = []); return a; };
const cruz = (a, b) => a[0] * b[1] - a[1] * b[0];

function quadros(nome, G, nx, ny) { // grade de vértices -> triângulos
  const a = vertices(nome), k = dens * (PESO[nome] || 1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = j * (nx + 1) + i, q = [G[p], G[p + 1], G[p + nx + 1], G[p + nx + 1], G[p + 1], G[p + nx + 2]];
    for (const v of q) a.push(v[0], v[1], v[2], v[3], k);
  }
}

function fita(nome, pts, ref, { espelho = false, juntas = false, larg = 1 } = {}) {
  const m = CHAPAS[nome], n = Math.max(12, (pts.length - 1) * 8), q = curve(pts, n), G = [], L = m.larg * ref * larg / 2 * (espelho ? -1 : 1);
  let ac = [0]; for (let i = 1; i <= n; i++) ac.push(ac[i - 1] + len2(sub(q[i], q[i - 1])));
  if (ac[n] < 1) return;
  for (let i = 0; i <= n; i++) {
    const d = unit2(sub(q[Math.min(n, i + 2)], q[Math.max(0, i - 2)]));
    let v = ac[i] / ac[n];
    if (juntas) { const u = i / n * (m.t.length - 1), k = Math.min(m.t.length - 2, Math.floor(u)); v = lerp(m.t[k], m.t[k + 1], u - k); }
    G.push([q[i][0] + d[1] * L, q[i][1] - d[0] * L, 0, v], [q[i][0] - d[1] * L, q[i][1] + d[0] * L, 1, v]);
  }
  quadros(nome, G, 1, n);
}

function eixo(nome, A, B, esc, lado = 1, ab) {
  const m = CHAPAS[nome], [a, b] = (ab || [m.a, m.b]).map(p => [p[0] * m.w, p[1] * m.h]), D = sub(b, a), Ls = len2(D), e = unit2(D), n = [-e[1], e[0]];
  const E = unit2(sub(B, A)), N = [-E[1] * lado, E[0] * lado], kl = len2(sub(B, A)) / Ls, ks = Math.max(esc / Ls, kl * .55);
  quadros(nome, [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => {
    const d = [u * m.w - a[0], v * m.h - a[1]], l = dot(d, e) * kl, t = dot(d, n) * ks;
    return [A[0] + E[0] * l + N[0] * t, A[1] + E[1] * l + N[1] * t, u, v];
  }), 1, 1);
}

function trio(nome, src, dst, v0 = 0, v1 = 1) { // três pontos definem a deformação
  const m = CHAPAS[nome], s = src.map(p => [p[0] * m.w, p[1] * m.h]), p = sub(s[1], s[0]), q = sub(s[2], s[0]), k = cruz(p, q), P = sub(dst[1], dst[0]), Q = sub(dst[2], dst[0]);
  quadros(nome, [[0, v0], [1, v0], [0, v1], [1, v1]].map(([u, v]) => {
    const d = [u * m.w - s[0][0], v * m.h - s[0][1]], a = cruz(d, q) / k, b = cruz(p, d) / k;
    return [dst[0][0] + P[0] * a + Q[0] * b, dst[0][1] + P[1] * a + Q[1] * b, u, v];
  }), 1, 1);
}

function malha(nome, pares, v0 = 0, v1 = 1, nx = 12, ny = 12) { // mínimos quadrados móveis
  const m = CHAPAS[nome], S = pares.map(([s, d]) => [s[0] * m.w, s[1] * m.h, d[0], d[1]]), G = [], eps = m.w * m.w * .002;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = lerp(v0, v1, j / ny), x = u * m.w, y = v * m.h; let w = 0, px = 0, py = 0, qx = 0, qy = 0;
    const W = S.map(s => { const k = 1 / Math.pow((s[0] - x) ** 2 + (s[1] - y) ** 2 + eps, 1.1); w += k; px += k * s[0]; py += k * s[1]; qx += k * s[2]; qy += k * s[3]; return k; });
    px /= w; py /= w; qx /= w; qy /= w;
    let a = 0, b = 0, c = 0, e = 0, f = 0, g = 0, h = 0;
    S.forEach((s, n) => { const k = W[n], X = s[0] - px, Y = s[1] - py, A = s[2] - qx, B = s[3] - qy; a += k * X * X; b += k * X * Y; c += k * Y * Y; e += k * X * A; f += k * Y * A; g += k * X * B; h += k * Y * B; });
    const D = a * c - b * b || 1e-9, dx = x - px, dy = y - py, r = (c * dx - b * dy) / D, t = (a * dy - b * dx) / D;
    G.push([qx + r * e + t * f, qy + r * g + t * h, u, v]);
  }
  quadros(nome, G, nx, ny);
}

function semelhanca(nome, pares, espelho, v0, v1, ate = 1) { // rotação + escala, sem distorcer
  const m = CHAPAS[nome], sx = espelho ? -1 : 1, S = pares.map(([s, d]) => [s[0] * m.w * sx, s[1] * m.h, d[0], d[1]]), n = S.length;
  const c = [0, 1, 2, 3].map(k => S.reduce((a, s) => a + s[k], 0) / n); let a = 0, b = 0, z = 0;
  for (const s of S) { const x = s[0] - c[0], y = s[1] - c[1], X = s[2] - c[2], Y = s[3] - c[3]; a += x * X + y * Y; b += x * Y - y * X; z += x * x + y * y; }
  a /= z; b /= z;
  quadros(nome, [[0, v0], [ate, v0], [0, v1], [ate, v1]].map(([u, v]) => { const x = u * m.w * sx - c[0], y = v * m.h - c[1]; return [c[2] + a * x - b * y, c[3] + b * x + a * y, u, v]; }), 1, 1);
}

function vertebras2(a, b, n, larg) {
  const d = scl(sub(b, a), 1 / n), e = unit2(d), t = [-e[1] * larg / 2, e[0] * larg / 2];
  for (let i = 0; i < n; i++) {
    const p = add(a, d, i - .12), q = add(a, d, i + 1.12);
    quadros('vertebra', [[p[0] + t[0], p[1] + t[1], 0, 0], [p[0] - t[0], p[1] - t[1], 1, 0], [q[0] + t[0], q[1] + t[1], 0, 1], [q[0] - t[0], q[1] - t[1], 1, 1]], 1, 1);
  }
}

/* ---------- mão ---------- */

const DEDOS = [['polegar', [1, 2, 3, 4], .2], ['indicador', [5, 6, 7, 8], .185], ['medio', [9, 10, 11, 12], .19], ['anelar', [13, 14, 15, 16], .18], ['minimo', [17, 18, 19, 20], .155]];

function mao(f, p, al, cotovelo) {
  const S = Math.max(len(sub(p[9], p[0])), len(sub(p[5], p[17])) * 1.45);
  if (S < 8) return;
  dens = al; f.globalAlpha = al;
  const Y = sub(p[9], p[0]), X = sub(p[5], p[17]);
  const baixo = cotovelo ? sub(cotovelo, p[0]) : scl(unit2(Y), -CHAPAS.antebraco.h / CHAPAS.antebraco.unid * S);

  f.lineCap = f.lineJoin = 'round'; f.strokeStyle = f.fillStyle = branco(.8);
  const linha = (pts, w) => { f.lineWidth = w; f.beginPath(); pts.forEach((q, i) => i ? f.lineTo(q[0], q[1]) : f.moveTo(q[0], q[1])); f.stroke(); };
  f.beginPath(); [0, 1, 2, 5, 9, 13, 17].forEach((i, k) => k ? f.lineTo(p[i][0], p[i][1]) : f.moveTo(p[i][0], p[i][1]));
  f.closePath(); f.lineWidth = S * .24; f.stroke(); f.fill();
  for (const [, d, w] of DEDOS) linha(d.map(k => p[k]), S * w * 1.08);
  linha([p[0], add(p[0], baixo)], S * .52);

  eixo('antebraco', p[0], add(p[0], baixo), len2([CHAPAS.antebraco.h, 0]) / CHAPAS.antebraco.unid * S, cruz(baixo, X) < 0 ? 1 : -1);
  malha('palma', Object.entries(CHAPAS.palma.p).map(([k, s]) => [s, p[k]]), 0, 1, 10, 10);
  for (const [n, d] of DEDOS) {
    const q = d.map(k => p[k]); q[3] = mix(q[2], q[3], 1.07);
    fita(n, q, S, { juntas: true });
  }
  dens = f.globalAlpha = 1;
}

/* ---------- crânio ---------- */

const DIM = { olhoX: .42, olhoY: .05, olhoZ: .5, narizY: -.55, narizZ: .85, supY: -.93, infY: -.97, bocaZ: .82, queixoY: -1.6, queixoZ: .62, gonY: -1.05 };
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function cranio(f, O, X, Y, Z, s, d, al, pescoco) {
  const P = (x, y, z) => [O[0] + s * (X[0] * x + Y[0] * y + Z[0] * z), O[1] + s * (X[1] * x + Y[1] * y + Z[1] * z)];
  const el = [];
  for (let i = 0; i <= 8; i++) for (let j = 0; j < 18; j++) { const a = i / 8 * Math.PI, b = j / 18 * 6.283; el.push(P(1.08 * Math.sin(a) * Math.cos(b), d.olhoY + .42 + 1.1 * Math.cos(a), -.32 + 1.3 * Math.sin(a) * Math.sin(b))); }
  f.globalAlpha = al; f.fillStyle = branco(.85);
  smoothPath(f, hull(el.concat([[-1.02, d.gonY, 0], [1.02, d.gonY, 0], [-.45, d.queixoY - .1, .5], [.45, d.queixoY - .1, .5]].map(q => P(...q))))); f.fill();
  if (!pescoco) { f.strokeStyle = branco(.7); f.lineWidth = s * 1.4; f.lineCap = 'butt'; const a = P(0, d.gonY + .2, -.35), b = P(0, d.queixoY - 1.2, -.5); f.beginPath(); f.moveTo(a[0], a[1]); f.lineTo(b[0], b[1]); f.stroke(); }

  const giro = suave(.5, .68, len2(sub(Z, scl(Y, Z[0] * Y[0] + Z[1] * Y[1])))), c = CHAPAS.cranio, l = CHAPAS.perfil; // 0 = de frente, 1 = de perfil
  if (giro < 1) {
    dens = al * (1 - giro);
    // o lado da chapa segue o lado da imagem em que cada olho aparece
    const L = X[0] * s < 0 ? -1 : 1, x = k => k * L, y = d.olhoY;
    const D = {
      olhoE: P(x(-d.olhoX), y, d.olhoZ), olhoD: P(x(d.olhoX), y, d.olhoZ), nariz: P(0, d.narizY + .03, d.narizZ), sup: P(0, d.supY - .03, d.bocaZ), inf: P(0, d.infY + .02, d.bocaZ),
      queixo: P(0, d.queixoY + .1, d.queixoZ), gonE: P(x(-.72), d.gonY - .02, -.05), gonD: P(x(.72), d.gonY - .02, -.05), ladoE: P(x(-.94), y - .15, -.05), ladoD: P(x(.94), y - .15, -.05),
      topo: P(0, y + 1.36, -.25), temE: P(x(-.99), y + .55, -.3), temD: P(x(.99), y + .55, -.3)
    };
    const par = (...n) => n.map(k => [c.p[k], D[k]]);
    malha('cranio', par('olhoE', 'olhoD', 'nariz', 'sup', 'ladoE', 'ladoD', 'topo', 'temE', 'temD', 'gonE', 'gonD'), 0, c.corte, 10, 12);
    malha('cranio', par('inf', 'queixo', 'gonE', 'gonD'), c.corte, 1, 8, 4);
    vertebras2(P(0, d.queixoY + .55, -.45), pescoco || P(0, d.queixoY - 1.1, -.55), 5, s * .85);
  }
  if (giro > 0) {
    dens = al * giro;
    const D = { olho: P(0, d.olhoY, d.olhoZ - .02), nariz: P(0, d.narizY + .05, d.narizZ - .12), sup: P(0, d.supY, d.bocaZ - .08), inf: P(0, d.infY, d.bocaZ - .1), queixo: P(0, d.queixoY + .12, d.queixoZ - .06) };
    const esp = cruz(Y, Z) > 0, par = (...n) => n.map(k => [l.p[k], D[k]]), fixo = par('olho', 'nariz', 'sup'), meio = P(0, d.olhoY, -1.35);
    fixo.push([[.93, .33], meio]); // nuca: evita que a boca aberta incline o crânio
    semelhanca('perfil', fixo, esp, 0, l.corte);
    // abaixo do corte: mandíbula acompanha o queixo; coluna fica com o crânio
    const m = CHAPAS.perfil, ini = vertices('perfil').length;
    semelhanca('perfil', fixo, esp, l.corte, 1); recortarU('perfil', ini, m.xcorte, 1);
    const i2 = vertices('perfil').length; semelhanca('perfil', par('inf', 'queixo').concat([[[.44, .45], P(0, d.olhoY - .35, -.15)]]), esp, l.corte, 1); recortarU('perfil', i2, 0, m.xcorte);
  }
  dens = f.globalAlpha = 1;
}
function recortarU(nome, ini, u0, u1) { // limita o último quadrilátero à faixa u0..u1
  const a = vertices(nome).splice(ini), v = []; for (let i = 0; i < a.length; i += 5) v.push(a.slice(i, i + 5));
  const [A, B, C, , , D] = v, m = (p, q, t) => p.map((x, i) => lerp(x, q[i], t)), Q = [m(A, B, u0), m(A, B, u1), m(C, D, u0), m(C, D, u1)];
  const antes = dens; quadros(nome, Q.map(q => q.slice(0, 4)), 1, 1); dens = antes;
}

function cranioDoRosto(f, p, al, pescoco) {
  const O = mix(p[234], p[454], .5), xv = scl(sub(p[454], p[234]), .5), s = len(xv), X = unit(xv);
  let y = sub(p[10], p[152]); y = unit(sub(y, scl(X, dot(y, X))));
  let Z = cross(X, y); if (dot(sub(p[1], O), Z) < 0) Z = scl(Z, -1);
  const L = i => { const q = sub(p[i], O); return [dot(q, X) / s, dot(q, y) / s, dot(q, Z) / s]; };
  const a = mix(L(33), L(133), .5), b = mix(L(263), L(362), .5), q = L(152), n = L(2), t = L(13), u = L(14);
  cranio(f, O, X, y, Z, s, { olhoX: clamp(Math.abs(b[0] - a[0]) / 2, .36, .5), olhoY: (a[1] + b[1]) / 2, olhoZ: (a[2] + b[2]) / 2, narizY: n[1], narizZ: n[2], supY: t[1], infY: u[1], bocaZ: t[2], queixoY: q[1], queixoZ: q[2], gonY: (L(172)[1] + L(397)[1]) / 2 }, al, pescoco);
}

function cranioDaPose(f, p, al, pescoco) {
  const O = mix(p[7], p[8], .5), xv = scl(sub(p[7], p[8]), .5), X = unit(xv); let y = sub(mix(p[2], p[5], .5), mix(p[9], p[10], .5));
  const s = clamp(len(xv), len2(y) * .82, len2(y) * 1.08); y = unit(sub(y, scl(X, dot(y, X))));
  let Z = cross(X, y); if (dot(sub(p[0], O), Z) < 0) Z = scl(Z, -1);
  cranio(f, O, X, y, Z, s, DIM, al, pescoco);
}

/* ---------- corpo ---------- */

function neckOf(p) { const m = mix(p[11], p[12], .5); return add(m, sub(m, mix(p[23], p[24], .5)), .06); }

// p: 33 pontos; v: visibilidade; o.maos[lado]: mão detectada; o.rosto: há rosto detalhado
function corpo(f, p, v, al, o) {
  const set = (...i) => (dens = f.globalAlpha = al * clamp((Math.min(...i.map(k => v[k])) - .3) * 3, 0, 1)) > .02;
  const M = mix(p[11], p[12], .5), Q = mix(p[23], p[24], .5), dn = sub(Q, M), T = len2(dn) || 1, perp = [dn[1] / T, -dn[0] / T];
  let X = scl(sub(p[11], p[12]), .5); const sg = cruz(X, dn) < 0 ? -1 : 1; // -1: de costas ou espelhado
  if (len2(X) < T * .22) X = scl(perp, T * .22 * sg);
  const U = Math.max(len2(X) * 2, T * .6), t = (u, y) => [M[0] + X[0] * u + dn[0] * y, M[1] + X[1] * u + dn[1] * y], nk = neckOf(p);

  let Xh = scl(sub(p[23], p[24]), .5); const mh = U * .23; if (len2(Xh) < mh) Xh = scl(unit2(len2(Xh) > mh * .4 ? Xh : scl(perp, sg)), mh);
  const cima = scl(dn, -len2(Xh) / T);
  if (set(11, 12)) {
    for (const k of [-1, 1]) cut(f, [[.12, .06], [.35, -.01], [.62, .16], [.74, .42], [.7, .56], [.4, .5], [.17, .52]].map(([x, y]) => t(x * k, y)), .55);
    trio('torax', [CHAPAS.torax.a, CHAPAS.torax.b, CHAPAS.torax.c], [t(-1, 0), t(1, 0), t(0, .66)]);
    if (v[23] > .3) vertebras2(t(0, .62), add(Q, cima, 1.15), 3, U * .3);
  }
  if (set(23, 24)) { const c = CHAPAS.pelve, m = mix(c.a, c.b, .5); trio('pelve', [c.a, c.b, [m[0], m[1] - (c.b[0] - c.a[0]) / 2 * c.w / c.h]], [sub(Q, Xh), add(Q, Xh), add(Q, cima)]); }

  for (const [s, e, w, i, m, th, lado, k] of [[11, 13, 15, 19, 17, 21, 'e', -1], [12, 14, 16, 20, 18, 22, 'd', 1]]) {
    if (set(s, e)) eixo('umero', p[s], p[e], U * .8, k * sg);
    if (!o.maos[lado] && set(e, w)) {
      // mão longe demais para ver os dedos: monta uma aproximada a partir do punho
      const g = sub(mix(p[i], p[m], .5), p[w]), S = Math.max(len2(g) * 1.05, U * .2), y = scl(unit2(len2(g) > 2 ? g : sub(p[w], p[e])), S), h = add(p[w], y, 0);
      const pol = sub(p[th], p[w]), lad = cruz(y, pol) >= 0 ? 1 : -1, x = [-y[1] * lad, y[0] * lad, 0];
      const H = MAO.map(([a, b]) => [h[0] + x[0] * a - y[0] * b, h[1] + x[1] * a - y[1] * b, 0]), antes = dens; mao(f, H, antes, p[e]); dens = antes;
    }
  }
  for (const [h, j, a, he, to, k] of [[23, 25, 27, 29, 31, 1], [24, 26, 28, 30, 32, -1]]) {
    if (set(h, j)) eixo('femur', p[h], p[j], U * 1.15, k * sg);
    if (set(j, a)) {
      eixo('tibia', p[j], p[a], U * 1.02, k * sg);
      const c = CHAPAS.pe; let calc = p[he], ped = p[to];
      if (Math.abs(cruz(sub(calc, p[a]), sub(ped, p[a]))) < U * U * .006) ped = add(ped, unit2([-(p[a][1] - p[j][1]), p[a][0] - p[j][0]]), U * .1 * k * sg);
      trio('pe', [c.a, c.c, c.d], [p[a], calc, ped]);
    }
  }
  dens = f.globalAlpha = 1;
  if (!o.rosto && v[0] > .5) cranioDaPose(f, p, al, nk);
}

/* ---------- animais ---------- */

// k: [crânio, base do pescoço, cernelha, garupa, cauda, dianteira1, dianteira2, traseira1, traseira2, [raio, frente?, direção]]
function animal(k, al, tipo, caixa) {
  dens = al;
  const [cr, pe, ce, ga, ca, d1, d2, t1, t2, [r, fr, dir, grosso]] = k, frente = fr > .5, sx = dir < 0 ? -1 : 1;
  if (tipo === 'bird') {
    // Na chapa original a ave olha para trás: o corpo é preso em três pontos e a cabeça é virada para a frente.
    const U = (x, y) => [x / 566, y / 760], nuca = [cr[0] - sx * r * .75, cr[1] + r * .1], pes = mix(d1, d2, .5);
    const rabo = frente ? [cr[0] - caixa[2] * .28, caixa[1] + caixa[3] * .72] : mix(ca, nuca, .24);
    trio('ave', [U(490, 152), U(30, 425), U(130, 662)], [nuca, rabo, [pes[0], caixa[1] + caixa[3] * .95]], .2, 1);
    semelhanca('ave', [[U(490, 145), nuca], [U(320, 50), [cr[0] + sx * r * 1.45, cr[1] + r * .1]]], sx > 0, 0, .2);
    dens = 1; return;
  }
  const compr = len2(sub(ga, ce)) || 1, e = unit2(sub(ga, ce)); let baixo = [-e[1], e[0], 0]; if (!frente && baixo[1] < 0) baixo = scl(baixo, -1);
  const osso = (nome, a, b, ref, esp) => fita(nome, [a, b], clamp(len2(sub(b, a)) / CHAPAS[nome].comp, ref * .55, ref * 1.25), { espelho: esp });
  const pata = (a, b, o, ref, tras) => {
    const n = len2(sub(b, a)), j1 = add(mix(a, b, .37), [o * n * .15, 0]), j2 = add(mix(a, b, .74), [-o * n * .11, 0]);
    osso('g_femur', a, j1, ref, sx > 0); osso(tras ? 'g_tibia' : 'g_antebraco', j1, j2, ref, sx > 0);
    fita('g_pata', [j2, mix(j2, b, .75), add(b, [sx * n * .05, 0])], clamp(len2(sub(b, j2)) / CHAPAS.g_pata.comp, ref * .25, ref * .5));
  };
  if (frente) {
    const ref = compr * 1.5;
    eixo('g_torax', add(ce, [0, -r * .25]), ga, compr * 1.3, 1);
    fita('g_frente', [add(cr, [0, r * .5]), pe, ce], ref * .9);
    fita('g_cauda', [ga, mix(ga, ca, .5), ca], ref * .8);
    for (const [q, s] of [[d1, -1], [d2, 1]]) pata(add(ce, [s * r * .55, r * .3]), q, s * .3, ref * .85, false);
    for (const [q, s] of [[t1, -1], [t2, 1]]) pata(add(ga, [s * r * .5, -r * .3]), q, s * 1.6, ref * .85, true);
    eixo('g_face', add(cr, [0, -r * 1.05]), add(cr, [0, r * 1.15]), r * 2.2, 1);
  } else {
    const nuca = [cr[0] - sx * r * 1.15, cr[1] + r * .3], m1 = mix(ce, ga, .5), cadeia = [nuca, pe, ce, m1], tot = len2(sub(pe, nuca)) + len2(sub(ce, pe)) + len2(sub(m1, ce)), ref = tot / CHAPAS.g_frente.comp, esp = sx > 0;
    const fundo = clamp(grosso, compr * .2, compr * .55);
    const c = CHAPAS.g_costelas; trio('g_costelas', [c.a, c.b, c.c], [mix(ce, pe, .12), mix(ce, ga, .55), add(mix(ce, ga, .24), baixo, fundo)]);
    fita('g_frente', cadeia, ref, { espelho: esp }); fita('g_tras', [mix(ce, ga, .46), mix(ce, ga, .75), ga], ref, { espelho: esp }); fita('g_cauda', [ga, mix(ga, ca, .5), ca], ref);
    for (const [q, s] of [[d1, -1], [d2, 1]]) { const o = add(ce, [sx * r * .35 + s * r * .12, fundo * .45]); osso('g_escapula', ce, o, ref * .7, esp); pata(o, q, -sx, ref * 1.1, false); }
    osso('g_pelve', mix(ga, ce, .2), add(ga, [-sx * r * .5, r * .5]), ref, esp);
    for (const [q, s] of [[t1, -1], [t2, 1]]) pata(add(ga, [s * r * .1, r * .3]), q, sx, ref * 1.15, true);
    const foc = tipo === 'cat' ? 1.05 : /horse|cow|sheep|zebra|giraffe/.test(tipo) ? 2.1 : 1.65;
    eixo('g_cranio', nuca, [cr[0] + sx * r * (foc - .1), cr[1] + r * .35], r * 2.1, sx);
  }
  dens = 1;
}
