import { OPPONENTS, SKIRMISH_REWARD, LOSS_CONSOLATION_GOLD } from '../engine/opponents';
import { getCard } from '../engine/cards';
import { useMetaStore } from '../store/metaStore';
import { useGameStore } from '../store/gameStore';
import { Frame } from './Frame';
import { TIER_LABEL, isUnlocked, pickSkirmishOpponent, oppIndex, type Tier } from '../meta/progress';
import { sound } from '../audio/soundEngine';

export function CampaignScreen() {
  const save = useMetaStore((s) => s.save);
  const newGame = useGameStore((s) => s.newGame);
  const stars = (d: number) => '★'.repeat(d) + '☆'.repeat(3 - d);
  return (
    <Frame title="酒館挑戰" testId="campaign-screen">
      <div className="flex flex-col gap-2">
        {OPPONENTS.map((o, i) => {
          const unlocked = isUnlocked(save, i);
          const done = save.defeatedOpponents.includes(o.id);
          return (
            <button
              key={o.id}
              data-testid={`opp-${o.id}`}
              data-locked={!unlocked}
              data-defeated={done}
              disabled={!unlocked}
              onClick={() => { sound.play('click'); newGame(i, { mode: 'campaign' }); }}
              className="flex items-center justify-between gap-3 rounded border border-[#c89b3c]/50 bg-[#1b1410] px-4 py-3 text-left enabled:hover:bg-[#2a1f17] disabled:opacity-45"
            >
              <div>
                <div className="font-semibold">{i + 1}. {o.name} {done && <span className="text-[#c89b3c]">✔ 已擊敗</span>}</div>
                <div className="text-xs opacity-70">{[o.title, `難度 ${stars(o.depth)}`, unlocked ? '' : '🔒 擊敗上一位後解鎖'].filter(Boolean).join('・')}</div>
              </div>
              <div className="text-right text-xs">
                <div>{done ? `重複勝場 ${o.repeatWinGold} 金幣` : `首勝：${getCard(o.firstWinUnit).nameZh} ×1 ＋ ${o.firstWinGold} 金幣`}</div>
              </div>
            </button>
          );
        })}
      </div>
      <h3 className="mb-2 mt-6 font-bold text-[#c89b3c]">自由對戰</h3>
      <div className="flex flex-wrap gap-2">
        {(['easy', 'normal', 'hard'] as Tier[]).map((t) => (
          <button
            key={t}
            data-testid={`skirmish-${t}`}
            className="rounded border border-[#3b82f6]/60 bg-[#10172a] px-4 py-2 text-sm hover:bg-[#16203a]"
            onClick={() => {
              const o = pickSkirmishOpponent(t, Math.random);
              newGame(oppIndex(o.id), { mode: 'skirmish', tier: t });
            }}
          >
            {TIER_LABEL[t]}（勝場 {SKIRMISH_REWARD[t]} 金幣）
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs opacity-70">完整對局落敗仍得 {LOSS_CONSOLATION_GOLD} 金幣（開局 3 回合內認輸除外）。</p>
    </Frame>
  );
}
