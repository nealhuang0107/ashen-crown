import { useEffect, useState } from 'react';
import { useMetaStore } from '../store/metaStore';
import { Frame } from './Frame';
import { CardView } from './CardView';
import { PACK_PRICE, PITY_THRESHOLD, type PackResult } from '../engine/packs';
import { sound } from '../audio/soundEngine';
import { useT } from '../i18n';

function FlipCard({ cardId, rarity, flipped, dup, refund }: { cardId: string; rarity: string; flipped: boolean; dup: boolean; refund: number }) {
  const { t } = useT();
  const glow = rarity === 'legendary' ? '0 0 28px 8px var(--ac-gold)' : rarity === 'rare' ? '0 0 18px 4px var(--ac-arcane)' : 'none';
  return (
    <div className="flex flex-col items-center gap-1">
      <div style={{ perspective: 800 }}>
        <div style={{ transformStyle: 'preserve-3d', transition: 'transform 0.7s', transform: flipped ? 'rotateY(0deg)' : 'rotateY(180deg)', position: 'relative', boxShadow: flipped ? glow : 'none', borderRadius: 8 }}>
          <div style={{ backfaceVisibility: 'hidden' }}><CardView cardId={cardId} big /></div>
          <div className="absolute inset-0 flex items-center justify-center rounded-md border-4 border-ac-gold bg-ac-panel-hi text-4xl text-ac-gold" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>♛</div>
        </div>
      </div>
      <div className="h-5 text-xs text-ac-gold">{flipped && dup ? t('tavern.dup', { gold: refund }) : flipped ? t('tavern.new') : ''}</div>
    </div>
  );
}

export function TavernPacks() {
  const { t } = useT();
  const { save, buyPack } = useMetaStore();
  const [result, setResult] = useState<PackResult | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!result || revealed >= result.cards.length) {
      if (result && revealed >= result.cards.length) setBusy(false);
      return;
    }
    const t = setTimeout(() => {
      const c = result.cards[revealed];
      sound.play(c.rarity === 'legendary' ? 'legend' : c.rarity === 'rare' ? 'rare' : 'flip');
      if (c.duplicate) sound.play('coin');
      setRevealed((n) => n + 1);
    }, revealed === 0 ? 300 : 800);
    return () => clearTimeout(t);
  }, [result, revealed]);

  const buy = () => {
    const r = buyPack();
    if (!r) return;
    sound.play('coin');
    setResult(r);
    setRevealed(0);
    setBusy(true);
  };

  return (
    <Frame title={t('tavern.title')} testId="tavern-screen">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button data-testid="buy-pack" disabled={save.gold < PACK_PRICE || busy} onClick={buy} className="rounded bg-ac-arcane px-5 py-2 font-bold disabled:opacity-40">
          {t('tavern.buy', { price: PACK_PRICE })}
        </button>
        <span data-testid="pity" className="text-xs opacity-80">{t('tavern.pity', { n: save.pityCounter, max: PITY_THRESHOLD, next: PITY_THRESHOLD + 1 })}</span>
        {save.gold < PACK_PRICE && <span data-testid="pack-poor" className="text-xs text-ac-danger">{t('tavern.poor')}</span>}
      </div>
      {result && (
        <div className="flex flex-wrap justify-center gap-4" data-testid="pack-result">
          {result.cards.map((c, i) => (
            <div key={i} data-testid={`pack-card-${i}`} data-revealed={i < revealed}>
              <FlipCard cardId={c.cardId} rarity={c.rarity} flipped={i < revealed} dup={c.duplicate} refund={c.refund} />
            </div>
          ))}
        </div>
      )}
      {result?.pityTriggered && revealed >= 3 && <div className="mt-2 text-center text-sm text-ac-gold">{t('tavern.pityTriggered')}</div>}
    </Frame>
  );
}
