// The three screens that are not the night itself: the title, the death, and the way out.
// Each is drawn over the frozen house, so the room you ended in is still there behind the words.
import { GOAL, PALETTE, VIEW_H, VIEW_W } from '../config.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const MONO = '"Courier New", Courier, monospace';

function veil(screen, alpha) {
  screen.fillStyle = `rgba(2,3,6,${alpha})`;
  screen.fillRect(0, 0, VIEW_W, VIEW_H);
}

// A band of dark that fades toward the middle of the frame, for words to sit on.
function band(screen, fromY, toY) {
  const shade = screen.createLinearGradient(0, fromY, 0, toY);
  shade.addColorStop(0, 'rgba(2,3,6,0.96)');
  shade.addColorStop(0.7, 'rgba(2,3,6,0.8)');
  shade.addColorStop(1, 'rgba(2,3,6,0)');
  screen.fillStyle = shade;
  screen.fillRect(0, Math.min(fromY, toY), VIEW_W, Math.abs(toY - fromY));
}

function heading(screen, text, y, size, colour = PALETTE.amber) {
  screen.font = `${size}px ${SERIF}`;
  screen.textAlign = 'center';
  screen.fillStyle = colour;
  const spaced = text.split('').join('\u2009');
  screen.fillText(spaced, VIEW_W / 2, y);
}

function line(screen, text, y, size = 16, alpha = 0.8, font = MONO) {
  screen.font = `${size}px ${font}`;
  screen.textAlign = 'center';
  screen.fillStyle = `rgba(255,214,150,${alpha})`;
  screen.fillText(text, VIEW_W / 2, y);
}

export function drawTitleScreen(screen, time) {
  veil(screen, 0.62);
  heading(screen, 'WICKWARD', 250, 108);
  line(screen, 'You are the night porter. The house has one other thing in it.', 312, 22, 0.9, SERIF);
  const rules = [
    'WASD  walk          SHIFT  run (loud)          C / CTRL  creep (silent)',
    'MOUSE  aim the torch          CLICK / F  torch on, off          E  hide in a wardrobe, fit fuses',
    '',
    'It comes to a lit torch. It leaves a held beam, less each time. It follows every running step.',
    'Find three fuses. Feed the box by the front door. Leave.',
  ];
  rules.forEach((text, index) => line(screen, text, 400 + index * 30, 15, 0.78));
  if (Math.sin(time * 3) > -0.4) line(screen, 'press any key', 640, 20, 1);
}

function tally(screen, rows, top) {
  rows.forEach(([name, value], index) => {
    const y = top + index * 30;
    screen.font = `15px ${MONO}`;
    screen.fillStyle = 'rgba(255,178,74,0.6)';
    screen.textAlign = 'right';
    screen.fillText(name, VIEW_W / 2 - 14, y);
    screen.fillStyle = 'rgba(255,226,176,0.95)';
    screen.textAlign = 'left';
    screen.fillText(value, VIEW_W / 2 + 14, y);
  });
}

function nightTally(night) {
  const minutes = Math.floor(night.clock / 60), seconds = String(Math.floor(night.clock % 60)).padStart(2, '0');
  return [
    ['time in the house', `${minutes}:${seconds}`],
    ['fuses fitted', `${night.errand.fitted} of ${GOAL.fuses}`],
    ['torch cells burned', `${night.torch.cellsFound + 1}`],
    ['times you drove it off', `${night.hush.memory.timesDrivenOff}`],
    ['what it learned', night.hush.memory.lastLesson || 'nothing yet'],
  ];
}

export function drawDeathScreen(screen, night) {
  // the words keep to the top and bottom of the frame: the middle is left to the dropped torch
  // and to what it still shows standing over you
  band(screen, 0, 215);
  band(screen, VIEW_H, VIEW_H - 250);
  heading(screen, 'THE HOUSE KEEPS YOU', 118, 62, PALETTE.amberDeep);
  line(screen, `It found you in the ${night.room}. Your torch is still burning on the floor.`, 164, 21, 0.9, SERIF);
  tally(screen, nightTally(night), 604);
  line(screen, 'R  begin the night again', 768, 18, 1);
}

export function drawEscapeScreen(screen, night) {
  // the words keep to the top of the frame; below them the hall, the open door and the morning
  // coming in through it are the game's own picture
  band(screen, 0, 400);
  heading(screen, 'OUT BEFORE MORNING', 112, 62, PALETTE.amberPale);
  line(screen, 'The latch gave. Behind you, something stops at the edge of the daylight.', 156, 21, 0.9, SERIF);
  tally(screen, nightTally(night).concat([['nerve left', `${night.player.nerve} of 3`]]), 206);
  line(screen, 'R  take the next night shift', 404, 18, 1);
}
