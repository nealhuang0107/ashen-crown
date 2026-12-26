import { useMetaStore } from '../store/metaStore';
import { sound } from '../audio/soundEngine';

export function MainMenu() {
  const { go, save, loadStatus, openCodex } = useMetaStore();
  const item = (id: string, label: string, sub: string, onClick: () => void) => (
    <button key={id} data-testid={id} onClick={() => { sound.play('click'); onClick(); }} className="rounded border border-[#c89b3c]/50 bg-[#1b1410] px-4 py-3 text-left hover:bg-[#2a1f17]">
      <div className="font-semibold">{label}</div>
      <div className="text-xs opacity-70">{sub}</div>
    </button>
  );
  return (
    <div data-testid="main-menu" className="flex h-full w-full flex-col items-center justify-center gap-4 overflow-y-auto bg-[radial-gradient(ellipse_at_top,#2a1f17,#0b0908)] p-6 text-[#e6d5b8]"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))', paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
      <h1 className="text-center text-3xl font-bold tracking-widest text-[#c89b3c]">灰燼王座：秘法棋局</h1>
      <div data-testid="gold" className="text-sm">金幣 {save.gold}</div>
      {loadStatus === 'corrupt' && <div className="rounded bg-[#8c1d18] px-3 py-1 text-xs">存檔損毀，已重置為新存檔（原內容備份於 ashen_crown_save_v1_corrupt）</div>}
      {loadStatus === 'future' && <div className="rounded bg-[#8c1d18] px-3 py-1 text-xs">存檔版本較新，已以新存檔執行（不會覆寫舊檔直到你有所變更）</div>}
      <div className="grid w-full max-w-md gap-2">
        {item('menu-campaign', '酒館挑戰', '5 位主題對手，首勝奪得招牌卡', () => go('campaign'))}
        {item('menu-deck', '牌組編隊', '統御 20 點・10 張魔法牌組', () => go('deck'))}
        {item('menu-tavern', '酒館卡包', '100 金幣一包・6 包傳說保底', () => go('tavern'))}
        {item('menu-codex', '規則圖鑑', '兵種、魔法、天氣與戰區', () => openCodex(true))}
      </div>
    </div>
  );
}
