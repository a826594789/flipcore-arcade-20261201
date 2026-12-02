// FLIPCORE — every pixel the player sees: the reactor-core arena, the
// drone, the enemies, the bullets and orbs, and the HUD. All procedural:
// geometry, gradients and glow, no images, no external assets.
import {
  W, H, CEIL_Y, FLOOR_Y, ARENA_LEFT, ARENA_RIGHT, PLAYER, ENEMY,
  OVERDRIVE, COLOR,
} from './config.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowCircle(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBackground(ctx, state) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, COLOR.bgTop);
  bg.addColorStop(1, COLOR.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Faint grid.
  ctx.strokeStyle = COLOR.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0; y <= H; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // The reactor core: pulsing concentric rings behind everything.
  const cx = W / 2;
  const cy = H / 2;
  const pulse = 1 + Math.sin(state.time * 1.6) * 0.04;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(0, 0, 90 + i * 46, 0, Math.PI * 2);
    ctx.strokeStyle = i === 0 ? 'rgba(28,92,255,0.55)' : 'rgba(28,92,255,0.18)';
    ctx.lineWidth = i === 0 ? 5 : 2;
    ctx.stroke();
  }
  // Rotating core spokes.
  ctx.rotate(state.time * 0.25);
  ctx.strokeStyle = 'rgba(28,92,255,0.25)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(90, 0);
    ctx.lineTo(200, 0);
    ctx.stroke();
  }
  ctx.restore();
  glowCircle(ctx, cx, cy, 70, '#1c5cff', 0.35);

  // Side walls with vents.
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(0, 0, ARENA_LEFT - 12, H);
  ctx.fillRect(ARENA_RIGHT + 12, 0, ARENA_LEFT - 12, H);
  ctx.fillStyle = 'rgba(140,180,255,0.16)';
  for (let y = 90; y < H; y += 72) {
    ctx.fillRect(8, y, 12, 34);
    ctx.fillRect(W - 20, y, 12, 34);
  }

  drawSurface(ctx, CEIL_Y, COLOR.ceilGlow, true, state.time);
  drawSurface(ctx, FLOOR_Y, COLOR.floorGlow, false, state.time);
}

