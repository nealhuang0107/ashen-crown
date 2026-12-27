import { useMetaStore } from '../store/metaStore';
import { sound } from '../audio/soundEngine';
import { useT } from '../i18n';
import { LanguageMenu } from './LanguageMenu';
import { GoldChip } from './Frame';
import { Icon, type IconName } from './icons';

export function MainMenu() {
  const { go, loadStatus, openCodex } = useMetaStore();
  const { t } = useT();
  const item = (id: string, icon: IconName, label: string, sub: string, onClick: () => void) => (
    <button
      key={id}
      data-testid={id}
      onClick={() => { sound.play('click'); onClick(); }}
      className="t-press t-lift group flex min-h-14 items-center gap-3 rounded-sm border-2 border-ac-gold/70 bg-ac-panel/90 px-3 py-2 text-left shadow-lg backdrop-blur-sm hover:-translate-y-0.5 hover:border-ac-gold hover:bg-ac-panel-hi"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ac-gold bg-ac-gold-container text-ac-gold"><Icon name={icon} size={20} /></span>
      <span className="min-w-0">
        <span className="block font-bold text-ac-parchment">{label}</span>
        <span className="block text-xs text-ac-muted">{sub}</span>
      </span>
    </button>
  );
  return (
    <div data-testid="main-menu" className="relative flex h-full w-full flex-col items-center overflow-y-auto bg-ac-bg text-ac-parchment">
      <img src={`${import.meta.env.BASE_URL}assets/ui/tavern-bg.webp`} alt="" draggable={false} className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center opacity-80" />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,var(--ac-surface-lowest)_95%)]" />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-28 bg-gradient-to-b from-ac-surface-lowest/90 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ac-surface-lowest/95 to-transparent" />
      <div data-testid="menu-toolbar" className="relative z-20 flex w-full items-center justify-between px-3 pb-1" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <GoldChip />
        <LanguageMenu />
      </div>
      <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center gap-4 px-4 pb-6" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
        <h1 className="emboss text-center text-2xl font-bold tracking-wider text-ac-gold sm:text-4xl sm:tracking-widest">{t('menu.title')}</h1>
        {loadStatus === 'corrupt' && <div className="max-w-md rounded-sm bg-ac-blood px-3 py-1 text-xs text-ac-on-blood">{t('menu.saveCorrupt')}</div>}
        {loadStatus === 'future' && <div className="max-w-md rounded-sm bg-ac-blood px-3 py-1 text-xs text-ac-on-blood">{t('menu.saveFuture')}</div>}
        <div className="grid w-full max-w-md gap-2.5">
          {item('menu-campaign', 'swords', t('menu.campaign.title'), t('menu.campaign.sub'), () => go('campaign'))}
          {item('menu-deck', 'deck', t('menu.deck.title'), t('menu.deck.sub'), () => go('deck'))}
          {item('menu-tavern', 'mug', t('menu.tavern.title'), t('menu.tavern.sub'), () => go('tavern'))}
          {item('menu-codex', 'book', t('menu.codex.title'), t('menu.codex.sub'), () => openCodex(true))}
        </div>
      </div>
    </div>
  );
}
