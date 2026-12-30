// Processo paralelo que roda os detectores (MediaPipe), para a imagem não travar.
// Recebe um quadro por vez e devolve só números.
self.exports = {}; self.module = { exports: self.exports };
importScripts('lib/vision_bundle.js');
{ // bloco próprio: a biblioteca já ocupa nomes globais curtos
const V = { ...self.exports, ...self.module.exports };
const T = {}, modo = {}; let ts = 0;
const vazio = new OffscreenCanvas(256, 256); vazio.getContext('2d').fillRect(0, 0, 256, 256);
const tempo = () => ts = Math.max(ts + 1, Math.round(performance.now()));

const CLASSES = {
  hand: ['HandLandmarker', { numHands: 4, minHandDetectionConfidence: .5, minTrackingConfidence: .5 }],
  pose: ['PoseLandmarker', { numPoses: 2, outputSegmentationMasks: true, minPoseDetectionConfidence: .55 }],
  face: ['FaceLandmarker', { numFaces: 3 }],
  obj: ['ObjectDetector', { scoreThreshold: .42, maxResults: 6, categoryAllowlist: ['bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe'] }],
  seg: ['ImageSegmenter', { outputCategoryMask: true, outputConfidenceMasks: false }]
};

const RODA = {
  hand(im) { const r = T.hand.detectForVideo(im, tempo()); return { pts: r.landmarks, lado: r.handedness.map(h => h[0].categoryName) }; },
  face(im) { return { pts: T.face.detectForVideo(im, tempo()).faceLandmarks }; },
  obj(im) { return { dets: T.obj.detectForVideo(im, tempo()).detections.map(d => ({ k: d.categories[0].categoryName, s: d.categories[0].score, b: d.boundingBox })), w: im.width }; },
  pose(im) {
    const r = T.pose.detectForVideo(im, tempo()), ms = r.segmentationMasks || [];
    const bons = r.landmarks.map((l, i) => l[0].visibility > .5 || (l[11].visibility > .6 && l[12].visibility > .6) ? i : -1).filter(i => i >= 0);
    const out = { pts: bons.map(i => r.landmarks[i]) };
    if (ms.length && bons.length) {
      const w = ms[0].width, h = ms[0].height, as = bons.map(i => ms[i].getAsFloat32Array()), px = new Uint8ClampedArray(w * h * 4);
      for (let i = 0, q = 0; i < w * h; i++, q += 4) { let z = 0; for (const a of as) if (a[i] > z) z = a[i]; px[q] = px[q + 1] = px[q + 2] = 255; px[q + 3] = z * 225; }
      out.masc = { px, w, h };
    }
    ms.forEach(m => m.close()); return out;
  },
  seg(im) { let o; T.seg.segmentForVideo(im, tempo(), r => { const m = r.categoryMask; o = { a: m.getAsUint8Array().slice(), w: m.width, h: m.height }; }); return o; }
};

async function criar(k, dados, base, wasm) {
  const [n, op] = CLASSES[k], fs = { wasmLoaderPath: base + 'wasm/vision_wasm_internal.js', wasmBinaryPath: wasm };
  let melhor = null, erro = null;
  for (const delegate of k === 'face' ? ['CPU', 'GPU'] : ['GPU', 'CPU']) {
    try {
      const t = await V[n].createFromOptions(fs, { baseOptions: { modelAssetBuffer: dados.slice(), delegate }, runningMode: 'VIDEO', ...op, ...(k === 'pose' && delegate === 'CPU' ? { outputSegmentationMasks: false } : {}) });
      T[k] = t; let ms = 1e9; for (let i = 0; i < 4; i++) { const a = performance.now(); RODA[k](vazio); if (i) ms = Math.min(ms, performance.now() - a); }
      if (!melhor || ms < melhor.ms) { melhor?.t.close(); melhor = { t, ms, delegate }; } else t.close();
      if (k !== 'hand' || ms < 14) break; // mãos: mede os dois e fica com o mais rápido. Cada tarefa ocupa um contexto gráfico, e o navegador só deixa 4 por processo
    } catch (e) { erro = e; }
  }
  if (!melhor) throw erro;
  T[k] = melhor.t; modo[k] = melhor.delegate + ' ' + melhor.ms.toFixed(0) + ' ms';
}

onmessage = async ({ data: m }) => {
  try {
    if (m.criar) { for (const [k, d] of Object.entries(m.criar)) await criar(k, d, m.base, m.wasm); return postMessage({ pronto: true, modo }); }
    if (m.zerar) { for (const k of ['hand', 'pose', 'face']) if (T[k]) RODA[k](vazio); return; } // um quadro preto faz esquecer o que vinha seguindo
    const a = performance.now(), r = RODA[m.tarefa](m.im); m.im.close?.();
    postMessage({ tarefa: m.tarefa, r, vez: m.vez, ms: performance.now() - a }, r?.masc ? [r.masc.px.buffer] : []);
  } catch (e) { postMessage({ erro: String(e?.message || e), tarefa: m.tarefa, criar: !!m.criar }); }
};
}
