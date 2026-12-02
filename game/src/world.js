// NOVA DRIFT — world: the game state, wave engine, collisions, win/lose.
// Pure logic (no DOM): the Node harness and the browser loop both drive it.
// SPDX-License-Identifier: MIT
import {
  ARENA_W, ARENA_H, TOTAL_WAVES, WAVE_NAMES, WAVE_PLAN, BOSS_WAVES,
  NEAR_MISS_DIST,
} from './config.js';
import { createRng, rngRange } from './random.js';
import { createPlayer, updatePlayer, flipPolarity, tryDash, flipShockwave, isInvulnerable, hasShield } from './player.js';
import { spawnOrb, updateEnemy, splitOrb, isOffArena } from './enemy.js';
import { createBoss, updateBoss, damageBoss } from './boss.js';
import { spawnPowerup, applyPowerup } from './powerups.js';
import { createScoreState, scoreCatch, scoreNearMiss, scoreWaveClear, scoreBoss, scoreVictory, resetCombo, tickCombo, hasGreedDanger, PLAYER_HIT_DIST } from './scoring.js';
import { createFeatState, checkFeats } from './feats.js';

export function createGame(seed, mode) {
  const rng = createRng(seed ?? 1234);
  return {
    seed: seed ?? 1234,
    mode: mode ?? 'arcade',   // 'arcade' | 'endless'
    phase: 'title',            // title | playing | paused | gameover | victory
    rng,
    player: createPlayer(),
    score: createScoreState(),
    feats: createFeatState(),
    stats: { deaths: 0, powerups: 0, livesGained: 0, magnetCatches: 0, noFlipWaveClears: 0, time: 0, flipsThisWave: 0 },
    wave: 0,
    waveName: '',
    orbs: [],
    powerupDrops: [],
    boss: null,
    bossIndex: 0,
    spawnTimer: 0,
    spawnedThisWave: 0,
    surgeDone: false,          // mid-wave fan surge fired yet this wave?
    wavePerfect: true,
    banner: '',
    bannerTimer: 0,
    message: '',
    messageTimer: 0,
    shake: 0,
    flash: 0,
    hitStop: 0,            // freeze-frame seconds after a hit (feel, not a pause)
    shardsLeft: 0,         // shards still to clear this wave (spawn queue + live)
    deathReason: '',
    newBest: false,
    bestScore: 0,
    events: [],                // [{ type, ... }] drained by the renderer/audio each frame
  };
}

export function startRun(game) {
  game.phase = 'playing';
  game.wave = 0;
  game.score = createScoreState();
  game.feats = createFeatState();
  game.stats = { deaths: 0, powerups: 0, livesGained: 0, magnetCatches: 0, noFlipWaveClears: 0, time: 0, flipsThisWave: 0 };
  game.player = createPlayer();
  game.orbs = [];
  game.powerupDrops = [];
  game.boss = null;
  game.bossIndex = 0;
  startWave(game, 1);
}

export function startWave(game, n) {
  game.wave = n;
  game.waveName = WAVE_NAMES[(n - 1) % TOTAL_WAVES];
  game.spawnedThisWave = 0;
  game.surgeDone = false;
  game.spawnTimer = 0.6;
  game.wavePerfect = true;
  game.stats.flipsThisWave = 0;
  game.shardsLeft = wavePlanFor(game).shards;
  game.banner = `WAVE ${n} — ${game.waveName}`;
  game.bannerTimer = 2.2;
  game.orbs = [];
  game.powerupDrops = [];
  const bossName = BOSS_WAVES[n];
  if (bossName) {
    game.boss = createBoss(n, game.rng);
    game.bossIndex++;
    game.message = `${bossName} IS COMING — FLIP FAST, FLY FASTER`;
    game.messageTimer = 3.0;
    game.events.push({ type: 'boss' });
  } else {
    game.boss = null;
  }
  game.events.push({ type: 'wave', wave: n });
}

function wavePlanFor(game) {
  const idx = (game.wave - 1) % TOTAL_WAVES;
  const base = WAVE_PLAN[idx];
  const endlessBoost = game.mode === 'endless' ? Math.floor((game.wave - 1) / TOTAL_WAVES) : 0;
  return {
    shards: base.shards + endlessBoost * 4,
    interval: Math.max(0.5, base.interval - endlessBoost * 0.06),
    speed: base.speed + endlessBoost * 10,
    types: base.types,
  };
}

export function doFlip(game) {
  if (game.phase !== 'playing') return;
  const p = game.player;
  if (flipPolarity(p) === null) return; // still cooling down from the last flip
  game.stats.flipsThisWave++;
  const pushed = flipShockwave(p, game.orbs);
  // Splitters caught in the shockwave burst apart.
  const kids = [];
  for (const o of game.orbs) {
    if (o.kind === 'splitter' && o.colour !== p.polarity) {
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < 170) { o.dead = true; kids.push(...splitOrb(o, game.rng)); }
    }
  }
  game.orbs = game.orbs.filter(o => !o.dead).concat(kids);
  if (game.boss) {
    const d = Math.hypot(game.boss.x - p.x, game.boss.y - p.y);
    if (d < 260) {
      if (damageBoss(game.boss, 5)) bossDefeated(game);
      game.events.push({ type: 'boss-hit' });
    }
  }
  game.events.push({ type: 'flip', pushed });
}

