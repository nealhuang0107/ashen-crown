// 將 Stitch 設計稿插畫（PNG）壓縮為輕量 WebP，輸出至 public/assets/ui/
// 用法：node scripts/make-ui-assets.mjs <含 image_1.png～image_7.png 的資料夾>
// 使用 Playwright 內建 Chromium 的 canvas 編碼（無需額外相依套件）。原始 PNG／zip 絕不放進 Git（見 .gitignore）。
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
if (!src) {
  console.error('用法：node scripts/make-ui-assets.mjs <image_1.png 所在資料夾>');
  process.exit(1);
}
const out = path.resolve('public/assets/ui');
fs.mkdirSync(out, { recursive: true });

/** crop：來源圖上的比例區域 [x, y, w, h]；w/h：輸出像素；maxBytes：單檔上限 */
const JOBS = [
  { file: 'tavern-bg.webp', from: 'image_1.png', crop: [0, 0, 1, 1], w: 1100, h: 614, maxBytes: 160_000 },
  { file: 'boss-veteran.webp', from: 'image_2.png', crop: [0.14, 0.02, 0.62, 0.62], w: 256, h: 256, maxBytes: 45_000 },
  { file: 'card-s_frost.webp', from: 'image_3.png', crop: [0, 0, 1, 1], w: 300, h: 402, maxBytes: 45_000 },
  { file: 'card-s_fog.webp', from: 'image_4.png', crop: [0, 0, 1, 1], w: 300, h: 402, maxBytes: 45_000 },
  { file: 'card-s_rain.webp', from: 'image_5.png', crop: [0, 0, 1, 1], w: 300, h: 402, maxBytes: 45_000 },
  { file: 'card-s_scorch.webp', from: 'image_6.png', crop: [0, 0, 1, 1], w: 300, h: 402, maxBytes: 45_000 },
  { file: 'card-s_aegis.webp', from: 'image_7.png', crop: [0, 0, 1, 1], w: 300, h: 402, maxBytes: 45_000 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id="c"></canvas>');
let total = 0;
for (const j of JOBS) {
  const b64 = fs.readFileSync(path.join(src, j.from)).toString('base64');
  const res = await page.evaluate(async ({ b64, j }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.getElementById('c');
    c.width = j.w;
    c.height = j.h;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const [cx, cy, cw, ch] = j.crop;
    g.drawImage(img, cx * img.naturalWidth, cy * img.naturalHeight, cw * img.naturalWidth, ch * img.naturalHeight, 0, 0, j.w, j.h);
    for (let q = 0.85; q > 0.2; q -= 0.05) {
      const blob = await new Promise((r) => c.toBlob(r, 'image/webp', q));
      if (blob.size <= j.maxBytes || q < 0.25) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        let s = '';
        for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        return { q, size: blob.size, data: btoa(s) };
      }
    }
    throw new Error('encode failed');
  }, { b64, j });
  fs.writeFileSync(path.join(out, j.file), Buffer.from(res.data, 'base64'));
  total += res.size;
  console.log(`${j.file.padEnd(22)} ${String(res.size).padStart(7)} B  (q=${res.q.toFixed(2)})`);
}
console.log(`total ${total} B`);
await browser.close();
