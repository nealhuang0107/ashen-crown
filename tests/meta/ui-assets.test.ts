/// <reference types="node" />
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const UI = path.resolve('public/assets/ui');
const EXPECTED = ['tavern-bg.webp', 'boss-veteran.webp', 'card-s_frost.webp', 'card-s_fog.webp', 'card-s_rain.webp', 'card-s_scorch.webp', 'card-s_aegis.webp'];
const size = (f: string) => fs.statSync(path.join(UI, f)).size;

describe('Stitch 插畫素材（public/assets/ui，規格 §4.2）', () => {
  it('7 個 .webp 檔案齊全，且為真正的 WebP（RIFF/WEBP 標頭）', () => {
    for (const f of EXPECTED) {
      const b = fs.readFileSync(path.join(UI, f));
      expect(b.subarray(0, 4).toString('ascii'), f).toBe('RIFF');
      expect(b.subarray(8, 12).toString('ascii'), f).toBe('WEBP');
    }
  });
  it('單張卡片插畫／頭目肖像 ≤ 45 KB、背景 ≤ 160 KB、總計 ≤ 450 KB', () => {
    for (const f of EXPECTED.filter((x) => x !== 'tavern-bg.webp')) expect(size(f), f).toBeLessThanOrEqual(45 * 1024);
    expect(size('tavern-bg.webp')).toBeLessThanOrEqual(160 * 1024);
    const total = EXPECTED.reduce((n, f) => n + size(f), 0);
    expect(total).toBeLessThanOrEqual(450 * 1024);
  });
  it('資料夾內只有預期的 webp（不夾帶原始 PNG）', () => {
    const files = fs.readdirSync(UI);
    expect(files.sort()).toEqual([...EXPECTED].sort());
  });
  it('repo 內沒有 Stitch 原始 zip／原始大圖，且 .gitignore 忽略 stitch_*.zip', () => {
    const bad: string[] = [];
    const walk = (dir: string) => {
      for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', '.git', 'dist', 'test-results', 'playwright-report'].includes(d.name)) continue;
        const p = path.join(dir, d.name);
        if (d.isDirectory()) walk(p);
        else if (/^stitch_.*\.zip$/i.test(d.name) || /^image_[1-7]\.png$/i.test(d.name) || /^code\.html$/i.test(d.name)) bad.push(p);
      }
    };
    walk(path.resolve('.'));
    expect(bad).toEqual([]);
    expect(fs.readFileSync('.gitignore', 'utf8')).toMatch(/stitch_\*\.zip/);
  });
});
