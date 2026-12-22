// Birlikte çalma kuralları: grup, kapışma ve takım. Ekran ve ağ bilmez, yalnızca sayılarla çalışır.
export const MODES = ['band', 'versus', 'teams'];
// Kapışmada farklı parça ve zorluk çalanlar yarışabilsin diye puan, o parçanın kusursuz çalınışına oranlanır
export const WEIGHT = { easy: 0.55, medium: 0.7, hard: 0.85, expert: 1 };
export const points = (score, ideal, diff) => Math.round(100000 * Math.max(0, score) / Math.max(1, ideal) * (WEIGHT[diff] ?? 0.7));
export const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
// rows: [{ id, pts, ... }] -> sıralı ve yerleşimli; eşit puan aynı yeri alır
export function places(rows) { const s = rows.slice().sort((a, b) => b.pts - a.pts); let p = 0; return s.map((r, i) => { if (!i || r.pts !== s[i - 1].pts) p = i + 1; return { ...r, place: p }; }); }
// Takım puanı üyelerin ortalamasıdır; kişi sayısı eşit olmasa da adil kalır. win: 0, 1 ya da -1 (berabere)
export function teams(rows) { const s = [0, 1].map((t) => Math.round(avg(rows.filter((r) => r.team === t).map((r) => r.pts)))); return { s, win: s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1 }; }
// Birlikte coşku: aynı anda coşkuda olan her arkadaş, kazandığın puanın yarısı kadar grup bonusu getirir (en çok üç arkadaş)
export const together = (gain, mates) => gain * 0.5 * Math.min(3, Math.max(0, mates));
// Sisin hedefi: hemen önündeki rakip; öndeysen arkandaki. Takımda karşı takımın en iyisi.
export function target(rows, me, mode) { const s = places(rows), i = s.findIndex((r) => r.id === me); if (i < 0) return null; const foe = (r) => r.id !== me && (mode !== 'teams' || r.team !== s[i].team); if (mode === 'teams') return s.find(foe) || null; return s[i - 1] || s[i + 1] || null; }
// Gecenin sıralaması: şarkılar boyunca toplanan puan ve galibiyet. Mod değişince sıfırdan başlar.
export function addRound(tour, mode, rows) {
  const T = tour && tour.m === mode && tour.p ? { m: mode, n: tour.n + 1, p: { ...tour.p }, t: (tour.t || [0, 0]).slice(), s: tour.s || 0 } : { m: mode, n: 1, p: {}, t: [0, 0], s: 0 }; const R = places(rows), tw = mode === 'teams' ? teams(rows).win : -1; if (tw >= 0) T.t[tw]++;
  for (const r of R) { const o = T.p[r.id] || { n: r.name, s: 0, w: 0 }, won = mode === 'versus' ? r.place === 1 && r.pts > 0 && R.length > 1 : mode === 'teams' ? tw >= 0 && r.team === tw : false; T.p[r.id] = { n: String(r.name || '').slice(0, 40), s: o.s + (mode === 'band' ? Math.round((r.score || 0) + (r.bonus || 0)) : r.pts), w: o.w + (won ? 1 : 0) }; }
  if (mode === 'band') T.s += rows.reduce((a, r) => a + (r.score || 0) + (r.bonus || 0), 0); const ids = Object.keys(T.p); if (ids.length > 24) for (const id of ids.filter((i) => !rows.some((r) => r.id === i)).slice(0, ids.length - 24)) delete T.p[id]; return T;
}
export const standings = (tour) => (tour && tour.p ? Object.entries(tour.p).map(([id, o]) => ({ id, name: o.n, pts: o.s, w: o.w })).sort((a, b) => (tour.m === 'band' ? 0 : b.w - a.w) || b.pts - a.pts) : []);
