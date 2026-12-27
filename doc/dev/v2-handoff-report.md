# v2.0（Phase 2A ＋ M6 Stitch UI）交付報告

分支：`nealhuang0107/v2-phase2a`（Orca 指派的工作區分支；任務所稱 `v2-phase2a`）。M6 直接疊在同一分支，未另開 `v2-complete`。基準 main `a81ce17`。未 push、未開 PR、未動 main。

## 1. 完成清單

### M4 五國語系 i18n
- `src/i18n/`（`types.ts`、`index.ts`、`locales/{en,zh-TW,ja,ko,vi}.ts`）：`Record<MessageKey,string>` 編譯期一致、`t()`／`useT()`、插值、參數 ID 自動解譯（card／opponent／weather／slot／tier／zone…）。
- 自動偵測（zh*→zh-TW、ja*、ko*、vi*，其餘 en）、即時切換（`document.lang`、`document.title`）、偏好存進 `ashen_crown_save_v1`（`settings.locale?`、`settings.animationSpeed?`），舊存檔照常載入。
- 22 張卡牌（名稱＋說明＋精簡標籤）、5 位頭目（名稱／稱號／策略）、天氣、圖鑑、全部 UI 皆翻譯；戰鬥播報、驗證錯誤、獎勵說明改為結構化 `{key, params}`（params 只存 ID／座標／數值）。
- 語系切換：主選單頂部 🌐 下拉；對局中放在「設定」彈窗（HUD 5 顆鍛鐵鈕之一，不另加按鈕）。
- 主題權杖：`src/styles/theme.css`（Tailwind v4 `@theme inline` 引用）；引擎／i18n／scene 不依賴（Vitest 檢查）。

### M5 3D 關節人形與動作
- 16 種兵種：`src/scene/character/defs.ts`（騎士／獅鷲突騎＝披甲戰馬＋騎士；石魔＝岩石巨像；刺客＝低姿雙匕首）、`kit.ts`（共享幾何／材質快取、頂點色合併、油畫筆觸貼圖、極薄陣營符文環）。
- 動作狀態機（純邏輯）：`src/scene/animation/`（`plan.ts` 時間軸、`sample.ts` 取樣、`timing.ts` 時長與倍率、`poses.ts` 關節姿態）；6 狀態 idle／walk／attack_melee／attack_ranged／block／death。
- `PieceActor.tsx`、`CombatFx.tsx`（3D 箭矢、火花、破盾碎片、灰燼、刀光；粒子池與天氣合計 ≤ 300）。
- `.glb` 管線：manifest v2（`animations` 對照、`draco.decoderPath`）、`SkeletonUtils.clone`＋`AnimationMixer`（0.15s cross-fade）、無 clip 時程式位移動畫、`null`／失敗回退程式人形。`public/assets/models/README.md` 已重寫（Mixamo／Meshy／Tripo 指南）。
- Eco：關閉披風次要擺動與額外火花／刀光，保留人形與動作。`animationSpeed`（normal／fast）＋`prefers-reduced-motion`（2.5×）。

### M6 Stitch UI（Phase 2B）
- 對局 HUD 1:1 還原：頭目圓形金框肖像、45° 菱形魔力符石（`tabular-nums`）、血紅金邊回合膠囊、天氣標籤（圖示＋區＋`2T`）、5 顆鍛鐵方鈕（重置視角／畫質／音效／語系設定／認輸；窄螢幕僅留圖示）、單行羊皮紙播報（可關閉）、底部魔力條＋塔羅手牌（稀有度邊框、點選上浮、展開完整說明與 Cast／Cancel、`snap-x`、safe-area）。
- 其餘 5 頁：主選單（`tavern-bg.webp`＋暗角、金幣袋、語系鈕、≥48px 戰旗按鈕）、戰役契約板（肖像徽章、星等、首勝獎勵、血紅火漆「已領取」印章）、編隊（黏性統御／魔法進度條、16 槽、塔羅選牌）、酒館（火漆封印購買鈕、保底進度條、塔羅翻牌、重複退金徽章）、圖鑑（典籍彈窗；3 個分頁：特殊兵種／魔法天氣／核心規則與天氣）。
- 圖示全部本機內嵌 SVG（`src/ui/icons.tsx`）；未引入 Tailwind CDN／Google Fonts／Material Symbols；Stitch 示意文案（Halve melee、Lord Vaelen…）有 Vitest 掃描禁止。
- 3D 與 HUD 協調：HUD 回報上下遮擋高度（`gameStore.hudInsets`），`ChessScene` 以 `camera.setViewOffset` 把棋盤置於兩者之間（選取手牌時不更新，避免鏡頭跳動）。

### v2.1.1 §3.6 裁定
- Draco 解碼器自託管 `public/draco/`、`manifest.draco.decoderPath = /draco/`；`pwa.config.ts` 以 `globIgnores` 排除預快取並以 runtime CacheFirst 快取；測試確認預快取清單不含 draco、程式不再引用外部 Draco CDN（`tests/meta/pwa-draco.test.ts`、`tests/e2e/offline.spec.ts`）。
- 其餘四點照預設實作：魔法摧毀只播 death＋灰燼粒子；獅鷲沿用統一護甲光環；升變直接換皇后人形；冰霜中獵手僅不顯示射擊格。

