# 《灰燼王座：秘法棋局》（Ashen Crown: Arcane Gambit）v2.0 完整版（Phase 2A ＋ Phase 2B）QA 驗收報告

- **測試日期**：2026-12-27
- **受測分支**：`nealhuang0107/v2-phase2a`（HEAD：`46a5d2b docs: v2.0 交付報告與索引`；基準 `main`：`a81ce17`）
- **測試工作區**：`C:/Users/wratt/orca/workspaces/ashen-crown/v2-phase2a`（全程唯讀，未修改任何追蹤檔案）
- **依據文件**：
  - 合併測試計畫 v2.1.1：`C:\Users\wratt\.orca\bots\nono\memory\ashen-crown-v2-phase2a-test-plan.md`
  - 系統開發規格書 v2.1.1：`doc/spec/ashen-crown-v2-design.md`（含 §3.5、§3.6 裁定）
  - 開發交付報告：`doc/dev/v2-handoff-report.md`
- **驗收執行**：`nono` QA 驗收執行 worker

---

## 1. 總結與放行建議

- **驗收結論**：**Fail（暫緩合併 `main` 與 push）**
- **放行條件**：待開發端（`fox`）修復下列 **2 項 Major 實質缺陷**並通過複測後即可放行合併：
  1. **BUG-V2-01（Major）**：`pwa.config.ts` 的 Draco runtime caching 規則引用了外層模組常數 `DRACO_PATH_PREFIX`，Workbox `generateSW` 原樣序列化進 `dist/sw.js` 後成為**未定義全域變數**，實測對 `/draco/draco_wasm_wrapper.js` 發出請求時 `draco-decoders` 快取完全為空（違反 v2.1.1 §3.6 #5 與 M-08）。
  2. **BUG-V2-02（Major）**：攻城石魔（`u_golem`）在 `defs.ts` 混用 indexed（`BoxGeometry`/`CylinderGeometry`）與 non-indexed（`DodecahedronGeometry`）幾何體，`kit.ts` 呼叫 `mergeGeometries()` 失敗（每陣營產生 **3 筆 `console.error`**），不僅丟棄石魔左右上臂柱與上軀幹巨岩，更於第 138 行誤將 fallback 回傳的 `list[0]` 執行 `.dispose()`。實測進入第 4 關頭目哈根（`opp-hagen`）對局即立刻出現 3 筆 Console error，直接違反 **M-14（0 Console errors）** 與 **M-01**。
- **整體品質評價**：除上述 2 項可快速定點修復的 Major 缺陷，以及 2 項 Minor／1 項 Info 建議改善項外，其餘核心工程品質表現相當紮實：五國語系 i18n（字典一致性、自動偵測、舊存檔升級、對局中即時重譯結構化播報）、動作狀態機與重疊時間軸（≤ 0.95s）、`isAnimating` 鎖定與 AI 破壞魔法串列演出、Stitch UI 全 6 頁視覺與 5 語 × 3 尺寸響應式、離線 PWA（含 7 張 WebP 預快取與零外部 CDN）皆全數驗證通過。

---

## 2. 各項統計數據

### 2.1 環境衛生與靜態掃描
| 檢查項目 | 結果 | 詳細數據 |
|---|---|---|
| Git 分支與狀態 | Pass | 分支 `nealhuang0107/v2-phase2a`，驗收前後 `git status` 均完全乾淨 |
| 原始 Stitch `.zip` 隔離（S-03） | Pass | `git log --all --stat -- "*stitch*.zip" "*.zip"` 輸出為空；`.gitignore` 已忽略 `stitch_*.zip` |
| 外部 CDN 掃描（S-01） | Pass | `index.html`、`vite.config.ts`、`pwa.config.ts`、`src/` 零外部 HTTP(S) CDN（僅本機 `@tailwindcss/vite` 與 `@import "tailwindcss"`） |
| Stitch 示意文案掃描（S-04） | Pass | `src/` 與 `index.html` 零命中 `Lord Vaelen` / `Ashen Decree` / `Halve melee` |
| 硬編碼中文掃描（I-03） | Pass | `src/ui/`、`src/engine/`、`src/storage/`（排除註解）零硬編碼中文 |
| 自託管 Draco 檔案（M-08） | Pass | `public/draco/` 含 `draco_decoder.js`（512,465 B）、`draco_decoder.wasm`（192,420 B）、`draco_wasm_wrapper.js`（58,456 B）、`README.md` |

