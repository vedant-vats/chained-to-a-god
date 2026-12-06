// Drawing, input and the frame loop. All game rules live in game.js.
import { ARENA_W, ARENA_H, BODY_RADIUS, STEP, ROUND_TIME, CRUMBLE_TIME } from './config.js';
import { ropeLength } from './rope.js';
import { isBracing, makeStepper } from './physics.js';
import { createCampaign, nextRound, stepRound } from './game.js';
import { chooseEnemyMove } from './enemy.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let run = createCampaign();
// R: after a result, go on (win) or retry (lose/draw). Mid-round: restart it.
// After beating round 5: start a new run.
function pressR() {
  if (run.finished) { run = createCampaign(); return; }
  if (!run.round.result) run.round.result = 'lose';
  nextRound(run);
}

const keys = new Set();
let bracePressed = false;
addEventListener('keydown', e => {
  if (e.code === 'Space') { if (!e.repeat) bracePressed = true; }
  // stop the page (e.g. itch.io around the game) scrolling while you play
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyR' && !e.repeat) pressR();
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
  const round = run.round;
  if (!round.result) {
    const ai = chooseEnemyMove(round);
    stepRound(round, { dir: inputDir(), brace: bracePressed }, ai.dir, ai.brace);
  }
  bracePressed = false;
}

const MESSAGES = { win: 'Round won!', lose: 'You got dragged in', draw: 'Draw: time ran out' };
const NEXT = { win: 'press R for the next round', lose: 'press R to retry', draw: 'press R to retry' };

function draw() {
  const round = run.round;
  const { def, player, enemy, rope } = round;
  ctx.clearRect(0, 0, ARENA_W, ARENA_H);

  for (const h of def.hazards) circle(h.x, h.y, h.r, '#5a1e1e', '#c0392b');
  // pillars go from grey to cracked orange as the rope wears them
  for (const c of def.pillars) {
    const w = c.wear / CRUMBLE_TIME;
    circle(c.x, c.y, c.r, `rgb(${85 + 90 * w}, ${85 - 20 * w}, ${85 - 45 * w})`, w > 0 ? '#e67e22' : '#888');
    if (w > 0) circle(c.x, c.y, c.r * (1 - w), '#fff0', '#00000088');
  }

  // rope turns from grey to orange as it gets tight
  const t = Math.min(1, Math.max(0, (ropeLength(rope) - rope.maxLen * 0.9) / (rope.maxLen * 0.1)));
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
  ctx.fillText('WASD move   Space brace   R restart   Drag the red enemy into a pit', 12, 22);
  ctx.textAlign = 'right';
  ctx.fillText(`Round ${run.index + 1} / 5`, ARENA_W - 12, 22);
  ctx.fillText(`${Math.max(0, Math.ceil(ROUND_TIME - round.time))}s`, ARENA_W - 12, ARENA_H - 12);
  ctx.textAlign = 'left';
  const cd = isBracing(player) ? 'BRACING' : player.braceCd > 0 ? `brace in ${player.braceCd.toFixed(1)}s` : 'brace ready';
  ctx.fillText(cd, 12, ARENA_H - 12);

  if (run.finished) {
    banner('You beat all 5 rounds!', 'press R to play again');
  } else if (round.result) {
    banner(MESSAGES[round.result], round.result === 'win' && run.index === 4 ? 'press R' : NEXT[round.result]);
  }
}

function banner(title, sub) {
  ctx.fillStyle = '#000a';
  ctx.fillRect(0, ARENA_H / 2 - 50, ARENA_W, 100);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(title, ARENA_W / 2, ARENA_H / 2 + 5);
  ctx.font = '16px sans-serif';
  ctx.fillText(sub, ARENA_W / 2, ARENA_H / 2 + 35);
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
window.__tether = { get round() { return run.round; }, get run() { return run; } };
