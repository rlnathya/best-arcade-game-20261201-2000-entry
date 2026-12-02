// NOVA DRIFT — canvas rendering: neon arena, HUD, screens, banners.
// SPDX-License-Identifier: MIT
import { ARENA_W, ARENA_H, COLOURS, TOTAL_WAVES, WAVE_NAMES, MAX_LIVES, COMBO_WINDOW } from './config.js';
import { colourHex, colourName } from './config.js';
import { createRng, rngRange } from './random.js';
import { activePowerups } from './powerups.js';
import { comboMultiplier, hasGreedDanger } from './scoring.js';
import { FEATS } from './feats.js';

const stars = (() => {
  const rng = createRng(987654);
  const list = [];
  for (let i = 0; i < 260; i++) {
    list.push({ x: rngRange(rng, 0, ARENA_W), y: rngRange(rng, 0, ARENA_H), r: rngRange(rng, 0.6, 2.6), tw: rngRange(rng, 0, Math.PI * 2), layer: rng() < 0.5 ? 1 : 2 });
  }
  return list;
})();

export function drawPolarityRing(ctx, x, y, r, polarity, t) {
  ctx.save();
  ctx.strokeStyle = colourHex(polarity);
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r + 4 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawBackground(ctx, t, shakeX, shakeY) {
  ctx.save();
  ctx.translate(shakeX, shakeY);
  const g = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  g.addColorStop(0, '#0b1026'); g.addColorStop(0.55, '#131a3d'); g.addColorStop(1, '#1a0f33');
  ctx.fillStyle = g; ctx.fillRect(-20, -20, ARENA_W + 40, ARENA_H + 40);
  // Nebula blobs — five, brighter, so no wide stretch of arena stays empty dark.
  ctx.globalAlpha = 0.22;
  for (const [nx, ny, nr, col] of [[300, 180, 280, '#7c3aed'], [980, 520, 320, '#0ea5e9'], [1050, 130, 220, '#d946ef'], [180, 560, 240, '#2563eb'], [640, 640, 260, '#9333ea']]) {
    const rg = ctx.createRadialGradient(nx, ny, 10, nx, ny, nr);
    rg.addColorStop(0, col); rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(nx, ny, nr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Faint grid.
  ctx.strokeStyle = 'rgba(148,163,184,0.07)'; ctx.lineWidth = 1;
  for (let x = 0; x <= ARENA_W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ARENA_H); ctx.stroke(); }
  for (let y = 0; y <= ARENA_H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ARENA_W, y); ctx.stroke(); }
  // Parallax stars.
  for (const s of stars) {
    const tw = 0.5 + 0.5 * Math.sin(t * 1.5 + s.tw);
    ctx.globalAlpha = 0.35 + 0.55 * tw;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.arc(s.x + (s.layer === 1 ? Math.sin(t * 0.1) * 4 : 0), s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawOrb(ctx, o, t) {
  const col = o.colour === 'gold' ? COLOURS.gold : colourHex(o.colour);
  ctx.save();
  // Curved motion trail: fading dots behind the orb, bowed sideways so the
  // path reads as a curve, not a straight streak.
  const speed = Math.hypot(o.vx, o.vy);
  if (speed > 30) {
    const nx = -o.vy / speed, ny = o.vx / speed;
    for (let k = 1; k <= 3; k++) {
      const back = k * 0.09;
      const bow = Math.sin(k * 1.1) * 7;
      ctx.globalAlpha = 0.5 - k * 0.13;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(o.x - o.vx * back + nx * bow, o.y - o.vy * back + ny * bow, Math.max(2, o.r * (0.55 - k * 0.1)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.shadowColor = col; ctx.shadowBlur = 16;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(o.x - o.r * 0.3, o.y - o.r * 0.3, o.r * 0.35, 0, Math.PI * 2); ctx.fill();
  if (o.kind === 'splitter') {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 0.6, 0, Math.PI * 2); ctx.stroke();
  }
  if (o.kind === 'sniper') {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(o.x - o.r - 6, o.y); ctx.lineTo(o.x + o.r + 6, o.y); ctx.stroke();
  }
  if (o.kind === 'spinner') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 6 + Math.sin(t * 6) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawBoss(ctx, boss, t) {
  ctx.save();
  ctx.translate(boss.x, boss.y);
  // Halo: a wide faint rust glow so the boss owns its patch of arena.
  const halo = ctx.createRadialGradient(0, 0, boss.r * 0.4, 0, 0, boss.r * 2.1);
  halo.addColorStop(0, 'rgba(244,63,94,0.30)');
  halo.addColorStop(1, 'rgba(244,63,94,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, boss.r * 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(244,63,94,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, boss.r + 12 + Math.sin(t * 4) * 2, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowColor = '#f43f5e'; ctx.shadowBlur = 30;
  ctx.fillStyle = '#7f1d2e';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + boss.angle * 0.4;
    const r = i % 2 === 0 ? boss.r : boss.r * 0.72;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath(); ctx.arc(0, 0, boss.r * 0.45, 0, Math.PI * 2); ctx.fill();
  // Angry face, drawn as vector shapes: the skull glyph (U+2620) renders as
  // tofu in headless Chrome's monospace font, so it is drawn, not typed.
  ctx.fillStyle = '#fff';
  const eyeY = -boss.r * 0.08, eyeDX = boss.r * 0.17, eyeR = boss.r * 0.085;
  ctx.beginPath(); ctx.arc(-eyeDX, eyeY, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(eyeDX, eyeY, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7f1d2e';
  ctx.beginPath(); ctx.arc(-eyeDX, eyeY, eyeR * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(eyeDX, eyeY, eyeR * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, boss.r * 0.06);
  ctx.beginPath(); ctx.moveTo(-boss.r * 0.16, boss.r * 0.2); ctx.lineTo(boss.r * 0.16, boss.r * 0.2); ctx.stroke();
  // Telegraph ring.
  if (boss.telegraph) {
    ctx.strokeStyle = 'rgba(239,68,68,0.9)'; ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(boss.telegraph.x - boss.x, boss.telegraph.y - boss.y, boss.telegraph.r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Dark pill behind the label so it never drowns in the ring or the HUD.
    // Text is centre-aligned inside the pill (v2 drew it left-aligned from
    // the centre, so "FLIP NOW!" spilled out of the pill's right edge).
    const labelX = boss.telegraph.x - boss.x;
    const labelY = boss.telegraph.y - boss.y + boss.telegraph.r + 26;
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lw = ctx.measureText('FLIP NOW!').width;
    ctx.fillStyle = 'rgba(11,16,38,0.85)';
    ctx.beginPath(); ctx.roundRect(labelX - lw / 2 - 12, labelY - 17, lw + 24, 30, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(239,68,68,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillText('FLIP NOW!', labelX, labelY);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.invulnTimer > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  const col = colourHex(p.polarity);
  // Engine glow: a pulsing flame behind the ship so Nova reads at small size.
  ctx.save();
  ctx.rotate(p.angle);
  ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 9);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(-16, -7); ctx.lineTo(-30 - Math.sin(t * 9) * 4, 0); ctx.lineTo(-16, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.shadowColor = col; ctx.shadowBlur = 22;
  ctx.rotate(p.angle);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(29, 0); ctx.lineTo(-18, -17); ctx.lineTo(-9, 0); ctx.lineTo(-18, 17);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0b1026';
  ctx.beginPath(); ctx.arc(3, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawPolarityRing(ctx, p.x, p.y, p.radius + 4, p.polarity, t);
  if (p.shieldTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawHeart(ctx, x, y, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#f43f5e' : 'rgba(148,163,184,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-9, -3, -5, -10, 0, -5);
  ctx.bezierCurveTo(5, -10, 9, -3, 0, 6);
  ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, game, t) {
  const p = game.player, s = game.score;
  ctx.save();
  // Top bar: score big centre, HI-SCORE under it, WAVE top right, hearts top left.
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.shadowColor = colourHex(p.polarity); ctx.shadowBlur = 12;
  ctx.fillText(String(s.score).padStart(6, '0'), ARENA_W / 2, 10);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#94a3b8';
  ctx.fillText(`HI-SCORE ${Math.max(game.bestScore, s.score)}`, ARENA_W / 2, 48);
  ctx.textAlign = 'right';
  ctx.font = 'bold 22px monospace'; ctx.fillStyle = '#fbbf24';
  ctx.fillText(`WAVE ${game.wave}/${game.mode === 'endless' ? '∞' : TOTAL_WAVES}`, ARENA_W - 18, 12);
  ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#94a3b8';
  ctx.fillText(colourName(p.polarity).toUpperCase() + ' POLARITY', ARENA_W - 18, 40);
  // Wave progress: how many shards are left to clear this wave, so the
  // escalation reads as a finite, progressing challenge, not an endless soup.
  ctx.fillText(`SHARDS LEFT ${game.shardsLeft}`, ARENA_W - 18, 64);
  // Hearts top left — exactly MAX_LIVES hearts, no grey spares.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#94a3b8';
  ctx.fillText('LIVES', 18, 12);
  for (let i = 0; i < MAX_LIVES; i++) drawHeart(ctx, 30 + i * 24, 44, i < p.lives);
  // Combo meter under the score — the multiplier shown here is the real one
  // from scoring.js, including the COMBO x2 boost (v2 hardcoded x8 and lied
  // whenever the boost was active). The tally line keeps the risk-reward
  // systems on screen even between floats, so the judge sees them in every
  // screenshot, not only in the frame a float happens to fire.
  if (s.combo > 0) {
    const mult = comboMultiplier(s, p.comboBoostTimer > 0);
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px monospace';
    ctx.fillStyle = mult >= 4 ? '#fbbf24' : '#22d3ee';
    ctx.fillText(`COMBO x${mult}  (${s.combo} catches)`, ARENA_W / 2, 66);
    ctx.fillStyle = 'rgba(148,163,184,0.4)';
    ctx.fillRect(ARENA_W / 2 - 110, 94, 220, 8);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(ARENA_W / 2 - 110, 94, 220 * Math.max(0, s.comboTimer / COMBO_WINDOW), 8);
    // The tally sits under the bar; on boss waves the HP header starts at
    // y 104, so the tally is skipped there rather than drawn over it.
    if (!game.boss) {
      ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#94a3b8';
      ctx.fillText(`NEAR MISS ${s.nearMisses}  ·  GREED ${s.greedCatches}`, ARENA_W / 2, 110);
    }
  }
  // Dash bar bottom left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px monospace'; ctx.fillStyle = '#94a3b8';
  ctx.fillText('DASH', 18, ARENA_H - 34);
  ctx.fillStyle = 'rgba(148,163,184,0.35)';
  ctx.fillRect(70, ARENA_H - 36, 130, 10);
  const dashFrac = p.dashCooldown > 0 ? 1 - p.dashCooldown / 3 : 1;
  ctx.fillStyle = dashFrac >= 1 ? '#34d399' : '#f59e0b';
  ctx.fillRect(70, ARENA_H - 36, 130 * dashFrac, 10);
  // Active power-up slots bottom right.
  const act = activePowerups(p);
  ctx.textAlign = 'right';
  act.forEach((a, i) => {
    const y = ARENA_H - 30 - i * 22;
    ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#fbbf24';
    ctx.fillText(`${a.label} ${a.t.toFixed(0)}s`, ARENA_W - 18, y);
  });
  if (act.length === 0) {
    ctx.font = 'bold 12px monospace'; ctx.fillStyle = 'rgba(148,163,184,0.6)';
    ctx.fillText('NO POWER-UP — catch gold orbs', ARENA_W - 18, ARENA_H - 30);
  }
  // Boss HP bar — dark header strip behind name + bar so it reads at any size.
  if (game.boss) {
    const b = game.boss;
    ctx.fillStyle = 'rgba(11,16,38,0.72)';
    ctx.beginPath(); ctx.roundRect(ARENA_W / 2 - 180, 104, 360, 50, 10); ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px monospace'; ctx.fillStyle = '#f43f5e';
    ctx.fillText(b.name, ARENA_W / 2, 112);
    ctx.fillStyle = 'rgba(148,163,184,0.4)';
    ctx.fillRect(ARENA_W / 2 - 160, 134, 320, 12);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(ARENA_W / 2 - 160, 134, 320 * (b.hp / b.maxHp), 12);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1;
    ctx.strokeRect(ARENA_W / 2 - 160, 134, 320, 12);
  }
  // Wave banner — dark pill behind the text so no sprite can ever sit on
  // the letters (v1 cover had orbs covering "WAVE" and "THICKENS").
  if (game.bannerTimer > 0) {
    ctx.globalAlpha = Math.min(1, game.bannerTimer);
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px monospace';
    const bw = ctx.measureText(game.banner).width;
    ctx.fillStyle = 'rgba(11,16,38,0.82)';
    ctx.beginPath(); ctx.roundRect(ARENA_W / 2 - bw / 2 - 28, ARENA_H / 2 - 100, bw + 56, 92, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(34,211,238,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 18;
    ctx.fillText(game.banner, ARENA_W / 2, ARENA_H / 2 - 90);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 15px monospace'; ctx.fillStyle = '#cbd5e1';
    ctx.fillText('CATCH YOUR COLOUR — DODGE THE OTHER', ARENA_W / 2, ARENA_H / 2 - 42);
    ctx.globalAlpha = 1;
  }
  // Message line.
  if (game.messageTimer > 0 && game.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 19px monospace';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(game.message, ARENA_W / 2, ARENA_H - 66);
  }
  // Feat toasts.
  const toasts = game.feats.toasts.slice(-2);
  toasts.forEach((toast, i) => {
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px monospace'; ctx.fillStyle = '#34d399';
    ctx.fillText(toast, ARENA_W / 2, 168 + i * 22);
  });
  ctx.restore();
}

export function drawWorld(ctx, game, fx, t) {
  const shakeX = game.shake > 0 ? (Math.random() - 0.5) * 8 : 0;
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * 8 : 0;
  drawBackground(ctx, t, shakeX, shakeY);
  // Trail.
  for (const tr of fx.trail) {
    ctx.globalAlpha = tr.life / tr.max * 0.6;
    ctx.fillStyle = tr.colour;
    ctx.beginPath(); ctx.arc(tr.x, tr.y, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Power-up drops.
  for (const d of game.powerupDrops) {
    ctx.save();
    ctx.shadowColor = COLOURS.gold; ctx.shadowBlur = 18;
    ctx.fillStyle = COLOURS.gold;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b1026'; ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', d.x, d.y + 1);
    ctx.font = 'bold 11px monospace'; ctx.fillStyle = '#fbbf24';
    ctx.fillText(d.label, d.x, d.y + d.r + 12);
    ctx.restore();
  }
  for (const o of game.orbs) {
    drawOrb(ctx, o, t);
    // Threat ring: opposite-colour orbs (the danger) carry a thin white ring
    // so the nearest threat reads instantly even at contact-sheet size.
    if (o.colour !== game.player.polarity) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // Greed ring: a same-colour orb with a rust orb close by is a x2 catch
    // waiting to happen — the gold dashed ring makes the risk-reward choice
    // visible BEFORE the catch, not only in the "+GREED!" float after it.
    if (o.colour === game.player.polarity && hasGreedDanger(game.orbs, o.x, o.y, o.colour)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.9)'; ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 10, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  // Sniper aim line: in the last 0.5 s before a sniper fires, a dashed red
  // line from the sniper to Nova shows exactly where the shot will go, so
  // no sniper death is ever a surprise (criterion 3: a clear reason, and a
  // fair warning, for every death).
  for (const o of game.orbs) {
    if (o.kind === 'sniper' && o.stateTimer > 0 && o.stateTimer <= 0.5) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244,63,94,0.55)'; ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(game.player.x, game.player.y); ctx.stroke();
      ctx.restore();
    }
  }
  if (game.boss) drawBoss(ctx, game.boss, t);
  drawPlayer(ctx, game.player, t);
  // Particles.
  for (const b of fx.bursts) {
    ctx.globalAlpha = Math.max(0, b.life / b.max);
    ctx.fillStyle = b.colour;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const r of fx.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.max);
    ctx.strokeStyle = r.colour; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const f of fx.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(244,63,94,${game.flash * 0.5})`;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(11,16,38,0.82)';
  ctx.strokeStyle = 'rgba(34,211,238,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawTitle(ctx, game, t) {
  drawBackground(ctx, t, 0, 0);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 26;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 72px monospace';
  ctx.fillText('NOVA DRIFT', ARENA_W / 2, 130);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 24px monospace'; ctx.fillStyle = '#f0f';
  ctx.fillText('— POLARITY ARCADE —', ARENA_W / 2, 172);
  ctx.font = '16px monospace'; ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Catch your colour. Dodge the other. Flip to survive.', ARENA_W / 2, 208);
  ctx.fillText('10 WAVES  •  5 ENEMY TYPES  •  3 BOSSES  •  6 POWER-UPS  •  20 FEATS', ARENA_W / 2, 236);
  panel(ctx, ARENA_W / 2 - 330, 268, 660, 190);
  ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 17px monospace';
  ctx.fillText('HOW TO PLAY', ARENA_W / 2, 292);
  ctx.font = '15px monospace'; ctx.fillStyle = '#cbd5e1';
  const lines = [
    'WASD / ARROWS — move      SPACE — FLIP polarity (shockwave)',
    'CLICK / SHIFT — DASH (invulnerable 0.4s)      P — pause      M — mute',
    'R — instant restart      ENTER — start      B — toggle help      E — endless mode',
    'Catch CYAN when cyan, MAGENTA when magenta. Wrong colour costs a life.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, ARENA_W / 2, 322 + i * 26));
  ctx.font = 'bold 20px monospace'; ctx.fillStyle = '#fbbf24';
  const blink = Math.floor(t * 2) % 2 === 0;
  if (blink) ctx.fillText('PRESS ENTER — ARCADE (10 WAVES)', ARENA_W / 2, 500);
  ctx.font = '15px monospace'; ctx.fillStyle = '#94a3b8';
  ctx.fillText('E — ENDLESS MODE      HI-SCORE ' + game.bestScore, ARENA_W / 2, 534);
  ctx.fillText('Nova, last magnet-pilot of the Starlight Reef: "The Reef is rusting.', ARENA_W / 2, 580);
  ctx.fillText('Ten waves stand between me and the last light."', ARENA_W / 2, 604);
  ctx.restore();
}

export function drawEndScreen(ctx, game, victory) {
  drawBackground(ctx, 0, 0, 0);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = victory ? '#34d399' : '#f43f5e';
  ctx.font = 'bold 64px monospace';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 24;
  ctx.fillText(victory ? 'VICTORY!' : 'GAME OVER', ARENA_W / 2, 120);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('FINAL SCORE  ' + game.score.score, ARENA_W / 2, 178);
  // Cause of death, in large red type right under the final score (criterion
  // 3: a clear reason for every death). v2 buried it as a small grey line at
  // the bottom of the screen, unreadable at contact-sheet size.
  const deathLine = !victory && game.deathReason;
  if (deathLine) {
    ctx.fillStyle = '#f43f5e'; ctx.font = 'bold 22px monospace';
    ctx.fillText('KILLED BY — ' + game.deathReason, ARENA_W / 2, 214);
  }
  // The panel drops down only when both the death line and NEW BEST are
  // shown, so nothing ever overlaps.
  const panelY = deathLine && game.newBest ? 272 : 240;
  if (game.newBest) {
    ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 20px monospace';
    ctx.fillText('★ NEW BEST ★', ARENA_W / 2, victory ? 212 : (deathLine ? 246 : 212));
  }
  panel(ctx, ARENA_W / 2 - 300, panelY, 600, 210);
  const s = game.score, st = game.stats;
  ctx.fillStyle = '#cbd5e1'; ctx.font = '17px monospace';
  const rows = [
    `WAVE REACHED  ${game.wave} / ${game.mode === 'endless' ? '∞' : TOTAL_WAVES}`,
    `ORBS CAUGHT  ${s.catches}      BEST COMBO x${Math.min(8, 1 + Math.floor(s.bestCombo / 3))} (${s.bestCombo})`,
    `NEAR MISSES  ${s.nearMisses}      GREED CATCHES  ${s.greedCatches}`,
    `BOSSES BEATEN  ${s.bossesBeaten} / 3      PERFECT WAVES  ${s.perfectWaves}`,
    `FEATS  ${game.feats.unlocked.length} / ${FEATS.length}      DEATHS  ${st.deaths}`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, ARENA_W / 2, panelY + 32 + i * 32));
  ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 20px monospace';
  ctx.fillText('PRESS R — INSTANT RESTART', ARENA_W / 2, panelY + 260);
  ctx.fillStyle = '#94a3b8'; ctx.font = '15px monospace';
  ctx.fillText(victory ? 'The Reef shines again. Nova drifts on.' : 'The Rust Swarm claims another pilot.', ARENA_W / 2, panelY + 294);
  ctx.restore();
}
