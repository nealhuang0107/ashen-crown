// 元遊戲狀態（存檔、導覽、結算）。所有變更即時寫入 localStorage。
import { create } from 'zustand';
import { createRng } from '../engine/rng';
import { getDefaultStorage, loadSave, writeSave, type SaveData, type StorageLike, type LoadResult } from '../storage/saveStore';
import { buyPack, saveLoadout, settleBattle, type BattleContext, type BattleResult, type Reward } from '../meta/progress';
import type { PackResult } from '../engine/packs';
import { detectLocale, setLocale as applyLocale, type I18nMsg, type LocaleCode } from '../i18n';

export type Screen = 'menu' | 'campaign' | 'deck' | 'tavern' | 'codex';

export interface MetaState {
  save: SaveData;
  loadStatus: LoadResult['status'];
  screen: Screen;
  codexOpen: boolean;
  lastReward: Reward | null;
  lastPack: PackResult | null;
  go: (s: Screen) => void;
  openCodex: (open: boolean) => void;
  buyPack: () => PackResult | null;
  applyLoadout: (unitSlots: Record<string, string | null>, spellDeck: string[]) => { ok: boolean; errors: I18nMsg[] };
  settle: (ctx: BattleContext, res: BattleResult) => Reward;
  setSettings: (p: Partial<SaveData['settings']>) => void;
  /** 切換語系：即時生效並寫入存檔（不中斷對局） */
  setLocale: (l: LocaleCode) => void;
  resetSave: () => void;
}

let storage: StorageLike = getDefaultStorage();
/** 測試用：替換儲存後端並重新載入 */
export function setStorage(s: StorageLike) {
  storage = s;
  const r = loadSave(storage);
  useMetaStore.setState({ save: r.save, loadStatus: r.status });
  applyLocale(r.save.settings.locale ?? detectLocale());
}

const initial = loadSave(storage);
applyLocale(initial.save.settings.locale ?? detectLocale());

export const useMetaStore = create<MetaState>((set, get) => {
  const persist = (save: SaveData) => {
    writeSave(storage, save);
    set({ save });
  };
  return {
    save: initial.save,
    loadStatus: initial.status,
    screen: 'menu',
    codexOpen: false,
    lastReward: null,
    lastPack: null,
    go: (screen) => set({ screen }),
    openCodex: (codexOpen) => set({ codexOpen }),
    buyPack: () => {
      const r = buyPack(get().save, Math.random);
      if (!r) return null;
      persist(r.save);
      set({ lastPack: r.result });
      return r.result;
    },
    applyLoadout: (unitSlots, spellDeck) => {
      const r = saveLoadout(get().save, unitSlots, spellDeck);
      if (r.validation.ok) persist(r.save);
      return r.validation;
    },
    settle: (ctx, res) => {
      const r = settleBattle(get().save, ctx, res);
      persist(r.save);
      set({ lastReward: r.reward });
      return r.reward;
    },
    setSettings: (p) => {
      persist({ ...get().save, settings: { ...get().save.settings, ...p } });
      if (p.locale) applyLocale(p.locale);
    },
    setLocale: (l) => get().setSettings({ locale: l }),
    resetSave: () => {
      storage.removeItem('ashen_crown_save_v1');
      const r = loadSave(storage);
      set({ save: r.save, loadStatus: r.status });
      applyLocale(r.save.settings.locale ?? detectLocale());
    },
  };
});

export { createRng };
