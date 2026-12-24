// Nota haritası üreticisi. Olay listesi (zaman, perde, süre) alır, elle yazılmış gibi dört zorluk çıkarır:
//  1) ölçü ızgarası (düz, üçleme, salınım) bölüm bölüm bulunur; ses duyulur biçimde kaydırılmaz
//  2) aynı ezgi aynı kalıbı alır: ölçü içeriği anahtar olur, sonuç önbellekten gelir
//  3) şeritler tek seferde (Viterbi) seçilir: ezginin yönü korunur, elin zorlanacağı sıçramalar pahalıdır
//  4) akor iki ele bölünür, bir ele aynı anda iki nota düşmez (js/core/hands.js)
//  5) kolay zorluklar uzman haritanın seyreltilmişidir; ağırlık vuruşun yerinden ve vurgudan gelir
import { hand, split, twoHands } from './hands.js';
export const DIFFS = ['easy', 'medium', 'hard', 'expert'];
export const PARTS = ['vocals', 'lead', 'bass', 'drums'];
export const LANES = { easy: 4, medium: 4, hard: 4, expert: 5 };
const CFG = {
  easy: { gap: 0.5, nps: 1.9, sus: 1, susGap: 1, chord: 0, maxPair: 0, jump: 1.6, jack: 0.45 },
  medium: { gap: 0.29, nps: 3.3, sus: 0.9, susGap: 0.5, chord: 1, maxPair: 2, jump: 1.1, jack: 0.27 },
  hard: { gap: 0.18, nps: 5.6, sus: 0.75, susGap: 0.25, chord: 2, maxPair: 3, jump: 0.8, jack: 0.15 },
  expert: { gap: 0.08, nps: 11, sus: 0.7, susGap: 0.25, chord: 3, maxPair: 4, jump: 0.5, jack: 0.105 },
};
export const SNAP_MAX = 0.016; // bir nota sesten en çok bu kadar (sn) kaydırılabilir
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function beatPos(beats, t) { let lo = 0, hi = beats.length - 1; if (hi < 1) return t * 2; if (t <= beats[0]) return (t - beats[0]) / (beats[1] - beats[0]); if (t >= beats[hi]) return hi + (t - beats[hi]) / (beats[hi] - beats[hi - 1]); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (beats[m] <= t) lo = m; else hi = m; } return lo + (t - beats[lo]) / (beats[lo + 1] - beats[lo]); }
export function beatTime(beats, p) { const n = beats.length - 1, i = clamp(Math.floor(p), 0, n - 1); return beats[i] + (p - i) * (beats[i + 1] - beats[i]); }

