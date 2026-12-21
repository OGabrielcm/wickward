// Keyboard and mouse. Held keys steer; presses are queued once each so a tap is never read twice.
import { VIEW_H, VIEW_W } from '../config.js';

export function createInput(canvas) {
  const input = { held: new Set(), pressed: new Set(), mouse: { x: VIEW_W * 0.7, y: VIEW_H * 0.5 }, anyKey: false };
  const name = (event) => (event.key.length === 1 ? event.key.toLowerCase() : event.key);
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (!event.repeat) input.pressed.add(name(event));
    input.held.add(name(event));
    input.anyKey = true;
  });
  window.addEventListener('keyup', (event) => input.held.delete(name(event)));
  window.addEventListener('blur', () => input.held.clear());
  canvas.addEventListener('mousemove', (event) => {
    const box = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - box.left) / box.width) * VIEW_W;
    input.mouse.y = ((event.clientY - box.top) / box.height) * VIEW_H;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.pressed.add(event.button === 0 ? 'click' : 'altclick');
    input.anyKey = true;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

export function wasPressed(input, ...names) {
  return names.some((key) => input.pressed.has(key));
}

export function steering(input) {
  const x = (input.held.has('d') || input.held.has('ArrowRight') ? 1 : 0) - (input.held.has('a') || input.held.has('ArrowLeft') ? 1 : 0);
  const y = (input.held.has('s') || input.held.has('ArrowDown') ? 1 : 0) - (input.held.has('w') || input.held.has('ArrowUp') ? 1 : 0);
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length, moving: x !== 0 || y !== 0 };
}

export function gait(input) {
  if (input.held.has('Shift')) return 'run';
  if (input.held.has('Control') || input.held.has('c')) return 'sneak';
  return 'walk';
}

export function endFrame(input) {
  input.pressed.clear();
}
