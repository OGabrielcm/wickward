// What the torch can reach: rays marched across the floor plan until a wall or tall furniture stops
// them. The cone polygon this returns is the only place the darkness is ever lifted, so corners
// really do hide what is round them.
import { blocksLight } from '../house/floorplan.js';

const STEP = 4;

export function castRay(plan, ox, oy, angle, range) {
  const dx = Math.cos(angle) * STEP, dy = Math.sin(angle) * STEP;
  let x = ox, y = oy, travelled = 0;
  while (travelled < range) {
    x += dx; y += dy; travelled += STEP;
    if (blocksLight(plan, x, y)) return Math.min(range, travelled + 9); // spill a little onto the face it hit
  }
  return range;
}

export function castTorchCone(plan, origin, aim, spread, range, rays) {
  const points = [{ x: origin.x, y: origin.y }];
  for (let i = 0; i <= rays; i++) {
    const angle = aim - spread + (2 * spread * i) / rays;
    const reach = castRay(plan, origin.x, origin.y, angle, range);
    points.push({ x: origin.x + Math.cos(angle) * reach, y: origin.y + Math.sin(angle) * reach });
  }
  return points;
}

export function castBodyGlow(plan, origin, radius) {
  const points = [];
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const reach = castRay(plan, origin.x, origin.y, angle, radius);
    points.push({ x: origin.x + Math.cos(angle) * reach, y: origin.y + Math.sin(angle) * reach });
  }
  return points;
}

export function hasLineOfSight(plan, a, b) {
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.ceil(distance / 6);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (blocksLight(plan, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
  }
  return true;
}

export function isCaughtInBeam(plan, origin, aim, spread, range, target) {
  const dx = target.x - origin.x, dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance > range) return false;
  let off = Math.atan2(dy, dx) - aim;
  off = Math.atan2(Math.sin(off), Math.cos(off));
  return Math.abs(off) < spread && hasLineOfSight(plan, origin, target);
}

export function tracePolygon(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}
