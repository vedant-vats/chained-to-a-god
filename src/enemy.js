// Enemy brain: a small utility AI.
// 1. Pick a goal spot past a hazard, on the far side from the player, so the
//    rope drags the player ACROSS the hazard. Re-aimed every step, sticky to one
//    hazard. Smart enemies only pick spots where the rope line misses pillars.
// 2. Walk there with grid path finding (A*) round hazards and pillars.
// 3. Brace when the rope is dragging the enemy toward a nearby hazard.
import { ARENA_W, ARENA_H, BODY_RADIUS, CHARGE, STEP, DASH, TWISTS } from './config.js';
import { ropeEndPull, ropeLength } from './rope.js';

const DANGER_DIST = 25;    // keep this far from hazard edges
const BRACE_DIST = 80;     // react when dragged toward a hazard this close
const EDGE_DIST = 35;      // this close to the edge, plant your feet instead of stepping
const SIDESTEP = { drag: 40, time: 0.8, rest: 1.2 }; // px/s toward the pit that counts as losing; seconds

const norm = (x, y) => { const d = Math.hypot(x, y); return d < 1e-9 ? { x: 0, y: 0 } : { x: x / d, y: y / d }; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const hazardAt = (p, hazards, pad = 0) => hazards.some(h => dist(p, h) < h.r + pad);
const blocked = (p, def) =>
  p.x < BODY_RADIUS || p.y < BODY_RADIUS || p.x > ARENA_W - BODY_RADIUS || p.y > ARENA_H - BODY_RADIUS ||
  def.pillars.some(c => dist(p, c) < c.r + BODY_RADIUS);

// First pillar the straight line a->b passes through, or null.
function pillarBetween(a, b, pillars) {
  const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) return null;
  for (const c of pillars) {
    const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2));
    if (Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y) < c.r) return c;
  }
  return null;
}

function nearest(list, p) {
  let best = null, bestD = Infinity;
  for (const h of list) {
    const d = dist(p, h) - h.r;
    if (d < bestD) { bestD = d; best = h; }
  }
  return best;
}

const inArena = p =>
  p.x >= BODY_RADIUS && p.y >= BODY_RADIUS && p.x <= ARENA_W - BODY_RADIUS && p.y <= ARENA_H - BODY_RADIUS;

// Where should the enemy stand? The rope pulls the player toward the enemy
// (or toward the pillar it bends round). Stand past a hazard, on the far side
// from the player, far enough that the player is dragged across it.
// Each goal has a score = how straight the player's path runs through the hazard.
// where the player will be in a moment (they slide now that bodies have momentum)
const LEAD = 0.25;
const ahead = p => ({ x: p.x + (p.vx || 0) * LEAD, y: p.y + (p.vy || 0) * LEAD });

function goalsFor(round, h, needCross = true) {
  const { def } = round;
  const player = ahead(round.player);
  const out = [];
  const toH = norm(h.x - player.x, h.y - player.y);
  // The player is pulled toward the goal and stops a rope length short of it.
  // Good goal = the player crosses the hazard's near edge before stopping.
  const L = round.rope.maxLen; // rope shortens during a round
  const crosses = g => dist(player, g) - L > dist(player, h) - h.r + 5;
  const minL = h.r + DANGER_DIST + 20, maxL = Math.max(minL, L * 0.95);
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2;
    const d = { x: Math.cos(a), y: Math.sin(a) };
    for (let j = 0; j <= 4; j++) {
      const L = maxL - (maxL - minL) * (j / 4);
      const g = { x: h.x + d.x * L, y: h.y + d.y * L, score: d.x * toH.x + d.y * toH.y };
      if (!needCross || crosses(g)) out.push(g);
    }
  }
  // Smart enemies only pick spots where the rope runs clear of pillars,
  // so it won't snag and swing the player past the hazard.
  const clear = g => !def.enemy.smart || !pillarBetween(player, g, def.pillars);
  return out.filter(g => inArena(g) && !hazardAt(g, def.hazards, DANGER_DIST) && !blocked(g, def) && g.score > 0.3 && clear(g));
}

