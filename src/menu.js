// The climb: a craggy spire rising out of the clouds, switchback stairs,
// one terrace and shrine per god, the temple of Zeus on the summit.
import { ARENA_W, ARENA_H, ROUNDS } from './config.js';
import { GREEK, blob, ring, stroke, write, meander, seeded, getScale, makeLayer } from './draw.js';
import { isTouchUI } from './draw.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const C = { ink: '#0e0a08', cream: '#e8d6b5', gold: '#cfa65a', red: '#a8382a', clay: '#b9744f', soft: 'rgba(232,214,181,0.62)' };

// terraces up the spire, bottom (Dionysus) to summit (Zeus's temple)
export const LEDGES = [
  { x: 562, y: 484 }, { x: 716, y: 448 }, { x: 582, y: 404 }, { x: 702, y: 360 }, { x: 596, y: 314 },
  { x: 690, y: 268 }, { x: 610, y: 222 }, { x: 678, y: 176 }, { x: 640, y: 124 },
];

// corner buttons differ on the menu (help too) and in a round (clear of the timer)
const MENU_BTN = { help: { x: 818, y: 38, r: 15 }, music: { x: 858, y: 38, r: 15 }, sound: { x: 898, y: 38, r: 15 } };
const PLAY_BTN = { music: { x: 806, y: 40, r: 15 }, sound: { x: 846, y: 40, r: 15 } };
const CLIMB_BTN = { x: 60, y: 352, w: 180, h: 52 };

// ---------- saved progress and playtest numbers ----------
const KEY = 'chained.cleared', TRIES = 'chained.attempts';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: not kept */ } };
export const loadCleared = () => Math.max(0, Math.min(ROUNDS.length, Number(read(KEY, 0)) || 0));
export const saveCleared = n => keep(KEY, n);
export function addAttempt(menu, i) { menu.attempts[i] = (menu.attempts[i] ?? 0) + 1; keep(TRIES, menu.attempts); }

export function createMenu() {
  const cleared = loadCleared();
  const attempts = read(TRIES, []);
  return { cleared, attempts: Array.isArray(attempts) ? attempts : [], selected: Math.min(cleared, ROUNDS.length - 1), help: false };
}
export const unlocked = (menu, i) => i >= 0 && i <= Math.min(menu.cleared, ROUNDS.length - 1);

export function ledgeAt(x, y) { return LEDGES.findIndex(l => Math.hypot(l.x - x, l.y - y - 8) < 26); }
export function buttonAt(x, y, mode) {
  const set = mode === 'menu' ? MENU_BTN : PLAY_BTN;
  for (const [k, b] of Object.entries(set)) if (Math.hypot(b.x - x, b.y - y) < b.r + 5) return k;
  if (mode === 'menu' && x > CLIMB_BTN.x && x < CLIMB_BTN.x + CLIMB_BTN.w && y > CLIMB_BTN.y && y < CLIMB_BTN.y + CLIMB_BTN.h) return 'climb';
  return null;
}

