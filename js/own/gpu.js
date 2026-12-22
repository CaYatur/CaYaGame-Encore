/* Büyük modeller ekran kartında (WebGPU) çalışır. Bu dosya işçide de ana sayfada da yüklenebilir: oyun sitesinin kısıtlı
   çerçevesinde işçiler WebGPU göremez, orada işçi yalnız sesi hazırlar ve modeli ana sayfaya çalıştırtır. */
import { HT, RO, ORT_GPU, fetchModel, markDone } from './models.js';
export const hasGpu = () => !!(self.navigator && navigator.gpu);
export async function probeGpu() { try { const a = hasGpu() && await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), i = a && a.info; return { gpu: !!a, card: i ? { v: i.vendor || '', a: i.architecture || '', d: i.description || '' } : null }; } catch (e) { return { gpu: false, card: null }; } }
let ort = null, S = {}; async function lib() { if (ort) return ort; const o = await import(ORT_GPU + 'ort.webgpu.min.mjs'); o.env.wasm.numThreads = 1; o.env.wasm.wasmPaths = ORT_GPU; o.env.logLevel = 'error'; try { o.env.webgpu.powerPreference = 'high-performance'; } catch (e) { /* eski sürüm */ } return (ort = o); }
// HTDemucs parça parça çalışır; ilk parçadaki karmaşık işlemler işlemcide kalır
async function loadHt(dl) { const o = await lib(), mf = JSON.parse(new TextDecoder().decode(await fetchModel(HT.base + HT.manifest, () => {}))), P = []; for (const p of mf.pieces) P.push(await fetchModel(HT.base + p.file, dl)); await markDone(); const s = []; for (let i = 0; i < P.length; i++) { s.push(await o.InferenceSession.create(P[i], { executionProviders: i === 0 ? ['wasm'] : ['webgpu', 'wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 })); P[i] = null; } return { mf, s }; }
async function loadRo(dl) { const o = await lib(), a = await fetchModel(RO.base + RO.files[0], dl), b = await fetchModel(RO.base + RO.files[1], dl); return o.InferenceSession.create(a, { executionProviders: ['webgpu'], graphOptimizationLevel: 'all', logSeverityLevel: 3, externalData: [{ path: RO.files[1], data: b }] }); }
export const gpu = {
  async load(k, dl) { if (!S[k]) S[k] = await (k === 'ht' ? loadHt : loadRo)(dl); return true; },
  async ro(X) { const o = ort, s = S.ro, r = await s.run({ [s.inputNames[0]]: new o.Tensor('float32', X, [1, 2050, 1100, 2]) }), q = r[s.outputNames[0]]; return q.data || q.getData(); },
  async ht(wave, mag) { const o = ort, { mf, s } = S.ht, m = { mix: new o.Tensor('float32', wave, [1, 2, 343980]), mag: new o.Tensor('float32', mag, [1, 4, 2048, 336]) }; for (let i = 0; i < s.length; i++) { const f = {}; for (const k of mf.pieces[i].inputs) f[k] = m[k]; Object.assign(m, await s[i].run(f)); } return { time: m[mf.outputs.time].data, freq: m[mf.outputs.freq].data }; },
  async free(k) { const x = S[k]; delete S[k]; if (!x) return; for (const s of x.s || [x]) { try { await s.release(); } catch (e) { /* zaten kapalı */ } } },
};
