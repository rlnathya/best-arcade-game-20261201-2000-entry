// NOVA DRIFT — the six power-ups: spawn, pickup, timers, effects.
// SPDX-License-Identifier: MIT
import { ARENA_W, ARENA_H, POWERUP_DEFS } from './config.js';
import { rngRange, rngPick } from './random.js';

const POWERUP_KEYS = ['shield', 'magnet', 'slow', 'bomb', 'combo2', 'life'];

export function spawnPowerup(rng, x, y) {
  // EXTRA LIFE is rare: 4% of drops, the rest weighted evenly.
  const key = rng() < 0.04 ? 'life' : rngPick(rng, POWERUP_KEYS.slice(0, 5));
  return {
    key, label: POWERUP_DEFS[key].label,
    x: x ?? rngRange(rng, 80, ARENA_W - 80),
    y: y ?? rngRange(rng, 80, ARENA_H - 80),
    r: 18, age: 0, colour: 'gold',
  };
}

// Apply a pickup to the game state. Returns a human-readable effect line.
export function applyPowerup(game, key) {
  const p = game.player;
  const s = game.score;
  game.stats.powerups++;
  switch (key) {
    case 'shield': p.shieldTimer = POWERUP_DEFS.shield.seconds; return 'SHIELD UP — 1 free hit';
    case 'magnet': p.magnetTimer = POWERUP_DEFS.magnet.seconds; return 'MAGNET — shards fly to you';
    case 'slow': p.slowTimer = POWERUP_DEFS.slow.seconds; return 'SLOW TIME — the swarm crawls';
    case 'bomb': {
      let cleared = 0;
      for (const o of game.orbs) {
        if (o.colour !== p.polarity) { o.dead = true; cleared++; }
      }
      game.orbs = game.orbs.filter(o => !o.dead);
      s.score += cleared * 15;
      return `BOMB — ${cleared} rust orbs cleared`;
    }
    case 'combo2': p.comboBoostTimer = POWERUP_DEFS.combo2.seconds; return 'COMBO x2 — every catch counts double';
    case 'life':
      if (p.lives < 5) p.lives++;
      game.stats.livesGained++;
      return 'EXTRA LIFE +1';
    default: return '';
  }
}

export function activePowerups(player) {
  const out = [];
  if (player.shieldTimer > 0) out.push({ key: 'shield', label: 'SHIELD', t: player.shieldTimer });
  if (player.magnetTimer > 0) out.push({ key: 'magnet', label: 'MAGNET', t: player.magnetTimer });
  if (player.slowTimer > 0) out.push({ key: 'slow', label: 'SLOW', t: player.slowTimer });
  if (player.comboBoostTimer > 0) out.push({ key: 'combo2', label: 'COMBO x2', t: player.comboBoostTimer });
  return out;
}
