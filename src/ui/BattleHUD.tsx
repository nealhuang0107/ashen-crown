import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useGameStore } from '../store/gameStore';
import { OPPONENTS } from '../engine/opponents';
import { CardView } from './CardView';
import { SettingsModal } from './SettingsModal';
import { BossPortrait } from './BossPortrait';
import { ManaRunes } from './ManaRunes';
import { Icon, type IconName } from './icons';
import { COMMAND_CAP } from '../engine/cards';
import { dominionUsed } from '../engine/deck';
import { legalCasts } from '../engine/spells';
import { isInCheck } from '../engine/rules';
import type { PieceType, WeatherType } from '../engine/types';
import { LOCALE_NAMES, useT } from '../i18n';

const TYPE_SLOT: Record<PieceType, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const TYPE_GLYPH: Record<PieceType, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
const STD_KEY: Record<PieceType, string> = { p: 'std_pawn', n: 'std_knight', b: 'std_bishop', r: 'std_rook', q: 'std_queen', k: 'std_king' };
const WEATHER_ICON: Record<WeatherType, IconName> = { frost: 'snow', fog: 'fog', rain: 'rain' };
const WEATHER_BORDER: Record<WeatherType, string> = { frost: 'border-ac-arcane', fog: 'border-ac-outline', rain: 'border-ac-rare' };

/** 鍛鐵方形圖示按鈕（窄螢幕只留圖示，文字保留為 sr-only 供無障礙與測試） */
function IronButton({ testId, label, icon, text, onClick, danger }: { testId: string; label: string; icon: IconName; text?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`t-press inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-sm border bg-ac-surface-low px-2 text-ac-parchment hover:text-ac-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ac-gold ${danger ? 'border-ac-outline-variant hover:border-ac-blood hover:text-ac-on-blood' : 'border-ac-outline-variant hover:border-ac-gold'}`}
    >
      <Icon name={icon} size={18} />
      <span className="sr-only">{label}</span>
      {text && <span className="hidden text-xs font-semibold sm:inline" aria-hidden>{text}</span>}
    </button>
  );
}

