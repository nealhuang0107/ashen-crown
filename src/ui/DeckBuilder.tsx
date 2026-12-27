import { useMemo, useState } from 'react';
import { useMetaStore } from '../store/metaStore';
import { Frame } from './Frame';
import { CardView } from './CardView';
import { COMMAND_CAP, SPELL_CARDS, SPELL_DECK_SIZE, getCard } from '../engine/cards';
import { dominionUsed, validateLoadout, autoFillSpellDeck } from '../engine/deck';
import { eligibleUnits } from '../meta/progress';
import { useT } from '../i18n';

const BACK = ['rook_a', 'knight_b', 'bishop_c', 'queen_d', 'king_e', 'bishop_f', 'knight_g', 'rook_h'];
const PAWNS = 'abcdefgh'.split('').map((f) => `pawn_${f}`);
const GLYPH: Record<string, string> = { rook: '♜', knight: '♞', bishop: '♝', queen: '♛', king: '♚', pawn: '♟' };
const RARITY_BORDER: Record<string, string> = { common: 'var(--ac-rarity-common)', rare: 'var(--ac-rarity-rare)', legendary: 'var(--ac-rarity-legendary)' };

function Bar({ v, max, id, label }: { v: number; max: number; id: string; label: string }) {
  const bad = v > max;
  return (
    <div className="min-w-0 flex-1" data-testid={id}>
      <div className="text-xs sm:text-sm">{label} <b data-testid={`${id}-value`} className="font-mono tabular-nums" style={{ color: bad ? 'var(--ac-text-danger)' : 'var(--ac-gold)' }}>{v} / {max}</b></div>
      <div className="h-2 overflow-hidden rounded-sm border border-ac-outline-variant bg-ac-track"><div className="h-full" style={{ width: `${Math.min(100, (v / max) * 100)}%`, background: bad ? 'var(--ac-blood)' : 'var(--ac-gold)' }} /></div>
    </div>
  );
}

