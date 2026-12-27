/// <reference types="node" />
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { DRACO_PATH_PREFIX, workboxOptions } from '../../pwa.config';
import { DEFAULT_DRACO_PATH, parseManifest } from '../../src/scene/modelManifest';
import repoManifest from '../../public/assets/models/manifest.json';

const SRC = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('Draco 解碼器自託管（規格 v2.1.1 §3.6）', () => {
  it('public/draco/ 內有 glTF 解碼器三檔', () => {
    for (const f of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) expect(fs.existsSync(path.resolve('public/draco', f)), f).toBe(true);
  });
  it('manifest.json 設定 draco.decoderPath = /draco/，預設路徑亦為本機', () => {
    expect(parseManifest(repoManifest).dracoDecoderPath).toBe('/draco/');
    expect(DEFAULT_DRACO_PATH.endsWith('draco/')).toBe(true);
    expect(DEFAULT_DRACO_PATH).not.toMatch(/^https?:/);
  });
  it('SW 預快取清單不含 draco 檔：globIgnores 排除 /draco/；預快取 glob 不含 wasm', () => {
    expect(workboxOptions.globIgnores).toContain('**/draco/**');
    expect(workboxOptions.globPatterns.join(',')).not.toMatch(/wasm/);
    expect(workboxOptions.globPatterns.join(',')).toMatch(/webp/); // 插畫納入預快取
  });
  it('改以 runtime CacheFirst 快取 /draco/（第一次實際載入 .glb 時才快取）', () => {
    const rule = workboxOptions.runtimeCaching.find((r) => r.options.cacheName === 'draco-decoders')!;
    expect(rule.handler).toBe('CacheFirst');
    expect(rule.urlPattern({ url: new URL('http://localhost/draco/draco_wasm_wrapper.js') })).toBe(true);
    expect(rule.urlPattern({ url: new URL('http://localhost/assets/models/a.glb') })).toBe(false);
    expect(DRACO_PATH_PREFIX).toBe('/draco/');
  });
  it('程式不再引用外部 Draco CDN：沒有 gstatic／versioned 解碼器網址，useGLTF 一律傳入本機路徑字串', () => {
    for (const [f, src] of Object.entries(SRC)) {
      expect(src, f).not.toMatch(/gstatic\.com|draco\/versioned/);
      for (const m of src.matchAll(/useGLTF\(([^)]*)\)/g)) expect(m[1], `${f}: ${m[0]}`).not.toMatch(/,\s*true\s*$/);
    }
    const actor = SRC['/src/scene/PieceActor.tsx'];
    expect(actor).toContain('DEFAULT_DRACO_PATH');
  });
  it('原始專案可建置：dist（若已建置）的 sw.js 預快取清單不含 draco', () => {
    const sw = path.resolve('dist/sw.js');
    if (!fs.existsSync(sw)) return; // 未建置時略過（e2e 離線專案會檢查）
    const text = fs.readFileSync(sw, 'utf8');
    const precache = /precacheAndRoute\(\s*(\[[\s\S]*?\])\s*[,)]/.exec(text)?.[1] ?? '';
    expect(precache).not.toMatch(/draco/);
    expect(precache).toMatch(/assets\/ui\/tavern-bg\.webp/);
  });
});
