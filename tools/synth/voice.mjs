// Söyleyen ses: gırtlak darbesi + zamanla değişen beş formant + ünsüz gürültüsü.
// Hece notanın başında ünlüye varır; ünsüz vuruştan önce başlar (şarkıcıların yaptığı gibi).
import { SR, TAU, mtof, rng, filt } from './dsp.mjs';
const V = { a: [800, 1250, 2700], e: [530, 2000, 2700], ı: [410, 1420, 2500], i: [310, 2450, 3100], o: [510, 880, 2600], ö: [450, 1620, 2400], u: [350, 820, 2450], ü: [320, 1900, 2450], ə: [520, 1450, 2500], æ: [720, 1750, 2600] };
// tür, süre, gürültü merkezi, bant, gürültü gücü, seslilik, formant hedefi
const C = {
  p: ['stop', 0.075, 1000, 1200, 0.5, 0], t: ['stop', 0.075, 4200, 2600, 0.7, 0], k: ['stop', 0.08, 2000, 1400, 0.65, 0], b: ['stop', 0.06, 900, 1000, 0.25, 0.35], d: ['stop', 0.055, 3600, 2400, 0.3, 0.35], g: ['stop', 0.06, 1900, 1300, 0.3, 0.35],
  ç: ['aff', 0.11, 3300, 1800, 0.75, 0], c: ['aff', 0.09, 3100, 1800, 0.45, 0.4], s: ['fric', 0.11, 7000, 3200, 0.62, 0], ş: ['fric', 0.11, 3400, 1900, 0.62, 0], f: ['fric', 0.09, 5200, 7000, 0.28, 0], z: ['fric', 0.085, 6800, 3200, 0.36, 0.5], j: ['fric', 0.085, 3300, 1900, 0.36, 0.5], v: ['fric', 0.06, 4200, 6000, 0.1, 0.6], h: ['asp', 0.07, 0, 0, 0.5, 0],
  m: ['nas', 0.075, 0, 0, 0, 0.55, [270, 1050, 2200]], n: ['nas', 0.065, 0, 0, 0, 0.55, [280, 1600, 2500]], l: ['liq', 0.06, 0, 0, 0, 0.7, [370, 1250, 2700]], r: ['tap', 0.04, 0, 0, 0.05, 0.45, [430, 1450, 2000]], y: ['liq', 0.06, 0, 0, 0, 0.75, [300, 2300, 3000]], ğ: ['liq', 0.05, 0, 0, 0, 0.85, null], w: ['liq', 0.07, 0, 0, 0, 0.7, [330, 700, 2300]],
};
export const parse = (s) => { const ch = [...s.toLowerCase()]; let i = 0; const on = [], vo = [], co = []; while (i < ch.length && !V[ch[i]]) { if (C[ch[i]]) on.push(ch[i]); i++; } while (i < ch.length && V[ch[i]]) vo.push(ch[i++]); while (i < ch.length) { if (C[ch[i]]) co.push(ch[i]); i++; } return { on, vo: vo.length ? vo : ['a'], co }; };
// notes: [{t,d,m,s:'hece' | '~'}], o: {scale, breath, vib, port, tilt, seed, det, late}
export function voice(notes, total, o = {}) {
  const CR = 400, nC = Math.ceil(total * CR) + 8, r = rng(o.seed ?? 7), sc = o.scale ?? 1;
  const mk = (v) => new Float32Array(nC).fill(v), F = [mk(500), mk(1500), mk(2500)], AV = mk(0), AH = mk(0), AF = mk(0), FF = mk(4000), FB = mk(2000), P = mk(60);
  const set = (a, t0, t1, v) => { for (let i = Math.max(0, Math.round(t0 * CR)); i < Math.min(nC, Math.round(t1 * CR)); i++) a[i] = v; };
  const setF = (t0, t1, f) => { for (let k = 0; k < 3; k++) set(F[k], t0, t1, f[k] * sc); };
  const N = notes.map((n) => ({ ...n, ph: n.s === '~' ? null : parse(n.s) })); let last = ['a'];
  for (let q = 0; q < N.length; q++) {
    const n = N[q], nx = N[q + 1], pv = N[q - 1], end = n.t + n.d, join = nx && nx.t - end < 0.09, vel = n.v ?? 1;
    const dur = (c) => C[c][1] * Math.min(1, 0.45 + n.d * 1.4), on = n.ph ? n.ph.on : [], co = n.ph && !(nx && nx.s === '~') ? n.ph.co : [];
    const vo = n.ph ? n.ph.vo : last.slice(-1); last = vo;
    // ünlü (varsa çift ünlü)
    const vEnd = join ? nx.t : end, tail = co.reduce((a, c) => a + C[c][1] * 0.9, 0), nextOn = join && nx.ph ? nx.ph.on.reduce((a, c) => a + C[c][1] * Math.min(1, 0.45 + nx.d * 1.4), 0) : 0;
    const ve = Math.max(n.t + 0.05, vEnd - tail - nextOn);
    set(AV, n.t, ve, vel); set(AH, n.t, ve, (o.breath ?? 0.06) * vel); vo.forEach((v, i) => setF(n.t + (ve - n.t) * (i ? 0.45 + 0.3 * i / vo.length : 0), ve, V[v]));
    const cons = (c, t0, d, vf) => { const [ty, , ff, fb, a, vc, tg] = C[c], f = tg || V[vf]; set(FF, t0, t0 + d, ff || 4000); set(FB, t0, t0 + d, fb || 2000); setF(t0, t0 + d, f);
      if (ty === 'stop') { const cl = d * 0.62; set(AV, t0, t0 + d, 0); set(AV, t0, t0 + cl, vc * 0.35 * vel); set(AF, t0 + cl, t0 + cl + 0.012, a * vel); set(AH, t0 + cl, t0 + d, vc ? 0.05 : 0.3 * vel); }
      else if (ty === 'aff') { set(AV, t0, t0 + d, vc * 0.5 * vel); set(AF, t0, t0 + d * 0.35, 0); set(AF, t0 + d * 0.35, t0 + d * 0.95, a * vel); set(AH, t0, t0 + d, 0); }
      else if (ty === 'fric') { set(AV, t0, t0 + d, vc * vel); set(AF, t0 + d * 0.08, t0 + d * 0.95, a * vel); set(AH, t0, t0 + d, 0); }
      else if (ty === 'asp') { set(AV, t0, t0 + d, 0.05); set(AH, t0, t0 + d, a * vel); setF(t0, t0 + d, V[vf]); }
      else { set(AV, t0, t0 + d, vc * vel); set(AH, t0, t0 + d, 0.01); } };
    let t = n.t; for (let i = on.length - 1; i >= 0; i--) { const d = dur(on[i]); t -= d; cons(on[i], t, d, vo[0]); }
    t = ve; for (const c of co) { const d = C[c][1] * 0.9; cons(c, t, d, vo[vo.length - 1]); t += d; }
    // perde: önceki notadan kayma, uzun notada gecikmeli titreme
    const t0 = n.t - (on.length ? 0.06 : 0.03), slur = pv && n.t - (pv.t + pv.d) < 0.12, from = slur ? pv.m : n.m - (o.scoop ?? 0.8), pt = o.port ?? 0.045;
    for (let i = Math.max(0, Math.round(t0 * CR)); i < Math.min(nC, Math.round((nx ? nx.t : end + 0.4) * CR)); i++) { const u = i / CR - t0, s = u / CR, k = 1 - Math.exp(-u / pt), over = 0.18 * (n.m - from) * Math.exp(-u / 0.05) * Math.sin(Math.min(Math.PI, u / 0.03)); const vb = (n.vib ?? o.vib ?? 0.32) * Math.min(1, Math.max(0, (u - 0.24) / 0.25)) * (n.d > 0.36 ? 1 : 0); P[i] = from + (n.m - from) * k + over * 0.5 + vb * Math.sin(TAU * (o.vr ?? 5.4) * u + 0.3); }
  }
  // geçişleri yumuşat (ses organı ani sıçramaz)
  const sm = (a, tc) => { const k = Math.exp(-1 / (tc * CR)); for (let p = 0; p < 2; p++) { let z = a[0]; for (let i = 0; i < nC; i++) { z = k * z + (1 - k) * a[i]; a[i] = z; } z = a[nC - 1]; for (let i = nC - 1; i >= 0; i--) { z = k * z + (1 - k) * a[i]; a[i] = z; } } };
  F.forEach((f) => sm(f, 0.009)); sm(AV, 0.0045); sm(AH, 0.005); sm(AF, 0.0025); sm(P, 0.003);
  let dr = 0; for (let i = 0; i < nC; i++) { dr += (r() - 0.5) * 0.02 - dr * 0.02; P[i] += dr + (o.det ?? 0) / 100; }
  // örnek hızında üretim (2 kat)
  const OS = 2, fs = SR * OS, n = Math.ceil(total * SR), out = new Float32Array(n), nR = 5, y1 = new Float64Array(nR), y2 = new Float64Array(nR), A = new Float64Array(nR), B = new Float64Array(nR), D = new Float64Array(nR);
  const bw = [75, 95, 140, 230, 320].map((b) => b * (o.bw ?? 1)), hi = [3500 * sc, 4500 * sc]; let ph = 0, tl = 0, oq = o.oq ?? 0.58, shim = 1, f1 = 0, f2 = 0, FA = 0, FBc = 0, FD = 0, fl = 0; const late = Math.round((o.late ?? 0) * SR);
  for (let i = 0; i < n; i++) {
    const c = i / SR * CR, ci = Math.min(nC - 2, Math.floor(c)), fr = c - ci, L = (a) => a[ci] + (a[ci + 1] - a[ci]) * fr, av = L(AV), ah = L(AH), af = L(AF);
    if (av < 1e-4 && ah < 1e-4 && af < 1e-4 && Math.abs(y1[4]) < 1e-6) { y1.fill(0); y2.fill(0); continue; }
    const f0 = mtof(L(P));
    if ((i & 31) === 0) { const ff = [Math.max(L(F[0]), f0 * 1.04), L(F[1]), L(F[2]), hi[0], hi[1]]; for (let k = 0; k < nR; k++) { const rr = Math.exp(-Math.PI * bw[k] / fs); D[k] = -rr * rr; B[k] = 2 * rr * Math.cos(TAU * ff[k] / fs); A[k] = 1 - B[k] - D[k]; } const rr = Math.exp(-Math.PI * L(FB) / SR); FD = -rr * rr; FBc = 2 * rr * Math.cos(TAU * Math.min(L(FF), 16000) / SR); FA = (1 - rr) * 1.6; }
    let s = 0; const nz = r() * 2 - 1;
    for (let q = 0; q < OS; q++) {
      ph += f0 / fs; if (ph >= 1) { ph -= 1; shim = 1 + (r() - 0.5) * 0.05; }
      const g = ph < oq ? (2 * ph / oq - 3 * ph * ph / (oq * oq)) : 0; tl += (o.tilt ?? 0.42) * (g - tl);
      let v = tl * av * shim + nz * (ah * (ph < oq ? 1 : 0.4) * 0.55);
      for (let k = 0; k < nR; k++) { const y = A[k] * v + B[k] * y1[k] + D[k] * y2[k]; y2[k] = y1[k]; y1[k] = y; v = y; } s += v;
    }
    const fy = FA * nz * af + FBc * f1 + FD * f2; f2 = f1; f1 = fy; const j = i + late; if (j < n) out[j] = s / OS * 1.1 + fy * 0.55;
  }
  filt(out, 'hp', 90, 0.7); return out;
}
