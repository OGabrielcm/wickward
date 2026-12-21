// The way out: carry fuses to the box by the front door. The last one throws the latch and rings
// the house bell, which tells everything in the house exactly where you are standing.
import { GOAL, TILE } from '../config.js';
import { unlockFrontDoor } from '../house/floorplan.js';

export function createErrand() {
  return { carrying: 0, fitted: 0, notesRead: 0, bellRung: false };
}

export function isAtFuseBox(plan, player) {
  return Math.hypot(plan.fuseBox.px - player.x, plan.fuseBox.py - player.y) < 62;
}

// Fits every fuse in hand. Returns the clatter it makes, or null when there was nothing to fit.
export function fitFuses(plan, errand) {
  if (errand.carrying === 0) return null;
  errand.fitted += errand.carrying;
  errand.carrying = 0;
  plan.fuseBox.fuses = errand.fitted;
  if (errand.fitted >= GOAL.fuses && !errand.bellRung) {
    errand.bellRung = true;
    unlockFrontDoor(plan);
    return { x: plan.fuseBox.px, y: plan.fuseBox.py, carries: 2400, kind: 'bell' };
  }
  return { x: plan.fuseBox.px, y: plan.fuseBox.py, carries: 260, kind: 'clank' };
}

export function hasSteppedOutside(plan, player) {
  return plan.unlocked && player.y > (plan.frontDoor.y + 0.45) * TILE;
}

export function whatToDoNext(plan, errand) {
  if (errand.bellRung) return 'The latch is off. The front door, now.';
  if (errand.carrying > 0) return `Carry ${errand.carrying === 1 ? 'the fuse' : 'the fuses'} back to the box by the front door.`;
  return `Find the fuses. ${GOAL.fuses - errand.fitted} still missing.`;
}

export function drawFuseBox(ctx, plan, time) {
  const { x, y, fuses } = plan.fuseBox;
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = '#23262c'; ctx.fillRect(px + 5, py + 5, TILE - 10, TILE - 10);
  ctx.strokeStyle = '#7d838e'; ctx.lineWidth = 1.5; ctx.strokeRect(px + 5.5, py + 5.5, TILE - 11, TILE - 11);
  for (let slot = 0; slot < GOAL.fuses; slot++) {
    ctx.fillStyle = slot < fuses ? '#f1f1f1' : '#0b0c0f';
    ctx.fillRect(px + 10 + slot * 8, py + 12, 5, 16);
  }
  if (plan.unlocked) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(time * 9)})`;
    ctx.fillRect(px + 16, py + 31, 8, 3);
  }
}
