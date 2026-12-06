// Arena twists, one or two per god round: wine, gusts, orbit, breathe, lightning.
// (war cry lives in enemy.js: it only changes how often the enemy charges.)
import { TWISTS, CRUMBLE_TIME, ARENA_W, ARENA_H } from './config.js';

const has = (round, t) => round.def.twists?.includes(t);
// a round can tune a twist: def.tune = { breathe: { amount: 0.25 } }
export const tw = (round, t) => ({ ...TWISTS[t], ...(round.def.tune?.[t] ?? {}) });

export function initTwists(round) {
  round.gust = { phase: 'idle', t: TWISTS.gusts.every, dx: 0, dy: 0 };
  round.bolt = { phase: 'idle', t: TWISTS.lightning.every, x: 0, y: 0 };
  round.stumble = { t: TWISTS.wine.stumbleMax, active: 0, dx: 0, dy: 0 };
  for (const h of round.def.hazards) h.baseR = h.r;
}

// Runs at the start of a step, after the step's start positions are saved,
// so pushes here count as real movement (and give momentum).
export function stepTwists(round, dt) {
  const { player, enemy, def, events } = round;

  if (has(round, 'wine')) {
    // spilled wine: you slide on it (slow to turn); and the god stumbles now and then
    const Wn = tw(round, 'wine');
    for (const b of [player, enemy]) {
      b.accelMult = (def.slicks ?? []).some(s => Math.hypot(b.x - s.x, b.y - s.y) < s.r) ? Wn.slickAccel : 1;
    }
    const st = round.stumble;
    if (st.active > 0) st.active -= dt;
    else {
      st.t -= dt;
      if (st.t <= 0) {
        const a = round.rand() * Math.PI * 2;
        st.dx = Math.cos(a); st.dy = Math.sin(a); st.active = Wn.stumbleTime;
        st.t = Wn.stumbleMin + round.rand() * (Wn.stumbleMax - Wn.stumbleMin);
        events.push({ type: 'stumble', x: enemy.x, y: enemy.y });
      }
    }
  }

  if (has(round, 'gusts')) {
    const G = tw(round, 'gusts'), g = round.gust;
    g.t -= dt;
    if (g.phase === 'idle' && g.t <= 0) {
      const a = round.rand() * Math.PI * 2;
      g.dx = Math.cos(a); g.dy = Math.sin(a); g.phase = 'warn'; g.t = G.warn;
      events.push({ type: 'gustWarn' });
    } else if (g.phase === 'warn' && g.t <= 0) {
      g.phase = 'blow'; g.t = G.time;
      events.push({ type: 'gust' });
    } else if (g.phase === 'blow') {
      for (const b of [player, enemy]) { b.x += g.dx * G.speed * dt; b.y += g.dy * G.speed * dt; }
      if (g.t <= 0) { g.phase = 'idle'; g.t = G.every; }
    }
  }

  if (has(round, 'orbit')) {
    const O = tw(round, 'orbit'), a = O.speed * dt, c = Math.cos(a), s = Math.sin(a);
    for (const p of def.pillars) {
      if (p.stake) continue;
      const dx = p.x - O.cx, dy = p.y - O.cy;
      p.x = O.cx + dx * c - dy * s; p.y = O.cy + dx * s + dy * c;
    }
  }

  if (has(round, 'breathe')) {
    const B = tw(round, 'breathe'), k = 1 + B.amount * Math.sin((round.time / B.period) * Math.PI * 2);
    for (const h of def.hazards) h.r = h.baseR * k;
  }

  if (has(round, 'lightning')) {
    const L = tw(round, 'lightning'), b = round.bolt;
    b.t -= dt;
    if (b.phase === 'idle' && b.t <= 0) {
      // aimed near the player, near the enemy, or anywhere: Zeus hits both sides
      const roll = round.rand();
      const who = roll < L.nearPlayer ? player : roll < L.nearPlayer + L.nearEnemy ? enemy : null;
      if (who) {
        b.x = who.x + (round.rand() - 0.5) * 120; b.y = who.y + (round.rand() - 0.5) * 120;
      } else {
        b.x = 60 + round.rand() * (ARENA_W - 120); b.y = 60 + round.rand() * (ARENA_H - 120);
      }
      b.phase = 'warn'; b.t = L.warn;
      events.push({ type: 'boltWarn', x: b.x, y: b.y });
    } else if (b.phase === 'warn' && b.t <= 0) {
      for (const body of [player, enemy]) {
        const dx = body.x - b.x, dy = body.y - b.y, d = Math.hypot(dx, dy);
        if (d < L.radius) {
          const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0;
          body.x += nx * L.knock; body.y += ny * L.knock;
        }
      }
      for (const p of def.pillars) if (Math.hypot(p.x - b.x, p.y - b.y) < L.radius + p.r) p.wear = CRUMBLE_TIME;
      events.push({ type: 'bolt', x: b.x, y: b.y });
      b.phase = 'idle'; b.t = L.every;
    }
  }
}
