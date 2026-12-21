// Draws one frame, bottom to top: the cold house, what lies and moves in it, the amber of the
// beam, the dark over everything the beam does not reach, then the readouts and any screen.
import { PALETTE, TILE, TORCH, VIEW_H, VIEW_W, ZOOM } from '../config.js';
import { castBodyGlow, castTorchCone } from '../light/visibility.js';
import { drawDarkness, drawGrainAndVignette, tintLitFloor } from '../light/darkness.js';
import { drawPlayer } from '../player/player.js';
import { drawEyeshine, drawHush } from '../creature/hush.js';
import { drawPickups } from '../items/pickups.js';
import { drawFuseBox } from '../items/objectives.js';
import { drawHud } from '../ui/hud.js';
import { drawDeathScreen, drawEscapeScreen, drawTitleScreen } from '../ui/screens.js';
import { eyeshineStrength } from '../night.js';

export function drawFrame(screen, night, darkness) {
  const { camera, player, plan, torch, hush } = night;
  const shake = night.hurtFlash > 0 ? (Math.sin(night.time * 90) * 6 * night.hurtFlash) : 0;
  const view = { x: camera.x + shake, y: camera.y };
  const range = night.beamRange;
  const torchHead = { x: player.x + Math.cos(player.aim) * 6, y: player.y + Math.sin(player.aim) * 6 };
  const cone = range > 0 ? castTorchCone(plan, torchHead, player.aim, TORCH.spread, range, TORCH.rays) : [];
  const glow = castBodyGlow(plan, player, player.hiddenIn ? 46 : TORCH.glowRadius);

  screen.fillStyle = PALETTE.night;
  screen.fillRect(0, 0, VIEW_W, VIEW_H);
  screen.save();
  screen.scale(ZOOM, ZOOM);
  screen.translate(-view.x, -view.y);
  // only the part of the painted house that is in view, with a margin for the hurt-shake
  const sx = Math.max(0, Math.floor(view.x) - 8), sy = Math.max(0, Math.floor(view.y) - 8);
  const sw = Math.min(night.houseImage.width - sx, Math.ceil(VIEW_W / ZOOM) + 16), sh = Math.min(night.houseImage.height - sy, Math.ceil(VIEW_H / ZOOM) + 16);
  screen.drawImage(night.houseImage, sx, sy, sw, sh, sx, sy, sw, sh);
  drawFuseBox(screen, plan, night.time);
  drawFrontDoor(screen, plan);
  drawPickups(screen, night.pickups, night.time);
  drawHush(screen, hush);
  drawPlayer(screen, player, torch.lit);
  tintLitFloor(screen, cone, torchHead, range);
  drawNoiseRipples(screen, night.ripples);
  screen.restore();

  drawDarkness(screen, darkness, view, cone, glow, torchHead, range, player.hiddenIn ? 0.02 : 0.085);
  drawEyeshine(screen, hush, view, eyeshineStrength(night));
  if (plan.unlocked) drawDaylightAtTheDoor(screen, plan, view);
  drawGrainAndVignette(screen, darkness, night.time, night.dread);
  if (night.hurtFlash > 0) { screen.fillStyle = `rgba(255,178,74,${night.hurtFlash * 0.28})`; screen.fillRect(0, 0, VIEW_W, VIEW_H); }
  if (player.hiddenIn) drawWardrobeSlit(screen);

  if (night.phase === 'title') drawTitleScreen(screen, night.time);
  else if (night.phase === 'dead') drawDeathScreen(screen, night);
  else if (night.phase === 'escaped') drawEscapeScreen(screen, night);
  else drawHud(screen, night);
}

// Sound made visible: each footfall that carries spreads a ring as far as it can be heard.
function drawNoiseRipples(ctx, ripples) {
  for (const ripple of ripples) {
    const progress = ripple.age / 1.1;
    ctx.strokeStyle = `rgba(255,200,120,${0.7 * (1 - progress)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, 12 + ripple.carries * progress * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawFrontDoor(ctx, plan) {
  const x = plan.frontDoor.x * TILE, y = plan.frontDoor.y * TILE;
  if (plan.unlocked) { ctx.fillStyle = '#d8d2c4'; ctx.fillRect(x, y, TILE, TILE); ctx.fillStyle = '#3a3e46'; ctx.fillRect(x - 6, y + 2, 6, TILE - 4); return; }
  ctx.fillStyle = '#2a2d34'; ctx.fillRect(x, y + 6, TILE, TILE - 12);
  ctx.strokeStyle = '#7d838e'; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 9, TILE - 6, TILE - 18);
  ctx.fillStyle = '#a8adb5'; ctx.fillRect(x + 4, y + 17, TILE - 8, 5);    // the bar the fuses lift
}

function drawDaylightAtTheDoor(screen, plan, view) {
  const x = ((plan.frontDoor.x + 0.5) * TILE - view.x) * ZOOM, y = ((plan.frontDoor.y + 1) * TILE - view.y) * ZOOM;
  const dawn = screen.createRadialGradient(x, y, 6, x, y, 340);
  dawn.addColorStop(0, 'rgba(255,226,176,0.9)');
  dawn.addColorStop(0.35, 'rgba(255,190,100,0.4)');
  dawn.addColorStop(1, 'rgba(255,178,74,0)');
  screen.fillStyle = dawn;
  screen.beginPath();
  screen.moveTo(x - 30, y); screen.lineTo(x + 30, y); screen.lineTo(x + 190, y - 350); screen.lineTo(x - 190, y - 350);
  screen.fill();
}

function drawWardrobeSlit(screen) {
  screen.fillStyle = 'rgba(0,0,0,0.9)';
  screen.fillRect(0, 0, VIEW_W / 2 - 150, VIEW_H);
  screen.fillRect(VIEW_W / 2 + 150, 0, VIEW_W / 2 - 150, VIEW_H);
}
