import { useState } from 'react';
import { useMetaStore } from '../store/metaStore';
import { SPELL_CARDS, UNIT_CARDS } from '../engine/cards';
import { CardView } from './CardView';

type Tab = 'units' | 'spells' | 'weather' | 'rules';
const TABS: [Tab, string][] = [['units', '特殊兵種'], ['spells', '魔法卡'], ['weather', '天氣與戰區'], ['rules', '基礎規則']];
const SLOT: Record<string, string> = { pawn: '士兵', knight: '騎士', bishop: '主教', rook: '城堡', queen: '皇后', king: '國王' };

export function CodexModal() {
  const { codexOpen, openCodex } = useMetaStore();
  const [tab, setTab] = useState<Tab>('units');
  if (!codexOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2" data-testid="codex" onClick={() => openCodex(false)}>
      <div className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#c89b3c]/60 bg-[#121318] text-[#e6d5b8]" onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-center justify-between border-b border-[#c89b3c]/30 px-4 py-2">
          <h2 className="font-bold tracking-widest text-[#c89b3c]">規則圖鑑</h2>
          <button data-testid="codex-close" className="rounded bg-[#1b1410] px-3 py-1 text-sm" onClick={() => openCodex(false)}>關閉</button>
        </div>
        <div className="flex gap-1 px-3 pt-2 text-sm">
          {TABS.map(([k, l]) => (
            <button key={k} data-testid={`codex-tab-${k}`} onClick={() => setTab(k)} className="rounded px-3 py-1" style={{ background: tab === k ? '#2a1f17' : '#1b1410', outline: tab === k ? '1px solid #c89b3c' : 'none' }}>{l}</button>
          ))}
        </div>
        <div className="overflow-y-auto p-4 text-sm leading-relaxed" data-testid={`codex-panel-${tab}`}>
          {tab === 'units' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {UNIT_CARDS.map((u) => (
                <div key={u.id} className="flex gap-3 rounded bg-[#1b1410] p-2" data-testid={`codex-entry-${u.id}`}>
                  <CardView cardId={u.id} />
                  <div><b>{u.nameZh}</b>（{SLOT[u.slot]}槽・統御 {u.dominion}）<div className="mt-1 opacity-80">{u.desc}</div></div>
                </div>
              ))}
            </div>
          )}
          {tab === 'spells' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {SPELL_CARDS.map((u) => (
                <div key={u.id} className="flex gap-3 rounded bg-[#1b1410] p-2" data-testid={`codex-entry-${u.id}`}>
                  <CardView cardId={u.id} />
                  <div><b>{u.nameZh}</b>（{u.kind === 'weather' ? '天氣' : '魔法'}・魔力 {u.mana}）<div className="mt-1 opacity-80">{u.desc}</div></div>
                </div>
              ))}
            </div>
          )}
          {tab === 'weather' && (
            <div className="space-y-3">
              <p><b>四個雙排戰區</b>：區 A＝Row 1–2（玩家底線）、區 B＝Row 3–4、區 C＝Row 5–6、區 D＝Row 7–8（敵方底線）。每張天氣卡施放於 1 個戰區，持續 3 個施法者回合；同區再施放會覆蓋並重設，多區可並存。</p>
              <p><b>刺骨冰霜</b>：起始於該區的棋子最大移動距離降為 1 格（騎士改走八向 1 格；荒原獵手無法射擊；攻城石魔免疫）。</p>
              <p><b>蔽日濃霧</b>：起點、終點或路徑經過該區的滑行棋子（后、城堡、主教、石魔）與遠程兵種，最遠僅能移動 2 格；騎士、1 格移動與獵手剛好 2 格的射擊不受影響。</p>
              <p><b>傾盆大雨</b>：起始於該區的特殊兵種技能暫時失效，回歸基礎走法（既有護甲仍生效；血月女爵淋雨時光環暫停）。</p>
              <p><b>戰爭號角</b>可讓單一棋子本回合無視冰霜與濃霧。<b>晴空萬里</b>清除全場天氣。</p>
            </div>
          )}
          {tab === 'rules' && (
            <div className="space-y-3">
              <p><b>回合</b>：開始（天氣倒數、魔力 +1 至上限 6 並回滿、抽 1 張）→ 主階段（可先打 1 張魔法／天氣牌，再走 1 步棋，走棋後自動結束）→ 結束（解除己方束縛）。手牌上限 5 張。</p>
              <p><b>護甲</b>：最多 1 層。攻擊有護甲的棋子時，防守方不死、護甲破裂，攻擊方退回原格（不算吃子）。</p>
              <p><b>勝負</b>：將死或擊殺國王。被將軍且無步可走時，若手牌有可解圍的魔法，可使用魔法解圍，否則落敗。灰燼領主持甲期間免疫將死。逼和、50 半回合無進展、100 回合上限為和局。</p>
              <p><b>簡化</b>：沒有過路兵與王車易位；士兵升變為標準皇后。任何魔法都不可直接摧毀國王。</p>
              <p><b>統御與牌組</b>：16 個兵種槽位，統御點數上限 20；魔法牌組固定 10 張（普通／稀有同名 ≤2、傳說 ≤1）。</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
