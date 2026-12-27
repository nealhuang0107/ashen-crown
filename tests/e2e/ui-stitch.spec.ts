// Phase 2B（M6）Stitch UI：HUD 結構、塔羅手牌互動、WebP 插畫載入、零外部請求、iPhone 手牌橫滑
import { test, expect } from '@playwright/test';
import { auditLayout, overlap, seedLocale, setHand, setWeather, startGame, watchErrors, type Rect } from './helpers';

const allImagesLoaded = (page: import('@playwright/test').Page, scope = 'body') =>
  page.evaluate((sel) => {
    const imgs = [...document.querySelectorAll<HTMLImageElement>(`${sel} img`)];
    return { n: imgs.length, ok: imgs.every((i) => i.complete && i.naturalWidth > 0) };
  }, scope);

test('主選單：tavern-bg.webp 背景載入、金幣袋與語系鈕在頂部、4 個鍛鐵主按鈕 ≥ 48px、零外部請求', async ({ page }) => {
  const errors = watchErrors(page);
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await seedLocale(page, 'en');
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await expect.poll(async () => (await allImagesLoaded(page)).ok).toBe(true);
  expect(await page.locator('img[src*="tavern-bg.webp"]').count()).toBe(1);
  const toolbar = (await page.getByTestId('menu-toolbar').boundingBox())!;
  expect(toolbar.y).toBeLessThan(60);
  for (const id of ['menu-campaign', 'menu-deck', 'menu-tavern', 'menu-codex']) expect((await page.getByTestId(id).boundingBox())!.height, id).toBeGreaterThanOrEqual(48);
  expect(await auditLayout(page)).toEqual([]);
  expect(requests.filter((u) => !u.startsWith('http://localhost') && !u.startsWith('data:'))).toEqual([]);
  expect(errors).toEqual([]);
});

test('戰役契約板：頭目肖像（boss-veteran.webp）載入；已擊敗者顯示血紅火漆「已領取」印章', async ({ page }) => {
  await seedLocale(page, 'en', { defeatedOpponents: ['baren'] });
  await page.goto('/');
  await page.getByTestId('menu-campaign').click();
  await expect(page.getByTestId('campaign-screen')).toBeVisible();
  await expect.poll(async () => (await allImagesLoaded(page)).ok).toBe(true);
  expect(await page.locator('[data-testid^="opp-"] img').count()).toBe(5);
  await expect(page.getByTestId('opp-baren').getByTestId('wax-seal')).toContainText('Claimed');
  await expect(page.getByTestId('opp-erin').getByTestId('wax-seal')).toHaveCount(0);
  expect(await auditLayout(page)).toEqual([]);
});

test('圖鑑：5 張有插畫的卡（凍霜、濃霧、暴雨、焦土、護壁）載入 WebP；其餘卡使用同卡框紋章', async ({ page }) => {
  await seedLocale(page, 'en');
  await page.goto('/');
  await page.getByTestId('menu-codex').click();
  await page.getByTestId('codex-tab-spells').click();
  await expect.poll(async () => (await allImagesLoaded(page, '[data-testid="codex"]')).ok).toBe(true);
  const srcs = await page.locator('[data-testid="codex"] img').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).src));
  for (const id of ['s_frost', 's_fog', 's_rain', 's_scorch', 's_aegis']) expect(srcs.some((s) => s.includes(`card-${id}.webp`)), id).toBe(true);
  await expect(page.getByTestId('card-crest-s_clear')).toBeVisible();
  await page.getByTestId('codex-tab-units').click();
  expect(await page.locator('[data-testid^="codex-entry-u_"]').count()).toBe(10);
  await page.getByTestId('codex-tab-rules').click();
  await expect(page.getByTestId('codex-panel-rules')).toContainText('Zone A');
});

