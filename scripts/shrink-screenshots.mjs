// 將 Playwright 擷取的 PNG 截圖轉為 JPEG（品質 82），iPad／iPhone 縮回 CSS 像素尺寸，避免 repo 內截圖過大。
// 用法：node scripts/shrink-screenshots.mjs doc/screenshots/v2
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2] ?? 'doc/screenshots/v2';
const WIDTH = { ipad: 1024, iphone: 390 };
const browser = await chromium.launch();
const page = await browser.newPage();
let before = 0, after = 0;
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.png')) continue;
  const p = path.join(dir, f);
  const buf = fs.readFileSync(p);
  before += buf.length;
  const dev = /-(ipad|iphone)\.png$/.exec(f)?.[1];
  const out = await page.evaluate(async ({ b64, w }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const width = w && img.naturalWidth > w ? w : img.naturalWidth;
    const c = document.createElement('canvas');
    c.width = width;
    c.height = Math.round((img.naturalHeight / img.naturalWidth) * width);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82).split(',')[1];
  }, { b64: buf.toString('base64'), w: dev ? WIDTH[dev] : 0 });
  const dst = p.replace(/\.png$/, '.jpg');
  fs.writeFileSync(dst, Buffer.from(out, 'base64'));
  fs.rmSync(p);
  after += fs.statSync(dst).size;
}
console.log(`screenshots: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
await browser.close();