// Bölüm başına ızgara: vuruşu 4'e, 3'e ya da 6'ya bölen; tek 16'lıklar düzenli gecikiyorsa salınım
export function findGrid(pos) {
  if (pos.length < 6) return { div: 4, swing: 0, err: 0 };
  let best = null; const fr = pos.map((p) => p - Math.floor(p));
  for (const [div, pen] of [[2, 0.0], [4, 0.012], [3, 0.012], [6, 0.03]]) { let e = 0; for (const f of fr) { const x = f * div; e += Math.min(0.12, Math.abs(x - Math.round(x)) / div); } e = e / fr.length + pen; if (!best || e < best.e) best = { div, e }; }
  let swing = 0; if (best.div === 4 || best.div === 2) { for (const step of [2, 1]) { const o = []; for (const f of fr) { const x = f * 2 * step, k = Math.floor(x + 0.25); if (k % 2 === 1) o.push(x - k); } if (o.length >= Math.max(6, fr.length * 0.15)) { o.sort((a, b) => a - b); const m = o[o.length >> 1], iq = o[Math.floor(o.length * 0.75)] - o[Math.floor(o.length * 0.25)]; if (m > 0.1 && m < 0.45 && iq < 0.2) { swing = m; best.div = 2 * step; break; } } } }
  return { div: best.div, swing, err: best.e };
}
export function quantise(events, song) {
  const { beats, sections } = song, secOf = (t) => { let i = 0; while (i + 1 < sections.length && sections[i + 1].t <= t + 0.03) i++; return i; };
  const raw = events.map((e) => ({ e, p: beatPos(beats, e.t) })), bySec = new Map(); raw.forEach((r) => { const k = secOf(r.e.t); if (!bySec.has(k)) bySec.set(k, []); bySec.get(k).push(r); });
  const grids = {}; for (const [k, rs] of bySec) { const g = grids[k] = findGrid(rs.map((r) => r.p)); for (const r of rs) { const b = Math.floor(r.p + 0.5 / g.div * 0.5), f = r.p - b; let bi = null; for (let i = 0; i <= g.div; i++) { const q = i / g.div + (i % 2 && g.swing ? g.swing / g.div : 0), d = Math.abs(q - f); if (!bi || d < bi.d) bi = { d, q: i / g.div, w: q }; } const gt = beatTime(beats, b + bi.w), dev = gt - r.e.t; r.pos = b + bi.q; r.t = Math.abs(dev) <= SNAP_MAX ? gt : r.e.t; r.dev = dev; } }
  return { list: raw.map((r) => ({ ...r.e, t: r.t, t0: r.e.t, pos: r.pos, dev: r.dev })), grids };
}
// Eşzamanlı olayları birleştir
function groups(evs) { const g = []; for (const e of evs) { const l = g[g.length - 1]; if (l && e.t - l.t < 0.03) { l.ms = [...new Set([...l.ms, ...(e.ms || [e.m])])].sort((a, b) => a - b); l.d = Math.max(l.d, e.d || 0); l.v = Math.max(l.v, e.v || 0.7); l.mute = l.mute && !!e.mute; l.ln = l.ln ?? e.ln; continue; } g.push({ t: e.t, d: e.d || 0, ms: (e.ms || [e.m ?? 60]).slice().sort((a, b) => a - b), v: e.v ?? 0.7, pos: e.pos, mute: !!e.mute, ln: e.ln, k: e.k, mel: e.mel, src: e.t0 }); } return g; }

function weight(g, i, a, bpb) {
  const p = ((g.pos % bpb) + bpb) % bpb, f = p - Math.floor(p + 1e-6), near = (x) => Math.abs(f - x) < 0.02; let w = near(0) || near(1) ? (p < 0.02 ? 1.05 : Math.abs(p - bpb / 2) < 0.02 ? 0.92 : 0.82) : near(0.5) ? 0.5 : near(1 / 3) || near(2 / 3) ? 0.4 : 0.2;
  const pr = a[i - 1], nx = a[i + 1], gap = pr ? g.pos - pr.pos : 9, gn = nx ? nx.pos - g.pos : 9, m = g.ms[g.ms.length - 1];
  w += 0.35 * clamp((g.v - 0.5) * 2, 0, 1) + 0.22 * Math.min(1.5, gn) + (gap >= 1.5 ? 0.4 : 0); if (f > 0.05 && gn >= 0.74) w += 0.3; // askıda kalan (senkop) nota
  if (pr && nx) { const a0 = pr.ms[pr.ms.length - 1], a1 = nx.ms[nx.ms.length - 1]; if ((m > a0 && m >= a1) || (m < a0 && m <= a1)) w += 0.12; } if (g.ms.length > 1 && !g.mute) w += 0.12; if (g.mel) w -= 0.15; return w;
}
const bars = (gs, bpb) => { const m = new Map(); gs.forEach((g, i) => { const b = Math.floor(g.pos / bpb + 1e-6); if (!m.has(b)) m.set(b, []); m.get(b).push(i); }); return [...m.entries()].sort((a, b) => a[0] - b[0]); };
const keyOf = (gs, idx, bpb, abs = true) => idx.map((i) => { const g = gs[i], p = g.pos - Math.floor(g.pos / bpb + 1e-6) * bpb; return Math.round(p * 12) + ':' + (abs ? g.ms.join('.') : '') + (g.mute ? 'm' : '') + ':' + Math.min(24, Math.round((g.db ?? 0) * 4)); }).join('|');

