import { useMemo, useState } from 'react';
import { useMetaStore } from '../store/metaStore';
import { Frame } from './Frame';
import { CardView } from './CardView';
import { COMMAND_CAP, SPELL_CARDS, SPELL_DECK_SIZE, getCard } from '../engine/cards';
import { dominionUsed, validateLoadout, autoFillSpellDeck } from '../engine/deck';
import { eligibleUnits } from '../meta/progress';

const BACK = ['rook_a', 'knight_b', 'bishop_c', 'queen_d', 'king_e', 'bishop_f', 'knight_g', 'rook_h'];
const PAWNS = 'abcdefgh'.split('').map((f) => `pawn_${f}`);
const GLYPH: Record<string, string> = { rook: '♜', knight: '♞', bishop: '♝', queen: '♛', king: '♚', pawn: '♟' };

function Bar({ v, max, id, label }: { v: number; max: number; id: string; label: string }) {
  const bad = v > max;
  return (
    <div className="flex-1" data-testid={id}>
      <div className="text-sm">{label} <b data-testid={`${id}-value`} style={{ color: bad ? '#ff6b5e' : undefined }}>{v} / {max}</b></div>
      <div className="h-2 rounded bg-[#2a2a30]"><div className="h-2 rounded" style={{ width: `${Math.min(100, (v / max) * 100)}%`, background: bad ? '#8c1d18' : '#3b82f6' }} /></div>
    </div>
  );
}

export function DeckBuilder() {
  const { save, applyLoadout } = useMetaStore();
  const [slots, setSlots] = useState<Record<string, string | null>>({ ...save.activeLoadout.unitSlots });
  const [deck, setDeck] = useState<string[]>([...save.activeLoadout.spellDeck]);
  const [tab, setTab] = useState<'units' | 'spells'>('units');
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const validation = useMemo(() => validateLoadout({ unitSlots: slots, spellDeck: deck }, save.collection), [slots, deck, save.collection]);
  const dom = dominionUsed(slots);

  const slotBtn = (k: string) => {
    const id = slots[k];
    return (
      <button key={k} data-testid={`slot-${k}`} onClick={() => setSel(k)} className="flex h-16 flex-col items-center justify-center rounded border text-center text-[10px]" style={{ borderColor: sel === k ? '#c89b3c' : '#444', background: id ? '#2a1f17' : '#1b1410' }}>
        <span className="text-xl leading-none">{GLYPH[k.split('_')[0]]}</span>
        <span>{id ? getCard(id).nameZh : '標準'}</span>
      </button>
    );
  };

  const addSpell = (id: string) => setDeck((d) => (d.length >= SPELL_DECK_SIZE ? d : [...d, id]));
  const removeSpell = (id: string) => setDeck((d) => { const i = d.lastIndexOf(id); return i < 0 ? d : d.filter((_, j) => j !== i); });

  return (
    <Frame title="牌組編隊" testId="deck-screen">
      <div className="mb-3 flex gap-4">
        <Bar v={dom} max={COMMAND_CAP} id="dominion-bar" label="統御點數" />
        <Bar v={deck.length} max={SPELL_DECK_SIZE} id="spell-bar" label="魔法牌組" />
      </div>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        <button data-testid="tab-units" className="rounded bg-[#1b1410] px-3 py-1" style={{ outline: tab === 'units' ? '1px solid #c89b3c' : 'none' }} onClick={() => setTab('units')}>兵種陣列</button>
        <button data-testid="tab-spells" className="rounded bg-[#1b1410] px-3 py-1" style={{ outline: tab === 'spells' ? '1px solid #c89b3c' : 'none' }} onClick={() => setTab('spells')}>魔法／天氣牌組</button>
        <button data-testid="deck-default" className="rounded bg-[#1b1410] px-3 py-1" onClick={() => { setDeck(autoFillSpellDeck(deck, save.collection)); setMsg(''); }}>一鍵補齊預設牌組</button>
        <button data-testid="deck-clear-units" className="rounded bg-[#1b1410] px-3 py-1" onClick={() => setSlots(Object.fromEntries(Object.keys(slots).map((k) => [k, null])))}>全部換回標準</button>
        <button data-testid="deck-save" disabled={!validation.ok} className="ml-auto rounded bg-[#3b82f6] px-4 py-1 font-bold disabled:opacity-40" onClick={() => { const r = applyLoadout(slots, deck); setMsg(r.ok ? '已儲存' : r.errors.join('；')); }}>儲存</button>
      </div>
      {!validation.ok && <div data-testid="deck-error" className="mb-2 rounded bg-[#8c1d18]/80 px-3 py-1 text-xs">{validation.errors.join('；')}（無法儲存）</div>}
      {msg && <div data-testid="deck-msg" className="mb-2 text-xs text-[#c89b3c]">{msg}</div>}

      {tab === 'units' ? (
        <div>
          <div className="mb-1 text-xs opacity-70">後排（Row 1）</div>
          <div className="mb-2 grid grid-cols-8 gap-1">{BACK.map(slotBtn)}</div>
          <div className="mb-1 text-xs opacity-70">士兵排（Row 2）</div>
          <div className="mb-4 grid grid-cols-8 gap-1">{PAWNS.map(slotBtn)}</div>
          {sel ? (
            <div>
              <div className="mb-1 text-sm">槽位 {sel}：選擇兵種</div>
              <div className="flex flex-wrap gap-2">
                <button data-testid="unit-option-standard" className="rounded border border-[#555] bg-[#1b1410] px-3 py-2 text-sm" onClick={() => setSlots({ ...slots, [sel]: null })}>標準棋子（0）</button>
                {eligibleUnits(save, slots, sel).map(({ card, ok, errors }) => (
                  <button key={card.id} data-testid={`unit-option-${card.id}`} title={errors.join('；')} onClick={() => setSlots({ ...slots, [sel]: card.id })} className="rounded border border-[#c89b3c]/60 bg-[#1b1410] px-3 py-2 text-sm" style={{ opacity: ok || slots[sel] === card.id ? 1 : 0.6 }}>
                    {card.nameZh}（統御 {card.dominion}）×{save.collection[card.id]}
                  </button>
                ))}
                {eligibleUnits(save, slots, sel).length === 0 && <span className="text-xs opacity-70">尚未擁有適用於此槽位的特殊兵種卡（到酒館開包或擊敗頭目取得）</span>}
              </div>
            </div>
          ) : <div className="text-xs opacity-70">點選一個槽位以替換為特殊兵種</div>}
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {SPELL_CARDS.filter((c) => (save.collection[c.id] ?? 0) > 0).map((c) => {
            const inDeck = deck.filter((d) => d === c.id).length;
            return (
              <div key={c.id} className="flex flex-col items-center gap-1" data-testid={`spell-${c.id}`}>
                <CardView cardId={c.id} />
                <div className="text-xs">牌組 <b data-testid={`spell-count-${c.id}`}>{inDeck}</b> / 擁有 {save.collection[c.id]}</div>
                <div className="flex gap-1">
                  <button data-testid={`spell-remove-${c.id}`} className="rounded bg-[#1b1410] px-3" onClick={() => removeSpell(c.id)}>－</button>
                  <button data-testid={`spell-add-${c.id}`} className="rounded bg-[#1b1410] px-3" onClick={() => addSpell(c.id)}>＋</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Frame>
  );
}
