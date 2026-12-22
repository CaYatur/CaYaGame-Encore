// Şarkıyı kanallarına ayırır. Üç yol: hızlı (modelsiz izge maskesi), HTDemucs, mel-band roformer + HTDemucs.
// Çıktı hep 44.1 kHz stereo Int16; "back" kanalı miksten kalan her şeydir, böylece kanalların toplamı özgün kayıttır.
import { fftOf, hann, reflect } from './dsp.js'; import { inOrder } from './pool.js';
export const SR = 44100;
const i16 = (v) => (v > 1 ? 32767 : v < -1 ? -32767 : Math.round(v * 32767));
// Üst üste binen parçaları toplar; kesinleşen kısmı Int16'ya yazar (uzun şarkıda bellek patlamasın)
class Ola { constructor(tracks, total, seg) { this.tr = tracks; this.total = total; this.out = tracks.map(() => [new Int16Array(total), new Int16Array(total)]); this.buf = tracks.map(() => [new Float32Array(seg), new Float32Array(seg)]); this.w = new Float32Array(seg); this.pos = 0; this.seg = seg; }
  add(start, data, wt) { this.flush(start); for (let i = 0; i < this.seg; i++) this.w[i] += wt[i]; this.buf.forEach((b, k) => b.forEach((c, h) => { const d = data[k][h]; for (let i = 0; i < this.seg; i++) c[i] += d[i] * wt[i]; })); }
  flush(to) { const n = Math.min(this.seg, to - this.pos); if (n <= 0) return; const m = Math.min(n, this.total - this.pos); this.buf.forEach((b, k) => b.forEach((c, h) => { const o = this.out[k][h]; for (let i = 0; i < m; i++) o[this.pos + i] = i16(this.w[i] > 1e-6 ? c[i] / this.w[i] : 0); c.copyWithin(0, n); c.fill(0, this.seg - n); })); this.w.copyWithin(0, n); this.w.fill(0, this.seg - n); this.pos += n; }
  end() { this.flush(this.pos + this.seg); return Object.fromEntries(this.tr.map((t, k) => [t, this.out[k]])); } }
const tri = (n) => Float32Array.from({ length: n }, (_, i) => Math.min(i + 1, n - i) / (n / 2));
const plan = (total, seg, stride) => { const n = Math.max(1, Math.ceil(Math.max(0, total - seg) / stride) + 1); return Array.from({ length: n }, (_, i) => i * stride); };
const cut = (x, s, n) => { const y = new Float32Array(n); y.set(x.subarray(s, Math.min(x.length, s + n))); return y; };
// ---- HTDemucs v4: 7.8 sn parça, n_fft 4096, hop 1024
const SEG = 343980, N = 4096, HP = 1024, BINS = 2048, FR = 336, PAD = 1536, CP = 2048; export const HT = ['drums', 'bass', 'other', 'vocals'];
function htSpec(ch) { const out = new Float32Array(4 * BINS * FR), pr = PAD + Math.ceil(SEG / HP) * HP - SEG, inner = PAD + SEG + pr, fft = fftOf(N), w = hann(N), re = new Float64Array(N), im = new Float64Array(N), sc = 1 / 64, pl = BINS * FR; for (let f = 0; f < FR; f++) { const s = (f + 2) * HP; for (let i = 0; i < N; i++) { const j = reflect(reflect(s + i - CP, inner) - PAD, SEG); re[i] = ch[0][j] * w[i]; im[i] = ch[1][j] * w[i]; } fft(re, im); for (let b = 0; b < BINS; b++) { const q = (N - b) % N, i = b * FR + f; out[i] = (re[b] + re[q]) / 2 * sc; out[pl + i] = (im[b] - im[q]) / 2 * sc; out[2 * pl + i] = (im[b] + im[q]) / 2 * sc; out[3 * pl + i] = (re[q] - re[b]) / 2 * sc; } } return out; }
function htTime(X, k) { // sol gerçek, sağ sanal kısımda
  const tot = (FR + 3) * HP + N, fft = fftOf(N), w = hann(N), re = new Float64Array(N), im = new Float64Array(N), A = new Float32Array(tot), B = new Float32Array(tot), W = new Float32Array(tot), pl = BINS * FR, o = k * 4 * pl, sc = 64 / N; for (let f = 0; f < FR; f++) { re.fill(0); im.fill(0); for (let b = 0; b < BINS; b++) { const i = o + b * FR + f, aR = X[i], aI = X[i + pl], bR = X[i + 2 * pl], bI = X[i + 3 * pl]; if (!b) { re[0] = aR; im[0] = bR; continue; } re[b] = aR - bI; im[b] = aI + bR; re[N - b] = aR + bI; im[N - b] = bR - aI; } fft(re, im, true); const s = (f + 2) * HP; for (let i = 0; i < N; i++) { A[s + i] += re[i] * sc * w[i]; B[s + i] += im[i] * sc * w[i]; } } for (let f = 0; f < FR + 4; f++) for (let i = 0; i < N; i++) W[f * HP + i] += w[i] * w[i];
  const L = new Float32Array(SEG), R = new Float32Array(SEG); for (let t = 0; t < SEG; t++) { const j = t + CP + PAD, v = W[j] > 1e-8 ? W[j] : 1; L[t] = A[j] / v; R[t] = B[j] / v; } return [L, R]; }
