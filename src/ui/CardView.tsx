import { getCard, isUnitCard } from '../engine/cards';
import { useT } from '../i18n';

const RARITY_BORDER: Record<string, string> = {
  common: 'var(--ac-rarity-common)',
  rare: 'var(--ac-rarity-rare)',
  legendary: 'var(--ac-rarity-legendary)',
};

export function CardView({
  cardId, disabled, selected, big, onClick, testId,
}: { cardId: string; disabled?: boolean; selected?: boolean; big?: boolean; onClick?: () => void; testId?: string }) {
  const { t } = useT();
  const c = getCard(cardId);
  const cost = isUnitCard(c) ? c.dominion : c.mana;
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`relative flex shrink-0 flex-col overflow-hidden rounded-md bg-gradient-to-br from-ac-parchment to-[var(--ac-parchment-deep)] text-left text-ac-ink transition-transform ${big ? 'h-64 w-44 p-3' : 'h-28 w-[68px] p-1 sm:h-44 sm:w-24 sm:p-1.5'} ${selected ? '-translate-y-2' : ''} ${disabled ? 'opacity-55' : ''}`}
      style={{ border: `3px solid ${RARITY_BORDER[c.rarity]}`, boxShadow: selected ? 'var(--ac-shadow-glow)' : 'var(--ac-shadow-card)' }}
    >
      <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-ac-panel bg-ac-arcane text-xs font-bold text-white">
        {cost}
      </span>
      <span className={`${big ? 'mt-3 text-lg' : 'mt-2 text-[10px] sm:text-xs'} font-bold leading-tight`}>{t(`cards.${c.id}.name`)}</span>
      <span className={`${big ? 'text-xs' : 'text-[8px] sm:text-[9px]'} italic leading-tight opacity-70`}>
        {t(`rarity.${c.rarity}`)}・{t(`card.kind.${c.kind}`)}
      </span>
      <span className={`${big ? 'mt-2 text-sm' : 'mt-1 hidden text-[9px] leading-tight sm:block'}`}>{t(`cards.${c.id}.desc`)}</span>
    </button>
  );
}
