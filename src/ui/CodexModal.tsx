import { useState } from 'react';
import { useMetaStore } from '../store/metaStore';
import { SPELL_CARDS, UNIT_CARDS } from '../engine/cards';
import { useT } from '../i18n';
import { CardView } from './CardView';

type Tab = 'units' | 'spells' | 'weather' | 'rules';
const TABS: Tab[] = ['units', 'spells', 'weather', 'rules'];

export function CodexModal() {
  const { codexOpen, openCodex } = useMetaStore();
  const { t } = useT();
  const [tab, setTab] = useState<Tab>('units');
  if (!codexOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2" data-testid="codex" onClick={() => openCodex(false)}>
      <div className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-ac-gold/60 bg-ac-surface text-ac-parchment" onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-center justify-between border-b border-ac-gold/30 px-4 py-2">
          <h2 className="font-bold tracking-wide text-ac-gold">{t('codex.title')}</h2>
          <button data-testid="codex-close" className="rounded bg-ac-panel px-3 py-1 text-sm" onClick={() => openCodex(false)}>{t('common.close')}</button>
        </div>
        <div className="flex flex-wrap gap-1 px-3 pt-2 text-sm">
          {TABS.map((k) => (
            <button key={k} data-testid={`codex-tab-${k}`} onClick={() => setTab(k)} className="rounded px-3 py-1" style={{ background: tab === k ? 'var(--ac-panel-hi)' : 'var(--ac-panel)', outline: tab === k ? '1px solid var(--ac-gold)' : 'none' }}>{t(`codex.tab.${k}`)}</button>
          ))}
        </div>
        <div className="overflow-y-auto p-4 text-sm leading-relaxed" data-testid={`codex-panel-${tab}`}>
          {tab === 'units' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {UNIT_CARDS.map((u) => (
                <div key={u.id} className="flex gap-3 rounded bg-ac-panel p-2" data-testid={`codex-entry-${u.id}`}>
                  <CardView cardId={u.id} />
                  <div><b>{t('codex.unitEntry', { name: t(`cards.${u.id}.name`), slot: u.slot, n: u.dominion })}</b><div className="mt-1 opacity-80">{t(`cards.${u.id}.desc`)}</div></div>
                </div>
              ))}
            </div>
          )}
          {tab === 'spells' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {SPELL_CARDS.map((u) => (
                <div key={u.id} className="flex gap-3 rounded bg-ac-panel p-2" data-testid={`codex-entry-${u.id}`}>
                  <CardView cardId={u.id} />
                  <div><b>{t('codex.spellEntry', { name: t(`cards.${u.id}.name`), kind: u.kind, n: u.mana })}</b><div className="mt-1 opacity-80">{t(`cards.${u.id}.desc`)}</div></div>
                </div>
              ))}
            </div>
          )}
          {tab === 'weather' && (
            <div className="space-y-3">
              <p><b>{t('codex.weather.zones.t')}</b>: {t('codex.weather.zones.b')}</p>
              {(['frost', 'fog', 'rain'] as const).map((w) => (
                <p key={w}><b>{t(`weather.${w}.name`)}</b>: {t(`codex.weather.${w}.b`)}</p>
              ))}
              <p><b>{t('codex.weather.extra.t')}</b>: {t('codex.weather.extra.b')}</p>
            </div>
          )}
          {tab === 'rules' && (
            <div className="space-y-3">
              {(['turn', 'armor', 'win', 'simple', 'deck'] as const).map((k) => (
                <p key={k}><b>{t(`codex.rules.${k}.t`)}</b>: {t(`codex.rules.${k}.b`)}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
