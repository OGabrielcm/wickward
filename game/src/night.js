// One night in Wickward House: builds the house from a seed, then runs the rules each frame.
// The rules in one breath: light shows the way and calls the Hush; running is fast and loud;
// a held beam drives it off, less each time; three fuses open the front door.
import { HUSH, TILE, VIEW_H, VIEW_W, ZOOM } from './config.js';
import { seededRandom } from './rng.js';
import { buildFloorplan, roomAt } from './house/floorplan.js';
import { furnishHouse, nearestWardrobe } from './house/furniture.js';
import { beamRange, createTorch, drainBattery, loadCell, toggleTorch } from './light/torch.js';
import { hasLineOfSight } from './light/visibility.js';
import { createPlayer, hurtPlayer, walkPlayer } from './player/player.js';
import { wasPressed } from './player/input.js';
import { createHush, hushHears, noteThePlayerHiding, retreat, updateHush } from './creature/hush.js';
import { pickupWithinReach, scatterPickups } from './items/pickups.js';
import { createErrand, fitFuses, hasSteppedOutside, isAtFuseBox, whatToDoNext } from './items/objectives.js';
import { paintHouse } from './render/housePainter.js';
import * as sound from './audio/soundscape.js';

export function beginNight(seed, soundscape) {
  const rng = seededRandom(seed);
  const plan = buildFloorplan(rng);
  const pieces = furnishHouse(plan, rng);
  const hall = plan.entry;
  const farRoom = plan.rooms.reduce((far, room) => (Math.hypot(room.cx - hall.cx, room.cy - hall.cy) > Math.hypot(far.cx - hall.cx, far.cy - hall.cy) ? room : far));
  const night = {
    seed, rng, plan, pieces,
    houseImage: paintHouse(plan, pieces, seededRandom(seed ^ 0x51ed)),
    player: createPlayer((hall.x0 + 4.5) * TILE, (hall.y1 - 0.5) * TILE),
    torch: createTorch(),
    hush: createHush(farRoom.cx, farRoom.cy),
    pickups: scatterPickups(plan, rng),
    errand: createErrand(),
    camera: { x: 0, y: 0 },
    phase: 'title', time: 0, clock: 0, dread: 0, hurtFlash: 0, beamRange: 0,
    ripples: [], message: null, prompt: '', room: hall.name, task: '', sound: soundscape,
  };
  night.player.aim = -Math.PI / 2;
  centreCamera(night, 1);
  night.task = whatToDoNext(plan, night.errand);
  return night;
}

export function tell(night, text, seconds = 4.5) {
  night.message = { text, since: night.time, until: night.time + seconds };
}

export function updateNight(night, input, dt) {
  night.time += dt;
  night.hurtFlash = Math.max(0, night.hurtFlash - dt * 1.8);
  for (const ripple of night.ripples) ripple.age += dt;
  night.ripples = night.ripples.filter((ripple) => ripple.age < 1.1);
  if (night.phase === 'title') {
    if (input.anyKey) { night.phase = 'playing'; tell(night, 'The fuses are out of the box. The front door will not open without them.', 6); }
    return;
  }
  if (night.phase !== 'playing') return;
  night.clock += dt;
  const { player, torch, plan, hush } = night;

  if (wasPressed(input, 'click', 'f') && !player.hiddenIn && toggleTorch(torch)) sound.playTorchClick(night.sound);
  if (wasPressed(input, 'e', ' ', 'Enter')) useWhatIsInReach(night);

  const footfall = walkPlayer(player, input, plan, night.camera, dt);
  if (footfall) { sound.playFootstep(night.sound, player.gait); makeNoise(night, footfall); }
  drainBattery(torch, dt, night.time);
  night.beamRange = player.hiddenIn ? 0 : beamRange(torch);
  gatherWhatIsUnderfoot(night);

  const happened = updateHush(hush, night, dt);
  if (happened) reactToHush(night, happened);

  const distance = Math.hypot(hush.x - player.x, hush.y - player.y);
  const hunting = hush.state === 'stalk' || hush.state === 'rush';
  const wanted = Math.max(0, 1 - distance / 620) * (hunting ? 1 : 0.45);
  night.dread += (wanted - night.dread) * Math.min(1, dt * 2.5);
  sound.breatheWithDread(night.sound, night.dread, dt);

  night.room = roomAt(plan, player.x, player.y).name;
  night.task = whatToDoNext(plan, night.errand);
  night.prompt = promptForWhatIsInReach(night);
  centreCamera(night, Math.min(1, dt * 6));
  if (hasSteppedOutside(plan, player)) { night.phase = 'escaped'; sound.playDaylight(night.sound); }
}

function makeNoise(night, noise) {
  night.ripples.push({ x: noise.x, y: noise.y, carries: Math.min(noise.carries, 420), age: 0 });
  const turnedItsHead = hushHears(night.hush, night.plan, noise);
  if (noise.kind === 'bell') { night.hush.state = 'stalk'; night.hush.lastKnown = { x: noise.x, y: noise.y }; }
  return turnedItsHead;
}

