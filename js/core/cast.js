// Oyuncuların sahnedeki karakterleri: kim, hangi tarzda, nerede durur. Ekrana bağlı değildir; çevrimiçi odada "kim:tarz" diye taşınır.
export const WHO = ['tizemi', 'kovaru', 'toy'], OUTFITS = ['sahne', 'gece', 'gunduz', 'neon', 'altin'];
export const parseChar = (s) => { const [who, fit] = String(s || '').slice(0, 40).split(':'); return { who: WHO.includes(who) ? who : 'tizemi', fit: OUTFITS.includes(fit) ? fit : 'auto' }; };
export const charStr = (c) => c.who + ':' + c.fit;
// Menüdeki solist seçimi ile oyuncunun karakteri aynı şeydir
export const myChar = (s) => (s.singer === 'toy' ? { who: 'toy', fit: 'auto' } : parseChar(s.star + ':' + s.singer));
export const setMyChar = (s, c) => { if (c.who === 'toy') s.singer = 'toy'; else { s.star = c.who; s.singer = c.fit; } };
// Aynı ekranda karakterini henüz seçmemiş oyuncular birbirinden farklı görünsün
export const defChar = (i, mine) => (i === 0 ? charStr(mine) : [mine.who === 'kovaru' ? 'tizemi:auto' : 'kovaru:auto', 'tizemi:neon', 'kovaru:altin'][(i - 1) % 3]);
const ROWS = { 1: [[0], []], 2: [[-0.95, 0.95], []], 3: [[0, -1.75, 1.75], []], 4: [[-0.9, 0.9, -2.6, 2.6], []], 5: [[0, -1.75, 1.75], [-0.9, 0.9]], 6: [[-0.9, 0.9, -2.6, 2.6], [-1.75, 1.75]], 7: [[-0.9, 0.9, -2.6, 2.6], [0, -1.75, 1.75]], 8: [[-0.9, 0.9, -2.6, 2.6], [-1.75, 1.75, -3.4, 3.4]] };
// n oyuncunun yeri: önde bir sıra, kalabalıkta arkada aralara denk gelen ikinci sıra. İlk yer(ler) ortadadır.
export const spots = (n) => { const [a, b] = ROWS[Math.max(1, Math.min(8, n))]; return [...a.map((x) => [x, n > 4 ? 1.15 : 0.7 - Math.abs(x) * 0.06]), ...b.map((x) => [x, -0.3])]; };
// Şarkıyı vokal çalanlar söyler; vokal çalan yoksa hepsi birlikte söyler
export const singers = (parts) => { const v = parts.map((p) => p === 'vocals' || p === 'best'); return v.some(Boolean) ? v : v.map(() => true); };