## 2. §3.5 五點：實作與測試位置

| # | 實作 | 測試 |
|---|---|---|
| 1 動畫鎖定／AI 魔法串列／中途認輸作廢 | `src/store/gameStore.ts`（`isAnimating`、`startAnim`、`aiTurn`、`epoch`＝matchSessionId） | `tests/store/animation-lock.test.ts`（鎖定、設定／語系／畫質／速度／認輸仍可用、AI 先等玩家演出、彈窗 0.9s＋最後 150ms 重疊 death、認輸／離開對局作廢回呼）、`tests/e2e/v2-animation.spec.ts` |
| 2 結構化播報 | `I18nMsg`；`log: I18nMsg \| null`；`useT().tm` | `tests/i18n/save-locale.test.ts`、`tests/e2e/i18n.spec.ts`（對局中切換 5 語、播報即時重譯、不重整、棋盤不變） |
| 3 存檔修復與倍率 | `saveStore.ts`（`withV2Settings`、`sanitize`）；`timing.ts` `effectiveSpeed` | `tests/i18n/save-locale.test.ts`、`tests/scene/animation.test.ts`、`tests/store/animation-lock.test.ts` |
| 4 時間軸 ≤ 0.95s | `src/scene/animation/plan.ts`＋`timing.ts` | `tests/scene/animation.test.ts`（各格距：吃子 0.74–0.90s、破盾 0.72–0.92s、射擊 0.75／0.65s、移動 0.30–0.65s；隨機 160 步皆 ≤ 0.95s） |
| 5 面數與離線字體 | `kit.ts`／`defs.ts`；本機字體堆疊 | `tests/scene/character.test.ts`（含符文環：步行系最大 460、騎兵 590；滿盤遠低於 18,000）、`tests/e2e/i18n.spec.ts`（無外部請求）、`offline.spec.ts` |

## 3. 測試輸出摘要

- `npx tsc --noEmit`、`npx eslint .`、`npm run build`：全部零錯誤。
- **Vitest：26 檔、333 項全過**（原有 196 項維持；新增 i18n 鍵值／佔位符／硬編碼掃描／存檔相容／結構化播報、動作時間軸、角色三角形、manifest v2＋GLB 導演＋SkeletonUtils、粒子預算、演出鎖定、主題解耦、WebP 大小與 repo 無 zip、Draco／預快取）。
- **Playwright 全部 project（desktop、ipad、iphone、offline-desktop、offline-ipad）**：完整矩陣一次 `164 passed / 6 skipped / 0 failed`（skipped＝`screenshots.spec` 僅在對應 project 產生截圖，原本設計）。其後僅做了兩項小改動並重跑驗證：截圖改輸出 JPEG（僅測試檔）與「直向（手機）不額外拉遠鏡頭」（僅影響 iphone）；iphone project 整輪重跑 `54 passed / 2 skipped / 0 failed`，desktop／ipad／offline 行為不受影響（橫向路徑未改）。
- 原有 62 項 e2e 的調整（契約變更所致）：預設 locale 設為 `zh-TW`；HUD 按鈕組改為 HUD 條內（`btn-quality` 回到 HUD、`btn-codex` 移至設定彈窗；版面斷言由「不與 HUD 重疊」改為「在 HUD 條內且互不重疊」）；圖鑑分頁 `weather`＋`rules` 合併為 `rules`（規格 §4.3 三分頁）；`mana-me` 文字維持 `x / y`。

## 4. WebP 檔案大小（`public/assets/ui/`，上限：卡片／肖像 ≤ 45 KB、背景 ≤ 160 KB、總計 ≤ 450 KB）

| 檔案 | 來源 | 位元組 | 備註 |
|---|---|---:|---|
| tavern-bg.webp | image_1 | 102,262 | 1100×614 |
| boss-veteran.webp | image_2 | 13,236 | 256×256（臉部裁切） |
| card-s_frost.webp | image_3 | 38,816 | 300×402 |
| card-s_fog.webp | image_4 | 30,040 | 300×402 |
| card-s_rain.webp | image_5 | 29,828 | 300×402 |
| card-s_scorch.webp | image_6 | 35,544 | 300×402（火漆封印＋碎裂王冠，對應「焦土審判」） |
| card-s_aegis.webp | image_7 | 24,140 | 300×402（符文盾，對應「護壁印記」） |
| **合計** | | **273,866** | |

7 張圖與規格書名稱對應一致（看圖確認）。轉檔：`node scripts/make-ui-assets.mjs <含 image_N.png 的資料夾>`（Playwright Chromium canvas，無新增相依）。原始 zip／PNG 未進 Git，`.gitignore` 已加 `stitch_*.zip`，Vitest 檢查 repo 內沒有 zip／原始 png／code.html。