function gatherWhatIsUnderfoot(night) {
  const item = pickupWithinReach(night.pickups, night.player);
  if (!item || night.player.hiddenIn) return;
  item.taken = true;
  sound.playPickup(night.sound);
  if (item.kind === 'fuse') { night.errand.carrying++; tell(night, 'A fuse. Heavier than it looks, and it rattles.'); makeNoise(night, { x: item.x, y: item.y, carries: 190, kind: 'clank' }); }
  else if (item.kind === 'cell') { loadCell(night.torch); tell(night, `A torch cell. ${Math.ceil(night.torch.charge)}% now.`, 3); }
  else { night.errand.notesRead++; tell(night, item.text, 9); }
}

function useWhatIsInReach(night) {
  const { player, plan, torch } = night;
  if (player.hiddenIn) {
    player.hiddenIn = null;
    tell(night, 'You ease the wardrobe door open.', 2.5);
    return;
  }
  if (isAtFuseBox(plan, player) && night.errand.carrying > 0) {
    const clatter = fitFuses(plan, night.errand);
    makeNoise(night, clatter);
    if (clatter.kind === 'bell') { sound.playBell(night.sound); tell(night, 'The latch drops. The house bell rings. Everything heard that.', 7); }
    else { sound.playClank(night.sound); tell(night, 'The fuse seats with a crack that carries.'); }
    return;
  }
  const wardrobe = nearestWardrobe(plan, player.x, player.y, 50);
  if (wardrobe) {
    player.hiddenIn = wardrobe;
    torch.lit = false;
    noteThePlayerHiding(night.hush, plan, player);
    tell(night, night.hush.sawYouHide ? 'You pull the door shut. It watched you do it.' : 'You pull the wardrobe door shut and hold your breath.', 3.5);
  }
}

function promptForWhatIsInReach(night) {
  const { player, plan } = night;
  if (player.hiddenIn) return 'E  step out';
  if (isAtFuseBox(plan, player)) return night.errand.carrying ? 'E  fit the fuse' : `fuse box: ${night.errand.fitted} of 3 fitted`;
  if (nearestWardrobe(plan, player.x, player.y, 50)) return 'E  hide in the wardrobe';
  return '';
}

function reactToHush(night, happened) {
  const { player, hush } = night;
  if (happened.kind === 'drivenOff') { sound.playRecoil(night.sound); tell(night, happened.lesson); }
  else if (happened.kind === 'lostYou') tell(night, happened.lesson, 5);
  else if (happened.kind === 'rushing') sound.playRush(night.sound);
  else if (happened.kind === 'noticed' && night.torch.lit) tell(night, 'Something has seen your light.', 3);
  else if (happened.kind === 'struck' || happened.kind === 'draggedOut') {
    if (happened.kind === 'draggedOut') { player.hiddenIn = null; player.mercy = 0; tell(night, 'The wardrobe door opens from the outside.', 4); }
    if (!hurtPlayer(player)) return;
    night.hurtFlash = 1;
    sound.playStruck(night.sound);
    if (player.nerve <= 0) return dropTheTorch(night);
    retreat(hush, night);
    tell(night, player.nerve === 1 ? 'It has your scent now. One more and you stay.' : 'Cold hands, then gone. It will be back.', 4.5);
  }
}

// The end: the torch falls and keeps burning, so the last thing lit is what stands over you.
export function dropTheTorch(night) {
  const { player, hush } = night;
  night.phase = 'dead';
  player.aim = Math.atan2(hush.y - player.y, hush.x - player.x) + 0.25;
  night.beamRange = 170;
  night.torch.lit = night.torch.charge > 0;
}

export function centreCamera(night, ease) {
  const { player, plan, camera } = night;
  const wide = VIEW_W / ZOOM, tall = VIEW_H / ZOOM;
  const lookX = player.x + Math.cos(player.aim) * 120 - wide / 2;
  const lookY = player.y + Math.sin(player.aim) * 60 - tall / 2;
  const maxX = plan.w * TILE - wide, maxY = plan.h * TILE - tall + 30;
  camera.x += (Math.max(0, Math.min(maxX, lookX)) - camera.x) * ease;
  camera.y += (Math.max(-20, Math.min(maxY, lookY)) - camera.y) * ease;
}

// How brightly its eyes give the torch back: only when it has a clear line to you and stands
// beyond the beam, which is exactly when you most need to know it is there.
export function eyeshineStrength(night) {
  const { player, hush, plan } = night;
  const distance = Math.hypot(hush.x - player.x, hush.y - player.y);
  if (distance > HUSH.sightRange + 80 || distance < night.beamRange * 0.7 || !hasLineOfSight(plan, player, hush)) return 0;
  return Math.min(0.9, 0.25 + (1 - distance / (HUSH.sightRange + 80)) * (night.torch.lit ? 0.9 : 0.5));
}
