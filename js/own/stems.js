// Ayrılmış bas ve solo kanalından nota başlangıçları. CaYa Rhythm'in (aynı yazar, MIT) kanal okuyucusundan alındı; perde ve akorlar notes.js'te birleştirilir.
const SR = 22050, HOP = 256, HOP_T = HOP / SR;
function makeFFT(n) {
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let x = i, r = 0;
    for (let b = 1; b < n; b <<= 1) { r = (r << 1) | (x & 1); x >>= 1; }
    rev[i] = r;
  }
  const cosT = new Float32Array(n / 2), sinT = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cosT[i] = Math.cos(-2 * Math.PI * i / n);
    sinT[i] = Math.sin(-2 * Math.PI * i / n);
  }
  return function transform(re, im) {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1, step = n / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0; k < half; k++) {
          const tw = k * step, wr = cosT[tw], wi = sinT[tw];
          const a = i + k, b = a + half;
          const xr = re[b] * wr - im[b] * wi;
          const xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
        }
      }
    }
  };
}

function percentileRanks(values) {
  // Float64: Float32 yuvarlamasi v'yi tum degerlerden buyuk gosterip >1 uretmesin
  const sorted = Float64Array.from(values).sort();
  return values.map(v => {
    let lo = 0, hi = sorted.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < v) lo = mid + 1; else hi = mid; }
    return sorted.length > 1 ? Math.min(1, lo / (sorted.length - 1)) : 1;
  });
}

// ---------- aday harmonik bin listeleri (salience) ----------
// kanallarla olculdu (tools/ disi gelistirme betigi), miks yolu ONSET_OFFSET ile
// ayni ~0 ms hedefine getirir.
const STEM_T_DRUMS = 0.006, STEM_T_BASS = 0.023, STEM_T_INST = 0.004;
const STEM_FFT = {};
const stemFFT = (n) => STEM_FFT[n] || (STEM_FFT[n] = makeFFT(n));
function stemPctl(arr, q) {
  const s = Float32Array.from(arr).sort();
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}

// bant log genlik spektrogrami (kare x kutu), log1p(50 * |X| / (N/2))
function stemLogSpec(x, N, lo, hi, sr = SR, hop = HOP) {
  const F = Math.max(0, Math.floor((x.length - N) / hop) + 1);
  const b0 = Math.max(0, Math.floor(lo * N / sr)), b1 = Math.max(b0 + 1, Math.ceil(hi * N / sr));
  const W = b1 - b0, m = new Float32Array(F * W);
  const fft = stemFFT(N), re = new Float32Array(N), im = new Float32Array(N), win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  for (let f = 0; f < F; f++) {
    const o = f * hop;
    for (let i = 0; i < N; i++) { re[i] = x[o + i] * win[i]; im[i] = 0; }
    fft(re, im);
    for (let k = b0; k < b1; k++) m[f * W + k - b0] = Math.log1p(Math.hypot(re[k], im[k]) * 100 / N);
  }
  return { F, W, m };
}
// kanal seviyesi: ~46 ms karelerin RMS'inin 99. yuzdeligi (b verilirse (a+b)/2)
function stemLevel(a, b) {
  const W = 1024, F = Math.floor(a.length / W), r = new Float32Array(Math.max(1, F));
  for (let f = 0; f < F; f++) {
    let e = 0;
    for (let j = f * W; j < (f + 1) * W; j++) { const v = b ? 0.5 * (a[j] + b[j]) : a[j]; e += v * v; }
    r[f] = Math.sqrt(e / W);
  }
  return stemPctl(r, 0.99);
}

