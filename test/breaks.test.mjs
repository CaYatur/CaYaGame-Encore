import test from 'node:test'; import assert from 'node:assert/strict';
import { Road, BREAK, IN } from '../js/core/breaks.js'; import { DANCES, POSES, TOY, turnOf, blendTurn } from '../js/gfx/dances.js';
const N = (...a) => a.map(([t, d = 0]) => ({ t, d }));
test('yol başta gelir, uzun boşlukta gider, notadan önce yerindedir, bitişte gider', () => {
  const r = new Road(N([2], [3, 1], [12], [13]), -1.6, 1.6); assert.equal(r.at(-1.6).k, 0); assert.equal(r.at(0).k, 1); assert.equal(r.at(0).on, false, 'kısa girişte dans yok');
  assert.equal(r.at(4.1).k, 1, 'uzun nota biterken yerinde'); assert.equal(r.at(6).k, 0); assert.equal(r.at(6).on, true); assert.equal(Math.ceil(r.at(6).left), 6); assert.equal(r.at(11).k, 1); assert.equal(r.at(11).on, false);
  assert.equal(r.at(13.5).k, 1); assert.equal(r.at(15).k, 0); assert.ok(r.at(15).end);
});
test('her uzunlukta boşlukta notalar gelmeden en az bir saniye önce yol tam yerindedir', () => {
  for (const vis of [0.6, 1.4, 2.1, 4]) for (let g = BREAK; g < 20; g += 0.37) { const r = new Road(N([5], [5 + g]), -1.6, vis); assert.equal(r.at(5 + g - 1).k, 1); assert.ok(r.gaps.some((x) => x.on && !x.end)); for (let t = 5; t < 5 + g; t += 0.05) { const q = r.at(t); assert.ok(q.k >= 0 && q.k <= 1); if (q.on) assert.ok(q.left > IN + 1, 'dans tuşu notaya karışmaz'); } let was = false; for (let t = 5; t < 5 + g; t += 0.02) was ||= r.at(t).on; assert.ok(was, vis + ' ' + g); }
  const s = new Road(N([1], [1 + BREAK - 0.1]), -1.6); for (let t = 1; t < 6.8; t += 0.1) assert.equal(s.at(t).k, 1); assert.equal(new Road([], -1.6).at(3).on, false);
});
test('her dansın iki tür karakterde de geçerli duruşu var', () => {
  for (const d of DANCES) for (let b = 0; b < 32; b += 0.21) { const p = POSES[d](b, b, 1), q = TOY[d](b); for (const k in p) if (Array.isArray(p[k])) assert.ok(p[k].every(Number.isFinite), d + k); assert.ok([...q.l, ...q.r, turnOf(d, b)].every(Number.isFinite)); }
  assert.equal(blendTurn(350, 0, 1), 360); for (const d of ['don', 'zeybek']) assert.equal(turnOf(d, 15.99) % 360, 0);
});
