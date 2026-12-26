import { test, expect } from '@playwright/test';
import { clickSquare, seedSave, startGame } from './helpers';

test('截圖：棋盤、天氣、HUD', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', '截圖僅於桌機專案產生');
  await startGame(page, 'hagen');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/screenshots/board.png' });

  // 天氣：三區同時（冰霜 C、濃霧 B、大雨 D）
  await page.evaluate(() => {
    const w = window as never as { __ashenStore: { getState: () => { game: Record<string, unknown> }; setState: (p: unknown) => void } };
    const g = w.__ashenStore.getState().game;
    w.__ashenStore.setState({
      game: { ...g, weather: [null, { type: 'fog', turnsLeft: 3, caster: 'w' }, { type: 'frost', turnsLeft: 2, caster: 'b' }, { type: 'rain', turnsLeft: 3, caster: 'b' }] },
    });
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/screenshots/weather.png' });

  // HUD：手牌、施法目標選取（護壁印記高亮）與選取棋子
  await page.evaluate(() => {
    const w = window as never as { __ashenStore: { getState: () => { game: Record<string, unknown> }; setState: (p: unknown) => void } };
    const g = w.__ashenStore.getState().game as { sides: { w: Record<string, unknown> } };
    w.__ashenStore.setState({
      game: { ...g, weather: [null, null, null, null], sides: { ...g.sides, w: { ...g.sides.w, hand: ['s_aegis', 's_frost', 's_scorch', 's_clear', 's_gale'], mana: 6, maxMana: 6 } } },
    });
  });
  await page.getByTestId('hand-card-s_aegis').click();
  await page.getByTestId('btn-cast').click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/screenshots/hud-casting.png' });
  await page.getByTestId('btn-cancel-cast').click();
  await clickSquare(page, 'b1');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/screenshots/hud.png' });
});

test('截圖：戰役、編隊、酒館、圖鑑', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', '截圖僅於桌機專案產生');
  await seedSave(page, {
    gold: 520,
    defeatedOpponents: ['baren', 'erin'],
    collection: { s_frost: 2, s_fog: 1, s_clear: 2, s_aegis: 2, s_gale: 1, s_pyre: 1, s_gambit: 1, s_snare: 2, s_warhorn: 1, u_golem: 2, u_gryphon: 2, u_ranger: 1, u_pikeman: 3, u_vanguard: 2, u_sovereign: 1 },
  });
  await page.goto('/');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/screenshots/menu.png' });
  await page.getByTestId('menu-campaign').click();
  await page.screenshot({ path: 'docs/screenshots/campaign.png' });
  await page.getByTestId('btn-back').click();
  await page.getByTestId('menu-deck').click();
  await page.getByTestId('slot-rook_a').click();
  await page.getByTestId('unit-option-u_golem').click();
  await page.getByTestId('slot-knight_b').click();
  await page.getByTestId('unit-option-u_gryphon').click();
  await page.getByTestId('slot-pawn_c').click();
  await page.getByTestId('unit-option-u_vanguard').click();
  await page.getByTestId('slot-king_e').click();
  await page.getByTestId('unit-option-u_sovereign').click();
  await page.getByTestId('slot-pawn_c').click();
  await page.screenshot({ path: 'docs/screenshots/deck.png' });
  await page.getByTestId('tab-spells').click();
  await page.screenshot({ path: 'docs/screenshots/deck-spells.png' });
  await page.getByTestId('btn-back').click();
  await page.getByTestId('menu-tavern').click();
  await page.getByTestId('buy-pack').click();
  await expect(page.getByTestId('pack-card-2')).toHaveAttribute('data-revealed', 'true', { timeout: 10_000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/screenshots/tavern.png' });
  await page.getByTestId('btn-back').click();
  await page.getByTestId('menu-codex').click();
  await page.getByTestId('codex-tab-units').click();
  await page.screenshot({ path: 'docs/screenshots/codex.png' });
  await page.getByTestId('codex-tab-weather').click();
  await page.screenshot({ path: 'docs/screenshots/codex-weather.png' });
});

test('截圖：iPhone 直向 390×844（對局 5 張手牌＋3 個天氣、施法目標選取）', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', '僅 iphone 專案');
  await startGame(page, 'baren');
  await page.evaluate(() => {
    const st = (window as never as { __ashenStore: { getState: () => { game: Record<string, unknown> & { sides: { w: Record<string, unknown> } } }; setState: (p: unknown) => void } }).__ashenStore;
    const g = st.getState().game;
    st.setState({ game: { ...g, weather: [null, { type: 'fog', turnsLeft: 3, caster: 'w' }, { type: 'frost', turnsLeft: 2, caster: 'b' }, { type: 'rain', turnsLeft: 3, caster: 'b' }], sides: { ...g.sides, w: { ...g.sides.w, hand: ['s_aegis', 's_frost', 's_scorch', 's_clear', 's_gale'], mana: 6, maxMana: 6 } } } });
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/screenshots/iphone-battle.png' });
  await page.getByTestId('hand-card-s_aegis').click();
  await page.getByTestId('btn-cast').click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/screenshots/iphone-casting.png' });
});
