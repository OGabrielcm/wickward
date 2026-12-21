// Paints the whole house once, in cold greys, onto one large canvas the frame then scrolls over:
// floors by room, walls with a lit inner face, door sills, the litter of a place left in a hurry,
// and the furniture on top.
import { TILE } from '../config.js';
import { FLOOR, WALL, cellAt } from '../house/floorplan.js';
import { paintPiece } from '../house/furniture.js';

const FLOORING = {
  dormitory: 'boards', nursery: 'boards', study: 'boards', music: 'boards', parlour: 'boards', hall: 'boards', linen: 'boards',
  washroom: 'tiles', kitchen: 'tiles', infirmary: 'tiles', pantry: 'flags', chapel: 'flags', dining: 'flags',
};

export function paintHouse(plan, pieces, rng) {
  const house = document.createElement('canvas');
  house.width = plan.w * TILE;
  house.height = plan.h * TILE;
  const ctx = house.getContext('2d');
  ctx.fillStyle = '#07080b';
  ctx.fillRect(0, 0, house.width, house.height);
  for (const room of plan.rooms) {
    layFloor(ctx, room, rng);
    strewLitter(ctx, room, rng);
  }
  for (const door of plan.doors) laySill(ctx, door);
  raiseWalls(ctx, plan);
  for (const piece of pieces) paintPiece(ctx, piece);
  for (const room of plan.rooms) spinCobwebs(ctx, room, rng);
  return house;
}

function layFloor(ctx, room, rng) {
  const x = room.x0 * TILE, y = room.y0 * TILE, w = (room.x1 - room.x0 + 1) * TILE, h = (room.y1 - room.y0 + 1) * TILE;
  const kind = FLOORING[room.kind];
  ctx.fillStyle = kind === 'boards' ? '#5b6069' : kind === 'tiles' ? '#727781' : '#4d525b';
  ctx.fillRect(x - TILE, y - TILE, w + TILE * 2, h + TILE * 2);
  if (kind === 'boards') {
    for (let by = y - TILE; by < y + h + TILE; by += 13) {
      ctx.fillStyle = `rgba(0,0,0,${rng.range(0.05, 0.22)})`;
      ctx.fillRect(x - TILE, by, w + TILE * 2, 12);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x - TILE, by + 12, w + TILE * 2, 1);
      for (let joint = rng.range(0, 90); joint < w + TILE * 2; joint += rng.range(70, 150)) ctx.fillRect(x - TILE + joint, by, 1, 12);
    }
  } else {
    const size = kind === 'tiles' ? 20 : 40;
    for (let ty = y - TILE; ty < y + h + TILE; ty += size) for (let tx = x - TILE; tx < x + w + TILE; tx += size) {
      const dark = kind === 'tiles' ? ((tx / size + ty / size) % 2 ? 0.34 : 0.04) : rng.range(0.02, 0.26);
      ctx.fillStyle = `rgba(0,0,0,${dark + rng.range(0, 0.06)})`;
      ctx.fillRect(tx, ty, size - 1, size - 1);
    }
  }
  // wear: a paler path down the middle where years of feet went, and damp creeping in from one corner
  const worn = ctx.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, w * 0.6);
  worn.addColorStop(0, 'rgba(255,255,255,0.07)');
  worn.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = worn;
  ctx.fillRect(x, y, w, h);
  const cx = rng.chance(0.5) ? x : x + w, cy = rng.chance(0.5) ? y : y + h;
  const damp = ctx.createRadialGradient(cx, cy, 5, cx, cy, rng.range(90, 170));
  damp.addColorStop(0, 'rgba(0,0,0,0.5)');
  damp.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = damp;
  ctx.fillRect(x, y, w, h);
}

