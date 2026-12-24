/* İki el kuralı (CaYaRhythmGame'deki bölge sistemi). Sol el 0 ve 1. şeride basar (kolda sol, sağ ok; klavyede D F), sağ el
   kalanlara (kolda kare, üçgen, yuvarlak; klavyede J K L). Kolda her tarafta tek başparmak olduğundan:
   - bir el aynı anda en çok bir nota çalar; akor en çok bir sol ve bir sağ notadır
   - uzun nota tutan el, bırakıp toparlanana kadar yeni nota almaz
   - çakışan nota öbür ele geçer; iki el de meşgulse düşer. Notanın zamanı hiç değişmez. */
export const TAP = 0.1, FREE = 0.12; // dokunuştan ve uzun notanın bırakılışından sonra elin meşgul sayıldığı süre (sn)
export const hand = (l) => (l < 2 ? 0 : 1);
const EPS = 0.0015;
const until = (n) => (n.d > 0 ? n.t + n.d + FREE : n.t + TAP);
// İki el arasında bölünmüş akor: soldaki nota solda, sağdaki sağda kalır
export function split(ls) { if (ls.length < 2) return ls.slice(); const a = Math.min(...ls), b = Math.max(...ls); return hand(a) !== hand(b) ? [a, b] : hand(a) ? [1, b] : [a, 2]; }
// Haritayı kurala uydurur; uyan haritaya dokunmaz. jack: aynı şeride en erken yeniden basış (sn)
export function twoHands(c, jack = 0.1) {
  if (!conflicts(c).length) return c; const L = c.lanes, busy = [-9, -9], last = new Array(L).fill(-9), out = [], lift = new Map(), N = c.notes, side = [[0, 1], Array.from({ length: L - 2 }, (_, i) => i + 2)];
  // Öbür elde en yakın şerit; az önce basılmışsa yanındaki
  const pick = (z, l, t) => { const S = side[z].slice().sort((a, b) => Math.abs(a - l) - Math.abs(b - l)); return S.find((x) => t - last[x] >= jack - 0.004) ?? S.sort((a, b) => last[a] - last[b])[0]; };
  const put = (n, l) => { const m = l === n.l ? n : { ...n, l }; out.push(m); last[l] = n.t; busy[hand(l)] = Math.max(busy[hand(l)], until(m)); return m; };
  for (let i = 0; i < N.length;) {
    const g = []; for (const t = N[i].t; i < N.length && N[i].t - t < 0.03; i++) g.push(N[i]);
    // Bırakma notası, tutulan notanın elinde kalır
    const taps = []; for (const n of g) { const k = n.k === 1 && lift.get(n.l); if (k && Math.abs(k.end - n.t) < 0.06) { lift.delete(n.l); if (k.to !== null) { out.push(k.to === n.l ? n : { ...n, l: k.to }); busy[hand(k.to)] = Math.max(busy[hand(k.to)], n.t + TAP); last[k.to] = n.t; } } else taps.push(n); }
    if (!taps.length) continue; const t = taps[0].t, ok = [0, 1].map((z) => t >= busy[z] - EPS), done = (n, l) => { const m = l === null ? null : put(n, l); if (n.d > 0) lift.set(n.l, { end: n.t + n.d, to: l }); return m; };
    const a = taps[0], b = taps.length > 1 ? taps[taps.length - 1] : null; if (!b) { const z = hand(a.l); done(a, ok[z] ? a.l : ok[1 - z] ? pick(1 - z, a.l, t) : null); continue; }
    const q = [a.l, b.l], s = split(q); taps.slice(1, -1).forEach((n) => done(n, null)); // iki elde ikiden çok nota çalınmaz
    [a, b].forEach((n, k) => { const z = k; done(n, !ok[z] ? null : s[k] === q[k] ? q[k] : pick(z, q[k], t)); });
  }
  out.sort((x, y) => x.t - y.t || x.l - y.l); const r = { ...c, notes: out }; if (c.od) { const use = new Set(out.map((n) => n.od)); r.od = c.od.map((o, i) => (o && use.has(i) ? o : null)); } return r;
}
// Kurala uymayan notalar (testler, düzenleyicinin uyarısı)
export function conflicts(c) { const busy = [-9, -9], hold = [null, null], bad = []; for (const n of c.notes) { const z = hand(n.l); if (n.k === 1 && hold[z] && hold[z].l === n.l && Math.abs(hold[z].t + hold[z].d - n.t) < 0.06) { busy[z] = Math.max(n.t + TAP, 0); hold[z] = null; continue; } if (n.t < busy[z] - EPS) bad.push(n); busy[z] = Math.max(busy[z], until(n)); if (n.d > 0) hold[z] = n; } return bad; }
export const playable = (charts) => Object.fromEntries(Object.entries(charts).map(([p, c]) => [p, Object.fromEntries(Object.entries(c).map(([d, x]) => [d, twoHands(x)]))]));