export function doDash(game) {
  if (game.phase !== 'playing') return;
  if (tryDash(game.player)) game.events.push({ type: 'dash' });
}

function bossDefeated(game) {
  const bonus = scoreBoss(game.score, game.bossIndex);
  game.hitStop = 0.06; // freeze-frame on the kill so the explosion lands
  game.message = `${game.boss.name} DESTROYED — +${bonus}`;
  game.messageTimer = 2.5;
  game.events.push({ type: 'boss-down', name: game.boss.name, bonus });
  game.boss = null;
  checkFeats(game);
}

function clearWave(game) {
  const perfect = game.wavePerfect;
  const bonus = scoreWaveClear(game.score, game.wave, perfect);
  if (game.stats.flipsThisWave === 0) game.stats.noFlipWaveClears++;
  game.message = perfect
    ? `WAVE CLEAR — PERFECT +${bonus}`
    : `WAVE CLEAR +${bonus}`;
  game.messageTimer = 2.0;
  game.events.push({ type: 'wave-clear', wave: game.wave, bonus, perfect });
  checkFeats(game);
  if (game.mode === 'arcade' && game.wave >= TOTAL_WAVES) {
    const vb = scoreVictory(game.score);
    game.phase = 'victory';
    game.message = `VICTORY — THE REEF SHINES AGAIN +${vb}`;
    game.events.push({ type: 'victory' });
    finishRun(game);
    return;
  }
  startWave(game, game.wave + 1);
}

function finishRun(game) {
  const best = Math.max(game.bestScore, game.score.score);
  game.newBest = game.score.score > game.bestScore && game.score.score > 0;
  game.bestScore = best;
  checkFeats(game);
}

function loseLife(game, reason) {
  const p = game.player;
  game.stats.deaths++;
  game.wavePerfect = false;
  resetCombo(game.score);
  game.deathReason = reason;
  game.shake = 0.5;
  game.flash = 0.35;
  if (hasShield(p)) {
    p.shieldTimer = 0;
    game.hitStop = 0.05;
    game.message = 'SHIELD ABSORBED THE HIT';
    game.messageTimer = 1.6;
    game.events.push({ type: 'shield-block' });
    return;
  }
  p.lives--;
  game.hitStop = 0.09; // brief freeze-frame: the hit has weight
  game.events.push({ type: 'hit', lives: p.lives, reason });
  if (p.lives <= 0) {
    game.phase = 'gameover';
    game.message = 'GAME OVER';
    game.events.push({ type: 'gameover' });
    finishRun(game);
    return;
  }
  p.invulnTimer = 1.6;
  game.message = reason;
  game.messageTimer = 1.4;
}

// Shards left to clear: everything still queued to spawn plus every live
// shard (boss/sniper bullets excluded — they are shots, not shards).
function updateShardsLeft(game) {
  const plan = wavePlanFor(game);
  const live = game.orbs.filter(o => o.kind !== 'bullet').length;
  game.shardsLeft = Math.max(0, plan.shards - game.spawnedThisWave) + live;
}

