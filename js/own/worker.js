// Kendi şarkıların işçisi: modelleri indirir, kanallarına ayırır, notaları çıkarır. Ses bu tarayıcıdan çıkmaz.
import { ROOT } from '../config.js'; import { fetchGz } from '../gz.js'; import { NOTE, LIGHT, setStore, PITCH, POLY, SIZE, fetchModel, cached } from './models.js'; import { gpu as near, hasGpu, probeGpu } from './gpu.js'; import { htdemucs, roformer, lightSplit, quickSplit, residue, htPre, htPost, roPre, roPost } from './separate.js'; import { analyse, partEvents, beatsOf } from './analyse.js'; import { Pool, poolSize } from './pool.js'; import { mono } from './dsp.js';
let ortC = null, S = {}; const post = (m, t) => self.postMessage(m, t || []);
async function cpu() { if (ortC) return ortC; const o = await import(ROOT + 'vendor/ort/ort.wasm.min.mjs'); o.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1; o.env.wasm.wasmPaths = { mjs: ROOT + 'vendor/ort/ort-wasm-simd-threaded.mjs' }; o.env.wasm.wasmBinary = S.bin ||= await fetchGz(ROOT + 'vendor/ort/ort-wasm-simd-threaded.wasm'); return (ortC = o); }
// Site çerçevesinde işçi WebGPU göremez: model ana sayfada çalışır, veriler devredilerek gider gelir (js/worker.js)
const far = { load: (k) => ask('gpu.load', k), ro: (X) => ask('gpu.ro', X.slice()), ht: (wave, mag) => ask('gpu.ht', { wave, mag }), free: (k) => ask('gpu.free', k) }; const G = () => (hasGpu() ? near : far);
// Oyun sitesinde dosya deposu ana sayfadadır; istek numarasıyla sorulur
const wait = new Map(); let seq = 0; const ask = (m, k, b) => new Promise((ok, no) => { const id = ++seq; wait.set(id, [ok, no]); post({ ask: m, id, key: k, data: b }, b ? [b] : k && k.wave ? [k.wave.buffer, k.mag.buffer] : k instanceof Float32Array ? [k.buffer] : []); });
const small = async (u) => new Uint8Array(await (await fetch(u)).arrayBuffer());
const prog = (stage, f, x = {}) => post({ progress: f, stage, ...x });
// ---- Modeller. Baytlar B'de durur; oturum ilk kullanılacağı yerde (burada ya da yardımcı işçide) açılır.
const B = {}, eo = { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 }, ses = async (k) => { const o = await cpu(); return (S[k] ||= o.InferenceSession.create(B[k], eo)); };
const DO = {
  init: (v) => { S.bin = v.bin; Object.assign(B, v.B); },
  f0: async (x) => { const s = await ses('f0'), T = ortC.Tensor, r = await s.run({ audio: new T('float32', x, [1, x.length]), fmin: new T('float32', [60], []), fmax: new T('float32', [1200], []) }); return { pitch: r.pitch.data, conf: r.confidence.data }; },
  poly: async (x) => { const s = await ses('poly'), T = ortC.Tensor, r = await s.run({ 'serving_default_input_2:0': new T('float32', x, [1, 43844, 1]) }); return { nt: r['StatefulPartitionedCall:1'].data, on: r['StatefulPartitionedCall:2'].data }; },
  note: async ({ mel, t }) => { const s = await ses('note'), T = ortC.Tensor; return (await s.run({ mel: new T('float32', mel, [1, t, 80]) })).p.data; },
  sep: async ({ k, X }) => { const s = await ses(k), T = ortC.Tensor; return (await s.run({ x: new T('float32', X, [2, 1, 512, 1024]) })).y.data; },
  free: async () => { for (const k of ['lv', 'la']) { const s = S[k]; delete S[k]; delete B[k]; if (s) { try { await (await s).release(); } catch (e) { /* kapalı */ } } } },
  quick: ({ ch, o }) => quickSplit(ch, () => {}, o), htPre, htPost, roPre, roPost, beats: (m) => beatsOf(m), part: ({ k, st, beats }) => partEvents(k, st, beats, { poly: DO.poly }),
};
let pool = null; const run1 = (fn, a, side) => (pool ? pool.run(fn, a, side) : DO[fn](a));
function helpers() { const n = poolSize(); if (!n || pool) return; pool = new Pool(n, (fn, a) => DO[fn](a)); if (!pool.n) { pool = null; return; } pool.init({ bin: S.bin, B: { ...B } }); }
async function runners(note, dl) {
  await cpu(); B.f0 ||= await small(PITCH); B.poly ||= await small(POLY); if (note) B.note ||= await fetchModel(NOTE.urls, dl); return () => { const f0 = (x) => run1('f0', x), nt = B.note ? (mel, t) => run1('note', { mel, t }) : null, R = { f0, note: nt }; if (pool) { f0.par = pool.n * 2; if (nt) nt.par = pool.n * 2; R.part = (k, st, beats) => run1('part', { k, st, beats }); } else R.poly = DO.poly; return R; };
}
// Hafif ayırma işlemcide çalışır; ekran kartı ya da WebGPU istemez
let rough = false, fell = false; async function light(dl) { await cpu(); for (const [i, k] of ['lv', 'la'].entries()) B[k] ||= await fetchModel(LIGHT.urls[i], dl); }
const lrun = async (X) => { const [voc, acc] = await Promise.all([run1('sep', { k: 'lv', X }, 0), run1('sep', { k: 'la', X }, 1)]); return { voc, acc }; };
// Vuruş izi yalnız mikse bakar: kanallar ayrılırken bir yardımcıda önden çıkar
let bts = null; const early = (ch) => { if (pool && !bts) { bts = run1('beats', mono(ch)); bts.catch(() => {}); } };
async function split(ch, mode, dl) {
  if (mode === 'quick') { try { await light(dl); } catch (x) { console.warn(x); rough = true; return quickSplit(ch, (f) => prog('split', f)); } helpers(); early(ch); prog('split', 0); const r = await lightSplit(ch, lrun, (f, eta) => prog('split', f, { eta }), pool); if (pool) for (const w of pool.W) w.w.postMessage({ h: 0, fn: 'free' }); await DO.free(); return r; } const g = G(); let src = ch, voc = null, k0 = 0, kw = 1;
  if (mode === 'best') { await g.load('ro', dl); helpers(); early(ch); prog('split', 0); voc = (await roformer(ch, (X) => g.ro(X), (f, eta) => prog('split', f * 0.6, { eta }), pool)).vocals; await g.free('ro'); src = ch.map((x, h) => { const y = new Float32Array(x.length); for (let i = 0; i < y.length; i++) y[i] = x[i] - voc[h][i] / 32767; return y; }); k0 = 0.6; kw = 0.4; }
  await g.load('ht', dl); helpers(); early(ch); prog('split', k0); const r = await htdemucs(src, (wave, mag) => g.ht(wave, mag), (f, eta) => prog('split', k0 + kw * f, { eta }), pool);
  return { vocals: voc || r.vocals, drums: r.drums, bass: r.bass, lead: r.other };
}
self.onmessage = async (e) => {
  const q = e.data; if (q.h !== undefined) { try { const v = await DO[q.fn](q.args); if (q.h) { const tr = new Set(), walk = (x, d) => { if (ArrayBuffer.isView(x)) { if (x.byteLength === x.buffer.byteLength) tr.add(x.buffer); } else if (x && typeof x === 'object' && d < 3) for (const k in x) { if (Array.isArray(x) && x.length > 64) break; walk(x[k], d + 1); } }; walk(v, 0); post({ h: q.h, v }, [...tr]); } } catch (x) { if (q.h) post({ h: q.h, err: String((x && x.message) || x) }); } return; } if (q.re) { const w = wait.get(q.re); wait.delete(q.re); if (w) { if (q.err) w[1](new Error(q.err)); else w[0](q.v); } return; } if (q.files) setStore({ get: (k) => ask('get', k), put: (k, b) => ask('put', k, b), keys: () => ask('keys') }); try {
    if (q.cmd === 'probe') { const g = await probeGpu(); return post({ ...g, quick: await cached('quick'), normal: await cached('normal'), best: await cached('best') }); }
    rough = fell = false; bts = null; const total = SIZE[q.mode] || 0; let got = 0; const dl = (n) => { got += n; prog('load', Math.min(1, got / total), { got, total }); }; let run = null, note = true; try { run = await runners(note, dl); } catch (x) { if (!note) throw x; run = await runners(false, dl); note = false; }
    let st = q.stems; if (!st) { try { st = await split(q.mix, q.mode, dl); } catch (x) { if (q.mode === 'quick') throw x; console.warn(x); fell = String((x && x.message) || x); for (const k of ['ro', 'ht']) await G().free(k); got = 0; st = await split(q.mix, 'quick', dl); } }  const T = {}; for (const k of ['vocals', 'lead', 'bass', 'drums']) if (st[k]) T[k] = st[k]; T.back = residue(q.mix, T); helpers(); prog('notes', 0); const song = await analyse(q.mix, T, run(), { beats: bts, lyrics: q.lyrics, bpb: q.bpb, clean: q.mode === 'best' && !fell, prog: (f) => prog('notes', f) }); const tr = Object.values(T).flat().map((x) => x.buffer); post({ song, stems: T, noteModel: note, rough: rough || !note, fell }, [...new Set(tr)]);
    if (pool) { pool.close(); pool = null; }
  } catch (x) { console.error(x); post({ error: String((x && x.message) || x) }); }
};