test('對局 HUD（Stitch 1:1）：頭目肖像、菱形魔力符石、血紅回合膠囊、天氣標籤、5 顆鍛鐵按鈕、羊皮紙播報可關閉', async ({ page }, info) => {
  const errors = watchErrors(page);
  await seedLocale(page, 'en');
  await startGame(page);
  await setWeather(page, 2);
  await expect.poll(async () => (await allImagesLoaded(page, '[data-testid="hud-top"]')).ok).toBe(true);
  expect(await page.locator('[data-testid="hud-top"] img[src*="boss-veteran.webp"]').count()).toBe(1);
  // 45° 旋轉菱形符石：我方 6 顆，且位於底部魔力條
  expect(await page.getByTestId('mana-me').locator('span.rotate-45').count()).toBe(6);
  expect(await page.getByTestId('mana-foe').locator('span.rotate-45').count()).toBe(6);
  await expect(page.getByTestId('hud-turn')).toContainText('Your turn');
  const buttons = ['btn-reset-view', 'btn-quality', 'btn-mute', 'btn-settings', 'btn-resign'];
  const hud = (await page.getByTestId('hud-top').boundingBox())!;
  const rects: Rect[] = [];
  for (const id of buttons) {
    const b = (await page.getByTestId(id).boundingBox())!;
    expect(b.height, id).toBeGreaterThanOrEqual(36 - 0.5);
    for (const r of rects) expect(overlap(r, b), id).toBe(false);
    expect(b.x >= hud.x && b.x + b.width <= hud.x + hud.width, id).toBe(true);
    rects.push(b);
  }
  // 窄螢幕只留圖示（文字為 sr-only），寬螢幕顯示畫質文字
  const qualityVisibleText = await page.getByTestId('btn-quality').evaluate((el) => [...el.querySelectorAll('span[aria-hidden]')].map((s) => (s as HTMLElement).offsetWidth > 0 && getComputedStyle(s).display !== 'none'));
  if (info.project.name === 'iphone') expect(qualityVisibleText.every((v) => !v)).toBe(true);
  else expect(qualityVisibleText.some((v) => v)).toBe(true);
  // 羊皮紙播報：可關閉
  await expect(page.getByTestId('hud-log')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByTestId('hud-log')).toHaveCount(0);
  expect(await auditLayout(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('塔羅手牌：點選上浮並展開 Cast／Cancel；稀有度邊框；Cancel 收合；iPhone 可橫向捲動且第 5 張完整可見', async ({ page }, info) => {
  await seedLocale(page, 'en');
  await startGame(page);
  await setHand(page, ['s_aegis', 's_frost', 's_scorch', 's_clear', 's_gale']);
  const hand = page.getByTestId('hand');
  await expect(hand.locator('button')).toHaveCount(5);
  const vp = page.viewportSize()!;
  // 稀有度：傳說（焦土）為古銅金邊框、普通為灰鐵
  const borderOf = (id: string) => page.locator(`[data-card-id="${id}"]`).first().evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(await borderOf('s_scorch')).toBe('rgb(200, 155, 60)');
  expect(await borderOf('s_frost')).toBe('rgb(94, 94, 100)');
  // 選取：上浮、顯示 Cast／Cancel
  await page.getByTestId('hand-card-s_frost').click();
  const card = page.locator('[data-card-id="s_frost"]').first();
  await expect(card).toHaveClass(/-translate-y-2/);
  await expect(page.getByTestId('btn-cast')).toBeVisible();
  await expect(page.getByTestId('btn-cast')).toBeEnabled();
  await expect(page.getByTestId('btn-cancel-inspect')).toBeVisible();
  await page.getByTestId('btn-cancel-inspect').click();
  await expect(page.getByTestId('btn-cast')).toHaveCount(0);
  // 水平捲動：手牌容器可捲動（窄螢幕），最後一張捲動後完整落在視窗內
  const scrollable = await hand.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  if (info.project.name === 'iphone') expect(scrollable).toBe(true);
  await hand.evaluate((el) => (el.scrollLeft = el.scrollWidth));
  const last = (await page.locator('[data-card-id="s_gale"]').first().boundingBox())!;
  expect(last.x).toBeGreaterThanOrEqual(-0.5);
  expect(last.x + last.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(await hand.evaluate((el) => getComputedStyle(el).scrollSnapType)).toContain('x');
});

test('酒館抽卡：火漆封印購買鈕、保底進度條、塔羅翻牌；酒館與編隊頁無外部請求', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await seedLocale(page, 'en', { gold: 300 });
  await page.goto('/');
  await page.getByTestId('menu-tavern').click();
  await expect(page.getByTestId('buy-pack')).toBeVisible();
  await expect(page.locator('[role="progressbar"]')).toHaveAttribute('aria-valuemax', '5');
  await page.getByTestId('buy-pack').click();
  const n = 3;
  await expect(page.getByTestId(`pack-card-${n - 1}`)).toHaveAttribute('data-revealed', 'true', { timeout: 15_000 });
  await page.getByTestId('btn-back').click();
  await page.getByTestId('menu-deck').click();
  await expect(page.getByTestId('dominion-bar')).toBeVisible();
  await expect(page.getByTestId('spell-bar')).toBeVisible();
  expect(requests.filter((u) => !u.startsWith('http://localhost') && !u.startsWith('data:'))).toEqual([]);
});
