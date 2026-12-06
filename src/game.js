// One round: player vs enemy on one layout. Pure logic, no drawing.
import { ROPE_SEGMENTS, ROPE_ITERATIONS, STEP, ROUNDS, ROUND_TIME } from './config.js';
import { createRope, stepRope } from './rope.js';
import {
  createBody, moveBody, tryBrace, tickBrace, applyRopePull,
  clampToArena, pushBodyOutOfPillars, inHazard,
} from './physics.js';

export function createRound(def) {
  const player = createBody(def.playerStart.x, def.playerStart.y);
  const enemy = createBody(def.enemyStart.x, def.enemyStart.y, {
    speed: def.enemy.speed, mass: def.enemy.mass,
  });
  return { def, player, enemy, rope: createRope(player, enemy, ROPE_SEGMENTS), result: null, time: 0 };
}

export function stepRound(round, input, enemyDir, enemyBrace, dt = STEP) {
  if (round.result) return;
  const { player, enemy, rope, def } = round;
  round.time += dt;

  if (input.brace) tryBrace(player);
  if (enemyBrace && def.enemy.canBrace) tryBrace(enemy);
  tickBrace(player, dt);
  tickBrace(enemy, dt);

  moveBody(player, input.dir, dt);
  moveBody(enemy, enemyDir, dt);
  settle(round);
  stepRope(rope, player, enemy, def.pillars, ROPE_ITERATIONS);
  applyRopePull(player, enemy, rope);
  settle(round);

  const pIn = inHazard(player, def.hazards);
  const eIn = inHazard(enemy, def.hazards);
  if (pIn && eIn) round.result = 'draw';
  else if (pIn) round.result = 'lose';
  else if (eIn) round.result = 'win';
  else if (round.time >= ROUND_TIME - 1e-9) round.result = 'draw';
}

function settle({ player, enemy, def }) {
  for (const b of [player, enemy]) { pushBodyOutOfPillars(b, def.pillars); clampToArena(b); }
}

// The 5-round run. Win moves on; lose or draw replays the same round.
export function createCampaign() {
  return { index: 0, round: createRound(ROUNDS[0]), finished: false };
}

export function nextRound(c) {
  if (c.round.result === 'win') c.index += 1;
  if (c.index >= ROUNDS.length) { c.finished = true; c.index = ROUNDS.length - 1; return; }
  c.round = createRound(ROUNDS[c.index]);
}
