// Şarkı kitaplığı: gömülü demolar ve oyuncunun kendi şarkıları
import { loadStem } from './audio/engine.js'; import { buildAll, unpack, PARTS, DIFFS } from './core/chart.js'; import { playable } from './core/hands.js'; import { ROOT } from './config.js'; import { own } from './own/library.js';
let index = null; const cache = new Map();
export async function songIndex() { if (!index) index = await (await fetch(ROOT + 'songs/index.json')).json(); return [...index, ...own.list()]; }
export const metaOf = async (id) => (await songIndex()).find((s) => s.id === id);
export async function songData(id) { if (cache.has(id)) return cache.get(id); let d; if (id.startsWith('own-')) d = await own.data(id); else { const song = await (await fetch(ROOT + 'songs/' + id + '/song.json')).json(); d = { song, charts: song.charts ? playable(Object.fromEntries(Object.entries(song.charts).map(([p, c]) => [p, Object.fromEntries(DIFFS.map((k) => [k, unpack(c[k])]))]))) : buildAll(song) }; } cache.set(id, d); return d; }
export const forget = (id) => { cache.delete(id); bufs.delete(id); };
const bufs = new Map(); // son şarkı bellekte kalır
export async function songAudio(ctx, id, onProg) {
  if (bufs.has(id)) return bufs.get(id); const { song } = await songData(id); let out = {}; if (id.startsWith('own-')) out = await own.audio(ctx, id); else { const p = {}, names = song.stems; const rep = () => { let a = 0, b = 0; for (const k of names) { a += (p[k] || [0, 1])[0]; b += (p[k] || [0, 2.5e6])[1] || 2.5e6; } if (onProg) onProg(Math.min(1, a / b)); }; const r = await Promise.all(names.map((k) => loadStem(ctx, ROOT + 'songs/' + id + '/' + k + '.mp3', song.mark, (a, b) => { p[k] = [a, b]; rep(); }))); names.forEach((k, i) => { out[k] = r[i]; }); }
  bufs.clear(); bufs.set(id, out); return out;
}
export { PARTS, DIFFS };
