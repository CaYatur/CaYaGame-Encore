// Tuş simgeleri: kolun gerçek düğme şekilleri. PlayStation'da şekiller, Xbox ve Nintendo'da harfler, yön tuşlarında kalın ok,
// omuz ve tetiklerde kendi biçimi. Hepsi tek çizgi kalınlığında SVG'dir; yazı tipi okları kullanılmaz.
import { isSony, isNintendo, padName, LS, RS, CODES } from '../core/pads.js';
const PS = { 0: ['#8fb6f2', '<path d="M7 7l10 10M17 7L7 17"/>'], 1: ['#f2727a', '<circle cx="12" cy="12" r="6.2"/>'], 2: ['#e79ad0', '<rect x="6.2" y="6.2" width="11.6" height="11.6" rx="1"/>'], 3: ['#5fd3a4', '<path d="M12 5.4 18.8 17.2H5.2z"/>'] };
const XB = { 0: '#6cc24a', 1: '#ef5350', 2: '#4b93ee', 3: '#f2c23e' };
const ARROW = { 12: 'M12 19.5V5M5.5 11.5 12 5l6.5 6.5', 13: 'M12 4.5V19M5.5 12.5 12 19l6.5-6.5', 14: 'M19.5 12H5M11.5 5.5 5 12l6.5 6.5', 15: 'M4.5 12H19M12.5 5.5 19 12l-6.5 6.5' };
const wrap = (s, w = 24) => `<svg viewBox="0 0 ${w} 24" width="${w}" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s}</svg>`;
const txt = (x, y, s, z = 11, c = 'currentColor') => `<text x="${x}" y="${y}" font-size="${z}" font-weight="700" text-anchor="middle" fill="${c}" stroke="none">${s}</text>`;
export function padGlyph(i, id = '') {
  const ps = isSony(id), nt = isNintendo(id); if (i <= 3) { if (ps) return `<span style="color:${PS[i][0]}">${wrap(PS[i][1])}</span>`; const n = padName(i, id); return wrap(`<circle cx="12" cy="12" r="9.2" stroke="${nt ? 'currentColor' : XB[i]}"/>` + txt(12, 16.1, n, 12, nt ? 'currentColor' : XB[i])); }
  if (ARROW[i]) return wrap(`<path d="${ARROW[i]}" stroke-width="3.2"/>`);
  const n = padName(i, id); if (i === 4 || i === 5) return wrap(`<path d="${i === 4 ? 'M3 18V12a6 6 0 0 1 6-6h18a2 2 0 0 1 2 2v10z' : 'M29 18V12a6 6 0 0 0-6-6H5a2 2 0 0 0-2 2v10z'}"/>` + txt(16, 16, n, 10), 32);
  if (i === 6 || i === 7) return wrap(`<path d="${i === 6 ? 'M5 20.500V11a8 8 0 0 1 8-8h12a2 2 0 0 1 2 2v15.500z' : 'M27 20.500V11a8 8 0 0 0-8-8H7a2 2 0 0 0-2 2v15.500z'}"/>` + txt(16, 16.5, n, 10), 32);
  if (i === 9) return ps ? wrap('<rect x="7.5" y="3" width="9" height="18" rx="4.5"/><path d="M10.5 9h3M10.5 12h3M10.5 15h3" stroke-width="1.5"/>') : nt ? wrap('<path d="M12 6v12M6 12h12"/>') : wrap('<circle cx="12" cy="12" r="9.2"/><path d="M8 9h8M8 12h8M8 15h8" stroke-width="1.7"/>');
  if (i === 8) return ps ? wrap('<rect x="7.5" y="6" width="9" height="15" rx="4.5"/><path d="M12 1.500v2M6.5 3l1 1.700M17.5 3l-1 1.7" stroke-width="1.5"/>') : nt ? wrap('<path d="M6 12h12"/>') : wrap('<circle cx="12" cy="12" r="9.2"/><path d="M7.5 8.500h6v5h-6zM10.5 13.500v2h6v-5h-3" stroke-width="1.5"/>');
  if (i === 10 || i === 11) return wrap('<circle cx="12" cy="12" r="9.2"/><circle cx="12" cy="12" r="5.5" stroke-width="1.5"/>' + txt(12, 14.7, i === 10 ? 'L' : 'R', 7.5));
  if (i >= LS && i < CODES) { const d = (i - LS) % 4, a = [[-1, 0], [1, 0], [0, -1], [0, 1]][d], x = 12 + a[0] * 8.3, y = 12 + a[1] * 8.3; return wrap(`<circle cx="${12 + a[0] * 1.5}" cy="${12 + a[1] * 1.5}" r="5.3"/>` + txt(12 + a[0] * 1.5, 14.7 + a[1] * 1.5, i < RS ? 'L' : 'R', 7.5) + `<path d="M${x + a[0] * 2.7} ${y + a[1] * 2.7}l${-a[0] * 2.7 + a[1] * 2.2} ${-a[1] * 2.7 + a[0] * 2.2}l${-a[1] * 4.4} ${-a[0] * 4.4}z" fill="currentColor" stroke="none"/>`); }
  return `<b>${n}</b>`;
}
