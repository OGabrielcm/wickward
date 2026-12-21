// The Hush: the one thing in the dark. It hunts by sound, comes to a lit torch from across the
// house, and recoils when the beam holds it, a little less each time. It is only ever drawn as a
// black shape, so what the player sees of it is whatever the cone happens to catch.
import { HUSH, TORCH, ZOOM } from '../config.js';
import { roomAt } from '../house/floorplan.js';
import { hasLineOfSight, isCaughtInBeam } from '../light/visibility.js';
import { slideAgainstWalls } from '../player/player.js';
import { findRoute } from './pathfinding.js';
import {
  createMemory, huntingSpeedBonus, learnFromBeingDrivenOff, learnFromLosingYouAtAWardrobe,
  opensWardrobes, rememberNoiseInRoom, roomItSuspectsMost, secondsItStandsTheBeam,
} from './learning.js';

export function createHush(x, y) {
  return {
    x, y, heading: 0, state: 'drift', route: [], goal: null, repath: 0, stateTime: 0,
    secondsInBeam: 0, lastKnown: null, sawYouHide: false, limbs: 0, blockedFor: 0, memory: createMemory(),
  };
}

// One step of its mind. Returns what happened, for the game to act on: null, or
// { kind: 'drivenOff' | 'struck' | 'draggedOut' | 'lostYou' | 'noticed', lesson? }.
export function updateHush(hush, world, dt) {
  const { plan, player, torch, rng } = world;
  const distance = Math.hypot(player.x - hush.x, player.y - hush.y);
  const clearLine = distance < HUSH.sightRange && hasLineOfSight(plan, hush, player);
  const seesYou = !player.hiddenIn && clearLine && (torch.lit || distance < 120);
  hush.stateTime += dt;
  hush.repath -= dt;
  if (seesYou) hush.lastKnown = { x: player.x, y: player.y };

  const beamOnIt = torch.lit && !player.hiddenIn && isCaughtInBeam(plan, player, player.aim, TORCH.spread, world.beamRange, hush);
  if (beamOnIt && hush.state !== 'recoil') {
    hush.secondsInBeam += dt;
    if (hush.secondsInBeam > secondsItStandsTheBeam(hush.memory)) return recoilFromLight(hush, world);
  } else hush.secondsInBeam = Math.max(0, hush.secondsInBeam - dt * 0.6);

  if (hush.state === 'drift') {
    if (seesYou) return beginStalking(hush);
    if (!hush.route.length) headFor(hush, plan, roomCentre(roomItSuspectsMost(hush.memory, plan.rooms, rng)));
    followRoute(hush, plan, HUSH.drift, dt);
  } else if (hush.state === 'listen') {
    if (seesYou) return beginStalking(hush);
    if (hush.route.length) { followRoute(hush, plan, HUSH.listen, dt); hush.stateTime = 0; }
    else if (hush.stateTime > 2.6) hush.state = 'drift';
    else hush.heading += Math.sin(hush.stateTime * 3) * dt * 2.2;      // stands, turning its head
  } else if (hush.state === 'stalk') {
    if (seesYou && distance < 175) { hush.state = 'rush'; hush.stateTime = 0; return { kind: 'rushing' }; }
    if (hush.repath <= 0 && hush.lastKnown) { headFor(hush, plan, hush.lastKnown); hush.repath = 0.35; }
    followRoute(hush, plan, HUSH.stalk + huntingSpeedBonus(hush.memory), dt);
    if (!seesYou && !hush.route.length) return searchWhereItLostYou(hush, world);
  } else if (hush.state === 'rush') {
    if (distance < HUSH.touchRange && !player.hiddenIn) return { kind: 'struck' };
    if (hush.stateTime > 2.4 || player.hiddenIn) { hush.state = 'stalk'; hush.stateTime = 0; return null; }
    // Straight at you when nothing is in the way; round the furniture, door by door, when something is.
    // A table between you and it buys a second, never safety.
    const speed = HUSH.rush + huntingSpeedBonus(hush.memory);
    if (hush.blockedFor > 0) hush.blockedFor -= dt;
    else if (clearLine && chaseStraight(hush, plan, player, speed, dt) > speed * dt * 0.4) return null;
    else hush.blockedFor = 0.5;
    if (hush.repath <= 0 || !hush.route.length) { headFor(hush, plan, player); hush.repath = 0.25; }
    followRoute(hush, plan, speed, dt);
  } else if (hush.state === 'recoil') {
    followRoute(hush, plan, 150, dt);
    if (!hush.route.length || hush.stateTime > 5) { hush.state = 'drift'; hush.route = []; }
  }
  return null;
}

function beginStalking(hush) {
  hush.state = 'stalk';
  hush.stateTime = 0;
  hush.repath = 0;
  return { kind: 'noticed' };
}

function recoilFromLight(hush, world) {
  const lesson = learnFromBeingDrivenOff(hush.memory);
  retreat(hush, world);
  return { kind: 'drivenOff', lesson };
}

// Goes somewhere far from the player: used when the beam drives it off and after it has struck.
export function retreat(hush, world) {
  const { plan, player, rng } = world;
  let refuge = plan.rooms[0], far = 0;
  for (let i = 0; i < 5; i++) {
    const room = rng.pick(plan.rooms);
    const d = Math.hypot(room.cx - player.x, room.cy - player.y);
    if (d > far) { far = d; refuge = room; }
  }
  hush.state = 'recoil';
  hush.stateTime = 0;
  hush.secondsInBeam = 0;
  headFor(hush, plan, roomCentre(refuge));
}