### 2.2 WebP 資產體積（`public/assets/ui/`，S-02）
| 檔案 | 實際大小（Bytes） | 實際大小（KB） | 規格上限 | 結果 |
|---|---:|---:|---:|---|
| `tavern-bg.webp` | 102,262 | 99.87 KB | ≤ 160 KB | Pass |
| `boss-veteran.webp` | 13,236 | 12.93 KB | ≤ 45 KB | Pass |
| `card-s_aegis.webp` | 24,140 | 23.57 KB | ≤ 45 KB | Pass |
| `card-s_fog.webp` | 30,040 | 29.34 KB | ≤ 45 KB | Pass |
| `card-s_frost.webp` | 38,816 | 37.91 KB | ≤ 45 KB | Pass |
| `card-s_rain.webp` | 29,828 | 29.13 KB | ≤ 45 KB | Pass |
| `card-s_scorch.webp` | 35,544 | 34.71 KB | ≤ 45 KB | Pass |
| **總計（7 檔）** | **273,866** | **267.45 KB** | **≤ 450 KB** | **Pass** |

### 2.3 靜態檢查、建置與 Service Worker 稽核（R-01、M-08）
| 命令 / 項目 | 結果 | 詳細記錄 |
|---|---|---|
| `npx tsc --noEmit` | Pass | exit 0，0 errors |
| `npm run lint`（`eslint .`） | Pass | exit 0，0 errors / 0 warnings |
| `npm run build` | Pass（帶 1 筆 Info 提示） | exit 0（866ms）；Vite 8 提示 `vite.config.ts:6:32` 引用 `./pwa.config` 缺少副檔名（見 BUG-V2-05）。主要 chunk：`three` 759.62 kB（gzip 191.55 kB）、`r3f` 272.87 kB（gzip 83.97 kB）、`react` 205.83 kB（gzip 64.22 kB）、`index` 160.29 kB（gzip 52.04 kB）、`ChessScene` 42.20 kB（gzip 14.95 kB）、`index.css` 35.60 kB（gzip 7.34 kB）、`ai.worker` 13.76 kB |
| `dist/sw.js` 預快取清單 | Pass | 共 **23 筆**（1732.08 KiB），23 筆全部不重複（`hasDuplicates: false`）；7 張 WebP 全數納入；`draco` 刻意排除（0 筆） |
| `dist/sw.js` Draco runtime caching | **Fail** | `registerRoute` 函式體序列化為 `s.pathname.startsWith(DRACO_PATH_PREFIX)`，缺少常數宣告，實測未寫入 `draco-decoders` 快取（見 BUG-V2-01） |

### 2.4 Vitest 全量測試（R-02）
- **結果**：**26 檔 / 333 項全數通過**（exit 0，耗時 41.70s），含原有 196 項核心規則／AI 壓力測試：
  - AI 深度 3 基準：196 步、平均 47.6ms、最大 213.0ms（≤ 500ms）
  - AI vs AI 20 局壓力測試：1,352 步、最大單步 217.0ms、0 非法步、0 例外
- **異常觀察**：`tests/scene/character.test.ts` 執行期間於 stderr 輸出 **6 筆** `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index 1...`（對應 BUG-V2-02，因測試僅斷言三角形數未斷言無 stderr）。

