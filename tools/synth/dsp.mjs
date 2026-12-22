// Çevrimdışı ses sentezi: demo şarkıların bütün sesleri burada üretilir.
export const SR = 44100;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const TAU = Math.PI * 2;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export class Buf {
  constructor(n) { this.n = n; this.L = new Float32Array(n); this.R = new Float32Array(n); }
  static sec(s) { return new Buf(Math.ceil(s * SR)); }
  add(b, g = 1) { const n = Math.min(this.n, b.n); for (let i = 0; i < n; i++) { this.L[i] += b.L[i] * g; this.R[i] += b.R[i] * g; } return this; }
  gain(g) { for (let i = 0; i < this.n; i++) { this.L[i] *= g; this.R[i] *= g; } return this; }
  clone() { const b = new Buf(this.n); b.L.set(this.L); b.R.set(this.R); return b; }
  // mono parçayı t anına, pan ile ekle
  put(x, t, g = 1, pan = 0) {
    const s = Math.round(t * SR), a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * 1.4142 * g, gr = Math.sin(a) * 1.4142 * g;
    const i0 = Math.max(0, -s), i1 = Math.min(x.length, this.n - s);
    for (let i = i0; i < i1; i++) { this.L[s + i] += x[i] * gl; this.R[s + i] += x[i] * gr; }
  }
}
// ---- süzgeçler
export function biquad(type, f, q = 0.707, db = 0) {
  const w = TAU * Math.min(f, SR * 0.49) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, db / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else { const r = 2 * Math.sqrt(A) * al, h = type === 'hs' ? 1 : -1; // raf
    b0 = A * ((A + 1) + h * (A - 1) * c + r); b1 = -2 * h * A * ((A - 1) + h * (A + 1) * c); b2 = A * ((A + 1) + h * (A - 1) * c - r);
    a0 = (A + 1) - h * (A - 1) * c + r; a1 = 2 * h * ((A - 1) - h * (A + 1) * c); a2 = (A + 1) - h * (A - 1) * c - r; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export function filt(x, type, f, q, db) {
  const [b0, b1, b2, a1, a2] = biquad(type, f, q, db); let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
  return x;
}
export function eq(b, list) { for (const [t, f, q, db] of list) { filt(b.L, t, f, q, db); filt(b.R, t, f, q, db); } return b; }
// ---- osilatörler
const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };
export const saw = (p, dt) => 2 * p - 1 - blep(p, dt);
export const sqr = (p, dt, w = 0.5) => { let v = p < w ? 1 : -1; v += blep(p, dt); let q = p - w; if (q < 0) q += 1; return v - blep(q, dt); };
export const adsr = (t, d, a, dc, s, r) => { let e = t < a ? t / a : t < a + dc ? 1 - (1 - s) * (t - a) / dc : s; if (t > d) e = (d < a ? d / a : d < a + dc ? 1 - (1 - s) * (d - a) / dc : s) * Math.max(0, 1 - (t - d) / r); return e; };
// Kaynaktan süzgece kadar tam synth sesi. o: osc [[tip,det,gain,oct]], fc, env, res...
export function synth(midi, dur, o, vel = 1, rnd = Math.random) {
  const rel = o.r ?? 0.1, n = Math.ceil((dur + rel) * SR), x = new Float32Array(n), f0 = mtof(midi);
  const os = o.osc.map(([ty, det = 0, g = 1, oct = 0, w = 0.5]) => ({ ty, f: f0 * Math.pow(2, oct + det / 1200), g, w, p: o.sync ? 0 : rnd() }));
  let ic1 = 0, ic2 = 0, jc1 = 0, jc2 = 0; const k = 1 / (o.q ?? 0.8), a = o.a ?? 0.005, d = o.d ?? 0.2, s = o.s ?? 0.7;
  const fa = o.fa ?? 0.003, fd = o.fd ?? 0.25, fs = o.fs ?? 0.3, fe = (o.fe ?? 2) * (0.4 + 0.6 * vel), key = Math.pow(2, (midi - 60) / 12 * (o.key ?? 0.4));
  const vib = o.vib ?? 0, vr = o.vr ?? 5.2, gl = o.glide ? o.glide[0] - midi : 0, gt = o.glide ? o.glide[1] : 1;
  let G = 0, a1 = 0, a2 = 0, a3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; let v = 0, pm = 1;
    if (vib || gl) pm = Math.pow(2, (vib * Math.sin(TAU * vr * t) * Math.min(1, Math.max(0, (t - 0.15) * 4)) + gl * Math.exp(-t / gt)) / 12);
    for (const q of os) {
      const dt = q.f * pm / SR; q.p += dt; if (q.p >= 1) q.p -= 1;
      v += q.g * (q.ty === 'saw' ? saw(q.p, dt) : q.ty === 'sqr' ? sqr(q.p, dt, q.w + (o.pwm ? o.pwm * Math.sin(TAU * 0.6 * t) : 0)) : q.ty === 'tri' ? 4 * Math.abs(q.p - 0.5) - 1 : q.ty === 'sin' ? Math.sin(TAU * q.p) : rnd() * 2 - 1);
    }
    if (o.fc) {
      if ((i & 15) === 0) { const e = adsr(t, dur, fa, fd, fs, rel), fc = Math.min(18000, o.fc * key * Math.pow(2, fe * e) * (o.fl ? 1 + o.fl * Math.sin(TAU * (o.flr ?? 0.2) * (t + (o.t0 ?? 0))) : 1)); G = Math.tan(Math.PI * fc / SR); a1 = 1 / (1 + G * (G + k)); a2 = G * a1; a3 = G * a2; }
      let v3 = v - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; v = o.hp ? v - k * v1 - v2 : v2;
      if (o.p4) { v3 = v - jc2; v1 = a1 * jc1 + a2 * v3; v2 = jc2 + a2 * jc1 + a3 * v3; jc1 = 2 * v1 - jc1; jc2 = 2 * v2 - jc2; v = v2; }
    }
    x[i] = (o.drv ? Math.tanh(v * o.drv) / Math.tanh(o.drv) : v) * adsr(t, dur, a, d, s, rel) * vel;
  }
  return x;
}
// FM (iki operatör çifti): elektro piyano, çan
export function fm(midi, dur, o, vel = 1) {
  const r = o.r ?? 0.25, n = Math.ceil((dur + r) * SR), x = new Float32Array(n), f = mtof(midi);
  for (let i = 0; i < n; i++) {
    const t = i / SR; let v = 0;
    for (const [ratio, mr, idx, id, g, ad] of o.ops) { const m = Math.sin(TAU * f * mr * t) * idx * (0.35 + 0.65 * vel) * Math.exp(-t / id); v += g * Math.exp(-t / ad) * Math.sin(TAU * f * ratio * t + m); }
    const e = Math.min(1, t / 0.002) * (t > dur ? Math.max(0, 1 - (t - dur) / r) ** 2 : 1); x[i] = v * e * vel;
  }
  return x;
}
// Tel modeli (Karplus-Strong): gitar, bas, bağlama. bend: [t]->yarım ton
export function pluck(midi, dur, o, vel = 1, rnd = Math.random) {
  const rel = o.r ?? 0.06, n = Math.ceil((dur + rel) * SR), x = new Float32Array(n), f = mtof(midi), N = Math.ceil(SR / f) + 8, dl = new Float32Array(4096), M = 4095;
  const P = SR / f, len = Math.floor(P), ex = new Float32Array(len + 1); let lp = 0; const br = o.br ?? 0.5, cut = Math.min(1, br * (0.5 + 0.6 * vel));
  for (let i = 0; i <= len; i++) { lp += cut * ((rnd() * 2 - 1) - lp); ex[i] = lp; }
  const pp = Math.max(1, Math.floor(len * (o.pos ?? 0.18))); let mx = 1e-6; const e2 = ex.map((v, i) => v - (i >= pp ? ex[i - pp] : ex[i - pp + len] || 0)); let mean = 0; for (const v of e2) mean += v; mean /= e2.length; for (let i = 0; i < e2.length; i++) { e2[i] -= mean; mx = Math.max(mx, Math.abs(e2[i])); }
  const t60 = (o.t60 ?? 4) * Math.pow(2, -(midi - 52) / 24), S = o.damp ?? 0.35; // S: kayıp süzgeci
  let w = 0, z = 0, dc = 0, dcx = 0, ap = 0; const pluckN = len + 1;
  for (let i = 0; i < n; i++) {
    const t = i / SR, bend = o.bend ? o.bend(t) : 0, vb = o.vib ? o.vib * Math.sin(TAU * 5.4 * t) * Math.min(1, Math.max(0, (t - 0.2) * 3)) : 0;
    const pd = P / Math.pow(2, (bend + vb) / 12) - S - 0.0; let di = Math.floor(pd), fr = pd - di;
    const a = dl[(w - di) & M], b = dl[(w - di - 1) & M], y = a + (b - a) * fr; // doğrusal kesirli gecikme
    const rho = Math.pow(0.001, 1 / (f * (t > dur ? (o.mute ?? 0.08) : t60)));
    const v = rho * ((1 - S) * y + S * z); z = y;
    const inp = i < pluckN ? e2[i] / mx * vel : 0, out = v + inp; dl[w & M] = out; w++;
    dc = out - dcx + 0.9985 * dc; dcx = out; x[i] = dc;
  }
  const fo = Math.min(n, Math.floor(0.01 * SR)); for (let i = 0; i < fo; i++) x[n - 1 - i] *= i / fo; return x;
}
// ---- davullar
const env = (t, d) => Math.exp(-t / d);
const noiseF = (n, rnd, list) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = rnd() * 2 - 1; for (const [t, f, q, db] of list) filt(x, t, f, q, db); return x; };
export const drum = {
  kick(v, rnd, o = {}) { const n = Math.floor((o.len ?? 0.42) * SR), x = new Float32Array(n), f0 = o.f0 ?? 48, f1 = o.f1 ?? 170, tp = o.tp ?? 0.028, d = o.d ?? 0.13; let p = 0; const c = noiseF(Math.floor(0.02 * SR), rnd, [['bp', o.cf ?? 3200, 0.7]]);
    for (let i = 0; i < n; i++) { const t = i / SR; p += (f0 + (f1 - f0) * env(t, tp) + 500 * env(t, 0.0025)) / SR; let y = Math.sin(TAU * p) * Math.min(1, t / 0.0008) * env(t, d) * Math.min(1, (n - i) / 600); if (i < c.length) y += c[i] * env(t, 0.004) * (o.click ?? 1.1); x[i] = Math.tanh(y * (o.drv ?? 1.6)) * 0.85 * v; } return x; },
  snare(v, rnd, o = {}) { const n = Math.floor((o.len ?? 0.34) * SR), x = new Float32Array(n), f = o.f ?? 190, nz = noiseF(n, rnd, [['hp', o.hp ?? 900, 0.7], ['pk', 4200, 0.8, 5], ['lp', 11500, 0.7]]); let p = 0, q = 0;
    for (let i = 0; i < n; i++) { const t = i / SR, dr = 1 + 0.5 * env(t, 0.012); p += f * dr / SR; q += f * 1.78 * dr / SR; const y = (Math.sin(TAU * p) * 0.9 + Math.sin(TAU * q) * 0.5) * env(t, o.bd ?? 0.055) + nz[i] * (0.75 * env(t, o.nd ?? 0.085) + 0.9 * env(t, 0.006)); x[i] = Math.tanh(y * 1.5) * 0.75 * v * Math.min(1, t / 0.0004) * Math.min(1, (n - i) / 400); } return x; },
  hat(v, rnd, o = {}) { const d = o.open ? 0.16 : (o.d ?? 0.028), n = Math.floor(d * 6 * SR), x = new Float32Array(n), fr = [317, 411, 473, 612, 743, 891].map((f) => f * 3.1); const ph = fr.map(() => rnd()); for (let i = 0; i < n; i++) { let m = 0; for (let k = 0; k < 6; k++) { ph[k] += fr[k] / SR; ph[k] -= Math.floor(ph[k]); m += ph[k] < 0.5 ? 1 : -1; } x[i] = m * 0.13 + (rnd() * 2 - 1) * 0.55; } filt(x, 'hp', o.open ? 6800 : 7600, 0.8); filt(x, 'pk', 9800, 1, 4); for (let i = 0; i < n; i++) x[i] *= env(i / SR, d) * v * Math.min(1, i / 20) * 0.8; return x; },
  crash(v, rnd, o = {}) { const n = Math.floor((o.len ?? 2.4) * SR), x = new Float32Array(n), fr = [], ph = []; for (let k = 0; k < 14; k++) { fr.push(900 + 7800 * rnd() ** 1.3); ph.push(rnd()); } for (let i = 0; i < n; i++) { let m = 0; for (let k = 0; k < 14; k++) { ph[k] += fr[k] / SR; m += Math.sin(TAU * ph[k] + 1.2 * Math.sin(TAU * ph[(k + 3) % 14])); } x[i] = m * 0.05 + (rnd() * 2 - 1) * 0.6; } const lo = x.slice(); filt(x, 'hp', 5200, 0.7); filt(lo, 'bp', 2600, 0.5); for (let i = 0; i < n; i++) { const t = i / SR; x[i] = (x[i] * (0.6 * env(t, (o.d ?? 0.55)) + 0.7 * env(t, 0.05)) + lo[i] * 0.55 * env(t, (o.d ?? 0.55) * 0.55)) * v * 0.55 * Math.min(1, i / 30) * Math.min(1, (n - i) / 4000); } return x; },
  ride(v, rnd) { const x = drum.crash(v * 0.5, rnd, { len: 1.1, d: 0.28 }); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = x[i] * 0.5 + (Math.sin(TAU * 3170 * t) + Math.sin(TAU * 4390 * t) * 0.7 + Math.sin(TAU * 5880 * t) * 0.5) * 0.09 * env(t, 0.12) * v; } return x; },
  tom(v, rnd, o = {}) { const f = o.f ?? 110, n = Math.floor(0.5 * SR), x = new Float32Array(n), nz = noiseF(n, rnd, [['bp', f * 9, 0.6]]); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += f * (1 + 0.7 * env(t, 0.03)) / SR; x[i] = Math.tanh((Math.sin(TAU * p) * env(t, o.d ?? 0.14) + 0.3 * Math.sin(TAU * p * 1.59) * env(t, 0.06) + nz[i] * 0.8 * env(t, 0.012)) * 1.4) * 0.7 * v * Math.min(1, (n - i) / 600); } return x; },
  clap(v, rnd) { const n = Math.floor(0.3 * SR), x = noiseF(n, rnd, [['bp', 1500, 0.9], ['pk', 2600, 1, 5], ['hp', 700, 0.7]]); for (let i = 0; i < n; i++) { const t = i / SR; let e = 0; for (const s of [0, 0.0095, 0.019]) if (t >= s) e = Math.max(e, env(t - s, 0.0045)); if (t > 0.026) e = Math.max(e, 0.75 * env(t - 0.026, 0.075)); x[i] *= e * v * 1.7; } return x; },
  shaker(v, rnd) { const n = Math.floor(0.11 * SR), x = noiseF(n, rnd, [['hp', 5200, 0.7], ['pk', 7600, 1.2, 6]]); for (let i = 0; i < n; i++) { const t = i / SR; x[i] *= Math.min(1, t / 0.018) * env(Math.max(0, t - 0.018), 0.022) * v * 0.45; } return x; },
  dum(v, rnd) { return drum.tom(v * 1.15, rnd, { f: 78, d: 0.17 }); },
  tek(v, rnd, o = {}) { const n = Math.floor(0.16 * SR), x = noiseF(n, rnd, [['bp', 3600, 0.7]]), f = o.f ?? 520; for (let i = 0; i < n; i++) { const t = i / SR; x[i] = (x[i] * 1.3 * env(t, 0.008) + (Math.sin(TAU * f * t) * 0.6 + Math.sin(TAU * f * 1.62 * t) * 0.5 + Math.sin(TAU * f * 2.38 * t) * 0.35) * env(t, 0.028)) * v * 0.75 * Math.min(1, i / 12); } return x; },
  snap(v, rnd) { const n = Math.floor(0.12 * SR), x = noiseF(n, rnd, [['bp', 2100, 2.2]]); for (let i = 0; i < n; i++) x[i] *= env(i / SR, 0.012) * v * 2.4; return x; },
};
// ---- efektler
export function fft(re, im, inv) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, w = (inv ? 1 : -1) * TAU / s, c = Math.cos(w), d = Math.sin(w); for (let i = 0; i < n; i += s) { let wr = 1, wi = 0; for (let j = 0; j < h; j++) { const a = i + j, b = a + h, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = wr * c - wi * d; wi = wr * d + wi * c; wr = t; } } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
export function convolve(x, h) {
  let N = 1; while (N < h.length * 2) N <<= 1; const B = N - h.length + 1, y = new Float32Array(x.length), Hr = new Float64Array(N), Hi = new Float64Array(N); Hr.set(h); fft(Hr, Hi);
  for (let o = 0; o < x.length; o += B) { const r = new Float64Array(N), m = new Float64Array(N), e = Math.min(B, x.length - o); for (let i = 0; i < e; i++) r[i] = x[o + i]; fft(r, m); for (let i = 0; i < N; i++) { const a = r[i] * Hr[i] - m[i] * Hi[i]; m[i] = r[i] * Hi[i] + m[i] * Hr[i]; r[i] = a; } fft(r, m, true); const l = Math.min(N, x.length - o); for (let i = 0; i < l; i++) y[o + i] += r[i]; }
  return y;
}
// Yankı: bantlara göre sönen gürültü + erken yansımalar
export function makeIR(sec, seed, { bright = 5000, low = 250, pre = 0.012 } = {}) {
  const r = rng(seed), n = Math.floor((sec * 1.15 + pre) * SR), P = Math.floor(pre * SR), out = [0, 1].map(() => { const h = new Float32Array(n), a = noiseF(n, r, [['lp', 900, 0.6]]), b = noiseF(n, r, [['hp', 900, 0.6], ['lp', bright, 0.6]]), c = noiseF(n, r, [['hp', bright, 0.6], ['lp', 12000, 0.6]]);
    for (let i = P; i < n; i++) { const t = (i - P) / SR, k = 6.91 / sec; h[i] = (a[i] * 1.3 * Math.exp(-k * t * 0.95) + b[i] * Math.exp(-k * t * 1.15) + c[i] * 0.7 * Math.exp(-k * t * 2.4)) * Math.min(1, t / 0.008 + 0.15); }
    for (let k = 0; k < 9; k++) { const i = P + Math.floor((0.004 + r() * 0.05) * SR); h[i] += (r() < 0.5 ? -1 : 1) * (0.9 - k * 0.07); } filt(h, 'hp', low, 0.7); let e = 0; for (const v of h) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) h[i] *= g; return h; });
  return out;
}
export function reverb(b, ir, wet) { const o = new Buf(b.n); o.L = convolve(b.L, ir[0]); o.R = convolve(b.R, ir[1]); return o.gain(wet); }
export function delayFx(b, time, fb, wet, { lp = 3800, hp = 300, pong = true } = {}) { const o = new Buf(b.n), D = Math.round(time * SR); const l = filt(filt(b.L.slice(), 'lp', lp, 0.7), 'hp', hp, 0.7), r = filt(filt(b.R.slice(), 'lp', lp, 0.7), 'hp', hp, 0.7); for (let i = D; i < b.n; i++) { const a = l[i - D] + fb * (pong ? o.R[i - D] : o.L[i - D]), c = r[i - D] + fb * (pong ? o.L[i - D] : o.R[i - D]); o.L[i] = pong ? (a + c) * 0.5 + (a - c) * 0.2 : a; o.R[i] = pong ? c * 0.9 : c; } if (pong) { for (let i = b.n - 1; i >= D; i--) o.R[i] = o.R[i]; } return o.gain(wet); }
export function chorus(b, depth = 0.003, rate = 0.5, wet = 0.5) { const o = new Buf(b.n); for (const [ch, ph] of [['L', 0], ['R', 1.7]]) { const x = b[ch], y = o[ch]; for (let i = 0; i < b.n; i++) { const d = (0.012 + depth * Math.sin(TAU * rate * i / SR + ph)) * SR, p = i - d, k = Math.floor(p), f = p - k; y[i] = x[i] * (1 - wet * 0.35) + (k > 0 ? x[k] + (x[k + 1] - x[k]) * f : 0) * wet; } } return o; }
export function comp(b, { thr = -18, ratio = 3, att = 0.008, rel = 0.12, make = 0, key = null } = {}) { const k = key || b, ga = Math.exp(-1 / (att * SR)), gr = Math.exp(-1 / (rel * SR)); let e = 0; const mk = Math.pow(10, make / 20); for (let i = 0; i < b.n; i++) { const p = Math.max(Math.abs(k.L[i]), Math.abs(k.R[i])); e = p > e ? ga * e + (1 - ga) * p : gr * e + (1 - gr) * p; const db = 20 * Math.log10(e + 1e-6), g = db > thr ? Math.pow(10, (thr - db) * (1 - 1 / ratio) / 20) * mk : mk; b.L[i] *= g; b.R[i] *= g; } return b; }
export function duck(b, times, { depth = 0.6, rel = 0.18, hold = 0.02 } = {}) { const g = new Float32Array(b.n).fill(1); for (const t of times) { const s = Math.round(t * SR), n = Math.floor((hold + rel * 2.2) * SR); for (let i = -64; i < n; i++) { const j = s + i; if (j < 0 || j >= b.n) continue; const u = i / SR, v = i < 0 ? 1 - depth * (i + 64) / 64 : u < hold ? 1 - depth : 1 - depth * Math.exp(-(u - hold) / (rel * 0.5)); if (v < g[j]) g[j] = v; } } for (let i = 0; i < b.n; i++) { b.L[i] *= g[i]; b.R[i] *= g[i]; } return b; }
// 4 kat örneklemeli lamba doygunluğu + kabin
export function amp(x, { drive = 12, bias = 0.12, low = 110, tight = 160, pres = 4, lp = 4700, mid = 0 } = {}) {
  filt(x, 'hp', tight, 0.7); filt(x, 'pk', 900, 0.7, 3 + mid); const n = x.length, y = new Float32Array(n), O = 4, h = LPF; const up = new Float32Array(n * O + 64);
  for (let i = 0; i < n; i++) { const v = x[i] * O; for (let k = 0; k < h.length; k++) up[i * O + k] += v * h[k]; }
  for (let i = 0; i < up.length; i++) { const v = up[i] * drive + bias; up[i] = v > 0 ? Math.tanh(v) : Math.tanh(v * 0.85) / 0.95; }
  for (let i = 0; i < n; i++) { let s = 0; const c = i * O + h.length - 1; for (let k = 0; k < h.length; k++) if (c - k < up.length) s += up[c - k] * h[k]; y[i] = s; }
  filt(y, 'hp', low, 0.8); filt(y, 'pk', 2600, 0.9, pres); filt(y, 'pk', 420, 0.9, -3); filt(y, 'lp', lp, 0.8); filt(y, 'lp', lp * 1.15, 0.75); return y;
}
const LPF = (() => { const N = 33, h = new Float32Array(N), fc = 0.11; let s = 0; for (let i = 0; i < N; i++) { const m = i - 16, v = (m ? Math.sin(TAU * fc * m) / (Math.PI * m) : 2 * fc) * (0.54 - 0.46 * Math.cos(TAU * i / (N - 1))); h[i] = v; s += v; } return h.map((v) => v / s); })();
// ---- ölçüm
export function lufs(b) { // kabaca BS.1770: K ağırlıklı, kapılı
  const c = b.clone(); eq(c, [['hs', 1500, 0.71, 4], ['hp', 38, 0.5]]); const W = Math.floor(0.4 * SR), H = W >> 2, z = []; for (let o = 0; o + W < c.n; o += H) { let e = 0; for (let i = o; i < o + W; i++) e += c.L[i] ** 2 + c.R[i] ** 2; z.push(e / W); } const l = (m) => -0.691 + 10 * Math.log10(m + 1e-12), mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length); let g = z.filter((v) => l(v) > -70); const th = l(mean(g)) - 10; g = g.filter((v) => l(v) > th); return { i: l(mean(g)), blocks: z.map(l), hop: H / SR };
}
export const peak = (b) => { let p = 0; for (let i = 0; i < b.n; i++) p = Math.max(p, Math.abs(b.L[i]), Math.abs(b.R[i])); return p; };
