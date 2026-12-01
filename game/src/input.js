// NOVA DRIFT — keyboard + mouse input. Every key the help screen lists has
// a handler here (the EMBERFALL lesson: an unhandled listed key is a bug).
// SPDX-License-Identifier: MIT

export function createInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false },
    // Edge-triggered actions, consumed once per frame by the loop.
    pressed: { flip: false, dash: false, pause: false, mute: false, restart: false, start: false, help: false, endless: false, back: false },
    helpOpen: false,
  };
}

export function readMove(input) {
  let x = 0, y = 0;
  const k = input.keys;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  return { x, y };
}

// Wire DOM events. `onAction(name)` is called for edge actions so the loop
// can react in the same frame. Returns a detach function.
export function bindInput(input, canvas, onAction) {
  function keyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    const p = input.pressed;
    switch (e.code) {
      case 'Space': p.flip = true; onAction('flip'); break;
      case 'ShiftLeft': case 'ShiftRight': p.dash = true; onAction('dash'); break;
      case 'KeyP': p.pause = true; onAction('pause'); break;
      case 'KeyM': p.mute = true; onAction('mute'); break;
      case 'KeyR': p.restart = true; onAction('restart'); break;
      case 'Enter': p.start = true; onAction('start'); break;
      case 'KeyB': p.help = true; input.helpOpen = !input.helpOpen; onAction('help'); break;
      case 'KeyE': p.endless = true; onAction('endless'); break;
      case 'KeyQ': p.back = true; onAction('back'); break;
      case 'Escape': p.pause = true; onAction('pause'); break;
      default: break;
    }
  }
  function keyUp(e) { input.keys.delete(e.code); }
  function mouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.mouse.clicked = true;
    input.pressed.dash = true;
    onAction('dash');
  }
  function mouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  }
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousedown', mouseDown);
  canvas.addEventListener('mousemove', mouseMove);
  return () => {
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    canvas.removeEventListener('mousedown', mouseDown);
    canvas.removeEventListener('mousemove', mouseMove);
  };
}

// Clear edge flags after the loop consumed them.
export function consumePressed(input) {
  for (const k of Object.keys(input.pressed)) input.pressed[k] = false;
  input.mouse.clicked = false;
}
