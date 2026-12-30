// Contas com pontos e traços translúcidos.
// Os ossos em si vêm de radiografias reais: veja esqueleto.js.

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2] || 0, b[2] || 0, t)];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0)];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, (a[2] || 0) + (b[2] || 0) * k];
const len = a => Math.hypot(a[0], a[1], a[2] || 0);
const len2 = a => Math.hypot(a[0], a[1]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + (a[2] || 0) * (b[2] || 0);
const scl = (a, k) => [a[0] * k, a[1] * k, (a[2] || 0) * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, (a[2] || 0) / l]; };
const unit2 = a => { const l = len2(a) || 1; return [a[0] / l, a[1] / l, 0]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const branco = a => `rgba(255,255,255,${clamp(a, 0, 1).toFixed(3)})`;

/* ---------- primitivas ---------- */

function smoothPath(c, p) {
  const n = p.length;
  c.beginPath();
  c.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const q = p[(i + 1) % n];
    c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2);
  }
  c.closePath();
}

// Corpo translúcido com a borda (osso cortical) mais densa e o miolo mais escuro.
function solid(c, p, den, borda, eixo) {
  smoothPath(c, p);
  if (eixo) { // osso longo: pontas esponjosas densas, canal medular escuro
    const g = c.createLinearGradient(eixo[0][0], eixo[0][1], eixo[1][0], eixo[1][1]);
    [[0, .5], [.16, .42], [.38, .24], [.62, .24], [.84, .42], [1, .5]].forEach(([k, a]) => g.addColorStop(k, branco(den * a)));
    c.fillStyle = g;
  } else c.fillStyle = branco(den * 0.34);
  c.fill();
  if (borda < 1) { c.lineWidth = Math.max(.8, borda); c.strokeStyle = branco(den * .42); c.stroke(); return; }
  c.save(); c.clip();
  for (const [k, a] of [[5.2, .1], [3.4, .13], [1.9, .2], [.8, .22]]) { c.lineWidth = borda * k; c.strokeStyle = branco(den * a); c.stroke(); }
  c.restore();
}

function curve(pts, n) {
  if (pts.length < 3) return Array.from({ length: n + 1 }, (_, i) => mix(pts[0], pts[1], i / n));
  const out = [], m = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * m, k = Math.min(m - 1, Math.floor(u)), t = u - k;
    const a = pts[Math.max(0, k - 1)], b = pts[k], d = pts[k + 1], e = pts[Math.min(m, k + 2)];
    out.push([0, 1].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t)));
  }
  return out;
}

function tube(c, pts, ws, den, n = 14, longo = false) {
  const q = curve(pts, n), L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const d = unit2(sub(q[Math.min(n, i + 1)], q[Math.max(0, i - 1)]));
    const u = (i / n) * (ws.length - 1), k = Math.min(ws.length - 2, Math.floor(u));
    const w = lerp(ws[k], ws[k + 1], u - k) / 2;
    L.push([q[i][0] - d[1] * w, q[i][1] + d[0] * w]);
    R.push([q[i][0] + d[1] * w, q[i][1] - d[0] * w]);
  }
  const wm = ws.reduce((a, b) => a + b, 0) / ws.length;
  solid(c, L.concat(R.reverse()), den, wm * 0.15, longo && [pts[0], pts.at(-1)]);
}

const PERFIL = [0.7, 1.16, 1.12, 0.82, 0.64, 0.58, 0.58, 0.64, 0.8, 1.08, 1.12, 0.7];
function longBone(c, a, b, w, den, folga = 0.03, perfil = PERFIL) {
  const p = mix(a, b, folga), q = mix(a, b, 1 - folga);
  if (len2(sub(p, q)) < w * 0.35) { blob(c, mix(p, q, 0.5), w * 0.55, den, 1); return; }
  tube(c, [p, q], perfil.map(k => k * w), den, 16, true);
}

function blob(c, o, r, den, semente = 0, ax = [1, 0], ay = [0, 1]) {
  const p = [];
  for (let i = 0; i < 12; i++) {
    const t = i / 12 * 6.283;
    const k = r * (1 + 0.11 * Math.sin(2 * t + semente * 1.7) + 0.08 * Math.sin(3 * t + semente * 2.9));
    p.push([o[0] + (ax[0] * Math.cos(t) + ay[0] * Math.sin(t)) * k, o[1] + (ax[1] * Math.cos(t) + ay[1] * Math.sin(t)) * k]);
  }
  solid(c, p, den, r * 0.2);
}

function cut(c, p, a) {
  c.save(); c.globalCompositeOperation = 'destination-out';
  smoothPath(c, p); c.fillStyle = branco(a); c.fill(); c.restore();
}

function hull(pts) {
  const p = pts.map(a => [a[0], a[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = q => { const h = []; for (const x of q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (x[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (x[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(x); } h.pop(); return h; };
  return half(p).concat(half(p.reverse()));
}

function vertebras(c, pts, n, w0, w1, den) {
  const q = curve(pts, n * 2);
  for (let i = 0; i < n; i++) {
    const a = q[i * 2], b = q[i * 2 + 2], o = q[i * 2 + 1], w = lerp(w0, w1, i / Math.max(1, n - 1));
    const y = scl(sub(b, a), 0.41), d = unit2(y), x = [-d[1] * w / 2, d[0] * w / 2];
    const P = (u, v) => [o[0] + x[0] * u + y[0] * v, o[1] + x[1] * u + y[1] * v];
    solid(c, [P(-1, -1), P(0, -.86), P(1, -1), P(.82, 0), P(1, 1), P(0, .86), P(-1, 1), P(-.82, 0)], den, w * 0.07);
    tube(c, [P(-.8, -.2), P(-1.75, -.45)], [w * .22, w * .13], den * .6, 4);
    tube(c, [P(.8, -.2), P(1.75, -.45)], [w * .22, w * .13], den * .6, 4);
    solid(c, [P(-.18, .1), P(.18, .1), P(.12, 1.15), P(-.12, 1.15)], den * .55, w * .05);
  }
}

/* ---------- mão de demonstração ---------- */

const MAO = [[0, 0], [.26, -.17], [.47, -.42], [.64, -.66], [.77, -.87], [.27, -.93], [.35, -1.33], [.39, -1.58], [.42, -1.8], [.03, -.98], [.04, -1.43], [.045, -1.72], [.05, -1.96], [-.19, -.9], [-.26, -1.32], [-.3, -1.6], [-.33, -1.83], [-.38, -.77], [-.52, -1.08], [-.6, -1.28], [-.67, -1.48]];
function demoHand(cx, cy, S, t) {
  const p = MAO.map(q => q.slice()), giro = Math.sin(t * .5) * .06;
  [1, 5, 9, 13, 17].forEach((k, i) => {
    for (let j = 0; j < 3; j++) {
      const a = Math.sin(t * .9 + i * .8) * .055 + (j ? Math.sin(t * .7 + i) * .03 : 0), o = p[k + j].slice(), s = Math.sin(a), q = Math.cos(a);
      for (let m = k + j + 1; m < k + 4; m++) { const dx = p[m][0] - o[0], dy = p[m][1] - o[1]; p[m] = [o[0] + dx * q - dy * s, o[1] + dx * s + dy * q]; }
    }
  });
  const s = Math.sin(giro), q = Math.cos(giro);
  return p.map(([x, y]) => [cx + (x * q - y * s) * S, cy + (x * s + y * q) * S, 0]);
}
