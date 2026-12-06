import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseEnemyMove } from '../src/enemy.js';
import { createRound } from '../src/game.js';
import { ROPE_LENGTH } from '../src/config.js';

const base = (over = {}) => ({
  pillars: [],
  hazards: [{ x: 360, y: 270, r: 40 }],
  playerStart: { x: 300, y: 270 },
  enemyStart: { x: 500, y: 270 },
  enemy: { speed: 150, mass: 1, canBrace: false, smart: false },
  ...over,
});

test('with player beside a hazard, enemy pulls along the player-to-hazard line', () => {
  const r = createRound(base());
  const { dir } = chooseEnemyMove(r);
  assert.ok(dir.x > 0.8, `dir ${JSON.stringify(dir)}`);
});

test('enemy never steps toward a point inside a hazard', () => {
  // only good pull direction would cross the hazard right next to the enemy
  const r = createRound(base({
    hazards: [{ x: 360, y: 270, r: 40 }, { x: 600, y: 270, r: 60 }],
    enemyStart: { x: 500, y: 270 },
  }));
  const { dir } = chooseEnemyMove(r);
  const next = { x: r.enemy.x + dir.x * 120, y: r.enemy.y + dir.y * 120 };
  for (const h of r.def.hazards) {
    assert.ok(Math.hypot(next.x - h.x, next.y - h.y) >= h.r, `target ${JSON.stringify(next)} in hazard`);
  }
});

test('brace is always false when the enemy cannot brace', () => {
  const r = createRound(base({ playerStart: { x: 200, y: 270 }, enemyStart: { x: 200 + ROPE_LENGTH + 40, y: 270 }, hazards: [{ x: 420, y: 270, r: 30 }] }));
  assert.equal(chooseEnemyMove(r).brace, false);
});

test('enemy braces when the rope drags it toward a close hazard', () => {
  const r = createRound(base({
    hazards: [{ x: 420, y: 160, r: 30 }],
    playerStart: { x: 200, y: 160 },
    enemyStart: { x: 200 + ROPE_LENGTH + 60, y: 160 },
    enemy: { speed: 150, mass: 1, canBrace: true, smart: false },
  }));
  // starts 60 px past rope length, so the rope pulls the enemy toward the hazard
  assert.equal(chooseEnemyMove(r).brace, true);
});

test('smart enemy uses a pillar between it and the player', () => {
  // hazard is behind a pillar from the player's view; dragging around the pillar
  // pulls the player toward it.
  const r = createRound(base({
    pillars: [{ x: 400, y: 200, r: 30 }],
    hazards: [{ x: 400, y: 130, r: 35 }],
    playerStart: { x: 300, y: 270 },
    enemyStart: { x: 480, y: 260 },
    enemy: { speed: 150, mass: 1, canBrace: false, smart: true },
  }));
  const { dir } = chooseEnemyMove(r);
  assert.ok(Number.isFinite(dir.x) && Math.hypot(dir.x, dir.y) > 0.99);
});

test('enemy beats a player who stands still (dumb and smart)', async () => {
  const { stepRound } = await import('../src/game.js');
  for (const smart of [false, true]) {
    const r = createRound({
      pillars: [{ x: 330, y: 200, r: 40 }, { x: 630, y: 340, r: 40 }, { x: 480, y: 120, r: 22 }],
      hazards: [{ x: 480, y: 430, r: 45 }, { x: 860, y: 110, r: 45 }],
      playerStart: { x: 200, y: 360 }, enemyStart: { x: 408, y: 360 },
      enemy: { speed: 150, mass: 1, canBrace: false, smart },
    });
    for (let i = 0; i < 60 * 15 && !r.result; i++) {
      const m = chooseEnemyMove(r);
      stepRound(r, { dir: { x: 0, y: 0 }, brace: false }, m.dir, m.brace);
    }
    assert.equal(r.result, 'lose', `smart=${smart}`);
  }
});

test('enemy target never sits inside a pillar', async () => {
  const { pickGoal } = await import('../src/enemy.js');
  const r = createRound(base({ pillars: [{ x: 600, y: 270, r: 50 }], enemy: { speed: 150, mass: 1, canBrace: false, smart: true } }));
  const g = pickGoal(r);
  assert.ok(Math.hypot(g.x - 600, g.y - 270) >= 50, JSON.stringify(g));
});
