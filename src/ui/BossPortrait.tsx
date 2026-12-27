/** 頭目圓形金框肖像：共用 boss-veteran.webp，依頭目調整色相以便辨識（規格 §4.2） */
const TINT: Record<string, string> = {
  baren: 'none',
  erin: 'hue-rotate(150deg) saturate(0.9)',
  viktor: 'hue-rotate(235deg) saturate(0.9)',
  hagen: 'grayscale(0.55) contrast(1.05)',
  morgan: 'hue-rotate(300deg) saturate(1.2) brightness(0.9)',
};

export function BossPortrait({ id, size = 40, className = '' }: { id: string; size?: number; className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden rounded-full border-2 border-ac-gold bg-ac-panel shadow-md ${className}`} style={{ width: size, height: size }}>
      <img src={`${import.meta.env.BASE_URL}assets/ui/boss-veteran.webp`} alt="" draggable={false} className="h-full w-full object-cover" style={{ filter: TINT[id] ?? 'none' }} />
    </span>
  );
}
