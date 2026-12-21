// Builds Wickward House: a grid of named rooms joined by doorways, with loops so there is always
// a second way round. Cells say what stands on each tile; everything else reads the plan through
// the small helpers at the bottom.
import { HOUSE, TILE } from '../config.js';

export const FLOOR = 0;
export const WALL = 1;
export const LOW = 2;        // furniture you walk around but see over
export const TALL = 3;       // furniture that also blocks the beam
export const FRONT_DOOR = 4; // locked until the fuse box is fed

const ROOM_NAMES = [
  ['dormitory', 'North Dormitory'], ['nursery', 'Nursery'], ['washroom', 'Washroom'], ['linen', 'Linen Room'], ['infirmary', 'Infirmary'],
  ['study', "Warden's Study"], ['music', 'Music Room'], ['dining', 'Dining Hall'], ['kitchen', 'Kitchen'], ['pantry', 'Pantry'],
  ['chapel', 'Chapel'], ['dormitory', 'South Dormitory'], ['parlour', 'Visitors\' Parlour'], ['dining', 'Refectory'], ['washroom', 'Laundry'],
  ['pantry', 'Coal Store'], ['linen', 'Cloakroom'], ['hall', 'Entrance Hall'], ['study', 'Records Office'], ['nursery', 'Schoolroom'],
];

export function buildFloorplan(rng) {
  const { cols, rows, roomW, roomH } = HOUSE;
  const w = cols * (roomW + 1) + 1;
  const h = rows * (roomH + 1) + 1;
  const plan = { w, h, cells: new Uint8Array(w * h).fill(WALL), rooms: [], doors: [], unlocked: false };

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const id = row * cols + col;
      const [kind, name] = ROOM_NAMES[id];
      const room = { id, col, row, kind, name, x0: col * (roomW + 1) + 1, y0: row * (roomH + 1) + 1, doors: [] };
      room.x1 = room.x0 + roomW - 1;
      room.y1 = room.y0 + roomH - 1;
      room.cx = (room.x0 + room.x1 + 1) / 2 * TILE;
      room.cy = (room.y0 + room.y1 + 1) / 2 * TILE;
      for (let y = room.y0; y <= room.y1; y++) for (let x = room.x0; x <= room.x1; x++) plan.cells[y * w + x] = FLOOR;
      plan.rooms.push(room);
    }
  }
  plan.entry = plan.rooms.find((room) => room.kind === 'hall');
  carveDoorways(plan, rng);
  hangFrontDoor(plan);
  return plan;
}

// A spanning walk guarantees every room is reachable; the extra doors make the loops a hunted player needs.
function carveDoorways(plan, rng) {
  const { cols, rows } = HOUSE;
  const neighbours = (room) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => [room.col + dx, room.row + dy])
    .filter(([c, r]) => c >= 0 && r >= 0 && c < cols && r < rows)
    .map(([c, r]) => plan.rooms[r * cols + c]);
  const joined = new Set();
  const visited = new Set([plan.entry.id]);
  const stack = [plan.entry];
  while (stack.length) {
    const here = stack[stack.length - 1];
    const fresh = rng.shuffle(neighbours(here)).find((room) => !visited.has(room.id));
    if (!fresh) { stack.pop(); continue; }
    openDoorBetween(plan, here, fresh, rng, joined);
    visited.add(fresh.id);
    stack.push(fresh);
  }
  let extra = HOUSE.extraDoors;
  for (let guard = 0; extra > 0 && guard < 200; guard++) {
    const a = rng.pick(plan.rooms);
    const b = rng.pick(neighbours(a));
    if (openDoorBetween(plan, a, b, rng, joined)) extra--;
  }
}

function openDoorBetween(plan, a, b, rng, joined) {
  const key = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id);
  if (joined.has(key)) return false;
  joined.add(key);
  const door = a.row === b.row
    ? { x: Math.max(a.x0, b.x0) - 1, y: a.y0 + rng.int(1, HOUSE.roomH - 2), across: true }
    : { x: a.x0 + rng.int(1, HOUSE.roomW - 2), y: Math.max(a.y0, b.y0) - 1, across: false };
  plan.cells[door.y * plan.w + door.x] = FLOOR;
  door.rooms = [a.id, b.id];
  plan.doors.push(door);
  a.doors.push(door);
  b.doors.push(door);
  return true;
}

function hangFrontDoor(plan) {
  const hall = plan.entry;
  const door = { x: hall.x0 + 4, y: hall.y1 + 1, across: false, front: true, rooms: [hall.id] };
  plan.cells[door.y * plan.w + door.x] = FRONT_DOOR;
  plan.frontDoor = door;
  plan.fuseBox = { x: hall.x0 + 6, y: hall.y1, px: (hall.x0 + 6.5) * TILE, py: (hall.y1 + 0.5) * TILE, fuses: 0 };
  hall.doors.push(door);
}

export function unlockFrontDoor(plan) {
  plan.unlocked = true;
  plan.cells[plan.frontDoor.y * plan.w + plan.frontDoor.x] = FLOOR;
}

export function cellAt(plan, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= plan.w || ty >= plan.h) return WALL;
  return plan.cells[ty * plan.w + tx];
}

export function blocksWalking(plan, px, py) {
  return cellAt(plan, Math.floor(px / TILE), Math.floor(py / TILE)) !== FLOOR;
}

export function blocksLight(plan, px, py) {
  const cell = cellAt(plan, Math.floor(px / TILE), Math.floor(py / TILE));
  return cell === WALL || cell === TALL || cell === FRONT_DOOR;
}

export function roomAt(plan, px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  return plan.rooms.find((room) => tx >= room.x0 - 1 && tx <= room.x1 && ty >= room.y0 - 1 && ty <= room.y1) || plan.entry;
}

export function tileCentre(tx, ty) {
  return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}
