import { useState } from 'react';
import { LOCALES, LOCALE_NAMES, useT } from '../i18n';
import { useMetaStore } from '../store/metaStore';
import { Icon } from './icons';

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
        className="t-press inline-flex h-9 items-center gap-1.5 rounded-sm border border-ac-outline-variant bg-ac-surface-low px-3 text-sm hover:border-ac-gold hover:text-ac-gold"
        onClick={() => setOpen(!open)}
      >
        <Icon name="globe" size={16} />
        <span data-testid="lang-current" className="font-semibold">{LOCALE_NAMES[locale].short}</span>
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 z-30 mt-1 min-w-36 rounded-sm border border-ac-gold/60 bg-ac-surface p-1 shadow-lg">
          {LOCALES.map((l) => (
            <li key={l}>
              <button
                type="button"
                role="option"
                aria-selected={l === locale}
                data-testid={`lang-option-${l}`}
                lang={l}
                className={`w-full rounded-sm px-3 py-1.5 text-left text-sm ${l === locale ? 'bg-ac-panel-hi text-ac-gold' : 'hover:bg-ac-panel'}`}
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