// Seyreltme: ölçü içinde ağırlığa göre açgözlü seçim; aynı ölçü içeriği hep aynı seçimi verir
function thin(gs, cfg, bpb, W) {
  const cache = new Map(), keep = []; let last = -9;
  for (const [b, idx] of bars(gs, bpb)) {
    const key = keyOf(gs, idx, bpb); let sel = cache.get(key);
    if (!sel) { const ord = idx.map((i, k) => k).sort((x, y) => W[idx[y]] - W[idx[x]] || x - y), took = [], span = Math.max(0.5, (gs[idx[0]].barLen || 2)), cap = Math.max(1, Math.round(cfg.nps * span)); for (const k of ord) { if (took.length >= cap) break; const t = gs[idx[k]].t; if (took.every((q) => Math.abs(gs[idx[q]].t - t) >= cfg.gap - 0.004)) took.push(k); } sel = took.sort((x, y) => x - y); cache.set(key, sel); }
    for (const k of sel) { const i = idx[k], g = gs[i]; if (g && g.t - last >= cfg.gap - 0.004) { keep.push(i); last = g.t; } else if (keep.length && g && W[i] > W[keep[keep.length - 1]] + 0.25 && (keep.length < 2 || g.t - gs[keep[keep.length - 2]].t >= cfg.gap)) { keep[keep.length - 1] = i; last = g.t; } }
  } return keep;
}
const SHAPES = (L, cfg) => { const s = []; for (let i = 0; i < L; i++) s.push({ l: [i], p: i, c: 0 }); if (cfg.chord) for (let i = 0; i < L; i++) for (let j = i + 1; j < L; j++) if (j - i <= cfg.maxPair && hand(i) !== hand(j)) s.push({ l: [i, j], p: (i + j) / 2, w: j - i, c: (j - i === 4 ? 1.2 : j - i === 3 ? 0.4 : 0) }); return s; };
function lanes(gs, L, cfg, bpb, prior) {
  const S = SHAPES(L, cfg), out = new Array(gs.length), cache = new Map(), bs = bars(gs, bpb);
  // yerel ses aralığı: 4 ölçülük pencere
  const want = gs.map(() => 0); let a = 0, z = 0; for (let i = 0; i < gs.length; i++) { while (gs[a].pos < gs[i].pos - bpb * 2.5) a++; while (z < gs.length && gs[z].pos <= gs[i].pos + bpb * 2.5) z++; const ps = []; for (let k = a; k < z; k++) ps.push(gs[k].top); const u = [...new Set(ps)].sort((x, y) => x - y); let lo = u[0], hi = u[u.length - 1]; if (hi - lo < 5) { const m = (lo + hi) / 2; lo = m - 2.5; hi = m + 2.5; } const lin = (gs[i].top - lo) / (hi - lo), rk = u.length > 1 ? u.indexOf(gs[i].top) / (u.length - 1) : 0.5; want[i] = (0.5 * lin + 0.5 * rk) * (L - 1); }
  const own = (g, s) => { let c = s.c; const ch = g.ch && cfg.chord; if (ch) { if (s.l.length === 1) c += cfg.chord === 1 ? 1.2 : 2.6; else { const sp = g.ms[g.ms.length - 1] - g.ms[0], iw = sp >= 11 && g.ms.length < 3 ? 3 : sp >= 6 ? 2 : 1; c += 0.35 * Math.abs(s.w - Math.min(iw, cfg.maxPair)); } } else if (s.l.length > 1) c += 99; if (g.ln !== undefined) { const f = split(g.ln.map((x) => (L === 4 ? Math.min(3, Math.round(x * 0.76)) : x))); c += L === 5 ? (f.join() === s.l.join() ? 0 : 60) : 0.9 * Math.abs(s.p - f.reduce((x, y) => x + y, 0) / f.length); } return c; };
  const tr = (g0, s0, g1, s1) => { const dt = g1.t - g0.t, d = s1.p - s0.p, iv = g1.top - g0.top, same = iv === 0 && g0.ms.length === g1.ms.length; let c = 0; if (same) c = 1.5 * Math.abs(d) + (dt < cfg.jack ? 2.4 : 0) * (d === 0 ? 1 : 0); else if (iv === 0) c = 0.5 * Math.abs(d); else { const w = d * Math.sign(iv), id = Math.abs(iv) <= 2 ? 1 : Math.abs(iv) <= 5 ? 1.3 : Math.abs(iv) <= 9 ? 2 : 2.7; c = w < 0 ? 2.6 - w * 1.1 : w === 0 ? 1.5 + 0.08 * Math.min(12, Math.abs(iv)) : 0.45 * Math.abs(w - Math.min(id, L - 2)); if (dt > 1.2) c *= 0.4; } if (dt < 0.34 && Math.abs(d) > 2) c += cfg.jump * (Math.abs(d) - 2) * 1.6; if (dt < 0.2 && s0.l.some((x) => s1.l.includes(x)) && !same) c += 0.5; return c; };
  // önbellekte olmayan ardışık ölçüleri birlikte çöz
  let b = 0, prev = null;
  while (b < bs.length) {
    const key = keyOf(gs, bs[b][1], bpb); if (cache.has(key)) { cache.get(key).forEach((s, k) => { out[bs[b][1][k]] = s; }); prev = bs[b][1][bs[b][1].length - 1]; b++; continue; }
    const run = [], seen = new Set(); let e = b; while (e < bs.length && e - b < 4) { const k = keyOf(gs, bs[e][1], bpb); if (cache.has(k) || seen.has(k)) break; seen.add(k); run.push(...bs[e][1]); e++; }
    let C = null; const bk = []; run.forEach((i, q) => { const g = gs[i], nC = [], bb = []; S.forEach((s, j) => { const pr = prior && prior[i] !== undefined ? 0.5 * Math.abs(s.p - prior[i]) : 0, o = own(g, s) + 0.55 * Math.abs(s.p - want[i]) + pr; let m = 1e9, mi = 0; if (q === 0) { m = prev !== null && out[prev] ? tr(gs[prev], out[prev], g, s) : 0; mi = 0; } else S.forEach((s0, k) => { const v = C[k] + tr(gs[run[q - 1]], s0, g, s); if (v < m) { m = v; mi = k; } }); nC.push(m + o); bb.push(mi); }); C = nC; bk.push(bb); });
    let j = C.indexOf(Math.min(...C)); for (let q = run.length - 1; q >= 0; q--) { out[run[q]] = S[j]; j = bk[q][j]; }
    for (let x = b; x < e; x++) cache.set(keyOf(gs, bs[x][1], bpb), bs[x][1].map((i) => out[i])); prev = run[run.length - 1]; b = e;
  } return out;
}
const DR = { expert: { k: 0, d: 0, s: 1, p: 1, T: 1, n: 1, a: 1, h: 2, z: 2, K: 2, t: 2, o: 3, m: 3, R: 3, c: 3, C: 4, f: 4, r: 4 }, hard: { k: 0, d: 0, s: 1, p: 1, T: 1, n: 1, a: 1, h: 2, z: 2, K: 2, t: 1, o: 3, m: 2, R: 3, c: 3, C: 3, f: 3, r: 3 } };
const DW = { k: 0.55, d: 0.55, s: 0.75, p: 0.65, T: 0.6, C: 0.9, c: 0.8, t: 0.5, m: 0.5, f: 0.55, o: 0.28, R: 0.3, h: 0.12, K: 0.3, z: 0, n: 0.5, a: 0.5, r: 0.4 };
function drumsChart(evs, diff, bpb) {
  const map = DR[diff === 'expert' ? 'expert' : 'hard'], cfg = CFG[diff], g = []; for (const e of evs) { if (e.v < 0.45 && diff !== 'expert') continue; if (e.k === 'z' && diff !== 'expert') continue; const l = g[g.length - 1], h = { l: map[e.k] ?? 2, k: e.k, v: e.v }; if (l && e.t - l.t < 0.025) { l.hs.push(h); continue; } g.push({ t: e.t, pos: e.pos, hs: [h], src: e.t0 }); }
  const hatGap = { easy: 9, medium: 0.44, hard: 0.23, expert: 0.1 }[diff], maxN = { easy: 1, medium: 2, hard: 2, expert: 2 }[diff], cache = new Map(), res = []; let lastT = -9;
  const lt = new Array(5).fill(-9); g.forEach((x) => { x.ms = x.hs.map((h) => h.k.charCodeAt(0)); x.db = 0; });
  const W = g.map((x) => { const p = ((x.pos % bpb) + bpb) % bpb, f = Math.abs(p - Math.round(p)) < 0.02 ? 0.5 : Math.abs(p * 2 - Math.round(p * 2)) < 0.03 ? 0.25 : 0; return Math.max(...x.hs.map((h) => DW[h.k] ?? 0.3)) + f + (p < 0.02 ? 0.25 : 0) + 0.2 * Math.max(...x.hs.map((h) => h.v)); });
  for (const [, idx] of bars(g, bpb)) {
    const key = keyOf(g, idx, bpb); let sel = cache.get(key);
    if (!sel) { const took = [], ord = idx.map((_, k) => k).sort((x, y) => W[idx[y]] - W[idx[x]] || x - y), heavy = (x) => x.hs.some((h) => !'hoRzK'.includes(h.k)); for (const k of ord) { const x = g[idx[k]], hv = heavy(x), mg = hv ? cfg.gap : Math.max(cfg.gap, diff === 'medium' ? 0.42 : diff === 'easy' ? 9 : cfg.gap); if (took.every((q) => Math.abs(g[idx[q]].t - x.t) >= mg - 0.004)) took.push(k); } took.sort((x, y) => x - y); let ht = -9; sel = took.map((k) => { const x = g[idx[k]]; let hs = x.hs.slice().sort((a, c) => (DW[c.k] ?? 0) - (DW[a.k] ?? 0)); if (diff === 'easy' || diff === 'medium') { const top = hs[0]; hs = hs.filter((h, i) => i === 0 || (diff === 'medium' && 'Cc'.includes(top.k) && 'kd'.includes(h.k))); } else if (diff === 'hard') hs = hs.filter((h, i) => i === 0 || !'hoRK'.includes(h.k) || Math.abs(x.pos - Math.round(x.pos)) < 0.02 && x.t - ht >= hatGap); if (hs.some((h) => 'hoRK'.includes(h.k))) ht = x.t; const seen = new Set(); return { k, ls: hs.filter((h) => !seen.has(h.l) && seen.add(h.l)).slice(0, maxN).map((h) => h.l) }; }); cache.set(key, sel); }
    for (const { k, ls } of sel) { const x = g[idx[k]]; if (!x || x.t - lastT < cfg.gap - 0.004) continue; let q = ls.filter((l) => x.t - lt[l] >= cfg.jack - 0.004); if (!q.length) { const o = [ls[0] + 1, ls[0] - 1].find((l) => l >= 0 && l < LANES[diff] && x.t - lt[l] >= cfg.jack - 0.004); if (o === undefined) continue; q = [o]; } /* hızlı dizi iki şeride bölünür */ q.forEach((l) => { lt[l] = x.t; }); lastT = x.t; res.push({ t: x.t, ls: q, d: 0, pos: x.pos, w: W[idx[k]], src: x.src }); }
  } return res;
}
// Bir parçanın dört zorluğu
export function buildPart(part, events, song) {
  const bpb = song.beatsPerBar || 4, st = song.steps ? song.steps / bpb : 0, { list, grids } = events.length && events[0].st !== undefined ? { list: events.map((e) => ({ ...e, pos: e.st / st, t0: e.t, dev: 0 })), grids: {} } : quantise(events, song); list.sort((a, b) => a.t - b.t);
  const res = {}, spb = (song.beats[song.beats.length - 1] - song.beats[0]) / (song.beats.length - 1);
  if (part === 'drums') for (const d of DIFFS) res[d] = finish(drumsChart(list, d, bpb), d, song, part, spb);
  else {
    const gs = groups(list); gs.forEach((g, i) => { g.top = g.ms.length > 1 ? g.ms[0] * 0.5 + g.ms[g.ms.length - 1] * 0.5 : g.ms[0]; g.ch = g.ms.length > 1 && !g.mute; g.db = g.d / spb; g.barLen = spb * bpb; const n = gs[i + 1]; g.free = n ? n.t - g.t : 9; });
    const W = gs.map((g, i) => weight(g, i, gs, bpb)); let cur = gs.map((_, i) => i), prior = null;
    for (const d of ['expert', 'hard', 'medium', 'easy']) {
      const cfg = CFG[d], sub = cur.map((i) => gs[i]), k = thin(sub, cfg, bpb, cur.map((i) => W[i])); cur = k.map((i) => cur[i]); const G = cur.map((i) => gs[i]), pr = prior ? cur.map((i) => prior.get(i)) : null, sh = lanes(G, LANES[d], cfg, bpb, pr);
      const map = new Map(); cur.forEach((i, q) => map.set(i, d === 'expert' ? sh[q].p * 0.75 : sh[q].p)); prior = map;
      res[d] = finish(G.map((g, q) => ({ t: g.t, ls: sh[q].l.slice(), d: g.d, pos: g.pos, w: W[cur[q]], top: g.top, free: g.free, src: g.src, mel: g.mel })), d, song, part, spb);
    }
  }
  // aşırı yük cümleleri uzmandan seçilir, her zorlukta aynı ölçüdür
  const od = overdrive(res, song, part, bpb); for (const d of DIFFS) { res[d].od = od.map(([a, b]) => [a, b]); for (const n of res[d].notes) { const i = od.findIndex(([a, b]) => n.t >= a - 0.01 && n.t < b - 0.01); if (i >= 0) n.od = i; } res[d].od.forEach((_, i) => { if (!res[d].notes.some((n) => n.od === i)) res[d].od[i] = null; }); res[d].solos = song.sections.map((s, i) => (s.solo === part ? [s.t, song.sections[i + 1] ? song.sections[i + 1].t : song.dur] : null)).filter(Boolean); }
  res.grids = grids; return res;
}
function finish(gs, diff, song, part, spb) {
  const cfg = CFG[diff], notes = [], minSus = Math.max(cfg.sus * spb * (60 / spb > 100 ? 1 : 0.75), 0.3), hold = (x) => x.d >= minSus;
  gs.forEach((g, i) => { const n = gs[i + 1]; let d = 0, lift = 0; if (part !== 'drums' && hold(g)) { d = Math.min(g.d, n ? n.t - g.t - Math.max(cfg.susGap * spb, 0.125) : g.d); if (d < Math.min(minSus * 0.8, 0.42)) d = 0; }
    const rest = n ? n.t - g.t - g.d : 9; if (d && (diff === 'hard' || diff === 'expert') && g.ls.length === 1 && g.d / spb >= 0.9 && g.d / spb <= 2.2 && rest > 0.9 * spb && Math.abs(d - g.d) < 0.02 && hash(part + Math.round((g.pos % 4) * 4) + ':' + g.top + ':' + Math.round(g.d / spb * 4)) % 5 < 2) lift = 1;
    if (g.ls.length > 1 && diff === 'medium' && n && n.t - g.t < 0.35) g.ls = [g.ls[0]];
    g.ls.forEach((l) => notes.push({ t: r4(g.t), l, d: r4(d), k: 0, od: -1, src: g.src })); if (lift) notes.push({ t: r4(g.t + d), l: g.ls[0], d: 0, k: 1, od: -1, src: g.src + d }); });
  notes.sort((a, b) => a.t - b.t || a.l - b.l);
  // aynı şeritte taşma olmasın
  const last = {}; for (const n of notes) { const p = last[n.l]; if (p && p.d && n.k !== 1 && p.t + p.d > n.t - 0.09) { p.d = r4(n.t - p.t - 0.11); if (p.d < 0.2) p.d = 0; } last[n.l] = n; } return twoHands({ lanes: LANES[diff], notes }, cfg.jack);
}
const r4 = (x) => Math.round(x * 1e4) / 1e4;
// Kabaca 40 vuruşta bir, tek ölçülük, eşit aralıklı; son 8 ölçüde yok. Vokalde cümle sayısına göre.
function overdrive(res, song, part, bpb) {
  const nb = Math.floor((song.beats.length - 1) / bpb), T = (b) => beatTime(song.beats, b * bpb), cnt = (d, b) => { const a = T(b), z = T(b + 1); let c = 0; for (const n of res[d].notes) if (n.t >= a - 0.01 && n.t < z - 0.01) c++; return c; }; const every = Math.max(5, Math.round(40 / bpb)), out = []; const off = { vocals: 2, lead: 0, bass: 5, drums: 7 }[part] || 0;
  for (let c = 6 + off; c < nb - 8; c += every) { let best = null; for (let b = c - 3; b <= c + 3; b++) { if (b < 2 || b >= nb - 8) continue; if (out.length && b - out[out.length - 1].b < 5) continue; const e = cnt('expert', b), z = cnt('easy', b); if (e < 3 || z < 1) continue; const s = Math.abs(b - c) * 0.35 + Math.abs(e - 7) * 0.12 + (z < 2 ? 0.6 : 0) + (b % 4 === 3 ? 0.3 : 0); if (!best || s < best.s) best = { b, s }; } if (best) out.push(best); } return out.map(({ b }) => [r4(T(b)), r4(T(b + 1))]);
}
// En iyi parça: her bölümde öne çıkan çalgı
export function bestPlan(song, charts) {
  const S = song.sections, plan = []; let prev = null, run = 0; S.forEach((s, i) => { const a = s.t, z = S[i + 1] ? S[i + 1].t : song.dur, len = Math.max(1, z - a), cnt = (p) => charts[p] ? charts[p].expert.notes.filter((n) => n.t >= a - 0.01 && n.t < z - 0.01).length / len : 0; const c = PARTS.map((p) => { const n = cnt(p); let v = n < 0.4 ? -9 : Math.min(3, n) * 0.25; if (s.solo === p) v += 6; if (p === 'vocals' && n > 0.6) v += { chorus: 2.4, verse: 1.3, bridge: 1.6, pre: 1.2 }[s.kind] || 0.6; if (p === 'lead') v += { intro: 1.6, riff: 2.2, outro: 1.4, drop: 1.8 }[s.kind] || 0.5; if (p === 'drums') v += { pre: 1.1, drop: 1.2, break: 1.4 }[s.kind] || 0.45; if (p === 'bass') v += { verse: 1.0, break: 1.0, riff: 0.6 }[s.kind] || 0.3; if (p === prev) v -= 0.55 * run; else if (n >= 0.8 && !plan.some((x) => x.p === p)) v += 0.22 * i; v += ((hash(p + s.kind + i) % 100) / 100) * 0.4; return [v, p]; }).sort((x, y) => y[0] - x[0])[0][1]; run = c === prev ? run + 1 : 1; prev = c; const l = plan[plan.length - 1]; if (l && l.p === c) l.b = z; else plan.push({ p: c, a, b: z }); }); return plan;
}
export function buildBest(song, charts) { const plan = bestPlan(song, charts), res = {}; for (const d of DIFFS) { const notes = [], od = [], solos = []; plan.forEach((q, qi) => { const src = charts[q.p][d], idx = new Map(); src.notes.forEach((n) => { if (n.t >= q.a - 0.01 && n.t < q.b - 0.01) { const m = { ...n, p: q.p }; const nx = plan[qi + 1]; if (m.d && nx && m.t + m.d > nx.a - 0.15) m.d = Math.max(0, r4(nx.a - 0.15 - m.t)); if (n.od >= 0) { const o = src.od[n.od]; if (o && o[0] >= q.a - 0.01 && o[1] <= q.b + 0.01) { if (!idx.has(n.od)) { idx.set(n.od, od.length); od.push(o.slice()); } m.od = idx.get(n.od); } else m.od = -1; } notes.push(m); } }); src.solos.forEach((s) => { if (s[0] >= q.a - 0.01 && s[1] <= q.b + 0.01) solos.push(s); }); }); // geçişte ele toparlanma payı: önceki parçanın son notaları yeni parçanın ilk notasına yapışmasın
    const gap = { easy: 0.8, medium: 0.55, hard: 0.36, expert: 0.24 }[d], first = plan.map((q) => { const n = notes.find((x) => x.t >= q.a - 0.01); return n ? n.t : 1e9; }); const out = notes.filter((n) => { const i = plan.findIndex((q) => n.t >= q.a - 0.01 && n.t < q.b - 0.01); return i < 0 || i + 1 >= plan.length || first[i + 1] - n.t >= gap; }); out.forEach((n) => { const i = plan.findIndex((q) => n.t >= q.a - 0.01 && n.t < q.b - 0.01), f = i + 1 < plan.length ? first[i + 1] : 1e9; if (n.d && n.t + n.d > f - 0.15) n.d = Math.max(0, r4(f - 0.15 - n.t)); });
    res[d] = twoHands({ lanes: LANES[d], notes: out, od, solos, plan }, CFG[d].jack); } return res; }
