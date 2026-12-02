// FLIPCORE — the game state and its simulation: the drone, the enemies,
// the bullets, the energy orbs, the shockwave, scoring, combo and lives.
// waves.js owns spawning and wave progression; render.js only draws.
import {
  W, H, CEIL_Y, FLOOR_Y, ARENA_LEFT, ARENA_RIGHT, PLAYER, COMBO,
  OVERDRIVE, FLIP_SLAM_BONUS, ENEMY, ORB, WAVE, clamp, mulberry32,
} from './config.js';
import { updateWaves } from './waves.js';

/** A fresh, empty game state. `seed` drives the deterministic RNG. */
export function createState(seed) {
  const rng = mulberry32(seed || 1);
  return {
    rng,
    screen: 'menu', // 'menu' | 'play' | 'over'
    paused: false,
    time: 0,
    score: 0,
    best: 0,
    lives: PLAYER.maxLives,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    orbs: 0,
    overdrive: false,
    overdriveTimer: 0,
    gravity: 1, // 1 = down (floor), -1 = up (ceiling)
    flipCooldown: 0,
    invuln: 0,
    fireTimer: 0,
    orbTimer: ORB.spawnEvery,
    waveKills: 0,
    waveQuota: WAVE.quota(1),
    banner: null, // { text, sub, t, dur }
    shake: 0,
    player: {
      x: W / 2, y: FLOOR_Y - PLAYER.radius, vy: 0,
      r: PLAYER.radius, onSurface: true, tilt: 0,
    },
    enemies: [],
    bullets: [],
    pickups: [],
    particles: [],
    shockwaves: [],
    floaters: [], // ambient background drones for the menu
    stats: { kills: 0, flips: 0, slams: 0 },
  };
}

/** Put the state back to the menu attract mode. */
export function resetToMenu(state) {
  const best = state.best;
  const fresh = createState(1);
  fresh.best = best;
  Object.assign(state, fresh);
  state.screen = 'menu';
  for (let i = 0; i < 7; i += 1) {
    state.floaters.push({
      x: state.rng() * W, y: 120 + state.rng() * 480,
      r: 10 + state.rng() * 16, vx: (state.rng() - 0.5) * 40,
      vy: (state.rng() - 0.5) * 24, hue: state.rng(),
    });
  }
}

/** Start a fresh run from the menu or the game-over screen. `seed` is
 * optional; the ?shot= hooks pass one so a scene is deterministic. */
export function startRun(state, seed) {
  const best = state.best;
  const useSeed = seed === undefined ? (Math.random() * 0xffffffff) >>> 0 : seed;
  const fresh = createState(useSeed);
  fresh.best = best;
  Object.assign(state, fresh);
  state.screen = 'play';
  showBanner(state, 'WAVE 1', 'CLEAR 12 HOSTILES', WAVE.bannerTime);
}

/** Show a centred banner for `dur` seconds. */
export function showBanner(state, text, sub, dur) {
  state.banner = { text, sub: sub || '', t: 0, dur };
}

function surfaceY(state) {
  // The drone rests just outside its surface strip (the strip is 22 tall).
  return state.gravity === 1 ? FLOOR_Y - PLAYER.radius : CEIL_Y + 22 + PLAYER.radius;
}

function otherSurfaceY(state) {
  return state.gravity === 1 ? CEIL_Y + 22 + 12 : FLOOR_Y - 12;
}

/** Flip gravity: launch the drone, fire a shockwave, grant brief invulnerability. */
export function flipGravity(state, sfx) {
  if (state.flipCooldown > 0 || state.screen !== 'play' || state.paused) return false;
  state.gravity *= -1;
  state.flipCooldown = PLAYER.flipCooldown;
  state.invuln = Math.max(state.invuln, PLAYER.flipInvuln);
  state.player.vy = -state.gravity * PLAYER.launchSpeed;
  state.player.onSurface = false;
  state.shockwaves.push({ x: state.player.x, y: state.player.y, r: 30, maxR: PLAYER.shockRadius, t: 0, dur: 0.45 });
  state.stats.flips += 1;
  burst(state, state.player.x, state.player.y, 14, '#8ef6ff');
  if (sfx) sfx.flip();
  return true;
}

