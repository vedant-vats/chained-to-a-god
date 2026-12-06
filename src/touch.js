// Phone controls, shown only once the screen has been touched.
// Left thumb: a joystick that appears wherever you put it down.
// Right thumb: DASH and BRACE, plus USE while you hold a pickup.
// All positions are in game units (960 x 540).
import { ARENA_W, ARENA_H, DASH, BRACE_COOLDOWN } from './config.js';
import { GREEK, blob, ring, stroke, write } from './draw.js';

const STICK_MAX = 60;       // how far the knob travels (game units)
const STICK_ZONE = 0.45;    // left 45% of the screen is the joystick area
export const TOUCH_BTN = {
  dash: { x: 870, y: 450, r: 50, label: 'DASH' },
  brace: { x: 752, y: 482, r: 40, label: 'BRACE' },
  use: { x: 872, y: 330, r: 36, label: 'USE' },
  home: { x: 40, y: 92, r: 22, label: '' },
};

export function createTouch() {
  return { on: false, stick: null, pressed: { dash: false, brace: false, use: false }, taps: [] };
}

// returns which button (if any) is at a point; USE only exists while holding an item
export function touchButtonAt(x, y, holding) {
  for (const [k, b] of Object.entries(TOUCH_BTN)) {
    if (k === 'use' && !holding) continue;
    if (Math.hypot(b.x - x, b.y - y) < b.r + 10) return k;
  }
  return null;
}

export function stickDown(t, id, x, y) {
  if (x > ARENA_W * STICK_ZONE) return false;
  t.stick = { id, ox: x, oy: y, x, y };
  return true;
}
export function stickMove(t, id, x, y) {
  if (!t.stick || t.stick.id !== id) return;
  t.stick.x = x; t.stick.y = y;
}
export function stickUp(t, id) { if (t.stick && t.stick.id === id) t.stick = null; }

// joystick as a move direction; length below 1 means walk slower (analog)
export function stickDir(t) {
  if (!t.stick) return { x: 0, y: 0 };
  const dx = t.stick.x - t.stick.ox, dy = t.stick.y - t.stick.oy, d = Math.hypot(dx, dy);
  if (d < 6) return { x: 0, y: 0 };                     // small dead zone
  const k = Math.min(1, d / STICK_MAX) / d;
  return { x: dx * k, y: dy * k };
}

export function drawTouch(ctx, t, round) {
  if (!t.on) return;
  // joystick
  if (t.stick) {
    const { ox, oy, x, y } = t.stick;
    const dx = x - ox, dy = y - oy, d = Math.hypot(dx, dy), k = d > STICK_MAX ? STICK_MAX / d : 1;
    ring(ctx, ox, oy, STICK_MAX, 501, 'rgba(232,214,181,0.35)', 2);
    blob(ctx, ox + dx * k, oy + dy * k, 26, 502, 0.06); ctx.fillStyle = 'rgba(232,214,181,0.35)'; ctx.fill();
  } else {
    write(ctx, 'move: touch and drag here', 150, ARENA_H - 34, 12, 'rgba(232,214,181,0.35)', 'center', 2);
  }
  const p = round.player;
  const ready = { dash: p.dashCd <= 0, brace: p.braceCd <= 0 && !(p.braceT > 0), use: !!p.item };
  for (const [k, b] of Object.entries(TOUCH_BTN)) {
    if (k === 'use' && !p.item) continue;
    if (k === 'home') continue;
    const down = t.pressed[k];
    blob(ctx, b.x, b.y, b.r, 510 + b.r, 0.05);
    ctx.fillStyle = down ? 'rgba(207,166,90,0.55)' : ready[k] ? 'rgba(14,10,8,0.55)' : 'rgba(14,10,8,0.3)'; ctx.fill();
    ring(ctx, b.x, b.y, b.r, 520 + b.r, ready[k] ? GREEK.gold : 'rgba(232,214,181,0.3)', 2);
    write(ctx, k === 'use' ? p.item.toUpperCase() : b.label, b.x, b.y + 1, k === 'dash' ? 16 : 13, ready[k] ? GREEK.cream : 'rgba(232,214,181,0.45)', 'center', 2);
    // cooldown sweep
    const cd = k === 'dash' ? p.dashCd / (DASH.cooldown + DASH.time) : k === 'brace' ? p.braceCd / BRACE_COOLDOWN : 0;
    if (cd > 0) {
      ctx.strokeStyle = 'rgba(232,214,181,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd)); ctx.stroke();
    }
  }
  // home: back to the climb (a little temple roof)
  const h = TOUCH_BTN.home;
  blob(ctx, h.x, h.y, h.r, 530, 0.06); ctx.fillStyle = 'rgba(14,10,8,0.55)'; ctx.fill(); ring(ctx, h.x, h.y, h.r, 531, GREEK.gold, 1.5);
  ctx.fillStyle = GREEK.cream;
  ctx.beginPath(); ctx.moveTo(h.x - 11, h.y - 1); ctx.lineTo(h.x, h.y - 10); ctx.lineTo(h.x + 11, h.y - 1); ctx.closePath(); ctx.fill();
  for (const dx of [-7, -2, 3]) ctx.fillRect(h.x + dx, h.y, 3, 8);
  stroke(ctx, h.x - 11, h.y + 9, h.x + 11, h.y + 9, 1.5, GREEK.cream);
}