export function BattleHUD({ onResetView }: { onResetView: () => void }) {
  const s = useGameStore();
  const { t, tm, locale } = useT();
  const { game, opponent } = s;
  const [weatherTip, setWeatherTip] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sel, setSel] = useState(-1);
  const [toastLog, setToastLog] = useState<unknown>(null);
  const [toastHidden, setToastHidden] = useState(false);
  const casts = useMemo(() => (game ? legalCasts(game) : []), [game]);
  const hasGame = !!game && !!opponent;
  const activeRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLElement>(null);
  const setHudInsets = s.setHudInsets;
  // 回報 HUD 上下遮擋高度，供 3D 鏡頭把棋盤置於兩者之間。每次渲染後同步量測（手牌增減立即生效），並以 ResizeObserver／resize 補捉尺寸變動。
  const report = () => {
    const top = topRef.current, bottom = bottomRef.current;
    if (!top || !bottom || activeRef.current) return;
    setHudInsets(Math.round(top.getBoundingClientRect().bottom), Math.round(window.innerHeight - bottom.getBoundingClientRect().top));
  };
  const reportRef = useRef(report);
  reportRef.current = report;
  useLayoutEffect(() => {
    reportRef.current();
  });
  useEffect(() => {
    const top = topRef.current, bottom = bottomRef.current;
    if (!top || !bottom) return;
    const run = () => reportRef.current();
    const ro = new ResizeObserver(run);
    ro.observe(top);
    ro.observe(bottom);
    window.addEventListener('resize', run);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', run);
    };
  }, [hasGame]);
  const over0 = !!game && game.status !== 'playing';
  const settle = s.settle;
  useEffect(() => {
    if (over0) settle();
  }, [over0, settle]);
  // 新播報出現時重新顯示（被關閉後）
  useEffect(() => {
    if (s.log !== toastLog) {
      setToastLog(s.log);
      setToastHidden(false);
    }
  }, [s.log, toastLog]);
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
    : s.castingCard ? t('battle.castPrompt', { card: s.castingCard })
    : game.spellCast ? t('battle.phase.stepB') : t('battle.phase.stepA');
  const inspected = s.inspectCard;
  const activeId = s.castingCard ?? inspected;
  const canCast = (id: string) => myTurn && !s.aiThinking && !s.isAnimating && casts.some((c) => c.cardId === id);
  const selPiece = s.selected !== null ? game.board[s.selected] : null;
  const who = over ? 'battle.who.over' : game.turn === 'w' ? 'battle.who.you' : 'battle.who.foe';
  const oppIdx = OPPONENTS.findIndex((o) => o.id === opponent.id);
  const activeIdx = activeId ? (me.hand[sel] === activeId ? sel : me.hand.indexOf(activeId)) : -1;
  // 選取手牌時卡片會向上展開；此時不更新 HUD 遮擋高度，避免 3D 鏡頭跳動
  activeRef.current = activeIdx >= 0;
  const why = s.isAnimating ? t('battle.locked') : myTurn ? t('battle.cannotCast') : t('battle.notYourTurn');
  const dominion = dominionUsed(s.playerLoadout?.unitSlots ?? {});
  const qualityLabel = t(s.quality === 'high' ? 'settings.quality.high' : 'settings.quality.eco');
  const panel = 'pointer-events-auto rounded-md border border-ac-outline-variant bg-ac-surface-lowest/90 shadow-lg';

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between text-ac-parchment" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {/* 頂部精簡 HUD 條 ＋ 單行羊皮紙播報 */}
      <div ref={topRef} className="flex flex-col items-center gap-2 px-2 pt-2 sm:px-6">
        <header className={`${panel} w-full max-w-7xl px-3 py-2`} data-testid="hud-top" aria-label="HUD">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex items-center gap-2">
                <BossPortrait id={opponent.id} size={40} />
                <div className="min-w-0">
                  <div className="font-bold leading-tight text-ac-parchment" data-testid="opponent-name">{t(`opponents.${opponent.id}.name`)}</div>
                  <div className="flex flex-wrap items-center gap-x-2">
                    <ManaRunes size="sm" mana={foe.mana} max={foe.maxMana} testId="mana-foe" label={t('battle.mana.foe')} />
                  </div>
                  <div className="hidden text-[11px] leading-tight text-ac-muted sm:block">{t('battle.aiDepth', { opponentTitle: opponent.id, depth: opponent.depth })}</div>
                </div>
              </div>
              <span role="status" className="inline-flex items-center gap-1 rounded-full border border-ac-gold bg-ac-blood px-3 py-1 text-ac-on-blood">
                <Icon name="swords" size={14} />
                <span className="text-xs font-semibold" data-testid="hud-turn">{t('battle.turnLine', { n: game.fullmove, who: t(who) })}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" data-testid="hud-weather" aria-label={t('battle.weather.clear')}>
              {game.weather.map((z, i) =>
                z ? (
                  <button key={i} type="button" className={`t-press inline-flex items-center gap-1 rounded-sm border bg-ac-surface-low px-2 py-1 text-xs font-semibold ${WEATHER_BORDER[z.type]}`} onClick={() => setWeatherTip(weatherTip === i ? null : i)}>
                    <Icon name={WEATHER_ICON[z.type]} size={14} className={z.type === 'frost' ? 'text-ac-arcane' : 'text-ac-muted'} />
                    <span className="sr-only sm:not-sr-only">{t('battle.weather.tag', { zone: i, weather: z.type, turns: z.turnsLeft })}</span>
                    <span aria-hidden className="font-mono tabular-nums sm:hidden">{'ABCD'[i]} {z.turnsLeft}T</span>
                  </button>
                ) : null,
              )}
              {game.weather.every((z) => !z) && <span className="text-xs text-ac-muted">{t('battle.weather.clear')}</span>}
            </div>
            <nav className="ml-auto flex items-center gap-1" aria-label="Utilities">
              <IronButton testId="btn-reset-view" label={t('battle.btn.resetView')} icon="focus" onClick={onResetView} />
              <IronButton testId="btn-quality" label={`${t('settings.quality')}: ${qualityLabel}`} icon="tune" text={qualityLabel} onClick={() => s.setQuality(s.quality === 'high' ? 'eco' : 'high')} />
              <IronButton testId="btn-mute" label={t('battle.btn.sound', { state: t(s.muted ? 'common.off' : 'common.on') })} icon={s.muted ? 'mute' : 'volume'} onClick={s.toggleMute} />
              <IronButton testId="btn-settings" label={t('battle.btn.settings')} icon="globe" text={LOCALE_NAMES[locale].short} onClick={() => setSettingsOpen(true)} />
              <IronButton testId="btn-resign" label={over ? t('battle.btn.menu') : t('battle.btn.resign')} icon="flag" danger onClick={() => (over ? s.backToMenu() : s.resign())} />
            </nav>
          </div>
          {weatherTip !== null && game.weather[weatherTip] && (
            <div className="mt-2 rounded-sm bg-ac-panel p-2 text-xs">{t(`weather.${game.weather[weatherTip]!.type}.name`)}: {t(`weather.${game.weather[weatherTip]!.type}.desc`)}</div>
          )}
        </header>
        {s.log && !toastHidden && (
          <div role="status" aria-live="polite" className="t-toast pointer-events-auto flex max-w-full items-center gap-2 rounded-sm border border-ac-outline-variant bg-ac-panel/90 px-3 py-1 shadow-md">
            <Icon name="book" size={16} className="shrink-0 text-ac-gold" />
            <span data-testid="hud-log" className="min-w-0 text-xs">{tm(s.log)}</span>
            <button type="button" aria-label={t('battle.feed.dismiss')} onClick={() => setToastHidden(true)} className="shrink-0 text-ac-muted hover:text-ac-gold">
              <Icon name="close" size={14} />
            </button>
          </div>
        )}
      </div>

      {/* 中央提示 */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-start gap-2 px-2 pt-2">
        {check && !game.rescueAvailable && (
          <div data-testid="banner-check" className="rounded-sm border border-ac-gold bg-ac-blood px-4 py-1 text-lg font-bold text-ac-on-blood">{t('battle.check')}</div>
        )}
        {game.rescueAvailable && myTurn && (
          <div data-testid="banner-rescue" className="max-w-[85%] rounded-sm border border-ac-gold bg-ac-blood px-4 py-1 text-center text-sm font-bold text-ac-on-blood">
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
          <div data-testid="piece-info" className="pointer-events-none flex max-w-[70%] flex-wrap items-center justify-center gap-x-2 rounded-sm border border-ac-outline-variant bg-ac-surface-lowest/85 px-3 py-1 text-xs">
            <span className="text-base leading-none">{TYPE_GLYPH[selPiece.type]}</span>
            <b>{selPiece.unitId ? t(`cards.${selPiece.unitId}.name`) : t(`piece.${STD_KEY[selPiece.type]}`)}</b>
            <span className="text-ac-muted">{t('battle.piece.role', { slot: TYPE_SLOT[selPiece.type] })}</span>
            {selPiece.hasBaseArmor && <span className="inline-flex items-center gap-0.5 text-ac-gold"><Icon name="shield" size={12} /> {t('battle.piece.armor')}</span>}
            {selPiece.snared && <span className="inline-flex items-center gap-0.5 text-ac-danger"><Icon name="lock" size={12} /> {t('battle.piece.snared')}</span>}
          </div>
        )}
        {s.contextLost && <div className="rounded-sm bg-ac-blood px-3 py-1 text-sm">{t('battle.webglLost')}</div>}
      </div>

      {/* 底部魔力條 ＋ 塔羅手牌列 */}
      <section ref={bottomRef} className="flex flex-col items-center gap-2 px-2 pb-1 sm:px-6" aria-label="Hand">
        <div className={`${panel} flex w-full max-w-4xl flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3 py-1.5`} data-testid="hud-mana-bar">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase text-ac-muted">{t('battle.mana.label')}</span>
            <ManaRunes mana={me.mana} max={me.maxMana} testId="mana-me" label={t('battle.mana.me')} />
          </div>
          <p className="min-w-0 text-xs text-ac-gold" data-testid="hud-phase">{phase}</p>
          <p className="hidden w-full text-[11px] text-ac-muted sm:block">
            {t('battle.dominion', { used: dominion, cap: COMMAND_CAP, deck: me.deck.length })}
          </p>
          <span className="sr-only" data-testid="hud-dominion">{dominion}</span>
        </div>
        <div className="hand-scroll pointer-events-auto flex w-full max-w-5xl snap-x snap-mandatory items-end gap-2 overflow-x-auto px-1 pb-1 pt-4 md:justify-center md:gap-3" data-testid="hand">
          {me.hand.map((id, i) => {
            const active = i === activeIdx;
            const castable = canCast(id);
            return (
              <CardView
                key={`${id}${i}`}
                cardId={id}
                testId={`hand-card-${id}`}
                selected={active}
                disabled={!castable && !active}
                onClick={() => {
                  setSel(i);
                  s.inspect(active && !s.castingCard ? null : id);
                }}
                actions={
                  active ? (
                    s.castingCard ? (
                      <button type="button" data-testid="btn-cancel-cast" className="t-press col-span-2 rounded-sm border border-ac-outline-variant bg-ac-surface-high px-2 py-1 text-xs font-semibold" onClick={s.cancel}>{t('common.cancel')}</button>
                    ) : (
                      <>
                        <button type="button" data-testid="btn-cast" disabled={!castable} className="t-press rounded-sm bg-ac-gold px-2 py-1 text-xs font-bold text-ac-on-primary hover:brightness-110 disabled:opacity-40" onClick={() => s.beginCast(id)}>{t('battle.cast')}</button>
                        <button type="button" data-testid="btn-cancel-inspect" className="t-press rounded-sm border border-ac-outline-variant bg-ac-surface-high px-2 py-1 text-xs font-semibold" onClick={() => s.inspect(null)}>{t('common.cancel')}</button>
                        {!castable && <span className="col-span-2 text-[10px] leading-tight text-ac-muted">{why}</span>}
                      </>
                    )
                  ) : undefined
                }
              />
            );
          })}
          {me.hand.length === 0 && <span className="px-2 text-xs text-ac-muted">{t('battle.noHand')}</span>}
        </div>
      </section>

      {/* 結果 */}
      {over && (
        <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-2">
          <div data-testid="result-overlay" className="flex max-w-full flex-col items-center gap-3 rounded-md border-2 border-ac-gold bg-ac-panel p-6">
            <div className="text-3xl font-bold" style={{ color: game.winner === 'w' ? 'var(--ac-gold)' : 'var(--ac-blood)' }}>{result}</div>
            <div className="text-sm text-ac-muted">{t(reasonKey[game.status])}</div>
            {s.reward && (
              <div data-testid="reward" className="text-center text-sm text-ac-gold">
                {t('battle.reward', { note: tm(s.reward.note), gold: s.reward.gold })}
                {s.reward.unitCardId ? t('battle.reward.unit', { card: s.reward.unitCardId }) : ''}
                {s.reward.unitRefund > 0 ? t('battle.reward.refund', { gold: s.reward.unitRefund }) : ''}
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <button data-testid="btn-rematch" className="t-press rounded-sm bg-ac-gold px-4 py-1.5 font-bold text-ac-on-primary hover:brightness-110" onClick={() => s.newGame(oppIdx, { mode: s.ctx?.mode, tier: s.ctx?.tier })}>{t('battle.rematch')}</button>
              <button className="t-press rounded-sm border border-ac-outline-variant bg-ac-surface-low px-4 py-1.5" onClick={s.backToMenu}>{t('battle.toMenu')}</button>
            </div>
          </div>
        </div>
      )}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} onResetView={onResetView} />}
    </div>
  );
}
