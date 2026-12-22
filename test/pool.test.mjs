// Çekirdeklere bölünen iş, tek çekirdekle yapılanla birebir aynı olmalı
import test from 'node:test'; import assert from 'node:assert/strict';
import { Pool, poolSize, inOrder } from '../js/own/pool.js'; import { quickSplit, lightSplit, htPre, htPost, htdemucs } from '../js/own/separate.js';
const noise = (n, s) => { let x = s; return Float32Array.from({ length: n }, (_, i) => { x = (x * 16807) % 2147483647; return 0.3 * Math.sin(i / (9 + s)) + (x / 2147483647 - 0.5) * 0.4 * (i % 22050 < 3000 ? 1 : 0.1); }); };
const DO = { quick: ({ ch, o }) => quickSplit(ch, () => {}, o), htPre, htPost }, fake = (hook = () => {}) => () => { const w = { terminate() { w.dead = true; }, postMessage(m) { if (!m.h) return; setTimeout(async () => { if (w.dead) return; if (hook(w, m)) return; w.onmessage({ data: { h: m.h, v: await DO[m.fn](structuredClone(m.args)) } }); }, Math.random() * 5); } }; return w; };
test('yardımcı sayısı: bir çekirdek arayüze, az bellekte az yardımcı', () => { assert.deepEqual([poolSize(1, 8), poolSize(2, 8), poolSize(4, 8), poolSize(16, 8), poolSize(8, 4), poolSize(8, 2)], [0, 0, 3, 4, 2, 0]); });
test('sonuçlar sırayla gelir, aynı anda en çok n iş sürer', async () => { let live = 0, top = 0; const got = []; await inOrder(9, 3, async (i) => { top = Math.max(top, ++live); await new Promise((r) => setTimeout(r, (9 - i) * 2)); live--; return i; }, (v) => { got.push(v); }); assert.deepEqual(got, [0, 1, 2, 3, 4, 5, 6, 7, 8]); assert.equal(top, 3); });
test('hafif ayırma parça parça da aynı sesi verir', async () => {
  const n = 44100 * 26 + 777, ch = [noise(n, 3), noise(n, 11)], run = async (X) => ({ voc: X.map((v, i) => v * (i % 7) / 9), acc: X.map((v, i) => v * (i % 5) / 6) });
  const a = await lightSplit(ch, run), P = new Pool(3, (f, x) => DO[f](x), fake()), b = await lightSplit(ch, run, () => {}, P); P.close(); for (const k of ['vocals', 'drums', 'bass', 'lead']) for (const h of [0, 1]) assert.ok(Buffer.from(a[k][h].buffer).equals(Buffer.from(b[k][h].buffer)), k + h);
});
test('ekran kartı döngüsü yardımcılarla aynı sesi verir, kart işleri üst üste binmez', async () => {
  const n = 44100 * 14, ch = [noise(n, 5), noise(n, 7)]; let on = 0; const run = async (wave, mag) => { assert.equal(on++, 0); await new Promise((r) => setTimeout(r, 3)); on--; const freq = new Float32Array(16 * 2048 * 336); for (let i = 0; i < freq.length; i++) freq[i] = mag[i % mag.length] * 0.2; const time = new Float32Array(8 * 343980); for (let i = 0; i < time.length; i++) time[i] = wave[i % wave.length] * 0.1; return { time, freq }; };
  const a = await htdemucs(ch, run), P = new Pool(2, (f, x) => DO[f](x), fake()), b = await htdemucs(ch, run, () => {}, P); P.close(); for (const k in a) assert.ok(Buffer.from(a[k][0].buffer).equals(Buffer.from(b[k][0].buffer)), k);
});
test('yardımcı düşerse iş yine biter', async () => {
  let k = 0; const P = new Pool(2, async (f, x) => x * 2, () => { const w = { terminate() {}, postMessage(m) { setTimeout(() => (++k === 2 ? w.onerror({}) : k === 3 ? w.onmessage({ data: { h: m.h, err: 'bellek' } }) : w.onmessage({ data: { h: m.h, v: m.args * 2 } })), 1); } }; return w; });
  assert.deepEqual(await Promise.all([1, 2, 3, 4, 5, 6].map((x) => P.run('x', x))), [2, 4, 6, 8, 10, 12]); assert.equal(P.W.length, 1);
});
test('vokal modelinin şeması ekran kartında karşılığı olmayan katman içermez', async () => { const { gunzipSync } = await import('node:zlib'), fs = await import('node:fs'); globalThis.self = globalThis; globalThis.location ??= { hostname: '' }; const { RO } = await import('../js/own/models.js'), g = gunzipSync(fs.readFileSync('models/vocal-graph.onnx.gz')); assert.ok(g.includes('SimplifiedLayerNormalization')); assert.ok(!g.includes('RMSNormalization')); assert.ok(g.includes(RO.files[0])); });
