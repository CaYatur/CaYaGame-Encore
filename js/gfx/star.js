// Tizemi ya da Kovaru'yu sahnedeki solist yapar: modeli bir kez yükler, gruptaki diğerleriyle aynı arayüzü sunar.
// Aynı karakteri birkaç oyuncu seçebilir; her birine kendi örneği (slot) yüklenir.
import { load, vowelOf, MOVES } from './tizemi.js'; import { load as loadKovaru, MOVES as KMOVES } from './kovaru.js'; import { POSES, turnOf, blendTurn, ez } from './dances.js';
import { settings } from '../core/store.js'; import { ROOT } from '../config.js'; import { OUTFITS, myChar } from '../core/cast.js';
const T = window.THREE, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
export const STARS = { tizemi: { load, h: 0.97, up: 0 }, kovaru: { load: loadKovaru, h: 0.95, up: 0.17 } };
export const BY_LOOK = { arena: 'sahne', train: 'gece', dust: 'altin', kilim: 'sahne', zero: 'neon', shore: 'gunduz' };
export const mine = () => myChar(settings), outfit = (look, fit) => (OUTFITS.includes(fit) ? fit : BY_LOOK[look] || 'sahne');
Object.assign(MOVES, POSES); Object.assign(KMOVES, POSES); // danslar iki karakterin hareketlerine eklenir
const cache = {}, ready = {};
const key = (id, light, slot) => id + (light ? 1 : 0) + '#' + slot;
export const starNow = (id, light, slot = 0) => ready[key(id, light, slot)] || null;
export function starLoad(id, light, slot = 0) { const k = key(id, light, slot); return (cache[k] ||= STARS[id].load(T, ROOT + `assets/${id}/`, { light, linear: 1 }).then((e) => { e.id = id; return (ready[k] = e); }).catch((e) => { delete cache[k]; throw e; })); }
const _k = new T.Color(), _r = new T.Color(), _g = new T.Vector3();
export class Star {
  constructor(ez, look, shadow, fit) { this.ez = ez; this.fit = fit; this.up = STARS[ez.id].up; this.part = 'vocals'; this.look = look; this.g = new T.Group(); this.home = new T.Vector3(); this.yaw = 0; this.sad = 0; this.lt = null; ez.root.scale.setScalar(STARS[ez.id].h); ez.root.traverse((o) => { if (o.isMesh) o.castShadow = shadow && !ez.outs.includes(o) && o.material !== ez.m.goz && o.material !== ez.m.agiz && o.material !== ez.m.cam; }); this.g.add(ez.root); this.dress(); ez.reset(); ez.force = null; this.dn = null; this.tn = 0; this.t0 = 0; this.tk = 1; }
  dress() { this.ez.style(outfit(this.look, this.fit)); }
  place(x, y, z, yaw = 0) { this.home.set(x, y, z); this.g.position.copy(this.home); this.g.rotation.y = yaw; this.yaw = yaw; return this; }
  head(v) { return this.ez.bones.head.getWorldPosition(v); }
  update(dt, t, c, tr) {
    const i = tr.last(t + 0.02), e = tr.e[i], nx = tr.e[i + 1], s = e ? t - e.t : 9, on = !!e && t < e.t + e.d, gap = s > 1.2 && (!nx || nx.t - t > 0.6), jump = this.lt !== null && (t < this.lt - 0.05 || t - this.lt > 0.5); this.lt = t; this.sad = damp(this.sad, c.sad && c.sad.vocals ? 1 : 0, 9, dt); if (jump) this.ez.reset(); const dn = c.dance || null; if (dn !== this.dn) { this.t0 = this.tn; this.tk = 0; this.dn = dn; this.ez.force = dn; if (this.ez.sh) this.ez.sh.bar = -1; } this.tk = Math.min(1, this.tk + dt / 0.55); this.tn = blendTurn(this.t0, dn ? turnOf(dn, c.beat) : 0, ez(this.tk)); this.g.rotation.y = this.yaw + this.tn * Math.PI / 180;
    this.ez.perform(dt, { t, beat: c.beat, kind: c.kind, energy: c.energy, on: on && this.sad < 0.5, hi: e ? cl((e.m - 55) / 20) : 0.4, long: on && e.d > 0.55, since: s, vowel: e ? vowelOf(e.x, i) : 'a', cheer: dn ? !on && Math.floor(c.beat / 4) % 4 === 2 : gap && c.energy > 0.6, sad: dn ? 0 : this.sad, look: dn ? 0 : gap ? Math.sin(t * 0.9) * 14 : 0, still: c.calm && !on });
  }
  // Sahne ışığı: renk ve şiddet çizgi film gölgelendirmesine aktarılır
  light(K, o) { const u = this.ez.u; _k.set(o.key); const m = Math.max(_k.r, _k.g, _k.b) || 1, d = Math.sqrt(cl(0.10 + o.dim)), w = 0.56 + 0.18 * o.lv + 0.10 * o.boom; const mix = (x) => 0.72 + 0.28 * Math.pow(x / m, 0.45); u.uLC.value.setRGB(mix(_k.r) * w * d, mix(_k.g) * w * d, mix(_k.b) * w * d); _r.set(o.amb); const q = Math.max(_r.r, _r.g, _r.b) || 1, a = (0.36 + 0.08 * o.lv) * d; u.uAmb.value.setRGB(a * (0.7 + 0.3 * Math.sqrt(_r.r / q)), a * (0.7 + 0.3 * Math.sqrt(_r.g / q)), a * (0.75 + 0.3 * Math.sqrt(_r.b / q))); _r.set(o.rim); const rk = (0.55 + 0.75 * o.lv + 0.25 * o.ks * o.lv) * d; u.uRim.value.setRGB(Math.sqrt(_r.r) * rk, Math.sqrt(_r.g) * rk, Math.sqrt(_r.b) * rk); u.uL.value.copy(_g.set(-0.38, 0.55, 0.74)).normalize(); }
}
