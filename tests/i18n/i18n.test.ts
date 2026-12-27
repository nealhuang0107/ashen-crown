import { describe, it, expect } from 'vitest';
import { DICTS, LOCALES, detectLocale, getLocale, isLocale, setLocale, t, tm, translate, type LocaleCode } from '../../src/i18n';
import { en } from '../../src/i18n/locales/en';
import { UNIT_CARDS, SPELL_CARDS } from '../../src/engine/cards';
import { OPPONENTS } from '../../src/engine/opponents';

const keysOf = (l: LocaleCode) => Object.keys(DICTS[l]).sort();
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n 字典：五語鍵值一致性', () => {
  it('支援 en、zh-TW、ja、ko、vi 五種語系', () => {
    expect([...LOCALES]).toEqual(['en', 'zh-TW', 'ja', 'ko', 'vi']);
  });
  for (const l of LOCALES.filter((x) => x !== 'en')) {
    it(`${l}：與 en 鍵值 100% 一致（缺鍵、多鍵都會失敗）`, () => {
      const base = new Set(keysOf('en'));
      const mine = new Set(keysOf(l));
      expect([...base].filter((k) => !mine.has(k)), `${l} 缺少的鍵`).toEqual([]);
      expect([...mine].filter((k) => !base.has(k)), `${l} 多出的鍵`).toEqual([]);
    });
    it(`${l}：插值佔位符 {…} 與 en 完全一致`, () => {
      const bad: string[] = [];
      for (const k of Object.keys(en)) {
        const a = placeholders((en as Record<string, string>)[k]);
        const b = placeholders(DICTS[l][k as keyof typeof en] ?? '');
        if (a.join() !== b.join()) bad.push(`${k}: en{${a}} vs ${l}{${b}}`);
      }
      expect(bad).toEqual([]);
    });
  }
  for (const l of LOCALES) {
    it(`${l}：無空字串（含僅空白）`, () => {
      const bad = Object.entries(DICTS[l]).filter(([, v]) => typeof v !== 'string' || v.trim() === '');
      expect(bad.map(([k]) => k)).toEqual([]);
    });
  }
  it('en 以外的語系，至少 90% 的字串與 en 不同（避免整份複製英文）', () => {
    for (const l of LOCALES.filter((x) => x !== 'en')) {
      const same = Object.keys(en).filter((k) => (DICTS[l] as Record<string, string>)[k] === (en as Record<string, string>)[k]);
      expect(same.length / Object.keys(en).length, l).toBeLessThan(0.1);
    }
  });
});