### 2.5 Playwright E2E 非覆寫全量重跑（R-03、I-10～12、M-12、S-01～07）
為遵守「絕不覆寫追蹤截圖檔 `doc/screenshots/` 與 `doc/screenshots/v2/`」之限制，先盤點所有 9 支 E2E 檔（共 170 tests），以 `--grep-invert "截圖：|語系 (en|zh-TW|ja|ko|vi)|移動（walk）|近戰吃子|荒原獵手射擊|舉盾破甲"` 排除會寫入追蹤截圖的 66 項，完整重跑其餘 **104 項**（包含全部原有 62 項回歸測試、`ui-stitch.spec.ts` 18 項、`i18n.spec.ts` 功能測試 15 項、`v2-animation.spec.ts` 非截圖測試 9 項）：

| Playwright Project | Passed | Failed | Skipped | 說明 |
|---|---:|---:|---:|---|
| `desktop` (1280×800) | 34 | 0 | 0 | `smoke`, `battle`, `layout`, `meta`, `ui-stitch`, `i18n`(功能), `v2-animation`(3項) 全過 |
| `ipad` (1024×768, touch) | 34 | 0 | 0 | 同上全過 |
| `iphone` (390×844, touch) | 34 | 0 | 0 | 同上全過 |
| `offline-desktop` (4173) | 1 | 0 | 0 | PWA manifest、SW 預快取、離線重載對弈與圖鑑 WebP 全過 |
| `offline-ipad` (4173) | 1 | 0 | 0 | 同上（觸控模式）全過 |
| **合計** | **104** | **0** | **0** | **總耗時 17m 31s，0 Console/Page/WebGL errors** |

### 2.6 獨立補充驗證腳本結果（對 `vite preview` 4173 實測，輸出位於 `qa-ashen-crown-v2/`）
腳本：`verify-qa-v2.mjs`、`verify-anim-spells.mjs`、獨立 `u_ranger` 射擊實測（補齊上述被排除之 5 語 × 3 尺寸 × 6 頁矩陣與動作／破壞魔法／異常邊界驗證）：
- **5 語系 × 3 尺寸 × 全 6 頁（含 `Cast/Cancel` 展開與設定彈窗）**：**15/15 組合全過**，0 版面溢位／裁切、0 Stitch 示意文案外洩、0 Console/Page errors。
- **離線 5 語系切換與圖片載入**：`en` / `zh-TW` / `ja` / `ko` / `vi` 離線切換皆正常更新 `<html lang>` 與標題，`imgsOk: true`、0 外部請求、0 離線錯誤。
- **實戰動作與破壞魔法**：一般移動（walk）、近戰吃子（melee capture）、荒原獵手遠程射擊（ranged shoot，`dur=0.75s`，射手留原格且目標消失）、舉盾破甲退回（block+retreat，攻擊方退回原格、防守方破甲存活）、破壞魔法 `s_scorch` 與 `s_pyre`、動畫進行中認輸立即清除 `isAnimating`（`wasAnim: true` → `isAnimating: false, status: 'resigned'`），皆 **Pass** 且 0 errors。
- **SW `/draco/` runtime cache 實測**：**Fail**（`dracoEntries: []`、`usesUnboundDracoConst: true`，實證 BUG-V2-01）。
- **頭目哈根（`u_golem`）3D 實戰載入**：**Fail**（產生 3 筆 `THREE.BufferGeometryUtils: .mergeGeometries() failed` Console error，實證 BUG-V2-02，截圖見 `qa-hagen-golem.png`）。
- **橫向第 8 列遮擋量測**：實測 `desktop` (1280×800) 與 `ipad` (1024×768) 在 3 天氣標籤（即使未展開天氣說明）時 `rank8Y` 均小於 `hudTopBottom`（見 BUG-V2-03）；`iphone` (390×844) 全情境皆未遮擋。

---

## 3. 測試計畫矩陣結果（R-01～03、I-01～12、M-01～14、S-01～08）

