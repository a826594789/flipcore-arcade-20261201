// FLIPCORE — all tuning numbers and wave tables in one place.
// Nothing here touches the DOM or the network; it is pure data.
export const W = 1280;
export const H = 720;

// The two gravity surfaces of the reactor core. The player rests on one of
// them; flipping gravity launches the drone toward the other.
export const CEIL_Y = 64;
export const FLOOR_Y = 656;
export const ARENA_LEFT = 36;
export const ARENA_RIGHT = W - 36;

export const PLAYER = {
  radius: 16,
  speed: 360, // px per second, left / right
  launchSpeed: 470, // initial speed when gravity flips
  gravityAccel: 2900, // px/s^2 pulling toward the current surface
  flipCooldown: 0.5, // seconds between flips — must stay ABOVE flipInvuln:
  // at 0.35s it was shorter than the invulnerability below, so mashing
  // Space on cooldown gave permanent invulnerability (v1 long-play:
  // a blind sweep + flip-spam pilot survived 12 waves with 0 hits).
  flipInvuln: 0.3, // seconds of invulnerability after a flip: every flip
  // now leaves a 0.2s exposed window, so flipping stays a risk/reward
  // slam instead of a free shield. v2 long-play: the same blind pilot
  // dies at wave 4–5; a competent pilot takes its first hit at wave 5–7.
  hitInvuln: 1.6, // seconds of invulnerability after taking a hit
  fireInterval: 0.38, // seconds between auto shots
  fireIntervalOverdrive: 0.18,
  bulletSpeed: 640,
  bulletRange: 560, // auto-fire only targets hostiles inside this range
  bulletLife: 0.9,
  bulletSpread: 0.24, // radians of random aim error: deadly up close, wild at range
  bulletRadius: 5,
  shockRadius: 270, // how far a flip shockwave reaches
  maxLives: 3,
};

export const COMBO = {
  window: 3.0, // seconds; a kill inside the window keeps the chain alive
  maxMult: 8,
};

export const OVERDRIVE = {
  orbsNeeded: 5,
  duration: 8, // seconds of double score + faster fire
  scoreMult: 2,
};

export const FLIP_SLAM_BONUS = 50; // extra points per enemy smashed by a flip shockwave

// Enemy roster. Each kind is a different threat with a different shape,
// colour and movement pattern, so the eye can read the danger at a glance.
export const ENEMY = {
  floater: { hp: 1, speed: 76, radius: 18, score: 100, color: '#c86bff', glow: '#a335ff' },
  dasher: { hp: 2, speed: 66, radius: 15, score: 150, color: '#ff4d5e', glow: '#ff1e35',
            telegraph: 0.55, dashSpeed: 560, dashRange: 420 },
  splitter: { hp: 2, speed: 46, radius: 27, score: 200, color: '#4dff88', glow: '#00d95e' },
  mini: { hp: 1, speed: 105, radius: 10, score: 50, color: '#7dffb0', glow: '#00d95e' },
};

export const ORB = {
  dropChance: 0.5, // chance a killed enemy drops an energy orb
  radius: 11,
  magnetRadius: 90, // orbs drift toward the player inside this range
  spawnEvery: 6, // seconds; a free orb appears on the far surface
};

export const WAVE = {
  quota: (n) => 8 + 4 * n, // kills needed to clear wave n
  spawnEvery: (n) => Math.max(0.35, 0.95 - 0.08 * n), // seconds between spawns
  maxAlive: (n) => Math.min(24, 8 + 2 * n),
  bannerTime: 3, // seconds the WAVE N banner stays up
  // Which kinds may appear in wave n (weights). Minis only come from splitters.
  table: (n) => {
    if (n <= 1) return [['floater', 1]];
    if (n === 2) return [['floater', 0.7], ['dasher', 0.3]];
    if (n === 3) return [['floater', 0.5], ['dasher', 0.3], ['splitter', 0.2]];
    // v3: dasher 0.33 -> 0.25, floater 0.42 -> 0.50 (wave 4+ only). Long-play
    // probe (30 seeds, competent kiter pilot): dashers caused 47% of all hits
    // (16/36 mid-dash or telegraphing) and were the top killer at every wave;
    // total spawn pressure is unchanged (same spawn rate / quota / maxAlive),
    // only the mix shifts toward the slowest, most readable enemy. Measured:
    // median death wave 12.5 -> 14.5, mean 12.7 -> 15.0, reached 12+ 18 -> 24/30,
    // reached 15+ 9 -> 15/30, first-hit median wave 7.5 -> 8.5. Waves 1-3
    // tables untouched, so the early game is unchanged.
    return [['floater', 0.5], ['dasher', 0.25], ['splitter', 0.25]];
  },
  speedScale: (n) => 1 + 0.07 * (n - 1), // enemy speed grows gently per wave
};

// Neon reactor-core palette.
export const COLOR = {
  bgTop: '#04060f',
  bgBottom: '#0a1230',
  grid: 'rgba(80,140,255,0.07)',
  coreRing: '#1c5cff',
  floorGlow: '#19e3ff',
  ceilGlow: '#ff4dd2',
  player: '#ffe14d',
  playerGlow: '#ffb400',
  bullet: '#8ef6ff',
  orb: '#ffd94d',
  text: '#eaf6ff',
  dim: '#8fa8c8',
  danger: '#ff4d5e',
  overdrive: '#ff9d00',
};

export const BEST_KEY = 'flipcore-best-score';

/** Deterministic RNG (mulberry32) so ?shot= scenes always look the same. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a value into [lo, hi]. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
