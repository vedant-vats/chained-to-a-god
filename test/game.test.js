import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, stepRound } from '../src/game.js';
import { ropeLength } from '../src/rope.js';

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

test('there are 9 rounds, Zeus last', () => { assert.equal(ROUNDS.length, 9); assert.equal(ROUNDS.at(-1).god, 'ZEUS'); });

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

test('campaign: win moves on, loss retries, last round win finishes', () => {
  const c = createCampaign();
  assert.equal(c.index, 0);
  c.round.result = 'lose'; nextRound(c);
  assert.equal(c.index, 0);
  assert.equal(c.round.result, null);
  c.round.result = 'win'; nextRound(c);
  assert.equal(c.index, 1);
  c.index = ROUNDS.length - 1; c.round.result = 'win'; nextRound(c);
  assert.equal(c.finished, true);
});

test('in every round the enemy beats a player who stands still, nearly every time', () => {
  // wind and wine make single runs noisy, so check 10 seeds per round
  ROUNDS.forEach((d, i) => {
    let losses = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const r = createRound(d, seed);
      for (let s = 0; s < 60 * 20 && !r.result; s++) {
        const m = chooseEnemyMove(r);
        stepRound(r, still, m.dir, m.brace);
      }
      if (r.result === 'lose') losses++;
    }
    assert.ok(losses >= 7, `round ${i + 1}: idle player lost only ${losses}/10`);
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

import { CRUMBLE_TIME, SHRINK_START, SHRINK_RATE, ROPE_MIN } from '../src/config.js';

// Both bodies start below a pillar and walk up its sides: the rope catches
// under it in a U and goes tight (like hugging a wrapped pillar).
const hugDef = (y = 330) => ({
  pillars: [{ x: 300, y: 270, r: 40 }],
  hazards: [{ x: 900, y: 500, r: 20 }],
  playerStart: { x: 240, y }, enemyStart: { x: 360, y },
  enemy: { speed: 150, mass: 1, canBrace: false, smart: false },
});

// Walk both bodies up the sides of the pillar until the chain is tight under it,
// then hold them there (someone hugging a column while the other pulls).
function wrapAndHold(r, secs, onStep = () => {}) {
  const up = { dir: { x: 0, y: -1 }, brace: false };
  for (let i = 0; i < 60 && ropeLength(r.rope) < r.rope.maxLen - 1; i++) { stepRound(r, up, { x: 0, y: -1 }, false); onStep(); }
  const hold = [230, 150, 370, 150]; // well above the pillar: the chain under it is stretched
  for (let i = 0; i < Math.ceil(secs * 60); i++) {
    stepRound(r, up, { x: 0, y: -1 }, false);
    onStep();
    [r.player.x, r.player.y, r.enemy.x, r.enemy.y] = hold;
  }
}

test('a pillar under rope tension for CRUMBLE_TIME breaks', () => {
  const r = createRound(hugDef());
  wrapAndHold(r, CRUMBLE_TIME + 0.5);
  assert.equal(r.def.pillars.length, 0, 'pillar gone');
});

test('a slack rope touching a pillar does not wear it', () => {
  const r = createRound(hugDef(311)); // 100 px rope resting on the pillar's bottom
  for (let i = 0; i < 60 * (CRUMBLE_TIME + 1); i++) stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.def.pillars.length, 1);
  assert.equal(r.def.pillars[0].wear, 0);
});

test('crumbling never changes the shared round definitions', () => {
  const before = ROUNDS[0].pillars.length;
  const r = createRound(ROUNDS[0]);
  r.def.pillars.pop();
  assert.equal(ROUNDS[0].pillars.length, before);
});

test('rope starts shrinking at SHRINK_START and stops at ROPE_MIN', () => {
  const r = createRound(def());
  const run = secs => { for (let i = 0; i < Math.round(secs * 60); i++) stepRound(r, still, { x: 0, y: 0 }, false); };
  run(SHRINK_START - 0.1);
  assert.equal(r.rope.maxLen, ROPE_LENGTH);
  run(5.1);
  assert.ok(Math.abs(r.rope.maxLen - (ROPE_LENGTH - SHRINK_RATE * 5)) < 0.5, `len ${r.rope.maxLen}`);
  r.time = 1000; stepRound(r, still, { x: 0, y: 0 }, false);
  assert.ok(r.rope.maxLen >= ROPE_MIN);
});

test('events: crumbling pillar emits crumble, falling emits fall', () => {
  const r = createRound(hugDef());
  const seen = [];
  wrapAndHold(r, CRUMBLE_TIME + 0.5, () => { seen.push(...r.events); r.events.length = 0; });
  assert.ok(seen.some(e => e.type === 'crumble' && e.x === 300 && e.y === 270));
  assert.ok(seen.some(e => e.type === 'yank' && e.strength > 0));

  const w = createRound(def({ playerStart: { x: 640, y: 270 }, enemyStart: { x: 800, y: 270 } }));
  stepRound(w, still, { x: 0, y: 0 }, false);
  assert.deepEqual(w.events.find(e => e.type === 'fall'), { type: 'fall', who: 'enemy', x: w.enemy.x, y: w.enemy.y });
});

test('a timeout draw has no fall event', () => {
  const r = createRound(def());
  r.time = ROUND_TIME;
  stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.result, 'draw');
  assert.equal(r.events.some(e => e.type === 'fall'), false);
});

import { startRound } from '../src/game.js';

test('startRound jumps to any round (the Olympus menu picks it)', () => {
  const c = createCampaign();
  startRound(c, 6);
  assert.equal(c.index, 6);
  assert.equal(c.round.def.god, ROUNDS[6].god);
  assert.equal(c.round.result, null);
  assert.equal(c.finished, false);
});

// Edge grab: slipping over the edge is not instant; you fall if you stay over it for EDGE.hold, or get dragged deep.
import { EDGE } from '../src/config.js';
const edgeDef = () => def({ playerStart: { x: 640, y: 270 }, enemyStart: { x: 765, y: 270 } }); // 35 px from a r40 pit's centre

test('a body that slips just over the edge hangs on instead of falling', () => {
  const r = createRound(edgeDef());
  stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.result, null);
  assert.ok(r.edge.enemy > 0);
  assert.ok(r.events.some(e => e.type === 'edge' && e.who === 'enemy'));
});

test('hanging over the edge for EDGE.hold seconds is a fall', () => {
  const r = createRound(edgeDef());
  for (let t = 0; t < EDGE.hold + 0.1 && !r.result; t += 1 / 60) {
    r.enemy.x = 765; r.enemy.y = 270;
    stepRound(r, still, { x: 0, y: 0 }, false);
  }
  assert.equal(r.result, 'win');
});

test('climbing back out wears the hang off', () => {
  const r = createRound(edgeDef());
  for (let i = 0; i < 20; i++) { r.enemy.x = 765; stepRound(r, still, { x: 0, y: 0 }, false); }
  for (let i = 0; i < 20; i++) { r.enemy.x = 700; stepRound(r, still, { x: 0, y: 0 }, false); }
  assert.equal(r.edge.enemy, 0);
  assert.equal(r.result, null);
});

test('dragged deep past the edge is an instant fall', () => {
  const r = createRound(def({ playerStart: { x: 640, y: 270 }, enemyStart: { x: 790, y: 270 } })); // 10 px from the centre
  stepRound(r, still, { x: 0, y: 0 }, false);
  assert.equal(r.result, 'win');
});
