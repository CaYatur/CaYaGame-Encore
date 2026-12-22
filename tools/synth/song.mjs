// Besteyi zamana çevirir: bölümler, ezgi satırları, davul kalıpları. Olaylar hem sese hem nota haritasına gider.
import { SR, Buf, rng, eq, comp, reverb, makeIR, lufs, peak, drum } from './dsp.mjs';
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const note = (s) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('nota: ' + s); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
export class Song {
  constructor(o) { Object.assign(this, { swing: 0, steps: 16, beats: 4, tr: 0, lead: 1.2, tail: 3 }, o); this.sps = 60 / this.bpm * this.beats / this.steps; this.secs = []; this.bars = 0; this.ev = { vocals: [], lead: [], bass: [], drums: [], back: [] }; this.lyr = []; this.r = rng(o.seed ?? 11); this.gainCurve = []; }
  section(kind, bars, o = {}) { const s = { kind, bar: this.bars, bars, ...o }; this.secs.push(s); this.bars += bars; return s.bar; }
  // çalma zamanı: salınım tek 16'lıkları geciktirir
  time(bar, step) { const w = Math.floor(step), f = step - w; const sw = (k) => k + (((k % 2) + 2) % 2 ? this.swing : 0); return this.lead + (bar * this.steps + sw(w) + f * (sw(w + 1) - sw(w))) * this.sps; }
  get total() { return this.time(this.bars, 0) + this.tail; }
  // "E4.2 G4.4 r.2 [E4,B4].8": ad.süre (16'lık). '>' vurgu, '-' bağlı, '!' kısa
  mel(part, bar, str, lyr, o = {}) {
    let p = o.at ?? 0; const out = [], sy = lyr ? syl(lyr) : null; let si = 0;
    for (const tk of str.trim().split(/\s+/)) {
      if (tk === '|') { if (Math.abs(p % this.steps) > 1e-6) throw new Error(`ölçü tutmuyor: ${str} @${p}`); continue; }
      const m = /^(\[[^\]]+\]|r|[A-G][#b]?-?\d)\.([\d.]+)([>!\-~v]*)$/.exec(tk); if (!m) throw new Error('belirteç: ' + tk); const d = +m[2], fl = m[3];
      if (m[1] !== 'r') { const ms = (m[1][0] === '[' ? m[1].slice(1, -1).split(',') : [m[1]]).map((x) => note(x) + this.tr + (o.oct || 0) * 12), t = this.time(bar, p), t2 = this.time(bar, p + d);
        const e = { t, d: (t2 - t) * (fl.includes('!') ? 0.45 : o.len ?? 0.94), m: ms[ms.length - 1], ms, v: (o.v ?? 0.8) * (fl.includes('>') ? 1.2 : fl.includes('v') ? 0.7 : 1), st: bar * this.steps + p, sd: d };
        if (sy) { const s = sy[si++]; if (!s) throw new Error('hece eksik: ' + lyr); e.s = s.p; if (s.x) e.x = s.x; if (s.nl) e.nl = 1; }
        if (fl.includes('~')) e.leg = 1; if (o.k) e.k = o.k; out.push(e); } p += d;
    }
    if (Math.abs(p % this.steps) > 1e-6 && !o.free) throw new Error(`ölçü tutmuyor (${p}): ${str}`); if (sy && si !== sy.length) throw new Error(`hece fazla ${si}/${sy.length}: ${lyr}`);
    this.ev[part].push(...out); return out;
  }
  // akor vuruşu: chords = ölçü başına nota dizisi, pat: 16 karakter. x kısa, X vurgulu, o uzatılır (sonraki işarete dek), - susturulmuş
  strum(part, bar, chords, pat, o = {}) { const P = Array.isArray(pat) ? pat : [pat]; chords.forEach((c, i) => { if (!c) return; const s = P[i % P.length], ms = (typeof c === 'string' ? c.split(',') : c).map((x) => (typeof x === 'string' ? note(x) : x) + this.tr); for (let k = 0; k < s.length; k++) { const ch = s[k]; if (ch === '.' || ch === '=') continue; let e = k + 1; while (e < s.length && s[e] === '=') e++; const t = this.time(bar + i, k), t2 = this.time(bar + i, e), mute = ch === '-'; this.ev[part].push({ t, d: Math.max(0.05, (t2 - t) * (mute ? 0.5 : o.len ?? 0.96)), m: ms[0], ms: mute && !o.fullMute ? ms.slice(0, 2) : ms, v: (o.v ?? 0.8) * (ch === 'X' ? 1.2 : mute ? 0.75 : 1), st: (bar + i) * this.steps + k, sd: e - k, ...(mute ? { mute: 1 } : {}), ...(o.k ? { k: o.k } : {}) }); } }); }
  // davul: {k:'x...', s:..., h:...}
  beat(bar, n, pats) { for (let b = 0; b < n; b++) for (const key in pats) { const P = Array.isArray(pats[key]) ? pats[key] : [pats[key]], s = P[b % P.length]; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '.') continue; this.ev.drums.push({ t: this.time(bar + b, i * this.steps / s.length), d: 0, k: key, v: c === 'X' ? 1 : c === 'x' ? 0.82 : c === 'o' ? 0.4 : +c / 9, st: (bar + b) * this.steps + i * this.steps / s.length }); } } }
  clear(part, bar, from = 0, to = this.steps, keep = []) { const a = bar * this.steps + from, b = bar * this.steps + to; this.ev[part] = this.ev[part].filter((e) => e.st < a - 1e-6 || e.st >= b - 1e-6 || keep.includes(e.k)); }
  sort() { for (const k in this.ev) this.ev[k].sort((a, b) => a.t - b.t || (a.m || 0) - (b.m || 0)); }
}
function syl(s) { const out = []; let nl = false; for (const w of s.trim().split(/\s+/)) { if (w === '/') { if (out.length) out[out.length - 1].nl = 1; continue; } const ps = w.split('-'); ps.forEach((p, i) => { if (p === '~') { out.push({ p: '~' }); return; } const [x, ph] = p.split('|'); out.push({ x: x + (i < ps.length - 1 ? '-' : ''), p: (ph || x).replace(/[^\p{L}]/gu, '').toLocaleLowerCase('tr') }); }); } return out; }
export function drumBus(s, kit, o = {}) { const b = Buf.sec(s.total), r = rng(s.seed * 3 + 1), pan = { k: 0, s: 0.04, h: 0.35, o: 0.35, c: -0.45, C: 0.5, R: -0.5, r: 0.45, t: -0.25, m: 0.1, f: 0.4, p: 0, d: 0, T: 0.3, K: -0.3, z: -0.3, n: 0.1, a: 0.2 };
  let last = -1; const op = []; s.ev.drums.forEach((e) => { const f = kit[e.k]; if (!f) throw new Error('davul yok: ' + e.k); const x = f(Math.min(1.15, e.v * (0.95 + r() * 0.1)), r); if (e.k === 'o' || e.k === 'h') { if (op.length && last >= 0) { const [y, t0] = op.pop(), c = Math.floor((e.t - t0) * SR); for (let i = Math.max(0, c); i < y.length; i++) y[i] *= Math.exp(-(i - c) / 300); b.put(y, t0, o.g?.o ?? 1, pan.o); } if (e.k === 'o') { op.push([x, e.t]); last = 0; return; } } b.put(x, e.t, o.g?.[e.k] ?? 1, (pan[e.k] ?? 0) * (o.wide ?? 0.8)); }); op.forEach(([y, t0]) => b.put(y, t0, o.g?.o ?? 1, pan.o)); return b; }
