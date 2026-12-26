import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { setAiRunner } from './store/gameStore';
import { createAiClient } from './engine/aiClient';

const client = createAiClient();
setAiRunner((state, config) => client.think(state, config));

createRoot(document.getElementById('root')!).render(<App />);
