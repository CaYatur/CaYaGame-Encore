// Demo şarkıları üretir: node tools/build-songs.mjs [id...]  (ffmpeg gerekir)
import { mkdirSync, writeFileSync, readFileSync, unlinkSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { lufs, peak, filt, SR } from './synth/dsp.mjs';
import { master } from './synth/song.mjs';
import { writeWav } from './synth/wav.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..'), out = path.join(root, 'songs');
const args = process.argv.slice(2), dry = args.includes('--dry'), ids = args.filter((a) => !a.startsWith('-')), all = readdirSync(path.join(here, 'songs')).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));
// Bütün kanal dosyalarının başındaki tek darbe: çözücü gecikmesini oyunda sıfırlamak için.
export const MARK = 0.25;
const ORDER = ['isik', 'tren', 'toz', 'goc', 'sifir', 'kiyi'];
for (const id of ids.length ? ids : all) {
  const m = await import('./songs/' + id + '.mjs'), t0 = Date.now(), s = m.compose(); const raw = m.render(s), stems = {};
  for (const k in raw) { const [b, target] = raw[k]; b.gain(Math.pow(10, (target - lufs(b).i) / 20)); stems[k] = b; }
  // Bölüm dengesi: nakarat öne çıksın diye kıta ve köprüler birkaç dB geri (bütün kanallara aynı eğri)
  if (m.auto) { const n = stems.drums.n, g = new Float32Array(n).fill(1); s.secs.forEach((q) => { const a = Math.round(s.time(q.bar, 0) * SR), b = Math.min(n, Math.round(s.time(q.bar + q.bars, 0) * SR)); g.fill(Math.pow(10, (m.auto[q.kind] ?? 0) / 20), a, b); }); const k = Math.exp(-1 / (0.03 * SR)); let z = g[0]; for (let i = 0; i < n; i++) { z = k * z + (1 - k) * g[i]; g[i] = z; } for (const x in stems) for (let i = 0; i < n; i++) { stems[x].L[i] *= g[i]; stems[x].R[i] *= g[i]; } }
  const r = master(stems, m.target ?? -12.5); const R = (x) => Math.round(x * 10000) / 10000;
  console.log(`${id}: ${s.total.toFixed(1)} sn, ${((Date.now() - t0) / 1000).toFixed(0)} sn'de; LUFS ${r.lufs.toFixed(1)} tepe ${r.peak.toFixed(3)} en çok kısma ${(20 * Math.log10(1 - r.gr)).toFixed(1)} dB`);
  const band = (b, lo, hi) => { const x = new Float32Array(b.n); for (let i = 0; i < b.n; i++) x[i] = (b.L[i] + b.R[i]) / 2; filt(x, 'hp', lo, 0.7); filt(x, 'lp', hi, 0.7); let e = 0; for (const v of x) e += v * v; return 10 * Math.log10(e / x.length + 1e-12); }, B = [[30, 80], [80, 200], [200, 500], [500, 1500], [1500, 4000], [4000, 9000], [9000, 16000]];
  console.log('  bant'.padEnd(10), B.map((x) => String(x[0]).padStart(6)).join('')); for (const k of [...Object.keys(stems), 'mix']) console.log('  ' + k.padEnd(8), B.map(([a, c]) => band(k === 'mix' ? r.mix : stems[k], a, c).toFixed(0).padStart(6)).join(''), ' LUFS', lufs(k === 'mix' ? r.mix : stems[k]).i.toFixed(1));
  const L = lufs(r.mix); console.log('  bölüm yüksekliği:', s.secs.map((q) => { const a = s.time(q.bar, 0), b = s.time(q.bar + q.bars, 0), z = L.blocks.filter((_, i) => i * L.hop >= a && i * L.hop < b); return q.kind + ' ' + (z.reduce((x, y) => x + y, 0) / z.length).toFixed(1); }).join(' | '));
  const dir = path.join(out, id); mkdirSync(dir, { recursive: true });
  if (!dry) for (const k in stems) { const b = stems[k], P = Math.round(MARK * 2 * SR), X = new Float32Array(b.n + P), Y = new Float32Array(b.n + P); X.set(b.L, P); Y.set(b.R, P); const i0 = Math.round(MARK * SR); X[i0] = Y[i0] = 0.9; const w = path.join(dir, k + '.wav'); writeWav(w, X, Y); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-q:a', k === 'bass' ? '6' : k === 'back' ? '5' : '4', ...(k === 'bass' ? ['-ac', '1'] : []), '-map_metadata', '-1', path.join(dir, k + '.mp3')]); unlinkSync(w); }
  const beats = []; for (let i = 0; i <= s.bars * s.beats; i++) beats.push(R(s.time(0, i * s.steps / s.beats)));
  const E = (e) => { const o = { t: R(e.t), d: R(e.d), v: Math.round(e.v * 100) / 100, st: Math.round(e.st * 1000) / 1000 }; if (e.m !== undefined) o.m = e.m; if (e.ms && e.ms.length > 1) o.ms = e.ms; for (const k of ['k', 'x', 'nl', 'mute', 'sd']) if (e[k] !== undefined) o[k] = e[k]; if (e.s === '~') o.mel = 1; return o; };
  writeFileSync(path.join(dir, 'song.json'), JSON.stringify({ v: 1, ...m.meta, bpm: s.bpm, beatsPerBar: s.beats, steps: s.steps, dur: R(s.total), mark: MARK, beats, sections: s.secs.map((q) => ({ kind: q.kind, t: R(s.time(q.bar, 0)), bar: q.bar, bars: q.bars, ...(q.solo ? { solo: q.solo } : {}), ...(q.final ? { final: 1 } : {}) })), stems: Object.keys(stems), events: Object.fromEntries(['vocals', 'lead', 'bass', 'drums'].map((k) => [k, s.ev[k].map(E)])) }));
  // Seçim ekranı için kısa önizleme: ilk nakarattan 18 saniye
  if (!dry) { const q = s.secs.find((x) => ['chorus', 'drop'].includes(x.kind)) || s.secs[0], n8 = Math.max(4, Math.round(18 / (s.time(1, 0) - s.time(0, 0)))), a = s.time(q.bar, 0), n = Math.round((s.time(q.bar + Math.min(8, n8), 0) - a) * SR), i0 = Math.round(a * SR), w = path.join(dir, 'p.wav'); writeWav(w, r.mix.L.slice(i0, i0 + n), r.mix.R.slice(i0, i0 + n)); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', path.join(dir, 'preview.mp3')]); unlinkSync(w); }
  console.log('  olay:', Object.entries(s.ev).map(([k, v]) => k + ' ' + v.length).join(', '), '| boyut', readdirSync(dir).length);
}

// Kitaplık dizini
const index = ORDER.filter((id) => existsSync(path.join(out, id, 'song.json'))).map((id) => { const s = JSON.parse(readFileSync(path.join(out, id, 'song.json'), 'utf8')), q = s.sections.find((x) => ['chorus', 'drop'].includes(x.kind)) || s.sections[0]; return { id, title: s.title, artist: s.artist, genre: s.genre, look: s.look, bpm: s.bpm, dur: s.dur, preview: q.t }; });
writeFileSync(path.join(out, 'index.json'), JSON.stringify(index)); console.log('dizin:', index.map((x) => x.id).join(', '));
