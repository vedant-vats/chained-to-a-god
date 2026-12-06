// Verlet rope: a chain of points. Both ends are pinned to the bodies.
// The rope can go slack, it only resists being stretched.
import { ROPE_LENGTH, ROPE_DAMPING } from './config.js';

export function createRope(a, b, segments) {
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    points.push({ x, y, px: x, py: y });
  }
  return { points, segLen: ROPE_LENGTH / segments, maxLen: ROPE_LENGTH };
}

// Push one point out of any pillar it is inside.
function pushOut(p, pillars) {
  for (const c of pillars) {
    const dx = p.x - c.x, dy = p.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d < c.r) {
      const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0;
      p.x = c.x + nx * c.r;
      p.y = c.y + ny * c.r;
    }
  }
}

// If the middle of a segment cuts through a pillar, push both ends out
// along the same direction. Stops the rope slicing through at speed.
function pushSegmentOut(p, q, pillars) {
  const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
  for (const c of pillars) {
    const dx = mx - c.x, dy = my - c.y;
    const d = Math.hypot(dx, dy);
    if (d < c.r) {
      const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0;
      const push = c.r - d;
      p.x += nx * push; p.y += ny * push;
      q.x += nx * push; q.y += ny * push;
    }
  }
}

export function stepRope(rope, a, b, pillars, iterations) {
  const pts = rope.points;
  const last = pts.length - 1;

  // integrate inner points (top-down, no gravity)
  for (let i = 1; i < last; i++) {
    const p = pts[i];
    const vx = (p.x - p.px) * ROPE_DAMPING;
    const vy = (p.y - p.py) * ROPE_DAMPING;
    p.px = p.x; p.py = p.y;
    p.x += vx; p.y += vy;
  }

  relaxRope(rope, a, b, pillars, iterations);
}

// Fit the chain between its ends without moving it forward in time.
// Run again after the bodies jump (a yank), so the chain keeps up with them.
export function relaxRope(rope, a, b, pillars, iterations) {
  const pts = rope.points;
  const last = pts.length - 1;
  for (let k = 0; k < iterations; k++) {
    pin(pts[0], a);
    pin(pts[last], b);

    // only pull segments that are too long (rope, not stick)
    for (let i = 0; i < last; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q.x - p.x, dy = q.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d <= rope.segLen || d < 1e-6) continue;
      const diff = (d - rope.segLen) / d;
      const pFixed = i === 0, qFixed = i + 1 === last;
      if (pFixed && qFixed) continue;
      const wp = pFixed ? 0 : qFixed ? 1 : 0.5;
      const wq = qFixed ? 0 : pFixed ? 1 : 0.5;
      p.x += dx * diff * wp; p.y += dy * diff * wp;
      q.x -= dx * diff * wq; q.y -= dy * diff * wq;
    }

    // pillars win over length: the rope must never be inside one
    for (let i = 1; i < last; i++) pushOut(pts[i], pillars);
    for (let i = 0; i < last; i++) {
      const p = pts[i], q = pts[i + 1];
      if (i === 0 || i + 1 === last) {
        // keep pinned ends where the bodies are; only move the free point
        const free = i === 0 ? q : p;
        const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        const tmp = { x: mx, y: my };
        pushOut(tmp, pillars);
        free.x += (tmp.x - mx) * 2; free.y += (tmp.y - my) * 2;
      } else {
        pushSegmentOut(p, q, pillars);
      }
    }
  }
  pin(pts[0], a);
  pin(pts[last], b);
}

function pin(p, body) {
  p.x = body.x; p.y = body.y; p.px = body.x; p.py = body.y;
}

// Shorten (or lengthen) the rope. Points stay where they are; the next steps pull them in.
export function setRopeLength(rope, len) {
  rope.maxLen = len;
  rope.segLen = len / (rope.points.length - 1);
}

export function ropeLength(rope) {
  let total = 0;
  const pts = rope.points;
  for (let i = 0; i < pts.length - 1; i++) {
    total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return total;
}

// How hard, and which way, the rope pulls on one end.
// Zero while slack; grows with how far past its length it is stretched.
export function ropeEndPull(rope, end) {
  const excess = ropeLength(rope) - (rope.maxLen ?? ROPE_LENGTH);
  if (excess <= 0) return { x: 0, y: 0 };
  const pts = rope.points;
  const [e, n] = end === 'a' ? [pts[0], pts[1]] : [pts[pts.length - 1], pts[pts.length - 2]];
  const dx = n.x - e.x, dy = n.y - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return { x: 0, y: 0 };
  return { x: (dx / d) * excess, y: (dy / d) * excess };
}
