import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, stepRound } from '../src/game.js';
import { DASH, PLAYER_SPEED, CHARGE } from '../src/config.js';

const flat = (over = {}) => ({
  pillars: [], hazards: [{ x: 930, y: 520, r: 10 }],
  playerStart: { x: 300, y: 270 }, enemyStart: { x: 500, y: 270 },
  enemy: { speed: 0, mass: 1, canBrace: false, smart: false, charge: false }, ...over,
});
const step = (r, dir, dash = false) => stepRound(r, { dir, brace: false, dash }, { x: 0, y: 0 }, false);

test('dash: instant burst at DASH.mult x speed, then a cooldown', () => {
  const r = createRound(flat());
  step(r, { x: 0, y: -1 }, true);
  assert.ok(Math.abs(Math.hypot(r.player.vx, r.player.vy) - PLAYER_SPEED * DASH.mult) < 1, `speed ${Math.hypot(r.player.vx, r.player.vy)}`);
  for (let i = 0; i < 5; i++) step(r, { x: 0, y: -1 });
  step(r, { x: 0, y: 1 }, true); // still cooling down: no second dash
  assert.deepEqual([r.player.dashX, r.player.dashY], [0, -1], 'second dash refused');
  assert.ok(r.player.dashCd > 0);
});

test('whip: chain slack, dash away, snap = you plant your feet and the enemy flies', () => {
  const whip = dash => {
    // start 150 px apart: chain slack. dash (or just run) straight away from the enemy.
    const r = createRound(flat({ playerStart: { x: 400, y: 270 }, enemyStart: { x: 550, y: 270 } }));
    let snapped = false, best = 0;
    for (let i = 0; i < 60; i++) {
      step(r, { x: -1, y: 0 }, dash && i === 0);
      if (r.events.some(e => e.type === 'snap' && e.who === 'player')) snapped = true;
      r.events.length = 0;
      best = Math.max(best, -r.enemy.vx);
    }
    return { snapped, best };
  };
  const plain = whip(false), dashed = whip(true);
  assert.equal(plain.snapped, false);
  assert.equal(dashed.snapped, true);
  assert.ok(dashed.best > plain.best * 1.5, `enemy fling: dash ${dashed.best.toFixed(0)} vs walk ${plain.best.toFixed(0)}`);
});

test('no whip if the chain was already tight when you dashed', () => {
  const r = createRound(flat({ playerStart: { x: 300, y: 270 }, enemyStart: { x: 300 + 262, y: 270 } }));
  step(r, { x: -1, y: 0 });
  r.events.length = 0;
  for (let i = 0; i < 20; i++) {
    step(r, { x: -1, y: 0 }, i === 0);
    assert.equal(r.events.some(e => e.type === 'snap'), false);
    r.events.length = 0;
  }
});
