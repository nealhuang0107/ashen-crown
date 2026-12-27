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

export const LOCALES = ['en', 'zh-TW', 'ja', 'ko', 'vi'] as const;
export type Loc = (typeof LOCALES)[number];

/** 預先寫入存檔語系（沿用 seedSave：僅在尚無存檔時寫入） */
export const seedLocale = (page: Page, locale: Loc, extra: Record<string, unknown> = {}) =>
  seedSave(page, { settings: { quality: 'high', muted: true, locale }, ...extra });

export type Rect = { x: number; y: number; width: number; height: number };
export const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

/**
 * 版面稽核：整頁無水平溢位；所有可見元素不超出視窗左右；
 * 沒有被 overflow:hidden 裁切的文字（scrollWidth/scrollHeight 超過 client 尺寸）。
 */
export async function auditLayout(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 1) issues.push(`page horizontal overflow ${document.documentElement.scrollWidth}>${vw}`);
    const name = (el: Element) => (el as HTMLElement).dataset.testid || el.tagName + ':' + (el.textContent ?? '').trim().slice(0, 24);
    document.querySelectorAll<HTMLElement>('button, h1, h2, h3, p, div, span').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('.sr-only')) return;
      if (el.closest('canvas, [data-testid="hand"], .sr-only')) {
        // 手牌列為橫向捲動容器，其子卡片逐一在版面規格測試檢查
      } else if (r.right > vw + 1 || r.left < -1) issues.push(`outside viewport ${name(el)} [${Math.round(r.left)},${Math.round(r.right)}]`);
      const clipX = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
      const clipY = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
      if (clipX && el.scrollWidth > el.clientWidth + 1) issues.push(`clipped-x ${name(el)} ${el.scrollWidth}>${el.clientWidth}`);
      if (clipY && el.scrollHeight > el.clientHeight + 1) issues.push(`clipped-y ${name(el)} ${el.scrollHeight}>${el.clientHeight}`);
    });
    return issues;
  });
}

type StoreLike = { getState: () => Record<string, unknown> & { game: Record<string, unknown> & { sides: { w: Record<string, unknown> } } }; setState: (p: unknown) => void };
export async function setHand(page: Page, hand: string[]) {
  await page.evaluate((h) => {
    const st = (window as never as { __ashenStore: StoreLike }).__ashenStore;
    const g = st.getState().game;
    st.setState({ game: { ...g, sides: { ...g.sides, w: { ...g.sides.w, hand: h, mana: 6 } } } });
  }, hand);
}
export async function setWeather(page: Page, n: number) {
  await page.evaluate((count) => {
    const kinds = ['frost', 'fog', 'rain', 'frost'];
    const st = (window as never as { __ashenStore: StoreLike }).__ashenStore;
    const g = st.getState().game;
    st.setState({ game: { ...g, weather: [0, 1, 2, 3].map((i) => (i < count ? { type: kinds[i], turnsLeft: 2, caster: 'b' } : null)) } });
  }, n);
}