// SuperFlux benzeri: frekansta 3'luk maks referansa gore pozitif fark
function stemFlux(S) {
  const { F, W, m } = S, d = new Float32Array(F);
  for (let f = 1; f < F; f++) {
    let s = 0;
    const p = (f - 1) * W, c = f * W;
    for (let k = 0; k < W; k++) {
      const ref = Math.max(m[p + Math.max(0, k - 1)], m[p + k], m[p + Math.min(W - 1, k + 1)]);
      const v = m[c + k] - ref;
      if (v > 0) s += v;
    }
    d[f] = s;
  }
  return d;
}
// tepe secimi: p99'a goreli esik + yerel ortalamanin 1.3 kati + min aralik
// (aralik icindeki daha guclu tepe oncekinin yerini alir)
function stemPeaks(env, rel, minSep) {
  const thr = rel * stemPctl(env, 0.99), out = [];
  if (!(thr > 1e-6)) return out; // sessiz kanal
  let last = -1e9;
  for (let i = 1; i < env.length - 1; i++) {
    const v = env[i];
    if (v < thr || v < env[i - 1] || v < env[i + 1]) continue;
    let m = 0, c = 0;
    for (let k = Math.max(0, i - 10); k <= Math.min(env.length - 1, i + 10); k++) { m += env[k]; c++; }
    if (v < 1.3 * m / c) continue;
    if (i - last < minSep) {
      if (out.length && v > env[out[out.length - 1]]) { out[out.length - 1] = i; last = i; }
      continue;
    }
    out.push(i); last = i;
  }
  return out;
}

export function drumsFromStem(x) {
  const N = 1024, cen = N / 2 / SR + STEM_T_DRUMS;
  const kE = stemFlux(stemLogSpec(x, N, 30, 120));
  const sE = stemFlux(stemLogSpec(x, N, 200, 5000));
  const hE = stemFlux(stemLogSpec(x, N, 7000, 11000));
  const kick = stemPeaks(kE, 0.2, 8);
  const s99 = stemPctl(sE, 0.99) + 1e-9, h99 = stemPctl(hE, 0.99) + 1e-9;
  // trampet/clap 200 Hz-5 kHz'i doldurur; hi-hat 7 kHz ustunde baskindir
  const ratio = (i) => {
    let a = 0, b = 0;
    for (let k = Math.max(0, i - 1); k <= i + 1; k++) { a = Math.max(a, sE[k] || 0); b = Math.max(b, hE[k] || 0); }
    return (a / s99) / (b / h99 + 1e-3);
  };
  const ks = new Set(kick);
  const near = (set, i, d) => { for (let k = i - d; k <= i + d; k++) if (set.has(k)) return true; return false; };
  // kick'in ust harmonik tiki trampet sanilmasin
  const snare = stemPeaks(sE, 0.2, 8).filter(i => ratio(i) > 0.9 && !(near(ks, i, 1) && ratio(i) < 1.6));
  const ss = new Set(snare);
  const hat = stemPeaks(hE, 0.2, 5).filter(i => !near(ss, i, 2));
  // duyulmayan (kanal tepesinin 30 dB alti) sizinti vuruslari at
  const F = kE.length, rms = new Float32Array(F), cs = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) cs[i + 1] = cs[i] + x[i] * x[i];
  for (let f = 0; f < F; f++) rms[f] = Math.sqrt((cs[f * HOP + N] - cs[f * HOP]) / N);
  const floor = stemPctl(rms, 0.99) * Math.pow(10, -30 / 20);
  const loud = (i) => { for (let k = i; k < Math.min(F, i + 4); k++) if (rms[k] > floor) return true; return false; };
  const mk = (arr0, env) => {
    const arr = arr0.filter(loud);
    const r = percentileRanks(arr.map(i => env[i]));
    return arr.map((i, k) => ({ t: i * HOP_T + cen, s: Math.min(1, 0.2 + 0.8 * r[k]) }));
  };
  return { kick: mk(kick, kE), snare: mk(snare, sE), hat: mk(hat, hE) };
}

