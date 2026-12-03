// Keyboard and mouse input. One job: turn keys and clicks into the actions
// the loop reads — drive, confirm, pause — and never let the page scroll.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

/** Keys that drive the car, held down. */
const DRIVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
};

/** Create the input state on a canvas; it also listens on the window. */
export function createInput(canvas) {
  const held = new Set();
  const actions = { bits: 0 };

  function onKeyDown(event) {
    if (DRIVE_KEYS[event.code]) {
      held.add(DRIVE_KEYS[event.code]);
      // Space is both the drift key and the start key: on the title and
      // results screens it confirms, mid-race it drifts (confirm is ignored
      // there, so one press does the right thing in both places).
      if (event.code === 'Space') actions.bits |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      actions.bits |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions.bits |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      actions.bits |= ACTION_RESTART;
    } else if (event.code === 'KeyM') {
      actions.bits |= ACTION_MUTE;
    }
  }
  function onKeyUp(event) {
    if (DRIVE_KEYS[event.code]) held.delete(DRIVE_KEYS[event.code]);
  }
  function onMouseDown() {
    actions.bits |= ACTION_CONFIRM;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Driving input for this frame: throttle, brake, steer (-1..1), drift. */
    drive() {
      return {
        throttle: held.has('up') ? 1 : 0,
        brake: held.has('down') ? 1 : 0,
        steer: (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0),
        drift: held.has('drift'),
      };
    },
    /** Actions pressed since the last read; reading clears them. */
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
  };
}
