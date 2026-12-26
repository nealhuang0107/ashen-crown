import { getCard, isUnitCard } from '../engine/cards';

const RARITY: Record<string, { border: string; label: string }> = {
  common: { border: '#7a7f88', label: '普通' },
  rare: { border: '#3b82f6', label: '稀有' },
  legendary: { border: '#c89b3c', label: '傳說' },
};

export function CardView({
  cardId, disabled, selected, big, onClick, testId,
}: { cardId: string; disabled?: boolean; selected?: boolean; big?: boolean; onClick?: () => void; testId?: string }) {
  const c = getCard(cardId);
  const r = RARITY[c.rarity];
  const cost = isUnitCard(c) ? c.dominion : c.mana;
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`relative flex shrink-0 flex-col rounded-md text-left transition-transform ${big ? 'h-64 w-44 p-3' : 'h-28 w-[68px] p-1 sm:h-36 sm:w-24 sm:p-1.5'} ${selected ? '-translate-y-2' : ''} ${disabled ? 'opacity-55' : ''}`}
      style={{
        background: 'linear-gradient(160deg,#e6d5b8,#cdb78f)', color: '#1b1410', border: `3px solid ${r.border}`,
        boxShadow: selected ? '0 0 14px #c89b3c' : '0 2px 6px #000a',
      }}
    >
      <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: '#3b82f6', border: '2px solid #1b1410' }}>
        {cost}
      </span>
      <span className={`${big ? 'mt-3 text-lg' : 'mt-2 text-[11px] sm:text-xs'} font-bold leading-tight`}>{c.nameZh}</span>
      <span className={`${big ? 'text-xs' : 'text-[9px]'} italic opacity-70`}>
        {r.label}・{c.kind === 'unit' ? '兵種' : c.kind === 'weather' ? '天氣' : '魔法'}
      </span>
      <span className={`${big ? 'mt-2 text-sm' : 'mt-1 hidden text-[9px] leading-tight sm:block'}`}>{c.desc}</span>
    </button>
  );
}
