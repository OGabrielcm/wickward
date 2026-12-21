// The torch: the one resource. It shows the way, drains while lit, gutters when nearly spent,
// and can be seen from across the house by the thing that lives here.
import { TORCH } from '../config.js';

export function createTorch() {
  return { lit: true, charge: TORCH.startCharge, cellsFound: 0, secondsLit: 0, gutter: 1 };
}

export function toggleTorch(torch) {
  if (torch.charge <= 0) { torch.lit = false; return false; }
  torch.lit = !torch.lit;
  return true;
}

export function drainBattery(torch, dt, time) {
  if (torch.lit) {
    torch.charge = Math.max(0, torch.charge - TORCH.drainPerSecond * dt);
    torch.secondsLit += dt;
    if (torch.charge <= 0) torch.lit = false;
  }
  torch.gutter = gutterAmount(torch, time);
}

// A dying cell does not fade evenly: it stutters, which is worse.
function gutterAmount(torch, time) {
  if (torch.charge >= TORCH.flickerBelow) return 1;
  const weakness = 1 - torch.charge / TORCH.flickerBelow;
  const stutter = Math.sin(time * 31) * Math.sin(time * 12.7) > 0.55 - weakness * 0.5 ? 0.45 : 1;
  return stutter * (1 - weakness * 0.25);
}

export function loadCell(torch) {
  torch.charge = Math.min(100, torch.charge + TORCH.cellCharge);
  torch.cellsFound++;
}

export function beamRange(torch) {
  if (!torch.lit) return 0;
  return TORCH.range * (0.62 + 0.38 * Math.min(1, torch.charge / 45)) * torch.gutter;
}