### 3.1 既有回歸（R-01～R-03）
| 編號 | 項目 | 結果 | 備註 |
|---|---|---|---|
| R-01 | `tsc` / `eslint` / `build` / SW 預快取 | **Pass (Note)** | `tsc`、`eslint`、`build` 全 exit 0；SW 預快取 23 項無重複且無外部字體。附註：Vite 8 印出 `vite.config.ts:6` 省略副檔名警告（BUG-V2-05）；SW runtime caching 另見 M-08 / BUG-V2-01 |
| R-02 | Vitest 既有 196 項（含 20 局 AI 壓力） | **Pass** | 全量 26 檔 333 項全過；AI 最大單步 217ms ≤ 500ms |
| R-03 | Playwright 既有 62 項跨裝置與離線測試 | **Pass** | 全數納入 104 項重跑且 100% 通過（既有測試調整評估詳見 §5） |

### 3.2 五國語系 i18n（I-01～I-12）
| 編號 | 項目 | 結果 | 備註 |
|---|---|---|---|
| I-01 | 5 語字典 Key 集合一致性 | **Pass** | `tests/i18n/i18n.test.ts` 全過，5 語鍵集合 100% 一致 |
| I-02 | 非空字串與插值變數一致 | **Pass** | 無空字串，所有 `{param}` 佔位符 5 語一致 |
| I-03 | 無殘留硬編碼中文 | **Pass** | 獨立 PowerShell 掃描與 Vitest 掃描皆 0 違規 |
| I-04 | 首次自動偵測規則 | **Pass** | `src/i18n/index.ts:19-26` 與 Vitest/Playwright 驗證 `zh*→zh-TW`、`ja*→ja`、`ko*→ko`、`vi*→vi`、其餘→`en` |
| I-05 | 舊版 `v1` 存檔升級與非法值修復 | **Pass** | `src/storage/saveStore.ts:127-147` 驗證：`locale` 非法移除並回退偵測值，`animationSpeed` 非法回退 `'normal'`，舊金幣/卡庫完整保留 |
| I-06 | 語系切換與持久化 | **Pass** | 寫入 `ashen_crown_save_v1.settings.locale` 與 `document.documentElement.lang`，重整後保留 |
| I-07 | 對局中即時切換語系與既有播報重譯 | **Pass** | `gameStore.ts` `log` 僅存 `I18nMsg`（`{ key, params }`），Playwright 實測 5 語切換不重整、棋盤狀態不變、播報 100% 即時重譯 |
| I-08 | 切換入口與固定原語 | **Pass** | 主選單頂部地球圖示下拉固定原語；對局置於設定彈窗不擠壓 390×844 頂部 5 鈕 |
| I-09 | 結構化播報與資料去硬編碼 | **Pass (Note)** | 卡牌/頭目/播報皆走 i18n key 與 ID 參數；唯編隊頁點選槽位後直接顯示內部槽位鍵 `rook_a` 等（見 BUG-V2-04 Minor） |
| I-10 | 5 語 × 3 尺寸 5 個非對局畫面 | **Pass** | 獨立腳本實測 15 組合全過（0 溢位/裁切），親視 `doc/screenshots/v2/` 越文變音符號清晰無切字 |
| I-11 | 5 語 × 3 尺寸對局 HUD（5 手牌＋3 天氣） | **Pass (Note)** | 15 組合 0 裁切/重疊/水平溢位，但橫向 1280×800 與 1024×768 在 3 天氣展開時頂部 HUD 遮擋黑方第 8 列（BUG-V2-03 Minor） |
| I-12 | 離線 PWA 多語資源與零外部請求 | **Pass** | 離線模式切換 5 語、對弈、圖鑑 WebP 全過，0 外部請求與 0 Console error |

