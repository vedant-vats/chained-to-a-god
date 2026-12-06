// The Olympus climb: a hand-drawn mountain with one ledge per god,
// Dionysus at the foot, Zeus on the summit. Cleared ledges glow gold.
import { ARENA_W, ARENA_H, ROUNDS } from './config.js';
import { GREEK, blob, ring, stroke, write, meander, seeded } from './draw.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

// ledge positions zig-zag up the mountain
export const LEDGES = [
  { x: 470, y: 488 }, { x: 640, y: 446 }, { x: 520, y: 398 }, { x: 690, y: 350 }, { x: 560, y: 300 },
  { x: 700, y: 250 }, { x: 590, y: 198 }, { x: 690, y: 146 }, { x: 625, y: 84 },
];

// two sound buttons, used on the menu and in a round
export const BUTTONS = { music: { x: 806, y: 40, r: 15 }, sound: { x: 846, y: 40, r: 15 } };

const KEY = 'tether.cleared';
export function loadCleared() {
  try { return Math.max(0, Math.min(ROUNDS.length, parseInt(localStorage.getItem(KEY) ?? '0', 10) || 0)); } catch { return 0; }
}
export function saveCleared(n) {
  try { localStorage.setItem(KEY, String(n)); } catch { /* private mode etc: progress just isn't kept */ }
}

export function createMenu() {
  const cleared = loadCleared();
  return { cleared, selected: Math.min(cleared, ROUNDS.length - 1), climbFrom: null, climbT: 0 };
}

// which ledge (if any) is under a point
export function ledgeAt(x, y) {
  return LEDGES.findIndex(l => Math.hypot(l.x - x, l.y - y) < 26);
}
export function buttonAt(x, y) {
  for (const [k, b] of Object.entries(BUTTONS)) if (Math.hypot(b.x - x, b.y - y) < b.r + 4) return k;
  return null;
}

export const unlocked = (menu, i) => i <= Math.min(menu.cleared, ROUNDS.length - 1);

