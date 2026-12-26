// 自製 PWA 圖示（純 Node，無外部素材）：暗色底＋古銅暗金王冠與灰燼火焰
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, px) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = px(x / size, y / size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const inPoly = (x, y, p) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
// 王冠（五尖）
const crown = [[0.22, 0.68], [0.18, 0.36], [0.34, 0.5], [0.42, 0.28], [0.5, 0.5], [0.58, 0.28], [0.66, 0.5], [0.82, 0.36], [0.78, 0.68]];
const band = [[0.22, 0.7], [0.78, 0.7], [0.78, 0.78], [0.22, 0.78]];
function pixel(x, y, maskable) {
  const s = maskable ? 0.8 : 1; // maskable 留安全邊
  const u = (x - 0.5) / s + 0.5, v = (y - 0.5) / s + 0.5;
  const d = Math.hypot(x - 0.5, y - 0.5);
  let col = [18 + 30 * (1 - d), 19 + 20 * (1 - d), 24 + 10 * (1 - d), 255];
  if (!maskable && (x < 0.02 || y < 0.02 || x > 0.98 || y > 0.98)) col = [18, 19, 24, 255];
  const flame = Math.hypot(u - 0.5, v - 0.32) < 0.05 + 0.03 * Math.max(0, 1 - Math.abs(u - 0.5) * 8) && v < 0.36;
  if (inPoly(u, v, crown) || inPoly(u, v, band)) col = [200, 155, 60, 255];
  else if (flame) col = [140, 29, 24, 255];
  if (Math.hypot(u - 0.5, v - 0.74) < 0.035) col = [59, 130, 246, 255];
  return col;
}
for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true], ['apple-touch-icon.png', 180, true]]) {
  writeFileSync(new URL(`../public/icons/${name}`, import.meta.url), png(size, (x, y) => pixel(x, y, maskable)));
}
console.log('icons written');
