// Input, frame loop, and turning game events into feel (shake, dust, sound).
// Game rules live in game.js; drawing lives in draw.js.
import { ARENA_W, ARENA_H, STEP, ROUNDS } from './config.js';
import { makeStepper } from './physics.js';
import { createCampaign, startRound, stepRound } from './game.js';
import { chooseEnemyMove } from './enemy.js';
import { render, banner, roundIntro, tutorial, GREEK, setScale } from './draw.js';
import { sfx, toggleMute, toggleMusic, unlockAudio, isMuted, isMusicMuted } from './sound.js';
import { startMusic, sting } from './music.js';
import { createMenu, drawMenu, drawButtons, ledgeAt, buttonAt, unlocked, saveCleared, addAttempt } from './menu.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Fit the window at 16:9 and draw at the screen's real pixel density, so it stays sharp.
function resize() {
  const w = Math.min(innerWidth, innerHeight * 16 / 9), h = w * 9 / 16;
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${Math.round(w)}px`; canvas.style.height = `${Math.round(h)}px`;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const s = canvas.width / ARENA_W;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  setScale(s);
}
resize();
addEventListener('resize', resize);

let run = createCampaign();
const fx = { shakeX: 0, shakeY: 0, shake: 0, t: 0, particles: [], fall: null, freeze: 0 };
const menu = createMenu();
let mode = 'menu';           // 'menu' (Olympus) | 'play'
let intro = null;            // { t, total, full }: the round waits until this runs out
const INTRO_FULL = 2.4, INTRO_RETRY = 0.8;

function resetFx() { fx.shake = 0; fx.particles = []; fx.fall = null; fx.freeze = 0; fx.bolt = null; fx.flash = 0; }

// climb to a ledge: full intro with the god's name and sting
function begin(i) {
  if (!unlocked(menu, i)) return;
  startRound(run, i);
  addAttempt(menu, i);
  resetFx();
  mode = 'play';
  intro = { t: INTRO_FULL, total: INTRO_FULL, full: true };
  sting(run.round.def.god);
}

function toMenu() {
  mode = 'menu';
  menu.selected = Math.min(menu.cleared, ROUNDS.length - 1);
}

function pressR() {
  if (mode !== 'play') return;
  if (run.round.result === 'win') {                          // won: straight on to the next god
    if (run.index >= ROUNDS.length - 1) { toMenu(); return; } // beat Zeus: back to the summit
    begin(run.index + 1); return;
  }
  startRound(run, run.index);                               // lost, drew, or mid-round: retry
  addAttempt(menu, run.index);
  resetFx();
  intro = { t: INTRO_RETRY, total: INTRO_RETRY, full: false };
}

function menuKey(code) {
  if (menu.help) { menu.help = false; return; }
  const up = code === 'KeyW' || code === 'ArrowUp', down = code === 'KeyS' || code === 'ArrowDown';
  if (up && unlocked(menu, menu.selected + 1)) menu.selected++;
  if (down && menu.selected > 0) menu.selected--;
  if (code === 'Enter' || code === 'Space') begin(menu.selected);
}

function toggleSound() { toggleMute(); }

const keys = new Set();
let bracePressed = false, usePressed = false, dashPressed = false;
addEventListener('keydown', e => {
  unlockAudio(); startMusic();
  // stop the page (e.g. itch.io around the game) scrolling while you play, held keys too
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) { keys.add(e.code); return; }
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyB') toggleMusic();
  if (mode === 'menu') { menuKey(e.code); return; }
  if (e.code === 'Escape') { toMenu(); return; }
  if (e.code === 'Space') bracePressed = true;
  if (e.code === 'KeyE') usePressed = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') dashPressed = true;
  if (e.code === 'KeyR') pressR();
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
// clicks: sound buttons anywhere, ledges on the menu (canvas may be scaled by CSS)
canvas.addEventListener('pointerdown', e => {
  unlockAudio(); startMusic();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (ARENA_W / r.width), y = (e.clientY - r.top) * (ARENA_H / r.height);
  if (mode === 'menu' && menu.help) { menu.help = false; return; }
  const b = buttonAt(x, y, mode);
  if (b === 'music') { toggleMusic(); return; }
  if (b === 'sound') { toggleSound(); return; }
  if (b === 'help') { menu.help = true; return; }
  if (b === 'climb') { begin(menu.selected); return; }
  if (mode === 'menu') {
    const i = ledgeAt(x, y);
    if (i >= 0 && unlocked(menu, i)) { if (menu.selected === i) begin(i); else menu.selected = i; }
  }
});
canvas.addEventListener('pointermove', e => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (ARENA_W / r.width), y = (e.clientY - r.top) * (ARENA_H / r.height);
  canvas.style.cursor = buttonAt(x, y, mode) || (mode === 'menu' && unlocked(menu, ledgeAt(x, y))) ? 'pointer' : 'default';
});

function inputDir() {
  const k = c => keys.has(c);
  return {
    x: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
    y: (k('KeyS') || k('ArrowDown') ? 1 : 0) - (k('KeyW') || k('ArrowUp') ? 1 : 0),
  };
}

function dust(x, y, n, color, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    const max = 0.4 + Math.random() * 0.5;
    fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 3, life: max, max, color });
  }
}

// game events -> feel
function handle(ev) {
  switch (ev.type) {
    case 'yank':
      // a steady drag fires every step: only real jerks shake the screen (no chain sound: playtest)
      if (ev.strength > 2.5) {
        fx.shake = Math.max(fx.shake, Math.min(8, ev.strength * 0.7));
        // sand kicked up by whoever is being dragged
        for (const b of [run.round.player, run.round.enemy]) dust(b.x, b.y, 1, GREEK.spike, 40);
      }
      break;
    case 'crumble': fx.shake = 11; fx.freeze = 0.06; dust(ev.x, ev.y, 34, GREEK.col, 170); sfx('crack'); break;
    case 'spawn': sfx('pluck'); break;
    case 'collect': dust(ev.x, ev.y, 10, GREEK.gold, 60); sfx('pluck2'); break;
    case 'use':
      fx.shake = Math.max(fx.shake, 7); fx.freeze = 0.05; dust(ev.x, ev.y, 18, GREEK.gold, 140);
      sfx(ev.kind === 'swap' ? 'whoosh' : ev.kind === 'stake' ? 'thud' : 'clang');
      break;
    case 'dash': dust(ev.x, ev.y, 8, GREEK.cream, 70); sfx('dash'); break;
    case 'snap':
      // whoever planted their feet: the other one gets whipped (ev.x/y is the whipped body)
      fx.shake = 12; fx.freeze = 0.08; dust(ev.x, ev.y, 22, GREEK.spike, 180);
      sfx('whoosh'); sfx('clang');
      break;
    case 'stumble': dust(ev.x, ev.y, 6, '#7a2f5a', 50); break;
    case 'gustWarn': sfx('gustWarn'); break;
    case 'gust': sfx('whoosh'); break;
    case 'boltWarn': sfx('crackle'); break;
    case 'bolt':
      fx.bolt = { x: ev.x, y: ev.y, t: 0 }; fx.flash = 1; fx.shake = 14; fx.freeze = 0.06;
      dust(ev.x, ev.y, 30, '#cfe0ff', 220); sfx('thunder');
      break;
    case 'fall':
      fx.fall = { who: ev.who, t: 0 };
      fx.shake = 14; fx.freeze = 0.14; dust(ev.x, ev.y, 40, GREEK.spike, 200);
      sfx(ev.who === 'enemy' ? 'roar' : ev.who === 'player' ? 'horn' : 'clang');
      break;
  }
}

function step() {
  fx.t += STEP;
  if (mode === 'menu') return;
  const round = run.round;
  // the round waits for its intro, then hit-stop freezes the world for a beat on big moments
  if (intro && intro.t > 0) { intro.t -= STEP; keys.clear(); }
  else if (fx.freeze > 0) fx.freeze -= STEP;
  else if (!round.result) {
    const ai = chooseEnemyMove(round);
    stepRound(round, { dir: inputDir(), brace: bracePressed, use: usePressed, dash: dashPressed }, ai.dir, ai.brace, STEP, ai.use);
  }
  bracePressed = false; usePressed = false; dashPressed = false;
  // Charge: drum on the tell, dust behind the sprint
  const st = round.ai?.state;
  if (st === 'windup' && fx.aiState !== 'windup') sfx('warn');
  if ((st === 'approach' || st === 'charge') && Math.random() < 0.5) dust(round.enemy.x, round.enemy.y, 1, GREEK.spike, 30);
  if (round.player.dashT > 0) dust(round.player.x, round.player.y, 2, GREEK.cream, 30);
  fx.aiState = st;
  for (const ev of round.events ?? []) handle(ev);
  if (round.events) round.events.length = 0;
  // a win unlocks the next ledge (and is saved) as soon as it happens
  if (round.result === 'win' && menu.cleared < run.index + 1) { menu.cleared = run.index + 1; saveCleared(menu.cleared); }

  if (fx.fall) fx.fall.t += STEP;
  if (fx.bolt) fx.bolt.t += STEP;
  fx.flash = Math.max(0, (fx.flash ?? 0) - STEP * 4);
  fx.shake *= 0.86;
  fx.shakeX = (Math.random() - 0.5) * fx.shake;
  fx.shakeY = (Math.random() - 0.5) * fx.shake;
  for (const p of fx.particles) { p.x += p.vx * STEP; p.y += p.vy * STEP; p.vx *= 0.92; p.vy *= 0.92; p.life -= STEP; }
  fx.particles = fx.particles.filter(p => p.life > 0);
}

const MESSAGES = { win: 'VICTORY', lose: 'DRAGGED IN', draw: 'STALEMATE' };

function draw() {
  if (mode === 'menu') { drawMenu(ctx, menu, fx.t, isMusicMuted(), isMuted()); return; }
  render(ctx, run, fx);
  const round = run.round;
  roundIntro(ctx, run, round, intro);
  if (!intro || intro.t <= 0) tutorial(ctx, run, round);
  if (fx.flash > 0) { ctx.fillStyle = `rgba(230,240,255,${fx.flash * 0.45})`; ctx.fillRect(0, 0, ARENA_W, ARENA_H); }
  drawButtons(ctx, isMusicMuted(), isMuted(), 'play');
  // let the fall play before the banner
  const ready = round.result && (!fx.fall || fx.fall.t > 0.8);
  if (!ready) return;
  const last = run.index === ROUNDS.length - 1;
  if (round.result === 'win') banner(ctx, last ? 'CHAMPION OF OLYMPUS' : MESSAGES.win, last ? 'Zeus has fallen  ·  press R' : `R  next: ${ROUNDS[run.index + 1].god}   ·   ESC  the climb`);
  else banner(ctx, MESSAGES[round.result], 'R retry  ·  ESC back to Olympus');
}

const steps = makeStepper();
let last = performance.now();
function frame(now) {
  const n = steps(Math.max(0, now - last) / 1000);
  last = now;
  for (let i = 0; i < n; i++) step();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hook, only with #debug in the address
if (location.hash.includes('debug')) window.__tether = { get round() { return run.round; }, get run() { return run; }, fx, menu, get mode() { return mode; }, get intro() { return intro; } };
