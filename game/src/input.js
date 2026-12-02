// FLIPCORE — keyboard and mouse input, nothing else.
// The game polls this each frame; keys are tracked by code, so both
// ArrowLeft/A and ArrowRight/D work, and Space is consumed once per press.
export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let clicked = false;

  function keyName(e) {
    // Normalise so the game logic never sees two names for one key.
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') return 'left';
    if (e.code === 'ArrowRight' || e.code === 'KeyD') return 'right';
    if (e.code === 'Space') return 'flip';
    if (e.code === 'Enter') return 'start';
    if (e.code === 'KeyR') return 'restart';
    if (e.code === 'KeyP') return 'pause';
    if (e.code === 'KeyM') return 'mute';
    return null;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (k === null) return;
    if (k === 'flip' || k === 'start') e.preventDefault();
    if (!e.repeat) {
      down.add(k);
      pressed.add(k);
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = keyName(e);
    if (k !== null) down.delete(k);
  });
  window.addEventListener('blur', () => {
    down.clear();
    pressed.clear();
  });

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    clicked = true;
  });

  return {
    /** True while the key is held down. */
    isDown(name) {
      return down.has(name);
    },
    /** True once for the frame the key went down; call after reading. */
    wasPressed(name) {
      return pressed.has(name);
    },
    /** Mouse position in canvas pixels. */
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** True once for the frame the mouse went down; call after reading. */
    wasClicked() {
      return clicked;
    },
    /** Call at the end of every frame so presses do not leak into the next. */
    endFrame() {
      pressed.clear();
      clicked = false;
    },
  };
}
