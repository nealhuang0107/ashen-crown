import { lazy, Suspense, useState } from 'react';
import { useGameStore } from './store/gameStore';
import { useMetaStore } from './store/metaStore';
import { MainMenu } from './ui/MainMenu';
import { CampaignScreen } from './ui/CampaignScreen';
import { DeckBuilder } from './ui/DeckBuilder';
import { TavernPacks } from './ui/TavernPacks';
import { CodexModal } from './ui/CodexModal';
import { BattleHUD } from './ui/BattleHUD';
import { useT } from './i18n';

const ChessScene = lazy(() => import('./scene/ChessScene').then((m) => ({ default: m.ChessScene })));

export function App() {
  const { t } = useT();
  const inBattle = useGameStore((s) => s.game !== null);
  const screen = useMetaStore((s) => s.screen);
  const [resetTick, setReset] = useState(0);
  let body;
  if (inBattle) {
    body = (
      <div className="relative h-full w-full overflow-hidden bg-ac-bg" data-testid="battlefield">
        <Suspense fallback={<div className="p-4 text-ac-parchment">{t('common.loading3d')}</div>}>
          <ChessScene resetTick={resetTick} />
        </Suspense>
        <BattleHUD onResetView={() => setReset((t) => t + 1)} />
      </div>
    );
  } else if (screen === 'campaign') body = <CampaignScreen />;
  else if (screen === 'deck') body = <DeckBuilder />;
  else if (screen === 'tavern') body = <TavernPacks />;
  else body = <MainMenu />;
  return (
    <>
      {body}
      <CodexModal />
    </>
  );
}
