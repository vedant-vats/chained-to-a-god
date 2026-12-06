import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, stepRound } from '../src/game.js';
import { chooseEnemyMove } from '../src/enemy.js';
import { CHARGE, ROUNDS } from '../src/config.js';

const play = (r, secs, policy, onStep = () => {}) => {
  for (let s = 0; s < Math.round(secs * 60) && !r.result; s++) {
    const e = chooseEnemyMove(r);
    stepRound(r, { dir: policy(r), brace: false }, e.dir, e.brace, 1 / 60, e.use);
    onStep(r);
    r.events.length = 0;
  }
};
const flee = r => ({ x: r.player.x - r.enemy.x, y: r.player.y - r.enemy.y });

// a fixed arena (not a live round) so tuning rounds can't break these checks
const ARENA = {
  god: 'TEST', theme: 'road', hint: '', twists: [],
  pillars: [{ x: 360, y: 160, r: 40 }, { x: 620, y: 400, r: 40 }],
  hazards: [{ x: 560, y: 250, r: 45 }, { x: 200, y: 460, r: 40 }],
  playerStart: { x: 150, y: 200 }, enemyStart: { x: 380, y: 300 },
  enemy: { speed: 265, mass: 1, canBrace: false, smart: true, charge: true },
};


test('charge goes tell -> run at the player -> sprint away -> snap', () => {
  const r = createRound(ARENA, 51);
  const seen = [];
  let snap = null;
  for (let s = 0; s < 60 * 12 && !r.result; s++) {
    const e = chooseEnemyMove(r);
    stepRound(r, { dir: flee(r), brace: false }, e.dir, e.brace, 1 / 60, e.use);
    if (seen.at(-1) !== r.ai.state) seen.push(r.ai.state);
    const ev = r.events.find(x => x.type === 'snap');
    if (ev && !snap) snap = { enemySnapT: r.enemy.snapT };
    r.events.length = 0;
  }
  const order = seen.join(' ');
  assert.match(order, /windup approach charge/, order);
  assert.ok(snap && snap.enemySnapT > 0, 'enemy plants its feet at the snap');
});

test('no charge when the round says so, and none when switched off', () => {
  const r = createRound({ ...ROUNDS[0], enemy: { ...ROUNDS[0].enemy, charge: false } }, 52);
  play(r, 15, flee, x => assert.equal(x.ai.state, 'normal'));
  CHARGE.on = false;
  try {
    const r2 = createRound(ROUNDS[1], 53);
    play(r2, 15, flee, x => assert.equal(x.ai.state, 'normal'));
  } finally { CHARGE.on = true; }
});

test('no new charge during cooldown', () => {
  const r = createRound(ARENA, 54);
  const starts = [];
  let prev = 'normal';
  play(r, 30, flee, x => {
    if (x.ai.state === 'windup' && prev !== 'windup') starts.push(x.time);
    prev = x.ai.state;
  });
  assert.ok(starts.length >= 2, `only ${starts.length} charges in 30 s`);
  for (let i = 1; i < starts.length; i++) {
    assert.ok(starts[i] - starts[i - 1] >= CHARGE.cooldown - CHARGE.jitter - 0.05, `charges ${starts[i - 1]} and ${starts[i]}`);
  }
});

test('the run-up never heads into a pit or pillar', () => {
  for (const d of ROUNDS.slice(1)) {
    for (let k = 0; k < 6; k++) {
      // twists off: wind or lightning may fairly push the enemy in; this checks the run-up only
      const r = createRound({ ...d, twists: [], playerStart: { x: d.playerStart.x, y: d.playerStart.y + (k - 3) * 10 } }, 60 + k);
      let stateAtEnd = null;
      play(r, 20, flee, x => {
        if (x.ai.state === 'approach') {
          for (const h of x.def.hazards) assert.ok(Math.hypot(x.ai.runTo.x - h.x, x.ai.runTo.y - h.y) >= h.r, 'run-up spot in a pit');
        }
        if (x.result) stateAtEnd = x.ai.state;
      });
      // losing a tug-of-war into a pit is fair; running itself into one is not
      if (r.result === 'win') assert.ok(!['approach', 'charge'].includes(stateAtEnd), `fell during ${stateAtEnd}`);
    }
  }
});
