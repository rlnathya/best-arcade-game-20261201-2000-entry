// NOVA DRIFT — boot + fixed-step loop + screens + event wiring.
// SPDX-License-Identifier: MIT
import { ARENA_W, ARENA_H } from './config.js';
import { createGame, startRun, stepGame, doFlip, doDash } from './world.js';
import { createInput, bindInput, readMove, consumePressed } from './input.js';
import { drawWorld, drawHud, drawTitle, drawEndScreen } from './render.js';
import { createParticles, spawnBurst, spawnRing, spawnFloat, pushTrail, updateParticles } from './particles.js';
import { createAudio, ensureAudio, sfxFlip, sfxCatch, sfxHit, sfxNearMiss, sfxWave, sfxBoss, sfxGameOver, sfxVictory, sfxPowerup, sfxDash } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = ARENA_W;
canvas.height = ARENA_H;

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed') ?? '20261202');
const shotName = params.get('shot');

const game = createGame(seedParam, 'arcade');
const input = createInput();
const fx = createParticles();
const audio = createAudio();
let best = 0;
try { best = Number(localStorage.getItem('nova-drift-best') || '0'); } catch (e) { best = 0; }
game.bestScore = best;

let lastStatus = '';
function announce(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  statusEl.textContent = text;
}

function saveBest() {
  if (game.score.score > best) {
    best = game.score.score;
    try { localStorage.setItem('nova-drift-best', String(best)); } catch (e) { /* private mode */ }
    game.bestScore = best;
  }
}

// Drain one frame of game events into sound + particles.
function drainEvents() {
  for (const ev of game.events) {
    const p = game.player;
    if (ev.type === 'flip') {
      sfxFlip(audio);
      spawnRing(fx, p.x, p.y, p.polarity === 0 ? '#22d3ee' : '#f0f', 170);
    } else if (ev.type === 'catch') {
      sfxCatch(audio, game.score.combo);
      spawnBurst(fx, ev.x, ev.y, p.polarity === 0 ? '#22d3ee' : '#f0f', 10);
      spawnFloat(fx, ev.x, ev.y - 18, `+${ev.points}${ev.greed ? ' GREED!' : ''}`, '#f8fafc');
    } else if (ev.type === 'hit') {
      sfxHit(audio);
      spawnBurst(fx, p.x, p.y, '#f43f5e', 22);
      // The reason for the death, floating at the impact point — not only in
      // the message line — so the player sees WHY they died, in the moment.
      if (ev.reason) spawnFloat(fx, p.x, p.y - 44, ev.reason, '#f43f5e');
    } else if (ev.type === 'shield-block') {
      spawnFloat(fx, p.x, p.y - 44, 'SHIELD BLOCKED IT', '#38bdf8');
    } else if (ev.type === 'near-miss') {
      sfxNearMiss(audio);
      spawnFloat(fx, ev.x, ev.y - 18, '+25 NEAR MISS', '#fbbf24');
    } else if (ev.type === 'wave') {
      sfxWave(audio);
    } else if (ev.type === 'boss') {
      sfxBoss(audio);
    } else if (ev.type === 'gameover') {
      sfxGameOver(audio); saveBest();
    } else if (ev.type === 'victory') {
      sfxVictory(audio); saveBest();
    } else if (ev.type === 'powerup') {
      sfxPowerup(audio);
      spawnBurst(fx, p.x, p.y, '#fbbf24', 16);
    } else if (ev.type === 'dash') {
      sfxDash(audio);
      spawnRing(fx, p.x, p.y, '#34d399', 60);
    } else if (ev.type === 'boss-down') {
      spawnBurst(fx, p.x, p.y, '#fbbf24', 30);
      spawnFloat(fx, ARENA_W / 2, 200, `BOSS DOWN +${ev.bonus}`, '#fbbf24');
    }
  }
  game.events.length = 0;
}

function onAction(name) {
  ensureAudio(audio);
  if (name === 'flip') doFlip(game);
  else if (name === 'dash') doDash(game);
  else if (name === 'pause') {
    if (game.phase === 'playing') game.phase = 'paused';
    else if (game.phase === 'paused') game.phase = 'playing';
  } else if (name === 'mute') {
    audio.muted = !audio.muted;
    game.message = audio.muted ? 'SOUND OFF' : 'SOUND ON';
    game.messageTimer = 1.2;
  } else if (name === 'restart') {
    if (game.phase !== 'title') startRun(game);
  } else if (name === 'start') {
    if (game.phase === 'title') startRun(game);
    else if (game.phase === 'gameover' || game.phase === 'victory') startRun(game);
    else if (game.phase === 'paused') game.phase = 'playing';
  } else if (name === 'endless') {
    if (game.phase === 'title') { game.mode = 'endless'; startRun(game); }
  } else if (name === 'back') {
    if (game.phase === 'paused' || game.phase === 'gameover' || game.phase === 'victory') {
      game.phase = 'title';
    }
  } else if (name === 'help') {
    // B toggles the help overlay; the title screen already lists the keys.
    game.message = input.helpOpen ? 'WASD move · SPACE flip · CLICK dash · P pause · M mute · R restart' : '';
    game.messageTimer = input.helpOpen ? 4 : 0;
  }
}

