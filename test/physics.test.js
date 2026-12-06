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