export function DeckBuilder() {
  const { t, tm } = useT();
  const { save, applyLoadout } = useMetaStore();
  const [slots, setSlots] = useState<Record<string, string | null>>({ ...save.activeLoadout.unitSlots });
  const [deck, setDeck] = useState<string[]>([...save.activeLoadout.spellDeck]);
  const [tab, setTab] = useState<'units' | 'spells'>('units');
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const validation = useMemo(() => validateLoadout({ unitSlots: slots, spellDeck: deck }, save.collection), [slots, deck, save.collection]);
  const dom = dominionUsed(slots);
  const tabBtn = (active: boolean) => `t-press rounded-sm border px-3 py-1.5 text-sm ${active ? 'border-ac-gold bg-ac-panel-hi text-ac-gold' : 'border-ac-outline-variant bg-ac-surface-low hover:border-ac-gold'}`;
  const forged = 't-press rounded-sm border border-ac-outline-variant bg-ac-surface-low px-3 py-1.5 text-sm hover:border-ac-gold';

  const slotBtn = (k: string) => {
    const id = slots[k];
    const card = id ? getCard(id) : null;
    return (
      <button
        key={k}
        data-testid={`slot-${k}`}
        onClick={() => setSel(k)}
        className="t-press flex min-h-16 min-w-0 flex-col items-center justify-center rounded-sm border-2 px-0.5 py-1 text-center text-[10px] leading-tight hover:brightness-125"
        style={{ borderColor: sel === k ? 'var(--ac-gold)' : card ? RARITY_BORDER[card.rarity] : 'var(--ac-border-subtle)', background: card ? 'var(--ac-panel-hi)' : 'var(--ac-panel)', boxShadow: sel === k ? 'var(--ac-shadow-glow)' : undefined }}
      >
        <span className="text-xl leading-none">{GLYPH[k.split('_')[0]]}</span>
        <span>{id ? t(`cards.${id}.name`) : t('deck.standard')}</span>
      </button>
    );
  };

  const addSpell = (id: string) => setDeck((d) => (d.length >= SPELL_DECK_SIZE ? d : [...d, id]));
  const removeSpell = (id: string) => setDeck((d) => { const i = d.lastIndexOf(id); return i < 0 ? d : d.filter((_, j) => j !== i); });

  return (
    <Frame title={t('deck.title')} testId="deck-screen">
      {/* 頂部黏性古銅金進度條 */}
      <div className="sticky top-12 z-10 -mx-4 -mt-4 mb-3 flex gap-4 border-b border-ac-outline-variant bg-ac-surface/95 px-4 py-2 backdrop-blur sm:top-14">
        <Bar v={dom} max={COMMAND_CAP} id="dominion-bar" label={t('deck.dominion')} />
        <Bar v={deck.length} max={SPELL_DECK_SIZE} id="spell-bar" label={t('deck.spellDeck')} />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <button data-testid="tab-units" className={tabBtn(tab === 'units')} onClick={() => setTab('units')}>{t('deck.tab.units')}</button>
        <button data-testid="tab-spells" className={tabBtn(tab === 'spells')} onClick={() => setTab('spells')}>{t('deck.tab.spells')}</button>
        <button data-testid="deck-default" className={forged} onClick={() => { setDeck(autoFillSpellDeck(deck, save.collection)); setMsg(''); }}>{t('deck.autofill')}</button>
        <button data-testid="deck-clear-units" className={forged} onClick={() => setSlots(Object.fromEntries(Object.keys(slots).map((k) => [k, null])))}>{t('deck.clearUnits')}</button>
        <button data-testid="deck-save" disabled={!validation.ok} className="t-press ml-auto rounded-sm bg-ac-gold px-4 py-1.5 text-sm font-bold text-ac-on-primary hover:brightness-110 disabled:opacity-40" onClick={() => { const r = applyLoadout(slots, deck); setMsg(r.ok ? t('deck.saved') : r.errors.map(tm).join(t('common.listSep'))); }}>{t('common.save')}</button>
      </div>
      {!validation.ok && <div data-testid="deck-error" className="mb-2 rounded-sm border border-ac-blood bg-ac-blood-deep/70 px-3 py-1 text-xs text-ac-on-blood">{t('deck.cannotSave', { errors: validation.errors.map(tm).join(t('common.listSep')) })}</div>}
      {msg && <div data-testid="deck-msg" className="mb-2 text-xs text-ac-gold">{msg}</div>}

      {tab === 'units' ? (
        <div>
          <div className="mb-1 text-xs text-ac-muted">{t('deck.row.back')}</div>
          <div className="mb-2 grid grid-cols-4 gap-1 sm:grid-cols-8">{BACK.map(slotBtn)}</div>
          <div className="mb-1 text-xs text-ac-muted">{t('deck.row.pawn')}</div>
          <div className="mb-4 grid grid-cols-4 gap-1 sm:grid-cols-8">{PAWNS.map(slotBtn)}</div>
          {sel ? (
            <div>
              <div className="mb-2 text-sm">{t('deck.slotPick', { slot: sel.split('_')[0], file: (sel.split('_')[1] ?? '').toUpperCase() })}</div>
              <div className="flex flex-wrap items-end gap-3">
                <button data-testid="unit-option-standard" className={`${forged} self-stretch`} onClick={() => setSlots({ ...slots, [sel]: null })}>{t('deck.optStandard')}</button>
                {eligibleUnits(save, slots, sel).map(({ card, ok }) => (
                  <div key={card.id} className="flex flex-col items-center gap-1" style={{ opacity: ok || slots[sel] === card.id ? 1 : 0.6 }}>
                    <CardView cardId={card.id} testId={`unit-option-${card.id}`} selected={slots[sel] === card.id} onClick={() => setSlots({ ...slots, [sel]: card.id })} />
                    <span className="text-xs text-ac-muted">{t('deck.option', { card: card.id, n: card.dominion, owned: save.collection[card.id] })}</span>
                  </div>
                ))}
                {eligibleUnits(save, slots, sel).length === 0 && <span className="text-xs text-ac-muted">{t('deck.noneOwned')}</span>}
              </div>
            </div>
          ) : <div className="text-xs text-ac-muted">{t('deck.pickSlot')}</div>}
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {SPELL_CARDS.filter((c) => (save.collection[c.id] ?? 0) > 0).map((c) => {
            const inDeck = deck.filter((d) => d === c.id).length;
            return (
              <div key={c.id} className="flex flex-col items-center gap-1" data-testid={`spell-${c.id}`}>
                <CardView cardId={c.id} />
                <div className="text-center text-xs">{t('deck.inDeck', { n: inDeck, owned: save.collection[c.id] })}<b data-testid={`spell-count-${c.id}`} className="sr-only">{inDeck}</b></div>
                <div className="flex gap-1">
                  <button data-testid={`spell-remove-${c.id}`} className={`${forged} px-4`} onClick={() => removeSpell(c.id)} aria-label="−">−</button>
                  <button data-testid={`spell-add-${c.id}`} className={`${forged} px-4`} onClick={() => addSpell(c.id)} aria-label="+">+</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Frame>
  );
}
