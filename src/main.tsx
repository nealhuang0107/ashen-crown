import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import { App } from './App';
import { setAiRunner } from './store/gameStore';
import { createAiClient } from './engine/aiClient';
import { bindAudio } from './audio/bindAudio';
import { sound } from './audio/soundEngine';

const client = createAiClient();
setAiRunner((state, config) => client.think(state, config));
bindAudio();
// iOS Safari：第一次使用者手勢後啟用 AudioContext
window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