// ---------- god symbols, a few brush strokes each ----------
export function emblem(ctx, i, x, y, s, col) {
  const L = (a, b, c, d, w = 2.2) => stroke(ctx, x + a * s, y + b * s, x + c * s, y + d * s, w * s * 0.55, col);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.6 * s;
  switch (i) {
    case 0: L(0, 10, 0, -6); blob(ctx, x, y - 9 * s, 4 * s, 1, 0.3); ctx.fill(); L(-3, -2, 3, -2, 1.4); break;            // thyrsus
    case 1: L(0, 10, 0, -10);                                                                                                 // caduceus
      ctx.beginPath(); ctx.moveTo(x - 4 * s, y + 6 * s); ctx.bezierCurveTo(x + 6 * s, y + 2 * s, x - 6 * s, y - 2 * s, x + 4 * s, y - 6 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 4 * s, y + 6 * s); ctx.bezierCurveTo(x - 6 * s, y + 2 * s, x + 6 * s, y - 2 * s, x - 4 * s, y - 6 * s); ctx.stroke();
      L(0, -9, -6, -12, 1.6); L(0, -9, 6, -12, 1.6); break;
    case 2: ctx.beginPath(); ctx.moveTo(x - 6 * s, y - 9 * s); ctx.quadraticCurveTo(x - 7 * s, y + 8 * s, x, y + 8 * s);       // lyre
      ctx.quadraticCurveTo(x + 7 * s, y + 8 * s, x + 6 * s, y - 9 * s); ctx.stroke(); L(-6, -6, 6, -6, 1.6); for (const k of [-2.5, 0, 2.5]) L(k, -6, k, 6, 0.8); break;
    case 3: L(0, 10, 0, -4); ctx.fillRect(x - 7 * s, y - 10 * s, 14 * s, 6 * s); break;                                       // hammer
    case 4: L(-8, 10, 8, -10); ctx.beginPath(); ctx.moveTo(x + 8 * s, y - 10 * s); ctx.lineTo(x + 3 * s, y - 8 * s); ctx.lineTo(x + 6 * s, y - 5 * s); ctx.closePath(); ctx.fill(); break; // spear
    case 5: ctx.beginPath(); ctx.arc(x, y, 8 * s, 0, 6.283); ctx.stroke();                                                    // gorgon shield
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; L(Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a + 0.4) * 6, Math.sin(a + 0.4) * 6, 0.9); } break;
    case 6: for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(x + k * 4 * s, y + k * 3 * s, 3 * s, 1.6 * s, 0.6 + (k % 2) * 1.2, 0, 6.283); ctx.stroke(); } break; // chain
    case 7: ctx.beginPath(); ctx.moveTo(x - 2 * s, y + 10 * s); ctx.lineTo(x + 2 * s, y + 10 * s); ctx.lineTo(x + 5 * s, y - 8 * s); ctx.lineTo(x - 5 * s, y - 8 * s); ctx.closePath(); ctx.fill(); break; // club
    case 8: ctx.beginPath(); ctx.moveTo(x + 3 * s, y - 11 * s); ctx.lineTo(x - 5 * s, y + 1 * s); ctx.lineTo(x + 1 * s, y + 1 * s);     // bolt
      ctx.lineTo(x - 3 * s, y + 11 * s); ctx.lineTo(x + 6 * s, y - 2 * s); ctx.lineTo(x, y - 2 * s); ctx.closePath(); ctx.fill(); break;
  }
}

// a soft cloud: overlapping ellipses, no hard edges
function cloud(g, x, y, w, a, seed) {
  const r = seeded(seed);
  g.fillStyle = `rgba(232,214,181,${a})`;
  for (let k = 0; k < 9; k++) {
    const cx = x + (k - 4) * w / 9 + (r() - 0.5) * 12, cy = y + (r() - 0.5) * 10 - Math.sin((k / 8) * Math.PI) * w * 0.06;
    g.beginPath(); g.ellipse(cx, cy, w / 7 + r() * w / 10, w / 14 + r() * w / 22, 0, 0, Math.PI * 2); g.fill();
  }
}

