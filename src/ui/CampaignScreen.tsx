import { OPPONENTS, SKIRMISH_REWARD, LOSS_CONSOLATION_GOLD } from '../engine/opponents';
import { useT } from '../i18n';
import { useMetaStore } from '../store/metaStore';
import { useGameStore } from '../store/gameStore';
import { Frame } from './Frame';
import { isUnlocked, pickSkirmishOpponent, oppIndex, type Tier } from '../meta/progress';
import { sound } from '../audio/soundEngine';

export function CampaignScreen() {
  const save = useMetaStore((s) => s.save);
  const newGame = useGameStore((s) => s.newGame);
  const { t } = useT();
  const stars = (d: number) => '★'.repeat(d) + '☆'.repeat(3 - d);
  return (
    <Frame title={t('campaign.title')} testId="campaign-screen">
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
              className="flex items-center justify-between gap-3 rounded border border-ac-gold/50 bg-ac-panel px-4 py-3 text-left enabled:hover:bg-ac-panel-hi disabled:opacity-45"
            >
              <div>
                <div className="font-semibold">{i + 1}. {t(`opponents.${o.id}.name`)} {done && <span className="text-ac-gold">{t('campaign.defeated')}</span>}</div>
                <div className="text-xs opacity-70">{[t(`opponents.${o.id}.title`), t('campaign.difficulty', { stars: stars(o.depth) }), unlocked ? '' : t('campaign.locked')].filter(Boolean).join('・')}</div>
                <div className="mt-0.5 text-xs italic opacity-60">{t(`opponents.${o.id}.strategy`)}</div>
              </div>
              <div className="text-right text-xs">
                <div>{done ? t('campaign.repeatWin', { gold: o.repeatWinGold }) : t('campaign.firstWin', { card: o.firstWinUnit, gold: o.firstWinGold })}</div>
              </div>
            </button>
          );
        })}
      </div>
      <h3 className="mb-2 mt-6 font-bold text-ac-gold">{t('campaign.skirmish')}</h3>
      <div className="flex flex-wrap gap-2">
        {(['easy', 'normal', 'hard'] as Tier[]).map((k) => (
          <button
            key={k}
            data-testid={`skirmish-${k}`}
            className="rounded border border-ac-arcane/60 bg-ac-arcane-bg px-4 py-2 text-sm hover:bg-ac-arcane-bg-hi"
            onClick={() => {
              const o = pickSkirmishOpponent(k, Math.random);
              newGame(oppIndex(o.id), { mode: 'skirmish', tier: k });
            }}
          >
            {t('campaign.skirmishBtn', { tier: k, gold: SKIRMISH_REWARD[k] })}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs opacity-70">{t('campaign.lossNote', { gold: LOSS_CONSOLATION_GOLD })}</p>
    </Frame>
  );
}
