// Oyuncunun şarkıları. Kanallar IndexedDB'de durur. Oyun sitesinin kısıtlı çerçevesinde IndexedDB yoktur: orada şarkı sıkıştırılıp
// sitenin oyuna ayırdığı yere (CaYaGame.files) yazılır. İkisi de yoksa oturum boyunca bellekte kalır.
import { unpack, pack, buildAll, DIFFS } from '../core/chart.js'; import { trimMark } from '../audio/engine.js'; import { MARK, packSong, openPack, join4, canEncode, idOk } from '../online/pack.js'; import { onSite } from '../config.js';
const DB = 'encore-songs'; let db = null, mem = new Map(), metas = [], guest = new Map(); // guest: odadaki arkadaşların şarkıları, kitaplığa yazılmaz
const open = () => new Promise((ok) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('audio'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch (e) { ok(null); } });
const rq = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), st = (n, m = 'readonly') => db.transaction(n, m).objectStore(n);
let site = null; const K = (id, w) => `song:${id}:${w}`, soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('yanıt yok')), ms))]);
// Sitedeki şarkılar: 'song:<kimlik>:meta' (JSON) ve 'song:<kimlik>:pack' (sesiyle birlikte paket)
async function siteInit() { try { const F = onSite() && window.CaYaGame.files; if (!F) return; const keys = (await soon(F.list(), 4000)).map((x) => x.key); site = F; const L = []; for (const k of keys) { const m = /^song:(own-[a-z0-9]+):meta$/.exec(k); if (!m || !idOk(m[1])) continue; if (!keys.includes(K(m[1], 'pack'))) { F.remove(k).catch(() => {}); continue; } try { const r = JSON.parse(new TextDecoder().decode(await F.get(k))); if (r.id === m[1] && r.info && r.song) L.push(r); } catch (e) { console.warn(e); } } metas = L.sort((a, b) => b.at - a.at); } catch (e) { site = null; } }
const putMeta = (rec) => site.put(K(rec.id, 'meta'), new TextEncoder().encode(JSON.stringify(rec)));
async function sitePack(id) { const b = site && await site.get(K(id, 'pack')); return b ? openPack(new Uint8Array(b), id) : null; }
const decode = async (ctx, A) => { const out = {}; for (const k in A) out[k] = trimMark(ctx, await ctx.decodeAudioData(A[k].slice().buffer), MARK); return out; };
export const own = {
  get persistent() { return !!(db || site); },
  async init() { db = await open(); if (!db) return siteInit(); if (db) { try { metas = (await rq(st('meta').getAll())).sort((a, b) => b.at - a.at); } catch (e) { metas = []; } } },
  list() { return metas.map((m) => m.info); },
  raw(id) { return metas.find((m) => m.id === id); },
  addGuest(p) { guest.set(p.rec.id, p); }, dropGuest(id) { guest.delete(id); }, isGuest(id) { return !this.raw(id) && guest.has(id); },
  // Odaya gönderilecek paket hazır duruyorsa yeniden sıkıştırılmaz; başlığına güncel notalar yazılır
  async packed(id) { const m = this.raw(id); if (!m || !site) return null; try { const p = await sitePack(id); return p && join4({ id, info: m.info, song: m.song, charts: m.charts || null }, Object.entries(p.audio)); } catch (e) { return null; } },
  async pcm(id) { const a = mem.get(id) || (db && await rq(st('audio').get(id))); if (!a) throw new Error('ses yok'); return a; },
  // rec: { id, info, song, charts (paketli), at }, audio: { kanal: { sr, ch: [Int16Array] } }
  async save(rec, audio, onProg) { rec.at = rec.at || Date.now(); metas = [rec, ...metas.filter((m) => m.id !== rec.id)]; if (db) { try { if (audio) await rq(st('audio', 'readwrite').put(audio, rec.id)); await rq(st('meta', 'readwrite').put(rec)); } catch (e) { if (audio) mem.set(rec.id, audio); return false; } } else { if (audio) mem.set(rec.id, audio); if (site) { try { if (audio) { if (!(await canEncode())) return false; await site.put(K(rec.id, 'pack'), await packSong(rec, audio, onProg)); } if (audio || (await site.list()).some((x) => x.key === K(rec.id, 'pack'))) await putMeta(rec); } catch (e) { console.warn('şarkı saklanamadı', e && e.message); if (audio) for (const w of ['pack', 'meta']) site.remove(K(rec.id, w)).catch(() => {}); return false; } } } return true; },
  async remove(id) { metas = metas.filter((m) => m.id !== id); mem.delete(id); if (db) { await rq(st('meta', 'readwrite').delete(id)); await rq(st('audio', 'readwrite').delete(id)); } else if (site) for (const w of ['meta', 'pack']) await site.remove(K(id, w)).catch(() => {}); },
  async data(id) { const m = this.raw(id) || (guest.get(id) || {}).rec; if (!m) throw new Error('şarkı yok'); return { song: m.song, charts: m.charts ? Object.fromEntries(Object.entries(m.charts).map(([p, c]) => [p, Object.fromEntries(DIFFS.map((d) => [d, unpack(c[d])]))])) : buildAll(m.song) }; },
  async setCharts(id, charts) { const m = this.raw(id); if (!m) return; m.charts = Object.fromEntries(Object.entries(charts).map(([p, c]) => [p, Object.fromEntries(DIFFS.map((d) => [d, pack(c[d])]))])); await this.save(m); },
  async audio(ctx, id) { if (this.isGuest(id)) return decode(ctx, guest.get(id).audio); if (site && !mem.has(id)) { const p = await sitePack(id); if (p) return decode(ctx, p.audio); } const out = {}, a = await this.pcm(id); for (const k in a) { const { sr, ch } = a[k], b = ctx.createBuffer(ch.length, ch[0].length, sr); ch.forEach((x, i) => { const f = b.getChannelData(i); for (let j = 0; j < x.length; j++) f[j] = x[j] / 32767; }); out[k] = b; } return out; },
};