### 3.3 3D 關節人形、動作狀態機與骨骼 `.glb` 管線（M-01～M-14）
| 編號 | 項目 | 結果 | 備註 |
|---|---|---|---|
| M-01 | 16 種兵種造型覆蓋 | **Fail** | 16 種骨架定義與武器特徵皆齊全、地面改極薄符文環，但 **`u_golem` 因幾何合併失敗丟失上臂與上軀幹巨岩並誤釋放 fallback 幾何（BUG-V2-02）** |
| M-02 | 6 狀態動作機轉換 | **Pass** | `plan.ts` + Vitest + Playwright 驗證 `idle`/`walk`/`attack_melee`/`attack_ranged`/`block`/`death` 全轉換正確 |
| M-03 | `idle` 隨機相位與陣營/棋子辨識 | **Pass** | `PieceActor.tsx:138` 依 `pieceId * 0.77` 設隨機相位；`BattleHud.tsx:177-184` 顯示名稱、標準職能圖示與護甲/束縛 |
| M-04 | 動作時長上限（`normal 1×` ≤ 0.95s） | **Pass** | `plan.ts`/`timing.ts` 稽核與 Vitest 確認：吃子 `0.74–0.90s`、破盾 `0.72–0.92s`（≤ `0.95s`）、遠程 `0.75s`/`0.65s`、純移動 `0.30–0.65s` |
| M-05 | 速度倍率與 `prefers-reduced-motion` | **Pass** | `effectiveSpeed` 實作 `Math.max(speedFactor, reducedMotion ? 2.5 : 1)`，Playwright 實測 `fast=2×`、`reduced-motion=2.5×` 且終點一致 |
| M-06 | `isAnimating` 鎖定與 AI 破壞魔法串列時序 | **Pass** | `gameStore.ts` 鎖定落子與施法；AI 等待玩家演出完才行動；AI 破壞魔法 950ms 彈窗（最後 150ms 重疊 `death`/`block`）→ AI 走棋 |
| M-07 | 動畫期間允許操作與中途認輸作廢回呼 | **Pass** | 動畫中設定/語系/畫質/音效/速度/重置視角/認輸皆可用；`epoch`（matchSessionId）作廢舊回呼，Vitest 與 Playwright 實測皆過 |
| M-08 | `manifest.json` v2 相容與自託管 Draco | **Fail** | v1/v2 manifest 解析、本機 `/draco/` 檔案與排除 SW 預快取皆正確，但 **`dist/sw.js` 的 runtime caching 因未定義 `DRACO_PATH_PREFIX` 而失效（BUG-V2-01）** |
| M-09 | 骨骼 `.glb` 缺失 clip 回退 | **Pass** | `SkeletonUtils.clone` + `AnimationMixer`（0.15s cross-fade）與缺失 clip 回退 `idle`/程式位移動畫於 `tests/scene/manifest.test.ts` 驗證通過（無真實 `.glb` 實體檔，詳見 §5） |
| M-10 | Shared Cache 與三角形面數上限 | **Pass** | 幾何與貼圖共用快取；步行系 ≤ 460（≤ 550）、騎兵 ≤ 590（≤ 850）、滿盤 32 顆遠低於 18,000（修正 BUG-V2-02 後需複測 `u_golem` 合併後完整面數仍 ≤ 550） |
| M-11 | 省電模式與總粒子上限（≤ 300） | **Pass** | `poses.ts` 與 `CombatFx.tsx` 於 `eco` 關披風/馬尾次要擺動與火花/刀光；`perf.ts` 嚴控 `totalParticles + combatParticleBudget ≤ 300` |
| M-12 | Playwright 實戰動作與破壞魔法驗證 | **Pass** | 一般移動、近戰吃子、破盾退回、荒原獵手射擊、破壞魔法（`s_pyre`/`s_scorch`）均完整演出且不卡死 |
| M-13 | 桌面與 iPhone 390 新版 3D 截圖檢視 | **Pass (Note)** | 親視 21 張代表截圖：3D 人形辨識度、亮度與動作清晰；iPhone 構圖佳，橫向 3 天氣時第 8 列輕微遮擋見 BUG-V2-03 |
| M-14 | 執行期零異常 | **Fail** | 挑戰巴倫之現有測試雖 0 errors，但**實戰挑戰第 4 關哈根（`u_golem`）會立即噴出 3 筆 Console error（BUG-V2-02）** |

