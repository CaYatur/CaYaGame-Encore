// Giriş: klavye, oyun kolu, dokunma. Her olay kendi zaman damgasıyla iletilir; kare hızından bağımsızdır.
import { settings } from './store.js'; import { Haptics } from './haptics.js'; import { DualSenseHID } from './dualsense-hid.js'; import { normalize, padName, shortId, isSony, feel, stamp, CODES, LS } from './pads.js';
export { padName };
const sony = (g) => /054c/i.test(g.id) || isSony(g.id), pads = () => { try { return navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; } catch (e) { return []; } };
export class Input {
  constructor() {
    this.slots = []; this.on = null; this.ui = null; this.keys = new Map(); this.pads = {}; this.pollT = 0; this.touch = new Map(); this.onPads = null; this.onDev = null; this.modal = () => false; this.cap = null; this.last = { kind: 'kb', idx: -1 }; this.haps = new Map(); this.who = new Map();
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false)); addEventListener('blur', () => this.releaseAll());
    addEventListener('gamepadconnected', (e) => { this.poll(); if (this.onPads) this.onPads(true, e.gamepad); }); addEventListener('gamepaddisconnected', (e) => { const i = e.gamepad.index, s = this.slotOf(i); if (this.on && s >= 0) for (let l = 0; l < this.slots[s].lanes; l++) this.emit(s, l, false, performance.now(), 'pad' + i); delete this.pads[i]; if (this.onPads) this.onPads(false, e.gamepad); });
    this.hid = new DualSenseHID(); this.hid.onButtons = (b, t) => this.hidButtons(b, t); this.hid.onDisconnect = () => { if (this.onPads) this.onPads(false, { id: 'DualSense', index: -1 }); };
  }
  // slots: [{ dev: 'any'|'kb'|'kbL'|'kbR'|'pad0'..|'touch', lanes }]. 'any': tek oyuncu; klavye, bağlı her kol ve dokunma birlikte çalışır
  bind(slots) {
    this.releaseAll(); this.slots = slots; this.keys.clear(); const K = settings.keys; slots.forEach((s, i) => { const n = s.lanes === 5 ? 5 : 4, set = (a, od) => { a.forEach((c, l) => this.keys.set(c, { p: i, l })); od.forEach((c) => this.keys.set(c, { p: i, l: 'od' })); }; if (s.dev === 'kb' || s.dev === 'any') set(K['solo' + n], K.od); if (s.dev === 'kbL') set(K['left' + n], K.odL); if (s.dev === 'kbR') set(K['right' + n], K.odR); }); this.haps.forEach((h) => h.stop()); this.poll();
  }
  slotOf(idx) { const i = this.slots.findIndex((s) => s.dev === 'pad' + idx); return i >= 0 ? i : this.slots.findIndex((s) => s.dev === 'any'); }
  /* Aynı şeride birden çok yerden basılabilir (klavye ve kol; sürücünün iki kol gibi gösterdiği tek kol). Şerit ilk basışta
     basılır, son basan bırakınca bırakılır: tek dokunuş iki basış sayılmaz, tuş göstergesi titremez. */
  emit(p, l, down, t, src = '') { if (!this.on) return; if (l === 'pause') { this.on(p, l, down, t); return; } const k = p + '|' + l; let s = this.who.get(k); if (!s) this.who.set(k, s = new Set()); const n = down && s.has(src) ? 0 : s.size; if (down) s.add(src); else s.delete(src); if ((n > 0) !== (s.size > 0)) this.on(p, l, down, t); }
  used(kind, idx = -1) { const l = this.last; if (l.kind === kind && l.idx === idx) return; this.last = { kind, idx }; if (this.onDev) this.onDev(this.last); }
  // Tek oyuncuda ekranda gösterilecek tuş adları son kullanılan aygıta göre değişir
  devOf(dev) { if (dev !== 'any') return dev; const l = this.last; return l.kind === 'pad' ? 'pad' + l.idx : l.kind === 'touch' ? 'touch' : 'kb'; }
  key(e, down) {
    if (e.repeat) { if (this.on && this.keys.has(e.code)) e.preventDefault(); return; } const el = e.target; if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== 'range' && el.type !== 'checkbox') return; if (down) this.used('kb');
    const b = this.on && !this.modal() && this.keys.get(e.code); if (b) { e.preventDefault(); this.emit(b.p, b.l, down, e.timeStamp, e.code); return; } if (down && this.on && (e.code === 'Escape')) { e.preventDefault(); this.emit(0, 'pause', true, e.timeStamp); }
  }
  releaseAll() { if (!this.on) { this.who.clear(); return; } const t = performance.now(); this.slots.forEach((s, i) => { for (let l = 0; l < s.lanes; l++) this.on(i, l, false, t); this.on(i, 'od', false, t); }); this.who.clear(); }
  // Kol: 4 ms aralıkla okunur; değişim anı kolun kendi damgasından alınır
  poll() {
    clearTimeout(this.pollT); const G = pads(); if (!G.length && !this.hid.connected) return; const now = performance.now();
    for (const g of G) { if (this.hid.connected && sony(g)) continue; const P = this.pads[g.index]; this.read(g.index, normalize(g, P ? P.b : []), stamp(g.timestamp, P ? P.at : now, now)); if (this.pads[g.index]) this.pads[g.index].at = now; }
    this.repeat(now); this.pollT = setTimeout(() => this.poll(), this.on ? 4 : 24);
  }
  read(idx, now, t) {
    const P = this.pads[idx] || (this.pads[idx] = { b: [], n: idx, hold: {} }), C = settings.pad, slot = this.slotOf(idx), old = P.b; P.b = now; for (let i = 0; i < CODES; i++) {
      const a = !!old[i], b = !!now[i]; if (a === b) continue; if (b) this.used('pad', idx); if (b && this.cap) { const f = this.cap; this.cap = null; P.mute = i; f(i, idx); continue; } if (P.mute === i) { if (!b) P.mute = -1; continue; } // tuş atarken basılan tuş menüde de iş görmez
      if (this.on && !this.modal()) { if (slot >= 0) { const l = C['l' + (this.slots[slot].lanes === 5 ? 5 : 4)].indexOf(i); if (l >= 0) { this.emit(slot, l, b, t, 'pad' + idx); continue; } if (C.od.includes(i)) { this.emit(slot, 'od', b, t, 'pad' + idx); continue; } } if (b && C.pause.includes(i)) this.emit(Math.max(0, slot), 'pause', true, t); continue; }
      const k = i >= LS && i < LS + 4 ? [14, 15, 12, 13][i - LS] : i; if (k >= 12 && k <= 15) { if (b) P.hold = { k, at: performance.now() + 380 }; else if (P.hold.k === k) P.hold = {}; } if (b && this.ui) this.ui('pad', k, idx, t);
    }
  }
  // Menüde yön tuşu basılı tutulunca tekrarlar
  repeat(now) { if (this.on && !this.modal()) return; for (const i in this.pads) { const H = this.pads[i].hold; if (H.k !== undefined && now >= H.at) { H.at = now + 90; if (this.ui) this.ui('pad', H.k, +i, now, true); } } }
  hidButtons(b, t) { const m = []; m[0] = b.cross; m[1] = b.circle; m[2] = b.square; m[3] = b.triangle; m[4] = b.l1; m[5] = b.r1; m[6] = b.l2; m[7] = b.r2; m[8] = b.create; m[9] = b.options; m[10] = b.l3; m[11] = b.r3; m[12] = b.dpadUp; m[13] = b.dpadDown; m[14] = b.dpadLeft; m[15] = b.dpadRight; const i = this.hidIndex(), P = this.pads[i]; this.read(i, normalize({ mapping: 'standard', buttons: m.map((x) => ({ pressed: !!x, value: x ? 1 : 0 })), axes: b.axes || [] }, P ? P.b : []), t); }
  hidIndex() { const G = pads(), g = G.find(sony); if (g) return g.index; let i = 0; while (G.some((x) => x.index === i)) i++; return i; } // başka kolun yerini almaz
  list() { const L = pads().map((g) => ({ i: g.index, id: shortId(g.id), raw: g.id, rumble: this.canRumble(g) })); if (this.hid.connected && !L.some((p) => isSony(p.raw))) L.push({ i: this.hidIndex(), id: 'DualSense', raw: 'DualSense', rumble: true }); return L; }
  canRumble(g) { return !!(g && (g.vibrationActuator || (g.hapticActuators && g.hapticActuators.length))) || (this.hid.connected && sony(g)); }
  // Titreşim: her kolun kendi motoru ve kendi karıştırıcısı var; aynı ekranda bir oyuncunun vuruşu diğerinin kolunu titretmez
  hapOf(idx) { let h = this.haps.get(idx); if (!h) { h = new Haptics((s, w) => this.motor(idx, s, w)); this.haps.set(idx, h); } h.setStrength(settings.rumble / 100); h.minDur = this.hid.connected && pads().some((g) => g.index === idx && sony(g)) ? 0 : 64; return h; }
  // Oyuncunun kolu: atanmış kol, tek oyuncuda son kullanılan kol. Klavyeyle çalarken titreşmez
  hap(slot) { const s = this.slots[slot], d = s ? this.devOf(s.dev) : ''; return d.startsWith('pad') ? this.hapOf(+d.slice(3)) : null; }
  hapStop() { this.haps.forEach((h) => h.stop()); }
  motor(idx, s, w) {
    const G = pads(), g = G.find((x) => x.index === idx); if (this.hid.connected && (!g || sony(g))) { this.hid.setMotors(s * 255, w * 255); return; } if (!g) return; const [a, b] = feel(s, w), v = g.vibrationActuator;
    if (v && v.playEffect) { const dur = a || b ? 110 : 0; try { const p = a || b || !v.reset ? v.playEffect('dual-rumble', { startDelay: 0, duration: dur, strongMagnitude: a, weakMagnitude: b }) : v.reset(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* bu kol titreşmiyor */ } } else if (g.hapticActuators && g.hapticActuators[0] && g.hapticActuators[0].pulse) { try { const p = g.hapticActuators[0].pulse(Math.max(a, b), 110); if (p && p.catch) p.catch(() => {}); } catch (e) { /* bu kol titreşmiyor */ } }
  }
  // Dokunma: şerit bulma işini oyun sağlar (lane(x, y) -> şerit ya da null)
  touchOn(el, lane, slot) {
    this.touchOff(); const dn = (e) => { if (e.pointerType === 'mouse') return; this.used('touch'); const l = lane(e.clientX, e.clientY); if (l === null || l === undefined) return; e.preventDefault(); this.touch.set(e.pointerId, l); this.emit(slot, l, true, e.timeStamp, 'touch'); }, up = (e) => { const l = this.touch.get(e.pointerId); if (l === undefined) return; this.touch.delete(e.pointerId); if (![...this.touch.values()].includes(l)) this.emit(slot, l, false, e.timeStamp, 'touch'); };
    const nt = (e) => { if (!e.target.closest || !e.target.closest('button:not(.g-od)')) e.preventDefault(); }; el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('touchstart', nt, { passive: false }); this.toff = () => { el.removeEventListener('pointerdown', dn); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('touchstart', nt); this.touch.clear(); };
  }
  touchOff() { if (this.toff) { this.toff(); this.toff = null; } }
}
let map = null; try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { map = m; }).catch(() => {}); } catch (e) { /* site çerçevesinde kapalı olabilir */ }
const NM = { Space: { tr: 'Boşluk', en: 'Space' }, Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', Enter: 'Enter', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
export function keyName(c, lang = 'tr') { if (map && map.get(c)) return map.get(c).toLocaleUpperCase(lang); const n = NM[c]; if (n) return n[lang] || n.en || n; return c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '); }
