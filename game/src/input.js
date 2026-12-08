// Keyboard and mouse in one small object: the rest of the game only reads
// this. Keys are tracked as held, and as freshly pressed for one frame.

import { VIEW } from './config.js';

const keys = new Set();
const fresh = new Set();
const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, down: false, downSince: 0, click: false };

export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) fresh.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
  });

  const toView = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / Math.max(1, r.width)) * VIEW.width;
    mouse.y = ((e.clientY - r.top) / Math.max(1, r.height)) * VIEW.height;
  };
  canvas.addEventListener('mousemove', toView);
  canvas.addEventListener('mousedown', (e) => {
    toView(e);
    if (e.button === 0) {
      mouse.down = true;
      mouse.downSince = performance.now();
      mouse.click = true;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export const input = {
  mouse,
  // The move stick, eight ways, never faster on a diagonal.
  axis() {
    const x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    const l = Math.hypot(x, y);
    return l === 0 ? { x: 0, y: 0 } : { x: x / l, y: y / l };
  },
  held(code) {
    return keys.has(code);
  },
  // True once per press, then the press is spent.
  take(code) {
    if (!fresh.has(code)) return false;
    fresh.delete(code);
    return true;
  },
  endFrame() {
    fresh.clear();
    mouse.click = false;
  },
};
