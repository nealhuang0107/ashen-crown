import { test, expect, type Page } from '@playwright/test';
import { LOCALES, auditLayout, overlap, seedLocale, setHand, setWeather, startGame, watchErrors, type Loc, type Rect } from './helpers';

const BTNS = ['btn-reset-view', 'btn-quality', 'btn-mute', 'btn-settings', 'btn-resign'];
const inside = (inner: Rect, outer: Rect) => inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.width <= outer.x + outer.width + 0.5 && inner.y + inner.height <= outer.y + outer.height + 0.5;
const shot = (page: Page, name: string, project: string) => page.screenshot({ path: `doc/screenshots/v2/${name}-${project}.jpg`, type: 'jpeg', quality: 82, scale: 'css' });
/** 截圖：桌面與 iPhone 各語系都留存；iPad 只留英文（其餘語系僅做版面檢查） */
const keepShot = (project: string, loc: Loc) => project !== 'ipad' || loc === 'en';

for (const loc of LOCALES) {
  test.describe(`語系 ${loc}`, () => {
    test(`[${loc}] 主選單：語言標示、html lang、版面無溢位／裁切`, async ({ page }, info) => {
      const errors = watchErrors(page);
      await seedLocale(page, loc);
      await page.goto('/');
      await expect(page.getByTestId('main-menu')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', loc);
      await expect(page.getByTestId('lang-current')).toBeVisible();
      expect(await auditLayout(page)).toEqual([]);
      // 四個入口按鈕互不重疊
      const rects: Rect[] = [];
      for (const id of ['menu-campaign', 'menu-deck', 'menu-tavern', 'menu-codex']) {
        const b = (await page.getByTestId(id).boundingBox())!;
        for (const r of rects) expect(overlap(r, b), id).toBe(false);
        rects.push(b);
      }
      if (keepShot(info.project.name, loc)) await shot(page, `menu-${loc}`, info.project.name);
      expect(errors).toEqual([]);
    });

    test(`[${loc}] 對局 HUD：5 張手牌＋3 個天氣標籤＋設定彈窗，無重疊／裁切／溢位`, async ({ page }, info) => {
      const errors = watchErrors(page);
      await seedLocale(page, loc);
      await startGame(page);
      await setHand(page, ['s_aegis', 's_frost', 's_scorch', 's_clear', 's_gale']);
      await setWeather(page, 3);
      await expect(page.getByTestId('hand').locator('button')).toHaveCount(5);
      await expect(page.getByTestId('hud-weather').locator('button')).toHaveCount(3);
      expect(await auditLayout(page)).toEqual([]);
      const vp = page.viewportSize()!;
      const hud = (await page.getByTestId('hud-top').boundingBox())!;
      const rects: Rect[] = [];
      for (const id of BTNS) {
        const b = (await page.getByTestId(id).boundingBox())!;
        expect(b.x + b.width, `${id} right`).toBeLessThanOrEqual(vp.width + 0.5);
        expect(inside(b, hud), `${id} 應位於 hud-top 內`).toBe(true);
        for (const r of rects) expect(overlap(r, b), `${id} 與其他按鈕`).toBe(false);
        rects.push(b);
      }
      // 手牌每張都在視窗內，且不與頂部 HUD 重疊
      const cards = page.getByTestId('hand').locator('button');
      for (let i = 0; i < 5; i++) {
        await cards.nth(i).scrollIntoViewIfNeeded();
        const b = (await cards.nth(i).boundingBox())!;
        expect(b.x, `card ${i}`).toBeGreaterThanOrEqual(-0.5);
        expect(b.x + b.width, `card ${i}`).toBeLessThanOrEqual(vp.width + 0.5);
        expect(overlap(hud, b), `card ${i} 與 hud-top`).toBe(false);
      }
      // 天氣說明展開後仍不重疊
      await page.getByTestId('hud-weather').locator('button').first().click();
      const hud2 = (await page.getByTestId('hud-top').boundingBox())!;
      for (const id of BTNS) expect(inside((await page.getByTestId(id).boundingBox())!, hud2), id).toBe(true);
      if (keepShot(info.project.name, loc)) await shot(page, `battle-${loc}`, info.project.name);
      // 設定彈窗：五種語言可見、動畫速度可選、不溢位
      await page.getByTestId('btn-settings').click();
      await expect(page.getByTestId('settings-modal')).toBeVisible();
      for (const l of LOCALES) await expect(page.getByTestId(`lang-option-${l}`)).toBeVisible();
      expect(await auditLayout(page)).toEqual([]);
      const modal = (await page.getByTestId('settings-modal').locator('> div').boundingBox())!;
      expect(modal.x).toBeGreaterThanOrEqual(-0.5);
      expect(modal.x + modal.width).toBeLessThanOrEqual(vp.width + 0.5);
      expect(modal.y + modal.height).toBeLessThanOrEqual(vp.height + 0.5);
      expect(errors).toEqual([]);
    });

    test(`[${loc}] 牌組編隊／酒館抽卡／戰役／圖鑑：無溢位與裁切`, async ({ page }, info) => {
      const errors = watchErrors(page);
      await seedLocale(page, loc, { collection: { s_frost: 2, s_fog: 1, s_clear: 2, s_aegis: 2, s_gale: 1, s_pyre: 1, s_gambit: 1, u_golem: 2, u_pikeman: 3, u_gryphon: 1, u_necromancer: 1, u_ranger: 1 }, gold: 300 });
      await page.goto('/');
      // 戰役
      await page.getByTestId('menu-campaign').click();
      await expect(page.getByTestId('campaign-screen')).toBeVisible();
      expect(await auditLayout(page)).toEqual([]);
      if (keepShot(info.project.name, loc)) await shot(page, `campaign-${loc}`, info.project.name);
      await page.getByTestId('btn-back').click();
      // 編隊（含選槽位後的兵種清單、魔法牌組分頁）
      await page.getByTestId('menu-deck').click();
      await expect(page.getByTestId('deck-screen')).toBeVisible();
      await page.getByTestId('slot-rook_a').click();
      expect(await auditLayout(page)).toEqual([]);
      if (keepShot(info.project.name, loc)) await shot(page, `deck-${loc}`, info.project.name);
      await page.getByTestId('tab-spells').click();
      expect(await auditLayout(page)).toEqual([]);
      await page.getByTestId('btn-back').click();
      // 酒館：開一包
      await page.getByTestId('menu-tavern').click();
      await page.getByTestId('buy-pack').click();
      await expect(page.getByTestId('pack-card-0')).toHaveAttribute('data-revealed', 'true', { timeout: 10_000 });
      const n = await page.locator('[data-testid^="pack-card-"]').count();
      await expect(page.getByTestId(`pack-card-${n - 1}`)).toHaveAttribute('data-revealed', 'true', { timeout: 15_000 });
      expect(await auditLayout(page)).toEqual([]);
      if (keepShot(info.project.name, loc)) await shot(page, `tavern-${loc}`, info.project.name);
      await page.getByTestId('btn-back').click();
      // 圖鑑 4 個分頁
      await page.getByTestId('menu-codex').click();
      for (const tab of ['units', 'spells', 'rules']) {
        await page.getByTestId(`codex-tab-${tab}`).click();
        expect(await auditLayout(page), `codex ${tab}`).toEqual([]);
        if (tab === 'spells' && keepShot(info.project.name, loc)) await shot(page, `codex-${loc}`, info.project.name);
      }
      expect(errors).toEqual([]);
    });
  });
}

test('主選單語系下拉：切換即時生效、寫入存檔、重新整理後保留', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang-button').click();
  for (const l of LOCALES) await expect(page.getByTestId(`lang-option-${l}`)).toBeVisible();
  await page.getByTestId('lang-option-vi').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.getByTestId('menu-campaign')).toContainText('Thử thách quán rượu');
  await expect(page.getByTestId('lang-current')).toHaveText('VI');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ashen_crown_save_v1')!).settings.locale);
  expect(saved).toBe('vi');
  await page.reload();
  await expect(page.getByTestId('menu-campaign')).toContainText('Thử thách quán rượu');
});

