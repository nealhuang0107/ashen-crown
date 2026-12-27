import type { ReactNode } from 'react';
import { useMetaStore } from '../store/metaStore';
import { useT } from '../i18n';
import { Icon } from './icons';

/** 金幣袋小標籤（主選單與各分頁共用） */
export function GoldChip({ className = '' }: { className?: string }) {
  const gold = useMetaStore((s) => s.save.gold);
  const { t } = useT();
  return (
    <div data-testid="gold" className={`inline-flex items-center gap-1.5 rounded-full border border-ac-gold/70 bg-ac-surface-lowest/90 px-3 py-1 text-sm font-semibold text-ac-parchment ${className}`}>
      <Icon name="coin" size={16} className="text-ac-gold" />
      <span className="tabular-nums">{t('common.gold', { gold })}</span>
    </div>
  );
}

/** 分頁共用外框：鍛鐵標題列（返回、標題、金幣），內容區置中 */
export function Frame({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  const go = useMetaStore((s) => s.go);
  const { t } = useT();
  return (
    <div
      data-testid={testId}
      className="relative flex h-full w-full flex-col overflow-y-auto bg-[radial-gradient(ellipse_at_top,var(--ac-panel),var(--ac-surface)_55%)] text-ac-parchment"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
    >
      <div className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-ac-outline-variant bg-ac-surface-lowest/95 px-3 py-2 backdrop-blur">
        <button data-testid="btn-back" className="t-press inline-flex h-9 shrink-0 items-center gap-1 rounded-sm border border-ac-outline-variant bg-ac-surface-low px-3 text-sm hover:border-ac-gold hover:text-ac-gold" onClick={() => go('menu')}>
          <Icon name="back" size={16} />
          <span>{t('common.back').replace(/^←\s*/, '')}</span>
        </button>
        <h2 className="emboss min-w-0 text-center text-base font-bold tracking-wide text-ac-gold sm:text-lg sm:tracking-widest">{title}</h2>
        <GoldChip className="shrink-0" />
      </div>
      <div className="mx-auto w-full max-w-4xl flex-1 p-4">{children}</div>
    </div>
  );
}
