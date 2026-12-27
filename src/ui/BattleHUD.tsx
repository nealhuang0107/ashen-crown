import { useEffect, useMemo, useState } from 'react';

import { useMetaStore } from '../store/metaStore';
import { useGameStore } from '../store/gameStore';
import { OPPONENTS } from '../engine/opponents';
import { CardView } from './CardView';
import { SettingsModal } from './SettingsModal';
import { COMMAND_CAP, MAX_MANA } from '../engine/cards';
import { dominionUsed } from '../engine/deck';
import { legalCasts } from '../engine/spells';
import { isInCheck } from '../engine/rules';
import type { PieceType } from '../engine/types';
import { useT } from '../i18n';

const TYPE_SLOT: Record<PieceType, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const TYPE_GLYPH: Record<PieceType, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
const STD_KEY: Record<PieceType, string> = { p: 'std_pawn', n: 'std_knight', b: 'std_bishop', r: 'std_rook', q: 'std_queen', k: 'std_king' };

function Mana({ label, mana, max, testId }: { label: string; mana: number; max: number; testId: string }) {
  return (
    <div className="flex items-center gap-1" data-testid={testId}>
      <span className="text-xs opacity-80">{label}</span>
      {Array.from({ length: MAX_MANA }, (_, i) => (
        <span key={i} className="inline-block h-3 w-3 rotate-45" style={{ background: i < mana ? 'var(--ac-arcane)' : i < max ? 'var(--ac-arcane-deep)' : 'var(--ac-track)', border: '1px solid #0008' }} />
      ))}
      <span className="ml-1 text-sm font-semibold">{mana} / {max}</span>
    </div>
  );
}

