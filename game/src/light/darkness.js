// The dark is a layer of its own: painted solid over the whole view, then worn away only inside
// the torch cone and the faint glow a body carries, each with a falloff so light dies with distance.
import { PALETTE, TORCH, VIEW_H, VIEW_W, ZOOM } from '../config.js';
import { tracePolygon } from './visibility.js';

export function createDarkness() {
  const layer = document.createElement('canvas');
  layer.width = VIEW_W;
  layer.height = VIEW_H;
  return { layer, ctx: layer.getContext('2d'), grain: makeGrain() };
}

// Warm the lit floor: the world is painted in cold greys and the beam is the only colour it gets.
export function tintLitFloor(ctx, cone, origin, range) {
  if (range <= 0) return;
  ctx.save();
  tracePolygon(ctx, cone);
  ctx.clip();
  const warm = ctx.createRadialGradient(origin.x, origin.y, 8, origin.x, origin.y, range);
  warm.addColorStop(0, 'rgba(255,190,96,0.85)');
  warm.addColorStop(0.55, 'rgba(255,160,60,0.6)');
  warm.addColorStop(1, 'rgba(200,110,30,0.2)');
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = warm;
  ctx.fillRect(origin.x - range, origin.y - range, range * 2, range * 2);
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillRect(origin.x - range, origin.y - range, range * 2, range * 2);
  ctx.restore();
}

export function drawDarkness(screen, darkness, camera, cone, glow, origin, range, memory) {
  const { layer, ctx } = darkness;
  ctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.night;
  ctx.globalAlpha = 1 - memory;            // a trace of the walls stays, as eyes keep a room's shape
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.setTransform(ZOOM, 0, 0, ZOOM, -camera.x * ZOOM, -camera.y * ZOOM);
  if (range > 0) wearAway(ctx, cone, origin, range, [[0, 1], [0.5, 0.92], [0.82, 0.5], [1, 0]]);
  wearAway(ctx, glow, origin, TORCH.glowRadius, [[0, 0.72], [0.6, 0.3], [1, 0]]);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  screen.drawImage(layer, 0, 0);
}

function wearAway(ctx, polygon, origin, radius, stops) {
  ctx.save();
  tracePolygon(ctx, polygon);
  ctx.clip();
  const falloff = ctx.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, radius);
  for (const [at, alpha] of stops) falloff.addColorStop(at, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = falloff;
  ctx.fillRect(origin.x - radius, origin.y - radius, radius * 2, radius * 2);
  ctx.restore();
}

// Film grain and a vignette: the frame is never perfectly still, even when nothing moves.
export function drawGrainAndVignette(screen, darkness, time, dread) {
  screen.save();
  screen.globalAlpha = 0.07 + dread * 0.06;
  screen.globalCompositeOperation = 'lighter';
  const shift = Math.floor(time * 14) % 4;
  screen.drawImage(darkness.grain, -shift * 37, -shift * 23);
  screen.restore();
  const vignette = screen.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, `rgba(0,0,0,${0.55 + dread * 0.3})`);
  screen.fillStyle = vignette;
  screen.fillRect(0, 0, VIEW_W, VIEW_H);
}

function makeGrain() {
  const grain = document.createElement('canvas');
  grain.width = VIEW_W + 160;
  grain.height = VIEW_H + 100;
  const ctx = grain.getContext('2d');
  const image = ctx.createImageData(grain.width, grain.height);
  let seed = 9001;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const value = (seed >>> 24) & 0x7f;
    image.data[i] = value; image.data[i + 1] = value * 0.9; image.data[i + 2] = value * 0.75; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return grain;
}
