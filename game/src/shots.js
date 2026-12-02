// FLIPCORE — the ?shot= scenes. Each one plays the real rules forward from
// a fresh run for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a real game looks like and the same seed always
// gives the same frame. The main loop freezes the game after staging.
import { W, CEIL_Y, FLOOR_Y, WAVE } from './config.js';
import { resetToMenu, makeEnemy } from './entities.js';
import { spawnEnemyForWave } from './waves.js';

const STEP = 1 / 60;
const MENU_SECONDS = 6;
const PLAY_SECONDS = 12;
const OVERDRIVE_SECONDS = 12;
// Staging lengths, picked so the frozen frame has no enemy, orb or bullet
// sitting behind the HUD text (COMBO / ENERGY / OVERDRIVE): ceiling
// hostiles hug y≈100–115, exactly the HUD band, so most lengths leave one
// there. Verified by scanning every length in Node with the real stageShot
// code (enemies + player + pickups + bullets vs the HUD text rects): 12s is
// clean for both the play and the overdrive shot.
const OVER_LIMIT_SECONDS = 120;

/** A fake input object the autopilot drives, matching input.js's shape. */
function pilotInput() {
  const held = new Set();
  const pressed = new Set();
  return {
    set(name, on) {
      if (on) held.add(name);
      else held.delete(name);
    },
    press(name) {
      pressed.add(name);
      held.add(name);
    },
    isDown(name) {
      return held.has(name);
    },
    wasPressed(name) {
      return pressed.has(name);
    },
    endStep() {
      pressed.clear();
    },
  };
}

/** The nearest orb, or null. */
function nearestOrb(state) {
  let bestO = null;
  let bestD = Infinity;
  for (const o of state.pickups) {
    const d = Math.abs(o.x - state.player.x) + Math.abs(o.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      bestO = o;
    }
  }
  return bestO;
}

/** The nearest living enemy, or null. */
function nearestEnemy(state) {
  let bestE = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const d = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      bestE = e;
    }
  }
  return bestE;
}

/**
 * Steer one step. `good` plays to survive and score: chase orbs, flip to
 * the far surface for them, slam crowds. `bad` walks into the nearest
 * enemy and never flips, so it dies — that is the game-over scene.
 */
function autopilot(state, input, good) {
  const p = state.player;
  const orb = nearestOrb(state);
  const foe = nearestEnemy(state);
  let targetX = W / 2;
  if (!good && foe) targetX = foe.x;
  else if (orb) targetX = orb.x;
  else if (foe) targetX = foe.x;

  input.set('left', targetX < p.x - 10);
  input.set('right', targetX > p.x + 10);

  if (!good) return;
  // Flip for an orb waiting on the far surface, once lined up under it.
  if (orb) {
    const orbUp = orb.y < 360;
    const playerUp = state.gravity === -1;
    if (orbUp !== playerUp && Math.abs(orb.x - p.x) < 110) input.press('flip');
  }
  // Flip-slam a crowd that has closed in.
  if (foe && Math.abs(foe.x - p.x) < 80 && Math.abs(foe.y - p.y) < 120) input.press('flip');
}

function runSteps(game, seconds, good) {
  const input = pilotInput();
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    autopilot(game.state, input, good);
    game.step(STEP, input);
    input.endStep();
    if (game.state.screen === 'over') break;
  }
}

/**
 * Fill the arena with hostiles already inside it, so the frozen frame is a
 * dense battle rather than a moment between waves. Kinds cycle so the
 * frame shows the whole roster.
 */
function seedArena(state, count) {
  const kinds = ['floater', 'dasher', 'splitter', 'floater', 'dasher'];
  for (let i = 0; i < count; i += 1) {
    const kind = kinds[i % kinds.length];
    const onFloor = state.rng() < 0.5;
    const x = 180 + state.rng() * (W - 360);
    const y = onFloor ? FLOOR_Y - 20 : CEIL_Y + 42;
    state.enemies.push(makeEnemy(state, kind, x, y));
  }
}

/**
 * Stage the named scene on `game` (menu, play, overdrive or over) and
 * return the best score to show. Any other name is the menu.
 */
export function stageShot(name, game) {
  if (name === 'play' || name === 'overdrive' || name === 'over') {
    game.begin(20261201);
    if (name === 'play') {
      game.state.wave = 3;
      game.state.waveQuota = WAVE.quota(3);
      game.state.waveKills = 0;
      game.state.banner = null;
      for (let i = 0; i < 6; i += 1) spawnEnemyForWave(game.state);
      runSteps(game, PLAY_SECONDS, true);
      // The play shot is the plain battle: no overdrive, no banner, a full arena.
      game.state.overdrive = false;
      game.state.overdriveTimer = 0;
      game.state.orbs = 0;
      game.state.banner = null;
      const alive = game.state.enemies.filter((e) => !e.dead).length;
      if (alive < 9) seedArena(game.state, 9 - alive);
      return { best: game.state.best };
    }
    if (name === 'overdrive') {
      game.state.wave = 4;
      game.state.waveQuota = WAVE.quota(4);
      game.state.waveKills = 0;
      game.state.banner = null;
      game.state.overdrive = true;
      game.state.overdriveTimer = 8;
      game.state.orbs = 0;
      game.state.score = 2450;
      game.state.combo = 6;
      game.state.mult = 6;
      game.state.comboTimer = 3;
      for (let i = 0; i < 10; i += 1) spawnEnemyForWave(game.state);
      runSteps(game, OVERDRIVE_SECONDS, true);
      game.state.overdrive = true;
      game.state.overdriveTimer = Math.max(game.state.overdriveTimer, 6);
      const alive = game.state.enemies.filter((e) => !e.dead).length;
      if (alive < 11) seedArena(game.state, 11 - alive);
      return { best: game.state.best };
    }
    // over: a careless pilot that walks into the swarm until it dies.
    runSteps(game, OVER_LIMIT_SECONDS, false);
    if (game.state.screen !== 'over') {
      // Safety net: put one last hostile right on the drone.
      game.state.lives = 1;
      game.state.invuln = 0;
      spawnEnemyForWave(game.state);
      const e = game.state.enemies[game.state.enemies.length - 1];
      e.x = game.state.player.x;
      e.y = game.state.player.y;
      runSteps(game, 5, false);
    }
    if (game.state.screen !== 'over') {
      game.state.screen = 'over';
      game.state.best = Math.max(game.state.best, game.state.score);
    }
    return { best: game.state.best };
  }
  resetToMenu(game.state);
  const input = pilotInput();
  for (let i = 0; i < MENU_SECONDS / STEP; i += 1) game.step(STEP, input);
  return { best: game.state.best };
}