### 3.4 Phase 2B Google Stitch UI 與資產衛生（S-01～S-08）
| 編號 | 項目 | 結果 | 備註 |
|---|---|---|---|
| S-01 | 離線零外部請求與本機 SVG 圖示 | **Pass** | 零外部 CDN，`src/ui/icons.tsx` 全本機 SVG，離線 0 外部請求 |
| S-02 | 7 張 WebP 載入與體積 | **Pass** | 7 檔皆 `naturalWidth > 0`，單卡 ≤ 37.91 KB、背景 99.87 KB、總計 267.45 KB，皆納入 SW 預快取 |
| S-03 | 原始壓縮檔隔離 | **Pass** | 工作樹與 git 歷史完全不含 `stitch_*.zip` |
| S-04 | 真實文案零外洩 | **Pass** | 靜態掃描與 15 組合實機 E2E 畫面檢查皆 0 示意文案殘留 |
| S-05 | 集中式設計權杖（`src/styles/theme.css`） | **Pass** | 色彩／圓角／字體／動效權杖集中於 `theme.css`，與引擎／i18n／3D 場景完全解耦 |
| S-06 | 對局 HUD 1:1 還原與塔羅手牌互動 | **Pass** | 圓形金框頭目肖像、45° 菱形魔力符石（`tabular-nums`）、血紅回合膠囊、天氣標籤、5 顆鍛鐵按鈕、可關閉羊皮紙播報、點選上浮展開 `Cast/Cancel`、iPhone `snap-x` 橫滑皆驗證通過 |
| S-07 | 5 語 × 3 尺寸全 6 頁響應式 | **Pass (Note)** | 15 組合 × 全 6 頁 0 裁切/重疊/水平溢位；附註橫向 3 天氣遮擋第 8 列（BUG-V2-03） |
| S-08 | 新版視覺截圖留存 | **Pass** | `doc/screenshots/v2/` 87 張完整留存且已抽樣親視確認；本次補充截圖留存於 `qa-ashen-crown-v2/qa-hagen-golem.png` |

---

## 4. 缺陷清單

