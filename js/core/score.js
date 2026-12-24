// Puanlama ve değerlendirme. Yalnızca duyulan zamanla çalışır, ekrana ve sese bağlı değildir.
// Her şerit kendi başına değerlendirilir; akorun notaları ayrı ayrı vurulur. perfect ve good, notanın iki yanındaki paydır (sn).
// grace payı genişletmez: "kaçtı" kararını, gecikmiş bir basış kendi zamanıyla yetişebilsin diye bekletir.
export const RULES = { perfect: 0.055, good: 0.14, lift: 0.15, grace: 0.04, base: 30, perfectMul: 1.2, susBeat: 12, streakStep: 10, odBars: 4, odBeats: 8, release: 0.17, soloNote: 50, idle: 0.5 };
export const MAXMUL = { vocals: 6, bass: 6, lead: 4, drums: 4, best: 4 };
// Kusursuz çalınışın (Coşku'suz) puanına oranlar; sonuncusu altın yıldızlar
export const STARS = [0.055, 0.16, 0.3, 0.48, 0.66, 0.95];
/* Kendini ayarlayan pay: ekranın, kolun ve sesin ölçülemeyen gecikmesi her vuruşu aynı yöne kaydırır ve payın yarısını yer.
   Son vuruşların ortancası kadar (en çok 60 ms) kayma yavaşça geri alınır; dağınık çalmak ya da tek tük hata bunu oynatmaz. */
