// WICKWARD: every tuning number in one place, so the rest of the game reads as rules, not digits.

export const TILE = 40;
export const VIEW_W = 1280;
export const VIEW_H = 800;
// The camera sits close: one and a half rooms fill the frame, so the dark starts just past the beam.
export const ZOOM = 1.5;

// The house is a grid of rooms; each room is ROOM_W x ROOM_H floor tiles with one tile of wall between.
export const HOUSE = { cols: 5, rows: 4, roomW: 9, roomH: 7, extraDoors: 6 };

// One colour only: lamp amber on a cold near-black. Everything lit is tinted by it.
export const PALETTE = {
  night: '#04050a',
  amber: '#ffb24a',
  amberDeep: '#c9741c',
  amberPale: '#ffe2b0',
  ink: '#000000',
  bone: '#d9d2c4',
};

export const TORCH = {
  spread: 0.62,          // half-angle of the cone, radians
  range: 390,            // pixels the beam reaches on a full cell
  rays: 150,
  glowRadius: 78,        // what a body can sense around itself with the torch off
  drainPerSecond: 0.95,  // percent of battery per second while lit
  cellCharge: 34,        // percent one found cell gives back
  startCharge: 64,
  flickerBelow: 18,
};

export const PLAYER = {
  radius: 11,
  sneak: 56, walk: 108, run: 186,
  // how far each kind of footstep carries through the house
  noise: { sneak: 0, walk: 120, run: 320 },
  nerve: 3,
  mercySeconds: 1.6,
};

export const HUSH = {
  radius: 13,
  drift: 44, listen: 74, stalk: 82, rush: 182,
  sightRange: 540,       // it sees a lit torch from this far, along a clear line
  touchRange: 24,
  firstFlinch: 0.35,     // seconds in the beam before it recoils, the first time
  flinchLearned: 0.5,    // every recoil teaches it to stand the light this much longer
  wardrobeLessons: 2,    // hide this often and it starts opening wardrobes
};

export const GOAL = { fuses: 3, cells: 6, notes: 4 };
