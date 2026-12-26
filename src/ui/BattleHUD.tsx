import { useEffect, useMemo, useState } from 'react';

import { useMetaStore } from '../store/metaStore';
import { useGameStore } from '../store/gameStore';
import { OPPONENTS } from '../engine/opponents';
import { CardView } from './CardView';
import { getCard, COMMAND_CAP, MAX_MANA } from '../engine/cards';
import { dominionUsed } from '../engine/deck';
import { legalCasts } from '../engine/spells';
import { isInCheck } from '../engine/rules';
import type { WeatherZone } from '../engine/types';

const W_NAME: Record<WeatherZone['type'], string> = { frost: '刺骨冰霜', fog: '蔽日濃霧', rain: '傾盆大雨' };
const W_DESC: Record<WeatherZone['type'], string> = {
  frost: '區內棋子移動最多 1 格，騎士改走八向 1 格，獵手無法射擊（石魔免疫）。',
  fog: '經過此區的滑行與遠程單位最遠 2 格。',
  rain: '區內特殊兵種技能失效，回歸基礎走法。',
};
const ZONE = ['A', 'B', 'C', 'D'];

function Mana({ label, mana, max, testId }: { label: string; mana: number; max: number; testId: string }) {
  return (
    <div className="flex items-center gap-1" data-testid={testId}>
      <span className="text-xs opacity-80">{label}</span>
      {Array.from({ length: MAX_MANA }, (_, i) => (
        <span key={i} className="inline-block h-3 w-3 rotate-45" style={{ background: i < mana ? '#3b82f6' : i < max ? '#1e3a6e' : '#2a2a30', border: '1px solid #0008' }} />
      ))}
      <span className="ml-1 text-sm font-semibold">{mana} / {max}</span>
    </div>
  );
}

