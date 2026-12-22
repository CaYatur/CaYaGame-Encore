import { NAME } from './config.js';
const G = () => window.CaYaGame;
export async function initLang() { await G().init({ languages: { default: 'tr', supported: ['tr', 'en'], files: 'locales/{lang}.json' } }); }
export const t = (k, v) => G().t(k, { name: NAME, ...v });
export const lang = () => (G().i18n.lang || 'tr').slice(0, 2);
export const L = (o) => (typeof o === 'string' ? o : o ? o[lang()] || o.tr || o.en || Object.values(o)[0] : ''); // {tr, en} metinleri
export const num = (n) => new Intl.NumberFormat(lang()).format(Math.round(n));
export const setLang = (l) => G().i18n.set(l);
export const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
export const pct = (v, d = 1) => { const n = (Math.floor(v * 10 ** d + 1e-6) / 10 ** d).toLocaleString(lang()); return lang() === 'tr' ? '%' + n : n + '%'; };
