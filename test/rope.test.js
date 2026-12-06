import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRope, stepRope, ropeLength, ropeEndPull } from '../src/rope.js';
import { ROPE_LENGTH, ROPE_SEGMENTS, ROPE_ITERATIONS } from '../src/config.js';

// Net turns the rope makes around a point (sum of angle steps / 2pi).
const winding = (rope, c) => {
  let total = 0;
  const pts = rope.points;
  for (let i = 0; i < pts.length - 1; i++) {
    const a1 = Math.atan2(pts[i].y - c.y, pts[i].x - c.x);
    const a2 = Math.atan2(pts[i + 1].y - c.y, pts[i + 1].x - c.x);
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    total += d;
  }
  return total / (2 * Math.PI);
};

const insideAny = (rope, pillars) =>
  rope.points.some(p => pillars.some(c => Math.hypot(p.x - c.x, p.y - c.y) < c.r - 0.5));

test('createRope has segments + 1 points, pinned at both ends', () => {
  const rope = createRope({ x: 0, y: 0 }, { x: 100, y: 0 }, ROPE_SEGMENTS);
  assert.equal(rope.points.length, ROPE_SEGMENTS + 1);
  assert.deepEqual([rope.points[0].x, rope.points[0].y], [0, 0]);
  assert.deepEqual([rope.points.at(-1).x, rope.points.at(-1).y], [100, 0]);
});

test('straight rope with no pillars keeps its length', () => {
  const a = { x: 100, y: 100 }, b = { x: 300, y: 100 };
  const rope = createRope(a, b, ROPE_SEGMENTS);
  for (let i = 0; i < 30; i++) stepRope(rope, a, b, [], ROPE_ITERATIONS);
  assert.ok(Math.abs(ropeLength(rope) - 200) < 2, `length ${ropeLength(rope)}`);
});

// Ruling: plan started the ends on the pillar's centre line, which puts the rope
// inside the pillar at t=0. Start below the pillar instead, then sweep up.
function sweepUp(stepsPerMove) {
  const pillars = [{ x: 300, y: 270, r: 40 }];
  const a = { x: 170, y: 350 }, b = { x: 430, y: 350 };
  const rope = createRope(a, b, ROPE_SEGMENTS);
  const dy = 220 / 60 * stepsPerMove;
  let worst = false;
  while (a.y > 200) {
    a.y -= dy; b.y -= dy;
    stepRope(rope, a, b, pillars, ROPE_ITERATIONS);
    if (insideAny(rope, pillars)) worst = true;
  }
  return { rope, pillars, worst };
}

test('rope wraps pillar', () => {
  const { rope, pillars, worst } = sweepUp(1);
  assert.equal(worst, false);
  assert.equal(insideAny(rope, pillars), false);
  // the middle of the rope is caught under the pillar
  const mid = rope.points[ROPE_SEGMENTS / 2];
  assert.ok(mid.y > 270, `mid y ${mid.y}`);
});

test('rope does not pass through pillar at max speed', () => {
  const { rope, worst } = sweepUp(4);
  assert.equal(worst, false);
  const mid = rope.points[ROPE_SEGMENTS / 2];
  assert.ok(mid.y > 270, `mid y ${mid.y}`);
});

// Ruling: plan asked for 2 wraps of an r=40 pillar, which needs 503 px of rope;
// the rope is 260 px. Use an r=15 post (2 wraps = 188 px) so the test is possible.
test('double wrap stays then unwraps', () => {
  const pillars = [{ x: 300, y: 270, r: 15 }];
  const b = { x: 420, y: 270 };
  const a = { x: 260, y: 270 };
  const rope = createRope(a, b, ROPE_SEGMENTS);
  const R = 40, n = 240;
  const at = i => {
    const t = Math.PI + (i / n) * 4 * Math.PI;
    a.x = 300 + R * Math.cos(t); a.y = 270 + R * Math.sin(t);
  };
  // a and b sit on opposite sides, so unwrapped = 0.5 turn, two wraps = 1.5+
  for (let i = 1; i <= n; i++) { at(i); stepRope(rope, a, b, pillars, ROPE_ITERATIONS); }
  assert.ok(Math.abs(winding(rope, pillars[0])) >= 1.4, `turns ${winding(rope, pillars[0])}`);
  assert.equal(insideAny(rope, pillars), false);
  for (let i = n - 1; i >= 0; i--) { at(i); stepRope(rope, a, b, pillars, ROPE_ITERATIONS); }
  for (let i = 0; i < 30; i++) stepRope(rope, a, b, pillars, ROPE_ITERATIONS);
  assert.ok(Math.abs(winding(rope, pillars[0])) <= 0.6, `turns ${winding(rope, pillars[0])}`);
  assert.equal(insideAny(rope, pillars), false);
});

test('ropeEndPull is zero when slack and points along the rope when taut', () => {
  const a = { x: 100, y: 100 }, b = { x: 200, y: 100 };
  const slack = createRope(a, b, ROPE_SEGMENTS);
  assert.deepEqual(ropeEndPull(slack, 'a'), { x: 0, y: 0 });

  const b2 = { x: 100 + ROPE_LENGTH + 60, y: 100 };
  const taut = createRope(a, b2, ROPE_SEGMENTS);
  const pa = ropeEndPull(taut, 'a');
  const pb = ropeEndPull(taut, 'b');
  assert.ok(pa.x > 0 && Math.abs(pa.y) < 1e-9, `pa ${JSON.stringify(pa)}`);
  assert.ok(pb.x < 0, `pb ${JSON.stringify(pb)}`);
  assert.ok(Math.abs(Math.hypot(pa.x, pa.y) - 60) < 1);
});

import { setRopeLength } from '../src/rope.js';

test('setRopeLength changes how long the rope is before it pulls', () => {
  const a = { x: 100, y: 100 }, b = { x: 320, y: 100 };
  const rope = createRope(a, b, ROPE_SEGMENTS);
  assert.deepEqual(ropeEndPull(rope, 'a'), { x: 0, y: 0 }); // 220 < 260: slack
  setRopeLength(rope, 200);
  assert.equal(rope.maxLen, 200);
  assert.ok(Math.abs(rope.segLen - 200 / ROPE_SEGMENTS) < 1e-9);
  assert.ok(Math.abs(ropeEndPull(rope, 'a').x - 20) < 1e-6);
});