/** Score a kill: combo chain, multiplier, overdrive doubling, flip-slam bonus. */
export function addScore(state, base, isSlam) {
  state.combo += 1;
  state.comboTimer = COMBO.window;
  state.mult = Math.min(COMBO.maxMult, Math.max(1, state.combo));
  let pts = base * state.mult;
  if (isSlam) pts += FLIP_SLAM_BONUS * state.mult;
  if (state.overdrive) pts *= OVERDRIVE.scoreMult;
  state.score += pts;
  state.stats.kills += 1;
  return pts;
}

function burst(state, x, y, n, color) {
  for (let i = 0; i < n; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const sp = 60 + state.rng() * 260;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.4 + state.rng() * 0.5, maxLife: 0.9,
      size: 2 + state.rng() * 3.5, color,
    });
  }
}

function dropOrb(state, x, y) {
  state.pickups.push({ x, y, vx: (state.rng() - 0.5) * 40, vy: 0, r: ORB.radius, t: 0, life: 12 });
}

function killEnemy(state, enemy, isSlam, sfx) {
  enemy.dead = true;
  burst(state, enemy.x, enemy.y, enemy.kind === 'splitter' ? 26 : 16, ENEMY[enemy.kind].color);
  if (sfx) sfx.explosion();
  const pts = addScore(state, ENEMY[enemy.kind].score, isSlam);
  if (isSlam) state.stats.slams += 1;
  state.waveKills += 1;
  if (enemy.kind === 'splitter') {
    for (let i = 0; i < 2; i += 1) {
      state.enemies.push(makeEnemy(state, 'mini', enemy.x + (i === 0 ? -18 : 18), enemy.y));
    }
  } else if (state.rng() < ORB.dropChance) {
    dropOrb(state, enemy.x, enemy.y);
  }
  return pts;
}

/** One enemy of `kind`, entering from a side edge on a gravity surface. */
export function makeEnemy(state, kind, x, y) {
  const def = ENEMY[kind];
  const side = y < H / 2 ? -1 : 1; // which surface it crawls on
  const scale = WAVE.speedScale(state.wave);
  return {
    kind, x, y, r: def.radius, hp: def.hp,
    speed: def.speed * scale * (0.9 + state.rng() * 0.2),
    side, dead: false, t: state.rng() * 10,
    state: 'approach', // dasher: approach -> telegraph -> dash
    stateT: 0, dashX: 0, dashY: 0, flash: 0,
  };
}

function nearestEnemy(state) {
  let bestE = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const dx = e.x - state.player.x;
    const dy = e.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD && d < PLAYER.bulletRange * PLAYER.bulletRange) {
      bestD = d;
      bestE = e;
    }
  }
  return bestE;
}

function hurtPlayer(state, sfx) {
  if (state.invuln > 0 || state.screen !== 'play') return;
  state.lives -= 1;
  state.combo = 0;
  state.mult = 1;
  state.comboTimer = 0;
  state.invuln = PLAYER.hitInvuln;
  state.shake = 14;
  burst(state, state.player.x, state.player.y, 30, '#ff4d5e');
  if (sfx) sfx.hit();
  if (state.lives <= 0) {
    state.screen = 'over';
    state.best = Math.max(state.best, state.score);
    burst(state, state.player.x, state.player.y, 60, '#ffe14d');
    if (sfx) sfx.gameOver();
  }
}

