// Rope sandbox (Task 2): player vs a dummy that does nothing.
// Used for the kill test: does wrapping and dragging feel good?
import {
  ARENA_W, ARENA_H, BODY_RADIUS, ROPE_LENGTH, ROPE_SEGMENTS, ROPE_ITERATIONS, STEP,
} from './config.js';
import { createRope, stepRope, ropeLength } from './rope.js';
import {
  createBody, moveBody, tryBrace, tickBrace, isBracing, applyRopePull,
  clampToArena, pushBodyOutOfPillars, inHazard, makeStepper,
} from './physics.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const pillars = [
  { x: 330, y: 200, r: 40 },
  { x: 630, y: 340, r: 40 },
  { x: 480, y: 120, r: 22 },
];
const hazards = [
  { x: 480, y: 430, r: 45 },
  { x: 860, y: 110, r: 45 },
];

let player, dummy, rope, hitTimer;
function reset() {
  player = createBody(200, 360);
  dummy = createBody(200 + ROPE_LENGTH * 0.8, 360);
  rope = createRope(player, dummy, ROPE_SEGMENTS);
  hitTimer = 0;
}
reset();

const keys = new Set();
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'Space') { tryBrace(player); e.preventDefault(); }
  if (e.code === 'KeyR') reset();
});
addEventListener('keyup', e => keys.delete(e.code));

function inputDir() {
  return {
    x: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
    y: (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0),
  };
}

function step(dt) {
  tickBrace(player, dt);
  moveBody(player, inputDir(), dt);
  for (const b of [player, dummy]) { pushBodyOutOfPillars(b, pillars); clampToArena(b); }
  stepRope(rope, player, dummy, pillars, ROPE_ITERATIONS);
  applyRopePull(player, dummy, rope);
  for (const b of [player, dummy]) { pushBodyOutOfPillars(b, pillars); clampToArena(b); }
  if (inHazard(dummy, hazards)) hitTimer = 1.2;
  if (hitTimer > 0) hitTimer -= dt;
}

function draw() {
  ctx.clearRect(0, 0, ARENA_W, ARENA_H);

  for (const h of hazards) circle(h.x, h.y, h.r, '#5a1e1e', '#c0392b');
  for (const c of pillars) circle(c.x, c.y, c.r, '#555', '#888');

  // rope turns from grey to orange as it gets tight
  const t = Math.min(1, Math.max(0, (ropeLength(rope) - ROPE_LENGTH * 0.9) / (ROPE_LENGTH * 0.1)));
  ctx.strokeStyle = `rgb(${150 + 105 * t}, ${150 - 10 * t}, ${150 - 120 * t})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  rope.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();

  circle(dummy.x, dummy.y, BODY_RADIUS, '#d35454', '#fff0');
  circle(player.x, player.y, BODY_RADIUS, '#4a90d9', isBracing(player) ? '#fff' : '#fff0');
  if (isBracing(player)) circle(player.x, player.y, BODY_RADIUS + 6, '#fff0', '#ffffffaa');

  ctx.fillStyle = '#aaa';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD move   Space brace   R reset   (sandbox: drag the red dummy into a red pit)', 12, 22);
  const cd = player.braceCd > 0 ? `brace ready in ${player.braceCd.toFixed(1)}s` : isBracing(player) ? 'BRACING' : 'brace ready';
  ctx.fillText(cd, 12, ARENA_H - 12);

  if (hitTimer > 0) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('IN THE PIT!', ARENA_W / 2, ARENA_H / 2);
    ctx.textAlign = 'left';
  }
}

function circle(x, y, r, fill, stroke) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
}

const steps = makeStepper();
let last = performance.now();
function frame(now) {
  const n = steps((now - last) / 1000);
  last = now;
  for (let i = 0; i < n; i++) step(STEP);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__tether = { get player() { return player; }, get dummy() { return dummy; }, get rope() { return rope; } };
