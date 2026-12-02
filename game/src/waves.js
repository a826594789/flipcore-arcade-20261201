// FLIPCORE — wave director: when enemies spawn, what kind, and when a
// wave is cleared and the next one begins. Pure pacing logic; the enemy
// factories live in entities.js.
import { W, CEIL_Y, FLOOR_Y, ARENA_LEFT, ARENA_RIGHT, WAVE } from './config.js';
import { makeEnemy, showBanner } from './entities.js';

/** Pick one kind from a weighted table using the state's RNG. */
function pickKind(state) {
  const table = WAVE.table(state.wave);
  let roll = state.rng();
  for (const [kind, weight] of table) {
    roll -= weight;
    if (roll <= 0) return kind;
  }
  return table[0][0];
}

/** Spawn one enemy of the wave's mix, entering from a side edge. */
export function spawnEnemyForWave(state) {
  const kind = pickKind(state);
  const fromLeft = state.rng() < 0.5;
  const x = fromLeft ? -30 : W + 30;
  const onFloor = state.rng() < 0.5;
  const y = onFloor ? FLOOR_Y - 20 : CEIL_Y + 22 + 20;
  state.enemies.push(makeEnemy(state, kind, x, y));
}

/** Advance spawning and wave transitions by `dt` seconds. */
export function updateWaves(state, dt) {
  if (state.banner && state.banner.text.startsWith('WAVE')) return; // hold spawns during the banner
  state.spawnTimer = (state.spawnTimer ?? 0) - dt;
  const alive = state.enemies.filter((e) => !e.dead).length;
  if (state.spawnTimer <= 0 && alive < WAVE.maxAlive(state.wave) && state.waveKills < state.waveQuota) {
    state.spawnTimer = WAVE.spawnEvery(state.wave);
    spawnEnemyForWave(state);
  }
  // Wave cleared: quota met and the arena empty.
  if (state.waveKills >= state.waveQuota && alive === 0) {
    state.wave += 1;
    state.waveKills = 0;
    state.waveQuota = WAVE.quota(state.wave);
    state.spawnTimer = 0.5;
    showBanner(state, `WAVE ${state.wave}`, `CLEAR ${state.waveQuota} HOSTILES`, WAVE.bannerTime);
  }
}
