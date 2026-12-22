// Şarkıların ortak düzenleme araçları: akor adları, kat kat vokal, klavye ve dolgu yatakları
import { Buf, eq, comp, reverb } from './song.mjs';
import { voice } from './voice.mjs';
import { synth, delayFx } from './dsp.mjs';
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, Q = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], add9: [0, 4, 7, 14], m9: [0, 3, 7, 10, 14], 9: [0, 4, 7, 10, 14], 5: [0, 7], 6: [0, 4, 7, 9], dim: [0, 3, 6] };
export const chord = (name) => { const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name); if (!m || !Q[m[3]]) throw new Error('akor: ' + name); const pc = (a, b) => (PC[a] + (b === '#' ? 1 : b === 'b' ? 11 : 0)) % 12; const r = pc(m[1], m[2]); return { r, b: m[4] ? pc(m[4][0], m[4][1]) : r, q: Q[m[3]] }; };
// Akoru verilen orta sese en yakın dizilimle kurar
export const voicing = (name, mid = 62, n = 4) => { const c = chord(name), s = [...new Set(c.q.map((x) => (c.r + x) % 12))], out = []; for (const p of s) { let m = p; while (m < mid - 6) m += 12; out.push(m); } out.sort((a, b) => a - b); while (out.length < n) out.push(out[out.length - s.length] + 12); return out.slice(0, n); };
export const root = (name, lo = 28) => { let m = chord(name).b; while (m < lo) m += 12; return m; };
export const norm = (x) => { let p = 0, n = 0; for (const v of x) if (Math.abs(v) > 1e-4) { p += v * v; n++; } const g = 0.12 / Math.sqrt(p / (n || 1) + 1e-9); for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
// Bölüm süzgeci: zaman bu türlerden birinde mi
export const inKinds = (s, kinds) => (t) => s.secs.some((q) => kinds.includes(q.kind) && t >= s.time(q.bar, 0) - 0.05 && t < s.time(q.bar + q.bars, 0) - 0.05);
// Gam içinde aşağı/yukarı ses (adım: -2 üçlü alt, +2 üçlü üst)
export const inScale = (scale, tonic) => (m, step) => { const k = ((m - tonic) % 12 + 12) % 12; let i = scale.indexOf(k); if (i < 0) i = scale.findIndex((x) => x > k) - 1; if (i < -1) i = scale.length - 1; const j = i + step, o = Math.floor(j / scale.length); return m - k + scale[((j % scale.length) + scale.length) % scale.length] + o * 12; };
export function vocals(s, o) {
  const T = s.total, vo = Buf.sec(T), ev = s.ev.vocals.map((e) => ({ t: e.t, d: e.d, m: e.m, s: e.s, v: e.v })), big = ev.filter((e) => o.big(e.t)), base = { scale: 1.1, seed: 3, breath: 0.07, ...o.voice };
  vo.put(norm(voice(ev, T, base)), 0, 1, 0);
  if (o.double) { vo.put(norm(voice(big, T, { ...base, scale: base.scale * 0.97, seed: base.seed + 6, det: 9, late: 0.012 })), 0, o.double, -0.7); vo.put(norm(voice(big, T, { ...base, scale: base.scale * 1.03, seed: base.seed + 11, det: -8, late: 0.017 })), 0, o.double, 0.7); }
  (o.harm || []).forEach(([fn, g, pan, all], i) => vo.put(norm(voice((all ? ev : big).map((e) => ({ ...e, m: fn(e.m) })), T, { ...base, seed: base.seed + 20 + i, late: 0.009 + i * 0.005, scale: base.scale * (0.94 + i * 0.05) })), 0, g, pan));
  comp(vo, { thr: -20, ratio: 3.5, att: 0.006, rel: 0.1 }); eq(vo, o.eq || [['hp', 120, 0.7], ['pk', 380, 0.8, -2], ['pk', 3200, 0.7, 5], ['hs', 7500, 0.7, 6]]);
  const w = Buf.sec(T); if (o.ir) w.add(reverb(vo, o.ir, o.wet ?? 0.2)); if (o.delay) w.add(delayFx(vo, o.delay[0], o.delay[1], o.delay[2])); vo.add(w); return vo;
}
// Bölüm başına akor dizisiyle pad: harm = { kind: ['Am7', ...] }, her öğe bir ölçü ya da [akor, adım] listesi
export const bars = (s, harm, fn) => s.secs.forEach((q) => { const H = harm[q.id || q.kind] || harm.verse; if (!H) return; for (let i = 0; i < q.bars; i++) { const c = H[i % H.length]; const L = Array.isArray(c) ? c : [[c, 0]]; L.forEach(([n, st], k) => { const e = k + 1 < L.length ? L[k + 1][1] : s.steps; fn(n, q.bar + i, st, e - st, q, i); }); } });
export function pads(s, b, harm, o, r) { bars(s, harm, (n, bar, st, len, q) => { const g = o.g(q); if (!g) return; const t = s.time(bar, st), d = s.time(bar, st + len) - t; voicing(n, o.mid ?? 60, o.n ?? 4).forEach((m, j, a) => b.put(synth(m, d, { ...o.p, fc: (o.p.fc ?? 900) * (o.bright ? o.bright(q) : 1), t0: t }, 0.65, r), t, g, (j / (a.length - 1) - 0.5) * 1.3)); }); return b; }
