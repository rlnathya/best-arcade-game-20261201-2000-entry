// NOVA DRIFT — the five enemy behaviours. Every orb carries a `kind` and a
// colour; same colour = catch it, opposite colour = dodge it.
// SPDX-License-Identifier: MIT
import { ARENA_W, ARENA_H, ORB_RADIUS } from './config.js';
import { rngRange, rngPick } from './random.js';

export function spawnOrb(rng, plan, wave) {
  const kind = rngPick(rng, plan.types);
  const colour = rng() < 0.5 ? 0 : 1;
  const edge = Math.floor(rng() * 4);
  let x, y, vx, vy;
  const speed = rngRange(rng, plan.speed * 0.8, plan.speed * 1.25);
  if (edge === 0) { x = rngRange(rng, 40, ARENA_W - 40); y = -20; vx = rngRange(rng, -30, 30); vy = speed; }
  else if (edge === 1) { x = rngRange(rng, 40, ARENA_W - 40); y = ARENA_H + 20; vx = rngRange(rng, -30, 30); vy = -speed; }
  else if (edge === 2) { x = -20; y = rngRange(rng, 40, ARENA_H - 40); vx = speed; vy = rngRange(rng, -30, 30); }
  else { x = ARENA_W + 20; y = rngRange(rng, 40, ARENA_H - 40); vx = -speed; vy = rngRange(rng, -30, 30); }
  const orb = {
    kind, colour, x, y, vx, vy, r: ORB_RADIUS,
    age: 0, state: 0, stateTimer: rngRange(rng, 0.5, 1.5),
    orbitX: x, orbitY: y, orbitR: rngRange(rng, 50, 110),
    nearMissed: false, split: false,
  };
  if (kind === 'splitter') orb.r = 22;
  if (kind === 'sniper') {
    // Snipers park on an edge and shoot; they do not drift across.
    orb.x = edge < 2 ? rngRange(rng, 60, ARENA_W - 60) : (edge === 2 ? 36 : ARENA_W - 36);
    orb.y = edge < 2 ? (edge === 0 ? 40 : ARENA_H - 40) : rngRange(rng, 60, ARENA_H - 60);
    orb.vx = 0; orb.vy = 0;
    orb.stateTimer = rngRange(rng, 1.2, 2.0);
  }
  return orb;
}

// One behaviour step for one orb. `fire` is called with a fresh bullet orb
// when a sniper shoots. Returns 'split' when a splitter was hit by a shockwave.
export function updateEnemy(orb, player, dt, fire) {
  orb.age += dt;
  if (orb.kind === 'drifter') {
    // Straight drift, slight wobble.
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt + Math.sin(orb.age * 2) * 8 * dt;
  } else if (orb.kind === 'chaser') {
    // Slow pursuit with limited turn rate.
    const dx = player.x - orb.x, dy = player.y - orb.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = Math.hypot(orb.vx, orb.vy) || 90;
    const want = Math.atan2(dy, dx);
    const cur = Math.atan2(orb.vy, orb.vx);
    let diff = want - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.max(-2.2 * dt, Math.min(2.2 * dt, diff));
    const na = cur + turn;
    orb.vx = Math.cos(na) * speed;
    orb.vy = Math.sin(na) * speed;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
  } else if (orb.kind === 'spinner') {
    orb.stateTimer -= dt;
    if (orb.state === 0) {
      // Orbit a fixed point, then lock on and charge.
      const a = orb.age * 2.4;
      orb.x = orb.orbitX + Math.cos(a) * orb.orbitR;
      orb.y = orb.orbitY + Math.sin(a) * orb.orbitR;
      if (orb.stateTimer <= 0) {
        orb.state = 1;
        const dx = player.x - orb.x, dy = player.y - orb.y;
        const d = Math.hypot(dx, dy) || 1;
        orb.vx = (dx / d) * 240; orb.vy = (dy / d) * 240;
        orb.stateTimer = 1.6;
      }
    } else {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (orb.stateTimer <= 0) {
        orb.state = 0;
        orb.orbitX = orb.x; orb.orbitY = orb.y;
        orb.stateTimer = 1.4;
      }
    }
  } else if (orb.kind === 'splitter') {
    orb.x += orb.vx * dt * 0.7;
    orb.y += orb.vy * dt * 0.7;
  } else if (orb.kind === 'sniper') {
    orb.stateTimer -= dt;
    if (orb.stateTimer <= 0) {
      orb.stateTimer = 2.2;
      const dx = player.x - orb.x, dy = player.y - orb.y;
      const d = Math.hypot(dx, dy) || 1;
      fire({
        kind: 'bullet', colour: orb.colour, x: orb.x, y: orb.y,
        vx: (dx / d) * 150, vy: (dy / d) * 150, r: 9,
        age: 0, state: 0, stateTimer: 0, nearMissed: false,
      });
    }
  }
  return null;
}

// A splitter hit by a flip shockwave breaks into two small drifters.
export function splitOrb(orb, rng) {
  const kids = [];
  for (let i = 0; i < 2; i++) {
    kids.push({
      kind: 'drifter', colour: orb.colour,
      x: orb.x + (i === 0 ? -14 : 14), y: orb.y,
      vx: orb.vx * 0.6 + (i === 0 ? -60 : 60), vy: orb.vy * 0.6,
      r: 10, age: 0, state: 0, stateTimer: 1,
      orbitX: orb.x, orbitY: orb.y, orbitR: 60, nearMissed: false, split: true,
    });
  }
  return kids;
}

export function isOffArena(orb) {
  return orb.x < -60 || orb.x > ARENA_W + 60 || orb.y < -60 || orb.y > ARENA_H + 60;
}
