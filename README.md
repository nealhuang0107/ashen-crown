# 灰燼王座：秘法棋局（Ashen Crown: Arcane Gambit）

規格書：`docs/spec/ashen-crown-design-v1.3.md`；M1 計畫：`docs/plans/m1-engine-plan.md`。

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
- 截圖：`docs/screenshots/`（board / weather / hud / hud-casting）。
