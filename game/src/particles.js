// NOVA DRIFT — juice: bursts, trails, shockwave rings, floating score text.
// SPDX-License-Identifier: MIT

export function createParticles() {
  return { bursts: [], rings: [], floats: [], trail: [] };
}

export function spawnBurst(fx, x, y, colour, n) {
  for (let i = 0; i < (n ?? 14); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 220;
    fx.bursts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.4, max: 0.9, colour, r: 2 + Math.random() * 3 });
  }
}

export function spawnRing(fx, x, y, colour, maxR) {
  fx.rings.push({ x, y, r: 8, maxR: maxR ?? 170, colour, life: 0.45, max: 0.45 });
}

export function spawnFloat(fx, x, y, text, colour) {
  fx.floats.push({ x, y, text, colour, life: 1.0, max: 1.0 });
}

export function pushTrail(fx, x, y, colour) {
  fx.trail.push({ x, y, colour, life: 0.35, max: 0.35 });
  if (fx.trail.length > 60) fx.trail.shift();
}

export function updateParticles(fx, dt) {
  for (const b of fx.bursts) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.96; b.vy *= 0.96; b.life -= dt; }
  fx.bursts = fx.bursts.filter(b => b.life > 0);
  for (const r of fx.rings) { r.r += (r.maxR / r.max) * dt; r.life -= dt; }
  fx.rings = fx.rings.filter(r => r.life > 0);
  for (const f of fx.floats) { f.y -= 42 * dt; f.life -= dt; }
  fx.floats = fx.floats.filter(f => f.life > 0);
  for (const t of fx.trail) t.life -= dt;
  fx.trail = fx.trail.filter(t => t.life > 0);
}
