import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createBody, moveBody, tryBrace, tickBrace, effectiveMass,
  applyRopePull, clampToArena, inHazard, makeStepper,
} from '../src/physics.js';
import { createRope } from '../src/rope.js';
import {
  PLAYER_SPEED, BRACE_MASS, BRACE_TIME, BRACE_COOLDOWN, BODY_RADIUS, ROPE_LENGTH, ARENA_W,
} from '../src/config.js';

test('moveBody uses normalised direction and full speed', () => {
  const b = createBody(100, 100);
  moveBody(b, { x: 3, y: 4 }, 1);
  assert.ok(Math.abs(Math.hypot(b.x - 100, b.y - 100) - PLAYER_SPEED) < 1e-9);
});

test('brace cuts speed to 0.4x', () => {
  const b = createBody(100, 100);
  assert.equal(tryBrace(b), true);
  moveBody(b, { x: 1, y: 0 }, 1);
  assert.ok(Math.abs(b.x - 100 - PLAYER_SPEED * 0.4) < 1e-9);
  assert.equal(effectiveMass(b), BRACE_MASS);
});

test('brace ends after BRACE_TIME and is refused during cooldown', () => {
  const b = createBody(0, 0);
  tryBrace(b);
  tickBrace(b, BRACE_TIME + 0.01);
  assert.equal(effectiveMass(b), b.mass);
  assert.equal(tryBrace(b), false);
  tickBrace(b, BRACE_COOLDOWN + 0.01);
  assert.equal(tryBrace(b), true);
});

test('braced body moves about 1/5 as much as a free body under the same pull', () => {
  const a = createBody(100, 270);
  const b = createBody(100 + ROPE_LENGTH + 60, 270);
  const rope = createRope(a, b, 20);
  tryBrace(a);
  applyRopePull(a, b, rope);
  const movedA = a.x - 100, movedB = 100 + ROPE_LENGTH + 60 - b.x;
  assert.ok(movedA > 0 && movedB > 0);
  assert.ok(Math.abs(movedA / movedB - 1 / BRACE_MASS) < 0.01, `ratio ${movedA / movedB}`);
  assert.ok(Math.abs(movedA + movedB - 60) < 0.5, 'rope ends back at its length');
});

test('slack rope does not move bodies', () => {
  const a = createBody(100, 270), b = createBody(200, 270);
  applyRopePull(a, b, createRope(a, b, 20));
  assert.deepEqual([a.x, b.x], [100, 200]);
});

test('clampToArena keeps the body inside the walls', () => {
  const b = createBody(-50, 9999);
  clampToArena(b);
  assert.equal(b.x, BODY_RADIUS);
  assert.equal(b.y, 540 - BODY_RADIUS);
  const c = createBody(ARENA_W + 5, 10);
  clampToArena(c);
  assert.equal(c.x, ARENA_W - BODY_RADIUS);
});

test('stepper caps a huge frame at 4 steps and drops the rest', () => {
  const steps = makeStepper();
  assert.equal(steps(5.0), 4);
  assert.equal(steps(0), 0);
  assert.equal(steps(1 / 60 + 1e-6), 1);
});

test('inHazard is true at centre, false just outside', () => {
  const hz = [{ x: 300, y: 300, r: 30 }];
  assert.equal(inHazard(createBody(300, 300), hz), true);
  assert.equal(inHazard(createBody(331, 300), hz), false);
});

import { MAX_SPEED } from '../src/config.js';
import { createRound, stepRound } from '../src/game.js';

const flat = (over = {}) => ({
  pillars: [], hazards: [{ x: 900, y: 500, r: 10 }],
  playerStart: { x: 300, y: 270 }, enemyStart: { x: 450, y: 270 },
  enemy: { speed: 150, mass: 1, canBrace: false, smart: false }, ...over,
});
const stay = { dir: { x: 0, y: 0 }, brace: false };

test('momentum: you slide a little after letting go', () => {
  const r = createRound(flat());
  for (let i = 0; i < 30; i++) stepRound(r, { dir: { x: 0, y: -1 }, brace: false }, { x: 0, y: 0 }, false);
  const y0 = r.player.y;
  stepRound(r, stay, { x: 0, y: 0 }, false);
  const slide = y0 - r.player.y;
  assert.ok(slide > 1, `slid ${slide}`);
  for (let i = 0; i < 40; i++) stepRound(r, stay, { x: 0, y: 0 }, false);
  assert.ok(Math.hypot(r.player.vx, r.player.vy) < 5, 'comes to rest');
});

test('momentum: a yanked body keeps moving after the yank', () => {
  // stretched start: first step yanks the enemy left toward the player
  const r = createRound(flat({ enemyStart: { x: 300 + 260 + 60, y: 270 } }));
  stepRound(r, stay, { x: 0, y: 0 }, false);
  assert.ok(r.enemy.vx < -100, `enemy vx ${r.enemy.vx}`);
  const x1 = r.enemy.x;
  stepRound(r, stay, { x: 0, y: 0 }, false);
  assert.ok(r.enemy.x < x1 - 1, 'still flying left');
});

test('momentum: speed never passes MAX_SPEED', () => {
  const r = createRound(flat({ enemyStart: { x: 300 + 260 + 200, y: 270 } }));
  for (let i = 0; i < 5; i++) {
    stepRound(r, stay, { x: 0, y: 0 }, false);
    for (const b of [r.player, r.enemy]) assert.ok(Math.hypot(b.vx, b.vy) <= MAX_SPEED + 1e-6);
  }
});

import { CHAIN } from '../src/config.js';
import { ropeLength as lenOf } from '../src/rope.js';

test('springy chain: stretches under a hard yank but never past CHAIN.stretch', () => {
  const r = createRound(flat({ playerStart: { x: 300, y: 270 }, enemyStart: { x: 540, y: 270 } }));
  let most = 0;
  for (let i = 0; i < 90; i++) {
    stepRound(r, { dir: { x: -1, y: 0 }, brace: false, dash: i === 0 }, { x: 1, y: 0 }, false);
    most = Math.max(most, lenOf(r.rope) / r.rope.maxLen);
  }
  if (CHAIN.spring < 1) assert.ok(most > 1.01, `stretched to ${most.toFixed(3)}`);
  assert.ok(most <= 1 + CHAIN.stretch + 0.02, `stretched to ${most.toFixed(3)}`);
});
