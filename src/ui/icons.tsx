// 本機內嵌 SVG 圖示（承襲 Material Symbols Outlined 的線條語彙）。不使用任何外部圖示字型／CDN。
const P: Record<string, string> = {
  swords: 'M5 19 19 5M14.5 5H19v4.5M5 5l14 14M5 14.5V19h4.5',
  snow: 'M12 3v18M4.6 7.5l14.8 9M4.6 16.5l14.8-9M9.5 4.5 12 6.5l2.5-2M9.5 19.5 12 17.5l2.5 2',
  fog: 'M7 13h10a3 3 0 0 0 0-6 4.5 4.5 0 0 0-8.7-1A3.5 3.5 0 0 0 7 13zM5 17h11M8 20.5h11',
  rain: 'M7 12h10a3 3 0 0 0 0-6 4.5 4.5 0 0 0-8.7-1A3.5 3.5 0 0 0 7 12zM8 15.5l-1 3.5M12.5 15.5l-1 3.5M17 15.5l-1 3.5',
  focus: 'M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  volume: 'M4 10v4h3l5 4V6l-5 4H4zM16 9.2a4 4 0 0 1 0 5.6M18.8 6.5a8 8 0 0 1 0 11',
  mute: 'M4 10v4h3l5 4V6l-5 4H4zM16 9.5l5 5M21 9.5l-5 5',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18',
  flag: 'M5 21V4M5 4h12l-2.5 4 2.5 4H5',
  book: 'M3.5 5H10a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H3.5zM20.5 5H14a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6.5z',
  close: 'M6 6l12 12M18 6 6 18',
  gear: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v2.5',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5v9M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3H14.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  crown: 'M4 19h16M4 19 3 7l5 4 4-6 4 6 5-4-1 12',
  deck: 'M8 4h11v14H8zM5 7v14h11',
  mug: 'M5 6h10v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 9h2.5a2 2 0 0 1 0 4H15M8 3.5c0 1 1 1 1 2M11 3.5c0 1 1 1 1 2',
  back: 'M15 5l-7 7 7 7',
  scroll: 'M7 4h11a2 2 0 0 1 2 2v1H9v11a2 2 0 0 1-4 0V6a2 2 0 0 1 2-2zM9 9h9M9 13h7',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4',
  wind: 'M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h6a2 2 0 1 1-2 2',
  swap: 'M6 8h12l-3-3.5M18 16H6l3 3.5',
  flame: 'M12 3c.5 3 4.5 4.5 4.5 9.5a4.5 4.5 0 0 1-9 0c0-2 1-3.2 2-4.2.2 1.4 1 2.2 2 2.2 0-2.5-1-4.5.5-7.5z',
  wax: 'M12 3.5c2 0 3 1.3 4.5 1.3s3 .8 3 2.7-1 2.2-1 3.6 1.2 2.3.2 4-2.7 1.2-3.7 2.3-2 3-3 3-2.2-1.8-3.4-2.9-2.9-.6-3.8-2.2.3-2.6.2-3.9-1-1.6-.7-3.3 2.4-1.5 3.8-2 2.8-2.6 4.9-2.6z',
};
const FILLED = new Set(['star']);

export type IconName = keyof typeof P | 'star';

export function Icon({ name, size = 18, className = '' }: { name: IconName; size?: number; className?: string }) {
  if (name === 'star') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
        <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" data-filled={FILLED.has(name)}>
      <path d={P[name]} />
    </svg>
  );
}
