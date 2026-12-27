# v2.0 Phase 2A 實作計畫

分支：`v2-phase2a`（自 main a81ce17）。規格：[../spec/ashen-crown-v2-design.md](../spec/ashen-crown-v2-design.md)。引擎規則不變動。

## M4 — i18n ＋ 主題權杖
1. `src/i18n/`：`types.ts`（LocaleCode、I18nMsg）、`locales/{en,zh-TW,ja,ko,vi}.ts`（flat dot-key，以 `Record<MessageKey,string>` 做編譯期一致性）、`index.ts`（`t`、偵測、zustand locale store、`document.lang`）。
2. 引擎／store 不再產生中文：卡牌名稱與說明、頭目資料改以 id 查字典；播報、驗證錯誤、獎勵說明皆為 `I18nMsg`（key＋params，params 可巢狀）。
3. 存檔：`settings.locale?`、`settings.animationSpeed?`，舊存檔載入時補偵測值，仍使用 `ashen_crown_save_v1`。
4. `src/styles/theme.css`：色彩／字體／邊框／稀有度 CSS 變數，Tailwind v4 `@theme` 引用；UI 改用權杖。引擎、i18n、scene 不 import 主題。
5. 語系切換放在對局「選單／設定」彈窗與主選單，不增加頂部按鈕。
6. Vitest：鍵值一致性、佔位符、空字串、硬編碼中文掃描、存檔相容。

## M5 — 3D 關節人形 ＋ 動作狀態機
1. `src/scene/animation/`（純邏輯，不依賴 WebGL）：`types`、`timing`、`choreography`（由 before/move/after 產生各棋子的時間軸）、`sample`（取樣某時刻狀態）、`poses`（關節姿態函式）。
2. `src/scene/character/`：16 種人形／騎兵／石魔／刺客建構器、共享幾何與材質快取、油畫筆觸貼圖、符文陣營環；每角色 ≤ 500 三角形（測試）。
3. `src/scene/PieceActor.tsx`：以時間軸驅動；`.glb` 路徑使用 `SkeletonUtils.clone` ＋ `AnimationMixer`（0.15 s cross-fade），失敗回退程式人形。
4. store：`isAnimating` 鎖定、`animationSpeed`、`prefers-reduced-motion`；AI 等待演出結束。
5. 粒子預算（天氣＋戰鬥 ≤ 300）、Eco 降級。

## 驗收
tsc／eslint／build、Vitest（196 + 新增）、Playwright 全 project；截圖於 `doc/screenshots/v2/`。
