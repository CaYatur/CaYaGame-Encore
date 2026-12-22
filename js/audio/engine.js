// Ses motoru: bütün kanallar aynı örnekte başlar. Çalınan kanal kaçırınca gerçekten susar, vurunca hemen döner.
import { Clock } from '../core/clock.js';
export const FORWARD = 1.26; // çalınan kanal +2 dB önde
export class Engine {
  constructor() { this.ctx = null; this.gates = {}; this.src = []; this.vol = { master: 0.85, music: 1, crowd: 0.6, fx: 0.7 }; this.bufs = null; this.ended = null; }
  init() {
    if (this.ctx) return this.ctx; const AC = window.AudioContext || window.webkitAudioContext; const c = this.ctx = new AC({ latencyHint: 'interactive' }); this.clock = new Clock(c); this.wire(c); return c;
  }
  wire(c) {
    this.master = c.createGain(); this.master.gain.value = this.vol.master; const sh = c.createWaveShaper(), N = 4097, cv = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 1.5, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.86 ? a : 0.86 + 0.13 * Math.tanh((a - 0.86) / 0.13)); } sh.curve = cv; const pre = c.createGain(); pre.gain.value = 1 / 1.5; this.out = c.createGain(); this.out.connect(pre); pre.connect(sh); sh.connect(this.master); this.master.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = this.vol.music; this.music.connect(this.out); this.fx = c.createGain(); this.fx.gain.value = this.vol.fx; this.fx.connect(this.out); this.crowd = c.createGain(); this.crowd.gain.value = this.vol.crowd; this.crowd.connect(this.out);
    this.an = c.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = 0.6; this.music.connect(this.an);
  }
  async resume() { this.init(); if (this.ctx.state !== 'running') await this.ctx.resume(); }
  volume(k, v) { this.vol[k] = v; const g = { master: this.master, music: this.music, fx: this.fx, crowd: this.crowd }[k]; if (g) g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  load(bufs) { this.stop(); this.bufs = bufs; }
  // parts: oyuncuların çaldığı kanallar (öne alınır ve kapıya bağlanır)
  play(offset, { parts = [], delay = 0.12, rate = 1, bufs = null, base = 0, dur = 1e9, fade = 0 } = {}) {
    this.stop(); const c = this.ctx, when = c.currentTime + delay, B = bufs || this.bufs; this.gates = {}; this.src = []; this.parts = parts;
    for (const k in B) { if (!B[k]) continue; const s = c.createBufferSource(); s.buffer = B[k]; const g = c.createGain(), on = parts.includes(k); g.gain.value = on ? FORWARD : 1; if (fade) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(on ? FORWARD : 1, when + fade); } s.connect(g); g.connect(this.music); const at = (offset - base) / rate; if (at >= 0) s.start(when, at); else s.start(when - at); this.src.push(s); this.gates[k] = { g, on: true, want: on ? FORWARD : 1 }; if (k === 'vocals' && this.sing) g.connect(this.sing); }
    this.clock.start(when, offset, rate); return when;
  }
  stop() { this.src.forEach((s) => { try { s.stop(); } catch (e) { /* başlamamış */ } s.disconnect(); }); this.src = []; for (const k in this.gates) this.gates[k].g.disconnect(); this.gates = {}; if (this.clock) this.clock.stop(); }
  fadeOut(sec = 1) { const t = this.ctx.currentTime; for (const k in this.gates) this.gates[k].g.gain.setTargetAtTime(0, t, sec / 3); }
  // level: 0-1 (aynı kanalı çalan birden çok oyuncu varsa oran)
  gate(part, level) { const G = this.gates[part]; if (!G || G.lv === level) return; const up = level > (G.lv ?? 1); G.lv = level; const p = G.g.gain, t = this.ctx.currentTime, v = level * G.want; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else p.cancelScheduledValues(t); p.setTargetAtTime(v, t, up ? 0.0015 : 0.006); if (!v) p.setValueAtTime(0, t + 0.07); }
  // En iyi parça modunda öndeki kanal değişir
  forward(list) { for (const k in this.gates) { const G = this.gates[k], w = list.includes(k) ? FORWARD : 1; if (G.want === w) continue; G.want = w; G.lv = 1; const t = this.ctx.currentTime; if (G.g.gain.cancelAndHoldAtTime) G.g.gain.cancelAndHoldAtTime(t); G.g.gain.setTargetAtTime(w, t, 0.02); } }
  shot(buf, vol = 1, pan = 0, dest = this.fx, rate = 1) { if (!buf || !this.ctx) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dest); } else g.connect(dest); s.start(); return s; }
}
// Kanal dosyasını yükler, baştaki eşitleme darbesini bulup keser.
export async function loadStem(ctx, url, mark, onProg) {
  const r = await fetch(url); if (!r.ok) throw new Error('ses yüklenemedi ' + r.status); const total = +r.headers.get('content-length') || 0; let ab;
  if (r.body && onProg) { const rd = r.body.getReader(), ch = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; onProg(n, total); } const u = new Uint8Array(n); let p = 0; for (const c of ch) { u.set(c, p); p += c.length; } ab = u.buffer; } else ab = await r.arrayBuffer();
  const b = await ctx.decodeAudioData(ab); return mark ? trimMark(ctx, b, mark) : b;
}
export function trimMark(ctx, b, mark) { const x = b.getChannelData(0), n = Math.min(x.length, Math.round(mark * 1.9 * b.sampleRate)); let m = 0, at = 0; for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > m) { m = a; at = i; } } const st = at + Math.round(mark * b.sampleRate), len = b.length - st, o = ctx.createBuffer(b.numberOfChannels, len, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) o.copyToChannel(b.getChannelData(c).subarray(st), c); return o; }
