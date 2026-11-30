// Keyboard input: held keys for steering, and edge-triggered actions for the
// discrete commands (launch, pause, confirm). Mouse and touch also steer, so the
// game plays on a trackpad; the screenshots and judging use the keyboard path.

export const ACTION_LAUNCH = 'launch';
export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';

export function createInput(target) {
  const held = new Set();
  const pressed = new Set();
  let pointerX = null;

  const STEER_KEYS = {
    ArrowLeft: -1,
    ArrowRight: 1,
    KeyA: -1,
    KeyD: 1,
  };
  const ACTION_KEYS = {
    Space: ACTION_LAUNCH,
    Enter: ACTION_CONFIRM,
    KeyP: ACTION_PAUSE,
    Escape: ACTION_PAUSE,
  };

  target.addEventListener('keydown', (event) => {
    if (STEER_KEYS[event.code] !== undefined || ACTION_KEYS[event.code]) {
      event.preventDefault();
    }
    if (!event.repeat) {
      held.add(event.code);
      const action = ACTION_KEYS[event.code];
      if (action) pressed.add(action);
    }
  });
  target.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  target.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });

  return {
    /** -1, 0 or 1 from the held steering keys. */
    axis() {
      let value = 0;
      for (const code of held) {
        const dir = STEER_KEYS[code];
        if (dir !== undefined) value += dir;
      }
      return Math.max(-1, Math.min(1, value));
    },
    /** Pointer position in client pixels, or null when the pointer has not moved. */
    pointer() {
      return pointerX;
    },
    setPointer(x) {
      pointerX = x;
    },
    /** True once per physical press of the key bound to `action`. */
    consume(action) {
      if (!pressed.has(action)) return false;
      pressed.delete(action);
      return true;
    },
    clearActions() {
      pressed.clear();
    },
  };
}