// Papers, a dropped shoe, a trail of something spilled and dried: flat things the feet pass over.
function strewLitter(ctx, room, rng) {
  const x = room.x0 * TILE, y = room.y0 * TILE, w = (room.x1 - room.x0 + 1) * TILE, h = (room.y1 - room.y0 + 1) * TILE;
  if (['dormitory', 'parlour', 'study', 'music', 'nursery', 'dining'].includes(room.kind)) {
    const rw = rng.range(130, 190), rh = rng.range(80, 120), rx = x + (w - rw) / 2 + rng.range(-30, 30), ry = y + (h - rh) / 2 + rng.range(-20, 20);
    ctx.fillStyle = '#343841'; ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#5a5f6a'; ctx.lineWidth = 2; ctx.strokeRect(rx + 6, ry + 6, rw - 12, rh - 12);
    ctx.strokeStyle = '#444852'; ctx.strokeRect(rx + 14, ry + 14, rw - 28, rh - 28);
    ctx.fillStyle = '#343841'; ctx.beginPath(); ctx.moveTo(rx + rw, ry + rh); ctx.lineTo(rx + rw - 26, ry + rh); ctx.lineTo(rx + rw, ry + rh - 20); ctx.fill(); // a kicked-up corner
  }
  for (let i = rng.int(5, 9); i > 0; i--) {
    const px = x + rng.range(12, w - 12), py = y + rng.range(12, h - 12);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rng.range(0, Math.PI));
    const what = rng.int(0, 3);
    if (what === 0) { ctx.fillStyle = `rgba(214,214,210,${rng.range(0.5, 0.85)})`; ctx.fillRect(-6, -8, 12, 16); ctx.fillStyle = 'rgba(60,64,72,0.7)'; ctx.fillRect(-4, -5, 8, 1); ctx.fillRect(-4, -2, 6, 1); }
    else if (what === 1) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(0, 0, rng.range(8, 22), rng.range(5, 12), 0, 0, Math.PI * 2); ctx.fill(); }
    else if (what === 2) { ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-5, 4); ctx.lineTo(4, -3); ctx.lineTo(19, 2); ctx.stroke(); }
    else { ctx.fillStyle = '#23262c'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3c4049'; ctx.fillRect(-6, -1, 5, 2); }
    ctx.restore();
  }
}

function laySill(ctx, door) {
  ctx.fillStyle = '#2b2e35';
  ctx.fillRect(door.x * TILE, door.y * TILE, TILE, TILE);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  if (door.across) ctx.fillRect(door.x * TILE + 17, door.y * TILE + 2, 6, TILE - 4);
  else ctx.fillRect(door.x * TILE + 2, door.y * TILE + 17, TILE - 4, 6);
}

// Walls are near black with a paler face wherever they meet a floor, so a lit wall reads as a surface.
function raiseWalls(ctx, plan) {
  for (let ty = 0; ty < plan.h; ty++) for (let tx = 0; tx < plan.w; tx++) {
    if (plan.cells[ty * plan.w + tx] !== WALL) continue;
    const x = tx * TILE, y = ty * TILE;
    ctx.fillStyle = '#0b0c10';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#6d727c';
    if (cellAt(plan, tx, ty + 1) !== WALL) ctx.fillRect(x, y + TILE - 7, TILE, 7);
    if (cellAt(plan, tx, ty - 1) !== WALL) ctx.fillRect(x, y, TILE, 5);
    if (cellAt(plan, tx + 1, ty) !== WALL) ctx.fillRect(x + TILE - 5, y, 5, TILE);
    if (cellAt(plan, tx - 1, ty) !== WALL) ctx.fillRect(x, y, 5, TILE);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    if (cellAt(plan, tx, ty + 1) === FLOOR) ctx.fillRect(x, y + TILE, TILE, 9);   // the shadow a wall throws on the floor below it
  }
}

function spinCobwebs(ctx, room, rng) {
  const corners = [[room.x0, room.y0, 1, 1], [room.x1 + 1, room.y0, -1, 1], [room.x0, room.y1 + 1, 1, -1], [room.x1 + 1, room.y1 + 1, -1, -1]];
  for (const [tx, ty, sx, sy] of corners) {
    if (!rng.chance(0.6)) continue;
    const x = tx * TILE, y = ty * TILE, reach = rng.range(22, 40);
    ctx.strokeStyle = 'rgba(210,214,220,0.28)';
    ctx.lineWidth = 0.8;
    for (let strand = 0; strand <= 4; strand++) {
      const angle = (strand / 4) * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(angle) * reach * sx, y + Math.sin(angle) * reach * sy); ctx.stroke();
    }
    for (const ring of [0.45, 0.8]) {
      ctx.beginPath();
      for (let strand = 0; strand <= 4; strand++) {
        const angle = (strand / 4) * Math.PI / 2;
        const px = x + Math.cos(angle) * reach * ring * sx, py = y + Math.sin(angle) * reach * ring * sy;
        if (strand === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
}
