import { MAX_MANA } from '../engine/cards';

/** 45° 旋轉菱形秘藍魔力符石 ＋ tabular-nums 數值（如 4/6） */
export function ManaRunes({ mana, max, size = 'md', testId, label }: { mana: number; max: number; size?: 'sm' | 'md'; testId?: string; label?: string }) {
  const d = size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3';
  return (
    <span className="inline-flex items-center gap-1" data-testid={testId} aria-label={label ? `${label} ${mana}/${max}` : undefined}>
      {label && <span className="sr-only">{label}</span>}
      {Array.from({ length: MAX_MANA }, (_, i) => (
        <span key={i} aria-hidden className={`inline-block rotate-45 border ${d} ${i < mana ? 'border-ac-on-arcane-container bg-ac-arcane' : i < max ? 'border-ac-arcane bg-ac-arcane-container' : 'border-ac-outline-variant bg-ac-surface-high'}`} />
      ))}
      <span className="ml-1 font-mono text-xs font-semibold tabular-nums text-ac-on-arcane-container">{mana} / {max}</span>
    </span>
  );
}
