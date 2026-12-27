# v2.0 Phase 2A 開發備忘（i18n ＋ 3D 關節人形）

規格：[../spec/ashen-crown-v2-design.md](../spec/ashen-crown-v2-design.md)（含 §3.5 v2.0.1 邊界裁定）。引擎規則未變動。

## 架構速覽

| 範圍 | 位置 |
|---|---|
| i18n 字典／偵測／切換 | `src/i18n/`（`locales/{en,zh-TW,ja,ko,vi}.ts`、`index.ts`、`types.ts`） |
| 結構化播報 | `I18nMsg { key, params }`；params 只存 ID／座標／數值。`card`／`opponent`／`weather`／`slot`／`tier`／`zone`… 參數名稱於 `t()` 內解析成譯名 |
| 存檔欄位 | `settings.locale?`、`settings.animationSpeed?`（`src/storage/saveStore.ts`，`withV2Settings`） |
| 主題權杖 | `src/styles/theme.css`（引擎、i18n、scene 不依賴） |
| 動作狀態機（純邏輯） | `src/scene/animation/`：`plan.ts`（時間軸）、`sample.ts`（取樣）、`timing.ts`（時長／倍率）、`poses.ts`（關節姿態） |
| 關節人形 | `src/scene/character/`：`defs.ts`（16 種定義）、`kit.ts`（共享幾何／材質、頂點色合併、符文環）、`glb.ts`（SkeletonUtils＋AnimationMixer） |
| 場景 | `PieceActor.tsx`、`CombatFx.tsx`（箭矢、火花、碎片、灰燼；粒子池受 ≤300 預算限制） |
| 演出鎖定 | `gameStore.ts`：`isAnimating`、`anim`、`startAnim`（以 `epoch` 作為 matchSessionId） |

## 規格 §3.5 五點對照

1. **鎖定與 AI 魔法串列**：`gameStore.ts`（`selectSquare`／`beginCast` 檢查 `isAnimating`；`aiTurn` 先等玩家演出、彈窗 `aiSpellBannerMs`、最後 150 ms 與 block／death 重疊、演出完成後才走棋；`resign`／`backToMenu`／`newGame` 遞增 `epoch` 並清除 `anim`）。測試：`tests/store/animation-lock.test.ts`。
2. **結構化播報**：`log: I18nMsg | null`；`useT().tm` 即時重譯。測試：`tests/i18n/save-locale.test.ts`（結構化播報）、`tests/e2e/i18n.spec.ts`（對局中切換）。
3. **存檔修復與倍率**：`saveStore.ts` `withV2Settings`／`sanitize`；`timing.ts` `effectiveSpeed`。測試：`tests/i18n/save-locale.test.ts`、`tests/scene/animation.test.ts`、`tests/store/animation-lock.test.ts`。
4. **時間軸**：`plan.ts`＋`timing.ts`。測試：`tests/scene/animation.test.ts`（各格距總長、隨機對局每一步 ≤ 0.95 s）。
5. **面數與離線字體**：`kit.ts`／`defs.ts`；測試 `tests/scene/character.test.ts`（步兵類 ≤ 550、騎兵類 ≤ 850、滿盤 ≤ 18,000）。字體為本機堆疊（`theme.css`），e2e 驗證無外部請求，`offline.spec.ts` 驗證離線 0 錯誤。

## 除錯／截圖鉤子

- `window.__ashenTiming.holdMs`：演出結束後額外保持鎖定的毫秒數；`anim.freezeAt`：把演出凍結在時間軸第 t 秒。僅供 e2e 截圖使用。

## M6 — Stitch UI（Phase 2B）

- 權杖：`src/styles/theme.css`（表面層級、金／血紅／秘藍、稀有度邊框、字體、圓角、微動效）；Tailwind v4 以 `@theme inline` 引用。
- 元件：`src/ui/CardView.tsx`（塔羅卡）、`BattleHUD.tsx`（1:1 還原 Stitch HUD）、`BossPortrait.tsx`、`ManaRunes.tsx`、`icons.tsx`（本機內嵌 SVG，不用 Material Symbols CDN）、`Frame.tsx`／`MainMenu.tsx`／`CampaignScreen.tsx`／`DeckBuilder.tsx`／`TavernPacks.tsx`／`CodexModal.tsx`。
- 插畫：`public/assets/ui/*.webp`（由 `scripts/make-ui-assets.mjs` 從 Stitch PNG 轉出；原始 zip／PNG 不入版控，`.gitignore` 忽略 `stitch_*.zip`）；納入 SW 預快取。
- 3D 與 HUD：HUD 回報上下遮擋高度（`gameStore.hudInsets`），`ChessScene` 以 `camera.setViewOffset` 把棋盤置於兩者之間；選取手牌時不更新，避免鏡頭跳動。
- Draco：自託管 `public/draco/`，`pwa.config.ts` 排除預快取並以 runtime CacheFirst 快取。