const bestOf = (goals, enemy) => {
  const sc = g => Math.round(g.score * 10) / 10;
  return goals.sort((a, b) => (sc(b) - sc(a)) || (dist(a, enemy) - dist(b, enemy)))[0] ?? null;
};

// Sticks to one hazard (round.aiHazard) and re-aims every step from where the
// player is now. Switches hazard only when the current one has no good spot.
export function pickGoal(round) {
  const { def, enemy } = round;
  const cur = def.hazards[round.aiHazard ?? -1];
  if (cur) {
    const g = bestOf(goalsFor(round, cur), enemy);
    if (g && g.score > 0.6) return g;
  }
  let best = null, bestH = -1;
  def.hazards.forEach((h, i) => {
    const g = bestOf(goalsFor(round, h), enemy);
    if (g && (!best || g.score > best.score + 0.05 || (Math.abs(g.score - best.score) <= 0.05 && dist(g, enemy) < dist(best, enemy)))) { best = g; bestH = i; }
  });
  if (!best) {
    // nothing drags the player across a hazard from here yet:
    // drag them toward the nearest one and try again as they get closer.
    const h = nearest(def.hazards, ahead(round.player));
    best = h ? bestOf(goalsFor(round, h, false), enemy) : null;
    bestH = def.hazards.indexOf(h);
  }
  round.aiHazard = bestH;
  return best;
}

// Grid path finding (A*) so the enemy walks round hazards and pillars
// instead of getting stuck against them.
const CELL = 20;
const COLS = Math.ceil(ARENA_W / CELL), ROWS = Math.ceil(ARENA_H / CELL);

function cellBlocked(cx, cy, def) {
  const p = { x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2 };
  return def.hazards.some(h => dist(p, h) < h.r + BODY_RADIUS + 6) ||
    def.pillars.some(c => dist(p, c) < c.r + BODY_RADIUS);
}

export function findPath(def, from, to) {
  const key = (x, y) => y * COLS + x;
  const cl = v => Math.max(0, v);
  const sx = Math.min(COLS - 1, cl(Math.floor(from.x / CELL))), sy = Math.min(ROWS - 1, cl(Math.floor(from.y / CELL)));
  const tx = Math.min(COLS - 1, cl(Math.floor(to.x / CELL))), ty = Math.min(ROWS - 1, cl(Math.floor(to.y / CELL)));
  const g = new Map([[key(sx, sy), 0]]), came = new Map();
  const open = [{ x: sx, y: sy, f: 0 }];
  const closed = new Set();
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    const ck = key(cur.x, cur.y);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let k = ck;
      while (k !== undefined) { path.push({ x: (k % COLS) * CELL + CELL / 2, y: Math.floor(k / COLS) * CELL + CELL / 2 }); k = came.get(k); }
      return path.reverse();
    }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (!dx && !dy) continue;
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (cellBlocked(nx, ny, def) && !(nx === tx && ny === ty)) continue;
      const ng = g.get(ck) + (dx && dy ? 1.414 : 1);
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng); came.set(nk, ck);
        open.push({ x: nx, y: ny, f: ng + Math.hypot(tx - nx, ty - ny) });
      }
    }
  }
  return null;
}

// A run-up spot toward the player whose straight path stays clear of pits,
// pillars and walls. Tries straight at the player first, then angled.
function runInSpot(round) {
  const { enemy, player, def } = round;
  const base = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
    const a = base + off;
    let ok = true;
    for (let k = 1; k <= 7 && ok; k++) {
      const p = { x: enemy.x + Math.cos(a) * CHARGE.runIn * k / 7, y: enemy.y + Math.sin(a) * CHARGE.runIn * k / 7 };
      ok = inArena(p) && !hazardAt(p, def.hazards, DANGER_DIST + BODY_RADIUS) && !blocked(p, def);
    }
    if (ok) return { x: enemy.x + Math.cos(a) * CHARGE.runIn, y: enemy.y + Math.sin(a) * CHARGE.runIn };
  }
  return null;
}

