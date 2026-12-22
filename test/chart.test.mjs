import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { buildAll, quantise, findGrid, stats, pack, unpack, DIFFS, PARTS, SNAP_MAX, beatPos, beatTime } from '../js/core/chart.js';
const beats = (bpm, n) => Array.from({ length: n }, (_, i) => i * 60 / bpm), rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const song = (b) => ({ beats: b, beatsPerBar: 4, dur: b[b.length - 1], sections: [{ kind: 'part', t: 0 }] });
test('ızgara: düz 16’lık, üçleme ve salınım ayrılır', () => {
  const p = (f) => Array.from({ length: 64 }, (_, i) => f(i) + (rnd() - 0.5) * 0.02);
  assert.equal(findGrid(p((i) => i / 4)).div, 4); assert.equal(findGrid(p((i) => i / 4)).swing, 0); assert.equal(findGrid(p((i) => i / 3)).div, 3);
  const g = findGrid(p((i) => (i >> 1) / 2 + (i & 1) * (0.25 + 0.06))); assert.equal(g.div, 4); assert.ok(g.swing > 0.15 && g.swing < 0.35, 'salınım ' + g.swing);
});
test('nicemleme notayı sesten duyulur biçimde uzaklaştırmaz', () => { const b = beats(120, 70), ev = Array.from({ length: 200 }, () => ({ t: 1 + rnd() * 30, d: 0.1, m: 60 })).sort((a, c) => a.t - c.t), { list } = quantise(ev, song(b)); for (const n of list) assert.ok(Math.abs(n.t - n.t0) <= SNAP_MAX + 1e-9); });
test('küçük zaman titremesi ızgaraya oturur', () => { const b = beats(120, 70), ev = Array.from({ length: 100 }, (_, i) => ({ t: 1 + i * 0.25 + (rnd() - 0.5) * 0.02, d: 0.1, m: 60 + (i % 5) })), { list } = quantise(ev, song(b)); list.forEach((n, i) => assert.ok(Math.abs(n.t - (1 + i * 0.25)) < 1e-6)); });
test('vuruş dönüşümü geri alınabilir', () => { const b = [0, 0.5, 1.02, 1.5, 2.1, 2.6]; for (let p = 0; p < 5; p += 0.13) assert.ok(Math.abs(beatPos(b, beatTime(b, p)) - p) < 1e-9); });
const dir = new URL('../songs/', import.meta.url), ids = readdirSync(dir).filter((d) => existsSync(new URL(d + '/song.json', dir)));
const LIM = { easy: [2.2, 0.45], medium: [4.2, 0.24], hard: [8.5, 0.17], expert: [16, 0.055] };
for (const id of ids) test('harita: ' + id, () => {
  const s = JSON.parse(readFileSync(new URL(id + '/song.json', dir))), c = buildAll(s);
  for (const p of [...PARTS, 'best']) { let prev = 0; for (const d of DIFFS) { const q = stats(c[p][d]), L = LIM[d]; assert.ok(q.peakNps <= L[0], `${p} ${d} tepe ${q.peakNps}`); assert.ok(q.minGap >= L[1], `${p} ${d} aralık ${q.minGap}`); assert.ok(q.maxChord <= 2, `${p} ${d} akor ${q.maxChord}`); assert.ok(q.notes >= prev, `${p} ${d} sayı`); prev = q.notes; assert.ok(q.od >= 3, `${p} ${d} cümle ${q.od}`); assert.ok(c[p][d].notes.every((n) => n.l >= 0 && n.l < c[p][d].lanes)); }
    // kolay, uzmanın alt kümesidir
    if (p !== 'best') { const T = c[p].expert.notes.map((n) => n.t), near = (t) => T.some((x) => Math.abs(x - t) < 0.026); for (const d of ['easy', 'medium', 'hard']) { const N = c[p][d].notes.filter((n) => n.k !== 1); assert.ok(N.filter((n) => near(n.t)).length >= N.length * (p === 'drums' ? 0.98 : 1), `${p} ${d} alt küme`); } } }
  // aynı müzik aynı kalıp: tekrarlanan nakaratlar (ilk ve ikinci) lead'de aynı şeritleri kullanır
  const ch = s.sections.filter((x) => x.kind === 'chorus' && !x.final); if (ch.length > 1) { const seq = (x) => c.lead.expert.notes.filter((n) => n.t >= x.t - 0.01 && n.t < x.t + s.beats[s.beatsPerBar * 6] - s.beats[0] - 0.05).map((n) => n.l).join(''); assert.equal(seq(ch[0]), seq(ch[1])); }
  const u = unpack(JSON.parse(JSON.stringify(pack(c.vocals.expert)))); assert.equal(u.notes.length, c.vocals.expert.notes.length); assert.equal(u.notes[3].t, c.vocals.expert.notes[3].t);
});
