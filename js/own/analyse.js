// Kanallardan şarkı verisi: vuruş, ölçü, bölüm ve dört parçanın olayları. İşçide ve testte aynı kod çalışır.
import { resample, mono } from './dsp.js'; import { vocalNotes, polyNotes, withPitches, snapOnsets, drumHits } from './notes.js'; import { bassFromStem, instFromStem } from './stems.js'; import { beatTrack, downbeat, beatFeatures, sections } from './beats.js'; import { parse, attach } from './lyrics.js';
const f32 = (c) => { const m = c.length > 1, n = c[0].length, y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = (m ? (c[0][i] + c[1][i]) / 2 : c[0][i]) / 32767; return y; }, r4 = (x) => Math.round(x * 1e4) / 1e4;
const level = (x) => { let s = 0; for (let i = 0; i < x.length; i += 7) s += x[i] * x[i]; return Math.sqrt(s / (x.length / 7)); };
// mix: [L, R] Float32 44.1 kHz; stems: { vocals, lead, bass, drums } Int16 çiftleri; run: { f0, note, poly }
export async function analyse(mix, stems, run, o = {}) {
  const prog = o.prog || (() => {}), SR = 44100, m44 = mono(mix), dur = m44.length / SR, ml = level(m44), has = (k) => stems[k] && level(f32(stems[k])) > ml * 0.02; prog(0.02); const m22 = resample(m44, SR, 22050); prog(0.08);
  const bt = beatTrack(m22); prog(0.18); const bf = beatFeatures(m22, 22050, bt.beats); const ev = { vocals: [], lead: [], bass: [], drums: [] };
  if (has('drums')) { const h = drumHits(f32(stems.drums)); ev.drums = h.map((e) => ({ t: e.t, d: 0, k: e.k, v: e.v })); } prog(0.3);
  if (has('bass')) { const x = f32(stems.bass), y = resample(x, SR, 22050), P = run.poly ? await polyNotes(y, run.poly) : null, e = snapOnsets(bassFromStem(y), x); ev.bass = P ? withPitches(e, P, { mono: true, lo: 24, hi: 64 }) : e.map((q) => ({ t: q.t, d: q.dur || 0.12, m: Math.round(q.pitch), v: q.s })); } prog(0.42);
  if (has('lead')) { const x = f32(stems.lead), y = resample(x, SR, 22050), P = run.poly ? await polyNotes(y, run.poly) : null, e = snapOnsets(instFromStem(y), x); ev.lead = P ? withPitches(e, P) : e.map((q) => ({ t: q.t, d: q.dur || 0.12, m: Math.round(q.pitch), v: q.s })); } prog(0.6);
  if (has('vocals')) { const x = resample(f32(stems.vocals), SR, 16000); ev.vocals = (await vocalNotes(x, run, { prog: (f) => prog(0.6 + f * 0.3) })).map(({ t, d, m, v }) => ({ t, d, m, v })); } prog(0.92);
  // sızıntı: kanal gerçekte yoksa kalan kırıntılar parça sayılmaz
  for (const k of ['vocals', 'lead', 'bass']) if (ev[k].length < 12) ev[k] = [];
  // ölçü: 4'lü varsayılır, 3'lü yalnızca belirgin biçimde güçlüyse
  const str = (b) => { const s = new Float32Array(b), c = new Float32Array(b); bt.beats.forEach((t, k) => { s[k % b] += (bf.change[k] || 0) + 0.5 * (bt.low[Math.round(t / bt.dt)] || 0) / 10; c[k % b]++; }); for (let i = 0; i < b; i++) s[i] /= c[i] || 1; const m = s.reduce((a, x) => a + x, 0) / b; return (Math.max(...s) - m) / (m || 1); }, bpb = o.bpb || (str(3) > str(4) * 1.6 && str(3) > 0.25 ? 3 : 4), db = downbeat(bt, bf.change, bpb); const beats = bt.beats.slice(db); /* ilk ölçü başından öncesi: geriye doğru tam ölçü ekle */
  const per = beats[1] - beats[0]; while (beats[0] > per * 0.99) beats.unshift(beats[0] - per); while (beats.length && ((bt.beats.indexOf(beats[0]) - db) % bpb + bpb) % bpb !== 0 && beats.length % 1 === 0) { const i = beats.findIndex((t) => Math.abs(t - bt.beats[db]) < 1e-6); if (i % bpb === 0) break; beats.shift(); }
  const C = beats.map((t) => { const k = bt.beats.findIndex((x) => Math.abs(x - t) < 1e-6); return bf.C[k]; }), nb = Math.floor((beats.length - 1) / bpb), act = (L) => { const a = new Float32Array(nb); for (const e of L) { let i = Math.floor((e.t - beats[0]) / (per * bpb)); if (beats[i * bpb] > e.t) i--; if (i >= 0 && i < nb) a[i]++; } for (let i = 0; i < nb; i++) a[i] /= per * bpb; return a; }; const lv = (k) => { const y = f32(stems[k]), r = new Float32Array(nb); for (let i = 0; i < nb; i++) { const a = Math.floor(beats[i * bpb] * SR), z = Math.min(y.length, Math.floor(beats[(i + 1) * bpb] * SR)); let s = 0; for (let j = a; j < z; j += 5) s += y[j] * y[j]; r[i] = Math.sqrt(s / Math.max(1, (z - a) / 5)); } const p = Float32Array.from(r).sort()[Math.floor(nb * 0.85)] || 1; return r.map((v) => v / p); };
  // yalnızca kırıntı kalan ölçülerdeki sesler sayılmaz (sızıntı)
  for (const k of ['vocals', 'lead', 'bass']) if (ev[k].length) { const g = lv(k), th = k === 'vocals' ? 0.16 : 0.07; ev[k] = ev[k].filter((e) => { let i = 0; while (i + 1 < nb && beats[(i + 1) * bpb] <= e.t) i++; return g[i] > th; }); }
  const secs = sections(C, beats, bpb, { vocals: act(ev.vocals), lead: act(ev.lead) }, dur).map((s) => ({ ...s, t: r4(s.t) }));
  if (secs.length && secs[0].t > 0.5) secs[0].t = r4(Math.max(0, beats[0]));
  for (const k in ev) ev[k] = ev[k].filter((e) => e.t > 0.05 && e.t < dur - 0.15).map((e) => ({ ...e, t: r4(e.t), d: r4(e.d || 0), v: Math.round((e.v ?? 0.7) * 100) / 100 }));
  let fit = 0; if (o.lyrics && ev.vocals.length) fit = attach(ev.vocals, parse(o.lyrics)); prog(1);
  const rate = (k) => { const e = ev[k]; if (!e.length) return 0; const s = new Set(e.map((x) => x.t)).size / Math.max(30, dur) * (k === 'drums' ? 0.8 : 1); return s < 1 ? 1 : s < 1.8 ? 2 : s < 3 ? 3 : s < 4.6 ? 4 : 5; };
  return { v: 1, bpm: Math.round(bt.bpm * 10) / 10, beatsPerBar: bpb, dur: r4(dur), beats: beats.map(r4), sections: secs, events: ev, rate: Object.fromEntries(Object.keys(ev).map((k) => [k, rate(k)])), lyFit: fit };
}
