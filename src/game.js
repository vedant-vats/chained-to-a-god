// One round: player vs enemy on one layout. Pure logic, no drawing.
import {
  ROPE_SEGMENTS, ROPE_ITERATIONS, STEP, ROUNDS, ROUND_TIME, EDGE,
  CHAIN, ROPE_LENGTH, CRUMBLE_TIME, SHRINK_START, SHRINK_RATE, ROPE_MIN, REEL_AMOUNT, REEL_TIME, CHARGE, DASH,
} from './config.js';
import { initPickups, tickPickups, usePickup } from './pickups.js';
import { initTwists, stepTwists } from './twists.js';
import { createRope, stepRope, relaxRope, ropeLength, setRopeLength } from './rope.js';
import {
  createBody, moveBody, updateVelocity, tryBrace, tickBrace, tryDash, tickDash, applyRopePull,
  clampToArena, pushBodyOutOfPillars, inHazard,
} from './physics.js';

export function createRound(sharedDef, seed = 1) {
  // own copy: pillars crumble during a round, ROUNDS must stay untouched
  const def = { ...sharedDef, pillars: sharedDef.pillars.map(c => ({ ...c, wear: 0 })), hazards: sharedDef.hazards.map(h => ({ ...h })) };
  const player = createBody(def.playerStart.x, def.playerStart.y);
  const enemy = createBody(def.enemyStart.x, def.enemyStart.y, {
    speed: def.enemy.speed, mass: def.enemy.mass,
  });
  const round = { def, player, enemy, rope: createRope(player, enemy, ROPE_SEGMENTS), result: null, time: 0, events: [], edge: { player: 0, enemy: 0 } };
  initPickups(round, seed);
  initTwists(round);
  return round;
}

export function stepRound(round, input, enemyDir, enemyBrace, dt = STEP, enemyUse = false) {
  if (round.result) return;
  const { player, enemy, rope, def } = round;
  round.time += dt;

  if (input.brace) tryBrace(player);
  if (enemyBrace && def.enemy.canBrace) tryBrace(enemy);
  tickDash(player, dt);
  if (input.dash && tryDash(player, input.dir)) round.events.push({ type: 'dash', x: player.x, y: player.y });
  if (input.use) usePickup(round, 'player');
  if (enemyUse) usePickup(round, 'enemy');
  tickBrace(player, dt);
  tickBrace(enemy, dt);
  for (const b of [player, enemy]) { b.reelT = Math.max(0, b.reelT - dt); b.snapT = Math.max(0, b.snapT - dt); }

  const p0 = [player.x, player.y], e0 = [enemy.x, enemy.y];
  stepTwists(round, dt);
  moveBody(player, input.dir, dt);
  // a stumbling god (Dionysus) lurches the wrong way for a moment
  moveBody(enemy, round.stumble?.active > 0 ? { x: round.stumble.dx, y: round.stumble.dy } : enemyDir, dt);
  settle(round);
  const shrink = Math.max(0, round.time - SHRINK_START) * (def.shrinkRate ?? SHRINK_RATE);
  // Reel pulls the rope in over the first third of a second, then holds
  const reelT = Math.max(player.reelT, enemy.reelT);
  const reel = reelT > 0 ? REEL_AMOUNT * Math.min(1, (REEL_TIME - reelT) / (REEL_TIME / 3)) : 0;
  setRopeLength(rope, Math.max(ROPE_MIN - reel, ROPE_LENGTH - shrink - reel));
  stepRope(rope, player, enemy, def.pillars, ROPE_ITERATIONS);
  // tight = stretched to its length, measured before the pull fixes it up
  const wasTight = round.tight ?? false;
  round.tight = ropeLength(rope) >= rope.maxLen - 1;
  chargeSnap(round);
  // Whip dash: chain was slack, goes tight during/just after your dash -> you plant your feet
  if (round.tight && !wasTight && player.whipT > 0) {
    player.snapT = CHARGE.snap;
    player.snapMass = DASH.snapMass;
    player.whipT = 0;
    round.events.push({ type: 'snap', who: 'player', x: enemy.x, y: enemy.y });
  }
  const before = [player.x, player.y, enemy.x, enemy.y];
  applyRopePull(player, enemy, rope, CHAIN.spring, CHAIN.stretch);
  const moved = Math.hypot(player.x - before[0], player.y - before[1]) + Math.hypot(enemy.x - before[2], enemy.y - before[3]);
  if (moved > 0.5) round.events.push({ type: 'yank', strength: moved });
  settle(round);
  relaxRope(rope, player, enemy, def.pillars, ROPE_ITERATIONS); // chain keeps up after a yank
  updateVelocity(player, p0[0], p0[1], dt);
  updateVelocity(enemy, e0[0], e0[1], dt);
  wearPillars(round, dt);
  tickPickups(round, dt);

  const pIn = overEdge(round, 'player', player, def.hazards, dt);
  const eIn = overEdge(round, 'enemy', enemy, def.hazards, dt);
  if (pIn && eIn) round.result = 'draw';
  else if (pIn) round.result = 'lose';
  else if (eIn) round.result = 'win';
  if (pIn || eIn) {
    const who = pIn && eIn ? 'both' : pIn ? 'player' : 'enemy';
    const b = pIn ? player : enemy;
    round.events.push({ type: 'fall', who, x: b.x, y: b.y });
  }
  else if (round.time >= ROUND_TIME - 1e-9) round.result = 'draw';
}

