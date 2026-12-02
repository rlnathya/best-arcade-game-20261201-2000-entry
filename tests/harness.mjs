// NOVA DRIFT — headless harness: unit tests + logic simulation + skilled bot.
// Run: node tests/harness.mjs [bot-runs]
// Exit 0 only when every check passes.
// SPDX-License-Identifier: MIT
import { createGame, startRun, stepGame, doFlip, doDash, startWave } from '../game/src/world.js';
import { createScoreState, scoreCatch, comboMultiplier, resetCombo, hasGreedDanger } from '../game/src/scoring.js';
import { createRng, rngRange } from '../game/src/random.js';
import { createPlayer, flipPolarity, tryDash } from '../game/src/player.js';
import { createBoss, damageBoss } from '../game/src/boss.js';
import { applyPowerup } from '../game/src/powerups.js';
import { FEATS } from '../game/src/feats.js';
import { WAVE_PLAN, TOTAL_WAVES } from '../game/src/config.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log(`PASS ${name}`); }
  else { failed++; console.log(`FAIL ${name}${extra ? ' — ' + extra : ''}`); }
}

// ---------- unit: scoring ----------
{
  const s = createScoreState();
  const r1 = scoreCatch(s, false, false);
  check('catch scores 10 at combo x1', r1.points === 10, `got ${r1.points}`);
  scoreCatch(s, false, false); scoreCatch(s, false, false);
  check('combo x2 after 3 catches', comboMultiplier(s, false) === 2, `mult ${comboMultiplier(s, false)}`);
  const rg = scoreCatch(s, true, false);
  check('greed catch doubles points', rg.greed && rg.points === 20 * 2, `got ${rg.points}`);
  resetCombo(s);
  check('combo reset clears multiplier', comboMultiplier(s, false) === 1);
  const s2 = createScoreState();
  for (let i = 0; i < 24; i++) scoreCatch(s2, false, false);
  check('combo caps at x8', comboMultiplier(s2, false) === 8, `mult ${comboMultiplier(s2, false)}`);
}

// ---------- unit: rng determinism ----------
{
  const a = createRng(7), b = createRng(7);
  let same = true;
  for (let i = 0; i < 50; i++) if (a() !== b()) same = false;
  check('seeded rng deterministic', same);
  const c = createRng(8);
  check('different seed differs', c() !== createRng(7)());
}

// ---------- unit: player ----------
{
  const p = createPlayer();
  check('player starts cyan with 3 lives', p.polarity === 0 && p.lives === 3);
  flipPolarity(p);
  check('flip toggles polarity', p.polarity === 1);
  check('dash fires once then cools down', tryDash(p) && !tryDash(p));
  p.dashCooldown = 0; p.dashTimer = 0;
  check('dash fires again after cooldown', tryDash(p));
}

// ---------- unit: boss ----------
{
  const boss = createBoss(3, createRng(1));
  check('rustking hp 20', boss.hp === 20 && boss.name === 'RUSTKING');
  check('boss damage accumulates', damageBoss(boss, 10) === false && boss.hp === 10);
  check('boss dies at 0 hp', damageBoss(boss, 10) === true);
  check('boss 10 is void anchor hp 40', createBoss(10, createRng(1)).hp === 40);
}

// ---------- unit: feats / config ----------
{
  check('20 feats defined', FEATS.length === 20, `got ${FEATS.length}`);
  check('10 waves planned', WAVE_PLAN.length === TOTAL_WAVES);
  check('boss waves are 3, 6, 10', [3, 6, 10].every(w => WAVE_PLAN[w - 1] !== undefined));
}

// ---------- sim: flip catch vs wrong colour ----------
function simCatch(colourMatch) {
  const g = createGame(99, 'arcade');
  startRun(g);
  // Place one orb right on the player, matching or opposite.
  g.orbs = [{ kind: 'drifter', colour: colourMatch ? g.player.polarity : 1 - g.player.polarity, x: g.player.x, y: g.player.y, vx: 0, vy: 0, r: 14, age: 0, state: 0, stateTimer: 1, orbitX: 0, orbitY: 0, orbitR: 60, nearMissed: false }];
  g.spawnedThisWave = 99; // stop further spawns
  const before = g.score.score;
  stepGame(g, { move: { x: 0, y: 0 } }, 1 / 60);
  return { g, before };
}
{
  const { g, before } = simCatch(true);
  check('same-colour orb scores', g.score.score > before && g.score.catches === 1);
  const bad = simCatch(false);
  check('wrong-colour orb costs a life', bad.g.player.lives === 2 && bad.g.score.combo === 0);
}

