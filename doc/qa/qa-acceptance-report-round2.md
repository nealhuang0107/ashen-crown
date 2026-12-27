# 《灰燼王座：秘法棋局》（Ashen Crown: Arcane Gambit）MVP QA 第 2 輪複測驗收報告

- **受測分支**：`qa-fix-1`（疊於 `m3-meta` 之上，工作區：`C:/Users/wratt/orca/workspaces/ashen-crown/m1-engine`）
- **最新 Commit**：`3670e91`
  - `3670e91` docs: 更新截圖（含 iPhone 直向）
  - `4878590` fix(ui,scene): BUG-03/04/05 手機版面與鏡頭、Info 項目；新增 iphone 專案與版面測試
  - `fb7c670` fix(engine,storage): BUG-01 將死判定統一（天氣到期）、BUG-02 起始收藏逐項補齊；附測試
  - `cbdc93f` feat(meta): M3 測試（存檔/進度/音效/效能 Vitest；戰役/編隊/酒館/圖鑑/離線 Playwright）、截圖、文件、PWA precache 衝突修正
  - `169170d` feat(meta): 存檔/遷移、戰役與獎勵、編隊、酒館、音效、圖鑑、PWA、分包、捕獲動畫（M3 主體）
- **依據文件**：測試計畫 v1.3（`C:\Users\wratt\.orca\bots\nono\memory\ashen-crown-test-plan.md`）、第 1 輪報告（`qa-acceptance-report.md`）、`doc/dev/M3-acceptance-notes.md`
- **驗收方式**：全唯讀靜態檢查 + Vitest 全量重跑 + 獨立邊界驗證腳本 + Playwright 全 5 專案 E2E 重跑 + 實圖視覺檢視 + 第 2 輪針對性回歸腳本（所有臨時產物皆存於 `C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown\round2\`）

---

## 1. 總結

- **驗收結論**：**Pass（建議放行 MVP）**
  - 第 1 輪提出的 **BUG-01～BUG-06 及 4 項 Info 全部已修復並實證驗證關閉**，無引入新功能回歸缺陷。
  - 所有自動化測試（靜態型別／Lint／建置／Vitest 196 項／Playwright 全 5 專案 62 項）皆**一次全數通過、0 失敗、0 逾時、0 Console/Page/WebGL 錯誤**。
  - 剩餘僅為真機 iOS Safari 人工實測項目（非自動化環境可替代）。

---

## 2. 各項驗證統計

| 驗證項目 | 指令／範圍 | 結果 | 關鍵數據 |
|---|---|---|---|
| **TypeScript** | `npx tsc --noEmit` | **PASS** | 0 errors |
| **ESLint** | `npm run lint` | **PASS** | 0 errors / 0 warnings |
| **Production Build & PWA** | `npm run build` | **PASS** | 351ms，0 warnings；`three` 754.85 kB（lazy load）；**`dist/sw.js` 預快取精簡為 16 筆（1321.90 KiB），完全零重複** |
| **Vitest 全量** | `npm test` | **PASS** | **17 檔全部通過、196 / 196 測試通過、0 失敗、0 略過**（34.01s）；含 `bug01-expiring-weather.test.ts`（4 項）、`bug02-sanitize.test.ts`（3 項）與 `audio-perf.test.ts` 新增鏡頭測試（2 項） |
| **AI 效能與壓力測試** | `tests/engine/ai.test.ts` | **PASS** | 深度 3（196 步）：平均 **38.8ms**、最大 **142.3ms**；20 局 AI vs AI（1352 步）：**0 非法步、0 例外、0 吃王**、最大單步 **179.7ms**（平均 ~19.0ms，皆 ≤ 500ms） |
| **獨立引擎／存檔腳本** | `verify-engine-edge.mjs` | **PASS** | 10 / 10 邊界案例全數通過：BUG-01（`refreshStatus` 與 `playSpell` 皆判 `checkmate` 黑勝）與 BUG-02（僅留 `u_gryphon` 仍產出合法 10 張牌組）均實證關閉 |
| **Playwright E2E 全量** | `npx playwright test --grep-invert "截圖"` | **PASS** | **62 / 62 一次全部通過、0 失敗、0 略過**（10.2m）：`desktop` 20/20、`ipad` 20/20、`iphone` (390×844) 20/20、`offline-desktop` 1/1、`offline-ipad` 1/1（排除會覆寫追蹤檔 `doc/screenshots/*.png` 的 `screenshots.spec.ts` 3 項測試以嚴守唯讀原則） |
| **第 2 輪針對性回歸** | `round2/verify-round2-extra.mjs`（對 `npm run preview`） | **PASS** | 0 Page/Console Error；驗證 `390×844` 展開天氣說明仍無重疊、重置視角維持直向倍率、桌機／iPad 8×8 棋盤位於 HUD 與手牌之間、首勝滿張折算文字正確顯示 |

---

## 3. BUG-01～BUG-06 與 4 項 Info 逐項關閉確認表

| 編號 | 嚴重度 | 狀態 | 修正位置與本輪驗證證據 |
|---|---|---|---|
| **BUG-01** | Major | **已關閉 (Verified)** | `src/engine/rules.ts:311` 新增統一函式 `inCheckForMate`；`src/engine/game.ts:150, 172`（`refreshStatus`、`playSpell`）與 `src/engine/ai.ts:85, 96, 116`（`terminalScore`）全面對齊。`tests/engine/bug01-expiring-weather.test.ts`（4 項）與獨立腳本 `verify-engine-edge.mjs`（`case1_expiringEnemyFrost`）均證實無牌、解圍失敗、AI 評分一致判將死黑勝。 |
| **BUG-02** | Minor | **已關閉 (Verified)** | `src/storage/saveStore.ts:85` 改為對 `STARTER_COLLECTION` 逐項取 `Math.max`。`tests/meta/bug02-sanitize.test.ts`（3 項）與 `verify-engine-edge.mjs`（`case2_saveSanitizeNoSpells`）均證實收藏僅留 `u_gryphon: 1` 時保留原卡並補回起始收藏，產出 10 張合法牌組且 `validateLoadout` 為 `ok: true`。 |
| **BUG-03** | Major | **已關閉 (Verified)** | `src/ui/BattleHUD.tsx:120, 127` 限制 `w-[calc(100%-1rem)] max-w-full` 與 `w-full max-w-full overflow-x-auto`，`src/ui/CardView.tsx:20` 小螢幕卡寬調整為 `w-[68px] p-1`。`tests/e2e/layout.spec.ts` 在 `desktop`/`ipad`/`iphone` 全數通過；實看 `doc/screenshots/iphone-battle.png`、`iphone-casting.png` 與 [iphone-390-weather-tip.png](screenshots/round2/iphone-390-weather-tip.png)，5 張手牌與 5 個魔力徽章完整呈現、零裁切。 |
| **BUG-04** | Major | **已關閉 (Verified)** | `src/ui/BattleHUD.tsx:86, 102` 將右側 5 鈕移入 `hud-top` 下方獨立 `relative flex-1` 容器內（`top-2`）。`layout.spec.ts` 驗證 0/1/3 個天氣標籤及展開天氣說明皆不重疊；實測 [iphone-390-weather-tip.png](screenshots/round2/iphone-390-weather-tip.png) 中 3 天氣展開說明 `hudBottom=226px`、`resetBtnTop=242px`，留有 16px 清楚間距。 |
| **BUG-05** | Major | **已關閉 (Verified)** | `src/scene/perf.ts:15-28` 新增 `cameraDistanceScale(aspect)`，`src/scene/ChessScene.tsx:106-117, 152, 194, 241` 隨長寬比拉遠鏡頭、同步放大霧距（`16*camScale..34*camScale`）、`far=200` 與 `maxDistance`，並於 `controls.saveState()` 保存為重置視角基準。`layout.spec.ts` 驗證 8 欄與四角全在視窗內且亮度均值 > 22；實測 `390×844` 按下「重置視角」後鏡頭維持 `y=28.16, z=27.44`（不退回橫向距離）；`iphone-battle.png` 完整可見 `a`～`h` 欄與四角燭台，明亮度正常。 |
| **BUG-06** | Minor | **已關閉 (Verified)** | `tests/e2e/helpers.ts:31` 將 `expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 })` 放寬至 15 秒。本輪 62 項跨裝置 E2E（含 `ipad` 20 項、`iphone` 20 項）一次 100% 通過，零逾時。 |
| **BUG-07 #1** | Info | **已關閉 (Verified)** | `src/ui/BattleHUD.tsx:123` 施法目標提示已加 `rounded bg-[#121318]/90 px-3 py-1 shadow` 深色底框（見 `doc/screenshots/hud-casting.png`、`iphone-casting.png`），對比度清晰。 |
| **BUG-07 #2** | Info | **已關閉 (Verified)** | `src/ui/CampaignScreen.tsx:31` 改用 `.filter(Boolean).join('・')`，已解鎖對手副標尾端多餘 `・` 已消除（見 `doc/screenshots/campaign.png`）。 |
| **BUG-07 #3** | Info | **已關閉 (Verified)** | `vite.config.ts:32` 自 `globPatterns` 移除 `png` 與 `webmanifest`，`dist/sw.js` 預快取從 21 筆降為 **16 筆**，確認零重複項且 `offline-desktop` / `offline-ipad` 離線開局對弈均通過。 |
| **BUG-07 #4** | Info | **已關閉 (Verified)** | `src/ui/BattleHUD.tsx:158` 新增 `s.reward.unitRefund > 0` 折算說明。實測 [desktop-refund-reward.png](screenshots/round2/desktop-refund-reward.png) 勝利結算畫面明確顯示：`首勝獎勵：+120 金幣（招牌卡已達收藏上限，折算 +20 金幣已含於總額）`。 |

---

## 4. 新發現問題與回歸觀察

- **新發現 Blocker / Critical / Major / Minor 缺陷**：**0 項**。
- **Info 級微幅視覺觀察（不影響放行）**：
  - 於桌機 `1280×800` 與 iPad `1024×768`（見 `doc/screenshots/board.png`、[ipad-1024-battle.png](screenshots/round2/ipad-1024-battle.png)），因 `Bridge` 掛載時明確套用 `c.target.set(0, 0, 2.1); c.update()`，棋盤較第 1 輪略向上移，上方兩支燭台火苗緊鄰／略入半透明 `hud-top` 底緣；惟 8×8 棋盤全部 64 格（`a8` 實測 `y=123.1px`［桌機］、`118.2px`［iPad］，皆遠低於 `hudBottom=80px`）與雙方 32 顆棋子均完整可見且可正常點擊，無操作遮擋。

---

## 5. 剩餘已知限制與人工真機待確認項目

1. **iOS 真機 Safari / PWA 實測**（無法以 Windows Chromium 模擬完全替代）：
   - iPad / iPhone Safari「加入主畫面」全螢幕獨立執行與圖示顯示。
   - 實體 Safe Area（動態島／瀏海與底部 Home Indicator）避讓。
   - iOS Safari 首次手勢解鎖 Web Audio（`pointerdown` → `sound.unlock()`）與靜音切換。
   - 真機高畫質／省電模式實測幀率 ≥ 24 FPS 與長時間對弈 WebGL 穩定性。
2. **既定架構取捨**（見 `doc/dev/M3-acceptance-notes.md`）：`three.js` 主 chunk 約 755 kB（lazy load）；抽卡／首勝新卡需至編隊頁手動替換；MVP 不含 Capacitor 原生打包與雲端同步。

---

## 6. 工作區與背景程序乾淨度確認

- `git branch --show-current`：`qa-fix-1`
- `git status`：`On branch qa-fix-1 / nothing to commit, working tree clean`
- Port `4173` / `4174` / `4175` / `5173` 監聽檢查：**無任何殘留背景伺服器**
- 本輪新增產物皆位於 `C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown\round2\`：
  - `verify-round2-extra.mjs`、`round2-extra-results.json`
  - [iphone-390-weather-tip.png](screenshots/round2/iphone-390-weather-tip.png)、[desktop-refund-reward.png](screenshots/round2/desktop-refund-reward.png)、[ipad-1024-battle.png](screenshots/round2/ipad-1024-battle.png)
