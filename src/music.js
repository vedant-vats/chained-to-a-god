// Music, made on the fly with WebAudio (no files), on its own volume bus.
// 1. An ominous loop that plays the whole time: low drone, a slow dark lyre line
//    in D Phrygian (the flat second sounds old and threatening), a war drum.
// 2. A short menacing sting for each god as their round opens.
import { audio } from './sound.js';

const N = { D2: 73.4, A2: 110, D3: 146.8, Eb3: 155.6, F3: 174.6, G3: 196, A3: 220, Bb3: 233.1, C4: 261.6, D4: 293.7, F4: 349.2, A4: 440 };
const BPM = 64, BEAT = 60 / BPM;
const LYRE = [N.D4, N.A3, N.Bb3, N.A3, N.D4, N.C4, N.Bb3, N.A3, N.G3, N.A3, N.Bb3, N.A3, N.F3, N.Eb3, N.D3, 0];

let bus = null, duck = null, drone = null, timer = null, nextT = 0, step = 0;

function out() {
  const { ac, music } = audio();
  if (!ac || !music) return null;
  if (!bus) {
    duck = ac.createGain(); duck.gain.value = 1; duck.connect(music);
    bus = duck;
  }
  return ac;
}

function note(freq, at, dur, { type = 'triangle', vol = 0.1, attack = 0.01, bend = 1, dest } = {}) {
  const ac = out(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  if (bend !== 1) o.frequency.exponentialRampToValueAtTime(freq * bend, at + dur);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(dest ?? bus); o.start(at); o.stop(at + dur + 0.05);
}

let noiseBuf = null;
function hiss(at, dur, { freq = 800, q = 1, vol = 0.1, type = 'bandpass', sweep = 1, attack = 0.01 } = {}) {
  const ac = out(); if (!ac) return;
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, at);
  if (sweep !== 1) f.frequency.exponentialRampToValueAtTime(freq * sweep, at + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(at, Math.random()); s.stop(at + dur);
}

const lyre = (f, at, vol = 0.07) => { note(f, at, 1.6, { vol }); note(f * 2, at, 0.8, { vol: vol * 0.3, type: 'sine' }); };
const drum = (at, vol = 0.35) => { note(70, at, 0.5, { type: 'sine', vol, bend: 0.5, attack: 0.003 }); hiss(at, 0.12, { freq: 180, vol: vol * 0.4, type: 'lowpass' }); };

// ---------- the loop ----------
export function startMusic() {
  const ac = out();
  if (!ac || timer) return;
  // drone: two low saws through a dark filter that slowly opens and closes
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = 4;
  const lfo = ac.createOscillator(), lfoAmt = ac.createGain();
  lfo.frequency.value = 0.06; lfoAmt.gain.value = 140; lfo.connect(lfoAmt); lfoAmt.connect(f.frequency);
  const g = ac.createGain(); g.gain.value = 0;
  g.gain.linearRampToValueAtTime(0.07, ac.currentTime + 4);
  const o1 = ac.createOscillator(), o2 = ac.createOscillator();
  o1.type = o2.type = 'sawtooth'; o1.frequency.value = N.D2; o2.frequency.value = N.A2 * 1.003;
  o1.connect(f); o2.connect(f); f.connect(g); g.connect(bus);
  o1.start(); o2.start(); lfo.start();
  drone = { o1, o2, lfo, g };
  nextT = ac.currentTime + 0.1; step = 0;
  // schedule a little ahead in small chunks so timing stays tight
  timer = setInterval(() => {
    while (nextT < ac.currentTime + 0.3) {
      const half = step % 2 === 0;
      const beat = Math.floor(step / 2);
      if (half && beat % 4 === 0) drum(nextT, 0.3);
      if (half && beat % 4 === 2) drum(nextT, 0.18);
      const n = LYRE[Math.floor(step / 2) % LYRE.length];
      if (half && n) lyre(n, nextT);
      // a high answering note now and then
      if (!half && step % 16 === 7) lyre(N.A4 * (Math.random() < 0.5 ? 1 : 0.94), nextT, 0.03);
      nextT += BEAT / 2; step++;
    }
  }, 60);
}

// quieter music for a moment (under a sting)
function duckFor(secs) {
  const { ac } = audio(); if (!ac || !duck) return;
  duck.gain.cancelScheduledValues(ac.currentTime);
  duck.gain.setTargetAtTime(0.25, ac.currentTime, 0.08);
  duck.gain.setTargetAtTime(1, ac.currentTime + secs, 0.6);
}

// ---------- god stings ----------
const STINGS = {
  DIONYSUS: t => { [N.D4, N.Bb3, N.G3, N.Eb3].forEach((f, i) => lyre(f * (1 + (Math.random() - 0.5) * 0.02), t + i * 0.22, 0.12)); note(N.D2, t, 2, { type: 'sawtooth', vol: 0.06, attack: 0.3 }); },
  HERMES: t => { [N.D4, N.F4, N.A4, N.D4 * 2].forEach((f, i) => note(f, t + i * 0.07, 0.4, { type: 'sine', vol: 0.08 })); hiss(t, 1.4, { freq: 600, sweep: 4, vol: 0.12, attack: 0.3 }); },
  APOLLO: t => { [N.D4, N.F4, N.A4].forEach(f => { note(f * 2, t, 2.2, { type: 'sine', vol: 0.06 }); note(f * 2.76, t, 1.4, { type: 'sine', vol: 0.025 }); }); note(N.D2, t, 2, { type: 'sawtooth', vol: 0.05, attack: 0.4 }); },
  HEPHAESTUS: t => { [0, 0.35, 0.7].forEach(d => { note(1200, t + d, 0.25, { type: 'square', vol: 0.05, attack: 0.002 }); note(1830, t + d, 0.2, { type: 'sine', vol: 0.05, attack: 0.002 }); hiss(t + d, 0.08, { freq: 3000, vol: 0.12 }); }); note(N.D2, t + 1, 1.2, { type: 'sawtooth', vol: 0.1, bend: 0.7 }); },
  ARES: t => { [0, 0.3, 0.55, 0.75, 0.9, 1.0].forEach((d, i) => drum(t + d, 0.25 + i * 0.05)); note(N.D3, t + 1.1, 1.2, { type: 'sawtooth', vol: 0.07, attack: 0.1, bend: 0.97 }); note(N.Eb3, t + 1.1, 1.2, { type: 'sawtooth', vol: 0.05, attack: 0.1 }); },
  PERSEUS: t => { hiss(t, 1.6, { freq: 5000, q: 3, sweep: 0.4, vol: 0.08, attack: 0.4 }); [N.D3, N.Eb3, N.A3].forEach(f => note(f, t + 0.2, 2, { type: 'sawtooth', vol: 0.035, attack: 0.6 })); },
  KRATOS: t => { [0, 0.18, 0.4].forEach(d => { hiss(t + d, 0.12, { freq: 4000, q: 6, vol: 0.14 }); note(2400 + Math.random() * 400, t + d, 0.15, { type: 'square', vol: 0.03 }); }); note(N.D2, t + 0.6, 1.6, { type: 'sawtooth', vol: 0.12, attack: 0.15, bend: 0.94 }); },
  HERACLES: t => { drum(t, 0.45); drum(t + 0.45, 0.45); note(N.D3, t + 0.8, 1.4, { type: 'sawtooth', vol: 0.08, attack: 0.2, bend: 1.06 }); note(N.A3, t + 0.8, 1.4, { type: 'sawtooth', vol: 0.05, attack: 0.3 }); },
  ZEUS: t => { hiss(t, 0.12, { freq: 2500, q: 0.5, vol: 0.4 }); hiss(t + 0.05, 1.8, { freq: 150, q: 0.4, vol: 0.4, type: 'lowpass', sweep: 0.5 }); [N.D3, N.F3, N.A3, N.D4].forEach(f => { note(f, t + 0.5, 2.2, { type: 'sawtooth', vol: 0.04, attack: 0.5 }); note(f * 1.006, t + 0.5, 2.2, { type: 'sawtooth', vol: 0.03, attack: 0.5 }); }); },
};

export function sting(god) {
  const ac = out(); if (!ac) return;
  const f = STINGS[god]; if (!f) return;
  duckFor(2.2);
  f(ac.currentTime + 0.05);
}