| 編號 | 嚴重度 | 檔案與行號 | 問題描述與重現步驟 | 預期 vs 實際結果 | 證據／截圖 |
|---|---|---|---|---|---|
| **BUG-V2-01** | **Major** | `pwa.config.ts:5,16`、`dist/sw.js:1` | **SW Draco runtime caching 使用未定義常數 `DRACO_PATH_PREFIX` 導致快取失效**。<br>重現：1. `npm run build` 後啟動 `vite preview --port 4173`；2. 開啟首頁待 SW 激活並 reload 使 SW 接管；3. 於頁面執行 `fetch('/draco/draco_wasm_wrapper.js')`；4. 檢查 `caches.open('draco-decoders')`。 | **預期**：`draco-decoders` 快取新增 `/draco/draco_wasm_wrapper.js`（CacheFirst）。<br>**實際**：`dist/sw.js` 序列化為 `s.pathname.startsWith(DRACO_PATH_PREFIX)` 且未宣告 `DRACO_PATH_PREFIX`，matcher 執行失敗，`draco-decoders` 快取為空（`dracoEntries: []`）。 | `dist/sw.js:1`、`qa-verify-results.json`（`swDracoCheck`） |
| **BUG-V2-02** | **Major** | `src/scene/character/kit.ts:137-138`、`src/scene/character/defs.ts:229,235` | **攻城石魔（`u_golem`）混用 indexed 與 non-indexed 幾何體導致 `mergeGeometries` 失敗並報 Console error**。<br>重現：1. 執行 `npm test` 觀察 `character.test.ts` stderr；或 2. 瀏覽器進入戰役選擇第 4 關「哈根」（`opp-hagen`，場上配置 2 隻 `u_golem`），檢視 DevTools Console。 | **預期**：0 Console error，石魔 `torso`、`armL`、`armR` 完整合併且幾何正常存活。<br>**實際**：Vitest stderr 印出 6 筆、瀏覽器 Console 立即印出 **3 筆** `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index 1...`；`u_golem` 遺失第 2 個子幾何（上軀幹巨岩與左右上臂柱），且 fallback `list[0]` 隨即被第 138 行 `list.forEach(g => g.dispose())` 錯誤釋放。 | `C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown-v2\qa-hagen-golem.png`、`npm test` stderr |
| **BUG-V2-03** | **Minor** | `src/scene/ChessScene.tsx:48`、`src/ui/BattleHud.tsx:120-165` | **桌面（1280×800）與 iPad（1024×768）橫向在 3 天氣標籤或播報條顯示時，頂部 HUD 遮擋黑方第 8 列**。<br>重現：於 `1280×800` 或 `1024×768` 以 `en`/`vi` 進對局並同時存在 3 區天氣（不論是否展開天氣說明）。 | **預期**：預設視角下棋盤第 1～8 列完整位於上下 HUD 之間不被遮擋。<br>**實際**：3 天氣（未展開說明）時 desktop `rank8Y=115 < hudTopBottom=120`、iPad `rank8Y=108 < hudTopBottom=120`；展開天氣說明後遮擋達 25–32px；即便 0 天氣，預設播報條亦略蓋過黑方第 8 列中段（`rank8Y=93 < topWithToastBottom=105`）。 | [battle-en-desktop.jpg](../../screenshots/v2/battle-en-desktop.jpg)、`battle-vi-desktop.jpg`、`battle-en-ipad.jpg`、`qa-hagen-golem.png` |
| **BUG-V2-04** | **Minor** | `src/ui/DeckBuilder.tsx:80`、`src/i18n/locales/*.ts`（`deck.row.back`, `deck.row.pawn`） | **編隊頁暴露內部槽位鍵名 `rook_a` 等英文識別字，且非英語系殘留 `(Row 1)`／`(Row 2)`**。<br>重現：進入牌組編隊頁點選任一棋格槽位。 | **預期**：依語系顯示在地化槽位名稱（如「城堡（a 欄）」）與純在地化列標題。<br>**實際**：顯示 `槽位 rook_a：選擇兵種`、`Ô rook_a: chọn binh chủng` 等原始程式鍵名，並於 5 語列標題均帶 `(Row 1)`／`(Row 2)`。 | [deck-zh-TW-desktop.jpg](../../screenshots/v2/deck-zh-TW-desktop.jpg)、`deck-vi-iphone.jpg`、`deck-ja-iphone.jpg`、`deck-ko-iphone.jpg` |
| **BUG-V2-05** | **Info** | `vite.config.ts:6` | **Vite 8 原生設定載入器警告**：`import { workboxOptions } from './pwa.config'` 省略 `.ts` 副檔名，每次建置／測試均輸出警告訊息。 | **預期**：0 build warnings。<br>**實際**：印出 `Your Vite config uses features that are unsupported by configLoader: 'native'` 提示（可補上 `.ts` 消除）。 | `npm run build` / `npm test` 輸出 |

---

## 5. 既有 E2E／單元測試調整合理性評估與已知限制

