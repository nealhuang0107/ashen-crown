import { LOCALES, LOCALE_NAMES, useT } from '../i18n';
import { useMetaStore } from '../store/metaStore';
import { useGameStore } from '../store/gameStore';
import { prefersReducedMotion } from '../scene/animation/timing';

/** 選單／設定彈窗：語系、畫質、音效、動畫速度、重置視角、圖鑑。演出鎖定期間仍可操作。 */
export function SettingsModal({ onClose, onResetView }: { onClose: () => void; onResetView: () => void }) {
  const { t, locale } = useT();
  const setLocale = useMetaStore((s) => s.setLocale);
  const openCodex = useMetaStore((m) => m.openCodex);
  const s = useGameStore();
  const row = 'flex flex-col gap-1';
  const seg = (active: boolean) => `rounded border px-3 py-1.5 text-sm ${active ? 'border-ac-gold bg-ac-panel-hi text-ac-gold' : 'border-ac-gold/30 bg-ac-panel'}`;
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-2" data-testid="settings-modal" onClick={onClose}>
      <div
        className="flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto rounded-lg border border-ac-gold/60 bg-ac-surface p-4 text-ac-parchment"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold tracking-wide text-ac-gold">{t('settings.title')}</h2>
          <button data-testid="settings-close" className="rounded bg-ac-panel px-3 py-1 text-sm" onClick={onClose}>{t('common.close')}</button>
        </div>
        <div className={row}>
          <div className="text-xs opacity-80">{t('settings.language')}</div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup">
            {LOCALES.map((l) => (
              <button key={l} role="radio" aria-checked={l === locale} lang={l} data-testid={`lang-option-${l}`} className={seg(l === locale)} onClick={() => setLocale(l)}>{LOCALE_NAMES[l].full}</button>
            ))}
          </div>
        </div>
        <div className={row}>
          <div className="text-xs opacity-80">{t('settings.quality')}</div>
          <div className="flex flex-wrap gap-1.5">
            <button data-testid="btn-quality" className={seg(false)} onClick={() => s.setQuality(s.quality === 'high' ? 'eco' : 'high')}>
              {t('settings.quality')}: {t(s.quality === 'high' ? 'settings.quality.high' : 'settings.quality.eco')}
            </button>
            <button data-testid="btn-mute" className={seg(false)} onClick={s.toggleMute}>{t('battle.btn.sound', { state: t(s.muted ? 'common.off' : 'common.on') })}</button>
          </div>
        </div>
        <div className={row}>
          <div className="text-xs opacity-80">{t('settings.animSpeed')}</div>
          <div className="flex flex-wrap gap-1.5">
            {(['normal', 'fast'] as const).map((v) => (
              <button key={v} data-testid={`btn-anim-${v}`} aria-pressed={s.animationSpeed === v} className={seg(s.animationSpeed === v)} onClick={() => s.setAnimationSpeed(v)}>{t(`settings.anim.${v}`)}</button>
            ))}
          </div>
          {prefersReducedMotion() && <div className="text-xs opacity-70">{t('settings.reducedMotion')}</div>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button data-testid="settings-reset-view" className={seg(false)} onClick={() => { onResetView(); onClose(); }}>{t('settings.resetView')}</button>
          <button data-testid="settings-codex" className={seg(false)} onClick={() => { onClose(); openCodex(true); }}>{t('settings.codex')}</button>
        </div>
      </div>
    </div>
  );
}
