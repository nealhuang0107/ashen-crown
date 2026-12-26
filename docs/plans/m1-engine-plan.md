# Milestone 1 計畫：核心引擎與單元測試

依規格書 v1.2（`docs/spec/ashen-crown-design-v1.3.md`）§3～§8 的引擎部分，TDD 進行。

1. 骨架：Vite + React + TS strict + Tailwind + Vitest + Playwright + ESLint/Prettier。
2. `src/engine/`（零 React/Three 依賴，ESLint `no-restricted-imports` 強制）：
   - `types/cards/rng` → `rules`（走法、天氣、護甲、將軍）→ `spells`（12 卡）→ `game`（回合機、勝負、解圍）
   - `deck`（統御／牌組驗證）、`packs`（抽卡保底）、`opponents`（5 位對手）
   - `ai` + `ai.worker` + `aiClient`（Minimax + Alpha-Beta + 施法啟發式，時限 450ms）
3. 測試 `tests/engine/*`：每條規則、v1.2 §3.7 六點（測試名稱含 `[v1.2-§3.7-N]`）、AI 壓力與效能。

## v1.2 §3.7 對照

| # | 實作 | 測試 |
|---|------|------|
| 1 護甲破盾不算吃子、重置和局計數 | `rules.resolveMove`（`armorBroken` 提前返回）、`game.applyMove`（`reset`） | `armor-units.test.ts`（和局計數、獅鷲、術士、死靈法師） |
| 2 雨中護甲／光環 | `rules.hasArmor`、`rules.breakArmor` | `matriarch-sovereign.test.ts` |
| 3 死靈法師 8 格順序 | `rules.NECRO_OFFSETS`、`necroSummonSquare` | `geometry.test.ts`、`armor-units.test.ts` |
| 4 第 1 回合手牌 4 張 | `game.createGame`（先抽 3）→ `startTurn`（再抽 1） | `basic.test.ts` |
| 5 濃霧石魔／號角／晴空／解圍 | `rules.genMoves`、`spells`、`game.findRescueCasts` | `spells-weather.test.ts`、`rescue.test.ts` |
| 6 換位升變／束縛換位／保底 | `spells.resolveSpell(s_swap)`、`packs.openPack` | `spells2.test.ts`、`deck-packs.test.ts` |
