// Oyun kolu: tarayıcının verdiği ham durumu tek biçime çevirir. Ağ, DOM ya da ayar bilmez; testte de aynı kod çalışır.
// Tuş numaraları: 0-16 standart düzen, 20-23 sol çubuk (sol, sağ, yukarı, aşağı), 24-27 sağ çubuk.
export const LS = 20, RS = 24, CODES = 28;
export const isSony = (id = '') => /054c|dualsense|dualshock|playstation|^wireless controller/i.test(id) && !/045e|xbox/i.test(id);
export const isNintendo = (id = '') => /057e|nintendo|joy-con|pro controller/i.test(id);
const XB = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→', 'Xbox'];
const PS = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'];
const NT = ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'LS', 'RS', '↑', '↓', '←', '→', 'Home'];
const ST = ['←', '→', '↑', '↓'];
// DualSense ve DualSense Edge: doğrudan bağlantı yalnız bunların raporunu çözer, DualShock 4'ünki başkadır
export const isDS = (id = '') => /0ce6|0df2|dualsense/i.test(id);
export function padName(i, id = '') { if (i >= LS && i < CODES) return (i < RS ? 'LS ' : 'RS ') + ST[(i - LS) % 4]; return (isSony(id) ? PS : isNintendo(id) ? NT : XB)[i] || String(i); }
export const shortId = (id = '') => id.replace(/\(.*\)/, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Gamepad';
// Çubuk eşiği: basılıyken daha düşük, titreşen değer çift basış üretmesin
const stick = (v, was) => v > (was ? 0.42 : 0.58);
export function normalize(g, prev = []) {
  const b = g.buttons || [], a = g.axes || [], o = new Array(CODES).fill(false);
  for (let i = 0; i < Math.min(b.length, 20); i++) { const v = b[i]; o[i] = !!(v && (v.pressed || v.value > (prev[i] ? 0.25 : 0.4))); }
  // Standart olmayan düzen: yön tuşları çoğunlukla 9. eksende sekiz yönlü değer olarak gelir
  if (g.mapping !== 'standard' && a.length > 9 && a[9] >= -1.01 && a[9] <= 1.01) { const h = Math.round((a[9] + 1) * 3.5); o[12] ||= h === 7 || h === 0 || h === 1; o[15] ||= h >= 1 && h <= 3; o[13] ||= h >= 3 && h <= 5; o[14] ||= h >= 5 && h <= 7; }
  const axis = (at, x, y) => { o[at] = stick(-(x || 0), prev[at]); o[at + 1] = stick(x || 0, prev[at + 1]); o[at + 2] = stick(-(y || 0), prev[at + 2]); o[at + 3] = stick(y || 0, prev[at + 3]); };
  axis(LS, a[0], a[1]); axis(RS, a[2], a[3]); return o;
}
/* Basışın anı: tarayıcının damgası, son okumayla şimdi arasında olmak zorundadır. Kare takılıp okuma gecikse bile
   (düşük kare hızı) vuruş gerçek anıyla değerlendirilir; damga yoksa ya da saçmaysa okuma anı kullanılır. */
export const stamp = (ts, prev, now) => (ts > 0 && ts <= now + 1 ? Math.min(now, Math.max(ts, prev - 5)) : now);
// Hazır yerleşimler: l5 beş şerit, l4 dört şerit, od coşku
export const PRESETS = {
  mix: { l5: [14, 15, 2, 3, 1], l4: [14, 15, 2, 1], od: [7], pause: [9] },
  face: { l5: [14, 12, 15, 2, 1], l4: [13, 14, 0, 1], od: [7], pause: [9] },
  trig: { l5: [6, 4, 0, 5, 7], l4: [6, 4, 5, 7], od: [2], pause: [9] },
};
export const samePad = (a, b) => ['l5', 'l4', 'od', 'pause'].every((k) => String(a[k]) === String(b[k]));
/* Bir tuşu yeni yere atar. Aynı tuş başka bir şeritte, coşkuda ya da duraklatmada kullanılıyorsa ikisi yer değiştirir;
   böylece bir tuş iki işe birden bağlı kalmaz. maps: birlikte çalışan listeler (ör. [l4, od, pause]) */
export function assign(maps, list, i, code) { const old = list[i]; if (old === code) return; for (const m of maps) for (let k = 0; k < m.length; k++) if (m[k] === code && !(m === list && k === i)) m[k] = old; list[i] = code; }
/* Gamepad API titreşimi döner motordur: 20-30 ms'lik zayıf darbe elde hissedilmez. DualSense'in kendi motorları
   için yazılmış desenleri sıradan kolda duyulur güce ve süreye taşır. */
export const feel = (s, w) => [s > 0 ? Math.min(1, 0.16 + s * 0.95) : 0, w > 0 ? Math.min(1, 0.24 + w * 1.15) : 0];
