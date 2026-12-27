# 《灰燼王座：秘法棋局》（Ashen Crown: Arcane Gambit）MVP QA 驗收報告

- **受測分支**：`m3-meta`（工作區：`C:/Users/wratt/orca/workspaces/ashen-crown/m1-engine`）
- **最新 Commit**：`cbdc93f`（近 5 筆：`cbdc93f`, `169170d`, `4b332bb`, `e526ad3`, `d7b38ee`）
- **依據文件**：測試計畫 v1.3（`C:\Users\wratt\.orca\bots\nono\memory\ashen-crown-test-plan.md`）、規格書 v1.3（`doc/spec/ashen-crown-design-v1.3.md`）、`doc/dev/M3-acceptance-notes.md`
- **驗收方式**：全唯讀靜態稽核 + 自動化測試（TypeScript / ESLint / Vite Build / Vitest / Playwright）+ 獨立臨時腳本實證與跨裝置截圖（所有產物皆存於 `C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown\`，零修改專案追蹤檔）

---

## 1. 總結

- **驗收建議**：**Fail（未達全平台放行門檻；建議先修復 4 項 Major 缺陷後重驗）**
  - **桌面 `1280×800` 與 iPad 橫向 `1024×768`**：核心玩法、3D 棋盤、戰役、編隊、酒館抽卡、存檔修復、離線 PWA 與 AI 效能皆表現優異，達可放行水準。
  - **阻擋全面放行主因**：
    1. 測試計畫 **U-03** 明訂 **iPhone 直向 `390×844`** 須無手牌裁切與按鈕重疊，但實測發現 3 項 Major 版面問題（5 張手牌左右裁切且無法水平捲動、頂部 HUD 與右側控制鈕重疊、直向鏡頭預設裁切棋盤 `a/b/g/h` 四欄）。
    2. 規則引擎發現 1 項 Major 邊界邏輯不一致：`src/engine/game.ts:148`（`refreshStatus`）在對手冰霜／濃霧即將到期（`turnsLeft=1`）導致我方無合法步時僅判 `isInCheck(state)` 而誤判逼和，與 `playSpell`（第 169 行）判將死互相矛盾。
- **關鍵數據統計**：
  - **靜態檢查與建置**：`tsc --noEmit` 通過（0 errors）、`npm run lint` 通過（0 errors/warnings）、`npm run build` 通過（343ms，0 warnings，PWA precache 21 entries / 1351.21 KiB）。
  - **Vitest 單元／規則／Meta 測試**：**15 檔全部通過，187 / 187 測試通過，0 失敗，0 略過**（耗時 36.10s）。
  - **AI 壓力與效能測試**：
    - 深度 3（5 位對手配置、196 步）：**平均 34.7ms、最大 109.3ms**（≤ 500ms 門檻）。
    - 連續 20 局 AI vs AI（1352 步）：**0 非法步、0 例外、0 吃王（`king_captured`）、最大單步 254.0ms**（平均約 21.2ms，≤ 500ms 門檻；結果 `checkmate: 18, draw: 1, playing: 1`［達 160 半回合迴圈上限］）。
  - **Playwright 現有 E2E 套件（`--grep-invert "截圖"`）**：首輪 **27 通過 / 1 失敗 / 0 略過**（另 `tests/e2e/screenshots.spec.ts` 含 2 項截圖測試：桌機執行 2 項、iPad 因 `test.skip(info.project.name !== 'desktop')` 略過 2 項；為遵守唯讀限制避免覆寫追蹤中的 `doc/screenshots/*.png`，未直接原地執行該檔）。唯一失敗項目 `[ipad] battle.spec.ts:23` 係 `helpers.ts:31` 預設 5 秒 `toBeVisible()` 逾時，單獨重跑即通過（15.9s）。
  - **獨立補充驗證（`npm run preview`）**：
    - `1280×800` 與 `1024×768`：0 版面重疊／裁切、0 Console Error、0 Page Error。
    - `390×844`：0 Console Error、0 Page Error；主選單／戰役／編隊／酒館／圖鑑／重整持久化皆正常，惟 **3D 對局畫面有 3 項 Major 版面問題**。
    - **AI 施法彈窗展示時間（T-04）**：實測 `1009.6ms`（≥ 900ms）。
    - **損壞存檔恢復（U-06）**：寫入壞 JSON `{BAD_JSON_CORRUPT` 後重整安全恢復預設 150 金幣、顯示警示並備份至 `ashen_crown_save_v1_corrupt`，無白屏、0 Console Error。
    - **Manifest 404 回退（U-02）**：攔截 `/assets/models/manifest.json` 回傳 404 時安全回退程式化 32 顆 PBR 棋子，0 Page/Console Error。
    - **WebGL Context Lost**：觸發事件正確顯示友善恢復提示，觸發 `webglcontextrestored` 後正確清除。

---

## 2. 測試計畫矩陣通過／失敗／略過清單

### 2.1 六大關鍵規則邊界（K-01～K-25）

| 編號 | 結果 | 驗證依據 |
|---|---|---|
| K-01～K-04 | **PASS** | `matriarch-sovereign.test.ts`、`v13.test.ts`、`spells2.test.ts`、`verify-engine-edge.mjs`（含破盾後禁用 `s_aegis`） |
| K-05～K-10 | **PASS** | `armor-units.test.ts`、`spells-weather.test.ts`（直線 2 格、阻擋/距離/斜線禁射、禁射王、冰霜停射、濃霧可射、雨中停射） |
| K-11～K-14 | **PASS** | `spells2.test.ts`、`verify-engine-edge.mjs`（束縛 `u_ranger` 同樣禁止遠程射擊、不構成將軍、End Phase 解除、禁指定王） |
| K-15～K-18 | **PASS** | `armor-units.test.ts`、`geometry.test.ts`（黑白 8 格偏移順序逐格驗證、跳過敵底線、吃兵/上限 2 次/無空格/破盾皆不召喚不耗次數） |
| K-19～K-22 | **PASS** | `matriarch-sovereign.test.ts`、`verify-engine-edge.mjs`（雙旗標、士兵淋雨女爵不淋雨仍生效、光環內破甲同標記 `consumed`、女爵淋雨或陣亡失效） |
| K-23～K-25 | **PASS**（含 1 邊界缺陷見 BUG-01） | `rescue.test.ts`（常規情境皆通過；惟對手冰霜將於下回合到期之邊界存在 `refreshStatus` 與 `playSpell` 矛盾，詳見 BUG-01） |

### 2.2 核心規則、狀態機、編隊與天氣（B/A/W/T/D/Z）

| 編號 | 結果 | 驗證依據 |
|---|---|---|
| B-01～B-03 | **PASS** | `basic.test.ts`、`v13.test.ts`（6 基礎兵種、升變全新無護甲非士兵標準皇后、無過路兵與王車易位） |
| A-01～A-03 | **PASS** | `armor-units.test.ts`、`spells-weather.test.ts`、`spells2.test.ts`（上限 1 層、破盾退回不計吃子但重置 50 半回合、抵擋 `s_pyre`/`s_scorch`） |
| W-01～W-03 | **PARTIAL FAIL（BUG-01）** | 灰燼領主持甲逼和、50 半回合與 100 完整回合和局皆通過（`basic.test.ts`、`v13.test.ts`）；但對手天氣到期導致無步時 `refreshStatus` 誤判逼和（BUG-01） |
| T-01～T-04 | **PASS** | `basic.test.ts`、`spells-weather.test.ts`、`gameStore.test.ts`、實測 AI 施法彈窗 `1009.6ms ≥ 900ms` |
| D-01～D-05 | **PASS** | `deck-packs.test.ts`、`progress.test.ts`、`meta.spec.ts`（含 5 位 AI 頭目牌組全數通過 20 統御與 10 魔法驗證） |
| Z-01～Z-05 | **PASS** | `geometry.test.ts`、`spells-weather.test.ts`（A–D 戰區、第 4 次 Start Phase 消散、同區覆蓋與多區共存、冰霜/濃霧/大雨效果） |

### 2.3 完整 22 張卡池（§4）

- **10 張特殊兵種卡**（`u_vanguard`, `u_pikeman`, `u_assassin`, `u_gryphon`, `u_ranger`, `u_arcanist`, `u_golem`, `u_necromancer`, `u_matriarch`, `u_sovereign`）：**全數 PASS**（含黑曜術士 `min(6, mana+2)` 與手牌滿 5 張不爆牌、攻城石魔受濃霧限 2 格與雨中回歸標準城堡、灰燼領主雨中保甲）。
- **12 張魔法／天氣卡**（`s_frost`, `s_fog`, `s_rain`, `s_clear`, `s_aegis`, `s_gale`, `s_snare`, `s_pyre`, `s_scorch`, `s_warhorn`, `s_swap`, `s_gambit`）：**全數 PASS**（含 v1.3 反瞬殺敵王統一護欄、暗影換位正反序目標皆合法、換位升變去甲、換位束縛棋子保留束縛、晴空無天氣純抽 1 張與滿手不爆牌）。

### 2.4 戰役、抽卡與 AI（C/P/AI）

| 編號 | 結果 | 驗證依據 |
|---|---|---|
| C-01～C-03 | **PASS** | `progress.test.ts`、`metaStore.test.ts`、`meta.spec.ts`（150 金幣、開放第 1/2 關、首勝不重發、自由對戰 80/110/150、敗場 25、≤3 回合認輸 0、和局 40） |
| P-01～P-03 | **PASS** | `deck-packs.test.ts`、`progress.test.ts`、`meta.spec.ts`（100 金幣 3 張、大樣本 70/25/5 與 85/15、第 6 包提前出傳說歸零且第 3 張回歸 85/15、重複分解 20/35/60） |
| AI-01～AI-02 | **PASS** | `ai.test.ts`（深度 3 max 109.3ms / avg 34.7ms；20 局 AI vs AI max 254.0ms、0 非法步、0 例外；啟發式不亂丟牌、會施法解圍） |

### 2.5 3D、響應式、PWA 與存檔（U-01～U-07）

| 編號 | 結果 | 驗證依據與備註 |
|---|---|---|
| U-01 | **PARTIAL FAIL（BUG-05）** | 桌面（無遮擋 84.5%）與 iPad（80.0%）3D 棋盤、燭台、高亮與護甲環表現優良；但 `390×844` 直向預設鏡頭裁切棋盤 `a/b/g/h` 四欄（BUG-05） |
| U-02 | **PASS** | `manifest.json` 全為 `null` 且攔截 404 時皆安全回退程式化棋子，0 錯誤 |
| U-03 | **FAIL（BUG-03、BUG-04）** | `1280×800`、`1024×768` 完全通過；`390×844` 出現 5 張手牌左右裁切無捲動（BUG-03）及頂部 HUD 與右側按鈕重疊（BUG-04） |
| U-04 | **PASS** | `OrbitControls` 限制 `minPolarAngle=15°`、`maxPolarAngle=65°`（換算仰角精確為 `25°–75°`）；重置視角、畫質切換（`[1,2]`/`[1,1.25]`、省電關陰影與粒子減半至 140 ≤ 300）、音效開關與持久化均驗證通過 |
| U-05 | **PASS** | `manifest.webmanifest`、192/512/maskable 圖示、`apple-mobile-web-app-*`、`viewport-fit=cover`、Safe Area 與 SW 離線開局對弈（`offline-desktop`、`offline-ipad`）全數通過 |
| U-06 | **PASS（含 1 邊界缺陷 BUG-02）** | `ashen_crown_save_v1` 結構與欄位一致、重整持久化與壞 JSON 修復通過；但收藏遭竄改僅留 1 張兵種卡（0 張魔法卡）時修復產出 0 張牌組（BUG-02） |
| U-07 | **PASS** | 全程所有測試與獨立腳本皆為 **0 uncaught pageerror、0 Console error、0 WebGL 異常**，`webglcontextlost` 處理驗證通過 |

---

## 3. 缺陷與問題清單

### BUG-01（Major）｜引擎規則：對手天氣即將到期導致無合法步時，`refreshStatus` 誤判逼和（與 `playSpell` 矛盾）
- **檔案與行號**：`src/engine/game.ts:148`（另 `src/engine/ai.ts:88, 106` 有相同判斷）
- **重現步驟**：
  1. 建置盤面：`wk@a1`, `br@b8`, `br@a5`, `bk@h8`，白方回合；戰區 C 存在黑方施放之 `s_frost`（`turnsLeft: 1, caster: 'b'`）。
  2. 比較情境 A（`hand: { w: [] }`）執行 `refreshStatus` 與情境 B（`hand: { w: ['s_snare', 's_gambit'] }`）白方施放無法解圍之 `s_gambit` 執行 `playSpell`。
  3. 驗證腳本：`C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown\verify-engine-edge.mjs`（`case1_expiringEnemyFrost`）。
- **預期結果**：因 `legalMoves` 依 §3.8-4 採 `tickWeather(state.weather, opp(color))` 評估敵方下回合天氣結算後之自王安全，兩情境下白王皆無合法步且於敵方回合立即受將死威脅，應一致判定為 `checkmate`（黑勝），AI 亦不應將此局面評估為和局（0 分）。
- **實際結果**：
  - 情境 A（無牌）：`legalMoves=0`、`isInCheckNow=false`、`inCheckDuringEnemyTurn=true`，`refreshStatus` 僅查 `isInCheck(state)`，回傳 **`{ status: "stalemate", winner: null }`**（和局）。
  - 情境 B（有 `s_snare` + `s_gambit` 且誤出 `s_gambit`）：`playSpell`（第 169 行）查 `inCheckDuringEnemyTurn(...) || isInCheck(...)`，回傳 **`{ status: "checkmate", winner: "b" }`**（黑勝）。
- **建議修正**：將 `src/engine/game.ts:148` 及 `src/engine/ai.ts:88, 106` 的 `isInCheck(state)` 統一改為 `isInCheck(state) || inCheckDuringEnemyTurn(state.board, state.weather, me)`。

### BUG-02（Minor）｜存檔修復：收藏遭竄改為僅含非魔法卡時，`sanitize()` 產出 0 張不合法魔法牌組
- **檔案與行號**：`src/storage/saveStore.ts:83-84`、`src/storage/saveStore.ts:100-103`
- **重現步驟**：
  1. 呼叫 `sanitize({ version: 1, gold: 100, collection: { u_gryphon: 1 }, activeLoadout: { unitSlots: {}, spellDeck: ['s_frost'] } })`（見 `verify-engine-edge.mjs` `case2_saveSanitizeNoSpells`）。
- **預期結果**：註解明確寫明「起始牌組成員至少保有（避免損毀後無牌可打）」，修復後應永遠產出通過 `validateLoadout` 的合法 10 張魔法牌組。
- **實際結果**：因 `Object.keys(out.collection).length === 1 !== 0`，未補回 `STARTER_COLLECTION`，導致 `activeLoadout.spellDeck` 長度為 **0**，`validateLoadout` 回傳 `ok: false`（`魔法牌組必須剛好 10 張（目前 0）`）。
- **建議修正**：在 `sanitize()` 中對 `STARTER_COLLECTION` 逐項取 `Math.max(col[id] ?? 0, minCount)`，確保起始 10 張魔法卡永不遺失。

### BUG-03（Major）｜iPhone `390×844`（U-03）：持滿 5 張手牌時左右兩側卡牌嚴重裁切且無法水平捲動
- **檔案與行號**：`src/ui/BattleHUD.tsx:120, 127`
- **重現步驟**：
  1. 以 `390×844` 視窗進入 3D 對局，使玩家持有 5 張手牌（例如回合 2 抽牌後或施放 `s_gambit` 後）。
- **預期結果**：5 張手牌完整顯示，或可於 `390px` 寬度內水平捲動瀏覽且不裁切卡面與魔力徽章。
- **實際結果**：因外層 `flex-col items-center` 未限制寬度且 `hand` 缺 `w-full max-w-full`，`hand` 容器撐寬至 `448px`（`x=-29..419`，`clientWidth=448, scrollWidth=448`），導致第 1 張卡（`x=-21`, 魔力徽章完全被切）與第 5 張卡（`right=411`）均遭視窗裁切且無法捲動。
- **截圖證據**：
  - [iphone-390-battle-5cards-weather.png](screenshots/iphone-390-battle-5cards-weather.png)
  - [iphone-390-casting.png](screenshots/iphone-390-casting.png)
- **建議修正**：為外層容器加上 `w-full max-w-full`，為 `hand` 加上 `w-full max-w-full justify-start sm:justify-center`（或於 `<640px` 縮小卡寬為 `w-[68px]` + `gap-1.5`，讓 5 張牌總寬 ≤ `374px` 免捲動完整呈現）。

### BUG-04（Major）｜iPhone `390×844`（U-03）：頂部 HUD 折行後與右側控制按鈕列重疊遮擋
- **檔案與行號**：`src/ui/BattleHUD.tsx:58, 111`
- **重現步驟**：
  1. 以 `390×844` 視窗進入 3D 對局（一般無天氣即重疊 1 鈕；場上有 2～3 個天氣標籤時重疊達 3 鈕）。
- **預期結果**：`hud-top` 與右側按鈕（重置視角、畫質、圖鑑、音效、認輸）各自獨立不重疊。
- **實際結果**：右側按鈕寫死 `absolute right-2 top-28`（`y=112`），而 `390×844` 下 `hud-top` 折行後高度達 `122px`（無天氣，`bottom=130`）至 `178px`（3 天氣，`bottom=186`），導致 `btn-reset-view`（`y=112..136`）、`btn-quality`（`y=140..164`）、`btn-codex`（`y=168..192`）直接疊蓋在 `hud-top` 區域上。
- **截圖證據**：
  - [iphone-390-battle-4cards.png](screenshots/iphone-390-battle-4cards.png)
  - [iphone-390-battle-5cards-weather.png](screenshots/iphone-390-battle-5cards-weather.png)
- **建議修正**：勿用寫死 `top-28` 的絕對定位；改將右側按鈕置於 `hud-top` 下方獨立的 flex 中間層（`relative flex-1` 內的 `absolute right-2 top-2`），即可自動跟隨 `hud-top` 高度絕不重疊。

### BUG-05（Major）｜iPhone `390×844`（U-01/U-03）：直向視窗 3D 預設鏡頭裁切棋盤 `a/b/g/h` 四欄
- **檔案與行號**：`src/scene/ChessScene.tsx:222`
- **重現步驟**：
  1. 以 `390×844` 直向視窗進入任意對局（不手動縮放）。
- **預期結果**：預設視角應可一眼看到完整 8×8 棋盤與雙方全數 16 顆棋子。
- **實際結果**：因 Three.js `fov: 40` 為垂直視角，在直向長寬比 `390/844 ≈ 0.46` 下水平可視範圍劇減，預設距離 `[0, 10, 11.1]` 僅能看到中央 `c/d/e/f` 四欄，雙方城堡、騎士與邊線士兵（`a/b/g/h` 欄）皆被裁出畫面外，且玩家每局都須手動雙指縮遠。
- **截圖證據**：
  - [iphone-390-battle-4cards.png](screenshots/iphone-390-battle-4cards.png)
  - [iphone-390-battle-5cards-weather.png](screenshots/iphone-390-battle-5cards-weather.png)
- **建議修正**：於 `ChessScene` 依 `size.width / size.height`（`aspect < 1` 時）動態調高 `fov`（或拉遠初始鏡頭距離與 `maxDistance`）以確保水平方向可完整容納 8 格寬度（約 9.5 世界單位）。

### BUG-06（Minor）｜E2E 測試穩定性：`helpers.ts` 預設 5 秒逾時在 SwiftShader 環境下易導致 iPad 測試間歇性失敗
- **檔案與行號**：`tests/e2e/helpers.ts:31`
- **重現步驟**：執行完整 Playwright E2E 套件時，`[ipad] battle.spec.ts:23` 在等待 lazy-loaded `ChessScene` 掛載 `<canvas>` 時於 5000ms 逾時失敗；單獨重跑即通過（15.9s）。
- **建議修正**：將 `expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 })` 放寬逾時。

### BUG-07（Info）｜細節打磨觀察（不阻擋放行）
1. **施法目標提示字幕缺少深色底框**（`src/ui/BattleHUD.tsx:123`）：桌機與手機下「點選棋盤目標（…）」白字直接壓在白方棋子上對比度偏低（見 `doc/screenshots/hud-casting.png`）。
2. **戰役未鎖定項目多餘尾點**（`src/ui/CampaignScreen.tsx:28`）：已解鎖對手副標顯示 `入門・難度 ★☆☆・` 多出一個尾端 `・`（見 `doc/screenshots/campaign.png`）。
3. **SW 預快取清單重複項目**（`dist/sw.js`）：4 個圖示與 `manifest.webmanifest` 在 `precacheAndRoute` 陣列出現兩次（相同 URL 與 revision，Workbox 執行期可容錯不報錯，屬 `vite-plugin-pwa` `includeAssets` 與 `globPatterns` 重疊所致）。
4. **首勝獎勵卡已滿折算提示**（`src/ui/BattleHUD.tsx:161`）：當首勝招牌卡已達收藏上限折算金幣時，結果畫面僅加總顯示 `+460 金幣` 未附註「招牌卡已滿折算 +60」。

---

## 4. 已知限制與人工真機待確認項目

整理自 `doc/dev/M3-acceptance-notes.md` 與本次驗收觀察：
1. **iOS 真機 Safari / PWA 實測（必測）**：本次 iPad（`1024×768`）與 iPhone（`390×844`）均以 Chromium + 觸控模擬與軟體 WebGL（SwiftShader）執行，**尚未於真實 iPad / iPhone Safari 驗證**：
   - 「加入主畫面（Add to Home Screen）」全螢幕獨立模式與圖示顯示。
   - 真實 Safe Area（動態島／瀏海與底部 Home Indicator）邊距避讓。
   - iOS Safari Web Audio 首次使用者手勢解鎖（`pointerdown` → `sound.unlock()`）與靜音切實體切換。
   - 實機 3D 渲染幀率是否穩定達 **≥ 24 FPS**（高畫質／省電模式）且長時間對弈不發生 WebGL Context Lost。
2. **three.js 分包體積**：`three` 核心 chunk 約 `754.85 kB`（gzip `190.33 kB`），已透過 `React.lazy` 延後至進入對局才載入，`chunkSizeWarningLimit` 設為 `800`。
3. **酒館抽卡與首勝新卡裝備流程**：取得新卡不會自動裝備至編隊，需手動至「牌組編隊」替換。
4. **Non-goals 範圍確認**：MVP 不含 Capacitor／原生打包、線上 PvP 與雲端同步。

---

## 5. 工作區與環境乾淨度確認

- `git branch --show-current`：`m3-meta`
- `git status`：`On branch m3-meta / nothing to commit, working tree clean`（零修改、零未追蹤檔案）
- 背景伺服器檢查（Port `4173`, `4174`, `5173`）：**無任何遺留監聽程序**
- 本次臨時驗證腳本與截圖皆集中存於：`C:\Users\wratt\.orca\bots\nono\memory\qa-ashen-crown\`
