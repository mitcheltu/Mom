import './style.css';
import { save, resetProgress } from './core/save.js';
import { el } from './core/ui.js';
import { config } from './config.js';
import { toggleMute, isMuted } from './core/sfx.js';
import { intro } from './stages/intro.js';
import { clinic } from './stages/clinic.js';
import { trivia } from './stages/trivia.js';
import { kitchen } from './stages/kitchen.js';
import { candles } from './stages/candles.js';
import { letter } from './stages/letter.js';
import { wall } from './stages/wall.js';

const STAGES = { clinic, trivia, cake: () => kitchen(), candles, letter, wall };
const ORDER = Object.keys(STAGES);

// Every load starts the whole experience over from the beginning.
resetProgress();
// ?stage=<name> jumps straight to a stage (for testing)
const params = new URLSearchParams(location.search);
const forced = params.get('stage');
// ?fast shortens the cake-making steps (for testing)
if (params.has('fast')) {
  Object.assign(config.tuning.kitchen, {
    creamTurns: 0.5, yolkTurns: 0.5, whipTurns: 0.5, foldTurns: 0.5, frostTurns: 0.5, bakeSeconds: 2, sliceSwipes: 2, pipeStrands: 6,
  });
}

const mute = el('button', 'mute-btn', isMuted() ? '🔇' : '🔊');
mute.addEventListener('click', () => (mute.textContent = toggleMute() ? '🔇' : '🔊'));

async function run() {
  await intro();
  let i = Math.max(0, ORDER.indexOf(forced ?? ORDER[0]));
  for (; i < ORDER.length; i++) {
    save({ stage: ORDER[i] });
    await STAGES[ORDER[i]]();
  }
}
run().catch((e) => console.error(e));