// One fixed step (dt seconds). `input` = { move:{x,y}, flip, dash } —
// flip/dash are edge-triggered booleans already consumed by the caller.
export function stepGame(game, input, dt) {
  if (game.phase !== 'playing') return;
  // Hit-stop: freeze the sim for a beat after an impact (rendering goes on,
  // so the frame reads as a punch, not a stall).
  if (game.hitStop > 0) { game.hitStop -= dt; return; }
  const p = game.player;
  const slow = p.slowTimer > 0 ? 0.5 : 1;
  const wdt = dt * slow;
  game.stats.time += dt;

  updatePlayer(p, input.move, dt);
  tickCombo(game.score, dt);

  // Spawn the wave's shards on a timer.
  const plan = wavePlanFor(game);
  if (game.spawnedThisWave < plan.shards) {
    game.spawnTimer -= wdt;
    if (game.spawnTimer <= 0) {
      game.spawnTimer = plan.interval * rngRange(game.rng, 0.85, 1.15);
      // Mid-wave surge (wave 4+): once per wave, at half the wave's shards,
      // a tight 3-orb fan drops in from the top instead of one shard. Same
      // total shard count, but the middle of the wave reads differently.
      if (game.wave >= 4 && !game.surgeDone && game.spawnedThisWave + 3 <= plan.shards
        && game.spawnedThisWave >= Math.ceil(plan.shards / 2)) {
        game.surgeDone = true;
        const cx = rngRange(game.rng, 200, ARENA_W - 200);
        for (let i = -1; i <= 1; i++) {
          game.orbs.push({
            kind: 'drifter', colour: game.rng() < 0.5 ? 0 : 1,
            x: cx + i * 70, y: -20,
            vx: i * 55, vy: plan.speed,
            r: 14, age: 0, state: 0, stateTimer: 1,
            orbitX: cx + i * 70, orbitY: -20, orbitR: 60, nearMissed: false,
          });
        }
        game.spawnedThisWave += 3;
      } else {
        game.orbs.push(spawnOrb(game.rng, plan, game.wave));
        game.spawnedThisWave++;
      }
    }
  }

  // Boss behaviour. Bosses shed catchable shards so the player always has
  // ammunition to damage them (a boss wave must never stalemate).
  if (game.boss) {
    game.bossAmmoTimer = (game.bossAmmoTimer ?? 2.0) - wdt;
    if (game.bossAmmoTimer <= 0) {
      game.bossAmmoTimer = 2.2;
      game.bossAmmoColour = 1 - (game.bossAmmoColour ?? 0);
      game.orbs.push({
        kind: 'drifter', colour: game.bossAmmoColour,
        x: rngRange(game.rng, 120, ARENA_W - 120), y: game.boss.y + 80,
        vx: rngRange(game.rng, -25, 25), vy: rngRange(game.rng, 60, 110), r: 13,
        age: 0, state: 0, stateTimer: 1, orbitX: 0, orbitY: 0, orbitR: 60, nearMissed: false,
      });
    }
    const result = updateBoss(game.boss, p, wdt, (o) => game.orbs.push(o), game.rng);
    if (result === 'dead') bossDefeated(game);
    // Touching the boss body hurts (it is Rust — opposite colour).
    if (game.boss) {
      const d = Math.hypot(game.boss.x - p.x, game.boss.y - p.y);
      if (d < game.boss.r + p.radius && !isInvulnerable(p)) {
        loseLife(game, 'SLAMMED BY THE BOSS');
        if (game.phase !== 'playing') return;
      }
    }
  }

  // Magnet: same-colour orbs curve toward Nova.
  for (const o of game.orbs) {
    if (p.magnetTimer > 0 && o.colour === p.polarity) {
      const dx = p.x - o.x, dy = p.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 300) { o.vx += (dx / d) * 500 * dt; o.vy += (dy / d) * 500 * dt; }
    }
  }

  // Enemy movement. Orbs expire (drifters 14 s, snipers 10 s) so a wave can
  // always clear even if the player never touches a parked enemy.
  const fresh = [];
  for (const o of game.orbs) {
    updateEnemy(o, p, wdt, (b) => fresh.push(b));
    const lifetime = o.kind === 'sniper' ? 10 : 14;
    if (o.age > lifetime) o.dead = true;
  }
  game.orbs.push(...fresh);

  // Power-up pickups.
  for (const drop of game.powerupDrops) {
    drop.age += dt;
    if (Math.hypot(drop.x - p.x, drop.y - p.y) < p.radius + drop.r) {
      drop.dead = true;
      const line = applyPowerup(game, drop.key);
      game.message = line;
      game.messageTimer = 2.0;
      game.events.push({ type: 'powerup', key: drop.key, line });
      checkFeats(game);
    }
  }
  game.powerupDrops = game.powerupDrops.filter(d => !d.dead && d.age < 12);

  // Collisions: catch your colour, dodge the other.
  const hitDist = (o) => PLAYER_HIT_DIST(p, o);
  for (const o of game.orbs) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (o.colour === p.polarity) {
      if (d < hitDist(o)) {
        o.dead = true;
        const danger = hasGreedDanger(game.orbs, o.x, o.y, o.colour);
        const res = scoreCatch(game.score, danger, p.comboBoostTimer > 0);
        if (p.magnetTimer > 0) game.stats.magnetCatches++;
        if (game.boss) {
          if (damageBoss(game.boss, 1)) bossDefeated(game);
        }
        game.events.push({ type: 'catch', points: res.points, mult: res.mult, greed: res.greed, x: o.x, y: o.y });
        if (game.rng() < 0.045) game.powerupDrops.push(spawnPowerup(game.rng));
        checkFeats(game);
      }
    } else {
      // Opposite colour: near miss, then the hit itself.
      if (!o.nearMissed && d < hitDist(o) + NEAR_MISS_DIST + 40 && d > hitDist(o)) {
        o.nearMissed = true;
        scoreNearMiss(game.score);
        game.events.push({ type: 'near-miss', x: o.x, y: o.y });
        checkFeats(game);
      }
      if (d < hitDist(o) && !isInvulnerable(p)) {
        o.dead = true;
        loseLife(game, o.kind === 'bullet' ? 'HIT BY A RUST SHOT' : 'TOUCHED THE WRONG COLOUR');
        if (game.phase !== 'playing') return;
      }
    }
  }
  game.orbs = game.orbs.filter(o => !o.dead && !isOffArena(o));
  updateShardsLeft(game);

  if (game.bannerTimer > 0) game.bannerTimer -= dt;
  if (game.messageTimer > 0) game.messageTimer -= dt;
  if (game.shake > 0) game.shake -= dt;
  if (game.flash > 0) game.flash -= dt;

  // Wave clear: everything spawned, nothing left, boss gone.
  if (game.spawnedThisWave >= plan.shards && game.orbs.length === 0 && !game.boss) {
    clearWave(game);
  }
}
