import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, stepRound } from '../src/game.js';
import { TWISTS, CRUMBLE_TIME } from '../src/config.js';

const base = (twists, over = {}) => ({
  god: 'TEST', theme: 'vineyard', hint: '', twists,
  pillars: [{ x: 300, y: 150, r: 40 }],
  hazards: [{ x: 800, y: 450, r: 40 }],
  playerStart: { x: 200, y: 300 }, enemyStart: { x: 400, y: 300 },
  enemy: { speed: 0, mass: 1, canBrace: false, smart: false, charge: false }, ...over,
});
const still = { dir: { x: 0, y: 0 }, brace: false };
const run = (r, secs, onStep = () => {}) => { for (let i = 0; i < Math.round(secs * 60) && !r.result; i++) { stepRound(r, still, { x: 0, y: 0 }, false); onStep(r); } };

test('gusts: warning first, then both bodies drift the same way', () => {
  const r = createRound(base(['gusts']), 3);
  let warned = false, p0 = null, e0 = null;
  run(r, TWISTS.gusts.every + TWISTS.gusts.warn + TWISTS.gusts.time, x => {
    if (x.gust.phase === 'warn') warned = true;
    if (x.gust.phase === 'blow' && !p0) { p0 = { x: x.player.x, y: x.player.y }; e0 = { x: x.enemy.x, y: x.enemy.y }; }
  });
  assert.ok(warned && p0, 'warned, then blew');
  const dp = Math.hypot(r.player.x - p0.x, r.player.y - p0.y), de = Math.hypot(r.enemy.x - e0.x, r.enemy.y - e0.y);
  assert.ok(dp > 60 && de > 60, `drift p ${dp} e ${de}`);
});

test('orbit: columns turn round the centre, stakes stay put', () => {
  const r = createRound(base(['orbit']), 4);
  r.def.pillars.push({ x: 700, y: 120, r: 26, wear: 0, stake: true });
  const c0 = { ...r.def.pillars[0] };
  run(r, 2);
  const c = r.def.pillars[0], { cx, cy } = TWISTS.orbit;
  assert.ok(Math.abs(Math.hypot(c.x - cx, c.y - cy) - Math.hypot(c0.x - cx, c0.y - cy)) < 0.5, 'same radius');
  assert.ok(Math.hypot(c.x - c0.x, c.y - c0.y) > 50, 'it moved');
  assert.deepEqual([r.def.pillars[1].x, r.def.pillars[1].y], [700, 120]);
});

test('breathe: pits swell and shrink, shared round data untouched', () => {
  const d = base(['breathe']);
  const r = createRound(d, 5);
  let lo = Infinity, hi = 0;
  run(r, TWISTS.breathe.period, x => { lo = Math.min(lo, x.def.hazards[0].r); hi = Math.max(hi, x.def.hazards[0].r); });
  assert.ok(hi >= 40 * (1 + TWISTS.breathe.amount) - 1 && lo <= 40 * (1 - TWISTS.breathe.amount) + 1, `${lo}..${hi}`);
  assert.equal(d.hazards[0].r, 40);
});

test('lightning: marks a spot, then knocks bodies away and breaks columns there', () => {
  const r = createRound(base(['lightning']), 6);
  let marked = null, struck = false;
  run(r, TWISTS.lightning.every + TWISTS.lightning.warn + 0.2, x => {
    if (x.bolt.phase === 'warn' && !marked) {
      // aim it at the player and the column to check both effects
      x.bolt.x = x.player.x; x.bolt.y = x.player.y; marked = { x: x.bolt.x, y: x.bolt.y };
      x.def.pillars[0].x = x.player.x + 60; x.def.pillars[0].y = x.player.y;
    }
    if (x.events.some(e => e.type === 'bolt')) struck = true;
    x.events.length = 0;
  });
  assert.ok(marked && struck);
  assert.equal(r.def.pillars.length, 0, 'column broke');
});

test('war cry: charges come about twice as often', () => {
  // count charges with and without, same everything else
  const count = twists => {
    const r = createRound(base(twists, { enemy: { speed: 280, mass: 1, canBrace: false, smart: false, charge: true },
      hazards: [{ x: 700, y: 300, r: 40 }], playerStart: { x: 150, y: 300 }, enemyStart: { x: 380, y: 300 } }), 7);
    let n = 0, prev = 'normal';
    for (let i = 0; i < 60 * 30 && !r.result; i++) {
      // eslint-disable-next-line
      const { chooseEnemyMove } = globalThis.__enemy;
      const e = chooseEnemyMove(r);
      stepRound(r, { dir: { x: r.player.x - r.enemy.x, y: r.player.y - r.enemy.y }, brace: false }, e.dir, e.brace, 1 / 60, e.use);
      if (r.ai.state === 'windup' && prev !== 'windup') n++;
      prev = r.ai.state; r.events.length = 0;
    }
    return n;
  };
  return import('../src/enemy.js').then(m => {
    globalThis.__enemy = m;
    const plain = count([]), cry = count(['warcry']);
    assert.ok(cry >= plain * 1.5 && cry > plain, `plain ${plain}, war cry ${cry}`);
  });
});

test('Kratos: the chain tightens faster', () => {
  const a = createRound(base([]), 8), b = createRound(base([], { shrinkRate: 9 }), 8);
  run(a, 12); run(b, 12);
  assert.ok(b.rope.maxLen < a.rope.maxLen - 10, `${b.rope.maxLen} vs ${a.rope.maxLen}`);
});

test('wine: slick floor makes you slide (slow to change direction)', () => {
  const mk = slick => createRound(base(slick ? ['wine'] : [], { slicks: [{ x: 200, y: 300, r: 80 }] }), 9);
  const turn = r => {
    for (let i = 0; i < 20; i++) stepRound(r, { dir: { x: 0, y: -1 }, brace: false }, { x: 0, y: 0 }, false);
    for (let i = 0; i < 6; i++) stepRound(r, { dir: { x: 0, y: 1 }, brace: false }, { x: 0, y: 0 }, false);
    return r.player.vy; // still moving up (negative) if sliding
  };
  assert.ok(turn(mk(true)) < -60 && turn(mk(false)) > 0, 'slick floor keeps your momentum');
});

test('wine: the enemy stumbles now and then', () => {
  const r = createRound(base(['wine'], { slicks: [] }), 10);
  let stumbled = false;
  for (let i = 0; i < 60 * 12; i++) {
    stepRound(r, still, { x: 0, y: 0 }, false);
    if (r.events.some(e => e.type === 'stumble')) stumbled = true;
    r.events.length = 0;
  }
  assert.ok(stumbled);
});

test('lightning can be aimed at either fighter', () => {
  const r = createRound(base(['lightning']), 11);
  const near = { player: 0, enemy: 0 };
  for (let i = 0; i < 60 * 40; i++) {
    stepRound(r, still, { x: 0, y: 0 }, false);
    const w = r.events.find(e => e.type === 'boltWarn');
    if (w) near[Math.hypot(w.x - r.player.x, w.y - r.player.y) < Math.hypot(w.x - r.enemy.x, w.y - r.enemy.y) ? 'player' : 'enemy']++;
    r.events.length = 0;
    if (r.result) break;
  }
  assert.ok(near.player > 0 && near.enemy > 0, JSON.stringify(near));
});