export function buildAll(song) { const c = {}; for (const p of PARTS) if (song.events[p] && song.events[p].length > 7) c[p] = buildPart(p, song.events[p], song); if (Object.keys(c).length > 1) { for (const p of PARTS) if (!c[p]) c[p] = Object.fromEntries(DIFFS.map((d) => [d, { lanes: LANES[d], notes: [], od: [], solos: [] }])); c.best = buildBest(song, c); for (const p of PARTS) if (!c[p].expert.notes.length) delete c[p]; } return c; }
// Dosya biçimi: kısa diziler [t, şerit, süre, tür, aşırı yük, parça]
export const pack = (c) => ({ lanes: c.lanes, od: c.od, solos: c.solos, ...(c.plan ? { plan: c.plan } : {}), notes: c.notes.map((n) => { const a = [n.t, n.l, n.d || 0, n.k || 0, n.od ?? -1]; if (n.p) a.push(n.p); return a; }) });
export const unpack = (c) => ({ lanes: c.lanes, od: c.od || [], solos: c.solos || [], plan: c.plan, notes: c.notes.map(([t, l, d = 0, k = 0, od = -1, p]) => ({ t, l, d, k, od, p })) });
// Elle çalınabilirlik ölçüleri (testler ve düzenleyici uyarıları)
export function stats(c) { const N = c.notes, by = new Map(); N.forEach((n) => { const k = n.t.toFixed(3); if (!by.has(k)) by.set(k, []); by.get(k).push(n); }); const g = [...by.values()].map((a) => ({ t: a[0].t, ls: a.map((n) => n.l) })); let minGap = 9, jack = 9, jump = 0, ch = 0; const last = {}; g.forEach((x, i) => { if (x.ls.length > 1) ch++; if (i) { const dt = x.t - g[i - 1].t; minGap = Math.min(minGap, dt); if (dt < 0.2) jump = Math.max(jump, Math.min(...x.ls.map((l) => Math.min(...g[i - 1].ls.map((m) => Math.abs(l - m)))))); } x.ls.forEach((l) => { if (last[l] !== undefined) jack = Math.min(jack, x.t - last[l]); last[l] = x.t; }); }); const dur = N.length ? N[N.length - 1].t - N[0].t : 1; let pk = 0, a = 0; for (let i = 0; i < N.length; i++) { while (N[i].t - N[a].t > 4) a++; pk = Math.max(pk, (i - a + 1) / 4); } return { notes: N.length, nps: N.length / Math.max(1, dur), peakNps: pk, minGap, jack, jump, chords: ch / Math.max(1, g.length), maxChord: Math.max(0, ...g.map((x) => x.ls.length)), sus: N.filter((n) => n.d > 0).length / Math.max(1, N.length), lifts: N.filter((n) => n.k === 1).length, od: (c.od || []).filter(Boolean).length }; }