export function BattleHUD({ onResetView }: { onResetView: () => void }) {
  const s = useGameStore();
  const { game, opponent } = s;
  const [weatherTip, setWeatherTip] = useState<number | null>(null);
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
  const result = !over ? '' : game.winner === 'w' ? '勝利！' : game.winner === 'b' ? '落敗…' : '和局';
  const reason: Record<string, string> = {
    checkmate: '將死', stalemate: '逼和', draw: game.drawReason === 'fifty_moves' ? '50 半回合無進展' : '回合上限', king_captured: '擊殺國王', resigned: '認輸',
  };
  const phase = over ? '對局結束' : s.aiThinking || game.turn === 'b' ? '對手思考中…' : s.castingCard ? '步驟 A：選擇施法目標' : game.spellCast ? '步驟 B：移動棋子' : '步驟 A（可選）打牌 → 步驟 B 走棋';
  const inspected = s.inspectCard;
  const canCast = (id: string) => myTurn && !s.aiThinking && casts.some((c) => c.cardId === id);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between text-[#e6d5b8]" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {/* 頂部精簡 HUD */}
      <div className="pointer-events-auto m-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#121318]/80 px-3 py-2 backdrop-blur" data-testid="hud-top">
        <div>
          <div className="text-sm font-bold" data-testid="opponent-name">{opponent.name}</div>
          <div className="text-[11px] opacity-70">{opponent.title}・AI 深度 {opponent.depth}</div>
        </div>
        <div className="flex flex-col gap-0.5">
          <Mana label="對手" mana={foe.mana} max={foe.maxMana} testId="mana-foe" />
          <Mana label="你" mana={me.mana} max={me.maxMana} testId="mana-me" />
        </div>
        <div className="flex flex-col items-end gap-1 text-xs">
          <div data-testid="hud-turn" className="font-semibold">
            第 {game.fullmove} 回合・{over ? '對局結束' : game.turn === 'w' ? '你的回合' : '對手回合'}
          </div>
          <div className="opacity-80" data-testid="hud-phase">{phase}</div>
          <div className="opacity-70">統御 <span data-testid="hud-dominion">{dominionUsed(s.playerLoadout?.unitSlots ?? {})}</span> / {COMMAND_CAP}・牌庫 {me.deck.length}</div>
        </div>
        <div className="flex flex-wrap gap-1" data-testid="hud-weather">
          {game.weather.map((z, i) =>
            z ? (
              <button key={i} className="rounded border border-[#c89b3c]/60 bg-[#1b1410] px-2 py-0.5 text-xs" onClick={() => setWeatherTip(weatherTip === i ? null : i)}>
                區{ZONE[i]}・{W_NAME[z.type]}（{z.turnsLeft}）
              </button>
            ) : null,
          )}
          {game.weather.every((z) => !z) && <span className="text-xs opacity-60">天氣：晴</span>}
        </div>
        {weatherTip !== null && game.weather[weatherTip] && (
          <div className="w-full rounded bg-[#1b1410] p-2 text-xs">{W_NAME[game.weather[weatherTip]!.type]}：{W_DESC[game.weather[weatherTip]!.type]}</div>
        )}
      </div>

      {/* 中央提示 */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-start gap-2 pt-2">
        {check && !game.rescueAvailable && (
          <div data-testid="banner-check" className="rounded bg-[#8c1d18] px-4 py-1 text-lg font-bold">將軍！</div>
        )}
        {game.rescueAvailable && myTurn && (
          <div data-testid="banner-rescue" className="rounded bg-[#8c1d18] px-4 py-1 text-center text-sm font-bold">
            無棋可走！可使用魔法解圍，或認輸
          </div>
        )}
        {s.aiBanner && (
          <div data-testid="ai-banner" className="pointer-events-none flex flex-col items-center gap-1 rounded-lg bg-black/60 p-3">
            <div className="text-sm">{opponent.name} 施放</div>
            <CardView cardId={s.aiBanner.cardId} big />
          </div>
        )}
        {s.contextLost && <div className="rounded bg-[#8c1d18] px-3 py-1 text-sm">WebGL 已中斷，請重新整理頁面或切換為省電畫質</div>}
      {/* 右側按鈕：位於 HUD 下方的中間層，自動跟隨 HUD 高度，不會與頂部 HUD 重疊 */}
      <div className="pointer-events-auto absolute right-2 top-2 z-[1] flex flex-col gap-1 text-xs">
        <button data-testid="btn-reset-view" className="rounded bg-[#1b1410]/90 px-2 py-1" onClick={onResetView}>重置視角</button>
        <button data-testid="btn-quality" className="rounded bg-[#1b1410]/90 px-2 py-1" onClick={() => s.setQuality(s.quality === 'high' ? 'eco' : 'high')}>畫質：{s.quality === 'high' ? '高' : '省電'}</button>
        <button data-testid="btn-codex" className="rounded bg-[#1b1410]/90 px-2 py-1" onClick={() => openCodex(true)}>圖鑑</button>
        <button data-testid="btn-mute" className="rounded bg-[#1b1410]/90 px-2 py-1" onClick={s.toggleMute}>音效：{s.muted ? '關' : '開'}</button>
        <button data-testid="btn-resign" className="rounded bg-[#5a1410]/90 px-2 py-1" onClick={() => (over ? s.backToMenu() : s.resign())}>{over ? '選單' : '認輸'}</button>
      </div>
      </div>

      {/* 戰況字幕 + 手牌列 */}
      <div className="pointer-events-auto m-2 flex w-[calc(100%-1rem)] max-w-full flex-col items-center gap-1">
        <div data-testid="hud-log" className="rounded bg-[#121318]/80 px-3 py-0.5 text-xs">{s.log || '　'}</div>
        {s.castingCard && (
          <div className="flex items-center gap-2 rounded bg-[#121318]/90 px-3 py-1 text-xs shadow">
            <span>點選棋盤目標（{getCard(s.castingCard).nameZh}）</span>
            <button data-testid="btn-cancel-cast" className="rounded bg-[#1b1410] px-2 py-0.5" onClick={s.cancel}>取消</button>
          </div>
        )}
        <div className="flex w-full max-w-full gap-1.5 overflow-x-auto px-1 pb-1 pt-3 sm:justify-center sm:gap-2" data-testid="hand">
          {me.hand.map((id, i) => (
            <CardView key={`${id}${i}`} cardId={id} testId={`hand-card-${id}`} selected={inspected === id || s.castingCard === id} disabled={!canCast(id)} onClick={() => s.inspect(inspected === id ? null : id)} />
          ))}
          {me.hand.length === 0 && <span className="text-xs opacity-60">手牌為空</span>}
        </div>
      </div>

      {/* 放大檢視 */}
      {inspected && (
        <div className="pointer-events-auto absolute inset-0 z-10 flex items-center justify-center bg-black/50" onClick={() => s.inspect(null)}>
          <div className="flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <CardView cardId={inspected} big />
            <div className="flex gap-2">
              <button data-testid="btn-cast" disabled={!canCast(inspected)} className="rounded bg-[#3b82f6] px-4 py-1 font-bold disabled:opacity-40" onClick={() => s.beginCast(inspected)}>施放</button>
              <button className="rounded bg-[#1b1410] px-4 py-1" onClick={() => s.inspect(null)}>關閉</button>
            </div>
            {!canCast(inspected) && <div className="text-xs opacity-80">{myTurn ? '魔力不足或沒有合法目標' : '現在不是你的回合'}</div>}
          </div>
        </div>
      )}

      {/* 結果 */}
      {over && (
        <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center bg-black/60">
          <div data-testid="result-overlay" className="flex flex-col items-center gap-3 rounded-lg bg-[#1b1410] p-6">
            <div className="text-3xl font-bold" style={{ color: game.winner === 'w' ? '#c89b3c' : '#8c1d18' }}>{result}</div>
            <div className="text-sm opacity-80">{reason[game.status]}</div>
            {s.reward && (
              <div data-testid="reward" className="text-center text-sm text-[#c89b3c]">
                {s.reward.note}：+{s.reward.gold} 金幣{s.reward.unitCardId ? `，獲得【${getCard(s.reward.unitCardId).nameZh}】` : ""}
                {s.reward.unitRefund > 0 ? `（招牌卡已達收藏上限，折算 +${s.reward.unitRefund} 金幣已含於總額）` : ""}
              </div>
            )}
            <div className="flex gap-2">
              <button data-testid="btn-rematch" className="rounded bg-[#3b82f6] px-4 py-1" onClick={() => s.newGame(OPP_INDEX(opponent.id), { mode: s.ctx?.mode, tier: s.ctx?.tier })}>再戰一局</button>
              <button className="rounded bg-[#121318] px-4 py-1" onClick={s.backToMenu}>返回選單</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const OPP_INDEX = (id: string) => OPPONENTS.findIndex((o) => o.id === id);
