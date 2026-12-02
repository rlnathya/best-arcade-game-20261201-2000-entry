// NOVA DRIFT — ?shot= staging: deterministic scenes for the 4 screenshots.
// Each shot builds a fixed game state from a fixed seed and renders one frame
// via the normal renderer, so the screenshots are real renders of this code.
// SPDX-License-Identifier: MIT
import { createGame, startRun, startWave, stepGame } from './world.js';
import { spawnOrb } from './enemy.js';
import { createBoss } from './boss.js';
import { spawnPowerup } from './powerups.js';
import { scoreCatch } from './scoring.js';

function baseGame(seed) {
  const game = createGame(seed, 'arcade');
  game.bestScore = 48200;
  startRun(game);
  return game;
}

function placeOrbs(game, specs) {
  for (const s of specs) {
    game.orbs.push({
      kind: s.kind || 'drifter', colour: s.colour,
      x: s.x, y: s.y, vx: s.vx || 0, vy: s.vy || 0, r: s.r || 14,
      age: 0.4, state: 0, stateTimer: s.stateTimer ?? 1, orbitX: s.x, orbitY: s.y, orbitR: 70,
      nearMissed: false, split: false,
    });
  }
}

// Wave 4, dramatic mid-arena moment: Nova cyan catching a cyan orb just
// below the banner, magenta threats closing in from the sides.
// BANNER CLEAR ZONE (v2 fix): no orb may sit inside x 280–1000, y 210–340 —
// v1 had orbs covering "WAVE" and "THICKENS". The banner pill in render.js
// is the second layer of defence.
export function stageArena() {
  const game = baseGame(41);
  game.wave = 4;
  startWave(game, 4);
  game.score.score = 12840;
  game.score.combo = 17; game.score.bestCombo = 17; game.score.comboTimer = 3.1;
  game.score.catches = 42; game.score.nearMisses = 9; game.score.greedCatches = 4;
  game.player.x = 640; game.player.y = 440; game.player.polarity = 0; game.player.angle = -0.9;
  placeOrbs(game, [
    // Catch in progress, right at Nova's nose (cyan + magenta = GREED moment).
    { colour: 0, x: 700, y: 408, vx: -60, vy: 20, r: 16 },
    { colour: 1, x: 762, y: 452, vx: -50, vy: 30, kind: 'chaser', r: 15 },
    // Cyan orbs converging on Nova from below and the sides.
    { colour: 0, x: 560, y: 500, vx: 50, vy: -40 },
    { colour: 0, x: 790, y: 520, vx: -50, vy: -40 },
    { colour: 0, x: 480, y: 420, vx: 60, vy: -10 },
    { colour: 0, x: 830, y: 380, vx: -70, vy: 30 },
    // Magenta threats pressing in from the flanks and below.
    { colour: 1, x: 920, y: 470, vx: -70, vy: 10, kind: 'chaser' },
    { colour: 1, x: 380, y: 560, vx: 50, vy: -40, kind: 'spinner' },
    { colour: 1, x: 1020, y: 560, vx: -60, vy: -20, kind: 'drifter' },
    { colour: 1, x: 300, y: 460, vx: 60, vy: -20, kind: 'chaser' },
    { colour: 1, x: 1060, y: 400, vx: -60, vy: 20, kind: 'splitter', r: 22 },
    { colour: 1, x: 240, y: 620, vx: 40, vy: -30, kind: 'splitter', r: 22 },
    // Frame fillers outside the banner zone: top corners + lower edges.
    { colour: 0, x: 170, y: 170, vx: 30, vy: 30 },
    { colour: 1, x: 1110, y: 170, vx: -40, vy: 40, kind: 'drifter' },
    { colour: 0, x: 1090, y: 300, vx: -50, vy: 20 },
    { colour: 1, x: 180, y: 300, vx: 40, vy: -20, kind: 'spinner' },
    { colour: 0, x: 420, y: 640, vx: 30, vy: -30 },
    { colour: 0, x: 1020, y: 650, vx: -30, vy: -30 },
  ]);
  game.powerupDrops = [spawnPowerup(game.rng, 880, 610)];
  game.player.magnetTimer = 0;
  game.bannerTimer = 2.0;
  // v3: shards-left HUD reads 12 (wave 4 has 24 shards; the frame is mid-wave).
  // The greed ring shows around the cyan orb at (700,408) — a magenta orb
  // sits 76 px away, inside the greed window.
  game.shardsLeft = 12;
  return game;
}