export class Lag {
  constructor(v = 0) { this.v = Math.max(-Lag.MAX, Math.min(Lag.MAX, +v || 0)); this.q = []; }
  static MAX = 0.06;
  // d: vuruşun düzeltilmemiş kayması (sn, + geç)
  add(d) { const q = this.q; q.push(d); if (q.length > 24) q.shift(); if (q.length < 8) return this.v; const m = q.slice().sort((a, b) => a - b), t = Math.max(-Lag.MAX, Math.min(Lag.MAX, (m[(m.length - 1) >> 1] + m[m.length >> 1]) / 2)); return (this.v += (t - this.v) * 0.12); }
}
export class Judge {
  // chart: {lanes, notes, od, solos}, o: {part, beats, window (çarpan), strict (boş basış seriyi bozar)}
  constructor(chart, o = {}) {
    this.o = o; this.on = o.on || (() => {}); this.k = o.window || 1; this.maxMul = MAXMUL[o.part] || 4; this.beats = o.beats || [0, 0.5];
    this.notes = chart.notes.filter((n) => n.t >= (o.from ?? -1) && n.t < (o.to ?? 1e9)).map((n, i) => ({ ...n, i, st: 0 })); // st: 0 bekliyor, 1 vuruldu, 2 kaçtı
    this.lanes = Array.from({ length: chart.lanes }, () => []); this.notes.forEach((n) => this.lanes[n.l].push(n)); this.ptr = this.lanes.map(() => 0); this.held = this.lanes.map(() => null); this.down = this.lanes.map(() => false); this.auto = this.lanes.map(() => null); // auto: şeritte Coşku tuşunun çaldığı son nota
    this.phr = (chart.od || []).map((p, i) => { const a = this.notes.filter((n) => n.od === i); return p && a.length ? { a: p[0], b: p[1], left: a.length, dead: 0 } : null; });
    this.solos = (chart.solos || []).map(([a, b]) => ({ a, b, n: this.notes.filter((n) => n.t >= a - 0.01 && n.t < b - 0.01).length, hit: 0, open: 0, done: 0 })).filter((s) => s.n);
    this.score = 0; this.streak = 0; this.best = 0; this.hits = 0; this.perf = 0; this.misses = 0; this.empty = 0; this.od = 0; this.odOn = 0; this.odGot = 0; this.t = -9; this.err = []; this.cut = -1; this.muted = false; this.noOd = 0; this.lag = 0; /* oturumun geri aldığı kayma; sonuçtaki ortalama gerçek kaymayı gösterir */ this.crown = this.notes.length > 0; // kral tacı: ilk hatada gider
    this.ideal = o.ideal ?? idealScore(this.notes, this);
  }
  get mul() { return Math.min(this.maxMul, 1 + Math.floor(this.streak / RULES.streakStep)); }
  get stars() { const f = this.score / Math.max(1, this.ideal); let i = 0; while (i < STARS.length && f >= STARS[i]) i++; return i; }
  get starPos() { const f = this.score / Math.max(1, this.ideal), i = this.stars; if (i >= 6) return 6; const a = i ? STARS[i - 1] : 0; return i + (f - a) / (STARS[i] - a); }
  get acc() { return this.notes.length ? this.hits / this.notes.length : 0; }
  spb(t) { const b = this.beats; let lo = 0, hi = b.length - 1; if (hi < 1) return 0.5; t = Math.max(b[0], Math.min(b[hi] - 0.001, t)); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m] <= t) lo = m; else hi = m; } return b[lo + 1] - b[lo]; }
  add(p) { this.score += p * this.mul * (this.odOn ? 2 : 1); }
  press(l, t) {
    this.down[l] = true; const L = this.lanes[l], g = RULES.good * this.k; if (!L) return null; const W = (x) => (x.k === 1 ? RULES.lift * this.k : g); let i = this.ptr[l], n = null;
    // Basış, zamanca ait olduğu notaya yazılır: payı geçmiş nota sıradakini tutmaz, sonraki nota belirgin daha yakınsa o vurulur
    for (; i < L.length; i++) { n = L[i]; if (n.st) continue; const x = L[i + 1], d = Math.abs(n.t - t); if (t - n.t > W(n) || (x && !x.st && x.t - t <= g && Math.abs(x.t - t) < d * 0.5)) { this.miss(n); continue; } break; } if (i >= L.length) n = null;
    // Önceki geç basış bu notayı erkenden aldıysa asıl basış sıradakini çalmaz ve boş sayılmaz: tek hata zincire dönmez
    const q = L[i - 1]; if (q && q.st === 1 && !q.own && !q.auto && Math.abs(q.dt) > 0.015) { const e = Math.abs(t - q.t); if (e < Math.abs(q.dt) && (!n || e < Math.abs(n.t - t))) { q.own = 1; return null; } } const w = n && W(n);
    // Coşku tuşu bu notayı zaten çaldıysa aynı anda şerit tuşuna da basmak ne boş basıştır ne de ikinci vuruş
    const a = this.auto[l]; if (a && Math.abs(t - a.t) <= g && !(n && Math.abs(n.t - t) < Math.abs(t - a.t))) { this.auto[l] = null; return null; }
    if (n && Math.abs(t - n.t) <= w) { this.hit(n, t); return n; } if (this.held[l] && this.held[l].auto) return null;
    this.empty++; if (this.near(t)) { this.uncrown(); if (this.o.strict) this.breakStreak(t); } this.on('empty', { l, t }); return null;
  }
  release(l, t) {
    this.down[l] = false; const h = this.held[l]; if (h && !h.auto) this.endHold(h, t); // Coşku tuşunun tuttuğu nota şerit tuşu bırakılınca kesilmez
    const L = this.lanes[l]; let i = this.ptr[l]; while (i < L.length && L[i].st) i++; const n = L[i]; if (n && n.k === 1 && Math.abs(t - n.t) <= RULES.lift * this.k) this.hit(n, t);
  }
  hit(n, t) {
    const o = this.held[n.l]; if (o && o.auto) this.endHold(o, Math.max(t, o.t + o.d - RULES.release));
    const d = t - n.t, p = Math.abs(d) <= RULES.perfect * this.k || n.k === 1; n.st = 1; n.q = p ? 2 : 1; n.dt = d; this.hits++; if (p) this.perf++; if (n.k !== 1) this.err.push(d + this.lag);
    this.add(RULES.base * (p ? RULES.perfectMul : 1)); this.streak++; this.best = Math.max(this.best, this.streak); /* onuncu nota eski çarpanla sayılır, yenisi on birinciden başlar */ this.muted = false; this.cut = -1;
    if (n.d > 0) { this.held[n.l] = n; n.from = Math.max(n.t, t); n.paid = n.t; n.hold = 1; }
    const s = this.solos.find((x) => n.t >= x.a - 0.01 && n.t < x.b - 0.01); if (s) s.hit++;
    if (n.od >= 0) { const q = this.phr[n.od]; if (q && !q.dead && --q.left === 0) { q.done = 1; this.od = Math.min(RULES.odBars, this.od + 1); this.odGot++; this.on('phrase', { i: n.od, ok: 1, n }); } }
    this.on('hit', { n, d, p, mul: this.mul });
    if (this.streak % RULES.streakStep === 0 && this.streak <= (this.maxMul - 1) * RULES.streakStep) this.on('mul', { m: this.mul }); if (this.streak === 50 || (this.streak && this.streak % 100 === 0)) this.on('streak', { s: this.streak });
  }
  // Boş basış yalnızca yakında nota varken hatadır; sıradaki notaya uzun süre varken basmak serbesttir
  near(t) { const g = RULES.good * this.k; return this.notes.some((n) => n.t > t - g && n.t < t + RULES.idle); }
  uncrown() { if (this.crown) { this.crown = false; this.on('crown', {}); } }
  breakStreak() { const s = this.streak; this.streak = 0; if (s >= 10) this.on('break', { s }); }
  miss(n) { n.st = 2; this.misses++; this.uncrown(); this.breakStreak(); this.muted = true; if (n.od >= 0) { const q = this.phr[n.od]; if (q && !q.dead && !q.done) { q.dead = 1; this.on('phrase', { i: n.od, ok: 0 }); } } this.on('miss', { n }); }
  endHold(n, t) { const l = n.l, end = n.t + n.d; this.pay(n, Math.min(t, end)); this.held[l] = null; n.hold = 0; if (t < end - RULES.release) { n.drop = t; this.cut = end; this.on('drop', { n, t }); } else { this.pay(n, end); n.full = 1; this.on('held', { n }); } }
  pay(n, t) { if (t <= n.paid) return; this.add(RULES.susBeat * (t - n.paid) / this.spb(n.paid)); n.paid = t; }
  /* Coşku'yu başlatır. Başlatan basış, o anda çizgide duran notayı (akorsa hepsini) da çalar; uzun nota Coşku tuşu basılı kaldıkça tutulur.
     Sonradan gelen notalar çalınmaz, onlar kendi tuşunu ister. Başlatamayan basış da nota çalmaz. En yakın nota zaten vurulduysa sıradaki çalınmaz. */
  overdrive(t, bare) { if (this.odOn || this.od < 1 || this.noOd) return false; this.odOn = 1; this.odT = t; this.on('od', { on: 1 }); if (!bare) this.sweep(t); return true; }
  // Coşku tuşu bırakıldı: uzun nota biter; o şeridin tuşu basılıysa tutmayı o devralır
  odUp(t) { this.held.forEach((h, l) => { if (!h || !h.auto) return; if (this.down[l]) h.auto = 0; else this.endHold(h, t); }); }
  sweep(t) {
    let b = null; const g = RULES.good * this.k; for (const n of this.notes) { if (n.t - t > g) break; const d = Math.abs(n.t - t); if (d <= g && n.st < 2 && (!b || d < Math.abs(b.t - t))) b = n; } if (!b) return;
    for (const n of this.notes) { if (n.t - b.t > 0.02) break; if (n.st || Math.abs(n.t - b.t) > 0.02) continue; n.auto = 1; this.auto[n.l] = n; this.hit(n, t); }
  }
  // t: duyulan zaman. Çizim karesinde çağrılır; girişler kendi zamanıyla önce işlenir.
  advance(t) {
    const dt = Math.max(0, t - this.t); this.t = t;
    for (let l = 0; l < this.lanes.length; l++) { const L = this.lanes[l]; let i = this.ptr[l]; while (i < L.length) { const n = L[i]; if (!n.st) { const w = (n.k === 1 ? RULES.lift : RULES.good) * this.k + RULES.grace; if (t - n.t > w) this.miss(n); else break; } i++; } this.ptr[l] = i; const h = this.held[l]; if (h) { if (t >= h.t + h.d) this.endHold(h, h.t + h.d); else this.pay(h, t); } }
    if (this.odOn) { this.od -= dt / (this.spb(t) * RULES.odBeats); if (this.od <= 0) { this.od = 0; this.odOn = 0; this.on('od', { on: 0 }); } }
    for (const s of this.solos) { if (!s.open && t >= s.a - 0.6) { s.open = 1; this.on('solo', { on: 1, s }); } if (!s.done && t >= s.b + 0.05) { s.done = 1; const f = s.hit / s.n, b = f >= 0.6 ? Math.round(s.hit * RULES.soloNote * (f >= 1 ? 2 : f)) : 0; this.score += b; s.bonus = b; this.on('solo', { on: 0, s, f, b }); } }
  }
  // çalınan kanal şu an duyulmalı mı
  get open() { return !(this.muted || (this.cut > 0 && this.t < this.cut)); }
  result() { const e = this.err, ideal = Math.round(this.ideal), m = e.length ? e.reduce((a, b) => a + b, 0) / e.length : 0; return { ideal, score: Math.round(this.score), stars: this.stars, acc: this.acc, hits: this.hits, total: this.notes.length, perfect: this.perf, misses: this.misses, empty: this.empty, best: this.best, crown: this.crown, od: this.odGot, mean: m, sd: e.length ? Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / e.length) : 0, fc: this.notes.length > 0 && this.hits === this.notes.length, solo: this.solos.filter((s) => s.done).map((s) => ({ f: s.hit / s.n, b: s.bonus })) }; }
}
// Aşırı yük kullanmadan kusursuz çalınışın puanı; yıldız eşikleri buna oranlanır
export function idealScore(notes, j) { let s = 0, st = 0; const mm = j.maxMul; for (const n of notes) { const m = Math.min(mm, 1 + Math.floor(st++ / RULES.streakStep)); s += (RULES.base * RULES.perfectMul + (n.d ? RULES.susBeat * n.d / j.spb(n.t) : 0)) * m; } return s; }
// Kusursuz çalıcı: testler, gösteri modu ve menü sahnesi için
export class Bot { constructor(j, o = {}) { this.j = j; this.skill = o.skill ?? 1; this.jit = o.jitter ?? 0; this.od = o.od ?? true; const r = o.rnd || Math.random; this.q = []; j.notes.forEach((n) => { if (this.skill < 1 && r() > this.skill) return; const t = n.t + (r() + r() - 1) * this.jit; if (n.k === 1) { this.q.push([t, 1, n.l, n]); return; } this.q.push([t, 0, n.l, n]); this.q.push([n.d ? n.t + n.d + 0.001 : t + 0.05, 1, n.l, n]); }); this.q.sort((a, b) => a[0] - b[0] || b[1] - a[1]); this.i = 0; }
  step(t, act) { while (this.i < this.q.length && this.q[this.i][0] <= t) { const [k, up, l] = this.q[this.i++]; if (act) act(up ? 'up' : 'down', l, k); else if (up) this.j.release(l, k); else this.j.press(l, k); } if (this.od && !this.j.odOn && this.j.od >= 2) this.j.overdrive(t, true); } }
