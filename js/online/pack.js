// Şarkı paketi: şarkı verisi ve sıkıştırılmış kanallar tek parça. Yalnızca odadaki oyunculara gider.
// Biçim: 'ENC1', başlık uzunluğu (u32), başlık (JSON), ardından kanallar (Ogg).
import { PARTS, DIFFS } from '../core/chart.js';
export const MARK = 0.25, CHUNK = 11000, MAX = 60e6, LOOKS = ['arena', 'train', 'dust', 'kilim', 'zero', 'shore'], STEMS = [...PARTS, 'back'], idOk = (id) => typeof id === 'string' && /^own-[a-z0-9]{6,24}$/.test(id);
const RATE = 48000, KBPS = { vocals: 128, lead: 192, bass: 96, drums: 192, back: 160 };
// ---- Ogg sarmalayıcı
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; t[i] = r >>> 0; } return t; })();
export const crc = (u) => { let c = 0; for (let i = 0; i < u.length; i++) c = ((c << 8) ^ CRC[((c >>> 24) ^ u[i]) & 255]) >>> 0; return c; };
const join = (L) => { const o = new Uint8Array(L.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of L) { o.set(x, p); p += x.length; } return o; }, ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
// packets: [{ d: Uint8Array, n: 48 kHz örnek sayısı }]; total: duyulacak örnek sayısı
export function ogg(packets, total, skip = 312, ch = 2) {
  const out = []; let seq = 0, gran = 0;
  const page = (P, g, flag) => { const seg = []; for (const p of P) { let n = p.length; while (n >= 255) { seg.push(255); n -= 255; } seg.push(n); } const H = new Uint8Array(27 + seg.length), v = new DataView(H.buffer); H.set(ascii('OggS')); H[5] = flag; v.setUint32(6, g >>> 0, true); v.setUint32(10, Math.floor(g / 4294967296), true); v.setUint32(14, 0x454e43, true); v.setUint32(18, seq++, true); H[26] = seg.length; H.set(seg, 27); const o = join([H, ...P]); new DataView(o.buffer).setUint32(22, crc(o), true); out.push(o); };
  const head = new Uint8Array(19), hv = new DataView(head.buffer); head.set(ascii('OpusHead')); head[8] = 1; head[9] = ch; hv.setUint16(10, skip, true); hv.setUint32(12, RATE, true); page([head], 0, 2); const tag = new Uint8Array(22), tv = new DataView(tag.buffer); tag.set(ascii('OpusTags')); tv.setUint32(8, 6, true); tag.set(ascii('encore'), 12); page([tag], 0, 0);
  let P = [], s = 0; packets.forEach((p, i) => { const k = Math.floor(p.d.length / 255) + 1; if (s + k > 255 || P.length >= 50) { page(P, gran, 0); P = []; s = 0; } P.push(p.d); s += k; gran += p.n; if (i === packets.length - 1) page(P, Math.min(gran, total + skip), 4); }); return join(out);
}
// ---- Kodlama
export const canEncode = async () => { try { return typeof AudioEncoder === 'function' && (await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: RATE, numberOfChannels: 2, bitrate: 192000 })).supported; } catch (e) { return false; } };
// PCM'i WAV olarak çözdürür: tarayıcı hız dönüşümünü burada düzgün süzgeçle yapar. Farklı hızda bir tamponu doğrudan çalmak
// (AudioBufferSourceNode) örnek aralarını düz çizgiyle doldurur ve tizleri bozar (16 kHz'de -9 dB; bu yolda -72 dB).
export function wav({ sr, ch }) { const n = ch[0].length, C = ch.length, v = new DataView(new ArrayBuffer(44 + n * C * 2)), w = (p, t) => { for (let i = 0; i < 4; i++) v.setUint8(p + i, t.charCodeAt(i)); }; w(0, 'RIFF'); v.setUint32(4, 36 + n * C * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, C, true); v.setUint32(24, sr, true); v.setUint32(28, sr * C * 2, true); v.setUint16(32, C * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * C * 2, true); const d = new Int16Array(v.buffer, 44); for (let c = 0; c < C; c++) for (let i = 0, x = ch[c]; i < n; i++) d[i * C + c] = x[i]; return v.buffer; }
// Kanal başına hız: tizi ve geniş sahnesi olan kanal daha çok alır. Çok uzun şarkıda paket sınırına sığacak kadar kısılır.
export function rates(names, dur) { const sum = names.reduce((a, k) => a + KBPS[k], 0) * 1000, f = Math.min(1, MAX * 0.95 * 8 / (dur * sum)); return Object.fromEntries(names.map((k) => [k, Math.round(KBPS[k] * 1000 * f)])); }
async function encodeStem({ sr, ch }, bitrate) {
  // 48 kHz'e getirir; başa eşitleme darbesi koyar, çalan taraf sesi oradan keser
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, b = await new O(2, 1, RATE).decodeAudioData(wav({ sr, ch })), st = Math.round(MARK * 2 * RATE), N = st + b.length, r = [0, 1].map((c) => { const f = new Float32Array(N); f.set(b.getChannelData(Math.min(c, b.numberOfChannels - 1)), st); return f; }), at = Math.round(MARK * RATE);
  for (const f of r) for (let i = -20; i <= 20; i++) f[at + i] = 0.95 * (0.5 + 0.5 * Math.cos(Math.PI * i / 20));
  const P = []; let skip = 312, err = null; const e = new AudioEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); P.push({ d, n: Math.round((c.duration || 20000) * RATE / 1e6) }); const D = m && m.decoderConfig && m.decoderConfig.description; if (D) { const v = ArrayBuffer.isView(D) ? new DataView(D.buffer, D.byteOffset, D.byteLength) : new DataView(D); if (v.byteLength >= 12) skip = v.getUint16(10, true); } }, error: (x) => { err = x; } });
  e.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 2, bitrate }); const STEP = RATE;
  for (let p = 0; p < N && !err; p += STEP) { const n = Math.min(STEP, N - p), d = new Float32Array(n * 2); d.set(r[0].subarray(p, p + n)); d.set(r[1].subarray(p, p + n), n); const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(p / RATE * 1e6), data: d }); e.encode(a); a.close(); if (e.encodeQueueSize > 8) await new Promise((ok) => setTimeout(ok, 4)); }
  if (err) throw err; await e.flush(); e.close(); return ogg(P, N, skip);
}
export function join4(head, L) { const H = new TextEncoder().encode(JSON.stringify({ ...head, stems: L.map(([k, u]) => [k, u.length]) })), z = new Uint8Array(8); z.set(ascii('ENC1')); new DataView(z.buffer).setUint32(4, H.length, true); return join([z, H, ...L.map((x) => x[1])]); }
export async function packSong(rec, audio, onProg) { const K = Object.keys(audio).filter((k) => STEMS.includes(k)), L = [], B = rates(K, Math.max(...K.map((k) => audio[k].ch[0].length / audio[k].sr))); for (const k of K) { L.push([k, await encodeStem(audio[k], B[k])]); if (onProg) onProg(L.length / K.length); } const u = join4({ id: rec.id, info: rec.info, song: rec.song, charts: rec.charts || null }, L); if (u.length > MAX) throw new Error('paket büyük'); return u; }
// ---- Açma. Paket başka bir oyuncudan gelir: her alan denetlenir, tanınmayan reddedilir.
const no = (w) => { throw new Error('bozuk paket: ' + w); }, num = (x, a, b, w) => (Number.isFinite(x) && x >= a && x <= b ? x : no(w)), str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), arr = (x, n, w) => (Array.isArray(x) && x.length <= n ? x : no(w));
function cleanSong(s, id, look) {
  if (!s || typeof s !== 'object') no('şarkı'); const dur = num(s.dur, 5, 660, 'süre'), beats = arr(s.beats, 6000, 'vuruş').map((b) => num(b, -10, 700, 'vuruş')); if (beats.length < 4 || beats.some((b, i) => i && b <= beats[i - 1])) no('vuruş');
  const sections = arr(s.sections, 200, 'bölüm').map((x) => ({ ...plain(x), kind: str(x.kind, 16), t: num(x.t, -10, 700, 'bölüm') })); if (!sections.length) no('bölüm'); const events = {}; for (const k of PARTS) if (s.events && s.events[k]) events[k] = arr(s.events[k], 20000, 'olay').map((e) => { num(e && e.t, -10, 700, 'olay'); return plain(e); });
  return { ...plain(s), v: 1, id, look, mark: MARK, dur, beats, sections, events, bpm: num(s.bpm, 20, 400, 'tempo'), beatsPerBar: num(s.beatsPerBar, 1, 16, 'ölçü') };
}
// Yalnızca düz veri: sayı, kısa metin, dizi ve nesne; iç içe en çok 6 kat
function plain(x, d = 0) { if (x === null || typeof x === 'boolean') return x; if (typeof x === 'number') return Number.isFinite(x) ? x : 0; if (typeof x === 'string') return x.slice(0, 400); if (d > 6) return null; if (Array.isArray(x)) return x.map((y) => plain(y, d + 1)); if (typeof x === 'object') { const o = {}; for (const k of Object.keys(x)) if (k !== '__proto__') o[k] = plain(x[k], d + 1); return o; } return null; }
function cleanCharts(C) { if (!C) return null; const o = {}; for (const p of [...PARTS, 'best']) { if (!C[p]) continue; o[p] = {}; for (const d of DIFFS) { const c = C[p][d]; if (!c) no('nota'); o[p][d] = { ...plain(c), lanes: num(c.lanes, 3, 5, 'şerit'), notes: arr(c.notes, 20000, 'nota').map((n) => { arr(n, 8, 'nota'); num(n[0], -10, 700, 'nota'); if (!Number.isInteger(num(n[1], 0, c.lanes - 1, 'nota'))) no('nota'); return plain(n); }) }; } } return o; }
export function openPack(u, id) {
  if (u.length < 12 || u.length > MAX || String.fromCharCode(...u.subarray(0, 4)) !== 'ENC1') no('imza'); const n = new DataView(u.buffer, u.byteOffset).getUint32(4, true); if (n > 6e6 || 8 + n > u.length) no('başlık'); const h = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + n))); if (!idOk(id) || h.id !== id) no('kimlik');
  const i = h.info || {}, look = LOOKS.includes(i.look) ? i.look : 'arena', song = cleanSong(h.song, id, look), info = { id, title: str(i.title, 80), artist: str(i.artist, 80), look, bpm: song.bpm, dur: song.dur, own: 1, preview: 0, chorus: Number.isFinite(i.chorus) ? i.chorus : 0 }; song.title = info.title; song.artist = info.artist;
  let p = 8 + n; const audio = {}; for (const [k, len] of arr(h.stems, 5, 'kanal')) { if (!STEMS.includes(k) || audio[k] || !Number.isInteger(len) || len < 1 || p + len > u.length) no('kanal'); audio[k] = u.subarray(p, p + len); p += len; } if (p !== u.length || !Object.keys(audio).length) no('boy'); song.stems = Object.keys(audio); return { rec: { id, info, song, charts: cleanCharts(h.charts), at: 0 }, audio };
}