function updatePlayer(state, dt, input, sfx) {
  const p = state.player;
  if (input.isDown('left')) p.x -= PLAYER.speed * dt;
  if (input.isDown('right')) p.x += PLAYER.speed * dt;
  p.x = clamp(p.x, ARENA_LEFT + p.r, ARENA_RIGHT - p.r);
  if (input.wasPressed('flip')) flipGravity(state, sfx);

  // Gravity pulls the drone toward its surface; landing stops it.
  p.vy += state.gravity * PLAYER.gravityAccel * dt;
  p.vy = clamp(p.vy, -900, 900);
  p.y += p.vy * dt;
  const rest = surfaceY(state);
  if ((state.gravity === 1 && p.y >= rest) || (state.gravity === -1 && p.y <= rest)) {
    p.y = rest;
    p.vy = 0;
    p.onSurface = true;
  } else {
    p.onSurface = false;
  }
  const targetTilt = (input.isDown('left') ? -0.14 : 0) + (input.isDown('right') ? 0.14 : 0);
  p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 10);

  // Auto-fire at the nearest hostile.
  state.fireTimer -= dt;
  const target = nearestEnemy(state);
  if (target && state.fireTimer <= 0 && state.enemies.length > 0) {
    state.fireTimer = state.overdrive ? PLAYER.fireIntervalOverdrive : PLAYER.fireInterval;
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    // The gun never leads its target and its aim wanders: at long range
    // most shots miss, so the swarm can close in; up close it is lethal.
    const angle = Math.atan2(dy, dx) + (state.rng() - 0.5) * PLAYER.bulletSpread;
    state.bullets.push({
      x: p.x + Math.cos(angle) * (p.r + 6), y: p.y + Math.sin(angle) * (p.r + 6),
      vx: Math.cos(angle) * PLAYER.bulletSpeed, vy: Math.sin(angle) * PLAYER.bulletSpeed,
      r: PLAYER.bulletRadius, life: PLAYER.bulletLife,
    });
    if (sfx) sfx.shoot();
  }
}

function updateEnemies(state, dt) {
  const p = state.player;
  for (const e of state.enemies) {
    if (e.dead) continue;
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    const def = ENEMY[e.kind];
    if (e.kind === 'dasher' && e.state === 'telegraph') {
      e.stateT -= dt;
      if (e.stateT <= 0) {
        e.state = 'dash';
        e.stateT = 0.9;
        const dx = e.dashX - e.x;
        const dy = e.dashY - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.vx = (dx / d) * def.dashSpeed;
        e.vy = (dy / d) * def.dashSpeed;
      }
      continue;
    }
    if (e.kind === 'dasher' && e.state === 'dash') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.stateT -= dt;
      if (e.stateT <= 0) e.state = 'approach';
      continue;
    }
    // Approach: drift toward the player, hugging its own surface — until it
    // has hunted long enough to cross over to the player's surface.
    const dx = p.x - e.x;
    const step = e.speed * dt;
    e.x += Math.sign(dx) * Math.min(Math.abs(dx), step);
    const homeY = e.side === 1 ? FLOOR_Y - e.r : CEIL_Y + 22 + e.r;
    const crossing = e.t > 6 && e.side !== state.gravity;
    const targetY = crossing ? p.y : homeY;
    e.y += (targetY - e.y) * Math.min(1, dt * (crossing ? 1.4 : 2));
    if (crossing && Math.abs(e.y - p.y) < 30) e.side = state.gravity;
    // A slow wobble so the swarm never looks frozen.
    e.y += Math.sin(e.t * 2.2 + e.x * 0.01) * 8 * dt;
    if (e.kind === 'dasher' && e.state === 'approach') {
      const dist = Math.hypot(p.x - e.x, p.y - e.y);
      if (dist < def.dashRange) {
        e.state = 'telegraph';
        e.stateT = def.telegraph;
        e.dashX = p.x;
        e.dashY = p.y;
      }
    }
  }
}

function updateBullets(state, dt, sfx) {
  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) b.life = 0;
  }
  for (const b of state.bullets) {
    if (b.life <= 0) continue;
    for (const e of state.enemies) {
      if (e.dead) continue;
      const dx = e.x - b.x;
      const dy = e.y - b.y;
      if (dx * dx + dy * dy < (e.r + b.r) * (e.r + b.r)) {
        b.life = 0;
        e.hp -= 1;
        e.flash = 0.12;
        burst(state, b.x, b.y, 5, '#8ef6ff');
        if (e.hp <= 0) killEnemy(state, e, false, sfx);
        break;
      }
    }
  }
  state.bullets = state.bullets.filter((b) => b.life > 0);
}

