import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, stepRound } from '../src/game.js';

const still = { dir: { x: 0, y: 0 }, brace: false };
const def = (over = {}) => ({
  pillars: [{ x: 480, y: 270, r: 30 }],
  hazards: [{ x: 800, y: 270, r: 40 }, { x: 150, y: 450, r: 40 }],
  playerStart: { x: 200, y: 270 },
  enemyStart: { x: 400, y: 120 },
  enemy: { speed: 150, mass: 1, canBrace: false, smart: false },
  ...over,
});

test('new round has no result', () => {
  const r = createRound(def());
  stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.result, null);
});

test('enemy in hazard is a win', () => {
  const r = createRound(def({ playerStart: { x: 640, y: 270 }, enemyStart: { x: 800, y: 270 } }));
  stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.result, 'win');
});

test('player in hazard is a loss', () => {
  const r = createRound(def({ playerStart: { x: 150, y: 450 }, enemyStart: { x: 300, y: 400 } }));
  stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.result, 'lose');
});

test('both in hazards on the same step is a draw', () => {
  const r = createRound(def({
    hazards: [{ x: 150, y: 450, r: 40 }, { x: 330, y: 450, r: 40 }],
    playerStart: { x: 150, y: 450 }, enemyStart: { x: 330, y: 450 },
  }));
  stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.result, 'draw');
});

test('after a result, steps change nothing', () => {
  const r = createRound(def({ playerStart: { x: 640, y: 270 }, enemyStart: { x: 800, y: 270 } }));
  stepRound(r, still, { x: 0, y: 0 }, false);
  const before = JSON.stringify([r.player, r.enemy]);
  stepRound(r, { dir: { x: 1, y: 0 }, brace: true }, { x: -1, y: 0 }, true);
  assert.equal(JSON.stringify([r.player, r.enemy]), before);
  assert.equal(r.result, 'win');
});

test('enemy uses its own speed and mass, and cannot brace unless allowed', () => {
  const r = createRound(def());
  assert.equal(r.enemy.speed, 150);
  stepRound(r, still, { x: 0, y: 0 }, true);
  assert.equal(r.enemy.braceT, 0);
  const r2 = createRound(def({ enemy: { speed: 150, mass: 2, canBrace: true, smart: false } }));
  stepRound(r2, still, { x: 0, y: 0 }, true);
  assert.ok(r2.enemy.braceT > 0);
  assert.equal(r2.enemy.mass, 2);
});
