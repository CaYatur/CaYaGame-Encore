// Kullanılan ses modelleri: kaynak, sürüm, boyut ve lisans tek yerde. Büyük modeller yalnızca oyuncu isteyince iner ve önbellekte kalır.
import { MODEL_HOSTS, NOTE_MODEL_URLS, ROOT } from '../config.js';
const HF = MODEL_HOSTS.hf;
export const HT = { base: HF + 'monteslu/htdemucs-web-onnx/resolve/a4a57cc0cf707e5b9a3e6ad3c2c4b21fcbe608c1/', manifest: 'htdemucs_split_manifest.json', bytes: 125881245 };
export const RO = { base: HF + 'musetric/mel-band-roformer-duality-kara2-student-onnx/resolve/48a53200678a45f88e21dc1af957f1e4b55ba5ae/', files: ['duality_kara2_student_core_t1100.onnx', 'duality_kara2_student_core_t1100.onnx.data'], bytes: 241630603 };
export const NOTE = { urls: NOTE_MODEL_URLS, bytes: 25170434 }, PITCH = ROOT + 'models/pitch.onnx', POLY = ROOT + 'models/poly.onnx';
export const ORT_GPU = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/';
export const SIZE = { quick: 0, normal: HT.bytes + NOTE.bytes, best: HT.bytes + RO.bytes + NOTE.bytes };
export const CREDITS = [
  ['HTDemucs v4', 'Meta AI / monteslu', 'MIT', 'https://huggingface.co/monteslu/htdemucs-web-onnx'],
  ['Mel-Band RoFormer (kara2 student)', 'musetric', 'Apache-2.0', 'https://huggingface.co/musetric/mel-band-roformer-duality-kara2-student-onnx'],
  ['Phoneme-informed note-level singing transcription', 'S. Yong, L. Su, J. Nam', 'MIT', 'https://github.com/seyong92/phoneme-informed-note-level-singing-transcription'],
  ['SwiftF0', 'L. Nieradzik', 'MIT', 'https://github.com/lars76/swift-f0'],
  ['Basic Pitch', 'Spotify', 'Apache-2.0', 'https://github.com/spotify/basic-pitch'],
  ['ONNX Runtime Web', 'Microsoft', 'MIT', 'https://github.com/microsoft/onnxruntime'],
  ['three.js', 'three.js authors', 'MIT', 'https://threejs.org'],
];
const CACHE = 'encore-models-v1'; const box = async () => { try { return await caches.open(CACHE); } catch (e) { return null; } };
export async function cached(mode) { if (mode === 'quick') return true; try { const c = await box(); if (!c) return false; for (const u of [HT.base + HT.manifest, HT.base + 'done', ...(mode === 'best' ? RO.files.map((f) => RO.base + f) : [])]) if (!(await c.match(u))) return false; for (const u of NOTE.urls) if (await c.match(u)) return true; } catch (e) { /* önbellek kapalı */ } return false; }
export async function markDone() { const c = await box(); if (c) await c.put(HT.base + 'done', new Response('1')).catch(() => {}); }
export async function clearModels() { try { await caches.delete(CACHE); } catch (e) { /* yok */ } }
// Akışla indirir, ilerlemeyi bayt olarak bildirir; yarım inen dosya önbelleğe yazılmaz
export async function fetchModel(urls, onBytes, sig) {
  const c = await box(); let err = null; for (const u of [].concat(urls)) { try { const hit = c && await c.match(u); if (hit) { const b = await hit.arrayBuffer(); onBytes(b.byteLength); return new Uint8Array(b); } const r = await fetch(u, { signal: sig }); if (!r.ok || !r.body) throw new Error('HTTP ' + r.status); const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), P = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; P.push(value); n += value.length; onBytes(value.length); } if (total && !r.headers.get('content-encoding') && n !== total) throw new Error('eksik dosya'); const o = new Uint8Array(n); let k = 0; for (const p of P) { o.set(p, k); k += p.length; } if (c) { try { await c.put(u, new Response(o, { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) { /* yer yok: önbelleksiz sürer */ } } return o; } catch (e) { err = e; if (sig && sig.aborted) throw e; } } throw err || new Error('indirilemedi');
}
