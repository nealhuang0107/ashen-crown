import { test, expect, type Page } from '@playwright/test';
import { startGame, watchErrors } from './helpers';

type Rect = { x: number; y: number; width: number; height: number };
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
const BTNS = ['btn-reset-view', 'btn-quality', 'btn-mute', 'btn-settings', 'btn-resign'];
const inside = (inner: Rect, outer: Rect) => inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.width <= outer.x + outer.width + 0.5 && inner.y + inner.height <= outer.y + outer.height + 0.5;

type Store = { getState: () => { game: Record<string, unknown> & { sides: { w: Record<string, unknown> } } }; setState: (p: unknown) => void };

async function setHand(page: Page, hand: string[]) {
  await page.evaluate((h) => {
    const st = (window as never as { __ashenStore: Store }).__ashenStore;
    const g = st.getState().game;
    st.setState({ game: { ...g, sides: { ...g.sides, w: { ...g.sides.w, hand: h, mana: 6 } } } });
  }, hand);
}
async function setWeather(page: Page, n: number) {
  await page.evaluate((count) => {
    const kinds = ['frost', 'fog', 'rain', 'frost'];
    const st = (window as never as { __ashenStore: Store }).__ashenStore;
    const g = st.getState().game;
    st.setState({ game: { ...g, weather: [0, 1, 2, 3].map((i) => (i < count ? { type: kinds[i], turnsLeft: 2, caster: 'b' } : null)) } });
  }, n);
}

test('[BUG-03] 手牌 5 張：容器不超出視窗，每張卡都能完整顯示（不被左右裁切）', async ({ page }) => {
  const errors = watchErrors(page);
  await startGame(page);
  await setHand(page, ['s_aegis', 's_frost', 's_scorch', 's_clear', 's_gale']);
  const vp = page.viewportSize()!;
  const hand = page.getByTestId('hand');
  await expect(hand.locator('button')).toHaveCount(5);
  const hb = (await hand.boundingBox())!;
  expect(hb.x).toBeGreaterThanOrEqual(-0.5);
  expect(hb.x + hb.width).toBeLessThanOrEqual(vp.width + 0.5);
  const cards = hand.locator('button');
  for (let i = 0; i < 5; i++) {
    await cards.nth(i).scrollIntoViewIfNeeded();
    const b = (await cards.nth(i).boundingBox())!;
    expect(b.x, `card ${i} left`).toBeGreaterThanOrEqual(-0.5);
    expect(b.x + b.width, `card ${i} right`).toBeLessThanOrEqual(vp.width + 0.5);
    expect(b.y + b.height).toBeLessThanOrEqual(vp.height + 0.5);
  }
  expect(errors).toEqual([]);
});

for (const n of [0, 1, 3]) {
  test(`[BUG-04] ${n} 個天氣標籤：頂部 HUD 與右側按鈕不重疊、按鈕在視窗內`, async ({ page }) => {
    await startGame(page);
    await setWeather(page, n);
    await expect(page.getByTestId('hud-weather')).toBeVisible();
    const vp = page.viewportSize()!;
    const hud = (await page.getByTestId('hud-top').boundingBox())!;
    const rects: Rect[] = [];
    for (const id of BTNS) {
      const b = (await page.getByTestId(id).boundingBox())!;
      expect(b, id).toBeTruthy();
      expect(b.x + b.width, `${id} right`).toBeLessThanOrEqual(vp.width + 0.5);
      expect(b.y + b.height, `${id} bottom`).toBeLessThanOrEqual(vp.height + 0.5);
      expect(inside(b, hud), `${id} 應位於頂部 HUD 條內`).toBe(true);
      for (const r of rects) expect(overlap(r, b), `${id} 與其他按鈕重疊`).toBe(false);
      rects.push(b);
    }
  });
}

test('[BUG-04] 打開天氣說明後 HUD 變高，按鈕仍不重疊', async ({ page }) => {
  await startGame(page);
  await setWeather(page, 3);
  await page.getByTestId('hud-weather').locator('button').first().click();
  const hud = (await page.getByTestId('hud-top').boundingBox())!;
  for (const id of BTNS) expect(inside((await page.getByTestId(id).boundingBox())!, hud), id).toBe(true);
});