export const stdKit = (o = {}) => ({ k: (v, r) => drum.kick(v, r, o.k), s: (v, r) => (v < 0.5 ? drum.snare(v * 0.8, r, { ...o.s, bd: 0.03, nd: 0.05 }) : drum.snare(v, r, o.s)), h: (v, r) => drum.hat(v, r, o.h), o: (v, r) => drum.hat(v, r, { open: 1 }), C: (v, r) => drum.crash(v, r, o.c), c: (v, r) => drum.crash(v, r, { ...o.c, d: 0.45 }), R: drum.ride, t: (v, r) => drum.tom(v, r, { f: 165 }), m: (v, r) => drum.tom(v, r, { f: 125 }), f: (v, r) => drum.tom(v, r, { f: 82, d: 0.19 }), p: drum.clap, z: drum.shaker, d: drum.dum, T: (v, r) => drum.tek(v, r), K: (v, r) => drum.tek(v * 0.8, r, { f: 640 }), n: drum.snap });
// Ortak ustalık: tek kazanç eğrisi hesaplanır, bütün kanallara aynısı uygulanır; böylece kanalların toplamı miksin kendisidir.
export function master(stems, target = -12.5, ceil = 0.89) {
  const names = Object.keys(stems), n = stems[names[0]].n, sum = new Buf(n); names.forEach((k) => sum.add(stems[k])); const pre = Math.pow(10, (target - lufs(sum).i) / 20); let gr = 0;
  const look = Math.floor(0.004 * SR), g = new Float32Array(n), rel = Math.exp(-1 / (0.09 * SR)); let e = 1;
  for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(sum.L[i]), Math.abs(sum.R[i])) * pre; g[i] = p > ceil ? ceil / p : 1; }
  const m = new Float32Array(n); const dq = []; for (let i = 0; i < n + look; i++) { if (i < n) { while (dq.length && g[dq[dq.length - 1]] >= g[i]) dq.pop(); dq.push(i); } while (dq.length && dq[0] < i - 2 * look) dq.shift(); if (i >= look) m[i - look] = g[dq[0]]; }
  let acc = 0; const box = new Float32Array(n); for (let i = 0; i < n; i++) { e = m[i] < e ? m[i] : 1 - (1 - e) * rel; if (m[i] < e) e = m[i]; box[i] = e; } const sm = new Float32Array(n); for (let i = 0; i < n + look; i++) { acc += i < n ? box[i] : box[n - 1]; if (i >= look) acc -= box[i - look]; const j = i - (look >> 1); if (j >= 0 && j < n) sm[j] = Math.min(1, acc / Math.min(look, i + 1)); }
  for (let i = 0; i < n; i++) { const q = Math.min(sm[i], g[i] < 1 ? g[i] * 1.02 : 1) * pre; gr = Math.max(gr, 1 - q / pre); for (const k of names) { stems[k].L[i] *= q; stems[k].R[i] *= q; } }
  const out = new Buf(n); names.forEach((k) => out.add(stems[k])); return { mix: out, pre, gr, lufs: lufs(out).i, peak: peak(out) };
}
export { Buf, eq, comp, reverb, makeIR };
