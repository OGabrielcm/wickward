// What the Hush remembers. It is the reason no trick works for ever: each time the beam drives
// it off it stands the light a little longer, and a wardrobe that saved you twice is one it opens.
import { HUSH } from '../config.js';

export function createMemory() {
  return { timesDrivenOff: 0, timesLostAtWardrobe: 0, roomsHeardIn: new Map(), lastLesson: '' };
}

export function secondsItStandsTheBeam(memory) {
  return HUSH.firstFlinch + memory.timesDrivenOff * HUSH.flinchLearned;
}

export function learnFromBeingDrivenOff(memory) {
  memory.timesDrivenOff++;
  memory.lastLesson = memory.timesDrivenOff === 1 ? 'It shrinks from the light.' : 'It stood the light longer that time.';
  return memory.lastLesson;
}

export function learnFromLosingYouAtAWardrobe(memory) {
  memory.timesLostAtWardrobe++;
  memory.lastLesson = opensWardrobes(memory) ? 'It has learned where you hide.' : 'It waits outside. Then it goes.';
  return memory.lastLesson;
}

export function opensWardrobes(memory) {
  return memory.timesLostAtWardrobe >= HUSH.wardrobeLessons;
}

// It drifts toward the rooms it has heard you in most, so a favourite route stops being safe.
export function rememberNoiseInRoom(memory, roomId) {
  memory.roomsHeardIn.set(roomId, (memory.roomsHeardIn.get(roomId) || 0) + 1);
}

export function roomItSuspectsMost(memory, rooms, rng) {
  let best = null, bestCount = 1;
  for (const [roomId, count] of memory.roomsHeardIn) if (count > bestCount) { best = rooms[roomId]; bestCount = count; }
  return best && rng.chance(0.55) ? best : rng.pick(rooms);
}

// The closer it has come to knowing you, the faster it hunts.
export function huntingSpeedBonus(memory) {
  return Math.min(34, (memory.timesDrivenOff + memory.timesLostAtWardrobe) * 6);
}
