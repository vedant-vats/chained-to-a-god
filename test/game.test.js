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

import { ROUNDS, ROPE_LENGTH, BODY_RADIUS } from '../src/config.js';
import { createCampaign, nextRound } from '../src/game.js';
import { chooseEnemyMove } from '../src/enemy.js';

test('there are 5 rounds', () => assert.equal(ROUNDS.length, 5));

test('every round starts clear of hazards and pillars, rope not over-stretched', () => {
  ROUNDS.forEach((d, i) => {
    for (const p of [d.playerStart, d.enemyStart]) {
      for (const h of d.hazards) assert.ok(Math.hypot(p.x - h.x, p.y - h.y) > h.r + BODY_RADIUS, `round ${i + 1} start in hazard`);
      for (const c of d.pillars) assert.ok(Math.hypot(p.x - c.x, p.y - c.y) > c.r + BODY_RADIUS, `round ${i + 1} start in pillar`);
    }
    const gap = Math.hypot(d.playerStart.x - d.enemyStart.x, d.playerStart.y - d.enemyStart.y);
    assert.ok(gap >= ROPE_LENGTH * 0.5 && gap <= ROPE_LENGTH, `round ${i + 1} gap ${gap}`);
  });
});

test('campaign: win moves on, loss retries, round 5 win finishes', () => {
  const c = createCampaign();
  assert.equal(c.index, 0);
  c.round.result = 'lose'; nextRound(c);
  assert.equal(c.index, 0);
  assert.equal(c.round.result, null);
  c.round.result = 'win'; nextRound(c);
  assert.equal(c.index, 1);
  c.index = 4; c.round.result = 'win'; nextRound(c);
  assert.equal(c.finished, true);
});

test('in every round the enemy beats a player who stands still', () => {
  ROUNDS.forEach((d, i) => {
    const r = createRound(d);
    for (let s = 0; s < 60 * 20 && !r.result; s++) {
      const m = chooseEnemyMove(r);
      stepRound(r, still, m.dir, m.brace);
    }
    assert.equal(r.result, 'lose', `round ${i + 1}`);
  });
});

import { ROUND_TIME } from '../src/config.js';

test('a round with no result ends in a draw after ROUND_TIME', () => {
  const r = createRound(def());
  const steps = Math.ceil(ROUND_TIME * 60) + 2;
  for (let i = 0; i < steps && !r.result; i++) stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.result, 'draw');
  assert.ok(r.time >= ROUND_TIME - 1e-6);
});
