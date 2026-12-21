// What is worth crossing a dark room for: three fuses for the front door, a few torch cells,
// and the notes the last people left, which say in plain words how the Hush behaves.
import { GOAL, TILE } from '../config.js';
import { FLOOR } from '../house/floorplan.js';

const NOTES = [
  'Porter\'s log: "It comes to a lit torch. Hold the beam on it and it goes. It went quicker the first night."',
  'Pinned to a door: "Running fetches it. Walk. In the dormitories, do not even walk."',
  'A child\'s hand: "we hid in the wardrobe two times. the third time it opened the door"',
  'Warden\'s memo: "Three fuses are out of the box by the front door. Put them back and the latch lets go."',
];

export function scatterPickups(plan, rng) {
  const far = plan.rooms.filter((room) => room.id !== plan.entry.id)
    .sort((a, b) => distanceFromEntry(plan, b) - distanceFromEntry(plan, a));
  const pickups = [];
  // fuses go in the three farthest rooms that do not sit side by side, so each is its own journey
  const fuseRooms = [];
  for (const room of far) {
    if (fuseRooms.length < GOAL.fuses && fuseRooms.every((taken) => Math.abs(taken.col - room.col) + Math.abs(taken.row - room.row) > 1)) fuseRooms.push(room);
  }
  for (const room of fuseRooms) pickups.push(dropIn(plan, room, 'fuse', rng));
  const others = rng.shuffle(plan.rooms.filter((room) => !fuseRooms.includes(room)));
  for (let i = 0; i < GOAL.cells; i++) pickups.push(dropIn(plan, others[i % others.length], 'cell', rng));
  for (let i = 0; i < GOAL.notes; i++) pickups.push({ ...dropIn(plan, i === 0 ? plan.entry : others[(i + GOAL.cells) % others.length], 'note', rng), text: NOTES[i] });
  return pickups;
}

function distanceFromEntry(plan, room) {
  return Math.abs(room.col - plan.entry.col) + Math.abs(room.row - plan.entry.row);
}

function dropIn(plan, room, kind, rng) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const tx = rng.int(room.x0, room.x1), ty = rng.int(room.y0, room.y1);
    if (plan.cells[ty * plan.w + tx] !== FLOOR) continue;
    return { kind, x: (tx + rng.range(0.3, 0.7)) * TILE, y: (ty + rng.range(0.3, 0.7)) * TILE, taken: false, room: room.id, turn: rng.range(0, 6) };
  }
  return { kind, x: room.cx, y: room.cy, taken: false, room: room.id, turn: 0 };
}

export function pickupWithinReach(pickups, player, reach = 30) {
  return pickups.find((item) => !item.taken && Math.hypot(item.x - player.x, item.y - player.y) < reach) || null;
}

export function drawPickups(ctx, pickups, time) {
  for (const item of pickups) {
    if (item.taken) continue;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.turn);
    if (item.kind === 'fuse') {
      ctx.fillStyle = '#d7d9dc'; ctx.fillRect(-9, -4, 18, 8);
      ctx.fillStyle = '#6a6f79'; ctx.fillRect(-9, -4, 4, 8); ctx.fillRect(5, -4, 4, 8);
      ctx.fillStyle = '#f4f4f4'; ctx.fillRect(-3, -1, 6, 2);
    } else if (item.kind === 'cell') {
      ctx.fillStyle = '#9da2aa'; ctx.fillRect(-7, -3.5, 13, 7);
      ctx.fillStyle = '#e8e9eb'; ctx.fillRect(6, -1.5, 2.5, 3);
    } else {
      ctx.fillStyle = '#c9cacb'; ctx.fillRect(-7, -9, 14, 18);
      ctx.fillStyle = '#6a6f79'; for (let line = -6; line < 7; line += 3) ctx.fillRect(-5, line, 10, 1);
    }
    ctx.restore();
    // a glint, so a fuse at the edge of the beam still catches the eye
    const glint = 0.35 + 0.3 * Math.sin(time * 3 + item.turn * 4);
    ctx.fillStyle = `rgba(255,255,255,${glint})`;
    ctx.fillRect(item.x - 1, item.y - 6, 2, 2);
  }
}
