// Perdeyi koruyan yavaşlatma (WSOLA). Bütün kanallar aynı kaymalarla işlenir, vuruş anları tam yerine kilitlenir.
const N = 2048, H = N / 2, S = 380;
// tracks: [[L, R], ...], rate < 1 yavaş. onsets: giriş örneği cinsinden vuruş anları
export function stretch(tracks, rate, onsets = []) {
  const n = tracks[0][0].length, out = Math.ceil(n / rate), res = tracks.map((t) => t.map(() => new Float32Array(out + N))), mono = new Float32Array(n + N * 2 + S * 2); for (const t of tracks) for (const c of t) for (let i = 0; i < n; i++) mono[i] += c[i]; const w = new Float32Array(N); for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / N); let prev = 0, oi = 0; const G = 90, off = [];
  for (let k = 0; ; k++) {
    const T = (k - 1) * H; if (T >= out) break; const ideal = Math.round((T + H) * rate - H); let p = ideal; while (oi < onsets.length && onsets[oi] / rate < T - N) oi++; let anc = null; for (let j = oi; j < onsets.length; j++) { const O = onsets[j] / rate; if (O > T + N + G) break; if (O > T - G && (anc === null || Math.abs(O - T - H) < Math.abs(anc[1] - T - H))) anc = [onsets[j], O]; }
    if (anc) p = Math.round(anc[0] + (T - anc[1])); else if (k > 0) {
      const tg = prev + H; let best = -1e9, bd = 0; const cor = (d, st) => { let a = 0, b = 1e-6; for (let i = 0; i < H; i += st) { const y = mono[ideal + d + i] || 0; a += y * (mono[tg + i] || 0); b += y * y; } return a / Math.sqrt(b) * (1 - Math.abs(d) / S * 0.08); }; for (let d = -S; d <= S; d += 6) { const c = cor(d, 4); if (c > best) { best = c; bd = d; } } best = -1e9; for (let d = bd - 5, e = bd + 5; d <= e; d++) { const c = cor(d, 2); if (c > best) { best = c; bd = d; } } p = ideal + bd;
      for (let j = Math.max(0, oi - 2); j < onsets.length; j++) { const o = onsets[j]; if (o > p + N + 4) break; if (o < p - G) continue; const O = o / rate; if (O <= T) p = o + G; else if (O >= T + N) p = o - N - G; }
    }
    off.push(p - ideal); prev = p; for (let q = 0; q < tracks.length; q++) for (let c = 0; c < tracks[q].length; c++) { const x = tracks[q][c], y = res[q][c]; for (let i = 0; i < N; i++) { const a = T + i, b = p + i; if (a >= 0 && a < out + N && b >= 0 && b < n) y[a] += x[b] * w[i]; } }
  } return { tracks: res.map((t) => t.map((c) => c.subarray(0, out))), off };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope && self.name === 'stretch') self.onmessage = (e) => { const { tracks, rate, onsets } = e.data, r = stretch(tracks, rate, onsets).tracks.map((t) => t.map((c) => c.slice())); self.postMessage(r, r.flat().map((c) => c.buffer)); };
