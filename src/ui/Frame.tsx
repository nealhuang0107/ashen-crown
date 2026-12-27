import type { ReactNode } from 'react';
import { useMetaStore } from '../store/metaStore';
import { useT } from '../i18n';

export function Frame({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  const { go, save } = useMetaStore();
  const { t } = useT();
  return (
    <div
      data-testid={testId}
      className="flex h-full w-full flex-col overflow-y-auto bg-ac-surface text-ac-parchment"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
    >
      <div className="flex items-center justify-between gap-2 border-b border-ac-gold/30 px-3 py-2">
        <button data-testid="btn-back" className="shrink-0 rounded bg-ac-panel px-3 py-1 text-sm" onClick={() => go('menu')}>{t('common.back')}</button>
        <h2 className="min-w-0 text-center text-base font-bold tracking-wide text-ac-gold sm:text-lg sm:tracking-widest">{title}</h2>
        <div data-testid="gold" className="shrink-0 text-sm font-semibold">{t('common.gold', { gold: save.gold })}</div>
      </div>
      <div className="mx-auto w-full max-w-4xl flex-1 p-4">{children}</div>
    </div>
  );
}
