// Zaman zinciri: tek doğru saat ses aygıtının saatidir. perf (olay ve kare damgası) -> o an kulağa ulaşan şarkı zamanı.
export class Clock {
  constructor(ctx) { this.ctx = ctx; this.k = null; this.buf = []; this.audio = 0; this.video = 0; this.rate = 1; this.t0 = 0; this.off = 0; this.run = false; this.frozen = 0; }
  // perf - bağlam farkı: her karede ölçülür, orta değer alınır, yavaşça izlenir (titreme görüntüye geçmez)
  sample() {
    const c = this.ctx; let d; const now = performance.now() / 1000; let ok = false;
    if (c.getOutputTimestamp) { const s = c.getOutputTimestamp(); if (s && s.performanceTime > 0 && s.contextTime > 0) { d = s.contextTime - s.performanceTime / 1000; const cur = c.currentTime - now; ok = d <= cur + 0.02 && d > cur - 1.2; this.src = 'output'; } }
    if (!ok) { d = c.currentTime - (c.outputLatency || c.baseLatency || 0) - now; this.src = 'latency'; }
    const b = this.buf; b.push(d); if (b.length > 45) b.shift(); const s = b.slice().sort((x, y) => x - y), m = s[s.length >> 1];
    if (this.k === null || Math.abs(m - this.k) > 0.06) this.k = m; else { const e = m - this.k; this.k += Math.max(-0.0004, Math.min(0.0004, e * 0.08)); }
  }
  reset() { this.buf.length = 0; this.k = null; }
  start(when, offset, rate = 1) { this.t0 = when; this.off = offset; this.rate = rate; this.run = true; }
  stop() { this.frozen = this.heard(performance.now()); this.run = false; }
  heard(ms) { if (!this.run) return this.frozen; return (ms / 1000 + (this.k ?? 0) - this.t0) * this.rate + this.off; }
  judge(ms) { return this.heard(ms) - this.audio * this.rate; }     // audio: sesin bildirilenden ne kadar geç duyulduğu
  draw(ms) { return this.heard(ms) + (this.video - this.audio) * this.rate; } // video: ekranın gecikmesi kadar ileriyi çiz
  ctxAt(song) { return this.t0 + (song - this.off) / this.rate; }
}
// Kalibrasyon: vuruş farklarından dayanıklı ortalama
export function robustMean(a) { if (!a.length) return { m: 0, sd: 0, n: 0 }; const s = a.slice().sort((x, y) => x - y), med = s[s.length >> 1], mad = s.map((x) => Math.abs(x - med)).sort((x, y) => x - y)[s.length >> 1] || 0.004, k = a.filter((x) => Math.abs(x - med) <= 3.5 * mad + 0.004), m = k.reduce((x, y) => x + y, 0) / k.length; return { m, sd: Math.sqrt(k.reduce((x, y) => x + (y - m) ** 2, 0) / k.length), n: k.length }; }
