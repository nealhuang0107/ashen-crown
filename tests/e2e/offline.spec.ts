import { test, expect } from '@playwright/test';
import { clickSquare, watchErrors } from './helpers';

test('PWA：manifest 與圖示可取得；service worker 安裝後離線重新載入仍可進行單人對局', async ({ page, context }, info) => {
  const errors = watchErrors(page);
  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(`${r.url()} ${r.failure()?.errorText}`));
  const touch = info.project.name === 'offline-ipad';
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  // manifest + 圖示
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.theme_color).toBe('#121318');
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const i of manifest.icons) expect((await page.request.get(i.src)).ok()).toBe(true);
  expect(await page.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute('content')).toBe('yes');
  expect(await page.locator('meta[name="viewport"]').getAttribute('content')).toContain('viewport-fit=cover');
  // 等待 service worker 啟用並完成預快取
  // SW 預快取：含 Stitch WebP 插畫，不含 Draco 解碼器（runtime 快取）
  const sw = await (await page.request.get('/sw.js')).text();
  const precache = /precacheAndRoute\(\s*(\[[\s\S]*?\])\s*[,)]/.exec(sw)?.[1] ?? '';
  expect(precache).toMatch(/assets\/ui\/tavern-bg\.webp/);
  expect(precache).toMatch(/assets\/ui\/card-s_scorch\.webp/);
  expect(precache).not.toMatch(/draco/);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(async () => {
    const keys = await caches.keys();
    for (const k of keys) if ((await (await caches.open(k)).keys()).length >= 15) return !!navigator.serviceWorker.controller || true;
    return false;
  }, null, { timeout: 30_000 });
  await page.reload(); // 讓頁面被 SW 控制
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  await context.setOffline(true);
  failed.length = 0;
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  // 離線時 WebP 插畫仍可載入（來自預快取）
  await expect.poll(() => page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
  expect(await page.evaluate(() => document.images.length)).toBeGreaterThan(0);
  await page.getByTestId('menu-campaign').click();
  await page.getByTestId('opp-baren').click();
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForFunction(() => !!(window as never as Record<string, unknown>).__ashenProject);
  await clickSquare(page, 'e2', touch);
  await clickSquare(page, 'e4', touch);
  await page.waitForFunction(() => {
    const s = (window as never as { __ashenStore: { getState: () => { game: { turn: string; fullmove: number } } } }).__ashenStore.getState();
    return s.game.turn === 'w' && s.game.fullmove === 2;
  }, null, { timeout: 30_000 });
  // 離線進入設定彈窗與圖鑑：圖鑑卡面插畫（預快取 WebP）可載入
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('settings-codex').click();
  await page.getByTestId('codex-tab-spells').click();
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-testid="codex"] img')].every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  expect(failed.filter((f) => f.startsWith('http://localhost'))).toEqual([]);
  await context.setOffline(false);
  expect(errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e))).toEqual([]);
});

test('[BUG-V2-01] SW runtime 快取：fetch /draco/draco_wasm_wrapper.js 後 draco-decoders 快取有該項', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const sw = await (await page.request.get('/sw.js')).text();
  expect(sw).not.toContain('DRACO_PATH_PREFIX');
  const status = await page.evaluate(async () => (await fetch('/draco/draco_wasm_wrapper.js')).status);
  expect(status).toBe(200);
  await expect.poll(() => page.evaluate(async () => {
    if (!(await caches.has('draco-decoders'))) return [];
    return (await (await caches.open('draco-decoders')).keys()).map((r) => new URL(r.url).pathname);
  }), { timeout: 10_000 }).toContain('/draco/draco_wasm_wrapper.js');
});
