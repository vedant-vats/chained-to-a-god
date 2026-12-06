// Bodies (player and enemy), bracing, rope pull, walls, hazards, fixed step.
import {
  PLAYER_SPEED, PLAYER_MASS, BODY_RADIUS, BRACE_MASS, BRACE_TIME, BRACE_COOLDOWN,
  BRACE_SPEED_MULT, ARENA_W, ARENA_H, STEP, MAX_STEPS, ACCEL, MAX_SPEED, DASH,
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
    speedMult: 1, // >1 while sprinting (enemy Charge)
    snapT: 0,    // seconds of the brace-at-the-snap left (Charge / Whip dash)
    dashT: 0, dashCd: 0, whipT: 0, dashX: 0, dashY: 0,
  };
}

export const isBracing = body => body.braceT > 0;

// Momentum: steer the current velocity toward where you want to go,
// instead of setting it. Yanks from the chain stay in the velocity and fade out.
export function moveBody(body, dir, dt) {
  if (body.dashT > 0) {
    // dashing: steer toward the burst speed, but the chain can still slow you
    // (a forced speed made the dasher act infinitely heavy)
    const k = Math.min(1, ACCEL * dt);
    body.vx += (body.dashX * body.speed * DASH.mult - body.vx) * k;
    body.vy += (body.dashY * body.speed * DASH.mult - body.vy) * k;
    body.x += body.vx * dt; body.y += body.vy * dt;
    return;
  }
  // dir longer than 1 is normalised; shorter means "go slower" (the AI easing in)
  const len = Math.hypot(dir.x, dir.y);
  const speed = body.speed * (body.speedMult ?? 1) * (isBracing(body) ? BRACE_SPEED_MULT : 1) * Math.min(1, len);
  const tx = len < 1e-9 ? 0 : (dir.x / len) * speed;
  const ty = len < 1e-9 ? 0 : (dir.y / len) * speed;
  const k = Math.min(1, ACCEL * (body.accelMult ?? 1) * dt); // accelMult < 1 on slippery floor
  body.vx += (tx - body.vx) * k;
  body.vy += (ty - body.vy) * k;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

// After the chain and walls have moved a body, its real velocity is how far
// it actually went this step. That is what carries a yank into the next step.
export function updateVelocity(body, prevX, prevY, dt) {
  body.vx = (body.x - prevX) / dt;
  body.vy = (body.y - prevY) / dt;
  const sp = Math.hypot(body.vx, body.vy);
  if (sp > MAX_SPEED) { body.vx *= MAX_SPEED / sp; body.vy *= MAX_SPEED / sp; }
}

// Dash toward dir (or the way you are already moving). Refused on cooldown or standing still.
export function tryDash(body, dir) {
  if (body.dashCd > 0 || body.dashT > 0) return false;
  let x = dir.x, y = dir.y;
  if (Math.hypot(x, y) < 1e-9) { x = body.vx; y = body.vy; }
  const l = Math.hypot(x, y);
  if (l < 1e-6) return false;
  body.dashX = x / l; body.dashY = y / l;
  body.dashT = DASH.time;
  body.whipT = DASH.window;
  body.dashCd = DASH.cooldown + DASH.time;
  body.vx = body.dashX * body.speed * DASH.mult;
  body.vy = body.dashY * body.speed * DASH.mult;
  return true;
}

export function tickDash(body, dt) {
  body.dashT = Math.max(0, body.dashT - dt);
  body.whipT = Math.max(0, body.whipT - dt);
  body.dashCd = Math.max(0, body.dashCd - dt);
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
export const effectiveMass = body => {
  if (isBracing(body) || body.reelT > 0) return BRACE_MASS;
  if (body.snapT > 0) return body.snapMass ?? BRACE_MASS; // planted at a snap
  return body.mass;
};

// The rope is stretched past its length: pull both ends back along the rope,
// the lighter body moving more. Pull goes toward the next rope point, so a rope
// wrapped round a pillar drags you toward the pillar, not toward the other body.
export function applyRopePull(a, b, rope, spring = 1, maxStretch = Infinity) {
  const pa = ropeEndPull(rope, 'a');
  const pb = ropeEndPull(rope, 'b');
  const excess = Math.hypot(pa.x, pa.y);
  if (excess === 0) return;
  // springy: pull back only part of the stretch each step, all of it past the limit
  const limit = maxStretch * rope.maxLen;
  const k = excess > limit ? (excess - limit + (limit * spring)) / excess : spring;
  const ia = 1 / effectiveMass(a), ib = 1 / effectiveMass(b);
  const wa = ia / (ia + ib), wb = ib / (ia + ib);
  a.x += pa.x * wa * k; a.y += pa.y * wa * k;
  b.x += pb.x * wb * k; b.y += pb.y * wb * k;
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
