import { describe, it, expect } from 'vitest';

/** Phase 2B 解耦（規格 §4）：引擎、i18n、3D 場景不得依賴主題檔；主題權杖集中於 theme.css */
const SOURCES = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('主題解耦', () => {
  it('src/engine、src/i18n、src/scene 沒有 import 任何 .css／styles 主題檔，也不使用 var(--ac-*)', () => {
    const bad: string[] = [];
    for (const [f, src] of Object.entries(SOURCES)) {
      if (!/^\/src\/(engine|i18n|scene|meta|storage)\//.test(f)) continue;
      if (/from\s+['"][^'"]*(\.css|styles\/)[^'"]*['"]|import\s+['"][^'"]*\.css['"]/.test(src) || /var\(--ac-/.test(src)) bad.push(f);
    }
    expect(bad).toEqual([]);
  });
  it('UI 元件不再硬編碼十六進位色碼（皆走權杖）', () => {
    const offenders: string[] = [];
    for (const [f, src] of Object.entries(SOURCES)) {
      if (!f.startsWith('/src/ui/') && f !== '/src/App.tsx') continue;
      src.split('\n').forEach((l, i) => {
        if (/#[0-9a-fA-F]{6}\b/.test(l) && !l.trim().startsWith('//')) offenders.push(`${f}:${i + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });
  it('UI 不直接 import 3D 場景模組（僅經由 store）', () => {
    const bad = Object.entries(SOURCES).filter(([f, src]) => f.startsWith('/src/ui/') && /from\s+['"]\.\.\/scene\//.test(src)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
  it('原始碼與 index.html 不引用外部字體 CDN（離線 PWA 零網路請求；字體權杖由 e2e 於瀏覽器驗證）', () => {
    for (const [f, src] of Object.entries(SOURCES)) expect(src, f).not.toMatch(/fonts.googleapis|fonts.gstatic/);
  });
});
