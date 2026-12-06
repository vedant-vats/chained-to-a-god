import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, stepRound } from '../src/game.js';
import { usePickup } from '../src/pickups.js';
import { chooseEnemyMove } from '../src/enemy.js';
import { ropeLength } from '../src/rope.js';
import {
  PICKUP_FIRST, PICKUP_EVERY, PICKUP_TTL, REEL_TIME, STAKE_R, BODY_RADIUS, ARENA_W, ARENA_H,
} from '../src/config.js';

const still = { dir: { x: 0, y: 0 }, brace: false };
const def = (over = {}) => ({
  pillars: [{ x: 480, y: 130, r: 40 }],
  hazards: [{ x: 800, y: 270, r: 40 }],
  playerStart: { x: 200, y: 270 }, enemyStart: { x: 400, y: 270 },
  enemy: { speed: 150, mass: 1, canBrace: false, smart: false },
  ...over,
});
const run = (r, secs, input = still) => { for (let i = 0; i < Math.round(secs * 60); i++) stepRound(r, input, { x: 0, y: 0 }, false); };

test('first pickup spawns at PICKUP_FIRST on a safe spot', () => {
  const r = createRound(def(), 1);
  run(r, PICKUP_FIRST - 0.1);
  assert.equal(r.pickup, null);
  run(r, 0.2);
  const p = r.pickup;
  assert.ok(p && ['reel', 'swap', 'stake'].includes(p.kind));
  assert.ok(p.x >= 50 && p.y >= 50 && p.x <= ARENA_W - 50 && p.y <= ARENA_H - 50);
  for (const h of r.def.hazards) assert.ok(Math.hypot(p.x - h.x, p.y - h.y) >= h.r + 50);
  for (const c of r.def.pillars) assert.ok(Math.hypot(p.x - c.x, p.y - c.y) >= c.r + 50);
  for (const b of [r.player, r.enemy]) assert.ok(Math.hypot(p.x - b.x, p.y - b.y) >= 80);
});

test('pickup expires after PICKUP_TTL, next one comes PICKUP_EVERY later', () => {
  const r = createRound(def(), 2);
  run(r, PICKUP_FIRST + 0.05);
  assert.ok(r.pickup);
  // bodies stand still and it spawns >= 80 px from them, so nobody touches it
  run(r, PICKUP_TTL);
  assert.equal(r.pickup, null);
  run(r, PICKUP_EVERY - 0.2);
  assert.equal(r.pickup, null);
  run(r, 0.4);
  assert.ok(r.pickup);
});

test('walking onto a pickup collects it; a full hand does not', () => {
  const r = createRound(def(), 3);
  r.pickup = { kind: 'swap', x: r.player.x + 5, y: r.player.y, ttl: 5 };
  run(r, 1 / 60);
  assert.equal(r.player.item, 'swap');
  assert.equal(r.pickup, null);
  assert.ok(r.events.some(e => e.type === 'collect' && e.who === 'player'));
  r.pickup = { kind: 'reel', x: r.player.x, y: r.player.y + 5, ttl: 5 };
  run(r, 1 / 60);
  assert.equal(r.player.item, 'swap');
  assert.ok(r.pickup, 'still on the floor');
});

test('E uses the held item once', () => {
  const r = createRound(def(), 4);
  r.player.item = 'stake';
  stepRound(r, { ...still, use: true }, { x: 0, y: 0 }, false);
  assert.equal(r.player.item, null);
  assert.equal(r.def.pillars.length, 2);
});

test('swap trades places and keeps the rope attached', () => {
  const r = createRound(def(), 5);
  r.player.item = 'swap';
  const p0 = { x: r.player.x, y: r.player.y }, e0 = { x: r.enemy.x, y: r.enemy.y };
  usePickup(r, 'player');
  assert.deepEqual([r.player.x, r.player.y], [e0.x, e0.y]);
  assert.deepEqual([r.enemy.x, r.enemy.y], [p0.x, p0.y]);
  assert.deepEqual([r.rope.points[0].x, r.rope.points[0].y], [r.player.x, r.player.y]);
  assert.deepEqual([r.rope.points.at(-1).x, r.rope.points.at(-1).y], [r.enemy.x, r.enemy.y]);
});

test('stake plants a column and the user ends up outside it', () => {
  const r = createRound(def(), 6);
  r.player.item = 'stake';
  stepRound(r, { ...still, use: true }, { x: 0, y: 0 }, false);
  const c = r.def.pillars.at(-1);
  assert.equal(c.r, STAKE_R);
  assert.ok(Math.hypot(r.player.x - c.x, r.player.y - c.y) >= STAKE_R + BODY_RADIUS - 0.01);
});

test('reel yanks the other body much more than the reeler', () => {
  const r = createRound(def({ playerStart: { x: 200, y: 270 }, enemyStart: { x: 455, y: 270 } }), 7);
  run(r, 0.2); // settle, rope just slack/tight
  const p0 = r.player.x, e0 = r.enemy.x;
  r.player.item = 'reel';
  stepRound(r, { ...still, use: true }, { x: 0, y: 0 }, false);
  run(r, REEL_TIME - 1 / 60);
  const movedP = Math.abs(r.player.x - p0), movedE = Math.abs(r.enemy.x - e0);
  assert.ok(movedE > 30, `enemy moved ${movedE}`);
  assert.ok(movedE > movedP * 3, `p ${movedP} e ${movedE}`);
  run(r, 0.5);
  assert.equal(r.player.reelT, 0);
});

test('enemy uses swap when dragged toward a close pit, reel when the player is by a pit', () => {
  const r = createRound(def({
    hazards: [{ x: 420, y: 160, r: 30 }],
    playerStart: { x: 200, y: 160 }, enemyStart: { x: 520, y: 160 },
  }), 8); // stretched: rope pulls enemy toward the pit at 420
  r.enemy.item = 'swap';
  assert.equal(chooseEnemyMove(r).use, true);
  r.enemy.item = null;
  assert.equal(chooseEnemyMove(r).use, false);

  const r2 = createRound(def({
    hazards: [{ x: 260, y: 270, r: 30 }],
    playerStart: { x: 200, y: 270 }, enemyStart: { x: 520, y: 270 },
  }), 9);
  r2.enemy.item = 'reel';
  assert.ok(ropeLength(r2.rope) >= r2.rope.maxLen - 1);
  assert.equal(chooseEnemyMove(r2).use, true);
});
