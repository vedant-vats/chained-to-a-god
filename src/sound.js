// Every sound is made on the fly with WebAudio, no files.
// Lyre plucks, bronze clangs, stone cracks, a crowd roar and a low horn.
let ac = null, master = null, muted = false;
// music has its own volume so it can be muted on its own
let music = null, musicMuted = false;
export const audio = () => ({ ac, master, music });

export function unlockAudio() {
  if (ac || typeof AudioContext === 'undefined') { if (ac && ac.state === 'suspended') ac.resume(); return; }
  ac = new AudioContext();
  master = ac.createGain();
  master.gain.value = 0.5;
  master.connect(ac.destination);
  music = ac.createGain();
  music.gain.value = musicMuted ? 0 : 0.7;
  music.connect(master);
}

export function toggleMusic() {
  musicMuted = !musicMuted;
  if (music) music.gain.setTargetAtTime(musicMuted ? 0 : 0.7, ac.currentTime, 0.05);
  return musicMuted;
}
export const isMusicMuted = () => musicMuted;
export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

function tone(freq, dur, { type = 'sine', vol = 0.3, attack = 0.005, at = 0, bend = 1 } = {}) {
  const t0 = ac.currentTime + at;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (bend !== 1) o.frequency.exponentialRampToValueAtTime(freq * bend, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(dur, { vol = 0.3, freq = 800, q = 0.8, type = 'bandpass', at = 0, attack = 0.005, sweep = 1 } = {}) {
  const t0 = ac.currentTime + at;
  const len = Math.ceil(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t0);
  if (sweep !== 1) f.frequency.exponentialRampToValueAtTime(freq * sweep, t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0); src.stop(t0 + dur);
}

// a lyre string: a few harmonics that die away quickly
function pluck(freq, at = 0, vol = 0.18) {
  tone(freq, 0.9, { type: 'triangle', vol, at });
  tone(freq * 2, 0.5, { vol: vol * 0.4, at });
  tone(freq * 3.01, 0.3, { vol: vol * 0.2, at });
}

// bronze: inharmonic partials, long ring
function bronze(freq, vol = 0.18) {
  [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(freq * m, 1.4 - i * 0.25, { vol: vol / (i + 1), type: 'sine' }));
}

const SOUNDS = {
  pluck: () => { pluck(392); pluck(523, 0.09, 0.14); },
  pluck2: () => { pluck(523); pluck(659, 0.07); pluck(784, 0.14); },
  clang: () => bronze(220),
  dash: () => noise(0.18, { freq: 900, sweep: 2.5, q: 1.2, vol: 0.22, attack: 0.02 }),
  whoosh: () => noise(0.45, { freq: 400, sweep: 6, q: 1.5, vol: 0.35, attack: 0.1 }),
  thud: () => { tone(90, 0.35, { vol: 0.5, bend: 0.5 }); noise(0.2, { freq: 300, vol: 0.2, type: 'lowpass' }); },
  crack: () => {
    noise(0.08, { freq: 2500, q: 0.6, vol: 0.5 });
    noise(0.5, { freq: 500, q: 0.5, vol: 0.4, at: 0.05, type: 'lowpass', sweep: 0.3 });
    tone(70, 0.4, { vol: 0.4, at: 0.04, bend: 0.6 });
  },
  roar: () => {
    noise(1.8, { freq: 900, q: 0.4, vol: 0.28, attack: 0.25 });
    noise(1.6, { freq: 1800, q: 0.7, vol: 0.12, attack: 0.3 });
    bronze(330, 0.12);
  },
  // war drum: two low hits, the Charge tell
  warn: () => { tone(80, 0.25, { vol: 0.5, bend: 0.6 }); tone(80, 0.25, { vol: 0.5, bend: 0.6, at: 0.18 }); noise(0.1, { freq: 200, vol: 0.2, type: 'lowpass' }); },
  gustWarn: () => noise(0.9, { freq: 300, sweep: 2, q: 0.7, vol: 0.12, attack: 0.5 }),
  crackle: () => { for (let i = 0; i < 6; i++) noise(0.05, { freq: 3000, q: 0.8, vol: 0.12, at: i * 0.13 }); },
  thunder: () => { noise(0.12, { freq: 2500, q: 0.5, vol: 0.5 }); noise(1.6, { freq: 160, q: 0.4, vol: 0.55, type: 'lowpass', at: 0.05, sweep: 0.5 }); tone(50, 1.2, { vol: 0.4, at: 0.05, bend: 0.7 }); },
  horn: () => { tone(110, 1.2, { type: 'sawtooth', vol: 0.08, attack: 0.15, bend: 0.94 }); tone(165, 1.0, { type: 'sawtooth', vol: 0.04, attack: 0.15, bend: 0.94 }); },
};

export function sfx(name) {
  if (!ac || muted) return;
  const f = SOUNDS[name];
  if (f) f();
}