/* Ekran kartı modellerinin ortak döngüsü. Ses hazırlığı ve birleştirme yardımcı çekirdeklerde, kart boş beklemeden sürer;
   kart işleri tek tek ve sırayla gider. pre(parça) -> girdi, gpu(girdi) -> çıktı, post(girdi, çıktı) -> kanallar */
async function overlap(names, ch, seg, { pre, gpu, post, par }, prog) {
  const total = ch[0].length, o = new Ola(names, total, seg), wt = tri(seg), P = plan(total, seg, Math.floor(seg * 0.75)), t0 = Date.now(); let card = Promise.resolve();
  await inOrder(P.length, par ? 3 : 1, async (q) => { const a = pre(ch.map((x) => cut(x, P[q], seg))), m = card.then(async () => gpu(await a)); card = m.catch(() => {}); return post(await a, await m); }, (d, q) => { o.add(P[q], d, wt); prog((q + 1) / P.length, (Date.now() - t0) / 1000 / (q + 1) * (P.length - q - 1)); }); return o.end();
}
export const htPre = (c) => { const wave = new Float32Array(2 * SEG); wave.set(c[0]); wave.set(c[1], SEG); return { wave, mag: htSpec(c) }; };
export const htPost = ({ time, freq }) => HT.map((_, k) => { const f = htTime(freq, k); for (let h = 0; h < 2; h++) { const b = (k * 2 + h) * SEG; for (let i = 0; i < SEG; i++) f[h][i] += time[b + i]; } return f; });
// run(wave, mag) -> { time, freq }; pool verilirse ses işleri yardımcı çekirdeklerde yapılır, çıktı aynıdır
export const htdemucs = (ch, run, prog = () => {}, pool = null) => overlap(HT, ch, SEG, { par: !!pool, pre: (c) => (pool ? pool.run('htPre', c) : htPre(c)), gpu: ({ wave, mag }) => run(wave, mag), post: (_, { time, freq }) => (pool ? pool.run('htPost', { time, freq }) : htPost({ time, freq })) }, prog);
// ---- Mel-band roformer: n_fft 2048, hop 441, 1100 kare; maske 0 vokal, maske 1 arka vokal payı
const RN = 2048, RH = 441, RF = 1100, RS = RH * (RF - 1), RB = 1025;
export function roPre(c) {
  const fft = fftOf(RN), w = hann(RN), X = new Float32Array(2 * RB * RF * 2), re = new Float64Array(RN), im = new Float64Array(RN);
  for (let f = 0; f < RF; f++) { const s = f * RH - RN / 2; for (let i = 0; i < RN; i++) { const j = reflect(s + i, RS); re[i] = c[0][j] * w[i]; im[i] = c[1][j] * w[i]; } fft(re, im); for (let b = 0; b < RB; b++) { const k = (RN - b) % RN, a = (2 * b * RF + f) * 2, d = ((2 * b + 1) * RF + f) * 2; X[a] = (re[b] + re[k]) / 2; X[a + 1] = (im[b] - im[k]) / 2; X[d] = (im[b] + im[k]) / 2; X[d + 1] = (re[k] - re[b]) / 2; } } return X;
}
export function roPost({ X, M }) {
  const fft = fftOf(RN), w = hann(RN), re = new Float64Array(RN), im = new Float64Array(RN), pl = 2 * RB * RF * 2, res = [0, 1].map(() => [new Float32Array(RS), new Float32Array(RS)]), n2 = RS + RN, W = new Float32Array(n2), acc = [0, 1].map(() => [new Float32Array(n2), new Float32Array(n2)]);
    for (let f = 0; f < RF; f++) { for (let i = 0; i < RN; i++) W[f * RH + i] += w[i] * w[i]; for (let k = 0; k < 2; k++) { re.fill(0); im.fill(0); const g = (d) => { const xr = X[d], xi = X[d + 1], ar = M[d], ai = M[d + 1]; let r = xr * ar - xi * ai, m = xr * ai + xi * ar; if (k) { const br = M[pl + d], bi = M[pl + d + 1], t = r * br - m * bi; m = r * bi + m * br; r = t; } return [r, m]; }; for (let b = 0; b < RB; b++) { const [aR, aI] = g((2 * b * RF + f) * 2), [bR, bI] = g(((2 * b + 1) * RF + f) * 2); if (b === 0 || b === RB - 1) { re[b] = aR; im[b] = bR; continue; } re[b] = aR - bI; im[b] = aI + bR; re[RN - b] = aR + bI; im[RN - b] = bR - aI; } fft(re, im, true); for (let i = 0; i < RN; i++) { acc[k][0][f * RH + i] += re[i] / RN * w[i]; acc[k][1][f * RH + i] += im[i] / RN * w[i]; } } }
    for (let k = 0; k < 2; k++) for (let h = 0; h < 2; h++) for (let i = 0; i < RS; i++) res[k][h][i] = acc[k][h][i + RN / 2] / Math.max(1e-6, W[i + RN / 2]); return res;
}
export const roformer = (ch, run, prog = () => {}, pool = null) => overlap(['vocals', 'backing'], ch, RS, { par: !!pool, pre: (c) => (pool ? pool.run('roPre', c) : roPre(c)), gpu: run, post: (X, M) => (pool ? pool.run('roPost', { X, M }) : roPost({ X, M })) }, prog);
// ---- Hızlı yol: harmonik/vurmalı ayrımı + orta kanal + bant. Maskeler toplamı 1 olduğundan sızıntı olsa da kayıp yok.
// Sıralı küçük pencereye bir değer ekler/çıkarır: ortanca, her adımda baştan sıralamadan bulunur
const put = (a, o, n, v) => { let i = o + n; while (i > o && a[i - 1] > v) { a[i] = a[i - 1]; i--; } a[i] = v; }, cutv = (a, o, n, v) => { let i = o; const e = o + n - 1; while (i < e && a[i] !== v) i++; for (; i < e; i++) a[i] = a[i + 1]; };
/* o: { total, at, fa, fb, back }. ch şarkının at örneğinden başlayan kesitidir; yalnız [fa, fb) karelerinin sesi yazılır.
   Kesitler ayrı çekirdeklerde hesaplanıp uç uca eklenince bütün hesapla birebir aynı çıkar. */