// Charge state machine:
//   normal -> windup (the tell, feet planted) -> approach (run at the player, chain goes slack)
//   -> charge (turn and sprint to the goal past the pit) -> cooldown -> normal.
// The snap (chain tight again) is detected in game.js, which plants the enemy's feet.
function chargeState(round, goal) {
  const { enemy, player, def } = round;
  const ai = round.ai ??= { state: 'normal', t: 0, cd: CHARGE.cooldown * 0.5, wasSlack: false };
  enemy.speedMult = 1;
  if (ai.state === 'normal') {
    ai.cd -= STEP;
    const safe = def.hazards.every(h => dist(enemy, h) - h.r > CHARGE.safe);
    if (CHARGE.on && def.enemy.charge && ai.cd <= 0 && safe && goal && goal.score > 0.8 && dist(enemy, goal) > CHARGE.minDist) {
      ai.state = 'windup'; ai.t = CHARGE.windup; ai.target = { x: goal.x, y: goal.y };
    }
  } else if (ai.state === 'windup') {
    enemy.snapT = Math.max(enemy.snapT, STEP * 2); // plant feet during the tell
    ai.t -= STEP;
    if (ai.t <= 0) {
      ai.runTo = runInSpot(round);
      if (ai.runTo) { ai.state = 'approach'; ai.t = CHARGE.approach; ai.wasSlack = false; }
      else { ai.state = 'normal'; ai.cd = 1; } // no clear run-up: try again soon
    }
  } else if (ai.state === 'approach') {
    enemy.speedMult = CHARGE.sprint;
    ai.t -= STEP;
    if (ai.t <= 0 || dist(enemy, ai.runTo) < 20) { ai.state = 'charge'; ai.t = CHARGE.time; }
  } else if (ai.state === 'charge') {
    enemy.speedMult = CHARGE.sprint;
    ai.t -= STEP;
    if (ai.t <= 0) ai.state = 'cooldown';
  }
  if (ai.state === 'cooldown') {
    ai.state = 'normal';
    const cry = def.twists?.includes('warcry') ? (def.tune?.warcry?.cooldownMult ?? TWISTS.warcry.cooldownMult) : 1;
    ai.cd = (CHARGE.cooldown + ((round.rand ? round.rand() : 0.5) - 0.5) * 2 * CHARGE.jitter) * cry;
  }
  return ai;
}