// FFT'li YIN: perde (Hz), aperiyodiklik, RMS - pencere W, en buyuk gecikme TMAX.
// need(f) verilirse perde yalniz o karelerde hesaplanir (digerleri ap = 1).
function stemYin(x, W, TMAX, fmax, thr, sr = SR, hop = HOP, need = null) {
  const N = 1 << Math.ceil(Math.log2(W + TMAX));
  const F = Math.max(0, Math.floor((x.length - W - TMAX) / hop) + 1);
  const fft = stemFFT(N);
  const ar = new Float32Array(N), ai = new Float32Array(N), br = new Float32Array(N), bi = new Float32Array(N);
  const cs = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) cs[i + 1] = cs[i] + x[i] * x[i];
  const f0 = new Float32Array(F), ap = new Float32Array(F), rms = new Float32Array(F);
  const d = new Float64Array(TMAX + 1), cm = new Float64Array(TMAX + 1);
  const tmin = Math.floor(sr / fmax);
  for (let f = 0; f < F; f++) {
    const off = f * hop;
    rms[f] = Math.sqrt((cs[off + W] - cs[off]) / W);
    ap[f] = 1;
    if (need && !need(f)) continue;
    ar.fill(0); ai.fill(0); br.fill(0); bi.fill(0);
    for (let j = 0; j < W; j++) ar[j] = x[off + j];
    for (let j = 0; j < W + TMAX; j++) br[j] = x[off + j];
    fft(ar, ai); fft(br, bi);
    for (let k = 0; k < N; k++) {
      const re = ar[k] * br[k] + ai[k] * bi[k], im = ar[k] * bi[k] - ai[k] * br[k];
      ar[k] = re; ai[k] = -im;
    }
    fft(ar, ai);
    const e0 = cs[off + W] - cs[off];
    for (let t = 1; t <= TMAX; t++) d[t] = e0 + (cs[off + t + W] - cs[off + t]) - 2 * ar[t] / N;
    cm[0] = 1;
    let run = 0;
    for (let t = 1; t <= TMAX; t++) { run += d[t]; cm[t] = run > 0 ? d[t] * t / run : 1; }
    let tau = -1;
    for (let t = tmin; t < TMAX; t++) if (cm[t] < thr) { while (t + 1 < TMAX && cm[t + 1] < cm[t]) t++; tau = t; break; }
    if (tau < 0) { let best = 1e9; for (let t = tmin; t < TMAX; t++) if (cm[t] < best) { best = cm[t]; tau = t; } }
    let dx = 0;
    if (tau > 1 && tau < TMAX) {
      const a = cm[tau - 1], b = cm[tau], c = cm[tau + 1], den = a - 2 * b + c;
      if (Math.abs(den) > 1e-12) dx = Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / den));
    }
    f0[f] = sr / (tau + dx); ap[f] = cm[tau];
  }
  return { F, f0, ap, rms };
}

// 4:1 indirgeme (22050 -> 5512.5 Hz) - bas icin; 1 kHz alt geciren pencereli sinc
const DEC4_TAPS = (() => {
  const n = 47, h = new Float32Array(n), fc = 1000 / SR;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const m = i - (n - 1) / 2;
    const sinc = m === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * m) / (Math.PI * m);
    h[i] = sinc * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1))); sum += h[i];
  }
  for (let i = 0; i < n; i++) h[i] /= sum;
  return h;
})();
function decimate4(x) {
  const n = Math.floor(x.length / 4), y = new Float32Array(n), H = DEC4_TAPS, half = (H.length - 1) >> 1;
  for (let i = 0; i < n; i++) {
    const c = 4 * i;
    let a = 0;
    for (let k = 0; k < H.length; k++) { const j = c + k - half; if (j >= 0 && j < x.length) a += H[k] * x[j]; }
    y[i] = a;
  }
  return y;
}

