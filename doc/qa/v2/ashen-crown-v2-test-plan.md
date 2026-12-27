# 《灰燼王座：秘法棋局》（Ashen Crown: Arcane Gambit）v2.1（Phase 2A ＋ 2B）合併測試計畫與案例矩陣

> **依據規格書**：`C:\Users\wratt\.orca\bots\sodasna\docs\superpowers\specs\2026-12-27-ashen-crown-v2-design.md`（v2.1.1，含 §3.5、§3.6 邊界裁定與 §4 Phase 2B Stitch UI）  
> **基準版本**：`main`（`a81ce17`）；待測分支：由 `fox` 連續完成 M4＋M5＋M6 後一次交付（M4＋M5 Vitest 已達 318 項通過，即將切入 M6）  
> **測試負責人**：`nono`（QA）  
> **更新日期**：2026-12-27  
> **狀態**：v2.1.1 合併測試計畫定案完成，等待 `fox` 交付完整 v2.0（Phase 2A＋2B）驗收

---

## 1. 測試目標與通過門檻

| 層級 | 工具 | 範圍 | 通過門檻 |
|---|---|---|---|
| 既有回歸 | `tsc` / `eslint` / `build` / Vitest / Playwright | 原有 v1.3 靜態檢查、196 項 Vitest、62 項 Playwright（桌面／iPad／iPhone 390／離線 PWA） | 100% 維持通過，0 warnings / 0 失敗 |
| i18n 單元與靜態稽核 | Vitest | `en`、`zh-TW`、`ja`、`ko`、`vi` 字典鍵值一致性、非空、插值 `{...}` 一致、無殘留硬編碼中文、舊存檔 `v1` 升級與自動偵測／持久化 | 100% 通過 |
| 3D 動畫與管線單元 | Vitest | 動作狀態機（6 狀態、`isAnimating` 鎖定與解除、時長與速度倍率）、`manifest.json` v2 `animations` 映射與 fallback、面數／粒子／快取護欄 | 100% 通過 |
| 五語 × 三尺寸 E2E | Playwright | `5 語系 × 3 尺寸（1280×800、1024×768、390×844）` 覆蓋主選單、戰役、對局 HUD（5 張手牌＋3 天氣）、編隊、酒館、圖鑑；對局中即時切換語系 | 0 文字裁切、0 重疊、0 水平爆版、0 硬編碼中文殘留 |
| 3D 動作實戰 E2E | Playwright | 移動、吃子、破盾退回、荒原獵手遠程射擊、破壞魔法、`animationSpeed` 與 `prefers-reduced-motion`、桌面與 iPhone 390 新版 3D 人形截圖 | 不卡死輸入、0 Console / Page / WebGL errors |

---

## 2. 既有功能零回歸（R-01～R-03）

- **R-01**：`npx tsc --noEmit`、`npm run lint`、`npm run build` 通過（0 errors / 0 warnings；SW 預快取無重複項且離線模式下無外部字體失敗報錯）。
- **R-02**：既有 196 項 Vitest 核心規則、22 張卡池、AI 壓力測試（20 局 AI vs AI、0 非法步、單步 ≤ 500ms）全數通過。
- **R-03**：既有 62 項 Playwright（`desktop`、`ipad`、`iphone` 390×844、`offline-desktop`、`offline-ipad`）全數通過，0 失敗、0 逾時。

---

## 3. 五國語系 i18n 測試矩陣（I-01～I-12）

