// 12 張魔法／天氣卡：合法目標與結算（純函式）
import type { Cell, Color, GameState, GameEvent, SpellCast, SpellTarget, WeatherZone } from './types';
import { getCard, isSpellCard } from './cards';
import {
  drawCards, hasArmor, breakArmor, inCheckDuringEnemyTurn, isPromotionRow, kingInCheck, opp, promote, rowOf, tickWeather,
} from './rules';

const RANK: Record<string, number> = { q: 4, r: 3, b: 2, n: 2, p: 1, k: 0 };

const isEnemyNonKing = (c: Cell, me: Color) => !!c && c.color !== me && c.type !== 'k';
const isOwnNonKing = (c: Cell, me: Color) => !!c && c.color === me && c.type !== 'k';

/** 列舉某張魔法卡所有「資格上」可指定的目標（不含王安全後驗） */
export function rawTargets(state: GameState, cardId: string, caster: Color = state.turn): SpellTarget[] {
  const b = state.board;
  const out: SpellTarget[] = [];
  switch (cardId) {
    case 's_frost':
    case 's_fog':
    case 's_rain':
      for (let z = 0; z < 4; z++) out.push({ zone: z });
      break;
    case 's_clear':
    case 's_gambit':
      out.push({});
      break;
    case 's_aegis':
      for (let i = 0; i < 64; i++) if (isOwnNonKing(b[i], caster) && !hasArmor(b, state.weather, i)) out.push({ square: i });
      break;
    case 's_warhorn':
      for (let i = 0; i < 64; i++) if (isOwnNonKing(b[i], caster)) out.push({ square: i });
      break;
    case 's_gale': {
      const dir = caster === 'w' ? 8 : -8;
      for (let i = 0; i < 64; i++) {
        if (!isEnemyNonKing(b[i], caster)) continue;
        const to = i + dir;
        if (to < 0 || to > 63 || b[to]) continue;
        out.push({ square: i });
      }
      break;
    }
    case 's_snare':
      for (let i = 0; i < 64; i++) if (isEnemyNonKing(b[i], caster)) out.push({ square: i });
      break;
    case 's_pyre': {
      const [lo, hi] = caster === 'w' ? [0, 5] : [2, 7];
      for (let i = 0; i < 64; i++) {
        const p = b[i];
        if (p && p.color !== caster && p.type === 'p' && rowOf(i) >= lo && rowOf(i) <= hi) out.push({ square: i });
      }
      break;
    }
    case 's_scorch': {
      let best = 0;
      for (let i = 0; i < 64; i++) if (isEnemyNonKing(b[i], caster)) best = Math.max(best, RANK[b[i]!.type]);
      if (best === 0) break;
      for (let i = 0; i < 64; i++) if (isEnemyNonKing(b[i], caster) && RANK[b[i]!.type] === best) out.push({ square: i });
      break;
    }
    case 's_swap': {
      const own: number[] = [];
      for (let i = 0; i < 64; i++) if (isOwnNonKing(b[i], caster)) own.push(i);
      for (let x = 0; x < own.length; x++) {
        for (let y = x + 1; y < own.length; y++) {
          out.push({ square: own[x], square2: own[y] });
        }
      }
      break;
    }
  }
  return out;
}

function addEvent(events: GameEvent[], e: GameEvent) {
  events.push(e);
}