// Boss wave 3: RUSTKING with HP bar and a telegraphed ring attack.
// v2: boss enlarged (r 52 -> 78, staging only — real-game collision uses
// the same field, so this also reads in the dossier as the staged boss)
// and dropped lower (y 210 -> 330) so the telegraph ring clears the HP
// bar header (y 104–154) and the "FLIP NOW!" pill lands in open space.
export function stageBoss() {
  const game = baseGame(42);
  game.wave = 3;
  startWave(game, 3);
  game.score.score = 8450;
  game.score.combo = 6; game.score.bestCombo = 9; game.score.comboTimer = 2.2;
  game.score.catches = 26; game.score.nearMisses = 5;
  game.boss = createBoss(3, game.rng);
  game.boss.hp = 18;
  game.boss.r = 78;
  game.boss.x = 640; game.boss.y = 330;
  game.boss.telegraph = { kind: 'ring', x: 640, y: 330, r: 165 };
  game.boss.telegraphTimer = 0.6;
  game.player.x = 980; game.player.y = 570; game.player.polarity = 1; game.player.angle = 2.6;
  placeOrbs(game, [
    // Ring-attack bullets mid-flight around the boss — diagonals + sides
    // only, so none of them crosses the HP bar header (y 104–154).
    { colour: 1, x: 790, y: 205, vx: 90, vy: 90, kind: 'bullet', r: 10 },
    { colour: 1, x: 790, y: 455, vx: 90, vy: -90, kind: 'bullet', r: 10 },
    { colour: 1, x: 490, y: 205, vx: -90, vy: 90, kind: 'bullet', r: 10 },
    { colour: 1, x: 490, y: 455, vx: -90, vy: -90, kind: 'bullet', r: 10 },
    { colour: 1, x: 850, y: 330, vx: 130, vy: 0, kind: 'bullet', r: 10 },
    { colour: 1, x: 430, y: 330, vx: -130, vy: 0, kind: 'bullet', r: 10 },
    // Catchables near Nova + threats pressing from the left.
    { colour: 1, x: 880, y: 470, vx: -40, vy: 30, kind: 'chaser' },
    { colour: 0, x: 1080, y: 470, vx: -30, vy: 20 },
    { colour: 1, x: 1080, y: 620, vx: -40, vy: -20, kind: 'drifter' },
    { colour: 0, x: 420, y: 560, vx: 40, vy: -30 },
    { colour: 1, x: 300, y: 420, vx: 50, vy: -20, kind: 'spinner' },
    { colour: 1, x: 240, y: 620, vx: 40, vy: -30, kind: 'splitter', r: 22 },
    { colour: 0, x: 180, y: 220, vx: 30, vy: 30 },
    { colour: 1, x: 1100, y: 240, vx: -40, vy: 30, kind: 'drifter' },
  ]);
  game.banner = 'WAVE 3 — RUSTKING AWAKENS';
  game.bannerTimer = 0; // keep the banner off: the telegraph label needs the space
  // v3: shards-left HUD reads 8 (wave 3 has 12 shards; the frame is mid-wave).
  game.shardsLeft = 8;
  return game;
}