// bas: vurus = alt bant akis tepesi + sesli bolge baslangici + kalici (>=5 kare)
// >=1 yarim ton perde degisimi; perde vurustan sonraki karelerin medyani
export function bassFromStem(x0) {
  const x = decimate4(x0), sr = SR / 4, hop = HOP / 4;
  const Y = stemYin(x, 512, 158, 400, 0.15, sr, hop);
  const { F, f0, ap, rms } = Y;
  const peak = stemPctl(rms, 0.99) + 1e-9, floor = peak * Math.pow(10, -30 / 20);
  const midi = new Float32Array(F);
  for (let i = 0; i < F; i++) if (ap[i] < 0.3 && rms[i] > floor && f0[i] > 35 && f0[i] < 400) midi[i] = 69 + 12 * Math.log2(f0[i] / 440);
  const env = stemFlux(stemLogSpec(x, 512, 30, 400, sr, hop));
  const on = new Set(stemPeaks(env, 0.15, 8));
  let cur = 0, run = 0;
  for (let i = 0; i < F; i++) {
    if (midi[i] > 0 && (i === 0 || midi[i - 1] === 0)) { on.add(i); cur = midi[i]; run = 0; }
    else if (midi[i] > 0) {
      if (Math.abs(midi[i] - cur) >= 1) { if (++run >= 5) { on.add(i - 4); cur = midi[i]; run = 0; } }
      else run = 0;
    }
  }
  const merged = [];
  for (const i of [...on].sort((a, b) => a - b)) if (!merged.length || i - merged[merged.length - 1] >= 6) merged.push(i);
  const cen = 512 / 2 / sr + STEM_T_BASS, evs = [];
  for (let k = 0; k < merged.length; k++) {
    const i = merged[k], nx = k + 1 < merged.length ? merged[k + 1] : F;
    const ps = [];
    for (let j = i + 2; j < Math.min(nx, i + 10); j++) if (midi[j] > 0) ps.push(midi[j]);
    ps.sort((a, b) => a - b);
    let pk = 0, en = 0;
    for (let j = i; j < Math.min(F, i + 4); j++) { pk = Math.max(pk, rms[j]); en += rms[j]; }
    if (en / 4 <= floor) continue; // duyulmayan kuyruk/gurultu
    let e = i + 1;
    while (e < nx && rms[e] > pk * 0.5) e++;
    evs.push({ t: i * HOP_T + cen, pitch: ps.length ? ps[ps.length >> 1] : 0, len: (e - i) * HOP_T, en });
  }
  for (let k = 0; k < evs.length; k++) if (!evs[k].pitch) { const nb = evs[k - 1] || evs[k + 1]; evs[k].pitch = nb && nb.pitch ? nb.pitch : 40; }
  const r = percentileRanks(evs.map(e => e.en));
  return evs.map((e, k) => ({ t: e.t, s: Math.min(1, 0.2 + 0.8 * r[k]), pitch: Math.round(e.pitch * 10) / 10, dur: e.len >= 0.45 ? Math.min(e.len, 6) : 0 }));
}

// enstruman (diger kanal): 120 Hz-8 kHz akis tepeleri; perde YIN (akorlarda
// aperiyodik -> komsu notanin perdesi), sure enerji yariya inene kadar
export function instFromStem(x) {
  const N = 1024, cen = N / 2 / SR + STEM_T_INST;
  const env = stemFlux(stemLogSpec(x, N, 120, 8000));
  const pk = stemPeaks(env, 0.15, 6);
  const needF = new Uint8Array(env.length + 16);
  for (const i of pk) for (let j = i + 2; j < i + 10; j++) needF[j] = 1;
  const Y = stemYin(x, 1024, 280, 1500, 0.2, SR, HOP, (f) => needF[f] === 1);
  const rms = Y.rms, floor = (stemPctl(rms, 0.99) + 1e-9) * Math.pow(10, -30 / 20);
  const evs = [];
  for (let k = 0; k < pk.length; k++) {
    const i = pk[k], nx = Math.min(k + 1 < pk.length ? pk[k + 1] : Y.F, Y.F);
    if (rms[Math.min(Y.F - 1, i + 2)] < floor) continue;
    const ps = [];
    for (let j = i + 2; j < Math.min(nx, i + 10); j++) if (Y.ap[j] < 0.35) ps.push(69 + 12 * Math.log2(Y.f0[j] / 440));
    ps.sort((a, b) => a - b);
    let p0 = 0;
    for (let j = i; j < Math.min(Y.F, i + 4); j++) p0 = Math.max(p0, rms[j]);
    let e = i + 1;
    while (e < nx && rms[e] > p0 * 0.5) e++;
    evs.push({ t: i * HOP_T + cen, pitch: ps.length ? ps[ps.length >> 1] : 0, len: (e - i) * HOP_T, v: env[i] });
  }
  for (let k = 0; k < evs.length; k++) if (!evs[k].pitch) { const nb = evs[k - 1] || evs[k + 1]; evs[k].pitch = nb && nb.pitch ? nb.pitch : 64; }
  const r = percentileRanks(evs.map(e => e.v));
  return evs.map((e, k) => ({ t: e.t, s: Math.min(1, 0.2 + 0.8 * r[k]), pitch: Math.round(e.pitch * 10) / 10, dur: e.len >= 0.45 ? Math.min(e.len, 6) : 0 }));
}
