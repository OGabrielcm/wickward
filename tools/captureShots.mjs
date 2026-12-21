// Takes the entry's screenshots from the real game: serves game/, opens each staged moment
// (index.html?shot=name) in headless Chrome at 1280x800 and saves what Chrome rendered as a JPEG.
// Also plays a few seconds of the live game with scripted keys and reports any script error.
//   node tools/captureShots.mjs            take screenshots/ and run the play check
//   CHROME=/path/to/chrome node tools/captureShots.mjs
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(root, 'game');
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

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
const debugPort = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'wickward-'))}`,
  '--window-size=1280,800', '--hide-scrollbars', '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });

async function debuggerTarget() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
      const page = pages.find((candidate) => candidate.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* Chrome is still starting */ }
    await new Promise((wait) => setTimeout(wait, 250));
  }
  throw new Error('Chrome did not open a debugging port');
}

const socket = new WebSocket(await debuggerTarget());
await new Promise((open) => socket.addEventListener('open', open, { once: true }));
let nextId = 0;
const waiting = new Map();
const problems = [];
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) { waiting.get(message.id)(message.result || message.error); waiting.delete(message.id); }
  if (message.method === 'Runtime.exceptionThrown') problems.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') problems.push(message.params.args.map((arg) => arg.value || arg.description).join(' '));
  if (message.method === 'Network.loadingFailed') problems.push(`failed to load: ${message.params.errorText}`);
});
const send = (method, params = {}) => new Promise((done) => { const id = ++nextId; waiting.set(id, done); socket.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
const pause = (ms) => new Promise((wait) => setTimeout(wait, ms));

await send('Runtime.enable');
await send('Page.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

mkdirSync(join(root, 'screenshots'), { recursive: true });
for (const shot of shots) {
  await send('Page.navigate', { url: `${origin}/index.html${shot.query}` });
  for (let attempt = 0; attempt < 80 && (await evaluate('document.documentElement.dataset.shot')) !== 'ready'; attempt++) await pause(100);
  await pause(150);
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: shot.quality || 84 });
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(join(root, 'screenshots', shot.name), bytes);
  console.log(`${shot.name}  ${(bytes.length / 1024).toFixed(0)} KiB${bytes.length > 262144 ? '  OVER the 256 KiB cap' : ''}`);
}

// The play check: start a night, walk, run, toggle the torch, and read the game's own state back.
await send('Page.navigate', { url: `${origin}/index.html?seed=7` });
await pause(600);
const proof = async (name) => {
  // PLAY_PROOF=<dir> also keeps stills of the live game (title, mid-play) for a person to look at; they are not entry screenshots
  if (!process.env.PLAY_PROOF) return;
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  writeFileSync(join(process.env.PLAY_PROOF, name), Buffer.from(data, 'base64'));
};
await proof('live-title.jpg');
const key = async (type, name, code) => send('Input.dispatchKeyEvent', { type, key: name, code, windowsVirtualKeyCode: name.length === 1 ? name.toUpperCase().charCodeAt(0) : 16 });
await key('keyDown', 'w', 'KeyW'); await pause(1500); await key('keyUp', 'w', 'KeyW');
await key('keyDown', 'Shift', 'ShiftLeft'); await key('keyDown', 'a', 'KeyA'); await pause(1800); await key('keyUp', 'a', 'KeyA'); await key('keyUp', 'Shift', 'ShiftLeft');
await key('keyDown', 'f', 'KeyF'); await key('keyUp', 'f', 'KeyF'); await pause(500);
await key('keyDown', 'd', 'KeyD'); await pause(1200); await key('keyUp', 'd', 'KeyD');
await key('keyDown', 'f', 'KeyF'); await key('keyUp', 'f', 'KeyF'); await pause(300);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 300, y: 250 }); await pause(400);
await proof('live-play.jpg');
console.log('status line after play:', JSON.stringify(await evaluate('document.getElementById("status").textContent')));
console.log(problems.length ? `SCRIPT PROBLEMS:\n${problems.join('\n')}` : 'no script errors');

socket.close();
chrome.kill();
server.close();
process.exit(problems.length ? 1 : 0);
