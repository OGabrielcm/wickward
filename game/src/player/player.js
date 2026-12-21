// The night porter: walks, runs, creeps, hides. Every step is a choice between speed and silence,
// because each footfall is a sound the house carries to the thing that listens.
import { PLAYER, ZOOM } from '../config.js';
import { blocksWalking } from '../house/floorplan.js';
import { gait, steering } from './input.js';

export function createPlayer(x, y) {
  return { x, y, aim: 0, nerve: PLAYER.nerve, mercy: 0, stride: 0, gait: 'walk', hiddenIn: null, loudness: 0, steps: 0 };
}

// Moves the porter and returns the footfall it made this frame, if any: { x, y, carries }.
export function walkPlayer(player, input, plan, camera, dt) {
  player.mercy = Math.max(0, player.mercy - dt);
  player.loudness = Math.max(0, player.loudness - dt * 1.4);
  if (player.hiddenIn) return null;
  player.aim = Math.atan2(input.mouse.y / ZOOM + camera.y - player.y, input.mouse.x / ZOOM + camera.x - player.x);
  const steer = steering(input);
  player.gait = gait(input);
  if (!steer.moving) return null;
  const speed = PLAYER[player.gait];
  slideAgainstWalls(plan, player, steer.x * speed * dt, steer.y * speed * dt, PLAYER.radius);
  player.stride += speed * dt;
  if (player.stride < 44) return null;
  player.stride = 0;
  player.steps++;
  const carries = PLAYER.noise[player.gait];
  player.loudness = Math.max(player.loudness, carries / PLAYER.noise.run);
  return carries > 0 ? { x: player.x, y: player.y, carries, kind: 'step' } : null;
}

// Axis by axis, so a body pressed into a wall still slides along it instead of sticking.
export function slideAgainstWalls(plan, body, dx, dy, radius) {
  if (!touchesSolid(plan, body.x + dx, body.y, radius)) body.x += dx;
  if (!touchesSolid(plan, body.x, body.y + dy, radius)) body.y += dy;
}

function touchesSolid(plan, x, y, r) {
  return blocksWalking(plan, x - r, y - r) || blocksWalking(plan, x + r, y - r)
    || blocksWalking(plan, x - r, y + r) || blocksWalking(plan, x + r, y + r);
}

export function hurtPlayer(player) {
  if (player.mercy > 0) return false;
  player.nerve--;
  player.mercy = PLAYER.mercySeconds;
  return true;
}

export function drawPlayer(ctx, player, torchLit) {
  if (player.hiddenIn) return;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.aim);
  const sway = Math.sin(player.stride / 7) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(-2, 3, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a3f49';                                   // coat shoulders
  ctx.beginPath(); ctx.ellipse(0, 0, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a2e36';
  ctx.fillRect(2, 8 + sway * 0.3, 13, 5);                      // the arm that holds the torch
  ctx.fillStyle = '#b9b3a6';
  ctx.beginPath(); ctx.arc(1, 0, 6.5, 0, Math.PI * 2); ctx.fill();   // head
  ctx.fillStyle = '#4a4338';
  ctx.beginPath(); ctx.arc(-1, 0, 6, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); // hair
  ctx.fillStyle = torchLit ? '#ffe2b0' : '#55524b';
  ctx.fillRect(14, 8.5 + sway * 0.3, 6, 4);                    // torch head
  ctx.restore();
}
