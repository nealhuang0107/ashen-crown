# 《灰燼王座：秘法棋局》（Ashen Crown: Arcane Gambit）v2.0 完整版 — 第 2 輪 QA 複測驗收報告

- **測試日期**：2026-12-27
- **受測分支**：`nealhuang0107/v2-phase2a`（HEAD：`17a5eb4 fix: 霧距離隨 HUD 取景倍率；重拍截圖`；含修正 commit `0b5ce57`；基準 `main`：`a81ce17`）
- **測試工作區**：`C:/Users/wratt/orca/workspaces/ashen-crown/v2-phase2a`（全程唯讀，未修改任何追蹤檔案）
- **前輪報告**：`C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown-v2\qa-v2-report.md`
- **本輪證據目錄**：`C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown-v2\round2\`
- **驗收執行**：`nono` QA 驗收執行 worker

---

## 1. 複測結論與放行建議

- **驗收結論**：**Pass（可放行合併 `main` 並 push）**
- **摘要**：第 1 輪回報之全部 5 項缺陷（**BUG-V2-01、BUG-V2-02** 兩項 Major、**BUG-V2-03、BUG-V2-04** 兩項 Minor 與 **BUG-V2-05** Info）均已徹底修復並經程式碼稽核、Vitest 單元測試、Playwright 跨裝置全量非覆寫 E2E、獨立 preview 實機驗證與視覺截圖複核確認 **100% 關閉**。本輪未發現任何新功能性或視覺回歸。
- 僅留存 1 項 **Info 層級測試衛生觀察**（`tests/scene/character.test.ts:63-80` 的 `console.error` spy 因前段測試先預熱了 `mergedCache` 而未實際觸發 `mergeJoint`，但緊接的三角形數斷言與 `battle.spec.ts` 哈根實戰 E2E 均可真實攔截舊版缺陷，詳見 §3 表格與 §4），不影響產品品質與放行決定。

---

## 2. 各項統計數據

### 2.1 環境與靜態建置（BUG-V2-05）
| 項目 | 結果 | 詳細記錄 |
|---|---|---|
| Git 分支 / HEAD / 狀態 | Pass | `nealhuang0107/v2-phase2a` / `17a5eb4`；驗收前後 `git status --short` 皆完全乾淨 |
| `npx tsc --noEmit` | Pass | exit 0，0 errors |
| `npm run lint`（`eslint .`） | Pass | exit 0，0 errors / 0 warnings |
| `npm run build` | Pass | exit 0（562ms），**0 errors / 0 warnings**（第 1 輪之 Vite 8 `configLoader: 'native'` 警告已完全消除） |
| `dist/sw.js` 預快取與 runtime cache | Pass | 預快取 **23 筆**（1732.79 KiB），23 筆零重複、含全部 7 張 WebP、0 筆 `draco`；`registerRoute` 序列化為字面值 `s.pathname.startsWith("/draco/")`，零未定義常數 |

### 2.2 Vitest 全量重跑（含獨立 stderr 擷取）
- **結果**：**27 檔 / 348 項全數通過**（exit 0，耗時 37.96s；較第 1 輪 333 項新增 15 項回歸測試）
- **stderr 檔案大小**：**`0 bytes`**（`round2/vitest-stderr.log` 完全為空；`tests/scene/character.test.ts` 不再輸出任何 `THREE.BufferGeometryUtils` 錯誤）
- **AI 效能基準**：深度 3（196 步）平均 56.1ms、最大 226.2ms；20 局 AI vs AI（1,352 步）最大單步 201.1ms，0 非法步／0 例外

### 2.3 Playwright 非覆寫全量重跑
以 `--grep-invert "截圖：|語系 (en|zh-TW|ja|ko|vi)|移動（walk）|近戰吃子|荒原獵手射擊|舉盾破甲"` 排除會覆寫追蹤截圖檔的測試，重跑全部 **136 項**（涵蓋既有 62 項、Phase 2A/2B 功能測試及本輪新增之 BUG-V2-01～04 全部 E2E 回歸測試）：

| Playwright Project | Passed | Failed | Skipped | 關鍵驗證涵蓋 |
|---|---:|---:|---:|---|
| `desktop` (1280×800) | 44 | 0 | 0 | 含哈根 2 石魔（0 errors）、編隊 5 語無鍵名、en/vi 4 情境第 1～8 列零遮擋、全回歸 |
| `ipad` (1024×768, touch) | 44 | 0 | 0 | 同上全過 |
| `iphone` (390×844, touch) | 44 | 0 | 0 | 同上全過 |
| `offline-desktop` (4173) | 2 | 0 | 0 | 離線對弈＋圖鑑 WebP、SW `/draco/draco_wasm_wrapper.js` 寫入 `draco-decoders` 快取 |
| `offline-ipad` (4173) | 2 | 0 | 0 | 同上（觸控模式）全過 |
| **合計** | **136** | **0** | **0** | **總耗時 18.6 分鐘，0 Console / Page / WebGL errors** |

### 2.4 獨立 Round 2 Preview 實機驗證（`round2/verify-round2.mjs` → `http://localhost:4173`）
證據檔：`C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown-v2\round2\qa-round2-results.json`
- **BUG-V2-01（SW Draco runtime cache＋離線讀取實測）**：SW 接管後 `fetch('/draco/draco_wasm_wrapper.js')` 回傳 200（58,456 B），`caches.keys()` 確認建立 `draco-decoders`；隨後切換至 **Offline 模式**再次 `fetch('/draco/draco_wasm_wrapper.js')` 成功回傳 **`status: 200, len: 58456`**，0 errors。
- **BUG-V2-02（頭目哈根＋雙方石魔實戰）**：玩家於 `a1` 裝備白方 `u_golem` 對陣第 4 關哈根（`a8`/`h8` 2 隻黑方 `u_golem`，場上共 3 隻石魔、涵蓋雙陣營），實測 **`errorCount: 0`**，已留存高清截圖 `round2/qa-hagen-golem-fixed.png`。
- **BUG-V2-03（3 尺寸 × `en`/`vi` × 3 情境＝18 組合第 1～8 列位置與亮度量測）**：**18/18 全部 Pass**（`rank8` 至少低於 `topBottom` 22–91px、`rank1` 至少高於 `bottomTop` 113–182px）；棋盤中央（`d4–e4`）平均亮度介於 **67.8～150.8**（遠高於門檻 22，霧距隨取景倍率放大後畫面清晰未變暗）。
- **BUG-V2-04（5 語編隊與圖鑑實測）**：`en`/`zh-TW`/`ja`/`ko`/`vi` 5 語於編隊頁與圖鑑規則頁皆 **0 命中** `rook_a` 類鍵名與 `Row \d`。

