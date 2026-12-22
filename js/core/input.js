// Giriş: klavye, oyun kolu, dokunma. Her olay kendi zaman damgasıyla iletilir; kare hızından bağımsızdır.
import { settings } from './store.js'; import { Haptics } from './haptics.js'; import { DualSenseHID } from './dualsense-hid.js';
export class Input {
  constructor() {
    this.slots = []; this.on = null; this.ui = null; this.keys = new Map(); this.pads = {}; this.pollT = 0; this.touch = new Map();
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false)); addEventListener('blur', () => this.releaseAll()); addEventListener('gamepadconnected', () => this.poll()); addEventListener('gamepaddisconnected', (e) => { delete this.pads[e.gamepad.index]; if (this.ui) this.ui('pads'); });
    this.hid = new DualSenseHID(); this.hid.onButtons = (b, t) => this.hidButtons(b, t); this.hap = new Haptics((s, w) => this.motor(s, w)); this.hap.setStrength(settings.rumble / 100);
  }
  // slots: [{ dev: 'kb'|'kbL'|'kbR'|'pad0'..|'touch', lanes }]
  bind(slots) {
    this.releaseAll(); this.slots = slots; this.keys.clear(); const K = settings.keys; slots.forEach((s, i) => { const n = s.lanes === 5 ? 5 : 4, set = (a, od) => { a.forEach((c, l) => this.keys.set(c, { p: i, l })); od.forEach((c) => this.keys.set(c, { p: i, l: 'od' })); }; if (s.dev === 'kb') set(K['solo' + n], K.od); if (s.dev === 'kbL') set(K['left' + n], K.odL); if (s.dev === 'kbR') set(K['right' + n], K.odR); }); this.poll();
  }
  emit(p, l, down, t) { if (this.on) this.on(p, l, down, t); }
  key(e, down) {
    if (e.repeat) { if (this.on && this.keys.has(e.code)) e.preventDefault(); return; } const el = e.target; if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== 'range' && el.type !== 'checkbox') return;
    const b = this.on && this.keys.get(e.code); if (b) { e.preventDefault(); this.emit(b.p, b.l, down, e.timeStamp); return; } if (down && this.on && (e.code === 'Escape')) { e.preventDefault(); this.emit(0, 'pause', true, e.timeStamp); }
  }
  releaseAll() { if (!this.on) return; const t = performance.now(); this.slots.forEach((s, i) => { for (let l = 0; l < s.lanes; l++) this.emit(i, l, false, t); }); }
  // Kol: 4 ms aralıkla okunur; değişim anı kolun kendi damgasından alınır
  poll() { clearTimeout(this.pollT); const G = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; if (!G.length && !this.hid.connected) return; for (const g of G) { if (this.hid.connected && /054c/i.test(g.id)) continue; this.read(g.index, g.buttons.map((b) => b.pressed || b.value > 0.45), g.timestamp && performance.now() - g.timestamp < 30 ? g.timestamp : performance.now(), g.axes); } this.pollT = setTimeout(() => this.poll(), this.on ? 4 : 60); }
  read(idx, now, t, axes) {
    const P = this.pads[idx] || (this.pads[idx] = { b: [], n: idx }); if (axes && axes.length > 1 && !this.on) { now = now.slice(); if (axes[1] < -0.6) now[12] = true; if (axes[1] > 0.6) now[13] = true; if (axes[0] < -0.6) now[14] = true; if (axes[0] > 0.6) now[15] = true; } const slot = this.slots.findIndex((s) => s.dev === 'pad' + idx), C = settings.pad;
    for (let i = 0; i < Math.max(17, now.length); i++) { const a = !!P.b[i], b = !!now[i]; if (a === b) continue; if (this.on && slot >= 0) { const L = C['l' + (this.slots[slot].lanes === 5 ? 5 : 4)], l = L.indexOf(i); if (l >= 0) this.emit(slot, l, b, t); else if (C.od.includes(i)) this.emit(slot, 'od', b, t); else if (b && i === 9) this.emit(slot, 'pause', true, t); } else if (b && this.ui) this.ui('pad', i, idx); if (b && this.capPad) { const f = this.capPad; this.capPad = null; f(i); } } P.b = now.slice();
  }
  hidButtons(b, t) { const m = []; m[0] = b.cross; m[1] = b.circle; m[2] = b.square; m[3] = b.triangle; m[4] = b.l1; m[5] = b.r1; m[7] = b.r2; m[9] = b.options; m[12] = b.dpadUp; m[13] = b.dpadDown; m[14] = b.dpadLeft; m[15] = b.dpadRight; const g = navigator.getGamepads ? [...navigator.getGamepads()].find((x) => x && /054c/i.test(x.id)) : null; this.read(g ? g.index : 0, m, t); }
  list() { return navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean).map((g) => ({ i: g.index, id: g.id.replace(/\(.*\)/, '').trim() || 'Gamepad' })) : []; }
  motor(s, w) { if (this.hid.connected) { this.hid.setMotors(s * 255, w * 255); return; } const g = navigator.getGamepads && [...navigator.getGamepads()].find((x) => x && this.slots.some((q) => q.dev === 'pad' + x.index)); if (g && g.vibrationActuator && g.vibrationActuator.playEffect) g.vibrationActuator.playEffect('dual-rumble', { duration: 90, strongMagnitude: s, weakMagnitude: w }).catch(() => {}); }
  // Dokunma: şerit bulma işini oyun sağlar (lane(x, y) -> şerit ya da null)
  touchOn(el, lane, slot) {
    this.touchOff(); const dn = (e) => { if (e.pointerType === 'mouse') return; const l = lane(e.clientX, e.clientY); if (l === null || l === undefined) return; e.preventDefault(); this.touch.set(e.pointerId, l); this.emit(slot, l, true, e.timeStamp); }, up = (e) => { const l = this.touch.get(e.pointerId); if (l === undefined) return; this.touch.delete(e.pointerId); if (![...this.touch.values()].includes(l)) this.emit(slot, l, false, e.timeStamp); };
    const mv = (e) => { const l = this.touch.get(e.pointerId); if (l === undefined || l === 'od') return; const n = lane(e.clientX, e.clientY); if (typeof n === 'number' && n !== l) { this.touch.set(e.pointerId, n); if (![...this.touch.values()].includes(l)) this.emit(slot, l, false, e.timeStamp); this.emit(slot, n, true, e.timeStamp); } }; void mv;
    const nt = (e) => e.preventDefault(); el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('touchstart', nt, { passive: false }); this.toff = () => { el.removeEventListener('pointerdown', dn); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('touchstart', nt); this.touch.clear(); };
  }
  touchOff() { if (this.toff) { this.toff(); this.toff = null; } }
}
let map = null; if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { map = m; }).catch(() => {});
const NM = { Space: { tr: 'Boşluk', en: 'Space' }, Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', Enter: 'Enter', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
export function keyName(c, lang = 'tr') { if (map && map.get(c)) return map.get(c).toLocaleUpperCase(lang); const n = NM[c]; if (n) return n[lang] || n.en || n; return c.replace(/^Key|^Digit|^Numpad/, ''); }
export const PADNAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'], DSNAMES = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'];
export const padName = (i, id = '') => (/054c|dualsense|dualshock|wireless controller/i.test(id) ? DSNAMES : PADNAMES)[i] || String(i);
