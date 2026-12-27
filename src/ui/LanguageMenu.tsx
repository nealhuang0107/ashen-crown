import { useState } from 'react';
import { LOCALES, LOCALE_NAMES, useT } from '../i18n';
import { useMetaStore } from '../store/metaStore';

/** 主選單頂部：🌐＋目前語系縮寫，點開列出 5 種語言（固定顯示原語名稱） */
export function LanguageMenu() {
  const { locale, t } = useT();
  const setLocale = useMetaStore((s) => s.setLocale);
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" data-testid="lang-menu">
      <button
        type="button"
        data-testid="lang-button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('common.language')}
        className="flex items-center gap-1 rounded border border-ac-gold/50 bg-ac-panel px-3 py-1 text-sm"
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden>🌐</span>
        <span data-testid="lang-current">{LOCALE_NAMES[locale].short}</span>
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 z-30 mt-1 min-w-36 rounded border border-ac-gold/60 bg-ac-surface p-1 shadow-lg">
          {LOCALES.map((l) => (
            <li key={l}>
              <button
                type="button"
                role="option"
                aria-selected={l === locale}
                data-testid={`lang-option-${l}`}
                lang={l}
                className={`w-full rounded px-3 py-1.5 text-left text-sm ${l === locale ? 'bg-ac-panel-hi text-ac-gold' : 'hover:bg-ac-panel'}`}
                onClick={() => {
                  setLocale(l);
                  setOpen(false);
                }}
              >
                {LOCALE_NAMES[l].full}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