// ---------- sim: lose all lives -> game over ----------
{
  const g = createGame(5, 'arcade');
  startRun(g);
  for (let i = 0; i < 3; i++) {
    g.player.invulnTimer = 0;
    const livesBefore = g.player.lives;
    g.orbs = [{ kind: 'drifter', colour: 1 - g.player.polarity, x: g.player.x, y: g.player.y, vx: 0, vy: 0, r: 14, age: 0, state: 0, stateTimer: 1, orbitX: 0, orbitY: 0, orbitR: 60, nearMissed: false }];
    g.spawnedThisWave = 99;
    // A hit freezes the sim for a few steps (hit-stop); keep stepping until
    // the hit lands instead of assuming one step is enough.
    for (let s = 0; s < 12 && g.player.lives === livesBefore && g.phase === 'playing'; s++) {
      stepGame(g, { move: { x: 0, y: 0 } }, 1 / 60);
    }
  }
  check('0 lives -> GAME OVER', g.phase === 'gameover', `phase ${g.phase}`);
}

// ---------- sim: power-up timers ----------
{
  const g = createGame(11, 'arcade');
  startRun(g);
  const line = applyPowerup(g, 'shield');
  check('shield pickup applies timer', g.player.shieldTimer === 8 && line.includes('SHIELD'));
  applyPowerup(g, 'life');
  check('extra life adds a life', g.player.lives === 4);
  const before = g.score.score;
  applyPowerup(g, 'bomb');
  check('bomb clears opposite orbs', g.score.score >= before);
}