/** 直接結算魔法（不檢查魔力、手牌與王安全；呼叫端負責） */
export function resolveSpell(state: GameState, cast: SpellCast, caster: Color): GameState {
  const card = getCard(cast.cardId);
  if (!isSpellCard(card)) throw new Error('Not a spell card');
  const board = state.board.slice();
  let weather = state.weather;
  let warhorn = state.warhorn;
  let sides = state.sides;
  const events: GameEvent[] = [{ type: 'spell', cardId: cast.cardId, color: caster }];
  const sq = cast.target.square;

  const setSide = (patch: Partial<GameState['sides']['w']>) => {
    sides = { ...sides, [caster]: { ...sides[caster], ...patch } };
  };
  const doDraw = (n: number) => {
    const r = drawCards(sides[caster], n);
    setSide({ hand: r.hand, deck: r.deck });
    addEvent(events, { type: 'draw', color: caster, amount: r.drawn });
  };

  // 付魔力並移除手牌
  const hand = sides[caster].hand.slice();
  const idx = hand.indexOf(cast.cardId);
  if (idx >= 0) hand.splice(idx, 1);
  setSide({ hand, mana: sides[caster].mana - card.mana });

  switch (cast.cardId) {
    case 's_frost':
    case 's_fog':
    case 's_rain': {
      const z: WeatherZone = { type: card.weather!, turnsLeft: 3, caster };
      weather = weather.map((w, i) => (i === cast.target.zone ? z : w));
      addEvent(events, { type: 'weather', square: cast.target.zone, cardId: cast.cardId });
      break;
    }
    case 's_clear':
      weather = weather.map(() => null);
      doDraw(1);
      break;
    case 's_gambit':
      doDraw(2);
      break;
    case 's_aegis':
      board[sq!] = { ...board[sq!]!, hasBaseArmor: true };
      break;
    case 's_warhorn':
      if (!hasArmor(board, weather, sq!)) board[sq!] = { ...board[sq!]!, hasBaseArmor: true };
      warhorn = [...warhorn, board[sq!]!.id];
      break;
    case 's_gale': {
      const to = sq! + (caster === 'w' ? 8 : -8);
      board[to] = board[sq!];
      board[sq!] = null;
      addEvent(events, { type: 'push', square: sq, square2: to });
      break;
    }
    case 's_snare':
      board[sq!] = { ...board[sq!]!, snared: true };
      break;
    case 's_pyre':
    case 's_scorch':
      if (hasArmor(board, weather, sq!)) {
        board[sq!] = breakArmor(board, weather, sq!);
        addEvent(events, { type: 'armorBreak', square: sq });
      } else {
        addEvent(events, { type: 'destroy', square: sq, pieceId: board[sq!]!.id });
        board[sq!] = null;
      }
      break;
    case 's_swap': {
      const a = board[sq!]!, c = board[cast.target.square2!]!;
      board[sq!] = c;
      board[cast.target.square2!] = a;
      for (const s of [sq!, cast.target.square2!]) {
        const p = board[s]!;
        if (p.type === 'p' && isPromotionRow(p.color, s)) {
          board[s] = promote(p);
          addEvent(events, { type: 'promote', square: s });
        }
      }
      break;
    }
  }
  return { ...state, board, weather, warhorn, sides, spellCast: true, events: [...events] };
}

/** 施放後己方王不得「新增」暴露於將軍（§3.3 換位／位移護欄） */
function exposesKing(state: GameState, after: GameState, caster: Color): boolean {
  if (inCheckDuringEnemyTurn(after.board, after.weather, caster) === false) return false;
  // 原本就被將軍（魔法解圍情境）則不視為新增暴露
  return !kingInCheck(state.board, tickWeather(state.weather, opp(caster)), [], caster);
}

/**
 * 國王防破格護欄：魔法不可讓施法者於同回合內直接擊殺敵王
 * （例如擊退／摧毀擋線棋子造成敵王被攻擊，再於走棋步驟吃王）。
 */
function leavesEnemyKingCapturable(after: GameState, caster: Color): boolean {
  return kingInCheck(after.board, after.weather, after.warhorn, opp(caster));
}

/** 位移／摧毀類魔法才套用「不可直接造成吃王」護欄；天氣類（含晴空萬里解圍）不在此限 */
const GUARDED = new Set(['s_gale', 's_pyre', 's_scorch', 's_swap']);

function castAllowed(state: GameState, cast: SpellCast, caster: Color): boolean {
  const after = resolveSpell(state, cast, caster);
  if (GUARDED.has(cast.cardId) && leavesEnemyKingCapturable(after, caster)) return false;
  if (cast.cardId === 's_gale' || cast.cardId === 's_swap') return !exposesKing(state, after, caster);
  return true;
}

export function isCastLegal(state: GameState, cast: SpellCast): boolean {
  if (state.status !== 'playing' || state.spellCast) return false;
  const me = state.turn;
  const card = getCard(cast.cardId);
  if (!isSpellCard(card)) return false;
  if (!state.sides[me].hand.includes(cast.cardId)) return false;
  if (state.sides[me].mana < card.mana) return false;
  const { square: a, square2: b, zone } = cast.target;
  const ok = rawTargets(state, cast.cardId).some(
    (t) => t.zone === zone && ((t.square === a && t.square2 === b) || (cast.cardId === 's_swap' && t.square === b && t.square2 === a)),
  );
  if (!ok) return false;
  return castAllowed(state, cast, me);
}

/** 目前行動方所有可施放的（卡牌 × 目標）組合 */
export function legalCasts(state: GameState): SpellCast[] {
  if (state.status !== 'playing' || state.spellCast) return [];
  const me = state.turn;
  const out: SpellCast[] = [];
  const seen = new Set<string>();
  for (const cardId of state.sides[me].hand) {
    if (seen.has(cardId)) continue;
    seen.add(cardId);
    const card = getCard(cardId);
    if (!isSpellCard(card) || state.sides[me].mana < card.mana) continue;
    for (const target of rawTargets(state, cardId)) {
      if (!castAllowed(state, { cardId, target }, me)) continue;
      out.push({ cardId, target });
    }
  }
  return out;
}