---

## 3. BUG-V2-01～05 逐項關閉與回歸測試效力確認表

| 編號 | 嚴重度 | 修正內容稽核 | 實測驗證結果 | 回歸測試效力評估 | 狀態 |
|---|---|---|---|---|---|
| **BUG-V2-01** | Major | `pwa.config.ts:16` 改為 `url.pathname.startsWith('/draco/')` 字面值；`dist/sw.js` 不含 `DRACO_PATH_PREFIX` | Preview SW 接管後 `fetch('/draco/draco_wasm_wrapper.js')` 寫入 `draco-decoders`，且離線重抓回傳 200（58,456 B）；`offline-desktop`/`offline-ipad` 全過 | **強（有效攔截舊缺陷）**：`tests/meta/pwa-draco.test.ts:49-65` 以隔離 `new Function` 執行 `urlPattern.toString()` 並檢查 `dist/sw.js`；`tests/e2e/offline.spec.ts:63-76` 實測瀏覽器 `draco-decoders` 快取內容。兩者於舊版皆必失敗 | **Closed (Verified)** |
| **BUG-V2-02** | Major | `src/scene/character/kit.ts:124-144` 於 `mergeJoint` 統一將有 `index` 幾何轉 `toNonIndexed()` 並釋放臨時複本；`mergeGeometries` 回傳 `null` 時改丟錯，絕不誤 `dispose()` 回傳幾何 | Vitest 348 項通過且 **0 bytes stderr**；`u_golem` 保留上軀幹十二面體與雙上臂柱，單體含符文環 ≤ 550、哈根配置與滿盤 ≤ 18,000；實戰哈根（雙陣營 3 隻石魔）**0 Console errors**，截圖 `qa-hagen-golem-fixed.png` 造型完整 | **整體有效（附 1 點 Info 註記）**：`character.test.ts:81-88` 驗證石魔 `torso >= 72`、`armL >= 46`（舊版缺幾何必失敗），且 `battle.spec.ts:88` 實戰哈根斷言 `errors === []`（舊版噴 3 errors 必失敗）。註：`character.test.ts:63-80` 的 `console.error` spy 跑在 `mergedCache` 已被第 38-60 行預熱之後（詳見 §4） | **Closed (Verified)** |
| **BUG-V2-03** | Minor | 新增 `src/scene/viewFit.ts` 以真實相機投影反求最小 `k ∈ [1, 2.6]` 使第 8 列（含棋子高度 `y=0.95`）與第 1 列完整落於上下 HUD 之間；`ChessScene.tsx:107-109` 同步放大 `<fog>` 距離 | 獨立 18 組合實測全部 `rank8 >= topBottom + 22px`、`rank1 <= bottomTop - 113px`、最小亮度 `67.8`；Playwright 24 項 `[BUG-V2-03]` 全過；親視新版 `battle-en-desktop.jpg`、`battle-vi-desktop.jpg`、`battle-en-ipad.jpg` 與 `qa-hagen-golem-fixed.png` 確認零遮擋且清晰明亮 | **強**：`tests/scene/viewFit.test.ts` 8 項涵蓋 7 組視窗與單調性；`tests/e2e/layout.spec.ts:122-147` 實測 8 情境 × 3 尺寸 | **Closed (Verified)** |
| **BUG-V2-04** | Minor | `src/ui/DeckBuilder.tsx:80` 改傳 `{ slot, file }`；5 語系 `src/i18n/locales/*.ts` 更新 `deck.slotPick`、`deck.err.slotMismatch` 並移除 `deck.row.back`/`pawn` 之 `(Row 1)/(Row 2)` | 5 語編隊頁與圖鑑實測 0 命中 `rook_a`／`Row n`；親視 `deck-zh-TW-desktop.jpg`（`後排`、`士兵排`、`槽位：城堡（A）— 選擇兵種`）與 `deck-vi-iphone.jpg`（`Hàng sau`、`Hàng tốt`、`Ô: Xe (A) — chọn binh chủng`）皆自然完整 | **強**：`tests/i18n/i18n.test.ts:142-154` 掃描全部 5 語字典值；`tests/e2e/i18n.spec.ts:222-235` 逐語點選實機 DOM 檢查 | **Closed (Verified)** |
| **BUG-V2-05** | Info | `vite.config.ts:6` 改為 `import { workboxOptions } from './pwa.config.ts';` | `npm run build`、`npm test`、`vite preview` 全程 **0 Vite 警告** | 由建置輸出與 `tsc`/`lint` 直接驗證 | **Closed (Verified)** |

