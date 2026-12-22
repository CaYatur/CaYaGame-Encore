// Ortak konser listesi ve şarkı paylaşımı. Listeyi oda sahibi yazar; şarkının sesi onu isteyen oyuncuya parça parça gider.
// Özel odada önce doğrudan bağlantı (WebRTC) denenir. Herkese açık odada ya da bağlantı kurulamazsa parçalar odanın kendi kanalından geçer.
import { own } from '../own/library.js'; import { forget } from '../songs.js'; import { packSong, openPack, canEncode, idOk, CHUNK, MAX } from './pack.js';
const R = () => window.CaYaGame.rooms, now = () => performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), quiet = (p) => { if (p && p.catch) p.catch(() => {}); return p; };
export const LIST_MAX = 20, OWN_MAX = 5; const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }], str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
export const missing = (got, n) => { const o = []; for (let i = 0; i < n; i++) if (!got[i]) { const a = i; while (i + 1 < n && !got[i + 1]) i++; o.push([a, i]); if (o.length >= 100) break; } return o; };
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096)); return btoa(s); }, un64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
export function cleanEntry(e, by) { if (!e || typeof e !== 'object') return null; const o = { u: str(e.u, 16), id: str(e.id, 40), by }; if (!/^[a-z0-9]{4,16}$/.test(o.u) || !o.id) return null; if (!e.own) return /^[a-z]{2,20}$/.test(o.id) ? o : null; if (!idOk(o.id) || !Number.isInteger(e.size) || e.size < 100 || e.size > MAX) return null; return { ...o, own: 1, size: e.size, t: str(e.t, 80), a: str(e.a, 80), look: str(e.look, 12), dur: Number.isFinite(e.dur) ? e.dur : 0 }; }
let app = null, timer = null, changed = () => {}, room = null, away = false, hl = null, out = 0, dl = null, last = '', lastAt = 0, sendBusy = false;
const packs = new Map(), bad = new Map(), making = new Map(), relayTo = new Map(), pcs = new Map(), direct = new Map(), slow = new Map(), notes = new Map();
const S = () => (R().state || {}), players = () => (R().players || []).filter((p) => p.connected !== false), st = (id) => S()['players.' + id + '.sh'] || {};
const has = (id) => !idOk(id) || !!own.raw(id) || own.isGuest(id);
export const share = {
  inRoom: () => !!(window.CaYaGame && window.CaYaGame.rooms && R().inRoom),
  // Eklenmekte olan şarkılar: seçildiği an 'add', oda onaylayınca 'ok', on saniyede onay gelmezse 'no'
  making, notes, noted() { let ch = false; const C = S().list, L = Array.isArray(C) ? C : []; for (const [u, n] of notes) { const age = now() - n.at; if (n.s !== 'ok' && L.some((e) => e && e.u === u)) { n.s = 'ok'; n.at = now(); ch = true; } else if (n.s === 'add' && n.sent && now() - n.sent > 10000) { n.s = 'no'; n.at = now(); ch = true; } else if ((n.s === 'ok' && age > 3500) || (n.s === 'no' && age > 9000)) { notes.delete(u); ch = true; } } return ch; },
  get away() { return away; }, setAway(v) { away = v; push(true); },
  list() { const l = hl && R().isHost ? hl : S().list; return Array.isArray(l) ? l : []; },
  isAway: (pid) => (pid === R().me ? away : !!st(pid).r), has, bad: (id) => (bad.get(id) || 0) >= 4,
  get dl() { return dl && { id: dl.id, f: dl.n / dl.total, slow: !dl.direct }; },
  // Oyuncunun bu şarkıdaki durumu: 'ok', 'away', 'bad' ya da indirme oranı (0-1)
  of(pid, id) { if (pid === R().me) return away ? 'away' : has(id) ? 'ok' : this.bad(id) ? 'bad' : dl && dl.id === id ? dl.n / dl.total : 0; const s = st(pid); if (s.r) return 'away'; if (!idOk(id) || (s.h || []).includes(id)) return 'ok'; if ((s.b || []).includes(id)) return 'bad'; return s.d && s.d[0] === id ? s.d[1] / 100 : 0; },
  // Başlamadan önce beklenecek oyuncular
  waiting(id) { return players().filter((p) => typeof this.of(p.id, id) === 'number'); }, players,
  write(l) { hl = l; out++; const p = R().setState('list', l); const f = () => { if (--out <= 0) { out = 0; hl = null; } changed(); }; if (p && p.then) p.then(f, f); else f(); changed(); },
  apply(d, from) { if (!R().isHost) return; const L = this.list(); if (d.k === 'la') { const e = cleanEntry(d.e, from); if (!e || L.length >= LIST_MAX || L.some((x) => x.u === e.u || (e.own && x.id === e.id)) || (e.own && L.filter((x) => x.own && x.by === from).length >= OWN_MAX)) return; this.write([...L, e]); } else if (d.k === 'ld') { const e = L.find((x) => x.u === d.u); if (e && (from === R().me || e.by === from)) this.write(L.filter((x) => x !== e)); } },
  tell(d) { if (R().isHost) this.apply(d, R().me); else quiet(R().send(d, { to: 'host' })); },
  up(u) { const L = this.list().slice(), i = L.findIndex((x) => x.u === u); if (i > 0 && R().isHost) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; this.write(L); } },
  remove(u) { this.tell({ k: 'ld', u }); }, done(u) { if (R().inRoom && R().isHost) this.apply({ k: 'ld', u }, R().me); },
  // Şarkıyı listeye ekler; kendi şarkınsa önce paketler. Sonuç: null ya da hata anahtarı
  async add(id) { const u = Math.random().toString(36).slice(2, 10).padEnd(6, '0'), n = { id, s: 'add', at: now(), sent: 0 }; notes.set(u, n); changed(); const e = await this.put(id, u, n); if (e) { notes.delete(u); changed(); } return e; },
  async put(id, u, n) {
    const L = this.list(); if (L.length + making.size >= LIST_MAX) return 'net.full'; if (!idOk(id)) { n.sent = now(); this.tell({ k: 'la', e: { u, id } }); return null; }
    if (making.has(id) || L.some((e) => e.id === id)) return 'net.dup'; if (L.filter((e) => e.own && e.by === R().me).length + making.size >= OWN_MAX) return 'net.ownMax'; const me = room, m = own.raw(id); if (!m) return 'net.noEnc';
    try { const p = await make(id); freshAt.set(id, now()); if (room !== me || !R().inRoom) { notes.delete(u); return null; } push(true); n.sent = now(); this.tell({ k: 'la', e: { u, id, own: 1, size: p.length, t: m.info.title, a: m.info.artist, look: m.info.look, dur: m.info.dur } }); return null; } catch (e) { console.error(e); return e.message === 'paket büyük' ? 'net.big' : 'net.noEnc'; }
  },
  ensure(id, ms = 120000) { const t0 = now(); return new Promise((ok, no) => { const f = () => { if (has(id)) ok(); else if (!R().inRoom || this.bad(id) || now() - t0 > ms) no(new Error('şarkı gelmedi')); else setTimeout(f, 200); }; f(); }); },
  start(a, on) { changed = on; if (app) return; app = a; const g = window.CaYaGame; g.on('message', ({ from, data }) => { if (data && typeof data === 'object') message(from, data); }); for (const e of ['room', 'room-closed', 'kicked']) g.on(e, sync); g.on('player-leave', (p) => { if (p && p.id) drop(p.id); }); timer = setInterval(tick, 400); sync(); },
};
async function make(id) { if (packs.has(id)) return packs.get(id); if (!(await canEncode())) throw new Error('kodlayıcı yok'); making.set(id, 0); changed(); try { const u = (await own.packed(id)) || await packSong(own.raw(id), await own.pcm(id), (f) => { making.set(id, f); changed(); }); packs.set(id, u); freshAt.set(id, now()); return u; } finally { making.delete(id); changed(); } }
function sync() { const c = R().inRoom ? R().code : null; if (c === room) return; room = c; reset(); }
function reset() { for (const id of packs.keys()) if (own.isGuest(id)) { own.dropGuest(id); forget(id); } packs.clear(); notes.clear(); bad.clear(); relayTo.clear(); slow.clear(); [...pcs.values()].forEach((c) => c.pc.close()); pcs.clear(); direct.clear(); dl = null; hl = null; out = 0; last = ''; changed(); }
function drop(pid) { relayTo.delete(pid); for (const [k, c] of pcs) if (c.peer === pid) { c.pc.close(); pcs.delete(k); } direct.delete(pid); if (dl && dl.src === pid) { dl.src = null; } }
// Kendi durumum: elimdeki paketler, inen şarkı, açılmayanlar
function push(force) { if (!R().inRoom) return; const v = { h: [...packs.keys()], d: dl ? [dl.id, Math.floor(dl.n / dl.total * 100)] : 0, b: [...bad.keys()].filter((i) => share.bad(i)), r: away ? 1 : 0 }, k = JSON.stringify(v); if (k === last || (!force && now() - lastAt < 1000)) return; last = k; lastAt = now(); quiet(R().setMyState('sh', v)).catch(() => { last = ''; }); }
function tick() {
  sync(); if (!R().inRoom) return; if (share.noted()) changed(); const L = share.list(), ids = new Set(L.map((e) => e.id)), cur = app.session && app.scId;
  for (const id of packs.keys()) if (!ids.has(id) && !making.has(id) && id !== cur && (own.isGuest(id) || !fresh(id))) { packs.delete(id); if (own.isGuest(id)) { own.dropGuest(id); forget(id); } }
  if (dl && !ids.has(dl.id)) dl = null;
  // Ekleyen ayrıldıysa ve şarkı kimsede tam değilse listeden düşer
  if (R().isHost && !out) { const all = R().players || [], lost = L.filter((e) => e.own && !all.some((p) => p.id === e.by || p.id === R().me && has(e.id) || (st(p.id).h || []).includes(e.id))); if (lost.length) share.write(L.filter((e) => !lost.includes(e))); }
  // Listede kendi şarkım var ama paketi yoksa (sayfa yenilendi) yeniden hazırla
  for (const e of L) if (e.own && own.raw(e.id) && !packs.has(e.id) && !making.size && !share.bad(e.id)) { make(e.id).catch(() => bad.set(e.id, 9)); break; }
  if (!dl) { const e = L.find((x) => x.own && !has(x.id) && !share.bad(x.id)); if (e) { const n = Math.ceil(e.size / CHUNK); dl = { id: e.id, by: e.by, size: e.size, total: n, n: 0, got: new Uint8Array(n), buf: new Uint8Array(e.size), src: null, at: 0, tries: 0, used: new Set() }; changed(); } }
  if (dl && (!dl.src || now() - dl.at > (dl.direct ? 6000 : 12000)) && !dl.asking) ask(dl); push();
}
const freshAt = new Map(), fresh = (id) => now() - (freshAt.get(id) ?? -1e9) < 8000;
// ---- Alan taraf
// Kalabalık özel odada herkes aynı kişiden çekerse yükleme hızı bölünür. Şarkıyı alan da dağıtır: sıradakiler, elinde olanların iki katı kadar kişiyi geçmez.
export function myTurn(order, me, have, waited) { const i = order.indexOf(me); return i < 0 || i < have * 2 || waited > 25000; }
async function ask(d) {
  d.asking = true; try { const have = players().filter((p) => p.id !== R().me && (st(p.id).h || []).includes(d.id)).map((p) => p.id); if (!have.length) { d.src = null; return; } if (!d.src && canDirect()) { d.since ??= now(); const lack = players().filter((p) => p.id === R().me || (typeof share.of(p.id, d.id) === 'number')).map((p) => p.id).sort(); if (!myTurn(lack, R().me, have.length, now() - d.since)) return; }
    if (d.src) { d.used.add(d.src); if (d.direct) slow.set(d.src, now()); if (++d.tries > 12) { bad.set(d.id, 9); if (dl === d) dl = null; changed(); return; } } const pool = have.filter((p) => !d.used.has(p)), P = pool.length ? pool : have; if (!pool.length) d.used.clear(); const src = P.includes(d.by) && P.length < 2 ? d.by : P[Math.floor(Math.random() * P.length)];
    const ch = await channel(src); if (dl !== d) return; d.src = src; d.direct = !!ch; d.at = now(); const m = { k: 'g', id: d.id, m: missing(d.got, d.total) }; if (ch) ch.send(JSON.stringify(m)); else await R().send(m, { to: src });
  } catch (e) { d.at = now(); } finally { d.asking = false; }
}
function chunk(id, i, u) {
  const d = dl; if (!d || d.id !== id || !Number.isInteger(i) || i < 0 || i >= d.total || d.got[i]) return; if (u.length !== Math.min(CHUNK, d.size - i * CHUNK)) return; d.buf.set(u, i * CHUNK); d.got[i] = 1; d.n++; d.at = now(); if (d.n < d.total) return;
  dl = null; finish(d);
}
async function finish(d) { try { const p = openPack(d.buf, d.id); if (own.raw(d.id)) return; const k = Object.keys(p.audio).sort((a, b) => p.audio[a].length - p.audio[b].length)[0]; await new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 48000).decodeAudioData(p.audio[k].slice().buffer); own.addGuest(p); await own.data(d.id); if (!share.list().some((e) => e.id === d.id)) { own.dropGuest(d.id); return; } packs.set(d.id, d.buf); } catch (e) { console.error(e); own.dropGuest(d.id); bad.set(d.id, 9); } push(true); changed(); }
// ---- Doğrudan bağlantı. İsteyen taraf kurar; sekiz saniyede açılmazsa bir dakika oda kanalı kullanılır.
const canDirect = () => { const i = R().info; return typeof RTCPeerConnection === 'function' && i && i.visibility === 'private' && !share.relayOnly; };
const gathered = (pc) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok()); setTimeout(ok, 1500); });
async function channel(pid) {
  const o = direct.get(pid); if (o && o.readyState === 'open') return o; if (!canDirect() || now() - (slow.get(pid) ?? -1e9) < 60000) return null; const x = Math.random().toString(36).slice(2, 10); let pc = null;
  try { pc = new RTCPeerConnection({ iceServers: ICE }); pcs.set(x, { pc, peer: pid }); const ch = pc.createDataChannel('s'); ch.binaryType = 'arraybuffer'; const open = new Promise((ok) => { ch.onopen = () => ok(true); setTimeout(() => ok(false), 8000); }); ch.onmessage = (e) => { if (e.data instanceof ArrayBuffer && e.data.byteLength > 5) { const v = new DataView(e.data), n = v.getUint8(0); chunk(String.fromCharCode(...new Uint8Array(e.data, 1, n)), v.getUint32(1 + n), new Uint8Array(e.data, 5 + n)); } }; ch.onclose = () => { direct.delete(pid); if (dl && dl.src === pid && dl.direct) dl.at = -1e9; };
    await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); await R().send({ k: 'ro', x, s: pc.localDescription.sdp }, { to: pid }); if (await open) { direct.set(pid, ch); return ch; } } catch (e) { /* oda kanalına düşer */ }
  if (pc) pc.close(); pcs.delete(x); slow.set(pid, now()); return null;
}
async function answer(from, d) {
  if (!canDirect() || typeof d.s !== 'string' || typeof d.x !== 'string' || [...pcs.values()].filter((c) => c.peer === from).length > 3) return; const pc = new RTCPeerConnection({ iceServers: ICE }), key = from + d.x; pcs.set(key, { pc, peer: from }); pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) { pc.close(); pcs.delete(key); } };
  pc.ondatachannel = ({ channel: ch }) => { ch.binaryType = 'arraybuffer'; ch.onmessage = (e) => { try { const m = JSON.parse(e.data); if (m.k === 'g') stream(ch, m); } catch (x) { /* tanınmayan ileti */ } }; ch.onclose = () => { pc.close(); pcs.delete(key); }; };
  try { await pc.setRemoteDescription({ type: 'offer', sdp: d.s }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); await R().send({ k: 'ra', x: d.x, s: pc.localDescription.sdp }, { to: from }); } catch (e) { pc.close(); pcs.delete(key); }
}
// ---- Veren taraf
const need = (m, u) => { const n = Math.ceil(u.length / CHUNK), o = new Set(); if (Array.isArray(m.m)) for (const r of m.m.slice(0, 100)) if (Array.isArray(r)) for (let i = Math.max(0, r[0] | 0); i <= Math.min(n - 1, r[1] | 0); i++) o.add(i); return o; };
async function stream(ch, m) { const u = packs.get(m.id); if (!u) return; const tok = ch._t = {}, id = Uint8Array.from(m.id, (c) => c.charCodeAt(0)); for (const i of need(m, u)) { if (ch._t !== tok || ch.readyState !== 'open') return; while (ch.bufferedAmount > 6e5) { await wait(15); if (ch.readyState !== 'open') return; } const d = u.subarray(i * CHUNK, (i + 1) * CHUNK), f = new Uint8Array(5 + id.length + d.length); f[0] = id.length; f.set(id, 1); new DataView(f.buffer).setUint32(1 + id.length, i); f.set(d, 5 + id.length); try { ch.send(f); } catch (e) { return; } if (app.session) await wait(30); } }
// Oda kanalı: saniyede en çok 25 ileti (çalarken 12; sunucu 30'a izin verir), aynı parçayı bekleyen herkese tek seferde
async function relay() { if (sendBusy) return; sendBusy = true; let at = 0; try { while (relayTo.size && R().inRoom) { const [pid, j] = relayTo.entries().next().value, u = packs.get(j.id), i = j.set.values().next().value; relayTo.delete(pid); if (!u || i === undefined) continue; relayTo.set(pid, j); const to = [...relayTo].filter(([, q]) => q.id === j.id && q.set.has(i)); const w = at + (app.session ? 83 : 40) - now(); if (w > 0) await wait(w); at = now(); try { await R().send({ k: 'c', id: j.id, i, d: b64(u.subarray(i * CHUNK, (i + 1) * CHUNK)) }, { to: to.map((q) => q[0]) }); to.forEach(([, q]) => q.set.delete(i)); } catch (e) { if (e && e.code === 'RATE_LIMIT') await wait(400); else if (!R().inRoom) break; else await wait(1000); } } } finally { sendBusy = false; } }
function message(from, d) {
  if (from === R().me) return; if (d.k === 'la' || d.k === 'ld') share.apply(d, from); else if (d.k === 'c' && typeof d.d === 'string' && dl && d.id === dl.id) { let u = null; try { u = un64(d.d); } catch (e) { return; } chunk(d.id, d.i, u); }
  else if (d.k === 'g' && packs.has(d.id)) { relayTo.set(from, { id: d.id, set: need(d, packs.get(d.id)) }); relay(); } else if (d.k === 'ro') answer(from, d); else if (d.k === 'ra' && pcs.has(d.x) && pcs.get(d.x).peer === from) quiet(pcs.get(d.x).pc.setRemoteDescription({ type: 'answer', sdp: d.s }));
}
void timer;