test('首次自動偵測 navigator.language：zh-CN→繁中、ja→日文、fr→英文', async ({ browser }) => {
  for (const [lang, want] of [['zh-CN', 'zh-TW'], ['ja-JP', 'ja'], ['ko-KR', 'ko'], ['vi-VN', 'vi'], ['fr-FR', 'en']] as const) {
    const ctx = await browser.newContext({ locale: lang });
    const p = await ctx.newPage();
    await p.goto(new URL('/', test.info().project.use.baseURL!).toString());
    await expect(p.locator('html')).toHaveAttribute('lang', want);
    await ctx.close();
  }
});

test('舊版 v1 存檔（無 locale）照常載入，金幣與卡庫保留', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ashen_crown_save_v1', JSON.stringify({ version: 1, gold: 888, collection: { s_frost: 2, s_fog: 1, s_clear: 2, s_aegis: 2, s_gale: 1, s_pyre: 1, s_gambit: 1, u_golem: 1 }, activeLoadout: { unitSlots: {}, spellDeck: ['s_frost', 's_frost', 's_fog', 's_clear', 's_clear', 's_aegis', 's_aegis', 's_gale', 's_pyre', 's_gambit'] }, defeatedOpponents: ['baren'], pityCounter: 1, settings: { quality: 'high', muted: true } }));
  });
  await page.goto('/');
  await expect(page.getByTestId('gold')).toContainText('888');
  await page.getByTestId('menu-deck').click();
  await page.getByTestId('slot-rook_a').click();
  await expect(page.getByTestId('unit-option-u_golem')).toBeVisible();
});

