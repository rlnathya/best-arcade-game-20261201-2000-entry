// NOVA DRIFT — scoring: combo multiplier, catch points, near-miss, greed zone.
// SPDX-License-Identifier: MIT
import { COMBO_MAX, COMBO_WINDOW, SCORE, NEAR_MISS_DIST, GREED_DIST } from './config.js';

export function createScoreState() {
  return {
    score: 0,
    combo: 0,            // consecutive catches in the window
    comboTimer: 0,       // seconds left in the combo window
    bestCombo: 0,
    catches: 0,
    nearMisses: 0,
    greedCatches: 0,
    perfectWaves: 0,
    bossesBeaten: 0,
  };
}

export function comboMultiplier(state, comboBoost) {
  const steps = Math.floor(state.combo / 3);
  let mult = 1 + steps;
  if (comboBoost) mult *= 2;
  return Math.min(mult, COMBO_MAX * (comboBoost ? 2 : 1));
}

// A same-colour catch. `nearDanger` = an opposite-colour orb within GREED_DIST.
export function scoreCatch(state, nearDanger, comboBoost) {
  const mult = comboMultiplier(state, comboBoost);
  let points = SCORE.catchBase * mult;
  let greed = false;
  if (nearDanger) { points *= 2; greed = true; state.greedCatches++; }
  state.score += points;
  state.combo++;
  state.comboTimer = COMBO_WINDOW;
  state.catches++;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
  return { points, mult, greed };
}

export function scoreNearMiss(state) {
  state.score += SCORE.nearMiss;
  state.nearMisses++;
  return SCORE.nearMiss;
}

export function scoreWaveClear(state, wave, perfect) {
  let bonus = SCORE.waveClearPerWave * wave;
  if (perfect) { bonus += SCORE.perfectWave; state.perfectWaves++; }
  state.score += bonus;
  return bonus;
}

export function scoreBoss(state, bossIndex) {
  const bonus = SCORE.bossPerBoss * bossIndex;
  state.score += bonus;
  state.bossesBeaten++;
  return bonus;
}

export function scoreVictory(state) {
  state.score += SCORE.victory;
  return SCORE.victory;
}

export function resetCombo(state) {
  state.combo = 0;
  state.comboTimer = 0;
}

export function tickCombo(state, dt) {
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) resetCombo(state);
  }
}

export function isNearMiss(player, orb) {
  const dx = orb.x - player.x, dy = orb.y - player.y;
  const d = Math.hypot(dx, dy);
  return d > PLAYER_HIT_DIST(player, orb) && d < PLAYER_HIT_DIST(player, orb) + NEAR_MISS_DIST + 40;
}

export function PLAYER_HIT_DIST(player, orb) {
  return (player.radius ?? 18) + (orb.r ?? 14);
}

export function hasGreedDanger(orbs, x, y, colour) {
  for (const o of orbs) {
    if (o.colour === colour) continue;
    if (Math.hypot(o.x - x, o.y - y) < GREED_DIST + 30) return true;
  }
  return false;
}