export const QH = 1024, quickFrames = (total) => Math.ceil(total / QH) + 1, quickNeed = (fa, fb, total) => [Math.max(0, (fa - 11) * QH - 2048), Math.min(total, (fb + 8) * QH + 2048)];
export function quickSplit(ch, prog = () => {}, o = {}) {
  const n = 4096, hop = QH, len = ch[0].length, total = o.total ?? len, at = o.at || 0, F = quickFrames(total), fa = o.fa || 0, fb = Math.min(F, o.fb ?? F), w0 = fa ? fa * hop - n / 2 : 0, w1 = Math.min(total, fb * hop - n / 2), NK = o.back === false ? 4 : 5, B = n / 2 + 1, fft = fftOf(n), w = hann(n), K = 8, names = ['vocals', 'drums', 'bass', 'lead', 'back'], acc = names.map(() => [new Float32Array(n), new Float32Array(n)]), out = names.map(() => [new Int16Array(Math.max(0, (fb === F ? total : w1) - w0)), new Int16Array(Math.max(0, (fb === F ? total : w1) - w0))]), ring = [], hz = SR / n, norm = 1 / (n * 1.5);
  const spec = (f) => { const re = new Float64Array(n), im = new Float64Array(n), s = f * hop - n / 2; for (let i = 0; i < n; i++) { const j = s + i - at; if (j >= 0 && j < len) { re[i] = ch[0][j] * w[i]; im[i] = ch[1][j] * w[i]; } } fft(re, im); const o = { lr: new Float32Array(B), li: new Float32Array(B), rr: new Float32Array(B), ri: new Float32Array(B), m: new Float32Array(B), p: new Float32Array(B) }; for (let b = 0; b < B; b++) { const k = (n - b) % n; o.lr[b] = (re[b] + re[k]) / 2; o.li[b] = (im[b] - im[k]) / 2; o.rr[b] = (im[b] + im[k]) / 2; o.ri[b] = (re[k] - re[b]) / 2; o.m[b] = Math.hypot(o.lr[b], o.li[b]) + Math.hypot(o.rr[b], o.ri[b]); } const t = new Float32Array(17); for (let q = -8; q <= 8; q++) put(t, 0, q + 8, o.m[Math.max(0, q)]); for (let b = 0; b < B; b++) { if (b) { cutv(t, 0, 17, o.m[Math.max(0, b - 9)]); put(t, 0, 16, o.m[Math.min(B - 1, b + 8)]); } o.p[b] = t[8]; } return o; };
  const fs = Math.max(0, fa - 3), f0 = Math.max(0, fs - K), hm = new Float32Array(B * (2 * K + 1)); let qn = 0; const push = (x) => { ring.push(x); for (let b = 0, z = 0; b < B; b++, z += 17) put(hm, z, qn, x.m[b]); qn++; }, shift = () => { const x = ring.shift(); for (let b = 0, z = 0; b < B; b++, z += 17) cutv(hm, z, qn, x.m[b]); qn--; }; for (let f = f0; f < Math.min(F, fs + K); f++) push(spec(f)); const re = names.map(() => new Float64Array(n)), im = names.map(() => new Float64Array(n)), past = new Array(fs - f0).fill(1);
  for (let f = fs; f < fb; f++) {
    if (f + K < F) push(spec(f + K)); const c = ring[past.length]; re.forEach((r) => r.fill(0)); im.forEach((r) => r.fill(0));
    for (let b = 0; b < B; b++) {
      const hv = hm[b * 17 + (qn >> 1)], pv = c.p[b], md = pv * pv / (pv * pv + hv * hv + 1e-12), fr = b * hz; const { lr, li, rr, ri } = c, ll = lr[b] ** 2 + li[b] ** 2, r2 = rr[b] ** 2 + ri[b] ** 2, cr = lr[b] * rr[b] + li[b] * ri[b], sim = 2 * cr / (ll + r2 + 1e-12), cen = Math.max(0, Math.min(1, (sim - 0.55) / 0.4));
      let D = fr < 60 ? md * 0.7 : md, rest = 1 - D, ba = fr < 180 ? 1 : fr < 320 ? 1 - (fr - 180) / 140 : 0, BA = rest * ba; rest -= BA; const vb = fr < 120 ? 0 : fr < 200 ? (fr - 120) / 80 : fr < 6500 ? 1 : 0.6, V = rest * cen * cen * vb; rest -= V; const LD = rest * 0.8, BK = rest - LD; const G = [V, D, BA, LD, BK];
      for (let k = 0; k < NK; k++) { const g = G[k]; if (!g) continue; const aR = lr[b] * g, aI = li[b] * g, bR = rr[b] * g, bI = ri[b] * g; if (b === 0 || b === n / 2) { re[k][b] = aR; im[k][b] = bR; continue; } re[k][b] = aR - bI; im[k][b] = aI + bR; re[k][n - b] = aR + bI; im[k][n - b] = bR - aI; }
    }
    for (let k = 0; k < NK; k++) { fft(re[k], im[k], true); const [A, C] = acc[k]; for (let i = 0; i < n; i++) { A[i] += re[k][i] * w[i] * norm; C[i] += im[k][i] * w[i] * norm; } const s = f * hop - n / 2, [oL, oR] = out[k]; if (f >= fa) for (let i = 0; i < hop; i++) { const j = s + i - w0; if (j >= 0 && j < oL.length) { oL[j] = i16(A[i]); oR[j] = i16(C[i]); } } A.copyWithin(0, hop); A.fill(0, n - hop); C.copyWithin(0, hop); C.fill(0, n - hop); }
    if (past.length < K) past.push(1); else shift(); if (f % 40 === 0) prog((f - fs) / (fb - fs), 0);
  } return Object.fromEntries(names.slice(0, NK).map((k, i) => [k, out[i]]));
}
/* ---- Hafif model (Spleeter 2 kanal): vokali eşlikten ayırır, ekran kartı istemez. n_fft 4096, hop 1024, 512 kare, 11 kHz altı.
   run(büyüklük [2 x 512 x 1024]) -> { voc, acc } aynı biçimde. Maske parçalar arasında yumuşak geçer; faz özgün kayıttan gelir. */
