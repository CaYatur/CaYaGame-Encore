// Oyuncunun şarkıları. Kanallar IndexedDB'de durur; tarayıcı izin vermezse oturum boyunca bellekte.
import { unpack, pack, buildAll, DIFFS } from '../core/chart.js'; import { trimMark } from '../audio/engine.js'; import { MARK } from '../online/pack.js';
const DB = 'encore-songs'; let db = null, mem = new Map(), metas = [], guest = new Map(); // guest: odadaki arkadaşların şarkıları, kitaplığa yazılmaz
const open = () => new Promise((ok) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('audio'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch (e) { ok(null); } });
const rq = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), st = (n, m = 'readonly') => db.transaction(n, m).objectStore(n);
export const own = {
  get persistent() { return !!db; },
  async init() { db = await open(); if (db) { try { metas = (await rq(st('meta').getAll())).sort((a, b) => b.at - a.at); } catch (e) { metas = []; } } },
  list() { return metas.map((m) => m.info); },
  raw(id) { return metas.find((m) => m.id === id); },
  addGuest(p) { guest.set(p.rec.id, p); }, dropGuest(id) { guest.delete(id); }, isGuest(id) { return !this.raw(id) && guest.has(id); },
  async pcm(id) { const a = mem.get(id) || (db && await rq(st('audio').get(id))); if (!a) throw new Error('ses yok'); return a; },
  // rec: { id, info, song, charts (paketli), at }, audio: { kanal: { sr, ch: [Int16Array] } }
  async save(rec, audio) { rec.at = rec.at || Date.now(); metas = [rec, ...metas.filter((m) => m.id !== rec.id)]; if (db) { try { if (audio) await rq(st('audio', 'readwrite').put(audio, rec.id)); await rq(st('meta', 'readwrite').put(rec)); } catch (e) { if (audio) mem.set(rec.id, audio); return false; } } else if (audio) mem.set(rec.id, audio); return true; },
  async remove(id) { metas = metas.filter((m) => m.id !== id); mem.delete(id); if (db) { await rq(st('meta', 'readwrite').delete(id)); await rq(st('audio', 'readwrite').delete(id)); } },
  async data(id) { const m = this.raw(id) || (guest.get(id) || {}).rec; if (!m) throw new Error('şarkı yok'); return { song: m.song, charts: m.charts ? Object.fromEntries(Object.entries(m.charts).map(([p, c]) => [p, Object.fromEntries(DIFFS.map((d) => [d, unpack(c[d])]))])) : buildAll(m.song) }; },
  async setCharts(id, charts) { const m = this.raw(id); if (!m) return; m.charts = Object.fromEntries(Object.entries(charts).map(([p, c]) => [p, Object.fromEntries(DIFFS.map((d) => [d, pack(c[d])]))])); await this.save(m); },
  async audio(ctx, id) { const out = {}; if (this.isGuest(id)) { const G = guest.get(id).audio; for (const k in G) out[k] = trimMark(ctx, await ctx.decodeAudioData(G[k].slice().buffer), MARK); return out; } const a = await this.pcm(id); for (const k in a) { const { sr, ch } = a[k], b = ctx.createBuffer(ch.length, ch[0].length, sr); ch.forEach((x, i) => { const f = b.getChannelData(i); for (let j = 0; j < x.length; j++) f[j] = x[j] / 32767; }); out[k] = b; } return out; },
};