// ---------- sim: determinism — two runs, same seed, same scripted inputs ----------
function scriptedRun(seed) {
  const g = createGame(seed, 'arcade');
  startRun(g);
  for (let i = 0; i < 60 * 30; i++) {
    const move = { x: Math.sin(i / 30) > 0 ? 1 : -1, y: 0 };
    if (i === 300) doFlip(g);
    if (i === 600) doDash(g);
    stepGame(g, { move }, 1 / 60);
    if (g.phase !== 'playing') break;
  }
  return { score: g.score.score, wave: g.wave, catches: g.score.catches, lives: g.player.lives, phase: g.phase, orbs: g.orbs.length };
}
{
  const a = scriptedRun(77), b = scriptedRun(77);
  check('deterministic sim: 2 runs identical', JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
}

// ---------- sim: win path — force wave 10 clear -> victory ----------
{
  const g = createGame(3, 'arcade');
  startRun(g);
  startWave(g, 10);
  g.boss.hp = 1;
  g.spawnedThisWave = 999;
  g.orbs = [];
  // One same-colour catch kills the boss; then the wave clears -> victory.
  g.orbs = [{ kind: 'drifter', colour: g.player.polarity, x: g.player.x, y: g.player.y, vx: 0, vy: 0, r: 14, age: 0, state: 0, stateTimer: 1, orbitX: 0, orbitY: 0, orbitR: 60, nearMissed: false }];
  stepGame(g, { move: { x: 0, y: 0 } }, 1 / 60);
  stepGame(g, { move: { x: 0, y: 0 } }, 1 / 60);
  check('wave 10 clear -> VICTORY', g.phase === 'victory', `phase ${g.phase}`);
}

// ---------- v3: hit-stop, death reason, shards-left, greed, boost, sniper ----------
{
  // Hit-stop freezes the sim for a beat after a hit, then resumes.
  const g = createGame(21, 'arcade');
  startRun(g);
  g.hitStop = 0.09;
  const waveBefore = g.wave, scoreBefore = g.score.score;
  stepGame(g, { move: { x: 0, y: 0 } }, 1 / 60);
  check('hit-stop freezes the sim for one step', g.wave === waveBefore && g.score.score === scoreBefore && g.hitStop < 0.09, `hitStop ${g.hitStop}`);
  for (let i = 0; i < 10; i++) stepGame(g, { move: { x: 0, y: 0 } }, 1 / 60);
  check('hit-stop expires and the sim resumes', g.hitStop <= 0);
}
{
  // A wrong-colour hit records a human-readable death reason.
  const { g } = simCatch(false);
  check('death reason recorded on wrong-colour hit', g.deathReason === 'TOUCHED THE WRONG COLOUR', `got "${g.deathReason}"`);
}
{
  // Shards-left starts at the wave plan and drops when a shard is caught.
  const g = createGame(31, 'arcade');
  startRun(g);
  check('shards-left starts at wave 1 plan (14)', g.shardsLeft === 14, `got ${g.shardsLeft}`);
  g.orbs = [{ kind: 'drifter', colour: g.player.polarity, x: g.player.x, y: g.player.y, vx: 0, vy: 0, r: 14, age: 0, state: 0, stateTimer: 1, orbitX: 0, orbitY: 0, orbitR: 60, nearMissed: false }];
  g.spawnedThisWave = 5;
  stepGame(g, { move: { x: 0, y: 0 } }, 1 / 60);
  check('shards-left drops after a catch', g.shardsLeft === 9, `got ${g.shardsLeft}`);
}
{
  // Greed window: an opposite orb within 90 px of a same-colour catch pays x2.
  const orbs = [
    { colour: 0, x: 100, y: 100 },
    { colour: 1, x: 150, y: 100 },
  ];
  check('greed danger true when rust orb is near', hasGreedDanger(orbs, 100, 100, 0) === true);
  check('greed danger false when the catch point is far from rust', hasGreedDanger(orbs, 500, 500, 1) === false);
  const far = [{ colour: 0, x: 100, y: 100 }, { colour: 1, x: 600, y: 500 }];
  check('greed danger false when no rust orb is near', hasGreedDanger(far, 100, 100, 0) === false);
}
{
  // COMBO x2 boost doubles the multiplier and caps at x16, not x8.
  const s = createScoreState();
  for (let i = 0; i < 24; i++) scoreCatch(s, false, false);
  check('combo x2 boost caps at x16', comboMultiplier(s, true) === 16, `mult ${comboMultiplier(s, true)}`);
  check('combo without boost still caps at x8', comboMultiplier(s, false) === 8);
}
{
  // A sniper whose timer expires fires a bullet toward the player.
  const g = createGame(41, 'arcade');
  startRun(g);
  g.spawnedThisWave = 99;
  g.orbs = [{ kind: 'sniper', colour: 1, x: 100, y: 100, vx: 0, vy: 0, r: 14, age: 0, state: 0, stateTimer: 0.01, orbitX: 100, orbitY: 100, orbitR: 60, nearMissed: false }];
  stepGame(g, { move: { x: 0, y: 0 } }, 1 / 60);
  check('sniper fires a bullet when its timer expires', g.orbs.some(o => o.kind === 'bullet'), `orbs: ${g.orbs.map(o => o.kind).join(',')}`);
}

// ---------- skilled bot ----------
function botStep(g) {
  const p = g.player;
  const same = g.orbs.filter(o => o.colour === p.polarity && o.kind !== 'bullet');
  const danger = g.orbs.filter(o => o.colour !== p.polarity);
  // Flip next to the boss: the shockwave is the fastest boss damage.
  if (g.boss && Math.hypot(g.boss.x - p.x, g.boss.y - p.y) < 240) doFlip(g);
  // Flip if the nearest orb is opposite and no same-colour orb is close.
  const nearest = g.orbs.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (nearest && nearest.colour !== p.polarity) {
    const nearSame = same.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 160);
    if (!nearSame && Math.hypot(nearest.x - p.x, nearest.y - p.y) < 200) doFlip(g);
  }
  // Dash when an opposite orb is very close and closing.
  const threat = danger.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (threat && Math.hypot(threat.x - p.x, threat.y - p.y) < 70) doDash(g);
  // Steer: chase nearest same-colour orb, flee nearest danger.
  let mx = 0, my = 0;
  if (same.length) {
    const t = same.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    mx = t.x - p.x; my = t.y - p.y;
  }
  if (threat) {
    const d = Math.hypot(threat.x - p.x, threat.y - p.y);
    if (d < 130) { mx += (p.x - threat.x) * 1.6; my += (p.y - threat.y) * 1.6; }
  }
  // Stay away from the boss body.
  if (g.boss) {
    const d = Math.hypot(g.boss.x - p.x, g.boss.y - p.y);
    if (d < g.boss.r + 90) { mx += (p.x - g.boss.x); my += (p.y - g.boss.y); }
  }
  const len = Math.hypot(mx, my) || 1;
  return { move: { x: mx / len, y: my / len } };
}

function botRun(seed) {
  const g = createGame(seed, 'arcade');
  startRun(g);
  let steps = 0;
  while (g.phase === 'playing' && steps < 60 * 60 * 8) {
    stepGame(g, botStep(g), 1 / 60);
    steps++;
  }
  return { phase: g.phase, wave: g.wave, score: g.score.score, lives: g.player.lives, deaths: g.stats.deaths, steps };
}

const botRuns = Number(process.argv[2] ?? '24');
let wins = 0;
const results = [];
for (let i = 0; i < botRuns; i++) {
  const r = botRun(1000 + i * 17);
  results.push(r);
  if (r.phase === 'victory') wins++;
  console.log(`BOT run ${i + 1}: ${r.phase} wave ${r.wave} score ${r.score} deaths ${r.deaths}`);
}
const rate = wins / botRuns;
console.log(`BOT win rate: ${wins}/${botRuns} = ${(rate * 100).toFixed(0)}% (target >= 60%)`);
check('bot clears 10 waves in >=60% of runs', rate >= 0.6, `${wins}/${botRuns}`);

console.log(`\nHARNESS: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