// sky, far clouds and the spire never change: draw them once
let backdrop = null, backdropScale = 0;
function makeBackdrop() {
  if ((backdrop && backdropScale === getScale()) || typeof document === 'undefined') return backdrop;
  const { c, g } = makeLayer();
  backdropScale = getScale();
  const sky = g.createLinearGradient(0, 0, 0, ARENA_H);
  sky.addColorStop(0, '#1c2233'); sky.addColorStop(0.6, '#2e2a33'); sky.addColorStop(1, '#4a3530');
  g.fillStyle = sky; g.fillRect(0, 0, ARENA_W, ARENA_H);
  const r = seeded(11);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(240,220,190,${0.01 + r() * 0.03})`; g.fillRect(r() * ARENA_W, r() * ARENA_H, 1.3, 1.3); }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(232,214,181,${0.2 + r() * 0.5})`; g.beginPath(); g.arc(r() * ARENA_W, r() * 170, r() + 0.3, 0, 6.28); g.fill(); }
  cloud(g, 560, 330, 440, 0.05, 200); cloud(g, 840, 210, 280, 0.05, 210); cloud(g, 430, 170, 220, 0.04, 220);
  // spire: tapered craggy column of clay rock
  const cx = 640, top = 108, bot = 560, halfAt = y => 34 + (y - top) * 0.36;
  const edge = (side, seed) => { const rr = seeded(seed), pts = []; for (let y = top; y <= bot; y += 14) pts.push([cx + side * (halfAt(y) + (rr() - 0.5) * 22), y]); return pts; };
  const Lp = edge(-1, 31), Rp = edge(1, 37);
  g.beginPath(); g.moveTo(Lp[0][0], Lp[0][1]); Lp.forEach(p => g.lineTo(p[0], p[1])); Rp.slice().reverse().forEach(p => g.lineTo(p[0], p[1])); g.closePath();
  g.fillStyle = '#6e4430'; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2.5; g.stroke();
  g.save(); g.clip();
  const sk = (x0, y0, x1, y1, w, col) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; g.fillStyle = col; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + nx * w, (y0 + y1) / 2 + ny * w, x1, y1); g.quadraticCurveTo((x0 + x1) / 2 - nx * w * 0.7, (y0 + y1) / 2 - ny * w * 0.7, x0, y0); g.fill(); };
  for (let i = 0; i < 90; i++) { const y = top + r() * (bot - top), hw = halfAt(y), x = cx - hw + r() * hw * 2; sk(x, y, x + 10 + r() * 30, y + 18 + r() * 30, 1.5 + r() * 2.5, r() < 0.5 ? C.clay : '#5a3424'); }
  for (let i = 0; i < 40; i++) { const y = top + r() * (bot - top), hw = halfAt(y), x = cx - hw + r() * hw * 2; sk(x, y, x + (r() - 0.5) * 10, y + 20 + r() * 30, 1, C.ink); }
  g.fillStyle = 'rgba(232,214,181,0.06)'; g.fillRect(cx + 10, 0, 300, ARENA_H);
  g.restore();
  // olive trees on the ledges
  for (const [x, y, s] of [[540, 430, 15], [742, 330, 13], [566, 252, 11], [708, 204, 10], [600, 522, 17], [736, 500, 14]]) {
    g.beginPath(); g.ellipse(x, y, s, s * 0.8, 0, 0, 6.28); g.fillStyle = '#3d4a2a'; g.fill();
    g.beginPath(); g.ellipse(x - 3, y - 4, s * 0.55, s * 0.45, 0, 0, 6.28); g.fillStyle = '#56653a'; g.fill();
  }
  backdrop = c;
  return c;
}

function temple(ctx, x, y) {
  ctx.fillStyle = C.cream;
  ctx.fillRect(x - 46, y + 4, 92, 6);
  ctx.beginPath(); ctx.moveTo(x - 48, y - 26); ctx.lineTo(x, y - 46); ctx.lineTo(x + 48, y - 26); ctx.closePath(); ctx.fill();
  ctx.fillRect(x - 46, y - 26, 92, 5);
  for (let k = 0; k < 7; k++) ctx.fillRect(x - 40 + k * 12.6, y - 21, 5, 25);
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 48, y - 26); ctx.lineTo(x, y - 46); ctx.lineTo(x + 48, y - 26); ctx.stroke();
  emblem(ctx, 8, x, y - 33, 0.7, C.ink);
}

