// Kullanılan ses modelleri: kaynak, sürüm, boyut ve lisans tek yerde. Büyük modeller yalnızca oyuncu isteyince iner ve önbellekte kalır.
import { MODEL_HOSTS, NOTE_MODEL_URLS, LIGHT_MODEL_URLS, ROOT } from '../config.js';
const HF = MODEL_HOSTS.hf;
export const HT = { base: HF + 'monteslu/htdemucs-web-onnx/resolve/a4a57cc0cf707e5b9a3e6ad3c2c4b21fcbe608c1/', manifest: 'htdemucs_split_manifest.json', bytes: 125881245 };
export const RO = { base: HF + 'musetric/mel-band-roformer-duality-kara2-student-onnx/resolve/48a53200678a45f88e21dc1af957f1e4b55ba5ae/', files: ['duality_kara2_student_core_t1100.onnx.data'], bytes: 235400588, graph: ROOT + 'models/vocal-graph.onnx' }; // Ağırlıklar yayıncısından iner; şema bizde: özgünündeki kimi katmanlar tarayıcının ekran kartı yolunda yoktu, işlemciye düşüp 30 kat yavaşlatıyordu
export const LIGHT = { urls: LIGHT_MODEL_URLS, bytes: 39362041 };
export const NOTE = { urls: NOTE_MODEL_URLS, bytes: 25170434 }, PITCH = ROOT + 'models/pitch.onnx', POLY = ROOT + 'models/poly.onnx';
export const ORT_GPU = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/';
export const SIZE = { quick: LIGHT.bytes + NOTE.bytes, stems: NOTE.bytes, normal: HT.bytes + NOTE.bytes, best: HT.bytes + RO.bytes + NOTE.bytes };
export const CREDITS = [
  ['Spleeter', 'Deezer', 'MIT', 'https://github.com/deezer/spleeter'],
  ['HTDemucs v4', 'Meta AI / monteslu', 'MIT', 'https://huggingface.co/monteslu/htdemucs-web-onnx'],
  ['Mel-Band RoFormer (kara2 student)', 'musetric', 'Apache-2.0', 'https://huggingface.co/musetric/mel-band-roformer-duality-kara2-student-onnx'],
  ['Phoneme-informed note-level singing transcription', 'S. Yong, L. Su, J. Nam', 'MIT', 'https://github.com/seyong92/phoneme-informed-note-level-singing-transcription'],
  ['SwiftF0', 'L. Nieradzik', 'MIT', 'https://github.com/lars76/swift-f0'],
  ['Basic Pitch', 'Spotify', 'Apache-2.0', 'https://github.com/spotify/basic-pitch'],
  ['ONNX Runtime Web', 'Microsoft', 'MIT', 'https://github.com/microsoft/onnxruntime'],
  ['three.js', 'three.js authors', 'MIT', 'https://threejs.org'],
];
/* İnen modeller nerede durur: kendi sayfasında tarayıcının önbelleğinde; oyun sitesinde çerçevenin önbelleği kapalı olduğundan
   sitenin oyuna ayırdığı yerde (CaYaGame.files). İşçi o yere ana sayfa üzerinden ulaşır; saklanamazsa model her seferinde iner. */
const CACHE = 'encore-models-v1'; const own = { get: async (k) => { const r = await (await caches.open(CACHE)).match(k); return r ? r.arrayBuffer() : null; }, put: async (k, b) => { await (await caches.open(CACHE)).put(k, new Response(b, { headers: { 'content-type': 'application/octet-stream' } })); }, keys: async () => (await (await caches.open(CACHE)).keys()).map((r) => r.url) };
let store = own; export const setStore = (s) => { store = s; }; const got = async (k) => { try { return await store.get(k); } catch (e) { return null; } }, keep = async (k, b) => { try { await store.put(k, b); } catch (e) { console.warn('model saklanamadı', e && e.message); } };
export async function cached(mode) { try { const K = new Set(await store.keys()), L = mode === 'quick' ? LIGHT.urls : [HT.base + HT.manifest, HT.base + 'done', ...(mode === 'best' ? RO.files.map((f) => RO.base + f) : [])]; return L.every((u) => K.has(u)) && NOTE.urls.some((u) => K.has(u)); } catch (e) { return false; } }
export const markDone = () => keep(HT.base + 'done', new Uint8Array([49]).buffer);
export async function clearModels() { try { const G = self.CaYaGame; if (G && G.env === 'hub') { for (const x of await G.files.list()) if (!x.key.startsWith('song:')) await G.files.remove(x.key); } else await caches.delete(CACHE); } catch (e) { /* yok */ } }
// Akışla indirir, ilerlemeyi bayt olarak bildirir; yarım inen dosya önbelleğe yazılmaz
export async function fetchModel(urls, onBytes, sig) {
  let err = null; for (const u of [].concat(urls)) { try { const hit = await got(u); if (hit) { onBytes(hit.byteLength); return new Uint8Array(hit); } const r = await fetch(u, { signal: sig }); if (!r.ok || !r.body) throw new Error('HTTP ' + r.status); const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), P = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; P.push(value); n += value.length; onBytes(value.length); } if (total && !r.headers.get('content-encoding') && n !== total) throw new Error('eksik dosya'); const o = new Uint8Array(n); let k = 0; for (const p of P) { o.set(p, k); k += p.length; } P.length = 0; await keep(u, store === own ? o : o.slice().buffer); return o; } catch (e) { err = e; if (sig && sig.aborted) throw e; } } throw err || new Error('indirilemedi');
}
