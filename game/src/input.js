// Ember Ridge Rush — keyboard and mouse input. The game reads keys by
// their physical code so WASD and arrows both work, and clicks on the
// title screen's buttons work with the mouse.

export function makeInput() {
  const keys = new Set();
  const input = {
    up: 0, down: 0, left: 0, right: 0, brake: 0,
    pressed: new Set(),
    click: null,
  };

  function refresh() {
    input.up = (keys.has('ArrowUp') || keys.has('KeyW')) ? 1 : 0;
    input.down = (keys.has('ArrowDown') || keys.has('KeyS')) ? 1 : 0;
    input.left = (keys.has('ArrowLeft') || keys.has('KeyA')) ? 1 : 0;
    input.right = (keys.has('ArrowRight') || keys.has('KeyD')) ? 1 : 0;
    input.brake = keys.has('Space') ? 1 : 0;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    keys.add(e.code);
    refresh();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    refresh();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    refresh();
  });
  window.addEventListener('mousedown', (e) => {
    input.click = { x: e.clientX, y: e.clientY };
  });

  // Consume a one-shot key press (Enter, R, P, M): true once, then gone.
  input.consume = function (code) {
    if (input.pressed.has(code)) {
      input.pressed.delete(code);
      return true;
    }
    return false;
  };
  input.consumeClick = function () {
    const c = input.click;
    input.click = null;
    return c;
  };
  return input;
}
