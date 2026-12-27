import { useMetaStore } from '../store/metaStore';
import { sound } from '../audio/soundEngine';
import { useT } from '../i18n';
import { LanguageMenu } from './LanguageMenu';

export function MainMenu() {
  const { go, save, loadStatus, openCodex } = useMetaStore();
  const { t } = useT();
  const item = (id: string, label: string, sub: string, onClick: () => void) => (
    <button key={id} data-testid={id} onClick={() => { sound.play('click'); onClick(); }} className="rounded border border-ac-gold/50 bg-ac-panel px-4 py-3 text-left hover:bg-ac-panel-hi">
      <div className="font-semibold">{label}</div>
      <div className="text-xs opacity-70">{sub}</div>
    </button>
  );
  return (
    <div data-testid="main-menu" className="relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-y-auto bg-[radial-gradient(ellipse_at_top,var(--ac-panel-hi),var(--ac-bg))] p-6 text-ac-parchment"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))', paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
      <div className="absolute right-3 z-20" style={{ top: 'max(0.75rem, env(safe-area-inset-top))' }} data-testid="menu-toolbar">
        <LanguageMenu />
      </div>
      <h1 className="mt-8 text-center text-2xl font-bold tracking-wider text-ac-gold sm:text-3xl sm:tracking-widest">{t('menu.title')}</h1>
      <div data-testid="gold" className="text-sm">{t('common.gold', { gold: save.gold })}</div>
      {loadStatus === 'corrupt' && <div className="max-w-md rounded bg-ac-blood px-3 py-1 text-xs">{t('menu.saveCorrupt')}</div>}
      {loadStatus === 'future' && <div className="max-w-md rounded bg-ac-blood px-3 py-1 text-xs">{t('menu.saveFuture')}</div>}
      <div className="grid w-full max-w-md gap-2">
        {item('menu-campaign', t('menu.campaign.title'), t('menu.campaign.sub'), () => go('campaign'))}
        {item('menu-deck', t('menu.deck.title'), t('menu.deck.sub'), () => go('deck'))}
        {item('menu-tavern', t('menu.tavern.title'), t('menu.tavern.sub'), () => go('tavern'))}
        {item('menu-codex', t('menu.codex.title'), t('menu.codex.sub'), () => openCodex(true))}
      </div>
    </div>
  );
}
