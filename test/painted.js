// 看截图判断日历窗口是不是真的画好了：node test/painted.js 图.png
// 左边那一列画好后至少有七八行字；空白页只有“加一件事”一行，窗口没出来就更对不上
const fs = require('fs'), zlib = require('zlib');
function png(f) {
  const b = fs.readFileSync(f), idat = []; let w, h, ch, p = 8;
  while (p < b.length) {
    const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); p += 12 + n;
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = { 2: 3, 6: 4 }[d[9]]; if (d[8] !== 8 || !ch || d[12]) throw Error('不认识的图片格式'); }
    if (t === 'IDAT') idat.push(d);
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * ch, px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) for (let x = 0, k = raw[y * (row + 1)]; x < row; x++) {
    const v = raw[y * (row + 1) + 1 + x], a = x >= ch ? px[y * row + x - ch] : 0, u = y ? px[(y - 1) * row + x] : 0, c = x >= ch && y ? px[(y - 1) * row + x - ch] : 0;
    const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c);
    px[y * row + x] = v + (k === 1 ? a : k === 2 ? u : k === 3 ? (a + u) >> 1 : k === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? u : c) : 0);
  }
  return { w, h, at: (x, y) => { const i = y * row + x * ch; return px[i] + px[i + 1] + px[i + 2]; } };
}
const { w, h, at } = png(process.argv[2]), x0 = Math.round(w * 0.045), x1 = Math.round(w * 0.12), k = h / 768;
// 一行字：连着几排像素里都有明显的深浅变化
let lines = 0, run = 0;
for (let y = Math.round(h * 0.24); y < h * 0.8; y++) {
  let n = 0; for (let x = x0 + 1; x < x1; x++) if (Math.abs(at(x, y) - at(x - 1, y)) > 90) n++;
  if (n >= 3) run++; else { if (run >= 5 * k && run <= 30 * k) lines++; run = 0; }
}
const ok = lines >= 7; console.log(`${ok ? '日历画好了' : '不对：日历是空的或没出来'}（左边 ${lines} 行字）`); process.exitCode = ok ? 0 : 1;
