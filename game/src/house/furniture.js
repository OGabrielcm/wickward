// Furnishes each room for the life that was lived in it, then leaves it as if everyone stood up
// mid-meal: beds unmade, a chair on its side, a crib nobody emptied. Furniture is part of the map:
// low pieces block the feet, tall pieces block the beam too, and wardrobes can be hidden in.
import { TILE } from '../config.js';
import { FLOOR, LOW, TALL } from './floorplan.js';

// kind: [tiles wide, tiles deep, cell it becomes, hugs a wall]
const PIECES = {
  bed: [1, 2, LOW, true], crib: [1, 1, LOW, true], wardrobe: [1, 1, TALL, true], shelf: [2, 1, TALL, true],
  table: [2, 1, LOW, false], sideboard: [2, 1, LOW, true], stove: [1, 1, LOW, true], counter: [2, 1, LOW, true],
  crate: [1, 1, LOW, false], barrel: [1, 1, LOW, false], desk: [2, 1, LOW, false], armchair: [1, 1, LOW, false],
  tub: [2, 1, LOW, true], basin: [1, 1, LOW, true], pew: [2, 1, LOW, false], lectern: [1, 1, LOW, false],
  piano: [2, 1, TALL, true], cabinet: [1, 1, TALL, true], toybox: [1, 1, LOW, false], bench: [2, 1, LOW, true],
};

const ROOM_SETS = {
  hall: ['bench', 'cabinet', 'crate'],
  dormitory: ['bed', 'bed', 'bed', 'bed', 'wardrobe', 'wardrobe', 'crate'],
  nursery: ['crib', 'crib', 'crib', 'toybox', 'wardrobe', 'table', 'armchair'],
  dining: ['table', 'table', 'table', 'sideboard', 'cabinet', 'armchair'],
  kitchen: ['stove', 'counter', 'counter', 'table', 'barrel', 'shelf'],
  study: ['desk', 'shelf', 'shelf', 'armchair', 'cabinet', 'wardrobe'],
  washroom: ['tub', 'tub', 'basin', 'basin', 'cabinet', 'bench'],
  chapel: ['pew', 'pew', 'pew', 'pew', 'lectern', 'wardrobe'],
  pantry: ['crate', 'crate', 'crate', 'barrel', 'barrel', 'shelf', 'shelf'],
  music: ['piano', 'armchair', 'armchair', 'shelf', 'table', 'wardrobe'],
  infirmary: ['bed', 'bed', 'bed', 'cabinet', 'basin', 'wardrobe'],
  linen: ['shelf', 'shelf', 'wardrobe', 'wardrobe', 'crate', 'bench'],
  parlour: ['armchair', 'armchair', 'table', 'sideboard', 'piano', 'wardrobe'],
};

export function furnishHouse(plan, rng) {
  const pieces = [];
  plan.cells[plan.fuseBox.y * plan.w + plan.fuseBox.x] = LOW;
  for (const room of plan.rooms) {
    for (const kind of ROOM_SETS[room.kind]) {
      const piece = placePiece(plan, room, kind, rng);
      if (piece) pieces.push(piece);
    }
  }
  plan.wardrobes = pieces.filter((piece) => piece.kind === 'wardrobe');
  return pieces;
}

function placePiece(plan, room, kind, rng) {
  let [wide, deep, cell, hugsWall] = PIECES[kind];
  for (let attempt = 0; attempt < 40; attempt++) {
    const turned = rng.chance(0.5);
    const tw = turned ? deep : wide, th = turned ? wide : deep;
    let tx = rng.int(room.x0, room.x1 - tw + 1), ty = rng.int(room.y0, room.y1 - th + 1);
    if (hugsWall) {
      const side = rng.int(0, 3);
      if (side === 0) ty = room.y0; else if (side === 1) ty = room.y1 - th + 1;
      else if (side === 2) tx = room.x0; else tx = room.x1 - tw + 1;
    } else if (tx === room.x0 || ty === room.y0 || tx + tw - 1 === room.x1 || ty + th - 1 === room.y1) continue;
    if (!footprintIsFree(plan, room, tx, ty, tw, th)) continue;
    stamp(plan, tx, ty, tw, th, cell);
    if (roomStillWalkable(plan, room)) {
      return { kind, tx, ty, tw, th, turned, x: tx * TILE, y: ty * TILE, w: tw * TILE, h: th * TILE, room: room.id, askew: rng.range(-0.05, 0.05), tipped: rng.chance(0.3) };
    }
    stamp(plan, tx, ty, tw, th, FLOOR);
  }
  return null;
}

