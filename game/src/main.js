// FLIPCORE — the entry point: canvas, the requestAnimationFrame loop, the
// state machine (menu -> playing -> game over) and the ?shot= hooks.
// The simulation itself lives in entities.js; drawing in render.js.
import { W, H, BEST_KEY } from './config.js';
import { createState, resetToMenu, startRun, stepGame } from './entities.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '1', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 1;
const shot = params.get('shot');

const input = createInput(canvas);
const sfx = createAudio();

/** The game object the ?shot= hooks stage and the loop drives. */
const game = {
  state: createState(seed),
  frozen: false, // in ?shot= mode the staged frame never advances
  begin(fixedSeed) {
    sfx.unlock();
    startRun(this.state, fixedSeed);
  },
  step(dt, inp) {
    stepGame(this.state, dt, inp || input, sfx);
  },
};

// Best score survives across sessions in localStorage.
try {
  game.state.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0;
} catch {
  game.state.best = 0;
}
resetToMenu(game.state);

let lastStatus = '';
function announce(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  statusEl.textContent = text;
}

let last = performance.now();
let statusTimer = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!game.frozen) {
    // Global keys, whatever the screen.
    if (input.wasPressed('mute')) sfx.toggleMute();
    if (input.wasPressed('pause') && game.state.screen === 'play') {
      game.state.paused = !game.state.paused;
    }

    if (game.state.screen === 'menu') {
      if (input.wasPressed('start') || input.wasClicked()) {
        game.begin();
        announce('Game started. Flip gravity with Space.');
      }
    } else if (game.state.screen === 'over') {
      if (input.wasPressed('restart') || input.wasClicked()) {
        game.begin();
        announce('Game started. Flip gravity with Space.');
      }
    } else if (game.state.screen === 'play') {
      if (input.wasPressed('restart')) game.begin();
    }

    game.step(dt, input);

    // Save a new best the moment it is beaten.
    if (game.state.score > game.state.best) {
      game.state.best = game.state.score;
      try {
        window.localStorage.setItem(BEST_KEY, String(game.state.best));
      } catch {
        // Private browsing: the best score just lives for this session.
      }
    }
    statusTimer += dt;
    if (statusTimer > 0.5) {
      statusTimer = 0;
      const s = game.state;
      if (s.screen === 'play') {
        announce(`Score ${s.score}. Wave ${s.wave}. ${s.lives} lives. Combo times ${s.mult}. Gravity ${s.gravity === 1 ? 'down' : 'up'}.`);
      } else if (s.screen === 'over') {
        announce(`Game over. Final score ${s.score}. Best ${s.best}. Press R to restart.`);
      }
    }
  }

  draw(ctx, game.state);
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shot) {
  // Deterministic screenshot mode: stage the scene, then hold the frame.
  stageShot(shot, game);
  game.frozen = true;
  draw(ctx, game.state);
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}
