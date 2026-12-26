import { useGameStore } from '../store/gameStore';
import { sound, type Sfx } from './soundEngine';

/** 將對局狀態變化對應到音效，並同步靜音設定 */
export function bindAudio() {
  sound.setMuted(useGameStore.getState().muted);
  return useGameStore.subscribe((s, prev) => {
    if (s.muted !== prev.muted) sound.setMuted(s.muted);
    const g = s.game, pg = prev.game;
    if (!g || g === pg) return;
    if (pg && g.status !== 'playing' && pg.status === 'playing') {
      sound.play(g.winner === 'w' ? 'win' : g.winner === 'b' ? 'lose' : 'click');
      return;
    }
    if (!pg) return;
    const t = new Set(g.events.map((e) => e.type));
    const pick: Sfx = t.has('capture') ? 'capture' : t.has('armorBreak') || t.has('armorGain') ? 'armor' : t.has('weather') ? 'weather' : t.has('spell') ? 'spell' : 'move';
    sound.play(pick);
  });
}
