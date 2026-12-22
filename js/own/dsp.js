// Kendi şarkıların için sinyal işleme araçları: FFT, yeniden örnekleme, mel, süzgeç.
const ffts = new Map();
export function fftOf(n) {
  if (ffts.has(n)) return ffts.get(n); const lg = Math.log2(n), rev = new Uint32Array(n), cs = new Float64Array(n / 2), sn = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < lg; b++) r |= ((i >> b) & 1) << (lg - 1 - b); rev[i] = r; } for (let i = 0; i < n / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / n); sn[i] = Math.sin(2 * Math.PI * i / n); }
  const f = (re, im, inv) => { for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let size = 2; size <= n; size <<= 1) { const half = size >> 1, step = n / size; for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < half; j++, k += step) { const wr = cs[k], wi = inv ? sn[k] : -sn[k], a = i + j, b = a + half, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } } };
  ffts.set(n, f); return f;
}
export const hann = (n) => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
export const reflect = (i, n) => { if (n === 1) return 0; const p = 2 * (n - 1); i = ((i % p) + p) % p; return i < n ? i : p - i; };
// Oransal yeniden örnekleme (pencereli sinc)
export function resample(x, from, to) {
  if (from === to) return x; const r = to / from, fc = Math.min(1, r) * 0.46, W = Math.ceil(16 / Math.min(1, r)), n = Math.floor(x.length * r), y = new Float32Array(n), Q = 256, T = new Float32Array((2 * W + 1) * (Q + 1));
  for (let q = 0; q <= Q; q++) { let s = 0; for (let k = -W; k <= W; k++) { const m = k - q / Q, w = Math.abs(m) >= W ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * m / W), v = (Math.abs(m) < 1e-9 ? 2 * fc : Math.sin(2 * Math.PI * fc * m) / (Math.PI * m)) * w; T[q * (2 * W + 1) + k + W] = v; s += v; } for (let k = 0; k <= 2 * W; k++) T[q * (2 * W + 1) + k] /= s; }
  for (let i = 0; i < n; i++) { const p = i / r, b = Math.floor(p), o = Math.round((p - b) * Q) * (2 * W + 1); let a = 0; const k0 = Math.max(-W, -b), k1 = Math.min(W, x.length - 1 - b); for (let k = k0; k <= k1; k++) a += x[b + k] * T[o + k + W]; y[i] = a; } return y;
}
export const mono = (c) => { if (c.length < 2) return c[0]; const n = c[0].length, y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = 0.5 * (c[0][i] + c[1][i]); return y; };
// Slaney mel bankası (nota modelinin beklediği biçim)
const h2m = (f) => (f < 1000 ? f / (200 / 3) : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27)), m2h = (m) => (m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27));
export function melBank(sr, n, nm, f0, f1) { const a = h2m(f0), b = h2m(f1), p = Array.from({ length: nm + 2 }, (_, i) => m2h(a + (b - a) * i / (nm + 1))), out = []; for (let m = 0; m < nm; m++) { const w = [], en = 2 / (p[m + 2] - p[m]); let lo = -1; for (let k = 0; k <= n / 2; k++) { const f = k * sr / n, v = Math.max(0, Math.min((f - p[m]) / (p[m + 1] - p[m]), (p[m + 2] - f) / (p[m + 2] - p[m + 1]))) * en; if (v > 0) { if (lo < 0) lo = k; w.push(v); } } out.push([Math.max(0, lo), w]); } return out; }
// Desibel mel izgesi [T, nm], merkezli ve yansıtmalı
export function melDb(x, { sr = 16000, n = 1024, hop = 320, nm = 80, f0 = 0, f1 = 8000 } = {}) {
  const F = Math.floor(x.length / hop) + 1, out = new Float32Array(F * nm), fft = fftOf(n), w = hann(n), bank = melBank(sr, n, nm, f0, f1), re = new Float64Array(n), im = new Float64Array(n); let mx = -1e9;
  for (let t = 0; t < F; t += 2) { // iki çerçeve tek dönüşümde
    const s = t * hop - n / 2; for (let i = 0; i < n; i++) { re[i] = x[reflect(s + i, x.length)] * w[i]; im[i] = x[reflect(s + hop + i, x.length)] * w[i]; } fft(re, im); const P = new Float64Array(n / 2 + 1), Q = new Float64Array(n / 2 + 1); for (let k = 0; k <= n / 2; k++) { const j = (n - k) % n, a = (re[k] + re[j]) / 2, b = (im[k] - im[j]) / 2, c = (im[k] + im[j]) / 2, d = (re[j] - re[k]) / 2; P[k] = a * a + b * b; Q[k] = c * c + d * d; }
    for (let m = 0; m < nm; m++) { const [lo, v] = bank[m]; let a = 0, b = 0; for (let k = 0; k < v.length; k++) { a += P[lo + k] * v[k]; b += Q[lo + k] * v[k]; } a = 10 * Math.log10(Math.max(1e-10, a)); out[t * nm + m] = a; mx = Math.max(mx, a); if (t + 1 < F) { b = 10 * Math.log10(Math.max(1e-10, b)); out[(t + 1) * nm + m] = b; mx = Math.max(mx, b); } }
  } for (let i = 0; i < out.length; i++) if (out[i] < mx - 80) out[i] = mx - 80; return { mel: out, F };
}
// Yeğin izge: |X| satırları; geri çağrı biçiminde (bellek tutumlu)
export function frames(x, n, hop, fn) { const fft = fftOf(n), w = hann(n), re = new Float64Array(n), im = new Float64Array(n), F = Math.floor(x.length / hop) + 1, mag = new Float32Array(n / 2 + 1); for (let t = 0; t < F; t++) { const s = t * hop - n / 2; for (let i = 0; i < n; i++) { const j = s + i; re[i] = j >= 0 && j < x.length ? x[j] * w[i] : 0; im[i] = 0; } fft(re, im); for (let k = 0; k <= n / 2; k++) mag[k] = Math.hypot(re[k], im[k]); fn(mag, t); } return F; }
export const median = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
export const quant = (a, q) => { const b = Float32Array.from(a).sort(); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : 0; };
// Yerel tepeler: göreli eşik + en az aralık (kare)
export function peaks(env, { thr = 0.1, win = 12, rel = 0.12, gap = 3 } = {}) { const out = [], n = env.length; for (let i = 1; i < n - 1; i++) { const v = env[i]; if (v < thr || v < env[i - 1] || v <= env[i + 1]) continue; let m = 0, c = 0; for (let k = Math.max(0, i - win); k <= Math.min(n - 1, i + win); k++) { m += env[k]; c++; } if (v < m / c + rel) continue; const l = out[out.length - 1]; if (l !== undefined && i - l < gap) { if (v > env[l]) out[out.length - 1] = i; continue; } out.push(i); } return out; }
