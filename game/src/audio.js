// NOVA DRIFT — procedural WebAudio SFX. Every sound is a real oscillator
// started from a real game event (never a silent stub): the CDP probe counts
// oscillator starts per SFX name, so a missing call shows up immediately.
// SPDX-License-Identifier: MIT

export function createAudio() {
  return { ctx: null, muted: false, starts: {} };
}

// Lazily create the context on the first user gesture (browser autoplay rule).
export function ensureAudio(audio) {
  if (!audio.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
    } catch (e) { audio.ctx = null; }
  }
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}

function tone(audio, name, freq, dur, type, vol, slideTo) {
  const ctx = ensureAudio(audio);
  if (!ctx || audio.muted) return false;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
    audio.starts[name] = (audio.starts[name] || 0) + 1;
    return true;
  } catch (e) { return false; }
}

export function sfxFlip(audio) { tone(audio, 'flip', 620, 0.16, 'sawtooth', 0.14, 180); }
export function sfxCatch(audio, combo) {
  const step = Math.min(combo || 0, 12);
  tone(audio, 'catch', 520 + step * 42, 0.14, 'sine', 0.18, 880 + step * 42);
}
export function sfxHit(audio) { tone(audio, 'hit', 140, 0.3, 'square', 0.2, 55); }
export function sfxNearMiss(audio) { tone(audio, 'near-miss', 900, 0.12, 'triangle', 0.1, 1400); }
export function sfxWave(audio) {
  tone(audio, 'wave', 392, 0.14, 'triangle', 0.16);
  setTimeout(() => tone(audio, 'wave', 523, 0.14, 'triangle', 0.16), 110);
  setTimeout(() => tone(audio, 'wave', 659, 0.2, 'triangle', 0.16), 220);
}
export function sfxBoss(audio) {
  tone(audio, 'boss', 98, 0.5, 'sawtooth', 0.2, 65);
  setTimeout(() => tone(audio, 'boss', 98, 0.5, 'sawtooth', 0.18, 65), 350);
}
export function sfxGameOver(audio) {
  tone(audio, 'gameover', 330, 0.25, 'triangle', 0.18, 220);
  setTimeout(() => tone(audio, 'gameover', 247, 0.3, 'triangle', 0.18, 165), 200);
  setTimeout(() => tone(audio, 'gameover', 165, 0.5, 'triangle', 0.18, 82), 420);
}
export function sfxVictory(audio) {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(audio, 'victory', f, 0.25, 'triangle', 0.17), i * 130));
}
export function sfxPowerup(audio) { tone(audio, 'powerup', 740, 0.18, 'sine', 0.16, 1180); }
export function sfxDash(audio) { tone(audio, 'dash', 300, 0.12, 'sine', 0.12, 700); }
