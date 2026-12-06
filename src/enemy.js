// Enemy brain: a small utility AI.
// 1. Pick a goal spot: somewhere that, with the rope tight, drags the player
//    into a hazard (straight across it, or round a pillar if the enemy is smart).
// 2. Each step, look at 16 spots around itself and walk toward the one that
//    gets closest to the goal without going near a hazard.
import { ROPE_LENGTH, ARENA_W, ARENA_H, BODY_RADIUS } from './config.js';
import { ropeEndPull } from './rope.js';

const RING = 60;           // how far ahead it looks each step
const SAMPLES = 16;
const DANGER_DIST = 25;    // keep this far from hazard edges
const BRACE_DIST = 80;     // brace when dragged toward a hazard this close

const norm = (x, y) => { const d = Math.hypot(x, y); return d < 1e-9 ? { x: 0, y: 0 } : { x: x / d, y: y / d }; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const hazardAt = (p, hazards, pad = 0) => hazards.some(h => dist(p, h) < h.r + pad);
const blocked = (p, def) =>
  p.x < BODY_RADIUS || p.y < BODY_RADIUS || p.x > ARENA_W - BODY_RADIUS || p.y > ARENA_H - BODY_RADIUS ||
  def.pillars.some(c => dist(p, c) < c.r + BODY_RADIUS);

// Candidate goals. Each says: stand here, and the rope pulls the player along
// `pull`. Score = how well that pull points at the nearest hazard.
export function pickGoal(round) {
  const { player, def } = round;
  const goals = [];
  for (const h of def.hazards) {
    const toH = norm(h.x - player.x, h.y - player.y);
    // straight line: stand beyond the hazard, a rope length from the player
    const reach = Math.max(ROPE_LENGTH * 1.15, dist(player, h) + h.r + DANGER_DIST + 20);
    goals.push({ x: player.x + toH.x * reach, y: player.y + toH.y * reach, score: 1 / (1 + dist(player, h) / 200) });
    if (def.enemy.smart) {
      // round a pillar: pillar roughly on the player->hazard side, enemy goes
      // behind it so the rope bends round and pulls the player at the pillar.
      for (const c of def.pillars) {
        const toC = norm(c.x - player.x, c.y - player.y);
        const lineUp = toC.x * toH.x + toC.y * toH.y;
        if (lineUp < 0.5) continue;
        const side = { x: -toC.y, y: toC.x };
        const s = dist(player, c) + c.r + 50;
        for (const sign of [1, -1]) {
          goals.push({
            x: player.x + toC.x * s + side.x * sign * (c.r + 40),
            y: player.y + toC.y * s + side.y * sign * (c.r + 40),
            score: lineUp / (1 + dist(player, h) / 200),
          });
        }
      }
    }
  }
    // goals past a wall are clamped to it; goals in pillars or hazards are dropped
  for (const g of goals) {
    g.x = Math.min(ARENA_W - BODY_RADIUS, Math.max(BODY_RADIUS, g.x));
    g.y = Math.min(ARENA_H - BODY_RADIUS, Math.max(BODY_RADIUS, g.y));
  }
  const valid = goals.filter(g => !hazardAt(g, def.hazards, DANGER_DIST) && !blocked(g, def));
  if (!valid.length) return null;
  // best pull first, then the one the enemy reaches soonest
  valid.sort((a, b) => (b.score - a.score) || (dist(a, round.enemy) - dist(b, round.enemy)));
  return valid[0];
}

export function chooseEnemyMove(round) {
  const { enemy, rope, def } = round;
  const goal = pickGoal(round);

  let dir = { x: 0, y: 0 };
  if (goal) {
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < SAMPLES; i++) {
      const a = (i / SAMPLES) * Math.PI * 2;
      const q = { x: enemy.x + Math.cos(a) * RING, y: enemy.y + Math.sin(a) * RING };
      if (hazardAt(q, def.hazards) || blocked(q, def)) continue;
      // also reject spots whose straight path cuts a hazard
      const mid = { x: (q.x + enemy.x) / 2, y: (q.y + enemy.y) / 2 };
      if (hazardAt(mid, def.hazards)) continue;
      let s = -dist(q, goal);
      if (hazardAt(q, def.hazards, DANGER_DIST)) s -= 200;
      if (s > bestScore) { bestScore = s; best = q; }
    }
    if (best && dist(enemy, goal) > 8) dir = norm(best.x - enemy.x, best.y - enemy.y);
  }

  let brace = false;
  if (def.enemy.canBrace) {
    const pull = ropeEndPull(rope, 'b');
    if (pull.x || pull.y) {
      brace = def.hazards.some(h => {
        const gap = dist(h, enemy) - h.r;
        const towards = pull.x * (h.x - enemy.x) + pull.y * (h.y - enemy.y) > 0;
        return gap < BRACE_DIST && towards;
      });
    }
  }
  return { dir, brace };
}