// MAGNET active: same-colour orbs converging on a spiral, feat toast,
// power-up timers. v2: the orbs sit on an inward spiral with a tangential
// velocity component, so their trails curve into Nova instead of forming a
// static symmetric ring around her.
export function stagePowerup() {
  const game = baseGame(43);
  game.wave = 5;
  startWave(game, 5);
  game.score.score = 21480;
  game.score.combo = 24; game.score.bestCombo = 24; game.score.comboTimer = 3.6;
  game.score.catches = 61; game.score.nearMisses = 14; game.score.greedCatches = 6;
  game.player.x = 640; game.player.y = 360; game.player.polarity = 0;
  game.player.angle = -1.2;
  game.player.magnetTimer = 6.2;
  game.player.comboBoostTimer = 4.0;
  game.feats.unlocked = ['first-flip', 'first-dash', 'combo-4', 'combo-8', 'near-10'];
  game.feats.toasts = ['FEAT UNLOCKED: COMBO x8'];
  // Spiral: radius shrinks as the angle advances; velocity points inward
  // plus sideways, so each orb's trail bows toward Nova.
  const spiral = [];
  for (let i = 0; i < 8; i++) {
    const a = -0.6 + i * 0.85;
    const r = 230 - i * 16;
    const x = 640 + Math.cos(a) * r, y = 360 + Math.sin(a) * r * 0.85;
    const dx = 640 - x, dy = 360 - y;
    const d = Math.hypot(dx, dy) || 1;
    spiral.push({
      colour: 0, x: Math.round(x), y: Math.round(y),
      vx: Math.round((dx / d) * 110 + (-dy / d) * 70),
      vy: Math.round((dy / d) * 110 + (dx / d) * 70),
      r: i < 2 ? 16 : 14,
    });
  }
  placeOrbs(game, [
    ...spiral,
    // Magenta threats at the edges, closing in while the magnet runs.
    // v3: the (220,200) threat is a sniper 0.35 s from firing, so its dashed
    // red aim line to Nova is visible in the frame — the new telegraph.
    { colour: 1, x: 950, y: 200, vx: -50, vy: 50, kind: 'chaser' },
    { colour: 1, x: 330, y: 580, vx: 60, vy: -40, kind: 'spinner' },
    { colour: 1, x: 1080, y: 560, vx: -60, vy: -30, kind: 'drifter' },
    { colour: 1, x: 220, y: 200, vx: 0, vy: 0, kind: 'sniper', r: 14, stateTimer: 0.35 },
    { colour: 0, x: 1120, y: 380, vx: -60, vy: 10 },
    { colour: 0, x: 160, y: 480, vx: 50, vy: -20 },
  ]);
  game.powerupDrops = [spawnPowerup(game.rng, 820, 520)];
  game.bannerTimer = 0;
  // v3: shards-left HUD reads 10 (wave 5 has 26 shards; the frame is mid-wave).
  game.shardsLeft = 10;
  return game;
}

// Game over: final score, wave reached, stats, feats, instant-restart line.
export function stageGameOver() {
  const game = baseGame(44);
  game.wave = 7;
  startWave(game, 7);
  game.score.score = 31260;
  game.score.catches = 88; game.score.bestCombo = 21; game.score.nearMisses = 23;
  game.score.greedCatches = 7; game.score.bossesBeaten = 2; game.score.perfectWaves = 2;
  game.stats.deaths = 3;
  game.feats.unlocked = ['first-flip', 'first-dash', 'combo-4', 'combo-8', 'near-10', 'perfect-wave', 'boss-1', 'boss-2', 'score-10k', 'score-25k', 'survivor-5'];
  game.phase = 'gameover';
  game.deathReason = 'TOUCHED THE WRONG COLOUR';
  game.newBest = true;
  game.bestScore = 31260;
  return game;
}

export function stageShot(name) {
  if (name === 'arena') return stageArena();
  if (name === 'boss') return stageBoss();
  if (name === 'powerup') return stagePowerup();
  if (name === 'gameover') return stageGameOver();
  return null;
}