---

## 4. 新發現事項與已知限制／真機待確認項目

### 4.1 本輪新發現（僅 1 項 Info 測試衛生註記，0 產品缺陷）
- **QA-NOTE-R2-01（Info／非產品缺陷）**：`tests/scene/character.test.ts:63-80`（`mergedFor 對 16 種 × 2 陣營皆成功，且無 console.error／stderr`）在檔案中位於第 38–60 行 `describe('三角形數...')` 之後；因 `kit.ts:116` 的模組級 `mergedCache` 已於前段被 16 種 × 2 陣營填滿，此測試安裝 `vi.spyOn(console, 'error')` 後呼叫 `mergedFor(d, f)` 會直接命中快取而不會重跑 `mergeJoint`。雖因 `kit.ts:141` 失敗會直接 `throw`、加上第 81–88 行石魔面數下限斷言及 `battle.spec.ts` 哈根 E2E 仍可有效攔截回歸，但若日後調整測試，建議將該 spy 測試移至檔案最前段或提供測試用重算路徑，讓 spy 本身亦具獨立攔截力。

### 4.2 已知限制與真機待確認項目（延續第 1 輪，發佈前追蹤）
1. **iPhone / iPad 真機 Safari 未實測**：自動化測試全數於 Windows Chromium ＋ SwiftShader 執行；合併上線前建議於真機 Safari 抽測 3D 幀率（≥ 24 FPS）、WebGL Context 穩定度、PWA Standalone Safe Area、Web Audio 首次觸控解鎖與越／日／韓系統字形。
2. **真實 Draco 壓縮 `.glb` 端到端解碼**：目前 `manifest.json` 全部 `glbUrl: null`，雖已實證 `/draco/` runtime `CacheFirst` 離線可讀且 `SkeletonUtils`／`AnimationMixer` 單元測試通過，但實際匯入外部 Draco `.glb` 時仍建議做一次實檔驗收。
3. **五語母語潤稿**：日／韓／越文譯名建議上線前安排母語審閱。

---

## 5. 視覺截圖複核清單（全數親自檢視通過）
- [battle-en-desktop.jpg](../../screenshots/v2/battle-en-desktop.jpg)：3 天氣＋展開說明＋播報條同時開啟，第 1～8 列完整可視、零遮擋、亮度自然。
- [battle-vi-desktop.jpg](../../screenshots/v2/battle-vi-desktop.jpg)：越文長字串與雙重變音符號無裁切，第 1～8 列完整可視。
- [battle-en-ipad.jpg](../../screenshots/v2/battle-en-ipad.jpg)：iPad 1024×768 橫向 3 天氣展開下，第 1～8 列完整可視、無遮擋。
- [deck-zh-TW-desktop.jpg](../../screenshots/v2/deck-zh-TW-desktop.jpg)：`後排`／`士兵排`／`槽位：城堡（A）— 選擇兵種`，零內部鍵名與 `(Row n)`。
- [deck-vi-iphone.jpg](../../screenshots/v2/deck-vi-iphone.jpg)：`Hàng sau`／`Hàng tốt`／`Ô: Xe (A) — chọn binh chủng`，直向排布整齊無裁切。
- `C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown-v2\round2\qa-hagen-golem-fixed.png`：第 4 關哈根對局（白方 `a1`＋黑方 `a8`/`h8` 共 3 隻 `u_golem`），石魔軀幹巨岩與雙臂完整、第 8 列不被播報條遮擋、0 Console errors。

---

## 6. 結束狀態確認
- `git branch --show-current`：`nealhuang0107/v2-phase2a`（HEAD `17a5eb4`）
- `git status --short`：**完全乾淨（0 修改、0 未追蹤檔）**
- 背景伺服器確認：Port `4173`（preview）與 Port `5173`（dev）均為 `listening: False`，無殘留背景程序。