| 編號 | 測試項目 | 預期結果 |
|---|---|---|
| I-01 | 5 語字典 Key 集合一致性 | `en`、`zh-TW`、`ja`、`ko`、`vi` 的扁平化 Key 集合 100% 完全一致，無缺漏、無多餘鍵 |
| I-02 | 非空字串與插值變數檢查 | 5 語所有值皆為非空字串（trim 後長度 > 0）；所有 `{param}` 佔位符集合在 5 語間完全一致 |
| I-03 | 無殘留硬編碼中文 | 掃描 `src/ui/`、`src/engine/`、`src/storage/`（排除註解、測試檔、語系選單固定原語 `繁體中文` 與 `zh-TW.ts`），無使用者可見之硬編碼中文（含 `aria-label`、`title`、損壞存檔提示、錯誤訊息） |
| I-04 | 首次自動偵測規則 | `settings.locale` 缺失時依 `navigator.language` 映射：`zh*`→`zh-TW`、`ja*`→`ja`、`ko*`→`ko`、`vi*`→`vi`、其餘（如 `fr-FR`、`en-US`）→`en` |
| I-05 | 舊版 `v1` 存檔升級與非法值修復 | 載入無 `locale` 之 `ashen_crown_save_v1` 時保留既有金幣與卡庫並自動補齊偵測語系；若 `locale` 為非法值（如 `'fr'`、`'zh-CN'`、`123`）統一回退 `navigator.language` 偵測值；`animationSpeed` 缺失或非法統一回退 `'normal'` |
| I-06 | 語系切換與持久化 | 切換語系後立即寫入 `ashen_crown_save_v1.settings.locale` 與 `document.documentElement.lang`，重整頁面後維持所選語系 |
| I-07 | 對局中即時切換語系 | 於對局進行中開啟設定彈窗切換語系，棋盤棋子／回合／魔力／手牌／天氣倒數皆不中斷，所有 UI、卡牌說明、頭目名稱與**畫面已顯示之最近一條結構化播報**立即 100% 重譯（`params` 僅存 ID/key/數值，無半中半英混雜） |
| I-08 | 切換入口與固定原語 | 主選單頂部工具列具地球圖示與語系縮寫切換器，選單固定顯示原語（`English`、`繁體中文`、`日本語`、`한국어`、`Tiếng Việt`）；對局中置於選單／設定彈窗，不擠壓 `390×844` 頂部 5 顆控制鈕 |
| I-09 | 結構化播報與資料去硬編碼 | `cards.ts` / `opponents.ts` 顯示文案皆透過 i18n key 渲染；引擎播報參數（`actor`、`spell`、`zone` 等）以 ID / key 傳遞給 UI 即時翻譯 |
| I-10 | 5 語 × 3 尺寸主選單／戰役／編隊／酒館／圖鑑 | 全 6 大畫面於 `1280×800`、`1024×768`、`390×844` × 5 語系皆無文字裁切、按鈕重疊或水平捲動溢位（重點檢核 `en`、`vi` 長字串與越文變音符號） |
| I-11 | 5 語 × 3 尺寸對局 HUD | 持滿 5 張手牌＋3 個天氣標籤（含展開天氣說明）於 5 語 × 3 尺寸皆無 HUD 與右側 5 鈕重疊、無手牌裁切、無擠壓 3D 棋盤可視區 |
| I-12 | 離線 PWA 多語資源 | 離線模式切換 5 語與對弈皆正常；嚴禁依賴未預快取之外部 CDN 字體（採本機跨平台字體堆疊，或自託管 `.woff2` 並納入 SW 預快取），離線零網路與 Console error 且日／韓／越文可讀無截斷 |

---

## 4. 3D 關節人形、動作狀態機與骨骼 `.glb` 管線測試矩陣（M-01～M-14）

