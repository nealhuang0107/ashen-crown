import { expect, type Page } from '@playwright/test';

export const sq = (n: string) => n.charCodeAt(0) - 97 + (Number(n[1]) - 1) * 8;

export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** 於頁面載入前預先寫入存檔（僅在尚無存檔時，重新整理不會覆寫） */
export async function seedSave(page: Page, patch: Record<string, unknown>) {
  await page.addInitScript((p) => {
    if (localStorage.getItem('ashen_crown_save_v1') === null) {
      localStorage.setItem('ashen_crown_save_v1', JSON.stringify({ version: 1, gold: 150, collection: { s_frost: 2, s_fog: 1, s_clear: 2, s_aegis: 2, s_gale: 1, s_pyre: 1, s_gambit: 1 }, activeLoadout: { unitSlots: {}, spellDeck: ['s_frost', 's_frost', 's_fog', 's_clear', 's_clear', 's_aegis', 's_aegis', 's_gale', 's_pyre', 's_gambit'] }, defeatedOpponents: [], pityCounter: 0, settings: { quality: 'high', muted: true }, ...p }));
    }
  }, patch);
}

export const ALL_DEFEATED = { defeatedOpponents: ['baren', 'erin', 'viktor', 'hagen'] };

/** 主選單 → 酒館挑戰 → 進入指定對手（第 3 位起需先解鎖，預設自動預先寫入存檔） */
export async function startGame(page: Page, opp = 'baren') {
  if (!['baren', 'erin'].includes(opp)) await seedSave(page, ALL_DEFEATED);
  await page.goto('/');
  await page.getByTestId('menu-campaign').click();
  await page.getByTestId(`opp-${opp}`).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => !!(window as never as Record<string, unknown>).__ashenProject);
}

/** 以真實指標／觸控點擊 3D 棋盤上的棋格 */
export async function clickSquare(page: Page, name: string, touch = false) {
  const { x, y } = await page.evaluate((s) => (window as never as { __ashenProject: (n: number) => { x: number; y: number } }).__ashenProject(s), sq(name));
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

export const storeState = <T>(page: Page, fn: string): Promise<T> =>
  page.evaluate((f) => {
    const st = (window as never as { __ashenStore: { getState: () => unknown } }).__ashenStore.getState();
    return new Function('s', `return (${f})(s)`)(st);
  }, fn) as Promise<T>;

export const saveData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('ashen_crown_save_v1') ?? 'null'));