function footprintIsFree(plan, room, tx, ty, tw, th) {
  for (let y = ty; y < ty + th; y++) for (let x = tx; x < tx + tw; x++) {
    if (plan.cells[y * plan.w + x] !== FLOOR) return false;
    for (const door of room.doors) if (Math.abs(door.x - x) <= 1 && Math.abs(door.y - y) <= 1) return false;
  }
  return true;
}

function stamp(plan, tx, ty, tw, th, cell) {
  for (let y = ty; y < ty + th; y++) for (let x = tx; x < tx + tw; x++) plan.cells[y * plan.w + x] = cell;
}

// Nothing may wall off a corner: every floor tile of the room must still be reachable from the first.
function roomStillWalkable(plan, room) {
  let start = null, total = 0;
  for (let y = room.y0; y <= room.y1; y++) for (let x = room.x0; x <= room.x1; x++) {
    if (plan.cells[y * plan.w + x] === FLOOR) { total++; start = start || [x, y]; }
  }
  const seen = new Set([start[1] * plan.w + start[0]]);
  const queue = [start];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = ny * plan.w + nx;
      if (nx < room.x0 || ny < room.y0 || nx > room.x1 || ny > room.y1 || seen.has(key) || plan.cells[key] !== FLOOR) continue;
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return seen.size === total;
}

export function nearestWardrobe(plan, px, py, reach) {
  let best = null, bestDistance = reach;
  for (const wardrobe of plan.wardrobes) {
    const d = Math.hypot(wardrobe.x + wardrobe.w / 2 - px, wardrobe.y + wardrobe.h / 2 - py);
    if (d < bestDistance) { best = wardrobe; bestDistance = d; }
  }
  return best;
}

// ---- painting: cold greys only; the torch supplies the one colour ----

function slab(ctx, x, y, w, h, fill, edge) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5); }
}