function hero(ctx, x, y) {
  blob(ctx, x, y + 2, 9, 7, 0.06); ctx.fillStyle = C.cream; ctx.fill(); ring(ctx, x, y + 2, 9, 8, C.ink, 1.3);
  blob(ctx, x, y - 9, 5, 9, 0.05); ctx.fillStyle = C.gold; ctx.fill(); ring(ctx, x, y - 9, 5, 10, C.ink, 1.1);
  stroke(ctx, x - 5, y - 11, x + 5, y - 11, 2, '#5f86ad');
}

function plaque(ctx, b, label, hot) {
  ctx.fillStyle = hot ? C.red : 'rgba(14,10,8,0.65)'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = C.cream; ctx.lineWidth = 2; ctx.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
  write(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 20, C.cream, 'center', 8);
}

export function drawButtons(ctx, musicMuted, soundMuted, mode = 'play') {
  const set = mode === 'menu' ? MENU_BTN : PLAY_BTN;
  for (const [kind, b] of Object.entries(set)) {
    const muted = kind === 'music' ? musicMuted : kind === 'sound' ? soundMuted : false;
    blob(ctx, b.x, b.y, b.r, b.x, 0.06); ctx.fillStyle = 'rgba(14,10,8,0.6)'; ctx.fill();
    ring(ctx, b.x, b.y, b.r, b.x + 1, muted ? 'rgba(232,214,181,0.35)' : C.gold, 1.5);
    const c = muted ? 'rgba(232,214,181,0.4)' : C.cream;
    if (kind === 'help') write(ctx, '?', b.x, b.y + 1, 15, c, 'center');
    if (kind === 'music') {
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(b.x - 3, b.y + 5, 4, 3, -0.4, 0, 6.28); ctx.fill();
      stroke(ctx, b.x + 1, b.y + 4, b.x + 1, b.y - 7, 1.4, c); stroke(ctx, b.x + 1, b.y - 7, b.x + 6, b.y - 4, 1.4, c);
    }
    if (kind === 'sound') {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(b.x - 7, b.y - 3); ctx.lineTo(b.x - 3, b.y - 3); ctx.lineTo(b.x + 2, b.y - 7);
      ctx.lineTo(b.x + 2, b.y + 7); ctx.lineTo(b.x - 3, b.y + 3); ctx.lineTo(b.x - 7, b.y + 3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(b.x + 3, b.y, 6, -0.8, 0.8); ctx.stroke();
    }
    if (muted) stroke(ctx, b.x - 9, b.y + 9, b.x + 9, b.y - 9, 1.8, GREEK.clayRed);
  }
}

function helpPage(ctx) {
  ctx.fillStyle = 'rgba(14,10,8,0.88)'; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  write(ctx, 'HOW TO FIGHT A GOD', ARENA_W / 2, 70, 26, C.cream, 'center', 8);
  meander(ctx, ARENA_W / 2 - 98, 96, 14, C.gold);
  const rows = [
    ['GOAL', 'you are chained together: drag the god into a pit before he drags you'],
    ['WASD', 'move. Walk away to pull the chain; round a column for leverage'],
    ['SPACE', 'brace: plant your feet for a moment'],
    ['SHIFT', 'whip dash: let the chain go slack, then dash away and he is flung'],
    ['E', 'use a pickup: Reel, Swap places, or Stake a column'],
    ['RED LINE', 'he is about to charge you toward that pit: brace, or step off the line'],
    ['R', 'retry          ESC  back to the climb          B  music          M  all sound'],
    ['PHONE', 'left thumb moves  ·  DASH and BRACE buttons  ·  tap the banner to go on'],
  ];
  rows.forEach(([k, v], i) => {
    write(ctx, k, 170, 140 + i * 42, 14, C.gold, 'right', 3);
    write(ctx, v, 196, 140 + i * 42, 15, C.cream, 'left', 1);
  });
  write(ctx, 'click or press any key to close', ARENA_W / 2, 500, 13, C.soft, 'center', 2);
}

export function drawMenu(ctx, menu, t, musicMuted, soundMuted) {
  const bg = makeBackdrop();
  if (bg) ctx.drawImage(bg, 0, 0, ARENA_W, ARENA_H); else { ctx.fillStyle = '#1c2233'; ctx.fillRect(0, 0, ARENA_W, ARENA_H); }

  // stairs: climbed flights in gold, the rest pale
  for (let i = 0; i < LEDGES.length - 1; i++) {
    const a = LEDGES[i], b = LEDGES[i + 1], done = i < menu.cleared;
    const n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 9);
    for (let k = 1; k < n; k++) {
      const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n;
      stroke(ctx, x - 6, y, x + 6, y, 1.4, done ? C.gold : 'rgba(232,214,181,0.4)');
    }
  }
  // terraces and shrines
  LEDGES.forEach((l, i) => {
    if (i === ROUNDS.length - 1) return; // the summit is the temple
    const done = i < menu.cleared, open = unlocked(menu, i), sel = i === menu.selected;
    ctx.fillStyle = done ? C.gold : open ? C.red : '#3a2a22'; ctx.fillRect(l.x - 18, l.y - 3, 36, 10);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.strokeRect(l.x - 18, l.y - 3, 36, 10);
    emblem(ctx, i, l.x, l.y - 17, sel ? 1.3 : 1.05, done ? C.gold : open ? C.cream : 'rgba(232,214,181,0.3)');
    if (sel) ring(ctx, l.x, l.y - 12, 24 + 2 * Math.sin(t * 4), 70 + i, C.gold, 2);
  });
  temple(ctx, LEDGES[8].x, LEDGES[8].y);
  if (menu.selected === 8) ring(ctx, LEDGES[8].x, LEDGES[8].y - 20, 56 + 2 * Math.sin(t * 4), 79, C.gold, 2);
  // you stand on the highest terrace you have reached
  const at = LEDGES[Math.min(menu.cleared, ROUNDS.length - 1)];
  hero(ctx, at.x - 32, at.y - 10);
  // near clouds drift slowly in front of the spire's foot
  const drift = Math.sin(t * 0.15) * 20;
  cloud(ctx, 520 + drift, 548, 430, 0.2, 300); cloud(ctx, 830 - drift, 540, 380, 0.18, 310); cloud(ctx, 380 + drift, 525, 260, 0.1, 320);
  cloud(ctx, 870 - drift * 0.5, 300, 160, 0.08, 330);

  // left: name of the game, the chosen fight, one button
  write(ctx, 'CHAINED', 60, 86, 46, C.cream, 'left', 10);
  write(ctx, 'TO A GOD', 62, 132, 26, C.gold, 'left', 14);
  meander(ctx, 62, 158, 15, C.gold);
  const i = menu.selected, god = ROUNDS[i];
  write(ctx, i === Math.min(menu.cleared, 8) ? 'NEXT ON THE CLIMB' : 'FIGHT AGAIN', 62, 226, 11, C.soft, 'left', 4);
  write(ctx, god.god, 60, 260, 34, C.cream, 'left', 6);
  write(ctx, `${ROMAN[i]}  ·  ${god.hint}`, 62, 294, 14, C.soft, 'left', 1);
  plaque(ctx, CLIMB_BTN, 'CLIMB', true);
  const fallen = Math.min(menu.cleared, ROUNDS.length);
  write(ctx, fallen >= ROUNDS.length ? 'all nine gods have fallen' : `${fallen} of ${ROUNDS.length} gods fallen`, 62, 434, 12, C.soft, 'left', 2);
  if (menu.attempts[i]) write(ctx, `attempts on ${god.god.toLowerCase()}: ${menu.attempts[i]}`, 62, 458, 12, C.soft, 'left', 2);
  write(ctx, isTouchUI() ? 'tap a ledge to choose a god you have reached' : 'W / S choose a god you have reached', 62, 500, 11, 'rgba(232,214,181,0.4)', 'left', 2);
  drawButtons(ctx, musicMuted, soundMuted, 'menu');
  if (menu.help) helpPage(ctx);
}