export function BattleHUD({ onResetView }: { onResetView: () => void }) {
  const s = useGameStore();
  const { t, tm } = useT();
  const { game, opponent } = s;
  const [weatherTip, setWeatherTip] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const casts = useMemo(() => (game ? legalCasts(game) : []), [game]);
  const openCodex = useMetaStore((m) => m.openCodex);
  const over0 = !!game && game.status !== 'playing';
  const settle = s.settle;
  useEffect(() => {
    if (over0) settle();
  }, [over0, settle]);
  if (!game || !opponent) return null;
  const me = game.sides.w, foe = game.sides.b;
  const myTurn = game.turn === 'w' && game.status === 'playing';
  const check = game.status === 'playing' && game.turn === 'w' && isInCheck(game, 'w');
  const over = game.status !== 'playing';
  const result = !over ? '' : game.winner === 'w' ? t('battle.result.win') : game.winner === 'b' ? t('battle.result.lose') : t('battle.result.draw');
  const reasonKey: Record<string, string> = {
    checkmate: 'battle.reason.checkmate', stalemate: 'battle.reason.stalemate',
    draw: game.drawReason === 'fifty_moves' ? 'battle.reason.fifty' : 'battle.reason.turnLimit',
    king_captured: 'battle.reason.kingCaptured', resigned: 'battle.reason.resigned',
  };
  const phase = over ? t('battle.phase.over')
    : s.isAnimating ? t('battle.phase.animating')
    : s.aiThinking || game.turn === 'b' ? t('battle.phase.thinking')
    : s.castingCard ? t('battle.phase.pickTarget')
    : game.spellCast ? t('battle.phase.stepB') : t('battle.phase.stepA');
  const inspected = s.inspectCard;
  const canCast = (id: string) => myTurn && !s.aiThinking && !s.isAnimating && casts.some((c) => c.cardId === id);
  const selPiece = s.selected !== null ? game.board[s.selected] : null;
  const who = over ? 'battle.who.over' : game.turn === 'w' ? 'battle.who.you' : 'battle.who.foe';
  const oppIdx = OPPONENTS.findIndex((o) => o.id === opponent.id);
  const btn = 'rounded bg-ac-panel/90 px-2 py-1';

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between text-ac-parchment" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {/* 頂部精簡 HUD */}
      <div className="pointer-events-auto m-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-ac-surface/80 px-3 py-2 backdrop-blur" data-testid="hud-top">
        <div className="min-w-0">
          <div className="text-sm font-bold" data-testid="opponent-name">{t(`opponents.${opponent.id}.name`)}</div>
          <div className="text-[11px] opacity-70">{t('battle.aiDepth', { opponentTitle: opponent.id, depth: opponent.depth })}</div>
        </div>
        <div className="flex flex-col gap-0.5">
          <Mana label={t('battle.mana.foe')} mana={foe.mana} max={foe.maxMana} testId="mana-foe" />
          <Mana label={t('battle.mana.me')} mana={me.mana} max={me.maxMana} testId="mana-me" />
        </div>
        <div className="flex min-w-0 flex-col items-end gap-0.5 text-xs">
          <div data-testid="hud-turn" className="font-semibold">{t('battle.turnLine', { n: game.fullmove, who: t(who) })}</div>
          <div className="opacity-80" data-testid="hud-phase">{phase}</div>
          <div className="opacity-70">{t('battle.dominion', { used: dominionUsed(s.playerLoadout?.unitSlots ?? {}), cap: COMMAND_CAP, deck: me.deck.length })}<span className="sr-only" data-testid="hud-dominion">{dominionUsed(s.playerLoadout?.unitSlots ?? {})}</span></div>
        </div>
        <div className="flex flex-wrap gap-1" data-testid="hud-weather">
          {game.weather.map((z, i) =>
            z ? (
              <button key={i} className="rounded border border-ac-gold/60 bg-ac-panel px-2 py-0.5 text-xs" onClick={() => setWeatherTip(weatherTip === i ? null : i)}>
                {t('battle.weather.tag', { zone: i, weather: z.type, turns: z.turnsLeft })}
              </button>
            ) : null,
          )}
          {game.weather.every((z) => !z) && <span className="text-xs opacity-60">{t('battle.weather.clear')}</span>}
        </div>
        {weatherTip !== null && game.weather[weatherTip] && (
          <div className="w-full rounded bg-ac-panel p-2 text-xs">{t(`weather.${game.weather[weatherTip]!.type}.name`)}: {t(`weather.${game.weather[weatherTip]!.type}.desc`)}</div>
        )}
      </div>

      {/* 中央提示 */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-start gap-2 pt-2">
        {check && !game.rescueAvailable && (
          <div data-testid="banner-check" className="rounded bg-ac-blood px-4 py-1 text-lg font-bold">{t('battle.check')}</div>
        )}
        {game.rescueAvailable && myTurn && (
          <div data-testid="banner-rescue" className="max-w-[70%] rounded bg-ac-blood px-4 py-1 text-center text-sm font-bold">
            {t('battle.rescue')}
          </div>
        )}
        {s.aiBanner && (
          <div data-testid="ai-banner" className="pointer-events-none flex flex-col items-center gap-1 rounded-lg bg-black/60 p-3">
            <div className="text-sm">{t('battle.aiCasts', { opponent: opponent.id })}</div>
            <CardView cardId={s.aiBanner.cardId} big />
          </div>
        )}
        {selPiece && !s.aiBanner && (
          <div data-testid="piece-info" className="pointer-events-none flex max-w-[60%] flex-wrap items-center justify-center gap-x-2 rounded bg-ac-surface/85 px-3 py-1 text-xs">
            <span className="text-base leading-none">{TYPE_GLYPH[selPiece.type]}</span>
            <b>{selPiece.unitId ? t(`cards.${selPiece.unitId}.name`) : t(`piece.${STD_KEY[selPiece.type]}`)}</b>
            <span className="opacity-80">{t('battle.piece.role', { slot: TYPE_SLOT[selPiece.type] })}</span>
            {selPiece.hasBaseArmor && <span className="text-ac-gold">🛡 {t('battle.piece.armor')}</span>}
            {selPiece.snared && <span className="text-ac-danger">⛓ {t('battle.piece.snared')}</span>}
          </div>
        )}
        {s.contextLost && <div className="rounded bg-ac-blood px-3 py-1 text-sm">{t('battle.webglLost')}</div>}
        {/* 右側按鈕：位於 HUD 下方的中間層，自動跟隨 HUD 高度，不會與頂部 HUD 重疊 */}
        <div className="pointer-events-auto absolute right-2 top-2 z-[1] flex max-w-[5.5rem] flex-col gap-1 text-xs">
          <button data-testid="btn-reset-view" className={btn} onClick={onResetView}>{t('battle.btn.resetView')}</button>
          <button data-testid="btn-settings" className={btn} onClick={() => setSettingsOpen(true)}>⚙ {t('battle.btn.settings')}</button>
          <button data-testid="btn-codex" className={btn} onClick={() => openCodex(true)}>{t('battle.btn.codex')}</button>
          <button data-testid="btn-mute" className={btn} onClick={s.toggleMute}>{t('battle.btn.sound', { state: t(s.muted ? 'common.off' : 'common.on') })}</button>
          <button data-testid="btn-resign" className="rounded bg-ac-blood-deep/90 px-2 py-1" onClick={() => (over ? s.backToMenu() : s.resign())}>{over ? t('battle.btn.menu') : t('battle.btn.resign')}</button>
        </div>
      </div>

      {/* 戰況字幕 + 手牌列 */}
      <div className="pointer-events-auto m-2 flex w-[calc(100%-1rem)] max-w-full flex-col items-center gap-1">
        <div data-testid="hud-log" className="max-w-full rounded bg-ac-surface/80 px-3 py-0.5 text-center text-xs">{s.log ? tm(s.log) : '　'}</div>
        {s.castingCard && (
          <div className="flex max-w-full flex-wrap items-center justify-center gap-2 rounded bg-ac-surface/90 px-3 py-1 text-xs shadow">
            <span>{t('battle.castPrompt', { card: s.castingCard })}</span>
            <button data-testid="btn-cancel-cast" className="rounded bg-ac-panel px-2 py-0.5" onClick={s.cancel}>{t('common.cancel')}</button>
          </div>
        )}
        <div className="flex w-full max-w-full gap-1.5 overflow-x-auto px-1 pb-1 pt-3 sm:justify-center sm:gap-2" data-testid="hand">
          {me.hand.map((id, i) => (
            <CardView key={`${id}${i}`} cardId={id} testId={`hand-card-${id}`} selected={inspected === id || s.castingCard === id} disabled={!canCast(id)} onClick={() => s.inspect(inspected === id ? null : id)} />
          ))}
          {me.hand.length === 0 && <span className="text-xs opacity-60">{t('battle.noHand')}</span>}
        </div>
      </div>

      {/* 放大檢視 */}
      {inspected && (
        <div className="pointer-events-auto absolute inset-0 z-10 flex items-center justify-center bg-black/50" onClick={() => s.inspect(null)}>
          <div className="flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <CardView cardId={inspected} big />
            <div className="flex gap-2">
              <button data-testid="btn-cast" disabled={!canCast(inspected)} className="rounded bg-ac-arcane px-4 py-1 font-bold disabled:opacity-40" onClick={() => s.beginCast(inspected)}>{t('battle.cast')}</button>
              <button className="rounded bg-ac-panel px-4 py-1" onClick={() => s.inspect(null)}>{t('common.close')}</button>
            </div>
            {!canCast(inspected) && <div className="max-w-[16rem] text-center text-xs opacity-80">{s.isAnimating ? t('battle.locked') : myTurn ? t('battle.cannotCast') : t('battle.notYourTurn')}</div>}
          </div>
        </div>
      )}

      {/* 結果 */}
      {over && (
        <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-2">
          <div data-testid="result-overlay" className="flex max-w-full flex-col items-center gap-3 rounded-lg bg-ac-panel p-6">
            <div className="text-3xl font-bold" style={{ color: game.winner === 'w' ? 'var(--ac-gold)' : 'var(--ac-blood)' }}>{result}</div>
            <div className="text-sm opacity-80">{t(reasonKey[game.status])}</div>
            {s.reward && (
              <div data-testid="reward" className="text-center text-sm text-ac-gold">
                {t('battle.reward', { note: tm(s.reward.note), gold: s.reward.gold })}
                {s.reward.unitCardId ? t('battle.reward.unit', { card: s.reward.unitCardId }) : ''}
                {s.reward.unitRefund > 0 ? t('battle.reward.refund', { gold: s.reward.unitRefund }) : ''}
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <button data-testid="btn-rematch" className="rounded bg-ac-arcane px-4 py-1" onClick={() => s.newGame(oppIdx, { mode: s.ctx?.mode, tier: s.ctx?.tier })}>{t('battle.rematch')}</button>
              <button className="rounded bg-ac-surface px-4 py-1" onClick={s.backToMenu}>{t('battle.toMenu')}</button>
            </div>
          </div>
        </div>
      )}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} onResetView={onResetView} />}
    </div>
  );
}