| 編號 | 測試項目 | 預期結果 |
|---|---|---|
| M-01 | 16 種兵種造型覆蓋 | 6 種標準兵種＋10 種特殊兵種皆對應獨立關節人形／騎兵／石魔／刺客骨架與可辨識武器特徵，無厚底座雕像殘留；地面採極薄平面符文陣營環 |
| M-02 | 6 狀態動作機轉換 | `idle` → `walk` → `idle`、`idle` → `walk` → `attack_melee` → `idle`（目標 `death`）、有甲目標觸發 `block`＋攻擊方轉身 `walk` 退回原格、荒原獵手 `attack_ranged`（含箭矢飛行）→ `idle` |
| M-03 | `idle` 隨機相位與陣營辨識 | 待機呼吸／擺動具隨機相位偏移不齊步僵硬；點選／檢視棋子時 HUD 正確顯示名稱、標準棋種職能圖示與護甲／束縛狀態 |
| M-04 | 動作時長上限（動態重疊配時） | 預設 `normal (1×)` 下單次吃子與破盾退回總鎖定皆 ≤ `0.95s`：近戰吃子 `0.68–0.90s`（前進 `0.25–0.42s` → 揮砍 `0.28s` 約 50% 處並行 `death` `0.35s`）、破盾退回 `0.69–0.91s`（前進 `0.22–0.34s` → 揮擊並行 `block` `0.25s` → 撤退 `0.22–0.32s`）、遠程射擊 `0.75s`（`0.20+0.20+0.35`）、純移動 `0.30–0.65s` |
| M-05 | 速度倍率與減少動態 | `settings.animationSpeed` 支援 `'normal'`（1×）與 `'fast'`（2×）並持久化；有效倍率為 `Math.max(speedFactor, prefersReducedMotion ? 2.5 : 1)`（`'fast'` 搭配 `prefers-reduced-motion: reduce` 採 `2.5×`），且終點狀態 100% 一致 |
| M-06 | `isAnimating` 鎖定與 AI 破壞魔法時序 | `isAnimating === true` 期間同時鎖定棋盤落子與手牌施法，AI 等待玩家上一步演出完成才行動；AI 施放破壞魔法採串列演出：先 0.9s 卡牌彈窗與目標高亮（容許最後 0.15s 輕微銜接），再播目標 `block`/`death` 動畫，最後執行 AI 走棋 |
| M-07 | 動畫期間允許操作與中止 | 動畫進行中仍可開啟設定／選單、切換語系／畫質／音效／動畫速度、重置視角、操作鏡頭與認輸；中途認輸或離開對局須立即中止／作廢動畫回呼（例如 `matchSessionId` 檢查），禁止回寫已結束或新開對局 |
| M-08 | `manifest.json` v2 向下相容與自託管 Draco | 相容 v1（`glbUrl: null`、無 `animations` 欄位）及 v2 含 `animations` 映射；Draco 解碼器自託管於 `public/draco/` 並設 `manifest.draco.decoderPath`（零外部 CDN），**刻意不納入 SW 預快取**（採 runtime 快取）；無 `.glb` 時零額外網路請求 |
| M-09 | 骨骼 `.glb` 缺失 clip 回退 | 當外部 `.glb` 缺失或部分 `animations` clip 不存在時，安全回退至程式化關節人形或 `idle`／程式位移動畫，0 Console/Page Error |
| M-10 | Shared Cache 與三角形面數上限 | 16 種人形幾何體與程式化 PBR 貼圖於模組層快取共用；步兵／法師／領袖類單體 ≤ `550 triangles`、騎兵類（含戰馬與騎士）單體 ≤ `850 triangles`、開局滿盤 32 顆總三角面數 ≤ `18,000 triangles` |
| M-11 | 省電模式與總粒子上限 | `quality: 'eco'` 維持人形與移動／揮砍動作，關閉披風次要擺動與額外擊中火花；全場含天氣＋戰鬥總粒子數 ≤ 300 |
| M-12 | Playwright 實戰動作驗證 | 實測一般移動、近戰吃子、破盾退回、荒原獵手遠程射擊、破壞魔法（`s_pyre`/`s_scorch`）均完整演出並正確回到可操作狀態，不卡死 |
| M-13 | 桌面與 iPhone 390 新版截圖 | 擷取桌面 `1280×800` 與 iPhone `390×844` 之新版 3D 人形棋盤待機與戰鬥中截圖，檢視構圖、亮度、辨識度與零遮擋 |
| M-14 | 執行期零異常 | 全部 Playwright 實戰與截圖流程皆為 **0 Console errors、0 Page errors、0 WebGL errors / Context Lost** |

---

## 5. Phase 2B：Google Stitch UI 與資產衛生測試矩陣（S-01～S-08）

