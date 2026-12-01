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
      age: 0.4, state: 0, stateTimer: 1, orbitX: s.x, orbitY: s.y, orbitR: 70,
      nearMissed: false, split: false,
    });
  }
}

// Wave 4, dramatic mid-arena moment: Nova cyan catching a cyan orb, three
// magenta threats close by, combo x6, banner up.
export function stageArena() {
  const game = baseGame(41);
  game.wave = 4;
  startWave(game, 4);
  game.score.score = 12840;
  game.score.combo = 17; game.score.bestCombo = 17; game.score.comboTimer = 3.1;
  game.score.catches = 42; game.score.nearMisses = 9; game.score.greedCatches = 4;
  game.player.x = 640; game.player.y = 380; game.player.polarity = 0; game.player.angle = -0.4;
  placeOrbs(game, [
    { colour: 0, x: 700, y: 350, vx: -40, vy: 20 },
    { colour: 0, x: 520, y: 300, vx: 30, vy: 40 },
    { colour: 0, x: 800, y: 480, vx: -30, vy: -30 },
    { colour: 1, x: 760, y: 300, vx: -50, vy: 30, kind: 'chaser' },
    { colour: 1, x: 560, y: 470, vx: 40, vy: -40, kind: 'spinner' },
    { colour: 1, x: 880, y: 380, vx: -60, vy: 0, kind: 'drifter' },
    { colour: 0, x: 420, y: 520, vx: 20, vy: -30 },
    { colour: 1, x: 330, y: 260, vx: 50, vy: 50, kind: 'splitter', r: 22 },
  ]);
  game.player.magnetTimer = 0;
  game.bannerTimer = 2.0;
  return game;
}

// Boss wave 3: RUSTKING with HP bar and a telegraphed ring attack.
export function stageBoss() {
  const game = baseGame(42);
  game.wave = 3;
  startWave(game, 3);
  game.score.score = 8450;
  game.score.combo = 6; game.score.bestCombo = 9; game.score.comboTimer = 2.2;
  game.score.catches = 26; game.score.nearMisses = 5;
  game.boss = createBoss(3, game.rng);
  game.boss.hp = 18;
  game.boss.x = 640; game.boss.y = 210;
  game.boss.telegraph = { kind: 'ring', x: 640, y: 210, r: 150 };
  game.boss.telegraphTimer = 0.6;
  game.player.x = 960; game.player.y = 520; game.player.polarity = 1; game.player.angle = 2.4;
  placeOrbs(game, [
    { colour: 1, x: 880, y: 430, vx: -40, vy: 30, kind: 'chaser' },
    { colour: 0, x: 1020, y: 430, vx: -30, vy: 20 },
    { colour: 1, x: 720, y: 480, vx: 30, vy: -20, kind: 'drifter' },
    { colour: 0, x: 480, y: 360, vx: 40, vy: 10 },
  ]);
  game.banner = 'WAVE 3 — RUSTKING AWAKENS';
  game.bannerTimer = 0; // keep the banner off: the telegraph label needs the space
  return game;
}

// MAGNET active: same-colour orbs converging, feat toast, power-up timer.
export function stagePowerup() {
  const game = baseGame(43);
  game.wave = 5;
  startWave(game, 5);
  game.score.score = 21480;
  game.score.combo = 24; game.score.bestCombo = 24; game.score.comboTimer = 3.6;
  game.score.catches = 61; game.score.nearMisses = 14; game.score.greedCatches = 6;
  game.player.x = 640; game.player.y = 360; game.player.polarity = 0;
  game.player.magnetTimer = 6.2;
  game.player.comboBoostTimer = 4.0;
  game.feats.unlocked = ['first-flip', 'first-dash', 'combo-4', 'combo-8', 'near-10'];
  game.feats.toasts = ['FEAT UNLOCKED: COMBO x8'];
  placeOrbs(game, [
    { colour: 0, x: 540, y: 280, vx: 90, vy: 70 },
    { colour: 0, x: 760, y: 300, vx: -90, vy: 60 },
    { colour: 0, x: 560, y: 460, vx: 80, vy: -70 },
    { colour: 0, x: 780, y: 460, vx: -80, vy: -60 },
    { colour: 0, x: 640, y: 220, vx: 0, vy: 90 },
    { colour: 1, x: 900, y: 200, vx: -40, vy: 40, kind: 'chaser' },
    { colour: 1, x: 380, y: 540, vx: 50, vy: -30, kind: 'spinner' },
  ]);
  game.powerupDrops = [spawnPowerup(game.rng, 820, 520)];
  game.bannerTimer = 0;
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
