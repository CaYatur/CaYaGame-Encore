// Nota yolunun ne zaman gelip gideceği. Yalnızca şarkı saatine bağlıdır: duraklatma ve geri sarma aynı anı aynı görüntüye götürür.
export const BREAK = 6, OUT = 0.9, IN = 1.2; // en kısa ara, yolun gidiş ve geliş süresi (sn)
const cl = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = cl(x); return x * x * x * (x * (6 * x - 15) + 10); };
export class Road {
  // notes: zamana göre sıralı { t, d }. start: şarkının başladığı an (eksi olabilir), vis: notanın yolda görünme süresi
  constructor(notes, start, vis = 1.6) {
    const need = Math.max(1.1, Math.min(1.6, vis)) + IN + 0.1, G = (this.gaps = []); let end = start;
    // Her aralık: a yol gitmeye başlar, r geri gelmeye başlar, n ilk nota
    notes.forEach((x, i) => { if (!i) { const long = x.t - start >= BREAK; G.push({ a: -1e9, r: long ? x.t - need : start + 0.05, n: x.t, on: long }); } else if (x.t - end >= BREAK) G.push({ a: end + 0.35, r: x.t - need, n: x.t, on: true }); end = Math.max(end, x.t + (x.d || 0)); });
    this.last = end; if (notes.length) G.push({ a: end + 0.7, r: 1e9, n: 1e9, on: true, end: true }); else G.push({ a: -1e9, r: 1e9, n: 1e9, on: false });
  }
  // k: yolun görünürlüğü (0 yok, 1 yerinde), on: dans arası, left: notalara kalan süre
  at(t) { for (const g of this.gaps) { if (t < g.a) break; if (t < g.r + IN) { const k = t < g.r ? 1 - ease((t - g.a) / OUT) : ease((t - g.r) / IN); return { k, on: g.on && t < g.r && t > g.a + OUT * 0.65, left: g.end ? Infinity : g.n - t, end: !!g.end }; } } return { k: 1, on: false, left: 0, end: false }; }
}
