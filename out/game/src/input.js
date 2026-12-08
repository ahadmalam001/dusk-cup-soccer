// Dusk Cup — keyboard and mouse, translated into one input object.
// One job: track what is held, what was just pressed, and where clicks land.

export function createInput(canvas) {
  const input = {
    keys: new Set(), // codes currently held down
    pressed: new Set(), // codes pressed since the last step (edges)
    clicks: [], // {x, y} in canvas pixels, oldest first
  };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.keys.add(event.code);
      input.pressed.add(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousedown', (event) => {
    input.clicks.push(canvasPoint(event.clientX, event.clientY));
  });

  // Take the oldest unconsumed click, if any.
  input.consumeClick = function consumeClick() {
    return input.clicks.length > 0 ? input.clicks.shift() : null;
  };

  // Call once per step, after the world has read the edges.
  input.endFrame = function endFrame() {
    input.pressed.clear();
  };

  return input;
}
