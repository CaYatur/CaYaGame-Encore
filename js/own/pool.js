/* Yardımcı işçiler: ağır işleri işlemci çekirdeklerine böler. Her görev kendi başına hesaplanır ve sırası korunur;
   sonuç tek çekirdekle bulunanla birebir aynıdır. Yardımcı açılamazsa görev çağıran işçide yapılır. */
import { moduleWorker } from '../worker.js';
// Bir çekirdek arayüze kalır; en çok dört yardımcı, az bellekli makinede daha az
export function poolSize(cores = self.navigator && navigator.hardwareConcurrency, mem = self.navigator && navigator.deviceMemory) { const n = (cores || 2) - 1, m = mem && mem <= 2 ? 1 : mem && mem <= 4 ? 2 : 4; const k = Math.min(n, m); return k < 2 ? 0 : k; }
export class Pool {
  // local(fn, args): yardımcı yokken ya da bozulunca aynı işi burada yapar
  constructor(n, local, spawn = () => moduleWorker('./own/worker.js', 'own-h')) { this.local = local; this.q = []; this.seq = 0; this.W = []; for (let i = 0; i < n; i++) { try { const w = spawn(), o = { w, i, job: null }; w.onmessage = (e) => { const d = e.data || {}; if (d.h === undefined) { if (d.error) this.lost(o); return; } const j = o.job; if (!j || j.id !== d.h) return; o.job = null; if (d.err !== undefined) this.redo(j, d.err); else j.ok(d.v); this.next(); }; w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); this.lost(o); }; this.W.push(o); } catch (e) { break; } } this.n = this.W.length; }
  init(v) { for (const o of this.W) o.w.postMessage({ h: 0, fn: 'init', args: v }); }
  // Yardımcı düştü: elindeki iş burada yapılır, kalanlar öbürlerine gider
  lost(o) { this.W = this.W.filter((x) => x !== o); try { o.w.terminate(); } catch (e) { /* kapalı */ } const j = o.job; o.job = null; if (j) this.redo(j); this.next(); }
  async redo(j, why) { if (why) console.warn('yardımcı işçi:', why); try { j.ok(await this.local(j.fn, j.args)); } catch (e) { j.no(e); } }
  // side: aynı modeli kullanan işler aynı yardımcılara gider, böylece her yardımcı tek model tutar
  run(fn, args, side) { return new Promise((ok, no) => { const j = { id: ++this.seq, fn, args, side, ok, no }; if (!this.W.length) { this.redo(j); return; } this.q.push(j); this.next(); }); }
  next() { if (!this.W.length) { for (const j of this.q.splice(0)) this.redo(j); return; } for (const o of this.W) { if (o.job) continue; const two = this.W.some((x) => x.i % 2) && this.W.some((x) => !(x.i % 2)), k = this.q.findIndex((j) => j.side === undefined || !two || j.side === o.i % 2); if (k < 0) continue; const j = (o.job = this.q.splice(k, 1)[0]); o.w.postMessage({ h: j.id, fn: j.fn, args: j.args }); } }
  close() { for (const o of this.W) o.w.terminate(); this.W = []; for (const j of this.q.splice(0)) j.no(new Error('kapandı')); }
}
// İşleri sırayla başlatır, en çok n tanesi aynı anda sürer; sonuçlar sırasıyla döner
export async function inOrder(count, n, start, use) { const P = []; let i = 0; for (let k = 0; k < count; k++) { while (i < count && i < k + n) { const p = start(i); p.catch(() => {}); P[i++] = p; } const v = await P[k]; P[k] = null; await use(v, k); } }