## 5. 截圖（`doc/screenshots/v2/`，JPEG、css 尺寸，共 87 張）

- 各語系對局：`battle-{en,zh-TW,ja,ko,vi}-{desktop,iphone}.jpg`（en 另有 ipad）。
- 新版 6 頁各語系：`menu-…`、`campaign-…`、`deck-…`、`tavern-…`、`codex-…`（同上命名）。
- 3D 動作：`anim-move-*`、`anim-melee-*`／`anim-melee-death-*`、`anim-ranged-draw-*`／`anim-ranged-*`、`anim-block-*`／`anim-block-retreat-*`（desktop／ipad／iphone）。
- 既有流程截圖更新：`doc/screenshots/*.png`（含 iPhone 直向，`screenshots.spec.ts` 產生）。
- 工具：`scripts/shrink-screenshots.mjs`（PNG→JPEG、縮回 css 尺寸）。

## 6. 假設與偏離

1. 分支沿用 Orca 指派之 `nealhuang0107/v2-phase2a`，M6 同分支。
2. 專案新增 devDependency `@types/node`（供 Vitest 讀檔案大小／預快取檔案）；新增根目錄 `pwa.config.ts`（Workbox 設定，供 vite 與測試共用）。
3. 引擎資料變更：`cards.ts`／`opponents.ts` 不再含顯示文字；`ValidationResult.errors` 與 `Reward.note` 為 `I18nMsg`；移除 `TIER_LABEL`。規則與數值未動。已修改的既有測試：`deck-packs`、`save`、`metaStore`（只因契約變更）。
4. 單角色三角形：步行系 ≤ 420（含符文環 460）、騎兵 ≤ 550（含環 590）；以 v2.0.1 的分級上限為準（取代 §3.4 的 500）。
5. 圖鑑分頁順序為「特殊兵種／魔法天氣／核心規則與天氣」（預設開在特殊兵種），維持既有預設行為。
6. 卡牌新增「精簡效果標籤」`cards.<id>.tag`（22×5）；手牌預設顯示標籤，選取後展開完整說明（符合 Stitch 精簡標籤與「不可裁切」）。
7. 頭目肖像：5 位共用 `boss-veteran.webp`，以 CSS 色相／明度濾鏡區分（規格僅提供一張）。
8. 無插畫的 17 張卡使用同一 Stitch 卡框內的紋章 SVG（依兵種槽位／魔法類別）。
9. 日／韓／越／繁中翻譯由開發端撰寫，建議找母語者審稿（尤其越南文術語）。
10. 動畫除錯／截圖鉤子：`window.__ashenTiming.holdMs`、`anim.freezeAt`（僅 e2e 使用）。

## 7. 尚未解決的規格疑問

四個疑問已由 SA 於 v2.1.1 §3.6 裁定（照預設）。無新增未決問題。補充觀察：Draco 解碼器目前只有程式路徑與預快取排除經測試驗證，專案沒有任何真實 Draco 壓縮 `.glb` 可做端到端驗證。

## 8. 給測試工程師的驗收重點

- **鎖定與時序**：演出期間點棋盤／手牌施法無效，設定、語系、畫質、速度、認輸可用；認輸或離開後不會有舊計時器回寫；AI 魔法為「彈窗 → death/block → 走棋」。
- **語系**：5 語 × desktop 1280×800／ipad 1024×768／iphone 390×844 逐頁檢查（主選單、對局 HUD 含 5 張手牌與 3 天氣標籤、編隊、酒館、圖鑑、戰役）；重點 `en`、`vi` 長字串；對局中切換後棋盤、回合、播報立即更新。
- **Stitch UI**：HUD 元素與互動（點選卡片上浮＋Cast／Cancel、播報可關閉、iPhone 手牌橫滑）；所有 WebP 載入成功；離線 PWA 0 外部請求／0 Console error。
- **3D**：16 種造型辨識度、動作觀感（移動轉身邁步、近戰揮砍／突刺／重砸、荒原獵手拉弓＋箭矢、舉盾破甲、倒地化灰）。
- 隨機觀察：選取手牌不應使鏡頭跳動；棋盤前排不應被魔力條遮住點擊（iPad 橫向、手機直向皆驗證）。

## 9. 已知限制

- 全部 Playwright 使用 Chromium＋SwiftShader 軟體 WebGL；**未在真機 Safari（iPhone／iPad）驗證**效能（≥ 24 FPS）、WebGL context、PWA 安裝與音效。軟體渲染下 E2E 較慢（整輪約 35 分鐘）。
- `.glb` 管線僅以合成骨骼模型與合成 AnimationClip 做 Vitest 驗證，專案不附真實 `.glb`；Draco 解碼未端到端驗證。
- 3D 人形為低面數程式造型（油畫筆觸貼圖為共享灰階筆刷＋頂點色），尚非寫實角色；升變與獅鷲獲得護甲沒有專屬演出（依 SA 裁定）。
- 桌機 1280×800 時底部 HUD 較高，鏡頭會略為拉遠（最多 1.3×）以讓棋盤留在兩個 HUD 之間。
