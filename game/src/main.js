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
if (shotName) {
  const staged = stageShot(shotName);
  if (staged) {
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
