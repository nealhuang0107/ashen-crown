import { OPPONENTS, SKIRMISH_REWARD, LOSS_CONSOLATION_GOLD } from '../engine/opponents';
import { useT } from '../i18n';
import { useMetaStore } from '../store/metaStore';
import { useGameStore } from '../store/gameStore';
import { Frame } from './Frame';
import { BossPortrait } from './BossPortrait';
import { Icon } from './icons';
import { isUnlocked, pickSkirmishOpponent, oppIndex, type Tier } from '../meta/progress';
import { sound } from '../audio/soundEngine';

/** 血紅火漆「已領取」印章 */
function WaxSeal({ label }: { label: string }) {
  return (
    <span data-testid="wax-seal" className="relative inline-flex h-14 w-14 shrink-0 rotate-[-12deg] items-center justify-center text-ac-on-blood" aria-label={label}>
      <Icon name="wax" size={56} className="absolute inset-0 text-ac-blood" />
      <span className="relative text-center text-[9px] font-bold uppercase leading-tight">{label}</span>
    </span>
  );
}

export function CampaignScreen() {
  const save = useMetaStore((s) => s.save);
  const newGame = useGameStore((s) => s.newGame);
  const { t } = useT();
  const stars = (d: number) => '★'.repeat(d) + '☆'.repeat(3 - d);
  return (
    <Frame title={t('campaign.title')} testId="campaign-screen">
      {/* 委託契約板 */}
      <div className="flex flex-col gap-2.5 rounded-md border border-ac-outline-variant bg-ac-surface-lowest/60 p-2.5 sm:p-3">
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
              className="t-press t-lift relative flex items-center gap-3 rounded-md border-2 border-ac-gold/60 bg-ac-panel px-3 py-3 text-left shadow-md enabled:hover:-translate-y-0.5 enabled:hover:border-ac-gold enabled:hover:bg-ac-panel-hi disabled:opacity-50"
            >
              <BossPortrait id={o.id} size={56} />
              <div className="min-w-0 flex-1">
                <div className="font-bold leading-tight text-ac-parchment">{i + 1}. {t(`opponents.${o.id}.name`)}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ac-muted">
                  <span className="rounded-sm border border-ac-outline-variant bg-ac-surface-low px-1.5 py-0.5">{t(`opponents.${o.id}.title`)}</span>
                  <span className="text-ac-gold">{t('campaign.difficulty', { stars: stars(o.depth) })}</span>
                  {!unlocked && <span className="inline-flex items-center gap-1"><Icon name="lock" size={12} />{t('campaign.locked').replace(/^🔒\s*/, '')}</span>}
                  {done && <span className="text-ac-gold">{t('campaign.defeated')}</span>}
                </div>
                <div className="mt-1 text-xs italic leading-snug text-ac-muted">{t(`opponents.${o.id}.strategy`)}</div>
                <div className="mt-1 text-xs font-semibold text-ac-gold">{done ? t('campaign.repeatWin', { gold: o.repeatWinGold }) : t('campaign.firstWin', { card: o.firstWinUnit, gold: o.firstWinGold })}</div>
              </div>
              {done && <WaxSeal label={t('campaign.claimed')} />}
            </button>
          );
        })}
      </div>
      <h3 className="emboss mb-2 mt-6 font-bold text-ac-gold">{t('campaign.skirmish')}</h3>
      <div className="flex flex-wrap gap-2">
        {(['easy', 'normal', 'hard'] as Tier[]).map((k) => (
          <button
            key={k}
            data-testid={`skirmish-${k}`}
            className="t-press rounded-sm border border-ac-arcane/70 bg-ac-arcane-bg px-4 py-2 text-sm hover:bg-ac-arcane-bg-hi hover:border-ac-arcane"
            onClick={() => {
              const o = pickSkirmishOpponent(k, Math.random);
              newGame(oppIndex(o.id), { mode: 'skirmish', tier: k });
            }}
          >
            {t('campaign.skirmishBtn', { tier: k, gold: SKIRMISH_REWARD[k] })}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-ac-muted">{t('campaign.lossNote', { gold: LOSS_CONSOLATION_GOLD })}</p>
    </Frame>
  );
}
