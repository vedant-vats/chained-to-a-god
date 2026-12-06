// Bodies (player and enemy), bracing, rope pull, walls, hazards, fixed step.
import {
  PLAYER_SPEED, PLAYER_MASS, BODY_RADIUS, BRACE_MASS, BRACE_TIME, BRACE_COOLDOWN,
  BRACE_SPEED_MULT, ARENA_W, ARENA_H, STEP, MAX_STEPS,
} from './config.js';
import { ropeEndPull } from './rope.js';

export function createBody(x, y, opts = {}) {
  return {
    x, y, vx: 0, vy: 0,
    mass: opts.mass ?? PLAYER_MASS,
    speed: opts.speed ?? PLAYER_SPEED,
    braceT: 0,   // seconds of brace left
    braceCd: 0,  // seconds until brace can be used again
    reelT: 0,    // seconds of a Reel yank left
    item: null,  // pickup in hand: 'reel' | 'swap' | 'stake' | null
  };
}

export const isBracing = body => body.braceT > 0;

export function moveBody(body, dir, dt) {
  const len = Math.hypot(dir.x, dir.y);
  if (len < 1e-9) { body.vx = 0; body.vy = 0; return; }
  const speed = body.speed * (isBracing(body) ? BRACE_SPEED_MULT : 1);
  body.vx = (dir.x / len) * speed;
  body.vy = (dir.y / len) * speed;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

export function tryBrace(body) {
  if (isBracing(body) || body.braceCd > 0) return false;
  body.braceT = BRACE_TIME;
  return true;
}

export function tickBrace(body, dt) {
  if (body.braceT > 0) {
    body.braceT -= dt;
    if (body.braceT <= 0) { body.braceT = 0; body.braceCd = BRACE_COOLDOWN; }
  } else if (body.braceCd > 0) {
    body.braceCd = Math.max(0, body.braceCd - dt);
  }
}

// heavy while bracing or reeling in
export const effectiveMass = body => (isBracing(body) || body.reelT > 0 ? BRACE_MASS : body.mass);

// The rope is stretched past its length: pull both ends back along the rope,
// the lighter body moving more. Pull goes toward the next rope point, so a rope
// wrapped round a pillar drags you toward the pillar, not toward the other body.
export function applyRopePull(a, b, rope) {
  const pa = ropeEndPull(rope, 'a');
  const pb = ropeEndPull(rope, 'b');
  const ia = 1 / effectiveMass(a), ib = 1 / effectiveMass(b);
  const wa = ia / (ia + ib), wb = ib / (ia + ib);
  a.x += pa.x * wa; a.y += pa.y * wa;
  b.x += pb.x * wb; b.y += pb.y * wb;
}

export function clampToArena(body, w = ARENA_W, h = ARENA_H) {
  body.x = Math.min(w - BODY_RADIUS, Math.max(BODY_RADIUS, body.x));
  body.y = Math.min(h - BODY_RADIUS, Math.max(BODY_RADIUS, body.y));
}

// Bodies also can't walk through pillars.
export function pushBodyOutOfPillars(body, pillars) {
  for (const c of pillars) {
    const dx = body.x - c.x, dy = body.y - c.y;
    const d = Math.hypot(dx, dy), min = c.r + BODY_RADIUS;
    if (d < min) {
      const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0;
      body.x = c.x + nx * min; body.y = c.y + ny * min;
    }
  }
}

export const inHazard = (body, hazards) =>
  hazards.some(h => Math.hypot(body.x - h.x, body.y - h.y) < h.r);

// Fixed-step clock. Returns how many STEPs to run this frame, never more than
// MAX_STEPS; extra time is dropped so a hidden tab can't explode the rope.
export function makeStepper() {
  let acc = 0;
  return frameDt => {
    acc += frameDt;
    let n = Math.floor(acc / STEP);
    if (n > MAX_STEPS) { n = MAX_STEPS; acc = 0; } else acc -= n * STEP;
    return n;
  };
}