| 編號 | 測試項目 | 預期結果 |
|---|---|---|
| S-01 | 離線零外部請求 | 未殘留 Stitch 原始檔的 Google Fonts / Material Symbols / Tailwind CDN；全部圖示改為本機內嵌 SVG；離線 PWA 模式 0 外部請求與 0 網路錯誤 |
| S-02 | 7 張 WebP 插畫載入與體積 | `public/assets/ui/` 內 7 張 `.webp`（`tavern-bg`, `boss-veteran`, `card-s_frost`, `card-s_fog`, `card-s_rain`, `card-s_scorch`, `card-s_aegis`）皆成功載入（`naturalWidth > 0`），單卡 ≤ 45 KB、背景 ≤ 160 KB、總計 ≤ 450 KB，且已納入 SW 預快取 |
| S-03 | 原始設計壓縮檔隔離 | Git 版本庫（工作樹與 commit 歷史）未包含 12MB 原始 `stitch_ashen_crown_battlefield_hud.zip` |
| S-04 | 真實文案零外洩 | 靜態掃描與 E2E 畫面檢查皆無殘留 Stitch 示意文案（如 `Lord Vaelen`、`Ashen Decree`、`Halve melee`），全部 6 頁走 5 語真實卡池與規則翻譯 |
| S-05 | 集中式設計權杖（`theme.css`） | 色彩、框線、圓角、字體與陰影權杖集中於 `src/styles/theme.css`（對齊 `#0D0D11`、`#121318`、`#1B1410`、`#C89B3C`、`#8C1D18`、`#3B82F6`、`#E6D5B8`），UI 元件不耦合 3D 動畫與核心規則 |
| S-06 | 對局 HUD 1:1 還原與塔羅手牌互動 | 頂部含頭目圓形金框肖像、45° 菱形魔力符石（`tabular-nums`）、血紅回合膠囊、天氣標籤與右側 5 顆鍛鐵按鈕（`390×844` 圖示化零重疊）；單行可關閉播報條；手牌點選上浮並展開雙欄 `Cast / Cancel` 按鈕（`390×844` 支援 `snap-x` 橫向捲動與 Safe Area） |
| S-07 | 5 語 × 3 尺寸全 6 頁響應式 | 主選單、戰役、對局 HUD（含 5 張手牌、點選展開 `Cast / Cancel` 與 3 天氣標籤）、牌組編隊、酒館抽卡、圖鑑於 5 語系 × `1280×800`、`1024×768`、`390×844` 皆零裁切、零重疊、零水平爆版 |
| S-08 | 新版視覺截圖留存 | 留存桌面 `1280×800` 與 iPhone `390×844` 之新版 Stitch UI（主選單、對局 HUD、編隊、抽卡）與 3D 人形戰鬥截圖至 QA 報告 |

---

## 6. v2.0.1 已定案測試邊界摘要（對應規格書 §3.5）

以下 5 項已由 `sodasna` 於 2026-12-27 裁定並同步給 `fox`，所有自動測試斷言已鎖定：
1. **動畫鎖定與 AI 破壞魔法時序**：`isAnimating` 同時鎖定落子與施法，保留設定／切語系／畫質／音效／動畫速度／重置視角／鏡頭操作與認輸；中途認輸或離局須立即中止／作廢動畫回呼（`matchSessionId`）。AI 破壞魔法採串列：0.9s 彈窗（最後 0.15s 可銜接）→ `block`/`death` → AI 走棋。
2. **結構化播報重譯**：播報狀態僅存 `{ key, params }` 且 `params` 僅放 ID／key／數值，切換語系時已顯示播報立即 100% 重譯。
3. **存檔修復與速度倍率**：`locale` 缺失或非法回退 `navigator.language` 偵測值、`animationSpeed` 回退 `'normal'`；有效倍率 `Math.max(speedFactor, prefersReducedMotion ? 2.5 : 1)`。
4. **單次總時長上限（`normal 1×`）**：吃子 `0.68–0.90s`（≤ `0.95s`）、破盾退回 `0.69–0.91s`（≤ `0.95s`）、遠程射擊 `0.75s`、純移動 `0.30–0.65s`。
5. **三角面數與離線字體**：步兵／法師／領袖 ≤ `550 triangles`、騎兵類 ≤ `850 triangles`、滿盤 32 顆 ≤ `18,000 triangles`；嚴禁依賴未預快取外部 CDN 字體（採本機跨平台字體堆疊或自託管 `.woff2` 並納入 SW 預快取）。

---

## 7. v2.1.1 實作細節確認摘要（對應規格書 §3.6）

1. **破壞魔法特效**：`s_pyre`、`s_scorch` 統一採標準 `death` 動畫＋餘燼灰燼粒子（AI 施法於彈窗最後 `0.15s` 起播），不要求額外火焰特效。
2. **獅鷲突騎獲甲**：沿用統一護甲光環，不要求專屬動畫。
3. **士兵升變**：落格後直接換為標準皇后人形，不要求過場動畫。
4. **冰霜區內荒原獵手**：無法射擊僅隱藏射擊目標，不要求額外提示文字。
5. **自託管 Draco 與 SW 預快取**：Draco 解碼器自託管於 `public/draco/`（配 `manifest.draco.decoderPath`，杜絕外部 CDN），**刻意不納入 SW 預快取**（採 runtime 快取以免拖慢首次安裝），驗收 SW 預快取清單時依此標準核對。