function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function paintPiece(ctx, piece) {
  const { w, h } = piece;
  const long = Math.max(w, h), short = Math.min(w, h);
  ctx.save();
  ctx.translate(piece.x + w / 2, piece.y + h / 2);
  if (h > w) ctx.rotate(Math.PI / 2);
  ctx.rotate(piece.askew);
  ctx.translate(-long / 2, -short / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(5, 7, long - 6, short - 6);
  PAINTERS[piece.kind](ctx, long, short, piece);
  ctx.restore();
}

const PAINTERS = {
  bed(ctx, l, s, piece) {
    slab(ctx, 3, 4, l - 6, s - 8, '#5d6470', '#2a2e36');
    slab(ctx, 6, 7, 18, s - 14, '#a9adb3', '#5b606a');            // pillow
    ctx.fillStyle = '#7b828e';                                     // blanket, thrown back
    ctx.beginPath();
    ctx.moveTo(piece.tipped ? 46 : 30, 5); ctx.lineTo(l - 4, 5); ctx.lineTo(l - 4, s - 5); ctx.lineTo(piece.tipped ? 34 : 30, s - 5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4b515c'; ctx.beginPath(); ctx.moveTo(52, 8); ctx.lineTo(48, s - 8); ctx.stroke();
  },
  crib(ctx, l, s) {
    slab(ctx, 5, 5, l - 10, s - 10, '#8d929a', '#3b4049');
    ctx.strokeStyle = '#3b4049';
    for (let x = 9; x < l - 6; x += 5) { ctx.beginPath(); ctx.moveTo(x, 5); ctx.lineTo(x, 10); ctx.moveTo(x, s - 10); ctx.lineTo(x, s - 5); ctx.stroke(); }
    disc(ctx, l / 2 + 4, s / 2, 4, '#c9ccd1');                      // something small left on the mattress
  },
  wardrobe(ctx, l, s) {
    slab(ctx, 3, 3, l - 6, s - 6, '#3d424b', '#15171c');
    ctx.strokeStyle = '#15171c'; ctx.beginPath(); ctx.moveTo(l / 2, 4); ctx.lineTo(l / 2, s - 4); ctx.stroke();
    disc(ctx, l / 2 - 4, s / 2, 1.8, '#9ba0a8'); disc(ctx, l / 2 + 4, s / 2, 1.8, '#9ba0a8');
  },
  shelf(ctx, l, s) {
    slab(ctx, 2, 6, l - 4, s - 14, '#434851', '#191b20');
    for (let x = 6; x < l - 8; x += 7) slab(ctx, x, 9, 5, s - 20, x % 3 ? '#6c727d' : '#8a8f98');
  },
  table(ctx, l, s, piece) {
    slab(ctx, 5, 6, l - 10, s - 12, '#6b717c', '#2c3038');
    disc(ctx, 20, s / 2, 6, '#b5b8bd'); disc(ctx, 20, s / 2, 3.5, '#8a8f98');      // a plate, still laid
    disc(ctx, l - 22, s / 2 - 2, 6, '#b5b8bd'); slab(ctx, l / 2 - 2, s / 2 - 7, 4, 4, '#cfd1d5');
    if (piece.tipped) slab(ctx, l / 2 - 9, -3, 18, 8, '#4a4f59', '#22252b');      // a chair on its side
  },
  sideboard(ctx, l, s) {
    slab(ctx, 3, 8, l - 6, s - 16, '#4b505a', '#1c1e24');
    slab(ctx, 10, 12, 10, 6, '#9ea3ab'); disc(ctx, l - 18, s / 2, 4, '#7d838e');
  },
  stove(ctx, l, s) {
    slab(ctx, 4, 4, l - 8, s - 8, '#2f333a', '#0e0f13');
    disc(ctx, l / 2 - 7, s / 2 - 6, 5, '#565b65'); disc(ctx, l / 2 + 7, s / 2 + 6, 5, '#565b65');
  },
  counter(ctx, l, s) {
    slab(ctx, 2, 7, l - 4, s - 14, '#7a808a', '#33373f');
    slab(ctx, 12, 12, 14, 9, '#a8acb3', '#555a64'); disc(ctx, l - 20, s / 2, 5, '#3d424b');
  },
  crate(ctx, l, s) {
    slab(ctx, 6, 6, l - 12, s - 12, '#565b65', '#22252b');
    ctx.strokeStyle = '#22252b'; ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(l - 6, s - 6); ctx.moveTo(l - 6, 6); ctx.lineTo(6, s - 6); ctx.stroke();
  },
  barrel(ctx, l, s) {
    disc(ctx, l / 2, s / 2, 14, '#4d525c'); disc(ctx, l / 2, s / 2, 10, '#33373f'); disc(ctx, l / 2, s / 2, 9, '#5d636e');
  },
  desk(ctx, l, s) {
    slab(ctx, 4, 7, l - 8, s - 14, '#5a606b', '#24272e');
    slab(ctx, 14, 11, 16, 12, '#c4c6c9'); slab(ctx, 34, 14, 12, 9, '#a5a8ad'); disc(ctx, l - 16, s / 2 - 3, 4, '#2c3038');
  },
  armchair(ctx, l, s) {
    slab(ctx, 6, 6, l - 12, s - 12, '#666c77', '#2a2e36'); slab(ctx, 6, 6, l - 12, 8, '#4e545e');
  },
  tub(ctx, l, s) {
    slab(ctx, 3, 5, l - 6, s - 10, '#b9bcc1', '#5d626c'); slab(ctx, 9, 10, l - 18, s - 20, '#2b3037');
    disc(ctx, l - 12, s / 2, 2.5, '#15171c');
  },
  basin(ctx, l, s) {
    slab(ctx, 7, 4, l - 14, s - 16, '#b9bcc1', '#5d626c'); disc(ctx, l / 2, s / 2 - 4, 6, '#3b4049');
  },
  pew(ctx, l, s) {
    slab(ctx, 3, 12, l - 6, s - 24, '#4f545e', '#1f2228'); slab(ctx, 3, s - 16, l - 6, 4, '#363a42');
  },
  lectern(ctx, l, s) {
    slab(ctx, 9, 9, l - 18, s - 18, '#4f545e', '#1f2228'); slab(ctx, 12, 12, l - 24, s - 24, '#c4c6c9');
  },
  piano(ctx, l, s) {
    slab(ctx, 2, 5, l - 4, s - 12, '#1d1f24', '#08090b'); slab(ctx, 6, s - 15, l - 12, 6, '#c9cbcf');
    ctx.fillStyle = '#111317'; for (let x = 9; x < l - 10; x += 6) ctx.fillRect(x, s - 15, 2, 4);
  },
  cabinet(ctx, l, s) {
    slab(ctx, 4, 4, l - 8, s - 8, '#474c56', '#191b20'); slab(ctx, 9, 9, l - 18, s - 18, '#5f6570');
  },
  toybox(ctx, l, s) {
    slab(ctx, 7, 9, l - 14, s - 18, '#6f7580', '#2c3038');
    slab(ctx, 2, 3, 6, 6, '#a5a8ad'); slab(ctx, l - 9, s - 8, 6, 6, '#8a8f98'); disc(ctx, l - 6, 6, 3.5, '#b5b8bd'); // blocks, a ball
  },
  bench(ctx, l, s) {
    slab(ctx, 3, 10, l - 6, s - 22, '#565b65', '#22252b'); slab(ctx, 12, 13, 14, 8, '#3b4049');
  },
};
