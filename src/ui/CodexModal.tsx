import { useState } from 'react';
import { useMetaStore } from '../store/metaStore';
import { SPELL_CARDS, UNIT_CARDS } from '../engine/cards';
import { CardView } from './CardView';
import { Icon } from './icons';
import { useT } from '../i18n';

type Tab = 'units' | 'spells' | 'rules';
const TABS: Tab[] = ['units', 'spells', 'rules'];

/** 中世紀典籍彈窗：核心規則與天氣／10 張特殊兵種／12 張魔法天氣；全卡面共用塔羅卡元件 */
export function CodexModal() {
  const { codexOpen, openCodex } = useMetaStore();
  const { t } = useT();
  const [tab, setTab] = useState<Tab>('units');
  if (!codexOpen) return null;
  const sub = 'mb-1 font-bold text-ac-gold';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2" data-testid="codex" onClick={() => openCodex(false)}>
      <div
        className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-md border-2 border-ac-gold/70 bg-[linear-gradient(180deg,var(--ac-panel),var(--ac-surface))] text-ac-parchment shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-center justify-between border-b border-ac-outline-variant px-4 py-2">
          <h2 className="emboss flex items-center gap-2 font-bold tracking-wide text-ac-gold"><Icon name="book" size={20} />{t('codex.title')}</h2>
          <button data-testid="codex-close" className="t-press inline-flex h-8 items-center gap-1 rounded-sm border border-ac-outline-variant bg-ac-surface-low px-3 text-sm hover:border-ac-gold" onClick={() => openCodex(false)}>
            <Icon name="close" size={14} />{t('common.close')}
          </button>
        </div>
        <div className="flex flex-wrap gap-1 px-3 pt-2 text-sm">
          {TABS.map((k) => (
            <button key={k} data-testid={`codex-tab-${k}`} onClick={() => setTab(k)} className={`t-press rounded-sm border px-3 py-1 ${tab === k ? 'border-ac-gold bg-ac-panel-hi text-ac-gold' : 'border-ac-outline-variant bg-ac-surface-low hover:border-ac-gold'}`}>{t(`codex.tab.${k}`)}</button>
          ))}
        </div>
        <div className="overflow-y-auto p-4 text-sm leading-relaxed" data-testid={`codex-panel-${tab}`}>
          {tab === 'units' && (
            <div className="flex flex-wrap justify-center gap-4">
              {UNIT_CARDS.map((u) => (
                <div key={u.id} className="flex w-44 flex-col items-center gap-1" data-testid={`codex-entry-${u.id}`}>
                  <CardView cardId={u.id} big />
                  <div className="text-center text-xs text-ac-muted">{t('codex.unitEntry', { name: t(`cards.${u.id}.name`), slot: u.slot, n: u.dominion })}</div>
                </div>
              ))}
            </div>
          )}
          {tab === 'spells' && (
            <div className="flex flex-wrap justify-center gap-4">
              {SPELL_CARDS.map((u) => (
                <div key={u.id} className="flex w-44 flex-col items-center gap-1" data-testid={`codex-entry-${u.id}`}>
                  <CardView cardId={u.id} big />
                  <div className="text-center text-xs text-ac-muted">{t('codex.spellEntry', { name: t(`cards.${u.id}.name`), kind: u.kind, n: u.mana })}</div>
                </div>
              ))}
            </div>
          )}
          {tab === 'rules' && (
            <div className="space-y-3">
              <p><b className={sub}>{t('codex.weather.zones.t')}</b>: {t('codex.weather.zones.b')}</p>
              {(['frost', 'fog', 'rain'] as const).map((w) => (
                <p key={w} className="flex gap-2"><Icon name={w === 'frost' ? 'snow' : w === 'fog' ? 'fog' : 'rain'} size={18} className="mt-0.5 shrink-0 text-ac-arcane" /><span><b className={sub}>{t(`weather.${w}.name`)}</b>: {t(`codex.weather.${w}.b`)}</span></p>
              ))}
              <p><b className={sub}>{t('codex.weather.extra.t')}</b>: {t('codex.weather.extra.b')}</p>
              <hr className="border-ac-outline-variant" />
              {(['turn', 'armor', 'win', 'simple', 'deck'] as const).map((k) => (
                <p key={k}><b className={sub}>{t(`codex.rules.${k}.t`)}</b>: {t(`codex.rules.${k}.b`)}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
