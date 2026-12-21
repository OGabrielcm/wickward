// Every sound is made here from oscillators and noise: no audio files. The house hums low and
// quiet; a heartbeat rises as the Hush closes; a rush breaks the quiet all at once.

export function createSoundscape() {
  return { audio: null, master: null, hum: null, pulse: 0, awake: false };
}

// Browsers only allow sound after a key or click, so the first input wakes it.
export function wakeSoundscape(sound) {
  if (sound.awake) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    sound.audio = new Audio();
    sound.master = sound.audio.createGain();
    sound.master.gain.value = 0.5;
    sound.master.connect(sound.audio.destination);
    sound.hum = startHouseHum(sound);
    sound.awake = true;
  } catch { sound.awake = false; }
}

function startHouseHum(sound) {
  const gain = sound.audio.createGain();
  gain.gain.value = 0.05;
  gain.connect(sound.master);
  for (const frequency of [41, 43.5, 82.4]) {
    const voice = sound.audio.createOscillator();
    voice.type = 'sine';
    voice.frequency.value = frequency;
    voice.connect(gain);
    voice.start();
  }
  return gain;
}

function tone(sound, type, from, to, seconds, loudness) {
  if (!sound.awake) return;
  const now = sound.audio.currentTime;
  const voice = sound.audio.createOscillator(), gain = sound.audio.createGain();
  voice.type = type;
  voice.frequency.setValueAtTime(from, now);
  voice.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
  gain.gain.setValueAtTime(loudness, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  voice.connect(gain); gain.connect(sound.master);
  voice.start(now); voice.stop(now + seconds + 0.02);
}

function hiss(sound, seconds, loudness, cutoff) {
  if (!sound.awake) return;
  const length = Math.floor(sound.audio.sampleRate * seconds);
  const buffer = sound.audio.createBuffer(1, length, sound.audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = sound.audio.createBufferSource(), filter = sound.audio.createBiquadFilter(), gain = sound.audio.createGain();
  source.buffer = buffer; filter.type = 'lowpass'; filter.frequency.value = cutoff; gain.gain.value = loudness;
  source.connect(filter); filter.connect(gain); gain.connect(sound.master);
  source.start();
}

export function playFootstep(sound, gait) {
  hiss(sound, 0.07, gait === 'run' ? 0.5 : gait === 'walk' ? 0.2 : 0.05, gait === 'run' ? 900 : 500);
}

export function playTorchClick(sound) { tone(sound, 'square', 1900, 700, 0.03, 0.12); }
export function playPickup(sound) { tone(sound, 'triangle', 520, 880, 0.18, 0.18); }
export function playClank(sound) { tone(sound, 'square', 180, 60, 0.25, 0.3); hiss(sound, 0.2, 0.4, 2400); }
export function playBell(sound) { for (const partial of [392, 587, 784, 1046]) tone(sound, 'sine', partial, partial * 0.995, 3.2, 0.16); }
export function playRush(sound) { tone(sound, 'sawtooth', 70, 640, 0.5, 0.35); hiss(sound, 0.6, 0.6, 3200); }
export function playRecoil(sound) { tone(sound, 'sawtooth', 900, 120, 0.7, 0.22); }
export function playStruck(sound) { tone(sound, 'sawtooth', 110, 30, 0.6, 0.6); hiss(sound, 0.35, 0.8, 1200); }
export function playDaylight(sound) { for (const partial of [262, 330, 392, 523]) tone(sound, 'sine', partial, partial, 2.6, 0.14); }

// Called every frame: the hum swells with dread and the heart keeps time with how near it is.
export function breatheWithDread(sound, dread, dt) {
  if (!sound.awake) return;
  sound.hum.gain.value = 0.04 + dread * 0.1;
  sound.pulse -= dt;
  if (dread > 0.12 && sound.pulse <= 0) {
    tone(sound, 'sine', 62, 38, 0.16, 0.25 + dread * 0.5);
    sound.pulse = 1.05 - dread * 0.7;
  }
}
