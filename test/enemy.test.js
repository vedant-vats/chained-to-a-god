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

test('while the enemy is the one pulling, it keeps heading for its goal', () => {
  const r = createRound(base({
    hazards: [{ x: 420, y: 160, r: 30 }],
    playerStart: { x: 200, y: 160 },
    enemyStart: { x: 200 + ROPE_LENGTH + 60, y: 160 },
    enemy: { speed: 150, mass: 1, canBrace: true, smart: false },
  }));
  r.enemy.vx = 80; // winning the tug, moving away from the pit
  const m = chooseEnemyMove(r);
  assert.ok(Math.abs(m.dir.y) < 0.7, `no sidestep, dir ${JSON.stringify(m.dir)}`);
});

test('dragged toward a pit, the enemy sidesteps out of the line of pull', () => {
  const r = createRound(base({
    hazards: [{ x: 420, y: 160, r: 30 }],
    playerStart: { x: 200, y: 160 },
    enemyStart: { x: 200 + ROPE_LENGTH + 60, y: 160 },
    enemy: { speed: 150, mass: 1, canBrace: true, smart: false },
  }));
  // starts 60 px past rope length (70 px from the pit edge), so the rope pulls it toward the pit
  r.enemy.vx = -80; // already being dragged
  const m = chooseEnemyMove(r);
  assert.ok(Math.abs(m.dir.y) > 0.7, `steps sideways, dir ${JSON.stringify(m.dir)}`);
  assert.ok(m.dir.x >= 0, `never steps toward the pit, dir ${JSON.stringify(m.dir)}`);
  assert.equal(m.brace, false);
});

test('right at the pit edge, the enemy braces as a last resort', () => {
  const r = createRound(base({
    hazards: [{ x: 470, y: 160, r: 30 }],
    playerStart: { x: 200, y: 160 },
    enemyStart: { x: 200 + ROPE_LENGTH + 60, y: 160 },
    enemy: { speed: 150, mass: 1, canBrace: true, smart: false },
  }));
  // 20 px from the edge
  r.enemy.vx = -80;
  assert.equal(chooseEnemyMove(r).brace, true);
});

test('the sidestep picks the side away from the pit centre', () => {
  const r = createRound(base({
    hazards: [{ x: 420, y: 175, r: 30 }],
    playerStart: { x: 200, y: 160 },
    enemyStart: { x: 200 + ROPE_LENGTH + 60, y: 160 },
    enemy: { speed: 150, mass: 1, canBrace: true, smart: false },
  }));
  // the pit sits a little below the line of pull, so stepping up clears it sooner
  r.enemy.vx = -80;
  assert.ok(chooseEnemyMove(r).dir.y < -0.5);
});

test('smart enemy picks a spot whose rope line misses every pillar', async () => {
  const { pickGoal } = await import('../src/enemy.js');
  const r = createRound(base({
    pillars: [{ x: 640, y: 270, r: 40 }, { x: 560, y: 180, r: 30 }],
    hazards: [{ x: 420, y: 270, r: 35 }],
    playerStart: { x: 300, y: 270 },
    enemyStart: { x: 480, y: 360 },
    enemy: { speed: 150, mass: 1, canBrace: false, smart: true },
  }));
  const g = pickGoal(r);
  assert.ok(g, 'has a goal');
  for (const c of r.def.pillars) {
    const dx = g.x - 300, dy = g.y - 270, len2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((c.x - 300) * dx + (c.y - 270) * dy) / len2));
    assert.ok(Math.hypot(300 + dx * t - c.x, 270 + dy * t - c.y) >= c.r, `line hits pillar ${c.x}`);
  }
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

test('hanging over a pit edge, the enemy climbs straight out', () => {
  const r = createRound(base({ hazards: [{ x: 600, y: 270, r: 40 }], playerStart: { x: 300, y: 270 }, enemyStart: { x: 570, y: 270 } }));
  r.edge.enemy = 0.2;
  const m = chooseEnemyMove(r);
  assert.ok(m.dir.x < -0.9, `climbs away from the pit centre, dir ${JSON.stringify(m.dir)}`);
});

test('when the player is hanging over an edge, the enemy keeps them there', () => {
  // enemy on the far side of the pit: walk away, dragging the player across it
  const r = createRound(base({ hazards: [{ x: 400, y: 270, r: 40 }], playerStart: { x: 380, y: 270 }, enemyStart: { x: 600, y: 270 } }));
  r.edge.player = 0.2;
  assert.ok(chooseEnemyMove(r).dir.x > 0.9);
  // enemy on the near side: stand still instead of pulling the player back out
  const r2 = createRound(base({ hazards: [{ x: 400, y: 270, r: 40 }], playerStart: { x: 420, y: 270 }, enemyStart: { x: 600, y: 270 } }));
  r2.edge.player = 0.2;
  const d = chooseEnemyMove(r2).dir;
  assert.equal(Math.hypot(d.x, d.y), 0);
});