test('對局中切換語系：不重新整理、棋盤與回合不變、文字與播報立即重譯', async ({ page }) => {
  const errors = watchErrors(page);
  await seedLocale(page, 'zh-TW');
  await startGame(page);
  await page.evaluate(() => ((window as never as Record<string, unknown>).__noReload = 123));
  await expect(page.getByTestId('hud-log')).toContainText('對手：');
  const snap = () => page.evaluate(() => {
    const g = (window as never as { __ashenStore: { getState: () => { game: { board: unknown; turn: string; fullmove: number; sides: unknown }; epoch: number } } }).__ashenStore.getState();
    return JSON.stringify({ b: g.game.board, t: g.game.turn, f: g.game.fullmove, s: g.game.sides, e: g.epoch });
  });
  const before = await snap();
  for (const [loc, turnText, logText, btnText] of [
    ['en', 'Your turn', 'Opponent: Baren, Tavern Veteran', 'Resign'],
    ['ja', 'あなたの番', '対戦相手：酒場の古参兵・バレン', '投了'],
    ['ko', '내 차례', '상대: 선술집 노병 바렌', '기권'],
    ['vi', 'Lượt của bạn', 'Đối thủ: Baren, Lão Binh Quán Rượu', 'Đầu hàng'],
  ] as const) {
    await page.getByTestId('btn-settings').click();
    await page.getByTestId(`lang-option-${loc}`).click();
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('hud-turn')).toContainText(turnText);
    await expect(page.getByTestId('hud-log')).toHaveText(logText);
    await expect(page.getByTestId('btn-resign')).toContainText(btnText);
    await expect(page.locator('html')).toHaveAttribute('lang', loc);
    expect(await snap()).toBe(before);
    expect(await page.evaluate(() => (window as never as Record<string, unknown>).__noReload)).toBe(123);
  }
  // 走一步後的播報也會隨語系重譯
  const touch = test.info().project.name !== 'desktop';
  const { clickSquare } = await import('./helpers');
  await clickSquare(page, 'e2', touch);
  await clickSquare(page, 'e4', touch);
  await expect(page.getByTestId('hud-log')).toContainText(/e2 → e4|e7|e5|d7|d5|\w\d → \w\d/);
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('lang-option-zh-TW').click();
  await page.getByTestId('settings-close').click();
  await expect(page.getByTestId('hud-log')).not.toContainText('Opponent');
  await expect(page.getByTestId('hud-log')).toContainText('：');
  expect(errors).toEqual([]);
});

test('主題權杖（theme.css）：CSS 變數存在，字體堆疊無外部字體 CDN，Tailwind 工具類吃到權杖', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  const tokens = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    const get = (n: string) => cs.getPropertyValue(n).trim();
    return { bg: get('--ac-bg'), gold: get('--ac-gold'), blood: get('--ac-blood'), arcane: get('--ac-arcane'), rareBorder: get('--ac-rarity-rare'), legendary: get('--ac-rarity-legendary'), serif: get('--ac-font-serif'), radius: get('--ac-radius-md'), shadow: get('--ac-shadow-card') };
  });
  expect(tokens.bg).toBe('#0b0908');
  expect(tokens.gold).toBe('#c89b3c');
  expect(tokens.blood).not.toBe('');
  expect(tokens.arcane).toBe('#3b82f6');
  expect(tokens.legendary).toBe('#c89b3c');
  expect(tokens.rareBorder).not.toBe('');
  expect(tokens.radius).not.toBe('');
  expect(tokens.shadow).not.toBe('');
  for (const f of ['Cinzel', 'Noto Serif TC', 'Noto Serif JP', 'Noto Serif KR', 'Be Vietnam Pro', 'Georgia']) expect(tokens.serif).toContain(f);
  // 改變權杖即改變外觀（Tailwind 的 bg-ac-panel 引用 --ac-panel）
  const colors = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="menu-campaign"]')!;
    const before = getComputedStyle(el).backgroundColor;
    document.documentElement.style.setProperty('--ac-panel', 'rgb(250, 0, 0)');
    return { before, after: getComputedStyle(el).backgroundColor };
  });
  expect(colors.after).not.toBe(colors.before);
  expect(requests.filter((u) => !u.startsWith('http://localhost'))).toEqual([]);
});

test('[BUG-V2-04] 編隊頁不顯示內部槽位鍵名或 (Row n)（5 語）', async ({ page }) => {
  for (const loc of LOCALES) {
    await page.addInitScript(() => localStorage.removeItem('ashen_crown_save_v1'));
    await seedLocale(page, loc);
    await page.goto('/');
    await page.getByTestId('menu-deck').click();
    await page.getByTestId('slot-rook_a').click();
    const text = await page.getByTestId('deck-screen').innerText();
    expect(text, loc).not.toMatch(/\b(rook|knight|bishop|queen|king|pawn)_[a-h]\b/);
    expect(text, loc).not.toMatch(/Row\s*\d/);
    await page.evaluate(() => localStorage.removeItem('ashen_crown_save_v1'));
  }
});
