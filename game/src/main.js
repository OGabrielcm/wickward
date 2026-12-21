// WICKWARD, a horror game in one dark house. This file only boots it: makes the canvas the right
// size, starts a night, and runs the update-then-draw loop. The rules live in night.js.
import { beginNight, updateNight } from './night.js';
import { drawFrame } from './render/frame.js';
import { createDarkness } from './light/darkness.js';
import { createInput, endFrame, wasPressed } from './player/input.js';
import { createSoundscape, wakeSoundscape } from './audio/soundscape.js';
import { stageScreenshot } from './shots.js';
import { VIEW_H, VIEW_W } from './config.js';

const canvas = document.getElementById('dark-house-view');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const screen = canvas.getContext('2d');
const status = document.getElementById('status');
const query = new URLSearchParams(location.search);
const firstSeed = Number(query.get('seed')) || 7;

const darkness = createDarkness();
const soundscape = createSoundscape();
const input = createInput(canvas);
let night = beginNight(firstSeed, soundscape);
let lastTick = 0;
let announced = '';

function restartNight() {
  night = beginNight(night.seed + 1, soundscape);
  night.phase = 'playing';
}

// ?debug hands the running night to tools/playthroughCheck.mjs, which plays the rules end to end.
if (query.has('debug')) window.wickwardNight = () => night;

function announce(text) {
  if (text && text !== announced) { announced = text; status.textContent = text; }
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTick) / 1000 || 0);
  lastTick = now;
  if (input.anyKey) wakeSoundscape(soundscape);
  if ((night.phase === 'dead' || night.phase === 'escaped') && wasPressed(input, 'r', 'Enter')) restartNight();
  updateNight(night, input, dt);
  drawFrame(screen, night, darkness);
  announce(night.phase === 'dead' ? 'The house keeps you. Press R to begin again.' : night.phase === 'escaped' ? 'Out before morning. Press R for another night.' : night.message && night.message.text);
  endFrame(input);
  requestAnimationFrame(tick);
}

if (query.has('shot')) {
  // A still for the screenshots: one staged moment of the real game, drawn by the same code as play.
  stageScreenshot(night, query.get('shot'));
  drawFrame(screen, night, darkness);
  document.documentElement.dataset.shot = 'ready';
} else requestAnimationFrame(tick);
