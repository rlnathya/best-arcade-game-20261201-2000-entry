// NOVA DRIFT — browser E2E + screenshot driver over CDP (headless Chrome).
// Usage: node tests/cdp.mjs <base-url> <out-dir>
//  - captures the 4 ?shot= scenes as JPEG 1280x720
//  - plays the real game with dispatched keys/mouse, collects console errors
//  - probes every SFX for real oscillator starts (window.__novaAudio.starts)
// SPDX-License-Identifier: MIT
import { writeFileSync, mkdirSync } from 'node:fs';

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = list.find(t => t.type === 'page');
if (!page) throw new Error('no debuggable page found');
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const consoleErrors = [];
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const mid = ++id;
  pending.set(mid, { resolve, reject });
  ws.send(JSON.stringify({ id: mid, method, params }));
});
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('EXCEPTION: ' + JSON.stringify(msg.params.exceptionDetails).slice(0, 500));
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push('CONSOLE ERROR: ' + msg.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
  }
};
await new Promise(r => ws.onopen = r);
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

async function evalJs(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 400));
  return r.result.value;
}
async function nav(url) {
  await send('Page.navigate', { url });
  for (let i = 0; i < 100; i++) {
    await new Promise(r => setTimeout(r, 100));
    const ready = await evalJs(`window.__shotReady === true || (window.__novaGame && document.readyState === 'complete')`).catch(() => false);
    if (ready) return;
  }
  throw new Error('page never ready: ' + url);
}async function key(code, keyName, type = 'keyDown') {
  await send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: keyName.length === 1 ? keyName.toUpperCase().charCodeAt(0) : 0 });
  if (type === 'keyDown') await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName });
  await new Promise(r => setTimeout(r, 120));
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ---- 1. Screenshots ----
for (const [name, file] of [['arena', '1-arena.jpg'], ['boss', '2-boss.jpg'], ['powerup', '3-powerup.jpg'], ['gameover', '4-gameover.jpg']]) {
  await nav(`${base}?shot=${name}&seed=1`);
  await sleep(400);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  writeFileSync(`${outDir}/${file}`, Buffer.from(shot.data, 'base64'));
  console.log(`SHOT ${file} captured`);
}

// ---- 2. Real gameplay E2E ----
await nav(`${base}?seed=20261202`);
await sleep(500);
console.log('phase at load:', await evalJs('window.__novaGame.phase'));
const keysToPress = [
  ['Enter', 'Enter'], ['KeyW', 'w'], ['KeyA', 'a'], ['KeyS', 's'], ['KeyD', 'd'],
  ['ArrowUp', 'ArrowUp'], ['ArrowLeft', 'ArrowLeft'], ['ArrowDown', 'ArrowDown'], ['ArrowRight', 'ArrowRight'],
  ['Space', ' '], ['ShiftLeft', 'Shift'], ['KeyP', 'p'], ['KeyP', 'p'],
  ['KeyM', 'm'], ['KeyB', 'b'], ['KeyE', 'e'], ['KeyQ', 'q'],
  ['Enter', 'Enter'], ['KeyR', 'r'], ['Escape', 'Escape'],
];
for (const [code, k] of keysToPress) await key(code, k);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 360, button: 'left', clickCount: 1 });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 360, button: 'left', clickCount: 1 });
await sleep(300);
// Make sure the game is actually playing before the 20 s playtest
// (the key battery above ends with Escape = pause).
let phaseNow = await evalJs('window.__novaGame.phase');
if (phaseNow === 'paused') await key('KeyP', 'p');
if (phaseNow === 'title') await key('Enter', 'Enter');
// Hold movement keys and let the game run ~20 s of real play.
await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd' });
await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'Space', key: ' ' });
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ' });
for (let i = 0; i < 10; i++) {
  await sleep(2000);
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'Space', key: ' ' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ' });
}
await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd' });
const state = await evalJs(`({ phase: window.__novaGame.phase, wave: window.__novaGame.wave, score: window.__novaGame.score.score, lives: window.__novaGame.player.lives, flips: window.__novaGame.player.flips, dashes: window.__novaGame.player.dashes, muted: window.__novaAudio.muted, helpOpen: window.__novaGame ? true : false })`);
console.log('E2E state after 20s play:', JSON.stringify(state));
const liveStarts = await evalJs('window.__novaAudio.starts');
console.log('SFX starts during real play:', JSON.stringify(liveStarts));

// ---- 3. SFX probe: call every SFX, count oscillator starts ----
await evalJs('window.__novaAudio.muted = false'); // the key battery muted it
const probe = await evalJs(`(() => {
  const a = window.__novaAudio; const before = { ...a.starts };
  const s = window.__novaSfx;
  s.sfxFlip(a); s.sfxCatch(a, 5); s.sfxHit(a); s.sfxNearMiss(a); s.sfxWave(a);
  s.sfxBoss(a); s.sfxGameOver(a); s.sfxVictory(a); s.sfxPowerup(a); s.sfxDash(a);
  return new Promise(res => setTimeout(() => {
    const after = { ...a.starts };
    const out = {};
    for (const k of Object.keys(after)) out[k] = (after[k] || 0) - (before[k] || 0);
    res(out);
  }, 1500));
})()`);
console.log('SFX probe (oscillator starts per SFX):', JSON.stringify(probe));
const silent = Object.entries(probe).filter(([, v]) => v < 1).map(([k]) => k);
console.log('SILENT SFX:', silent.length ? silent.join(', ') : 'none');
console.log('CONSOLE ERRORS:', consoleErrors.length ? consoleErrors.join('\n') : 'none');
const ok = consoleErrors.length === 0 && silent.length === 0 && state.phase === 'playing';
console.log(ok ? 'CDP E2E: PASS' : 'CDP E2E: FAIL');
process.exit(ok ? 0 : 1);
