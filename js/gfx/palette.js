// Şerit renkleri. "safe" renk körlüğünde de açıklık farkıyla ayrılır.
export const LANESETS = {
  encore: ['#E0383C', '#F2C23E', '#2FB88A', '#4B93EE', '#F08A3C'],
  safe: ['#D55E00', '#F0E442', '#009E73', '#56B4E9', '#CC79A7'],
  mono: ['#F4F4F2', '#C9C9CE', '#F4F4F2', '#C9C9CE', '#F4F4F2'],
};
export const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const lin = (h) => rgb(h).map((x) => Math.pow(x, 2.2));
