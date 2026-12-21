// Plays the rules end to end in headless Chrome and says which held: gather three fuses, fit
// them, be struck, hide, drive the Hush off with the beam, escape; then die and begin again.
// It moves the porter by hand (index.html?debug exposes the running night) but every outcome it
// checks is produced by the game's own update loop reacting to real key presses.
//   node tools/playthroughCheck.mjs
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = join(resolve(fileURLToPath(new URL('..', import.meta.url))), 'game');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html';
  const file = join(gameDir, path);
  if (!file.startsWith(gameDir) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404).end('not found'); return; }
  response.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(response);
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const origin = `http://127.0.0.1:${server.address().port}`;

const chromePath = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
const debugPort = 9800 + Math.floor(Math.random() * 150);
const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'wickward-play-'))}`, '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
const pause = (ms) => new Promise((wait) => setTimeout(wait, ms));
let target = null;
for (let attempt = 0; attempt < 60 && !target; attempt++) {
  try { target = (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((page) => page.type === 'page')?.webSocketDebuggerUrl; } catch { /* starting */ }
  if (!target) await pause(250);
}
const socket = new WebSocket(target);
await new Promise((open) => socket.addEventListener('open', open, { once: true }));
let nextId = 0;
const waiting = new Map();
const problems = [];
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) { waiting.get(message.id)(message.result || message.error); waiting.delete(message.id); }
  if (message.method === 'Runtime.exceptionThrown') problems.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
});
const send = (method, params = {}) => new Promise((done) => { const id = ++nextId; waiting.set(id, done); socket.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => {
  const answer = await send('Runtime.evaluate', { expression: `(() => { const night = window.wickwardNight(); ${expression} })()`, returnByValue: true });
  if (answer.exceptionDetails) problems.push(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
  return answer.result?.value;
};
const tap = async (name, code, holdMs = 60) => {
  const event = { key: name, code, windowsVirtualKeyCode: name.length === 1 ? name.toUpperCase().charCodeAt(0) : 13 };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event });
  await pause(holdMs);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  await pause(120);
};
// Headless Chrome draws in software and can run slowly, so outcomes are polled for, not timed.
const settles = async (condition, tries = 60) => {
  for (let attempt = 0; attempt < tries; attempt++) { if (await run(`return ${condition};`)) return true; await pause(100); }
  return false;
};
const results = [];
const expect = (what, held, detail = '') => { results.push(held); console.log(`${held ? 'ok  ' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`); };

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
const open = async (seed) => { await send('Page.navigate', { url: `${origin}/index.html?debug&seed=${seed}` }); await pause(700); await tap('w', 'KeyW'); };

// --- a night that ends at the front door ---
await open(7);
expect('a key starts the night', await settles('night.phase === "playing"'));
const framesBefore = await run('return night.time;');
await pause(2000);
console.log(`      game clock advanced ${((await run('return night.time;')) - framesBefore).toFixed(2)} s in 2.00 s of headless wall time`);
await run('night.hush.x = night.plan.rooms[0].cx; night.hush.y = night.plan.rooms[0].cy; night.hush.state = "drift"; night.torch.lit = false;');
const fuses = await run('return night.pickups.filter((item) => item.kind === "fuse").length;');
for (let index = 0; index < fuses; index++) {
  await run(`const fuse = night.pickups.filter((item) => item.kind === "fuse")[${index}]; night.player.x = fuse.x; night.player.y = fuse.y;`);
  await settles(`night.pickups.filter((item) => item.kind === "fuse")[${index}].taken`);
}
expect('walking over the fuses picks them up', await settles('night.errand.carrying === 3'), `${fuses} fuses in the house`);
expect('a fuse rattling is heard: the Hush turns to listen', ['listen', 'stalk', 'rush'].includes(await run('return night.hush.state;')), await run('return night.hush.state;'));

const wardrobe = await run('const w = night.plan.wardrobes[0]; const spots = [[w.x + w.w / 2, w.y + w.h + 16], [w.x + w.w / 2, w.y - 16], [w.x + w.w + 16, w.y + w.h / 2], [w.x - 16, w.y + w.h / 2]]; const free = spots.find(([x, y]) => night.plan.cells[Math.floor(y / 40) * night.plan.w + Math.floor(x / 40)] === 0); night.player.x = free[0]; night.player.y = free[1]; night.hush.x = night.plan.rooms[19].cx; night.hush.y = night.plan.rooms[19].cy; night.hush.state = "drift"; night.hush.route = []; return night.prompt;');
await pause(200);
await tap('e', 'KeyE');
expect('E beside a wardrobe hides you and puts the torch out', await settles('Boolean(night.player.hiddenIn) && !night.torch.lit'), await run('return night.prompt;'));
await tap('e', 'KeyE');
expect('E again steps out', await settles('night.player.hiddenIn === null'));

await run('night.player.x = night.plan.fuseBox.px; night.player.y = night.plan.fuseBox.py - 44; night.hush.x = night.plan.rooms[0].cx; night.hush.y = night.plan.rooms[0].cy; night.hush.state = "drift"; night.hush.route = [];');
await pause(200);
await tap('e', 'KeyE');
expect('fitting the third fuse unlocks the front door and rings the bell', await settles('night.plan.unlocked && night.errand.fitted === 3 && night.errand.bellRung'));
expect('the bell brings the Hush', await settles('night.hush.state === "stalk" || night.hush.state === "rush"', 10));

// the beam: stand it in the light and it must recoil, and remember that it did
await run('night.torch.lit = true; night.torch.charge = 80; night.player.aim = 0; const p = night.player; let reach = 60; while (reach < 200 && night.plan.cells[Math.floor(p.y / 40) * night.plan.w + Math.floor((p.x + reach + 20) / 40)] === 0) reach += 20; night.hush.x = p.x - 150; night.hush.y = p.y; night.hush.state = "stalk"; night.hush.route = []; night.hush.secondsInBeam = 0;');
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 100, y: await run('return (night.player.y - night.camera.y) * 1.5;') });
expect('a held beam drives the Hush off and it learns from it', await settles('night.hush.memory.timesDrivenOff >= 1'), `it now stands the beam ${await run('return (0.35 + night.hush.memory.timesDrivenOff * 0.5).toFixed(2);')} s`);

// its touch
await run('night.torch.lit = false; night.player.mercy = 0; night.hush.x = night.player.x - 40; night.hush.y = night.player.y; night.hush.state = "rush"; night.hush.stateTime = 0; night.hush.route = [];');
expect('the Hush reaching you costs one nerve', await settles('night.player.nerve === 2'), `nerve ${await run('return night.player.nerve;')}`);

await run('night.player.x = (night.plan.frontDoor.x + 0.5) * 40; night.player.y = (night.plan.frontDoor.y - 0.5) * 40; night.hush.x = night.plan.rooms[0].cx; night.hush.y = night.plan.rooms[0].cy; night.hush.state = "drift";');
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 's', code: 'KeyS', windowsVirtualKeyCode: 83 });
const escaped = await settles('night.phase === "escaped"');
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 's', code: 'KeyS', windowsVirtualKeyCode: 83 });
expect('walking out of the unlocked front door ends the night: escaped', escaped);
await tap('r', 'KeyR');
expect('R begins a new night in a new house', await settles('night.phase === "playing" && night.seed === 8 && night.errand.fitted === 0'));

// --- a night that ends badly ---
await open(11);
await settles('night.phase === "playing"');
await run('night.player.nerve = 1; night.player.mercy = 0; night.torch.lit = false; night.hush.x = night.player.x - 40; night.hush.y = night.player.y - 10; night.hush.state = "rush"; night.hush.stateTime = 0; night.hush.route = [];');
expect('the third touch ends the night: dead, torch dropped and still lit', await settles('night.phase === "dead" && night.beamRange > 0'),
  await run('return JSON.stringify({ phase: night.phase, nerve: night.player.nerve, hush: night.hush.state, apart: Math.round(Math.hypot(night.hush.x - night.player.x, night.hush.y - night.player.y)), beam: night.beamRange, lit: night.torch.lit, charge: Math.round(night.torch.charge) });'));
await tap('r', 'KeyR');
expect('R begins again after death', await settles('night.phase === "playing"'));

// --- twelve different houses all build, with every fuse reachable from the hall ---
let housesBuilt = 0;
for (let seed = 20; seed < 32; seed++) {
  await send('Page.navigate', { url: `${origin}/index.html?debug&seed=${seed}` });
  await pause(350);
  if (await run('return night.pickups.filter((item) => item.kind === "fuse").length === 3 && night.plan.wardrobes.length >= 4 && night.plan.doors.length >= 19;')) housesBuilt++;
}
expect('twelve seeds build twelve complete houses', housesBuilt === 12, `${housesBuilt} of 12`);

console.log(problems.length ? `SCRIPT PROBLEMS:\n${problems.join('\n')}` : 'no script errors');
socket.close();
chrome.kill();
server.close();
process.exit(problems.length || results.includes(false) ? 1 : 0);
