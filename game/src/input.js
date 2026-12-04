// WRECKLIGHT input: keyboard flight controls plus mouse navigation.
// The world reads `held` every fixed step; one-shot actions go through
// `pressed`, which main.js clears after each step.

export function createInput() {
  return {
    held: { left: false, right: false, thrust: false, brake: false, scan: false },
    pressed: { tow: false, dock: false, pause: false, start: false, restart: false, mute: false },
    mouse: { x: 0, y: 0, clicked: false },
  };
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'thrust', KeyW: 'thrust',
  ArrowDown: 'brake', KeyS: 'brake',
  KeyE: 'scan',
};

const PRESSMAP = {
  KeyT: 'tow',
  KeyD: 'dock',
  KeyP: 'pause',
  Escape: 'pause',
  Enter: 'start',
  KeyR: 'restart',
  KeyM: 'mute',
};

/** Attach listeners to the window; returns a detach function. */
export function attachInput(input, canvas) {
  function onKeyDown(event) {
    const heldKey = KEYMAP[event.code];
    if (heldKey) {
      input.held[heldKey] = true;
      event.preventDefault();
      return;
    }
    const pressKey = PRESSMAP[event.code];
    if (pressKey) {
      input.pressed[pressKey] = true;
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    const heldKey = KEYMAP[event.code];
    if (heldKey) input.held[heldKey] = false;
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * 800;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    input.mouse.clicked = true;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  return function detach() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
  };
}

/** Clear the one-shot presses after the world has consumed them. */
export function clearPressed(input) {
  for (const key of Object.keys(input.pressed)) input.pressed[key] = false;
  input.mouse.clicked = false;
}