bindInput(input, canvas, onAction);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / ARENA_W, window.innerHeight / ARENA_H);
  canvas.style.width = `${Math.floor(ARENA_W * scale)}px`;
  canvas.style.height = `${Math.floor(ARENA_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---- Screenshot staging mode: render one deterministic frame, then signal.
// Shot FX are seeded here (not in the game sim) so each staged frame carries
// the same juice a live frame has: shockwave rings, catch bursts, the Nova
// trail and floating score text. Nothing here touches game logic.
function seedShotFx(name, staged) {
  const p = staged.player;
  const col = p.polarity === 0 ? '#22d3ee' : '#f0f';
  if (name === 'arena') {
    // Flip shockwave frozen mid-bloom around Nova + a fresh catch burst.
    fx.rings.push({ x: p.x, y: p.y, r: 120, maxR: 170, colour: col, life: 0.45, max: 0.45 });
    spawnBurst(fx, 700, 408, '#22d3ee', 12);
    spawnBurst(fx, 762, 452, '#f0f', 8);
    fx.floats.push({ x: 700, y: 372, text: '+120 GREED!', colour: '#f8fafc', life: 1, max: 1 });
    // Nova's trail curving in from the lower left.
    for (let i = 1; i <= 10; i++) {
      fx.trail.push({ x: p.x - i * 16, y: p.y + i * 9 - Math.sin(i * 0.5) * 12, colour: col, life: 0.35, max: 0.35 });
    }
  } else if (name === 'boss') {
    fx.rings.push({ x: 640, y: 330, r: 165, maxR: 190, colour: '#ef4444', life: 0.45, max: 0.45 });
    spawnBurst(fx, 640, 330, '#f43f5e', 14);
    for (let i = 1; i <= 8; i++) {
      fx.trail.push({ x: p.x - i * 14, y: p.y - i * 6, colour: col, life: 0.35, max: 0.35 });
    }
  } else if (name === 'powerup') {
    // Spiral trail: dots winding into Nova along the orb spiral.
    for (let i = 0; i < 14; i++) {
      const a = -0.6 + i * 0.42;
      const r = 230 - i * 8;
      fx.trail.push({ x: 640 + Math.cos(a) * r, y: 360 + Math.sin(a) * r * 0.85, colour: '#22d3ee', life: 0.35, max: 0.35 });
    }
    spawnBurst(fx, 640, 360, '#22d3ee', 10);
    fx.rings.push({ x: p.x, y: p.y, r: 90, maxR: 170, colour: '#fbbf24', life: 0.45, max: 0.45 });
    // v3: the HUD combo is the real multiplier now (combo 24 -> x8, COMBO x2
    // boost -> x16, 10 x 16 = 160), so the staged float matches it.
    fx.floats.push({ x: 830, y: 300, text: '+160  COMBO x16', colour: '#fbbf24', life: 1, max: 1 });
  }
}

if (shotName) {
  const staged = stageShot(shotName);
  if (staged) {
    seedShotFx(shotName, staged);
    drawWorld(ctx, staged, fx, 1.2);
    if (staged.phase === 'gameover') drawEndScreen(ctx, staged, false);
    else drawHud(ctx, staged, 1.2);
    window.__shotReady = true;
    announce(`Screenshot staged: ${shotName}`);
  }
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game.phase === 'playing') {
      acc += dt;
      while (acc >= STEP) {
        stepGame(game, { move: readMove(input), flip: false, dash: false }, STEP);
        acc -= STEP;
      }
      const p = game.player;
      pushTrail(fx, p.x, p.y, p.polarity === 0 ? '#22d3ee' : '#f0f');
      drainEvents();
      updateParticles(fx, dt);
      drawWorld(ctx, game, fx, now / 1000);
      drawHud(ctx, game, now / 1000);
      announce(`Score ${game.score.score}. Wave ${game.wave} of 10. Lives ${p.lives}.`);
    } else if (game.phase === 'paused') {
      drawWorld(ctx, game, fx, now / 1000);
      drawHud(ctx, game, now / 1000);
      ctx.save();
      ctx.fillStyle = 'rgba(11,16,38,0.7)';
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 56px monospace';
      ctx.fillText('PAUSED', ARENA_W / 2, ARENA_H / 2 - 10);
      ctx.font = '18px monospace'; ctx.fillStyle = '#cbd5e1';
      ctx.fillText('P / ESC — resume      R — restart      Q — title', ARENA_W / 2, ARENA_H / 2 + 34);
      ctx.restore();
      drainEvents();
    } else if (game.phase === 'gameover') {
      drainEvents();
      drawEndScreen(ctx, game, false);
      announce(`Game over. Final score ${game.score.score}.`);
    } else if (game.phase === 'victory') {
      drainEvents();
      drawEndScreen(ctx, game, true);
      announce(`Victory. Final score ${game.score.score}.`);
    } else {
      drawTitle(ctx, game, now / 1000);
      announce('NOVA DRIFT title screen. Press Enter for Arcade, E for Endless.');
    }
    consumePressed(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Test hook: the CDP probe reads oscillator starts per SFX name.
window.__novaAudio = audio;
window.__novaGame = game;
window.__novaSfx = { sfxFlip, sfxCatch, sfxHit, sfxNearMiss, sfxWave, sfxBoss, sfxGameOver, sfxVictory, sfxPowerup, sfxDash };