test('[BUG-05] 預設視角：8×8 棋盤四角與八個欄位中心皆在視窗內（完整可見）', async ({ page }) => {
  await startGame(page);
  await page.waitForTimeout(500);
  const vp = page.viewportSize()!;
  const files = 'abcdefgh'.split('');
  for (const rank of [1, 8]) {
    for (const f of files) {
      const sq = f.charCodeAt(0) - 97 + (rank - 1) * 8;
      const p = await page.evaluate((s) => (window as never as { __ashenProject: (n: number) => { x: number; y: number } }).__ashenProject(s), sq);
      expect(p.x, `${f}${rank} x`).toBeGreaterThan(4);
      expect(p.x, `${f}${rank} x`).toBeLessThan(vp.width - 4);
      expect(p.y, `${f}${rank} y`).toBeGreaterThan(0);
      expect(p.y, `${f}${rank} y`).toBeLessThan(vp.height);
    }
  }
  // 棋格左右邊緣（a 欄左緣、h 欄右緣）也要在視窗內：以相鄰世界座標估算
  const a1 = await page.evaluate(() => (window as never as { __ashenProject: (n: number) => { x: number; y: number } }).__ashenProject(0));
  const b1 = await page.evaluate(() => (window as never as { __ashenProject: (n: number) => { x: number; y: number } }).__ashenProject(1));
  expect(a1.x - Math.abs(b1.x - a1.x) / 2).toBeGreaterThan(0);
});

test('[BUG-05] 預設視角下棋盤真的有畫出來（不是被霧／遠裁切成全黑）：棋盤區域平均亮度明顯高於背景', async ({ page }) => {
  await startGame(page);
  await page.waitForTimeout(1500);
  const proj = (s: number) => page.evaluate((n) => (window as never as { __ashenProject: (n: number) => { x: number; y: number } }).__ashenProject(n), s);
  const a = await proj(27); // d4
  const b = await proj(28); // e4
  const half = Math.max(12, Math.min(60, Math.abs(b.x - a.x) * 2));
  const shot = await page.screenshot({ clip: { x: Math.max(0, a.x - half), y: Math.max(0, a.y - half), width: half * 2, height: half * 2 } });
  const mean = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
    return sum / (d.length / 4);
  }, shot.toString('base64'));
  expect(mean).toBeGreaterThan(22);
});

/** BUG-V2-03：預設視角下第 1～8 列完整位於上下 HUD 之間（橫向 desktop／iPad；en、vi） */
for (const loc of ['en', 'vi'] as const) {
  for (const scenario of ['0 天氣', '3 天氣', '3 天氣＋展開說明', '播報條顯示'] as const) {
    test(`[BUG-V2-03] ${loc} ${scenario}：第 1～8 列不被上下 HUD 遮擋`, async ({ page }) => {
      const { seedLocale } = await import('./helpers');
      await seedLocale(page, loc);
      await startGame(page);
      if (scenario.startsWith('3')) await setWeather(page, 3);
      if (scenario.includes('展開')) await page.getByTestId('hud-weather').locator('button').first().click();
      if (scenario === '播報條顯示') await expect(page.getByTestId('hud-log')).toBeVisible();
      await page.waitForTimeout(800);
      const m = await page.evaluate(() => {
        const proj = (window as never as { __ashenProject: (n: number) => { y: number } }).__ashenProject;
        const q = (id: string) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
        const toast = document.querySelector('[data-testid="hud-log"]')?.parentElement?.getBoundingClientRect();
        const topBottom = Math.max(q('hud-top')?.bottom ?? 0, toast?.bottom ?? 0);
        const bottomTop = q('hud-mana-bar')?.top ?? window.innerHeight;
        const rank8 = Math.min(...Array.from({ length: 8 }, (_, i) => proj(56 + i).y));
        const rank1 = Math.max(...Array.from({ length: 8 }, (_, i) => proj(i).y));
        return { rank8, rank1, topBottom, bottomTop };
      });
      expect(m.rank8, `第 8 列 y=${m.rank8} 應在上方 HUD 底 ${m.topBottom} 之下`).toBeGreaterThanOrEqual(m.topBottom);
      expect(m.rank1, `第 1 列 y=${m.rank1} 應在魔力條頂 ${m.bottomTop} 之上`).toBeLessThanOrEqual(m.bottomTop);
    });
  }
}
