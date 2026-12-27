import type { ReactNode } from 'react';
import { getCard, isUnitCard } from '../engine/cards';
import { useT } from '../i18n';
import { Icon, type IconName } from './icons';

/** 有 Stitch 插畫的 5 張卡（其餘使用相同卡框內的紋章 SVG） */
const ART = new Set(['s_frost', 's_fog', 's_rain', 's_scorch', 's_aegis']);
const SLOT_ICON: Record<string, IconName> = { pawn: 'shield', knight: 'swords', bishop: 'scroll', rook: 'shield', queen: 'crown', king: 'crown' };
const KIND_TONE: Record<string, string> = {
  unit: 'from-ac-gold-container to-ac-surface-lowest text-ac-gold',
  spell: 'from-ac-blood-deep to-ac-surface-lowest text-ac-on-blood',
  weather: 'from-ac-arcane-container to-ac-surface-lowest text-ac-on-arcane-container',
};
const SPELL_ICON: Record<string, IconName> = { s_clear: 'sun', s_aegis: 'shield', s_gale: 'wind', s_snare: 'lock', s_pyre: 'flame', s_scorch: 'flame', s_warhorn: 'flag', s_swap: 'swap', s_gambit: 'deck', s_frost: 'snow', s_fog: 'fog', s_rain: 'rain' };

const RARITY_BORDER: Record<string, string> = { common: 'border-ac-common', rare: 'border-ac-rare', legendary: 'border-ac-gold' };
const RARITY_TEXT: Record<string, string> = { common: 'text-ac-muted', rare: 'text-ac-on-arcane-container', legendary: 'text-ac-gold' };

export function CardArt({ cardId, className = '' }: { cardId: string; className?: string }) {
  const c = getCard(cardId);
  if (ART.has(cardId)) {
    return <img src={`${import.meta.env.BASE_URL}assets/ui/card-${cardId}.webp`} alt="" loading="lazy" draggable={false} className={`h-full w-full object-cover object-center ${className}`} />;
  }
  const icon: IconName = isUnitCard(c) ? SLOT_ICON[c.slot] : (SPELL_ICON[c.id] ?? 'book');
  return (
    <div className={`flex h-full w-full items-center justify-center bg-gradient-to-b ${KIND_TONE[c.kind]} ${className}`} data-testid={`card-crest-${cardId}`}>
      <Icon name={icon} size={36} className="opacity-90" />
    </div>
  );
}

interface Props {
  cardId: string;
  disabled?: boolean;
  /** 點選上浮（-translate-y-2 shadow-2xl）並展開完整效果說明 */
  selected?: boolean;
  big?: boolean;
  onClick?: () => void;
  testId?: string;
  /** 選取時展開的動作列（Cast / Cancel） */
  actions?: ReactNode;
  /** 一律顯示完整說明（圖鑑、抽卡） */
  fullText?: boolean;
}

/** Stitch 塔羅風格卡片：稀有度邊框、左上魔力角標、右上稀有度標籤、插畫窗、襯線標題與精簡效果標籤 */
export function CardView({ cardId, disabled, selected, big, onClick, testId, actions, fullText }: Props) {
  const { t } = useT();
  const c = getCard(cardId);
  const cost = isUnitCard(c) ? c.dominion : c.mana;
  const width = big ? 'w-44' : 'w-[7.25rem] sm:w-36 md:w-40';
  const art = big ? 'h-28' : 'h-14 sm:h-20 md:h-24';
  const showFull = fullText || big || selected;
  return (
    <article
      data-card-id={cardId}
      className={`relative flex shrink-0 snap-center flex-col rounded-md border-2 bg-ac-panel p-1.5 sm:p-2 ${width} ${RARITY_BORDER[c.rarity]} ${selected ? '-translate-y-2 shadow-2xl' : 'shadow-lg'} ${disabled ? 'opacity-60' : ''} t-lift`}
      style={selected ? { boxShadow: 'var(--ac-shadow-glow)' } : undefined}
    >
      <button type="button" data-testid={testId} onClick={onClick} className="flex w-full flex-col gap-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ac-gold">
        <span className="flex items-center justify-between gap-1">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ac-arcane bg-ac-arcane-container font-mono text-xs font-semibold tabular-nums text-ac-on-arcane-container" data-testid="card-cost">{cost}</span>
          <span className={`text-[10px] font-semibold uppercase tracking-wide ${RARITY_TEXT[c.rarity]}`}>{t(`rarity.${c.rarity}`)}</span>
        </span>
        <span className={`block w-full overflow-hidden rounded-sm border border-ac-outline-variant bg-ac-surface-lowest ${art}`}>
          <CardArt cardId={cardId} />
        </span>
        <span className="block">
          <span className={`block font-bold leading-tight text-ac-parchment ${big ? 'text-base' : 'text-[13px] sm:text-sm'}`}>{t(`cards.${cardId}.name`)}</span>
          <span className="block text-[10px] italic leading-tight text-ac-muted">{t(`card.kind.${c.kind}`)}</span>
          <span className={`mt-0.5 block leading-snug text-ac-muted ${big ? 'text-xs' : 'text-[11px]'}`}>{showFull ? t(`cards.${cardId}.desc`) : t(`cards.${cardId}.tag`)}</span>
        </span>
      </button>
      {actions && <div className="mt-1.5 grid grid-cols-2 gap-1">{actions}</div>}
    </article>
  );
}
