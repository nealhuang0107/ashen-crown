import { test, expect } from '@playwright/test';
import { clickSquare, watchErrors } from './helpers';

test('PWA：manifest 與圖示可取得；service worker 安裝後離線重新載入仍可進行單人對局', async ({ page, context }, info) => {
  const errors = watchErrors(page);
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
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(async () => {
    const keys = await caches.keys();
    for (const k of keys) if ((await (await caches.open(k)).keys()).length >= 15) return !!navigator.serviceWorker.controller || true;
    return false;
  }, null, { timeout: 30_000 });
  await page.reload(); // 讓頁面被 SW 控制
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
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
  await context.setOffline(false);
  expect(errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e))).toEqual([]);
});