function updateShockwaves(state, dt, sfx) {
  for (const s of state.shockwaves) {
    s.t += dt;
    s.r = 30 + (s.maxR - 30) * Math.min(1, s.t / s.dur);
    for (const e of state.enemies) {
      if (e.dead || e.slammed) continue;
      const dx = e.x - s.x;
      const dy = e.y - s.y;
      if (dx * dx + dy * dy < (s.r + e.r) * (s.r + e.r)) {
        e.slammed = true;
        e.hp -= 1;
        if (e.hp <= 0) killEnemy(state, e, true, sfx);
      }
    }
  }
  state.shockwaves = state.shockwaves.filter((s) => s.t < s.dur);
}

function updatePickups(state, dt, sfx) {
  const p = state.player;
  for (const o of state.pickups) {
    o.t += dt;
    o.life -= dt;
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < ORB.magnetRadius) {
      o.x += (dx / d) * 260 * dt;
      o.y += (dy / d) * 260 * dt;
    } else {
      o.x += o.vx * dt;
      o.y += Math.sin(o.t * 3) * 12 * dt;
    }
    if (d < p.r + o.r + 6) {
      o.life = 0;
      state.orbs += 1;
      if (sfx) sfx.pickup();
      burst(state, o.x, o.y, 10, '#ffd94d');
      if (state.orbs >= OVERDRIVE.orbsNeeded && !state.overdrive) {
        state.orbs = 0;
        state.overdrive = true;
        state.overdriveTimer = OVERDRIVE.duration;
        showBanner(state, 'OVERDRIVE!', 'DOUBLE SCORE — RAPID FIRE', 1.6);
        if (sfx) sfx.overdrive();
      } else if (state.overdrive) {
        state.score += 25 * state.mult;
      }
    }
  }
  state.pickups = state.pickups.filter((o) => o.life > 0);

  // A free orb appears on the far surface, pulling the player to flip.
  state.orbTimer -= dt;
  if (state.orbTimer <= 0) {
    state.orbTimer = ORB.spawnEvery;
    const y = otherSurfaceY(state);
    state.pickups.push({
      x: ARENA_LEFT + 60 + state.rng() * (ARENA_RIGHT - ARENA_LEFT - 120),
      y, vx: 0, vy: 0, r: ORB.radius, t: 0, life: 10,
    });
  }
}

function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 1 - dt * 2;
    pt.vy *= 1 - dt * 2;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function updateCollisions(state, sfx) {
  const p = state.player;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    if (dx * dx + dy * dy < (e.r + p.r - 2) * (e.r + p.r - 2)) {
      // Touching an enemy hurts the player and destroys the enemy.
      e.hp = 0;
      killEnemy(state, e, false, null);
      hurtPlayer(state, sfx);
      if (state.screen !== 'play') return;
    }
  }
  state.enemies = state.enemies.filter((e) => !e.dead);
}

/** Advance the whole simulation by `dt` seconds. `input` may be null (attract mode). */
export function stepGame(state, dt, input, sfx) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 30);
  state.flipCooldown = Math.max(0, state.flipCooldown - dt);
  state.invuln = Math.max(0, state.invuln - dt);
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t >= state.banner.dur) state.banner = null;
  }
  updateParticles(state, dt);

  if (state.screen === 'menu') {
    for (const f of state.floaters) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < 20 || f.x > W - 20) f.vx *= -1;
      if (f.y < 100 || f.y > H - 100) f.vy *= -1;
    }
    return;
  }
  if (state.screen !== 'play' || state.paused) return;

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      state.mult = 1;
    }
  }
  if (state.overdrive) {
    state.overdriveTimer -= dt;
    if (state.overdriveTimer <= 0) state.overdrive = false;
  }

  updatePlayer(state, dt, input, sfx);
  updateWaves(state, dt);
  updateEnemies(state, dt);
  updateBullets(state, dt, sfx);
  updateShockwaves(state, dt, sfx);
  updatePickups(state, dt, sfx);
  updateCollisions(state, sfx);
  state.enemies = state.enemies.filter((e) => !e.dead);
}