let mountainCache = null;
function mountain() {
  if (mountainCache || typeof document === 'undefined') return mountainCache;
  const c = document.createElement('canvas'); c.width = ARENA_W; c.height = ARENA_H;
  const g = c.getContext('2d');
  // night sky glaze with grain
  g.fillStyle = '#1b1613'; g.fillRect(0, 0, ARENA_W, ARENA_H);
  const r = seeded(9);
  for (let i = 0; i < 3500; i++) { g.fillStyle = `rgba(240,210,170,${0.01 + r() * 0.03})`; g.fillRect(r() * ARENA_W, r() * ARENA_H, 1.4, 1.4); }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(232,214,181,${0.2 + r() * 0.5})`; g.beginPath(); g.arc(r() * ARENA_W, r() * 220, r() * 1.2 + 0.3, 0, 6.28); g.fill(); }
  // far range, then Olympus
  const ridge = (pts, fill, line) => {
    g.beginPath(); g.moveTo(pts[0][0], ARENA_H);
    for (const [x, y] of pts) g.lineTo(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3);
    g.lineTo(pts.at(-1)[0], ARENA_H); g.closePath(); g.fillStyle = fill; g.fill();
    g.strokeStyle = line; g.lineWidth = 2; g.stroke();
  };
  ridge([[300, 540], [380, 330], [440, 360], [470, 300], [520, 330], [560, 270], [600, 310], [960, 260], [960, 540]], '#241c18', '#3a2e27');
  ridge([[380, 540], [460, 420], [520, 360], [560, 250], [600, 130], [625, 56], [650, 120], [700, 200], [760, 300], [820, 400], [900, 540]], '#5a3a2a', '#0e0a08');
  // red-figure clay face of the mountain, with stroke lines for rock
  g.strokeStyle = 'rgba(14,10,8,0.45)'; g.lineWidth = 1.4;
  for (let i = 0; i < 40; i++) {
    const y = 120 + r() * 400, x = 520 + (r() - 0.5) * (y - 40) * 0.8;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 6, x + 24 + r() * 20, y - 2); g.stroke();
  }
  // snow and clouds round the summit
  g.fillStyle = '#e8d6b5';
  g.beginPath(); g.moveTo(600, 130); g.lineTo(625, 56); g.lineTo(650, 120); g.lineTo(636, 112); g.lineTo(624, 124); g.lineTo(612, 110); g.closePath(); g.fill();
  for (const [x, y, s] of [[560, 120, 40], [690, 108, 46], [520, 170, 30], [740, 160, 34]]) {
    g.fillStyle = 'rgba(232,214,181,0.18)'; g.beginPath(); g.ellipse(x, y, s, s * 0.35, 0, 0, 6.28); g.fill();
  }
  mountainCache = c;
  return c;
}

export function drawButtons(ctx, musicMuted, soundMuted) {
  const draw = (b, muted, kind) => {
    blob(ctx, b.x, b.y, b.r, kind === 'music' ? 61 : 62, 0.06); ctx.fillStyle = 'rgba(14,10,8,0.6)'; ctx.fill();
    ring(ctx, b.x, b.y, b.r, kind === 'music' ? 63 : 64, muted ? 'rgba(232,214,181,0.35)' : GREEK.gold, 1.6);
    const c = muted ? 'rgba(232,214,181,0.4)' : GREEK.cream;
    if (kind === 'music') { // a note
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(b.x - 3, b.y + 5, 4, 3, -0.4, 0, 6.28); ctx.fill();
      stroke(ctx, b.x + 1, b.y + 4, b.x + 1, b.y - 7, 1.4, c); stroke(ctx, b.x + 1, b.y - 7, b.x + 6, b.y - 4, 1.4, c);
    } else { // a speaker
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(b.x - 7, b.y - 3); ctx.lineTo(b.x - 3, b.y - 3); ctx.lineTo(b.x + 2, b.y - 7);
      ctx.lineTo(b.x + 2, b.y + 7); ctx.lineTo(b.x - 3, b.y + 3); ctx.lineTo(b.x - 7, b.y + 3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(b.x + 3, b.y, 6, -0.8, 0.8); ctx.stroke();
    }
    if (muted) stroke(ctx, b.x - 9, b.y + 9, b.x + 9, b.y - 9, 1.8, GREEK.clayRed);
  };
  draw(BUTTONS.music, musicMuted, 'music');
  draw(BUTTONS.sound, soundMuted, 'sound');
}

export function drawMenu(ctx, menu, t, musicMuted, soundMuted) {
  const bg = mountain();
  if (bg) ctx.drawImage(bg, 0, 0); else { ctx.fillStyle = '#1b1613'; ctx.fillRect(0, 0, ARENA_W, ARENA_H); }

  // title and how to play
  write(ctx, 'TETHER', 40, 70, 54, GREEK.text, 'left', 12);
  meander(ctx, 44, 102, 14, GREEK.gold);
  write(ctx, 'Chained to a god. Climb Olympus.', 42, 132, 16, GREEK.cream, 'left', 1);
  const how = [
    ['WASD', 'move: walk away to pull the chain'],
    ['GOAL', 'drag the god into a pit'],
    ['SPACE', 'brace: plant your feet'],
    ['SHIFT', 'whip dash: slack, then dash away'],
    ['E', 'use a pickup'],
    ['R', 'retry      ESC  back to Olympus'],
  ];
  how.forEach(([k, v], i) => {
    write(ctx, k, 42, 190 + i * 30, 13, GREEK.gold, 'left', 2);
    write(ctx, v, 110, 190 + i * 30, 13, 'rgba(232,214,181,0.75)', 'left', 1);
  });

  // the path between ledges
  ctx.save(); ctx.setLineDash([6, 7]);
  for (let i = 0; i < LEDGES.length - 1; i++) {
    const a = LEDGES[i], b = LEDGES[i + 1];
    ctx.strokeStyle = i < menu.cleared ? 'rgba(207,166,90,0.9)' : 'rgba(232,214,181,0.25)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();

  // ledges
  LEDGES.forEach((l, i) => {
    const done = i < menu.cleared, open = unlocked(menu, i), sel = i === menu.selected;
    const left = l.x < 600;
    if (sel) ring(ctx, l.x, l.y, 24 + 3 * Math.sin(t * 5), 70 + i, GREEK.gold, 2.5);
    blob(ctx, l.x, l.y, 18, 80 + i, 0.06);
    ctx.fillStyle = done ? GREEK.gold : open ? GREEK.clayRed : '#3a2e27'; ctx.fill();
    ring(ctx, l.x, l.y, 18, 90 + i, '#0e0a08', 1.8);
    write(ctx, ROMAN[i], l.x, l.y + 1, 12, done ? '#0e0a08' : open ? GREEK.cream : 'rgba(232,214,181,0.35)', 'center');
    const name = ROUNDS[i].god;
    write(ctx, name, left ? l.x - 30 : l.x + 30, l.y, sel ? 15 : 13,
      open ? (sel ? GREEK.text : 'rgba(232,214,181,0.8)') : 'rgba(232,214,181,0.3)', left ? 'right' : 'left', 3);
  });

  // what the selected fight is
  const s = ROUNDS[menu.selected];
  ctx.fillStyle = 'rgba(14,10,8,0.6)'; ctx.fillRect(30, 400, 300, 96);
  write(ctx, `${ROMAN[menu.selected]}  ·  ${s.god}`, 46, 424, 18, GREEK.text, 'left', 4);
  write(ctx, s.hint, 46, 452, 13, GREEK.cream, 'left', 1);
  const blink = 0.55 + 0.45 * Math.abs(Math.sin(t * 3));
  ctx.globalAlpha = blink;
  write(ctx, 'ENTER or click to climb', 46, 478, 13, GREEK.gold, 'left', 2);
  ctx.globalAlpha = 1;

  if (menu.cleared >= ROUNDS.length) {
    write(ctx, 'CHAMPION OF OLYMPUS', 625, 26, 18, GREEK.gold, 'center', 4);
  }
  drawButtons(ctx, musicMuted, soundMuted);
}