export function chooseEnemyMove(round) {
  const { enemy, rope, def } = round;
  const goal = pickGoal(round);
  round.aiGoal = goal;
  const ai = chargeState(round, goal);
  // never break off to charge while the player hangs over a pit edge: finish the pull
  if ((round.edge?.player ?? 0) > 0 && (ai.state === 'windup' || ai.state === 'approach')) { ai.state = 'normal'; ai.cd = 1; enemy.speedMult = 1; }

  let dir = { x: 0, y: 0 };
  if (ai.state === 'windup') {
    // the tell: plant your feet and glare at the target
  } else if (ai.state === 'approach') {
    // run straight at the player; the chain goes slack
    dir = norm(ai.runTo.x - enemy.x, ai.runTo.y - enemy.y);
  } else if (goal && dist(enemy, goal) > 8) {
    const path = findPath(def, enemy, goal);
    const next = path && path.length > 2 ? path[2] : goal;
    dir = norm(next.x - enemy.x, next.y - enemy.y);
    // ease in so momentum doesn't carry it past the spot
    const ease = ai.state === 'charge' ? 1 : Math.min(1, dist(enemy, goal) / 15);
    dir = { x: dir.x * ease, y: dir.y * ease };
  }

  // is the rope dragging the enemy toward a pit that is close?
  const pull = ropeEndPull(rope, 'b');
  let danger = null;
  if (pull.x || pull.y) for (const h of def.hazards) {
    const gap = dist(h, enemy) - h.r;
    if (gap < BRACE_DIST && pull.x * (h.x - enemy.x) + pull.y * (h.y - enemy.y) > 0 && (!danger || gap < danger.gap)) danger = { h, gap };
  }
  const dragged = Boolean(danger);
  // sidestep: walk out of the line of pull, to the side away from the pit centre, leaning against the pull
  // only when it is really losing ground (being dragged toward that pit), not while it is the one pulling;
  // a sidestep lasts at most SIDESTEP.time, then it goes back on the attack for SIDESTEP.rest
  ai.sideT = Math.max(0, (ai.sideT ?? 0) - STEP);
  ai.sideRest = Math.max(0, (ai.sideRest ?? 0) - STEP);
  const toPit = danger && norm(danger.h.x - enemy.x, danger.h.y - enemy.y);
  const losing = danger && enemy.vx * toPit.x + enemy.vy * toPit.y > SIDESTEP.drag;
  if (losing && ai.sideT <= 0 && ai.sideRest <= 0) { ai.sideT = SIDESTEP.time; ai.sideRest = SIDESTEP.time + SIDESTEP.rest; }
  if (danger && ai.sideT > 0 && ai.state === 'normal') {
    const p = norm(pull.x, pull.y);
    let side = { x: -p.y, y: p.x };
    if (side.x * (enemy.x - danger.h.x) + side.y * (enemy.y - danger.h.y) < 0) side = { x: -side.x, y: -side.y };
    dir = norm(side.x - p.x * 0.3, side.y - p.y * 0.3);
  }
  // parked at its goal with a slack chain: back away from the player until the chain bites
  if (ai.state === 'normal' && goal && dist(enemy, goal) <= 8 && ropeLength(rope) < rope.maxLen - 2) dir = norm(enemy.x - round.player.x, enemy.y - round.player.y);

  // edge grab: hanging on, climb straight out; the player hanging on, keep the chain taut and walk away
  const hangingIn = def.hazards.find(h => (round.edge?.enemy ?? 0) > 0 && dist(h, enemy) < h.r);
  if (hangingIn) dir = norm(enemy.x - hangingIn.x, enemy.y - hangingIn.y);
  else if ((round.edge?.player ?? 0) > 0) {
    // head for the far side of that pit, so the chain pulls the player across its centre
    const P = round.player, pit = def.hazards.find(h => dist(h, P) < h.r);
    // from the far side, walk away and drag them across; from the near side, stand still so the chain doesn't pull them out
    if (pit) {
      const farSide = (enemy.x - pit.x) * (pit.x - P.x) + (enemy.y - pit.y) * (pit.y - P.y) > 0;
      dir = farSide ? norm(enemy.x - P.x, enemy.y - P.y) : { x: 0, y: 0 };
    }
  }

  // reading the player's dash: brace a moment after it starts (only enemies that can brace)
  if (round.player.dashT > 0 && ai.dashSeen === undefined) ai.dashSeen = DASH.enemyReact;
  let readDash = false;
  if (ai.dashSeen !== undefined) {
    ai.dashSeen -= STEP;
    if (ai.dashSeen <= 0) { readDash = true; ai.dashSeen = undefined; }
  }
  const brace = Boolean(def.enemy.canBrace && ((dragged && danger.gap < EDGE_DIST && ai.state === 'normal') || readDash));

  // pickups: Swap/Stake to get out of trouble, Reel to finish the player off
  let use = false;
  if (enemy.item === 'swap' || enemy.item === 'stake') use = Boolean(dragged);
  else if (enemy.item === 'reel') {
    const tight = ropeLength(rope) >= rope.maxLen - 1;
    use = tight && def.hazards.some(h => dist(h, round.player) - h.r < 90);
  }
  return { dir, brace, use };
}
