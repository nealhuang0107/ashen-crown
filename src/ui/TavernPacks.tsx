import { useEffect, useState } from 'react';
import { useMetaStore } from '../store/metaStore';
import { Frame } from './Frame';
import { CardView } from './CardView';
import { Icon } from './icons';
import { PACK_PRICE, PITY_THRESHOLD, type PackResult } from '../engine/packs';
import { sound } from '../audio/soundEngine';
import { useT } from '../i18n';

/** 塔羅翻牌：背面為火漆封印徽章，正面為塔羅卡；稀有度光暈 */
function FlipCard({ cardId, rarity, flipped, dup, refund }: { cardId: string; rarity: string; flipped: boolean; dup: boolean; refund: number }) {
  const { t } = useT();
  const glow = rarity === 'legendary' ? '0 0 28px 8px var(--ac-gold)' : rarity === 'rare' ? '0 0 18px 4px var(--ac-arcane)' : 'none';
  return (
    <div className="flex flex-col items-center gap-1">
      <div style={{ perspective: 800 }}>
        <div style={{ transformStyle: 'preserve-3d', transition: 'transform 0.7s', transform: flipped ? 'rotateY(0deg)' : 'rotateY(180deg)', position: 'relative', boxShadow: flipped ? glow : 'none', borderRadius: 8 }}>
          <div style={{ backfaceVisibility: 'hidden' }}><CardView cardId={cardId} big /></div>
          <div className="absolute inset-0 flex items-center justify-center rounded-md border-2 border-ac-gold bg-ac-panel text-ac-blood" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
            <Icon name="wax" size={84} />
          </div>
        </div>
      </div>
      <div className="min-h-5 text-center text-xs text-ac-gold">{flipped && dup ? <span className="inline-flex items-center gap-1 rounded-full border border-ac-gold px-2 py-0.5"><Icon name="coin" size={12} />{t('tavern.dup', { gold: refund })}</span> : flipped ? t('tavern.new') : ''}</div>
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
    const timer = setTimeout(() => {
      const c = result.cards[revealed];
      sound.play(c.rarity === 'legendary' ? 'legend' : c.rarity === 'rare' ? 'rare' : 'flip');
      if (c.duplicate) sound.play('coin');
      setRevealed((n) => n + 1);
    }, revealed === 0 ? 300 : 800);
    return () => clearTimeout(timer);
  }, [result, revealed]);

  const buy = () => {
    const r = buyPack();
    if (!r) return;
    sound.play('coin');
    setResult(r);
    setRevealed(0);
    setBusy(true);
  };
  const pity = Math.min(PITY_THRESHOLD, save.pityCounter);

  return (
    <Frame title={t('tavern.title')} testId="tavern-screen">
      {/* 暗皮革＋古銅金框＋火漆封印卡包 */}
      <div className="mb-4 flex flex-col items-stretch gap-3 rounded-md border-2 border-ac-gold/70 bg-[linear-gradient(160deg,var(--ac-panel-hi),var(--ac-panel))] p-3 shadow-lg sm:flex-row sm:items-center">
        <button data-testid="buy-pack" disabled={save.gold < PACK_PRICE || busy} onClick={buy} className="t-press t-lift inline-flex min-h-14 items-center justify-center gap-3 rounded-sm border-2 border-ac-gold bg-ac-surface-lowest/80 px-5 py-2 font-bold text-ac-parchment enabled:hover:-translate-y-0.5 enabled:hover:bg-ac-surface-low disabled:opacity-40">
          <span className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center text-ac-on-blood"><Icon name="wax" size={40} className="absolute inset-0 text-ac-blood" /><Icon name="crown" size={16} className="relative" /></span>
          <span>{t('tavern.buy', { price: PACK_PRICE })}</span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="h-2 overflow-hidden rounded-sm border border-ac-outline-variant bg-ac-track" role="progressbar" aria-valuemin={0} aria-valuemax={PITY_THRESHOLD} aria-valuenow={pity}>
            <div className="h-full bg-ac-gold" style={{ width: `${(pity / PITY_THRESHOLD) * 100}%` }} />
          </div>
          <span data-testid="pity" className="mt-1 block text-xs text-ac-muted">{t('tavern.pity', { n: save.pityCounter, max: PITY_THRESHOLD, next: PITY_THRESHOLD + 1 })}</span>
        </div>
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
