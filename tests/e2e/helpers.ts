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

export async function startGame(page: Page, opp = 'baren') {
  await page.goto('/');
  await page.getByTestId(`opp-${opp}`).click();
  await expect(page.locator('canvas')).toBeVisible();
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
