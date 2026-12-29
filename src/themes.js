// 四种风格。小条的尺寸和文字位置在这里，颜色和字体在 base.css
// 每一对数字是 [收起时, 展开时]
const THEMES = {
  code: { name: '代码', en: 'Code', gap: 18, w: 376, pill: 36, head: 124, row: 36, idle: 36, tools: 82, pad: 14, fs: 14, cfs: 14, nx: [44, 18], ny: [8, 12], ns: [1, 1], cr: [14, 18], cy: [8, 12], cs: [1, 1], round: [0, 0], inset: 0, big: 'dots' },
  pixel: { name: '像素', en: 'Pixel', gap: 22, w: 420, pill: 56, head: 100, row: 56, idle: 84, tools: 74, pad: 0, fs: 24, cfs: 24, nx: [98, 20], ny: [14, 18], ns: [1, 1], cr: [16, 20], cy: [14, 20], cs: [1, 2.5], round: [0, 0], inset: 0 },
  apple: { name: 'Apple', en: 'Apple', gap: 14, w: 372, pill: 44, head: 142, row: 42, idle: 42, tools: 74, pad: 14, fs: 15, cfs: 15, nx: [36, 18], ny: [11, 14], ns: [1, 1.18], cr: [18, 18], cy: [11, 37], cs: [1, 3.200], round: [22, 30], inset: 14 },
  paper: { name: '稿纸', en: 'Paper', gap: 16, w: 388, pill: 46, head: 104, row: 44, idle: 44, tools: 82, pad: 6, fs: 18, cfs: 18, nx: [22, 24], ny: [12, 14], ns: [1, 1], cr: [22, 22], cy: [12, 34], cs: [1, 3], round: [0, 0], inset: 0 },
};
const THEME_IDS = Object.keys(THEMES);
const CIRCLE = '<svg viewBox="0 0 100 30" preserveAspectRatio="none"><path pathLength="1" d="M54 2.500C27 .5 4 6 3 15.500 2 25 27 28.500 53 27.500 80 26.500 98 22 97.500 14 97 5.500 69 1 40 3.500"/></svg>';
// 代码风格的大数字，用方格拼
const F5 = { 0: 31599, 1: 11415, 2: 29671, 3: 29647, 4: 23497, 5: 31183, 6: 31215, 7: 29257, 8: 31727, 9: 31695 };
function dots(big, t, W, max = 12, ink = '--ink') {
  const u = Math.min(max, Math.floor(W / ([...t].reduce((a, c) => a + (c === ':' ? 1 : 3), 0) + t.length - 1)) - 1.5), r = devicePixelRatio, s = u + 1.5, n = [...t].reduce((a, c) => a + (c === ':' ? 2 : 4), 0) - 1, H = 5 * s; W = n * s;
  if (big.width !== Math.round(W * r)) { big.width = Math.round(W * r); big.height = Math.round(H * r); big.style.width = W + 'px'; big.style.height = H + 'px'; }
  const x = big.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H); x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(ink);
  let X = 0;
  for (const c of t) {
    if (c === ':') { x.fillRect(X, s, u, u); x.fillRect(X, 3 * s, u, u); X += 2 * s; continue; }
    for (let i = 0; i < 15; i++) if ((F5[c] >> (14 - i)) & 1) x.fillRect(X + (i % 3) * s, Math.floor(i / 3) * s, u, u);
    X += 4 * s;
  }
}
if (typeof module === 'object' && module.exports) module.exports = { THEMES, THEME_IDS };