function drawSurface(ctx, y, glow, isCeil, time) {
  const h = 22;
  const top = isCeil ? y : y;
  ctx.fillStyle = '#111a2e';
  ctx.fillRect(0, top, W, h);
  // Hazard chevrons marching along the strip.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, W, h);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,210,60,0.20)';
  const off = (time * 30) % 48;
  for (let x = -48 + off; x < W + 48; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, top + h);
    ctx.lineTo(x + 24, top);
    ctx.lineTo(x + 36, top);
    ctx.lineTo(x + 12, top + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // The glowing edge line the drone rests against.
  ctx.strokeStyle = glow;
  ctx.lineWidth = 3;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(0, isCeil ? y + h : y);
  ctx.lineTo(W, isCeil ? y + h : y);
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawPlayer(ctx, state) {
  const p = state.player;
  if (state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0 && state.screen === 'play') {
    ctx.globalAlpha = 0.35; // blink while invulnerable
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt + (state.gravity === -1 ? Math.PI : 0));
  glowCircle(ctx, 0, 0, p.r, COLOR.playerGlow, 0.5);
  // Thruster flame pointing at the surface the drone pushes off.
  const flame = 10 + Math.sin(state.time * 30) * 4 + (p.onSurface ? 0 : 8);
  ctx.fillStyle = '#ff9d00';
  ctx.beginPath();
  ctx.moveTo(-6, p.r - 2);
  ctx.lineTo(0, p.r + flame);
  ctx.lineTo(6, p.r - 2);
  ctx.closePath();
  ctx.fill();
  // Hexagonal hull.
  ctx.fillStyle = '#2a2f45';
  ctx.strokeStyle = COLOR.player;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const px = Math.cos(a) * p.r;
    const py = Math.sin(a) * p.r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit eye.
  ctx.fillStyle = COLOR.player;
  ctx.beginPath();
  ctx.arc(0, -3, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a0e1a';
  ctx.beginPath();
  ctx.arc(0, -3, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawEnemy(ctx, e, time) {
  const def = ENEMY[e.kind];
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  const body = flash ? '#ffffff' : def.color;
  if (e.kind === 'floater') {
    glowCircle(ctx, 0, 0, e.r, def.glow, 0.45);
    ctx.fillStyle = body;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI / 4) * i + time * 0.8;
      const r = i % 2 === 0 ? e.r : e.r * 0.55;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a0b2e';
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'dasher') {
    if (e.state === 'telegraph') {
      // The red warning line: the dash is coming, get out of the way.
      ctx.strokeStyle = 'rgba(255,60,80,0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(e.dashX - e.x, e.dashY - e.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    glowCircle(ctx, 0, 0, e.r, def.glow, e.state === 'telegraph' && Math.floor(time * 12) % 2 === 0 ? 0.9 : 0.4);
    ctx.rotate(Math.atan2(e.vy || 0, e.vx || 0) || 0);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(e.r + 6, 0);
    ctx.lineTo(-e.r, -e.r * 0.8);
    ctx.lineTo(-e.r * 0.4, 0);
    ctx.lineTo(-e.r, e.r * 0.8);
    ctx.closePath();
    ctx.fill();
  } else {
    // Splitter and mini: pulsing blobs with visible cores.
    const wob = 1 + Math.sin(time * 5 + e.t * 3) * 0.08;
    ctx.scale(wob, 1 / wob);
    glowCircle(ctx, 0, 0, e.r, def.glow, 0.45);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(-e.r * 0.25, -e.r * 0.2, e.r * 0.32, 0, Math.PI * 2);
    ctx.arc(e.r * 0.3, e.r * 0.25, e.r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    if (e.kind === 'splitter') {
      ctx.strokeStyle = '#eafff0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Splitter health: a second hit is visible before it breaks.
  if (e.kind === 'splitter' && e.hp === 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(e.x - 8, e.y - 10);
    ctx.lineTo(e.x + 6, e.y + 8);
    ctx.stroke();
  }
}

function drawBullets(ctx, state) {
  ctx.save();
  ctx.shadowColor = COLOR.bullet;
  ctx.shadowBlur = 10;
  for (const b of state.bullets) {
    ctx.strokeStyle = COLOR.bullet;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPickups(ctx, state) {
  for (const o of state.pickups) {
    const pulse = 1 + Math.sin(o.t * 6) * 0.15;
    const blink = o.life < 3 ? (Math.floor(o.t * 8) % 2 === 0 ? 0.4 : 1) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    glowCircle(ctx, o.x, o.y, o.r * pulse, '#ffd94d', 0.6);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7cc';
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r * 0.45 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(o.x, o.y, (o.r + 6) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawShockwaves(ctx, state) {
  for (const s of state.shockwaves) {
    const k = 1 - s.t / s.dur;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.strokeStyle = '#bff6ff';
    ctx.lineWidth = 6 * k + 2;
    ctx.shadowColor = '#19e3ff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 700} ${size}px ${FONT}`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawHud(ctx, state) {
  // Score, big and centred at the top — the first thing a screenshot shows.
  ctx.save();
  ctx.shadowColor = '#19e3ff';
  ctx.shadowBlur = 16;
  text(ctx, String(state.score).padStart(6, '0'), W / 2, 34, 44, '#ffffff', 'center', 800);
  ctx.restore();

  // Combo multiplier under the score, below the ceiling strip.
  if (state.mult > 1) {
    const pulse = 1 + Math.sin(state.time * 8) * 0.06;
    ctx.save();
    ctx.translate(W / 2, 112);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 12;
    text(ctx, `COMBO x${state.mult}`, 0, 0, 24, '#ffcf4d', 'center', 800);
    ctx.restore();
    // Combo time bar.
    ctx.fillStyle = 'rgba(255,207,77,0.25)';
    ctx.fillRect(W / 2 - 60, 128, 120, 5);
    ctx.fillStyle = '#ffcf4d';
    ctx.fillRect(W / 2 - 60, 128, 120 * Math.max(0, state.comboTimer / 3), 5);
  }

  // Lives, top left: little drone icons.
  text(ctx, 'LIVES', 28, 24, 15, COLOR.dim, 'left', 700);
  for (let i = 0; i < PLAYER.maxLives; i += 1) {
    const x = 40 + i * 34;
    const y = 50;
    ctx.save();
    ctx.translate(x, y);
    if (i < state.lives) {
      ctx.fillStyle = '#2a2f45';
      ctx.strokeStyle = COLOR.player;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (Math.PI / 3) * k - Math.PI / 2;
        const px = Math.cos(a) * 11;
        const py = Math.sin(a) * 11;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLOR.player;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(143,168,200,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, 6);
      ctx.moveTo(6, -6);
      ctx.lineTo(-6, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Wave, top right.
  text(ctx, 'WAVE', W - 28, 24, 15, COLOR.dim, 'right', 700);
  ctx.save();
  ctx.shadowColor = '#ff4dd2';
  ctx.shadowBlur = 10;
  text(ctx, String(state.wave), W - 28, 46, 30, '#ffffff', 'right', 800);
  ctx.restore();

  // Energy orbs: five pips under the lives, below the ceiling strip.
  text(ctx, 'ENERGY', 28, 100, 15, COLOR.dim, 'left', 700);
  for (let i = 0; i < OVERDRIVE.orbsNeeded; i += 1) {
    const x = 36 + i * 26;
    const y = 120;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    if (i < state.orbs) {
      ctx.fillStyle = '#ffd94d';
      ctx.shadowColor = '#ffd94d';
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = 'rgba(143,168,200,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  if (state.overdrive && state.overdriveTimer > 0.3) {
    const w = 200;
    const x = W / 2 - w / 2;
    ctx.fillStyle = 'rgba(255,157,0,0.25)';
    rr(ctx, x, 148, w, 12, 6);
    ctx.fill();
    ctx.fillStyle = COLOR.overdrive;
    rr(ctx, x, 148, w * Math.max(0, state.overdriveTimer / OVERDRIVE.duration), 12, 6);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = COLOR.overdrive;
    ctx.shadowBlur = 12;
    text(ctx, 'OVERDRIVE x2', W / 2, 174, 20, COLOR.overdrive, 'center', 800);
    ctx.restore();
  }

  // Gravity direction, bottom centre: impossible to miss.
  const gDown = state.gravity === 1;
  const gy = H - 30;
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,18,0.65)';
  rr(ctx, W / 2 - 150, gy - 18, 300, 36, 18);
  ctx.fill();
  ctx.strokeStyle = gDown ? COLOR.floorGlow : COLOR.ceilGlow;
  ctx.lineWidth = 2;
  rr(ctx, W / 2 - 150, gy - 18, 300, 36, 18);
  ctx.stroke();
  text(ctx, gDown ? 'GRAVITY  ▼  DOWN' : 'GRAVITY  ▲  UP', W / 2, gy + 1, 18, gDown ? COLOR.floorGlow : COLOR.ceilGlow, 'center', 800);
  ctx.restore();

  // Flip cooldown: a thin ring around the gravity pill while recharging.
  if (state.flipCooldown > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    const w = 300 * (1 - state.flipCooldown / PLAYER.flipCooldown);
    ctx.fillRect(W / 2 - 150, gy + 18, w, 3);
  }
}

function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const inT = Math.min(1, b.t / 0.25);
  const outT = b.t > b.dur - 0.4 ? Math.max(0, (b.dur - b.t) / 0.4) : 1;
  const a = Math.min(inT, outT);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(4,8,18,0.55)';
  ctx.fillRect(0, H / 2 - 78, W, 156);
  ctx.shadowColor = b.text.includes('OVERDRIVE') ? COLOR.overdrive : '#19e3ff';
  ctx.shadowBlur = 24;
  text(ctx, b.text, W / 2, H / 2 - 22, 64, '#ffffff', 'center', 800);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = a;
  if (b.sub) text(ctx, b.sub, W / 2, H / 2 + 42, 22, COLOR.dim, 'center', 600);
  ctx.restore();
}

function drawMenu(ctx, state) {
  // Ambient floaters drift behind the title.
  for (const f of state.floaters) {
    const colors = ['#c86bff', '#ff4d5e', '#4dff88'];
    const c = colors[Math.floor(f.hue * 3) % 3];
    glowCircle(ctx, f.x, f.y, f.r, c, 0.35);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(4,6,15,0.45)';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = '#19e3ff';
  ctx.shadowBlur = 34;
  text(ctx, 'FLIPCORE', W / 2, 190, 110, '#ffffff', 'center', 800);
  ctx.restore();
  text(ctx, 'GRAVITY-FLIP ARENA SHOOTER', W / 2, 268, 26, COLOR.floorGlow, 'center', 700);
  text(ctx, 'Salvage drone VS the reactor swarm. Flip gravity, slam the swarm,', W / 2, 330, 21, COLOR.text, 'center', 400);
  text(ctx, 'chain kills, and ride the OVERDRIVE.', W / 2, 360, 21, COLOR.text, 'center', 400);

  // Controls card.
  const cx = W / 2 - 260;
  const cy = 400;
  ctx.fillStyle = 'rgba(10,18,38,0.8)';
  rr(ctx, cx, cy, 520, 148, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(25,227,255,0.5)';
  ctx.lineWidth = 2;
  rr(ctx, cx, cy, 520, 148, 14);
  ctx.stroke();
  const rows = [
    ['MOVE', '← →  or  A / D'],
    ['FLIP GRAVITY', 'SPACE  — shockwave smashes enemies'],
    ['FIRE', 'automatic — aims at the nearest hostile'],
    ['PAUSE / MUTE', 'P  /  M'],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, cx + 28, cy + 30 + i * 32, 17, COLOR.floorGlow, 'left', 700);
    text(ctx, v, cx + 210, cy + 30 + i * 32, 17, COLOR.text, 'left', 400);
  });

  if (state.best > 0) {
    text(ctx, `BEST  ${String(state.best).padStart(6, '0')}`, W / 2, 592, 22, '#ffcf4d', 'center', 700);
  }
  // Always visible: a gentle alpha pulse, never a blink that can land off.
  ctx.save();
  ctx.globalAlpha = 0.85 + 0.15 * Math.sin(state.time * 3);
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 14;
  text(ctx, 'PRESS ENTER OR CLICK TO START', W / 2, 616, 24, '#ffffff', 'center', 800);
  ctx.restore();
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(4,6,15,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.shadowColor = '#ff4d5e';
  ctx.shadowBlur = 30;
  text(ctx, 'GAME OVER', W / 2, 200, 84, '#ff6b78', 'center', 800);
  ctx.restore();
  text(ctx, 'THE CORE CLAIMS ANOTHER DRONE', W / 2, 268, 22, COLOR.dim, 'center', 600);
  text(ctx, 'FINAL SCORE', W / 2, 350, 20, COLOR.dim, 'center', 700);
  ctx.save();
  ctx.shadowColor = '#19e3ff';
  ctx.shadowBlur = 18;
  text(ctx, String(state.score).padStart(6, '0'), W / 2, 408, 64, '#ffffff', 'center', 800);
  ctx.restore();
  const isBest = state.score > 0 && state.score >= state.best;
  text(ctx, isBest ? '★ NEW BEST ★' : `BEST  ${String(state.best).padStart(6, '0')}`, W / 2, 470, 24, '#ffcf4d', 'center', 800);
  text(ctx, `WAVE ${state.wave}   •   ${state.stats.kills} KILLS   •   ${state.stats.slams} FLIP-SLAMS`, W / 2, 516, 20, COLOR.text, 'center', 600);
  ctx.save();
  ctx.globalAlpha = 0.85 + 0.15 * Math.sin(state.time * 3);
  text(ctx, 'PRESS R OR CLICK TO RESTART', W / 2, 600, 24, '#ffffff', 'center', 800);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,6,15,0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 10, 64, '#ffffff', 'center', 800);
  text(ctx, 'PRESS P TO RESUME', W / 2, H / 2 + 48, 22, COLOR.dim, 'center', 600);
}

/** Draw one frame of `state` onto `ctx`. */
export function draw(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    // Deterministic wobble from state.time, so a frozen ?shot= frame is stable.
    ctx.translate(Math.sin(state.time * 127.1) * state.shake * 0.5, Math.cos(state.time * 149.7) * state.shake * 0.5);
  }
  drawBackground(ctx, state);
  if (state.screen === 'menu') {
    drawMenu(ctx, state);
    ctx.restore();
    return;
  }
  drawPickups(ctx, state);
  drawBullets(ctx, state);
  for (const e of state.enemies) drawEnemy(ctx, e, state.time);
  drawShockwaves(ctx, state);
  drawParticles(ctx, state);
  if (state.screen !== 'over') drawPlayer(ctx, state);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === 'over') drawGameOver(ctx, state);
  if (state.paused && state.screen === 'play') drawPaused(ctx);
  ctx.restore();
}