const LN = 4096, LH = 1024, LF = 512, LB = 1024, LS = 448;
export async function spleeter(ch, run, prog = () => {}, ahead = 1) {
  const total = ch[0].length, F = Math.ceil((total + LN) / LH), fft = fftOf(LN), w = hann(LN), re = new Float64Array(LN), im = new Float64Array(LN), out = [new Int16Array(total), new Int16Array(total)], n = Math.max(1, Math.ceil((F - LF) / LS) + 1), t0 = Date.now(), A = [new Float64Array(LN), new Float64Array(LN)], tail = new Float32Array(2 * (LF - LS) * (LB + 1)), ol = LF - LS;
  const load = (f) => { const s = f * LH - LN + LH; for (let i = 0; i < LN; i++) { const j = s + i, k = j >= 0 && j < total ? w[i] : 0; re[i] = k ? ch[0][j] * k : 0; im[i] = k ? ch[1][j] * k : 0; } fft(re, im); }, norm = 1 / (LN * 1.5);
  const prep = (q) => { const X = new Float32Array(2 * LF * LB), f0 = q * LS; for (let f = 0; f < LF && f0 + f < F; f++) { load(f0 + f); for (let b = 0; b < LB; b++) { const k = (LN - b) % LN; X[f * LB + b] = Math.hypot(re[b] + re[k], im[b] - im[k]) / 2; X[(LF + f) * LB + b] = Math.hypot(im[b] + im[k], re[k] - re[b]) / 2; } }
    return run(X); };
  await inOrder(n, ahead, async (q) => prep(q), ({ voc, acc }, q) => {
    const f0 = q * LS, M = new Float32Array(2 * LF * (LB + 1)); for (let h = 0; h < 2; h++) for (let f = 0; f < LF; f++) { const i = (h * LF + f) * LB, o = (h * LF + f) * (LB + 1); let hi = 0; for (let b = 0; b < LB; b++) { const v = voc[i + b] ** 2, a = acc[i + b] ** 2, m = (v + 5e-11) / (v + a + 1e-10); M[o + b] = m; if (b >= 800) hi += m; } M[o + LB] = hi / (LB - 800); } // 11 kHz üstü en üst bandın ortalamasını izler
    if (q) for (let h = 0; h < 2; h++) for (let f = 0; f < ol; f++) { const u = (f + 0.5) / ol, o = (h * LF + f) * (LB + 1), p = (h * ol + f) * (LB + 1); for (let b = 0; b <= LB; b++) M[o + b] = M[o + b] * u + tail[p + b] * (1 - u); } for (let h = 0; h < 2; h++) for (let f = 0; f < ol; f++) tail.set(M.subarray((h * LF + LS + f) * (LB + 1), (h * LF + LS + f + 1) * (LB + 1)), (h * ol + f) * (LB + 1));
    const last = q === n - 1; for (let f = 0; f < (last ? LF : LS) && f0 + f < F; f++) { load(f0 + f); const o0 = f * (LB + 1), o1 = (LF + f) * (LB + 1), nr = new Float64Array(LN), ni = new Float64Array(LN); for (let b = 0; b <= LN / 2; b++) { const k = (LN - b) % LN, g0 = M[o0 + Math.min(b, LB)], g1 = M[o1 + Math.min(b, LB)], aR = (re[b] + re[k]) / 2 * g0, aI = (im[b] - im[k]) / 2 * g0, bR = (im[b] + im[k]) / 2 * g1, bI = (re[k] - re[b]) / 2 * g1; if (b === 0 || b === LN / 2) { nr[b] = aR; ni[b] = bR; continue; } nr[b] = aR - bI; ni[b] = aI + bR; nr[k] = aR + bI; ni[k] = bR - aI; }
      fft(nr, ni, true); for (let i = 0; i < LN; i++) { A[0][i] += nr[i] * w[i] * norm; A[1][i] += ni[i] * w[i] * norm; } const s = (f0 + f) * LH - LN + LH; for (let i = 0; i < LH; i++) { const j = s + i; if (j >= 0 && j < total) { out[0][j] = i16(A[0][i]); out[1][j] = i16(A[1][i]); } } for (const c of A) { c.copyWithin(0, LH); c.fill(0, LN - LH); } }
    prog((q + 1) / n, (Date.now() - t0) / 1000 / (q + 1) * (n - q - 1));
  });
  return out;
}
// Vokal modelden, kalan parçalar modelsiz ayrımdan: eşlikte ortada duran gitar ya da klavye soloya katılır
// pool verilirse parçalar çekirdeklere dağılır, çıktı aynıdır.
export async function lightSplit(ch, run, prog = () => {}, pool = null) {
  const N = pool ? pool.n : 0, voc = await spleeter(ch, run, (f, e) => prog(f * 0.75, e), N ? N + 1 : 1), r = residue(ch, { v: voc }).map((x) => { const y = new Float32Array(x.length); for (let i = 0; i < y.length; i++) y[i] = x[i] / 32767; return y; }), q = N ? await quickPar(r, pool, (f) => prog(0.75 + f * 0.25, 0)) : quickSplit(r, (f) => prog(0.75 + f * 0.25, 0), { back: false });
  for (let h = 0; h < 2; h++) { const L = q.lead[h], V = q.vocals[h]; for (let i = 0; i < L.length; i++) { const v = L[i] + V[i]; L[i] = v > 32767 ? 32767 : v < -32767 ? -32767 : v; } } return { vocals: voc, drums: q.drums, bass: q.bass, lead: q.lead };
}
async function quickPar(ch, pool, prog) {
  const total = ch[0].length, F = quickFrames(total), M = Math.min(pool.n * 3, Math.max(1, Math.floor(F / 200))), out = {}; let done = 0; for (const k of ['vocals', 'drums', 'bass', 'lead']) out[k] = [new Int16Array(total), new Int16Array(total)];
  await Promise.all(Array.from({ length: M }, async (_, i) => { const fa = Math.floor(F * i / M), fb = Math.floor(F * (i + 1) / M), [a, z] = quickNeed(fa, fb, total), r = await pool.run('quick', { ch: ch.map((x) => x.slice(a, z)), o: { total, at: a, fa, fb, back: false } }); for (const k in out) for (let h = 0; h < 2; h++) out[k][h].set(r[k][h], fa ? fa * QH - 2048 : 0); prog(++done / M); })); return out;
}
// Kalanı arka kanala koyar: back = miks - (diğerleri)
export function residue(ch, st) { const n = ch[0].length, o = [new Int16Array(n), new Int16Array(n)], ks = Object.keys(st).filter((k) => k !== 'back'), t = new Float64Array(n); for (let h = 0; h < 2; h++) { const c = ch[h], y = o[h]; for (let i = 0; i < n; i++) t[i] = c[i] * 32767; for (const k of ks) { const x = st[k][h]; for (let i = 0; i < n; i++) t[i] -= x[i]; } for (let i = 0; i < n; i++) { const v = t[i]; y[i] = v > 32767 ? 32767 : v < -32767 ? -32767 : Math.round(v); } } return o; }
