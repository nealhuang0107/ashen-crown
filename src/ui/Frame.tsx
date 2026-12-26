import type { ReactNode } from 'react';
import { useMetaStore } from '../store/metaStore';

export function Frame({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  const { go, save } = useMetaStore();
  return (
    <div
      data-testid={testId}
      className="flex h-full w-full flex-col overflow-y-auto bg-[#121318] text-[#e6d5b8]"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#c89b3c]/30 px-4 py-2">
        <button data-testid="btn-back" className="rounded bg-[#1b1410] px-3 py-1 text-sm" onClick={() => go('menu')}>← 返回</button>
        <h2 className="text-lg font-bold tracking-widest text-[#c89b3c]">{title}</h2>
        <div data-testid="gold" className="text-sm font-semibold">金幣 {save.gold}</div>
      </div>
      <div className="mx-auto w-full max-w-4xl flex-1 p-4">{children}</div>
    </div>
  );
}
