// Keyboard and mouse input. Keys are tracked as a set so chords (accelerate
// while steering and drifting) work; holding the mouse steers toward it.
export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
  ]);

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    onAction(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (event) => {
    toCanvas(event);
    mouse.down = true;
    onAction('MouseDown');
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    mouse,
    read() {
      let mouseSteer = 0;
      if (mouse.down) {
        // Hold left/right half of the screen to steer that way.
        mouseSteer = mouse.x < canvas.width / 2 ? -0.85 : 0.85;
      }
      return {
        up: keys.has('KeyW') || keys.has('ArrowUp') || (mouse.down && mouse.y < canvas.height * 0.42),
        down: keys.has('KeyS') || keys.has('ArrowDown'),
        left: keys.has('KeyA') || keys.has('ArrowLeft'),
        right: keys.has('KeyD') || keys.has('ArrowRight'),
        handbrake: keys.has('Space'),
        mouseSteer: keys.has('KeyA') || keys.has('KeyD') || keys.has('ArrowLeft') || keys.has('ArrowRight') ? 0 : mouseSteer,
      };
    },
  };
}
