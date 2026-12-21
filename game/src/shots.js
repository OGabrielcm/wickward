// Stages the four moments the screenshots show (index.html?shot=name&seed=n). Each one only
// sets the night's state: where the porter and the Hush stand, the charge left, what was learned.
// The picture itself is drawn by drawFrame, the same code that draws play.
import { TILE } from './config.js';
import { FLOOR, cellAt, roomAt, unlockFrontDoor } from './house/floorplan.js';
import { beamRange, drainBattery } from './light/torch.js';
import { centreCamera, dropTheTorch, tell } from './night.js';
import { whatToDoNext } from './items/objectives.js';

export function stageScreenshot(night, shot) {
  night.phase = 'playing';
  night.time = 12.4;
  ({ torch: stageHalfSeenInTheDoorway, footfall: stageEyesBeyondADyingTorch, death: stageTheHouseKeepsYou, escape: stageOutBeforeMorning }[shot] || stageHalfSeenInTheDoorway)(night);
  const { player, torch } = night;
  drainBattery(torch, 0, night.time);
  if (night.phase === 'dead') dropTheTorch(night);
  else night.beamRange = beamRange(torch);
  if (night.message) night.message.since -= 2;      // the line has been on screen a moment already
  night.room = roomAt(night.plan, player.x, player.y).name;
  night.task = whatToDoNext(night.plan, night.errand);
  centreCamera(night, 1);
}

// A doorway between two side-by-side rooms with a clear run of floor up to it and standing room beyond.
function doorwaysWithAClearRun(plan, side) {
  return plan.doors.filter((door) => {
    if (!door.across || door.rooms.includes(plan.entry.id)) return false;
    for (let step = 1; step <= 5; step++) if (cellAt(plan, door.x - side * step, door.y) !== FLOOR) return false;
    for (let step = 1; step <= 4; step++) if (cellAt(plan, door.x + side * step, door.y) !== FLOOR) return false;
    return cellAt(plan, door.x + side, door.y + 1) === FLOOR && cellAt(plan, door.x + side * 2, door.y + 1) === FLOOR;
  });
}

function stageHalfSeenInTheDoorway(night) {
  const { plan, player, hush, torch, errand } = night;
  const door = doorwaysWithAClearRun(plan, 1)[0] || plan.doors[0];
  player.x = (door.x - 3.4) * TILE; player.y = (door.y + 0.4) * TILE;
  hush.x = (door.x + 1.5) * TILE; hush.y = (door.y + 1.0) * TILE;
  player.aim = Math.atan2((door.y + 0.62) * TILE - player.y, (door.x + 0.5) * TILE - player.x);
  hush.heading = Math.atan2(player.y - hush.y, player.x - hush.x) + 0.35;
  hush.state = 'stalk'; hush.limbs = 1.1; hush.memory.timesDrivenOff = 2;
  hush.memory.lastLesson = 'It stood the light longer that time.';
  torch.charge = 41; player.nerve = 2; player.gait = 'walk'; player.loudness = 0.4;
  errand.fitted = 1; errand.carrying = 1; plan.fuseBox.fuses = 1;
  night.clock = 252; night.dread = 0.75;
  night.ripples.push({ x: player.x - 30, y: player.y + 4, carries: 120, age: 0.35 });
  tell(night, 'It stood the light longer that time.', 6);
}

function stageEyesBeyondADyingTorch(night) {
  const { plan, player, hush, torch, errand } = night;
  const doors = doorwaysWithAClearRun(plan, -1);
  const door = doors[doors.length - 1] || plan.doors[1];
  player.x = (door.x + 3.0) * TILE; player.y = (door.y + 0.5) * TILE;
  hush.x = (door.x - 2.6) * TILE; hush.y = (door.y + 0.62) * TILE;
  player.aim = Math.PI + 0.06;
  hush.heading = 0.1; hush.limbs = 2.4; hush.state = 'stalk'; hush.memory.timesLostAtWardrobe = 2;
  torch.charge = 14; player.nerve = 1; player.gait = 'run'; player.loudness = 1; player.stride = 20;
  errand.fitted = 2; errand.carrying = 1; plan.fuseBox.fuses = 2;
  night.clock = 431; night.dread = 0.9; night.time = 12.31;
  for (const [back, age] of [[0, 0.12], [46, 0.45], [92, 0.8]]) night.ripples.push({ x: player.x + back, y: player.y, carries: 320, age });
  tell(night, 'Running fetches it. It has learned where you hide.', 6);
}

function stageTheHouseKeepsYou(night) {
  const { plan, player, hush, torch, errand } = night;
  const room = plan.rooms.find((candidate) => candidate.kind === 'nursery') || plan.rooms[1];
  player.x = room.cx - 40; player.y = room.cy - 6; player.aim = 0.4; player.nerve = 0;
  hush.x = player.x + 62; hush.y = player.y + 20; hush.heading = Math.PI + 0.3; hush.limbs = 2;
  hush.memory.timesDrivenOff = 3; hush.memory.lastLesson = 'It stood the light longer that time.';
  torch.charge = 3; torch.cellsFound = 2;
  errand.fitted = 2; plan.fuseBox.fuses = 2;
  night.clock = 547; night.dread = 1; night.phase = 'dead';
}

function stageOutBeforeMorning(night) {
  const { plan, player, hush, torch, errand } = night;
  unlockFrontDoor(plan);
  errand.fitted = 3; errand.bellRung = true; plan.fuseBox.fuses = 3;
  player.x = (plan.frontDoor.x + 0.5) * TILE; player.y = (plan.frontDoor.y + 0.5) * TILE; player.aim = Math.PI / 2; player.nerve = 1;
  hush.x = player.x - 60; hush.y = player.y - 190; hush.heading = Math.PI / 2 - 0.3; hush.state = 'rush';
  hush.memory.timesDrivenOff = 4; hush.memory.timesLostAtWardrobe = 2; hush.memory.lastLesson = 'It has learned where you hide.';
  torch.charge = 7; torch.cellsFound = 4;
  night.clock = 683; night.dread = 0.5; night.phase = 'escaped';
}
