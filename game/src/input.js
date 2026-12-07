// Kite Bay Cup — one clear job: read the keyboard and the mouse and turn them
// into one movement direction plus the actions the world consumes each step.
// The world never touches a DOM event; it only reads what this file reports.
export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_TACKLE = 4;
export const ACTION_PAUSE = 8;
export const ACTION_CONFIRM = 16;
export const ACTION_RESTART = 32;

// Keys that move the player. Arrows and WASD both work.
const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, inside: false };
  let shootHeld = false;
  let shootPressed = false;
  let passHeld = false;

  function keyOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    const code = keyOf(event);
    if (code in MOVE_KEYS || code === 'KeyZ' || code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyP' || code === 'KeyR' || code === 'Enter' || code === 'Space' || code === 'ControlLeft') {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(code);
    held.add(code);
    if (code === 'KeyX') shootHeld = true;
    if (code === 'KeyZ') passHeld = true;
  });
  window.addEventListener('keyup', (event) => {
    const code = keyOf(event);
    held.delete(code);
    if (code === 'KeyX') shootHeld = false;
    if (code === 'KeyZ') passHeld = false;
  });
  window.addEventListener('blur', () => {
    held.clear();
    shootHeld = false;
    passHeld = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
    mouse.inside = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) shootPressed = true;
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
    mouse.inside = true;
  });

  return {
    /** The movement direction right now, as a unit-ish {x, y}. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      if (x !== 0 && y !== 0) {
        const len = Math.hypot(x, y);
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    passHeld() {
      return passHeld;
    },
    shootHeld() {
      return shootHeld;
    },
    /** Where the mouse points on the canvas, in game pixels. */
    aimPoint() {
      return mouse.inside ? { x: mouse.x, y: mouse.y } : null;
    },
    /** One-shot actions since the last call; each is reported exactly once. */
    takeActions() {
      let actions = 0;
      if (pressed.has('KeyZ')) actions |= ACTION_PASS;
      if (pressed.has('KeyX') || shootPressed) actions |= ACTION_SHOOT;
      if (pressed.has('ControlLeft') || pressed.has('KeyC')) actions |= ACTION_TACKLE;
      if (pressed.has('KeyP')) actions |= ACTION_PAUSE;
      if (pressed.has('Enter') || pressed.has('Space')) actions |= ACTION_CONFIRM;
      if (pressed.has('KeyR')) actions |= ACTION_RESTART;
      pressed.clear();
      shootPressed = false;
      return actions;
    },
  };
}
