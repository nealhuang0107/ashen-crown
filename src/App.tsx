import { lazy, Suspense, useState } from 'react';
import { useGameStore } from './store/gameStore';
import { StartScreen } from './ui/StartScreen';
import { BattleHUD } from './ui/BattleHUD';

const ChessScene = lazy(() => import('./scene/ChessScene').then((m) => ({ default: m.ChessScene })));

export function App() {
  const started = useGameStore((s) => s.game !== null);
  const [resetTick, setReset] = useState(0);
  if (!started) return <StartScreen />;
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b0908]" data-testid="battlefield">
      <Suspense fallback={<div className="p-4 text-[#e6d5b8]">載入 3D 場景…</div>}>
        <ChessScene resetTick={resetTick} />
      </Suspense>
      <BattleHUD onResetView={() => setReset((t) => t + 1)} />
    </div>
  );
}
