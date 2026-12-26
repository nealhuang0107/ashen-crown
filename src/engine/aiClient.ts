import type { AiAction, AiConfig, AiResponse } from './ai';
import type { GameState } from './types';

/** 於瀏覽器建立 AI Worker 並以 Promise 介面呼叫 */
export function createAiClient() {
  const worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
  let seq = 0;
  const pending = new Map<number, (r: AiResponse) => void>();
  worker.onmessage = (e: MessageEvent<AiResponse>) => {
    pending.get(e.data.id)?.(e.data);
    pending.delete(e.data.id);
  };
  return {
    think(state: GameState, config: AiConfig): Promise<AiAction> {
      const id = ++seq;
      return new Promise((resolve) => {
        pending.set(id, (r) => resolve(r.action));
        worker.postMessage({ id, state, config });
      });
    },
    terminate: () => worker.terminate(),
  };
}
