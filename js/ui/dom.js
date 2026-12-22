// Küçük DOM yardımcıları
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, a, ...kids) { const [n, ...cl] = tag.split('.'), e = document.createElement(n || 'div'); if (cl.length) e.className = cl.join(' '); for (const k in a || {}) { const v = a[k]; if (v === undefined || v === null || v === false) continue; if (k === 'on') for (const ev in v) e.addEventListener(ev, v[ev]); else if (k === 'click') e.addEventListener('click', v); else if (k === 'html') e.innerHTML = v; else if (k === 'style' && typeof v === 'object') for (const p in v) e.style.setProperty(p, v[p]); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } add(e, kids); return e; }
export function add(e, kids) { for (const k of kids.flat(9)) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k))); return e; }
export const set = (e, ...kids) => { e.replaceChildren(); return add(e, kids); };
export const STAR = 'M8 1.2l2.05 4.3 4.7.6-3.45 3.27.88 4.67L8 11.75l-4.18 2.29.88-4.67L1.25 6.1l4.7-.6z';
const CROWN = 'M2 5.200 7.400 9.200 12 1.500l4.600 7.700L22 5.200 20.200 14H3.800zM3.800 15.500h16.400V18H3.800z';
// Kral tacı iki yarımdan çizilir; hata olunca ortadan çatlayıp ayrılır
export const crown = (label) => h('span.crown', label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }, ['a', 'b'].map((k) => h('i.' + k, { html: `<svg viewBox="0 0 24 19"><path d="${CROWN}"/></svg>` })));
export const svg = (d, s = 16, vb = 16) => h('span.ic', { html: `<svg viewBox="0 0 ${vb} ${vb}" width="${s}" height="${s}" aria-hidden="true"><path d="${d}"/></svg>` });
export const BACK = () => h('span.ic', { html: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>' });
export function stars(n, max = 5) { const gold = n >= 6; const e = h('span.stars' + (gold ? '.gold' : ''), { role: 'img', 'aria-label': Math.min(n, 5) + '/5' }); for (let i = 0; i < max; i++) { const s = svg(STAR, 15); if (i < n) s.classList.add('on'); e.append(s); } return e; }