// Edge grab: true once the body has fallen in. Over the edge, it hangs on for EDGE.hold seconds
// (and can climb back out, which wears the hang off at twice the speed); dragged past EDGE.deep x the radius it falls at once.
function overEdge(round, who, body, hazards, dt) {
  const h = hazards.find(h => Math.hypot(body.x - h.x, body.y - h.y) < h.r);
  if (!h) { round.edge[who] = Math.max(0, round.edge[who] - dt * 2); return false; } // climbing out: the hang wears off
  if (Math.hypot(body.x - h.x, body.y - h.y) < h.r * EDGE.deep) return true;
  if (round.edge[who] === 0) round.events.push({ type: 'edge', who, x: body.x, y: body.y });
  round.edge[who] += dt;
  return round.edge[who] >= EDGE.hold;
}

// Enemy Charge: once the chain went slack during the sprint, the moment it
// goes tight again the enemy plants its feet (heavy) so the player takes the whip.
function chargeSnap(round) {
  const ai = round.ai;
  if (!ai || (ai.state !== 'approach' && ai.state !== 'charge')) return;
  if (!round.tight) { ai.wasSlack = true; return; }
  if (ai.state === 'charge' && ai.wasSlack) {
    round.enemy.snapT = CHARGE.snap;
    round.events.push({ type: 'snap', who: 'enemy', x: round.player.x, y: round.player.y });
    ai.state = 'cooldown';
  }
}

// A tight rope bent round a pillar wears it down; at CRUMBLE_TIME it breaks.
// Stops "hug a pillar and nobody can ever drag you" stalemates.
function wearPillars({ rope, def, events, tight }, dt) {
  if (!tight) return; // slack: no wear
  const pts = rope.points;
  for (const c of def.pillars) {
    let touching = false;
    for (let i = 1; i < pts.length - 1 && !touching; i++) {
      touching = Math.hypot(pts[i].x - c.x, pts[i].y - c.y) < c.r + 1.5;
    }
    if (touching) c.wear += dt;
  }
  for (const c of def.pillars) if (c.wear >= CRUMBLE_TIME) events.push({ type: 'crumble', x: c.x, y: c.y });
  def.pillars = def.pillars.filter(c => c.wear < CRUMBLE_TIME);
}

function settle({ player, enemy, def }) {
  for (const b of [player, enemy]) { pushBodyOutOfPillars(b, def.pillars); clampToArena(b); }
}

// different pickup drops every time a round starts
const newSeed = () => Math.floor(Math.random() * 1e9);

// The 5-round run. Win moves on; lose or draw replays the same round.
export function createCampaign() {
  return { index: 0, round: createRound(ROUNDS[0], newSeed()), finished: false };
}

export function startRound(c, index) {
  c.index = index;
  c.finished = false;
  c.round = createRound(ROUNDS[index], newSeed());
}

export function nextRound(c) {
  if (c.round.result === 'win') c.index += 1;
  if (c.index >= ROUNDS.length) { c.finished = true; c.index = ROUNDS.length - 1; return; }
  c.round = createRound(ROUNDS[c.index], newSeed());
}
