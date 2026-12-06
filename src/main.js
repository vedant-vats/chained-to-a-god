// Drawing, input and the frame loop. All game rules live in game.js.
import { ARENA_W, ARENA_H, BODY_RADIUS, ROPE_LENGTH, STEP } from './config.js';
import { ropeLength } from './rope.js';
import { isBracing, makeStepper } from './physics.js';
import { createRound, stepRound } from './game.js';
import { chooseEnemyMove } from './enemy.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const SANDBOX = {
  pillars: [{ x: 330, y: 200, r: 40 }, { x: 630, y: 340, r: 40 }, { x: 480, y: 120, r: 22 }],
  hazards: [{ x: 480, y: 430, r: 45 }, { x: 860, y: 110, r: 45 }],
  playerStart: { x: 200, y: 360 },
  enemyStart: { x: 408, y: 360 },
  enemy: { speed: 150, mass: 1, canBrace: false, smart: false },
};

let round;
const reset = () => { round = createRound(SANDBOX); };
reset();

const keys = new Set();
let bracePressed = false;
addEventListener('keydown', e => {
  if (e.code === 'Space') { if (!e.repeat) bracePressed = true; e.preventDefault(); }
  if (e.code === 'KeyR') reset();
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

function inputDir() {
  const k = c => keys.has(c);
  return {
    x: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
    y: (k('KeyS') || k('ArrowDown') ? 1 : 0) - (k('KeyW') || k('ArrowUp') ? 1 : 0),
  };
}

function step() {
  const ai = chooseEnemyMove(round);
  stepRound(round, { dir: inputDir(), brace: bracePressed }, ai.dir, ai.brace);
  bracePressed = false;
}

const MESSAGES = { win: 'You win!', lose: 'You lose', draw: 'Draw' };

function draw() {
  const { def, player, enemy, rope } = round;
  ctx.clearRect(0, 0, ARENA_W, ARENA_H);

  for (const h of def.hazards) circle(h.x, h.y, h.r, '#5a1e1e', '#c0392b');
  for (const c of def.pillars) circle(c.x, c.y, c.r, '#555', '#888');

  // rope turns from grey to orange as it gets tight
  const t = Math.min(1, Math.max(0, (ropeLength(rope) - ROPE_LENGTH * 0.9) / (ROPE_LENGTH * 0.1)));
  ctx.strokeStyle = `rgb(${150 + 105 * t}, ${150 - 10 * t}, ${150 - 120 * t})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  rope.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();

  drawBody(enemy, '#d35454');
  drawBody(player, '#4a90d9');

  ctx.fillStyle = '#aaa';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move   Space brace   R restart', 12, 22);
  const cd = isBracing(player) ? 'BRACING' : player.braceCd > 0 ? `brace in ${player.braceCd.toFixed(1)}s` : 'brace ready';
  ctx.fillText(cd, 12, ARENA_H - 12);

  if (round.result) {
    ctx.fillStyle = '#000a';
    ctx.fillRect(0, ARENA_H / 2 - 50, ARENA_W, 100);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(MESSAGES[round.result], ARENA_W / 2, ARENA_H / 2 + 5);
    ctx.font = '16px sans-serif';
    ctx.fillText('press R', ARENA_W / 2, ARENA_H / 2 + 35);
  }
}

function drawBody(b, color) {
  circle(b.x, b.y, BODY_RADIUS, color, '#fff0');
  if (isBracing(b)) circle(b.x, b.y, BODY_RADIUS + 6, '#fff0', '#ffffffaa');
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
  for (let i = 0; i < n; i++) step();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__tether = { get round() { return round; } };
