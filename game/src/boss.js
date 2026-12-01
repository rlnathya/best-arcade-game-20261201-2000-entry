// NOVA DRIFT — the three named bosses: HP bar, rotating attacks, telegraphs.
// Every attack is telegraphed at least 0.5 s before it can hurt Nova.
// SPDX-License-Identifier: MIT
import { ARENA_W, ARENA_H, BOSS_HP, BOSS_WAVES } from './config.js';
import { rngRange } from './random.js';

export function createBoss(wave, rng) {
  const name = BOSS_WAVES[wave] ?? 'THE VOID ANCHOR';
  return {
    name, wave,
    x: ARENA_W / 2, y: 150,
    r: wave === 10 ? 64 : 52,
    hp: BOSS_HP[wave] ?? 40,
    maxHp: BOSS_HP[wave] ?? 40,
    colour: 1,                 // bosses glow magenta (the Rust colour)
    attack: 'ring',
    attackTimer: 2.0,          // time until the next attack starts
    telegraphTimer: 0,         // >0 while the telegraph is showing
    telegraph: null,           // { kind, x, y, r }
    chargeVx: 0, chargeVy: 0,
    angle: 0,
    minionsSpawned: 0,
  };
}

// One boss step. `spawn` receives fresh orbs the boss fires. `rng` is the
// seeded game RNG. Returns 'dead' when the boss HP reached zero.
export function updateBoss(boss, player, dt, spawn, rng) {
  boss.angle += dt * 0.6;
  // Drift slowly toward the middle band, never off-screen.
  const targetY = 150 + Math.sin(boss.angle * 0.5) * 40;
  boss.x += (ARENA_W / 2 + Math.sin(boss.angle * 0.33) * 220 - boss.x) * 0.4 * dt;
  boss.y += (targetY - boss.y) * 0.4 * dt;

  if (boss.telegraphTimer > 0) {
    boss.telegraphTimer -= dt;
    if (boss.telegraphTimer <= 0 && boss.telegraph) {
      fireTelegraphedAttack(boss, player, spawn, rng);
      boss.telegraph = null;
    }
    return boss.hp <= 0 ? 'dead' : null;
  }

  boss.attackTimer -= dt;
  if (boss.attackTimer <= 0) {
    // Pick the next attack and show its telegraph for at least 0.6 s.
    const attacks = boss.wave === 3
      ? ['ring', 'charge']
      : boss.wave === 6
        ? ['storm', 'burst', 'ring']
        : ['ring', 'storm', 'burst', 'minions', 'charge'];
    boss.attack = attacks[Math.floor(rng() * attacks.length)];
    boss.telegraphTimer = 0.7;
    if (boss.attack === 'charge') {
      boss.telegraph = { kind: 'charge', x: player.x, y: player.y, r: 70 };
      const dx = player.x - boss.x, dy = player.y - boss.y;
      const d = Math.hypot(dx, dy) || 1;
      boss.chargeVx = (dx / d) * 420; boss.chargeVy = (dy / d) * 420;
    } else if (boss.attack === 'minions') {
      boss.telegraph = { kind: 'minions', x: boss.x, y: boss.y, r: 90 };
    } else if (boss.attack === 'storm') {
      boss.telegraph = { kind: 'storm', x: boss.x, y: boss.y, r: 130 };
    } else if (boss.attack === 'burst') {
      boss.telegraph = { kind: 'burst', x: player.x, y: player.y, r: 60 };
    } else {
      boss.telegraph = { kind: 'ring', x: boss.x, y: boss.y, r: 150 };
    }
    boss.attackTimer = rngRange(rng, 3.2, 4.4);
  }
  return boss.hp <= 0 ? 'dead' : null;
}

function fireTelegraphedAttack(boss, player, spawn, rng) {
  const a = boss.attack;
  if (a === 'ring') {
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      spawn({
        kind: 'bullet', colour: 1, x: boss.x, y: boss.y,
        vx: Math.cos(ang) * 130, vy: Math.sin(ang) * 130, r: 10,
        age: 0, state: 0, stateTimer: 0, nearMissed: false,
      });
    }
  } else if (a === 'burst') {
    for (let i = -1; i <= 1; i++) {
      const base = Math.atan2(player.y - boss.y, player.x - boss.x);
      const ang = base + i * 0.28;
      spawn({
        kind: 'bullet', colour: 1, x: boss.x, y: boss.y,
        vx: Math.cos(ang) * 190, vy: Math.sin(ang) * 190, r: 10,
        age: 0, state: 0, stateTimer: 0, nearMissed: false,
      });
    }
  } else if (a === 'storm') {
    // Polarity storm: a rain of alternating-colour orbs from the top.
    for (let i = 0; i < 8; i++) {
      spawn({
        kind: 'drifter', colour: i % 2, x: rngRange(rng, 60, ARENA_W - 60), y: -20,
        vx: rngRange(rng, -20, 20), vy: rngRange(rng, 110, 160), r: 13,
        age: 0, state: 0, stateTimer: 1, orbitX: 0, orbitY: 0, orbitR: 60, nearMissed: false,
      });
    }
  } else if (a === 'minions') {
    for (let i = 0; i < 3; i++) {
      spawn({
        kind: 'chaser', colour: 1, x: boss.x + (i - 1) * 70, y: boss.y + 50,
        vx: 0, vy: 60, r: 13,
        age: 0, state: 0, stateTimer: 1, orbitX: boss.x, orbitY: boss.y, orbitR: 60, nearMissed: false,
      });
    }
    boss.minionsSpawned += 3;
  } else if (a === 'charge') {
    boss.x += boss.chargeVx * 0.35;
    boss.y += boss.chargeVy * 0.35;
    // The charge itself is the telegraph payoff: the boss body becomes the
    // hazard for a moment, handled by world collision on boss.r.
    boss.telegraphTimer = 0.001;
  }
}

// Damage from a flip shockwave or a same-colour catch near the boss.
export function damageBoss(boss, amount) {
  boss.hp -= amount;
  if (boss.hp < 0) boss.hp = 0;
  return boss.hp <= 0;
}
