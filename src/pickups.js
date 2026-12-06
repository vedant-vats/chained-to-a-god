// Amphorae dropped into the arena: Reel, Swap, Stake.
// One on the floor at a time; touch to pick up (one in hand); use with E.
import {
  ARENA_W, ARENA_H, BODY_RADIUS, PICKUP_FIRST, PICKUP_EVERY, PICKUP_TTL, PICKUP_KINDS,
  REEL_TIME, STAKE_R,
} from './config.js';

const MARGIN = 50, CLEAR = 50, FROM_BODY = 80, REACH = BODY_RADIUS + 14;

export function initPickups(round, seed) {
  round.pickup = null;
  round.pickupT = PICKUP_FIRST;
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  round.rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function safeSpot(round) {
  const { def, player, enemy, rand } = round;
  for (let i = 0; i < 40; i++) {
    const p = { x: MARGIN + rand() * (ARENA_W - 2 * MARGIN), y: MARGIN + rand() * (ARENA_H - 2 * MARGIN) };
    const ok = def.hazards.every(h => Math.hypot(p.x - h.x, p.y - h.y) >= h.r + CLEAR) &&
      def.pillars.every(c => Math.hypot(p.x - c.x, p.y - c.y) >= c.r + CLEAR) &&
      [player, enemy].every(b => Math.hypot(p.x - b.x, p.y - b.y) >= FROM_BODY);
    if (ok) return p;
  }
  return null; // try again next step
}

export function tickPickups(round, dt) {
  const { player, enemy, events } = round;
  if (!round.pickup) {
    round.pickupT -= dt;
    if (round.pickupT <= 0) {
      const spot = safeSpot(round);
      if (spot) {
        const kind = PICKUP_KINDS[Math.floor(round.rand() * PICKUP_KINDS.length)];
        round.pickup = { kind, x: spot.x, y: spot.y, ttl: PICKUP_TTL };
        events.push({ type: 'spawn', kind, x: spot.x, y: spot.y });
      }
    }
    return;
  }
  const p = round.pickup;
  for (const [who, b] of [['player', player], ['enemy', enemy]]) {
    if (!b.item && Math.hypot(b.x - p.x, b.y - p.y) < REACH) {
      b.item = p.kind;
      events.push({ type: 'collect', who, kind: p.kind, x: p.x, y: p.y });
      round.pickup = null;
      round.pickupT = PICKUP_EVERY;
      return;
    }
  }
  p.ttl -= dt;
  if (p.ttl <= 0) { round.pickup = null; round.pickupT = PICKUP_EVERY; }
}

export function usePickup(round, who) {
  const b = round[who];
  const kind = b.item;
  if (!kind) return false;
  b.item = null;
  round.events.push({ type: 'use', who, kind, x: b.x, y: b.y });
  if (kind === 'reel') {
    b.reelT = REEL_TIME;
  } else if (kind === 'swap') {
    const { player, enemy, rope } = round;
    [player.x, enemy.x] = [enemy.x, player.x];
    [player.y, enemy.y] = [enemy.y, player.y];
    // the rope keeps its shape (and its wraps); only its ends change owner
    rope.points.reverse();
  } else if (kind === 'stake') {
    round.def.pillars.push({ x: b.x, y: b.y, r: STAKE_R, wear: 0 });
  }
  return true;
}
