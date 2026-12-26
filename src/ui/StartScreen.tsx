import { OPPONENTS } from '../engine/opponents';
import { useGameStore } from '../store/gameStore';

export function StartScreen() {
  const newGame = useGameStore((s) => s.newGame);
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 bg-[#121318] p-6 text-[#e6d5b8]" data-testid="start-screen">
      <h1 className="text-3xl font-bold tracking-widest text-[#c89b3c]">灰燼王座：秘法棋局</h1>
      <p className="text-sm opacity-70">選擇對手（M2 測試用入口；戰役解鎖與獎勵於 M3）</p>
      <div className="flex w-full max-w-md flex-col gap-2">
        {OPPONENTS.map((o, i) => (
          <button key={o.id} data-testid={`opp-${o.id}`} onClick={() => newGame(i)} className="rounded border border-[#c89b3c]/50 bg-[#1b1410] px-4 py-2 text-left hover:bg-[#2a1f17]">
            <div className="font-semibold">{o.name}</div>
            <div className="text-xs opacity-70">{o.title}・AI 深度 {o.depth}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
