# 開發筆記：引擎 API 與 M1～M3 說明

（原根目錄 README，現移至此；總覽見根目錄 README.md。）

規格書：`doc/spec/ashen-crown-design-v1.3.md`；M1 計畫：`doc/plans/m1-engine-plan.md`。

```
npm run dev        # Vite 開發伺服器
npm run build      # tsc --noEmit + vite build
npm test           # Vitest（引擎單元／AI 測試）
npm run test:e2e   # Playwright（M3 才有實質案例；需先 npx playwright install）
```

## 引擎 API 速覽（`src/engine/index.ts`）

- `createGame({ white, black, seed })` → `GameState`（純資料，可 structuredClone／傳入 Worker）
- `legalMoves(state)`、`legalCasts(state)`、`playMove(state, move)`、`playSpell(state, cast)`、`resign`
- `state.status`：`playing | checkmate | stalemate | draw | king_captured | resigned`；`state.rescueAvailable` 表示可魔法解圍
- AI：`chooseAction(state, { depth, timeMs?, seed? })` → `{ spell, move }`；瀏覽器端 `createAiClient()`（Web Worker）
- 牌組：`validateUnitSlots / validateSpellDeck / autoFillSpellDeck`；抽卡：`openPack(input, rng)`（`createRng(seed)` 可注入）

## M2：3D 對局

- 啟動：`npm run dev` → http://localhost:5173 ，選擇對手後開局（玩家執白，AI 在 Web Worker 計算）。
- 操作：點選己方棋子顯示合法步（藍＝可走、紅＝可吃）；點手牌 → 放大檢視 →「施放」→ 點棋盤目標（天氣卡點戰區內任一格；暗影換位依序點兩顆；點空白取消）。滑鼠／單指拖曳旋轉、滾輪／雙指縮放（俯仰角 25°–75°）。
- 結構：`src/store/gameStore.ts`（Zustand，唯一與引擎互動的 UI 狀態）、`src/scene/*`（R3F 3D）、`src/ui/*`（HUD）。
- 抽換模型：`public/assets/models/README.md`。
- E2E：`npx playwright install chromium` 後 `npm run test:e2e`（桌機 1280×800、iPad 1024×768 觸控模擬；使用 SwiftShader 軟體 WebGL）。
- 截圖：`doc/screenshots/`（board / weather / hud / hud-casting）。

## M3：收集循環、酒館與 PWA

- 流程：主選單 → 酒館挑戰（5 位頭目依序解鎖、首勝奪卡）／自由對戰（入門 80、中階 110、高階 150 金幣）→ 對局結算（落敗 25、和局 40、3 回合內認輸 0）。
- 牌組編隊：16 槽位＋統御 20 點＋10 張魔法驗證（`src/engine/deck.ts`）；不合法時「儲存」停用並顯示原因。HUD 統御顯示實際編隊。
- 酒館：100 金幣一包，3 張翻牌動畫，重複卡折算，6 包傳說保底。
- 存檔：`localStorage['ashen_crown_save_v1']`（`src/storage/saveStore.ts`）；版本遷移（v0→v1）、欄位修復、JSON 損毀回退（備份於 `ashen_crown_save_v1_corrupt`）、較新版本不覆寫。
- 音效：`src/audio/soundEngine.ts` 程式合成；靜音時不建立任何音源（有 Vitest 驗證）。
- PWA：`vite-plugin-pwa`（自動更新）、manifest、自製圖示（`scripts/make-icons.mjs` 產生）、Safe Area。
- 啟動：開發 `npm run dev`（http://localhost:5173）；離線／PWA 驗證 `npm run build && npm run preview`（http://localhost:4173）。
- E2E：`npm run test:e2e`（desktop／ipad／offline-desktop／offline-ipad 四個 project；離線測試會自動 build 並啟動 preview）。
- 截圖：`doc/screenshots/`。
