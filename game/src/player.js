// NOVA DRIFT — Nova, the magnet-pilot: movement, polarity flip, dash, lives.
// SPDX-License-Identifier: MIT
import {
  ARENA_W, ARENA_H, PLAYER_SPEED, PLAYER_RADIUS, DASH_COOLDOWN,
  DASH_TIME, DASH_SPEED, FLIP_SHOCK_RADIUS, FLIP_COOLDOWN, MAX_LIVES,
} from './config.js';

export function createPlayer() {
  return {
    x: ARENA_W / 2, y: ARENA_H / 2,
    vx: 0, vy: 0,
    radius: PLAYER_RADIUS,
    polarity: 0,          // 0 cyan, 1 magenta
    lives: MAX_LIVES,
    dashTimer: 0,         // seconds of dash left
    dashCooldown: 0,
    flipCooldown: 0,      // seconds until the next flip is allowed
    invulnTimer: 0,       // seconds of post-hit / dash invulnerability
    shieldTimer: 0,
    magnetTimer: 0,
    slowTimer: 0,
    comboBoostTimer: 0,
    flips: 0,
    dashes: 0,
    angle: -Math.PI / 2,
  };
}

// Move Nova one step. `move` is {x, y} in [-1, 1]. Returns nothing; mutates.
export function updatePlayer(player, move, dt) {
  const dashing = player.dashTimer > 0;
  const speed = dashing ? DASH_SPEED : PLAYER_SPEED;
  let mx = move.x, my = move.y;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  if (dashing && len < 0.1) { mx = Math.cos(player.angle); my = Math.sin(player.angle); }
  player.vx = mx * speed;
  player.vy = my * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (player.x < 24) player.x = 24;
  if (player.x > ARENA_W - 24) player.x = ARENA_W - 24;
  if (player.y < 24) player.y = 24;
  if (player.y > ARENA_H - 24) player.y = ARENA_H - 24;
  if (len > 0.1) player.angle = Math.atan2(my, mx);
  if (player.dashTimer > 0) player.dashTimer -= dt;
  if (player.dashCooldown > 0) player.dashCooldown -= dt;
  if (player.flipCooldown > 0) player.flipCooldown -= dt;
  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (player.shieldTimer > 0) player.shieldTimer -= dt;
  if (player.magnetTimer > 0) player.magnetTimer -= dt;
  if (player.slowTimer > 0) player.slowTimer -= dt;
  if (player.comboBoostTimer > 0) player.comboBoostTimer -= dt;
}

export function flipPolarity(player) {
  if (player.flipCooldown > 0) return null;
  player.polarity = 1 - player.polarity;
  player.flips++;
  player.flipCooldown = FLIP_COOLDOWN;
  return player.polarity;
}

// Start a dash if the cooldown allows. Returns true when the dash fired.
export function tryDash(player) {
  if (player.dashCooldown > 0 || player.dashTimer > 0) return false;
  player.dashTimer = DASH_TIME;
  player.dashCooldown = DASH_COOLDOWN;
  player.invulnTimer = Math.max(player.invulnTimer, DASH_TIME);
  player.dashes++;
  return true;
}

// Push opposite-colour orbs away from Nova. Returns how many were pushed.
export function flipShockwave(player, orbs) {
  let pushed = 0;
  for (const orb of orbs) {
    if (orb.colour === player.polarity) continue;
    const dx = orb.x - player.x, dy = orb.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < FLIP_SHOCK_RADIUS && d > 1) {
      const push = 260 * (1 - d / FLIP_SHOCK_RADIUS);
      orb.vx += (dx / d) * push;
      orb.vy += (dy / d) * push;
      pushed++;
    }
  }
  return pushed;
}

export function isInvulnerable(player) {
  return player.invulnTimer > 0 || player.dashTimer > 0;
}

export function hasShield(player) {
  return player.shieldTimer > 0;
}