function searchWhereItLostYou(hush, world) {
  const { player, rng } = world;
  const closeToHidingPlace = player.hiddenIn && Math.hypot(player.x - hush.x, player.y - hush.y) < 90;
  hush.state = 'listen';
  hush.stateTime = 0;
  if (!closeToHidingPlace) return null;
  if (hush.sawYouHide || (opensWardrobes(hush.memory) && rng.chance(0.65))) return { kind: 'draggedOut' };
  return { kind: 'lostYou', lesson: learnFromLosingYouAtAWardrobe(hush.memory) };
}

// A sound reaches it. Idle, it goes to look; hunting blind, it corrects its guess.
export function hushHears(hush, plan, noise) {
  if (Math.hypot(noise.x - hush.x, noise.y - hush.y) > noise.carries) return false;
  rememberNoiseInRoom(hush.memory, roomAt(plan, noise.x, noise.y).id);
  if (hush.state === 'drift' || hush.state === 'listen') {
    hush.state = 'listen';
    hush.stateTime = 0;
    headFor(hush, plan, noise);
    return true;
  }
  if (hush.state === 'stalk') hush.lastKnown = { x: noise.x, y: noise.y };
  return false;
}

export function noteThePlayerHiding(hush, plan, player) {
  hush.sawYouHide = Math.hypot(player.x - hush.x, player.y - hush.y) < 240 && hasLineOfSight(plan, hush, player);
  if (hush.state === 'rush') hush.state = 'stalk';
}

function roomCentre(room) {
  return { x: room.cx, y: room.cy };
}

function headFor(hush, plan, point) {
  hush.goal = point;
  hush.route = findRoute(plan, hush, point);
}

function followRoute(hush, plan, speed, dt) {
  const next = hush.route[0];
  if (!next) return;
  const dx = next.x - hush.x, dy = next.y - hush.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 7) { hush.route.shift(); return; }
  stride(hush, dx / distance, dy / distance, speed, dt);
}

function chaseStraight(hush, plan, target, speed, dt) {
  const dx = target.x - hush.x, dy = target.y - hush.y;
  const distance = Math.hypot(dx, dy) || 1;
  const before = { x: hush.x, y: hush.y };
  slideAgainstWalls(plan, hush, (dx / distance) * speed * dt, (dy / distance) * speed * dt, HUSH.radius - 4);
  hush.heading = Math.atan2(dy, dx);
  hush.limbs += speed * dt * 0.09;
  hush.route = [];
  return Math.hypot(hush.x - before.x, hush.y - before.y);      // how far it really got
}

function stride(hush, ux, uy, speed, dt) {
  hush.x += ux * speed * dt;
  hush.y += uy * speed * dt;
  const want = Math.atan2(uy, ux);
  const turn = Math.atan2(Math.sin(want - hush.heading), Math.cos(want - hush.heading));
  hush.heading += turn * Math.min(1, dt * 7);
  hush.limbs += speed * dt * 0.09;
}

// A long body low to the floor, four limbs too long for it, a small head. Ink only: no detail to
// read, so the beam shows its outline and nothing that would make it familiar.
export function drawHush(ctx, hush) {
  ctx.save();
  ctx.translate(hush.x, hush.y);
  ctx.rotate(hush.heading);
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [side, along, phase] of [[1, 9, 0], [-1, 9, Math.PI], [1, -12, Math.PI], [-1, -12, 0]]) {
    const reach = Math.sin(hush.limbs + phase) * 9;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(along, side * 5);
    ctx.lineTo(along + 6 + reach * 0.4, side * 21);
    ctx.lineTo(along + 15 + reach, side * 34);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    for (const finger of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(along + 15 + reach, side * 34);
      ctx.lineTo(along + 22 + reach + finger * 5, side * (38 + Math.abs(finger) * -3) + finger * 4);
      ctx.stroke();
    }
  }
  ctx.beginPath(); ctx.ellipse(-3, 0, 21, 8.5, 0, 0, Math.PI * 2); ctx.fill();   // body
  ctx.beginPath(); ctx.ellipse(-26, 0, 9, 3.4, 0, 0, Math.PI * 2); ctx.fill();   // what trails behind
  ctx.beginPath(); ctx.ellipse(19, 0, 8, 6.2, 0, 0, Math.PI * 2); ctx.fill();    // head
  ctx.restore();
}

// Past the reach of the beam, two points of returned light are all that says it is looking back.
export function drawEyeshine(screen, hush, camera, strength) {
  if (strength <= 0) return;
  screen.save();
  screen.translate((hush.x - camera.x) * ZOOM, (hush.y - camera.y) * ZOOM);
  screen.rotate(hush.heading);
  screen.scale(ZOOM, ZOOM);
  screen.globalAlpha = strength;
  screen.fillStyle = '#ffe2b0';
  screen.shadowColor = '#ffb24a';
  screen.shadowBlur = 7;
  screen.beginPath(); screen.arc(22, -2.6, 1.5, 0, Math.PI * 2); screen.arc(22, 2.6, 1.5, 0, Math.PI * 2); screen.fill();
  screen.restore();
}