### 5.1 既有測試修改稽核（與基準 `a81ce17` 逐行比對）
- **既有 E2E**：
  - `smoke.spec.ts`、`battle.spec.ts`：**完全未修改**，全數通過。
  - `layout.spec.ts`：僅將 `btn-codex` 更新為 `btn-settings`（對應 §2.2／§4.3），並將「按鈕不與 `hud-top` 重疊」改為「5 鈕位於 `hud-top` 條內且互不重疊、不超出視窗」（對應 Stitch 頂部 HUD 1:1 設計）。**合理，未掩蓋回歸**。
  - `meta.spec.ts`：僅將 `codex-tab-weather` 改為 `codex-tab-rules`（對應 §4.3 圖鑑 3 分頁合併）。**合理**。
  - `offline.spec.ts`：僅**新增**更嚴格斷言（檢查 SW 預快取含 WebP 不含 draco、離線圖片 `naturalWidth > 0`、`requestfailed` 為空）。**合理且加嚴**。
  - `playwright.config.ts`：將預設 `locale` 固定為 `'zh-TW'`，避免既有中文斷言受系統語系影響，而自動偵測則由 `i18n.spec.ts` 另開多語 `browser.newContext({ locale })` 驗證。**合理**。
- **既有 Vitest**：
  - `tests/engine/deck-packs.test.ts`：錯誤斷言由比對中文正則改為比對結構化 key `'deck.err.dominion'`（契約變更所致）。
  - `tests/meta/metaStore.test.ts`：`settings` 由 `.toEqual` 改 `.toMatchObject`（因新增可選欄位 `locale`/`animationSpeed`）。
  - `tests/meta/save.test.ts`：補齊 v2 設定欄位遷移預期。
  - **評估結論**：全數調整皆源於規格書明文定義之 v2.0 契約變更，**未發現任何掩蓋回歸或降低門檻之情形**。

### 5.2 交付報告「假設與偏離」核對
- 分支直接於 `nealhuang0107/v2-phase2a` 交付完整 v2.0、新增 devDependency `@types/node` 與 `pwa.config.ts`、單角色三角形採 v2.0.1 分級上限（550/850/18,000）、卡牌新增精簡標籤 `cards.<id>.tag`、5 位頭目共用 `boss-veteran.webp` 並以色相濾鏡區分、17 張無圖卡改用紋章 SVG，均符合 v2.1.1 規格與 SA 裁定。
- **需特別留意**：修復 BUG-V2-02 後，攻城石魔（`u_golem`）合併後的真實三角形面數將上升（原本因合併失敗少算了 `dodeca` 與雙上臂柱），複測時須重新確認 `u_golem` 單體仍 ≤ `550 triangles` 且滿盤 ≤ `18,000 triangles`。

### 5.3 已知限制與真機待確認項目
1. **iPhone / iPad 真機 Safari 未實測**：本次全數自動化測試執行於 Windows Chromium ＋ SwiftShader 軟體 WebGL，尚未於真機 iOS / iPadOS Safari 實測：
   - 3D 人形與天氣同時運作下幀率（目標 ≥ 24 FPS）與發熱／WebGL Context Lost 穩定度；
   - PWA「加入主畫面」standalone 模式與瀏海／底部手勢條 Safe Area；
   - Web Audio API 音效於 iOS 首次觸控解鎖與靜音開關表現；
   - 系統字體堆疊在 iOS 顯示繁中／日／韓／越文（特別是越文雙重變音符號）之實際字形美觀度。
2. **真實外部骨骼 `.glb` 與 Draco 解碼未端到端驗證**：專案目前 `manifest.json` 全部 `glbUrl: null`，`.glb` 管線僅以合成 SkinnedMesh／AnimationClip 通過 Vitest 驗證；待後續匯入首個真實 Draco 壓縮 `.glb` 並修復 BUG-V2-01 後，建議補跑一次端到端離線載入測試。
3. **五語文案母語審校**：日／韓／越文由開發端撰寫，建議上線前安排母語者進行術語自然度審校。

---

## 6. 結束狀態確認
- `git branch --show-current`：`nealhuang0107/v2-phase2a`
- `git status --short`：**完全乾淨（0 修改、0 未追蹤檔）**
- 背景伺服器檢查：Port `4173`（preview）與 Port `5173`（dev）皆為 `listening: False`，無任何殘留背景程序。
- 臨時腳本、結果與截圖均妥善存放於 `C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown-v2\`。