describe('i18n：動態鍵值覆蓋（卡牌、頭目、天氣）', () => {
  it('22 張卡牌皆有 name 與 desc、5 位頭目皆有 name／title／strategy', () => {
    expect(UNIT_CARDS.length + SPELL_CARDS.length).toBe(22);
    for (const l of LOCALES) {
      for (const c of [...UNIT_CARDS, ...SPELL_CARDS]) {
        expect(translate(l, `cards.${c.id}.name`), `${l} ${c.id}`).not.toBe(`cards.${c.id}.name`);
        expect(translate(l, `cards.${c.id}.desc`)).not.toBe(`cards.${c.id}.desc`);
      }
      expect(OPPONENTS).toHaveLength(5);
      for (const o of OPPONENTS) for (const f of ['name', 'title', 'strategy']) expect(translate(l, `opponents.${o.id}.${f}`)).not.toContain('opponents.');
      for (const w of ['frost', 'fog', 'rain']) for (const f of ['name', 'desc']) expect(translate(l, `weather.${w}.${f}`)).not.toContain('weather.');
      for (const s of ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']) expect(translate(l, `slot.${s}`)).not.toContain('slot.');
    }
  });
  it('原始碼中以字面值呼叫的 t(\'…\')／msg(\'…\') 鍵值皆存在於字典', () => {
    const missing: string[] = [];
    for (const [f, src] of sourceFiles()) {
      if (f.includes('/i18n/locales/')) continue;
      for (const m of src.matchAll(/\b(?:t|tm|msg|tt)\(\s*'([a-zA-Z0-9_.]+)'/g)) if (!(m[1] in en)) missing.push(`${f}: ${m[1]}`);
    }
    expect(missing).toEqual([]);
  });
});

describe('i18n：插值與參數解析', () => {
  it('卡牌／對手／天氣／槽位參數以 ID 傳入，依語系解析成譯名', () => {
    expect(translate('en', 'log.you.cast', { card: 's_frost' })).toBe('You cast [Biting Frost]');
    expect(translate('zh-TW', 'log.you.cast', { card: 's_frost' })).toBe('你施放【刺骨冰霜】');
    expect(translate('vi', 'battle.weather.tag', { zone: 2, weather: 'fog', turns: 3 })).toContain('Khu C');
    expect(translate('ja', 'codex.unitEntry', { name: 'X', slot: 'rook', n: 4 })).toContain('ルーク');
    expect(translate('ko', 'campaign.skirmishBtn', { tier: 'hard', gold: 150 })).toContain('고급');
  });
  it('未知鍵回退 en，再回退鍵名本身', () => {
    expect(translate('ja', 'no.such.key')).toBe('no.such.key');
  });
});

describe('語系自動偵測', () => {
  it('zh*→zh-TW、ja*、ko*、vi*，其餘→en', () => {
    const cases: [string | undefined, LocaleCode][] = [
      ['zh-TW', 'zh-TW'], ['zh-CN', 'zh-TW'], ['zh', 'zh-TW'], ['zh-Hant-HK', 'zh-TW'], ['ja', 'ja'], ['ja-JP', 'ja'], ['ko-KR', 'ko'], ['vi-VN', 'vi'], ['vi', 'vi'],
      ['en-US', 'en'], ['fr-FR', 'en'], ['de', 'en'], ['', 'en'],
    ];
    for (const [input, out] of cases) expect(detectLocale(input), String(input)).toBe(out);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale('zh-TW')).toBe(true);
  });
});

describe('即時切換', () => {
  it('setLocale 改變 t() 輸出，結構化訊息立即完整重譯', () => {
    const m = { key: 'log.foe.move', params: { opponent: 'morgan', from: 'e7', to: 'e5' } };
    setLocale('en');
    const en1 = tm(m);
    setLocale('zh-TW');
    const zh = tm(m);
    setLocale('vi');
    const vi = tm(m);
    expect(getLocale()).toBe('vi');
    expect(new Set([en1, zh, vi]).size).toBe(3);
    expect(en1).toBe('Morgan, Ashen Countess: e7 → e5');
    expect(zh).toBe('灰燼女爵・莫瑞甘：e7 → e5');
    expect(t('common.back')).toBe('← Quay lại');
    setLocale('en');
  });
});

describe('原始碼：無殘留硬編碼中文／日文／韓文字串', () => {
  // 漢字、平／片假名（不含中點「・」）、諺文；全形標點作為分隔符號不算語言文字
  const CJK = /[぀-ヺー-ヿ㐀-䶿一-鿿가-힯]/;
  const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  it('src 下（字典與語系原語名稱檔除外）沒有 CJK 字面值', () => {
    const exempt = ['/src/i18n/locales/', '/src/i18n/types.ts'];
    const offenders: string[] = [];
    for (const [f, src] of sourceFiles()) {
      if (exempt.some((e) => f.startsWith(e))) continue;
      stripComments(src).split('\n').forEach((line, i) => {
        if (CJK.test(line)) offenders.push(`${f}:${i + 1}: ${line.trim().slice(0, 80)}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});

/** 以 Vite 的 import.meta.glob 讀取 src 原始碼（不需 Node 型別） */
const SOURCES = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const sourceFiles = () => Object.entries(SOURCES);

describe('不得沿用 Stitch 稿的示意文案（規格 §4.3）', () => {
  it('src 內沒有 Lord Vaelen／Halve melee 等示意字串（含各語系字典）', () => {
    const banned = [/Lord Vaelen/i, /Halve (melee|ranged)/i, /Silence siege/i, /Scorch strongest/i, /Shield 1 unit/i, /Ashen Decree/i, /Arcane Ward/i, /Impenetrable Fog 1T/, /瓦倫領主/, /燼冠敕令/, /奧術結界/];
    const hits: string[] = [];
    for (const [f, src] of sourceFiles()) for (const b of banned) if (b.test(src)) hits.push(`${f}: ${b}`);
    expect(hits).toEqual([]);
  });
});

describe('UI 顯示文字不可出現內部鍵名或 (Row n)（BUG-V2-04）', () => {
  it('五語字典值沒有 rook_a 類槽位鍵名，也沒有 Row 1／Row 2', () => {
    const bad: string[] = [];
    for (const l of LOCALES) for (const [k, v] of Object.entries(DICTS[l])) {
      if (/\b(rook|knight|bishop|queen|king|pawn)_[a-h]\b/.test(v) || /Row\s*\d/i.test(v)) bad.push(`${l}:${k}`);
    }
    expect(bad).toEqual([]);
  });
  it('編隊槽位提示以在地化名稱呈現', () => {
    expect(translate('zh-TW', 'deck.slotPick', { slot: 'rook', file: 'A' })).toBe('槽位：城堡（A）— 選擇兵種');
    expect(translate('en', 'deck.slotPick', { slot: 'rook', file: 'A' })).toBe('Slot: Rook (A) — choose a unit');
  });
});
