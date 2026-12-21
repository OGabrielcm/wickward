// The readouts, all in the torch's amber: battery, nerve, fuses, how loud you are being, where
// you are, and the last thing the night told you.
import { GOAL, PALETTE, PLAYER, TORCH, VIEW_H, VIEW_W } from '../config.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const MONO = '"Courier New", Courier, monospace';

export function drawHud(screen, night) {
  drawBatteryReadout(screen, night.torch, night.time);
  drawNerveReadout(screen, night.player);
  drawFuseReadout(screen, night.errand, night.room, night.task);
  drawFootfallMeter(screen, night.player);
  drawMessage(screen, night.message, night.time);
  if (night.prompt) drawPrompt(screen, night.prompt);
}

function label(screen, text, x, y, size = 13, align = 'left', alpha = 0.75) {
  screen.font = `${size}px ${MONO}`;
  screen.textAlign = align;
  screen.fillStyle = `rgba(255,178,74,${alpha})`;
  screen.fillText(text, x, y);
}

function drawBatteryReadout(screen, torch, time) {
  const x = 34, y = 34, w = 190, h = 16;
  label(screen, 'TORCH', x, y - 6);
  label(screen, torch.charge <= 0 ? 'DEAD' : `${Math.ceil(torch.charge)}%`, x + w, y - 6, 13, 'right', 1);
  screen.strokeStyle = PALETTE.amber; screen.lineWidth = 1.5;
  screen.strokeRect(x + 0.5, y + 0.5, w, h);
  screen.fillStyle = PALETTE.amber; screen.fillRect(x + w + 2, y + 4, 4, h - 7);
  const low = torch.charge < TORCH.flickerBelow;
  screen.globalAlpha = !torch.lit ? 0.35 : low ? 0.55 + 0.45 * Math.sin(time * 12) : 1;
  screen.fillStyle = low ? PALETTE.amberDeep : PALETTE.amber;
  screen.fillRect(x + 4, y + 4, (w - 7) * torch.charge / 100, h - 7);
  screen.globalAlpha = 1;
  label(screen, torch.lit ? 'lit: it can see you' : 'dark: it can only hear you', x, y + 34, 12, 'left', 0.6);
}

function drawNerveReadout(screen, player) {
  const x = 34, y = 98;
  label(screen, 'NERVE', x, y);
  for (let pip = 0; pip < PLAYER.nerve; pip++) {
    const px = x + 62 + pip * 26;
    screen.strokeStyle = PALETTE.amber; screen.lineWidth = 1.5;
    screen.beginPath(); screen.arc(px, y - 5, 8, 0, Math.PI * 2); screen.stroke();
    if (pip < player.nerve) { screen.fillStyle = PALETTE.amber; screen.beginPath(); screen.arc(px, y - 5, 4.5, 0, Math.PI * 2); screen.fill(); }
  }
}

function drawFuseReadout(screen, errand, room, task) {
  const x = VIEW_W - 34;
  label(screen, room.toUpperCase(), x, 30, 14, 'right', 0.95);
  label(screen, `FUSES ${errand.fitted}/${GOAL.fuses}` + (errand.carrying ? `  +${errand.carrying} in hand` : ''), x - 96, 56, 13, 'right');
  for (let slot = 0; slot < GOAL.fuses; slot++) {
    const fx = x - 84 + slot * 30;
    screen.strokeStyle = PALETTE.amber; screen.lineWidth = 1.5; screen.strokeRect(fx + 0.5, 43.5, 22, 15);
    if (slot < errand.fitted) { screen.fillStyle = PALETTE.amber; screen.fillRect(fx + 4, 47, 15, 8); }
    else if (slot < errand.fitted + errand.carrying) { screen.fillStyle = 'rgba(255,178,74,0.4)'; screen.fillRect(fx + 4, 47, 15, 8); }
  }
  label(screen, task, x, 82, 12, 'right', 0.6);
}

function drawFootfallMeter(screen, player) {
  const x = 34, y = VIEW_H - 34;
  label(screen, 'FOOTFALL', x, y - 22);
  for (let bar = 0; bar < 12; bar++) {
    const on = player.loudness * 12 > bar;
    screen.fillStyle = on ? (bar > 7 ? PALETTE.amberPale : PALETTE.amber) : 'rgba(255,178,74,0.16)';
    screen.fillRect(x + bar * 9, y - 6 - bar * 1.3, 6, 6 + bar * 1.3);
  }
  const gaitNote = player.hiddenIn ? 'hidden' : player.gait === 'run' ? 'running: it hears this' : player.gait === 'sneak' ? 'creeping: silent' : 'walking';
  label(screen, gaitNote, x + 120, y, 12, 'left', 0.6);
}

function drawMessage(screen, message, time) {
  if (!message || time > message.until) return;
  const fade = Math.min(1, (message.until - time) / 0.8, (time - message.since) / 0.25 + 0.2);
  screen.font = `italic 22px ${SERIF}`;
  screen.textAlign = 'center';
  screen.fillStyle = `rgba(0,0,0,${0.6 * fade})`;
  const width = Math.min(VIEW_W - 240, screen.measureText(message.text).width + 44);
  screen.fillRect(VIEW_W / 2 - width / 2, VIEW_H - 92, width, 40);
  screen.fillStyle = `rgba(255,226,176,${fade})`;
  screen.fillText(message.text, VIEW_W / 2, VIEW_H - 65, VIEW_W - 280);
}

function drawPrompt(screen, prompt) {
  label(screen, prompt, VIEW_W / 2, VIEW_H - 112, 14, 'center', 0.95);
}
