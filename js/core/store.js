// Ayarlar, puanlar ve ilerleme. Sitede SDK'nin localStorage yerine koyduğu depo kullanılır; olmazsa bellekte kalır.
const KEY = 'encore:'; const mem = {};
const raw = { get(k) { try { return localStorage.getItem(KEY + k); } catch (e) { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem(KEY + k, v); } catch (e) { /* bellekte kalır */ } } };
export const read = (k, d) => { try { const v = JSON.parse(raw.get(k)); return v ?? d; } catch (e) { return d; } };
export const write = (k, v) => raw.set(k, JSON.stringify(v));
export const DEFAULTS = {
  lang: null, master: 85, music: 100, crowd: 55, fx: 60, quality: 'auto', singer: 'auto', star: 'tizemi', colors: 'encore', noteSize: 1, reduced: null, nofail: true, window: 1, strict: true, speed: { easy: 1.75, medium: 1.5, hard: 1.25, expert: 1.1 }, audio: 0, video: 0, bg: 100, dim: 45, board: 97, lyrics: 'auto', timing: false, labels: true, rumble: 80, shake: true, fps: false,
  keys: { solo5: ['KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'], solo4: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'], od: ['Space'], left5: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG'], left4: ['KeyA', 'KeyS', 'KeyD', 'KeyF'], odL: ['KeyQ'], right5: ['KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'], right4: ['KeyJ', 'KeyK', 'KeyL', 'Semicolon'], odR: ['KeyP'] },
  pad: { l5: [14, 15, 2, 3, 1], l4: [14, 15, 2, 1], od: [7], pause: [9] }, calDone: false,
};
// Normal pay genişleyince (80 -> 110 ms) eski çarpanlar aynı ya da biraz daha geniş paya çevrilir
// Hiç değiştirilmemiş eski yol hızı yeni varsayılana geçer
const OLDV = { easy: 2.1, medium: 1.85, hard: 1.6, expert: 1.4 };
const win = (o) => { if (Object.keys(OLDV).every((k) => o.speed[k] === OLDV[k])) o.speed = { ...DEFAULTS.speed }; o.window = { 1.4: 1.25, 1.8: 1.5 }[o.window] || o.window; return o; };
export const settings = (() => { const s = read('settings', {}), o = structuredClone(DEFAULTS); for (const k in s) if (k in o) o[k] = o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? { ...o[k], ...s[k] } : s[k]; if (String(o.pad.l5) === '14,12,2,3,1' && String(o.pad.l4) === '14,12,2,1') { o.pad.l5 = [14, 15, 2, 3, 1]; o.pad.l4 = [14, 15, 2, 1]; } if (String(o.pad.od) === '4,5') o.pad.od = [7]; if (o.pad.od.length > 1) o.pad.od.length = 1; /* 1.4.0 ve öncesinin varsayılanı: sol, yukarı */ return win(o); })();
// Öğrenilen kayma aygıt başına saklanır; ses gecikmesi elle ya da ölçümle değişince baştan öğrenilir
export const readLag = (k) => { const x = read('lag', {})[k]; return x && x.a === settings.audio ? x.v : 0; }, saveLag = (k, v) => write('lag', { ...read('lag', {}), [k]: { v: Math.round(v * 1000) / 1000, a: settings.audio } });
export const saveSettings = () => write('settings', settings);
export function reload() { const s = read('settings', {}); for (const k in s) if (k in settings) settings[k] = settings[k] && typeof settings[k] === 'object' && !Array.isArray(settings[k]) ? { ...settings[k], ...s[k] } : s[k]; win(settings); }
export const isReduced = () => settings.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
// Puan kaydı: şarkı|parça|zorluk -> { s: puan, st: yıldız, a: isabet, fc, n: çalma sayısı }
export const scores = () => read('scores', {});
export function saveScore(song, part, diff, r) { const S = scores(), k = song + '|' + part + '|' + diff, o = S[k] || { s: 0, st: 0, a: 0, fc: 0, n: 0 }, better = r.score > o.s; S[k] = { s: Math.max(o.s, r.score), st: Math.max(o.st, r.stars), a: Math.max(o.a, Math.round(r.acc * 1000) / 1000), fc: o.fc || (r.fc ? 1 : 0), c: o.c || (r.crown ? 1 : 0), n: o.n + 1 }; write('scores', S); return { better, prev: o.s }; }
export const bestOf = (song, part, diff) => scores()[song + '|' + part + '|' + diff] || null;
export function songStars(song) { const S = scores(), b = {}; for (const k in S) { const [s, p] = k.split('|'); if (s === song) b[p] = Math.max(b[p] || 0, S[k].st); } return b; }
export const totalStars = () => { const S = scores(), b = {}; for (const k in S) { const [s, p] = k.split('|'); b[s + p] = Math.max(b[s + p] || 0, S[k].st); } return Object.values(b).reduce((a, x) => a + Math.min(6, x), 0); };
// Günün parçası: tarihten türeyen aynı şarkı, parça ve zorluk; herkes için aynı
export function daily(songs, d = new Date()) { const day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); let h = day * 2654435761 >>> 0; const r = (n) => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h % n; }; r(7); return { day, song: songs[r(songs.length)], part: ['vocals', 'lead', 'bass', 'drums'][r(4)], mod: ['none', 'fast', 'none', 'small'][r(4)] }; }
