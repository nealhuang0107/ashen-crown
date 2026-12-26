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
