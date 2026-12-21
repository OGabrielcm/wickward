// How the Hush finds its way: a breadth-first walk over the floor tiles, door to door.
import { TILE } from '../config.js';
import { FLOOR } from '../house/floorplan.js';

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Returns the tile route from one point to another as pixel waypoints, or [] when there is none.
export function findRoute(plan, from, to) {
  const start = tileIndex(plan, from), goal = nearestFloorTile(plan, to);
  if (start === goal) return [];
  const cameFrom = new Int32Array(plan.w * plan.h).fill(-1);
  cameFrom[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current === goal) break;
    const cx = current % plan.w, cy = (current - cx) / plan.w;
    for (const [dx, dy] of NEIGHBOURS) {
      const next = (cy + dy) * plan.w + cx + dx;
      if (cameFrom[next] !== -1 || plan.cells[next] !== FLOOR) continue;
      cameFrom[next] = current;
      queue.push(next);
    }
  }
  if (cameFrom[goal] === -1) return [];
  const route = [];
  for (let at = goal; at !== start; at = cameFrom[at]) {
    route.push({ x: ((at % plan.w) + 0.5) * TILE, y: (Math.floor(at / plan.w) + 0.5) * TILE });
  }
  return route.reverse();
}

function tileIndex(plan, point) {
  return Math.floor(point.y / TILE) * plan.w + Math.floor(point.x / TILE);
}

function nearestFloorTile(plan, point) {
  const tx = Math.floor(point.x / TILE), ty = Math.floor(point.y / TILE);
  for (let ring = 0; ring < 4; ring++) {
    for (let y = ty - ring; y <= ty + ring; y++) for (let x = tx - ring; x <= tx + ring; x++) {
      if (x > 0 && y > 0 && x < plan.w && y < plan.h && plan.cells[y * plan.w + x] === FLOOR) return y * plan.w + x;
    }
  }
  return ty * plan.w + tx;
}

export function routeLength(route) {
  return route.length * TILE;
}
