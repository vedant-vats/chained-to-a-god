// How often does a simple "walk to the far side of the pit and pull" player beat each god?
// Usage: node scripts/botcheck.mjs [rounds per god]
import { createRound, stepRound } from '../src/game.js';
import { chooseEnemyMove } from '../src/enemy.js';
import { ROUNDS, STEP } from '../src/config.js';

const N = Number(process.argv[2] || 40);

// the trailer bot: stand past the pit nearest the god, so the chain drags him across it
function simplePlayer(r, jitter) {
  const p = r.player, e = r.enemy;
  let best = null, bd = 1e9;
  for (const h of r.def.hazards) { const d = Math.hypot(h.x - e.x, h.y - e.y) - h.r; if (d < bd) { bd = d; best = h; } }
  const ang = Math.atan2(best.y - e.y, best.x - e.x) + jitter;
  let dx = best.x + Math.cos(ang) * (best.r + 150) - p.x, dy = best.y + Math.sin(ang) * (best.r + 150) - p.y;
  for (const h of r.def.hazards) {
    const hx = p.x - h.x, hy = p.y - h.y, hd = Math.hypot(hx, hy);
    if (hd < h.r + 80) { const push = (h.r + 80 - hd) * 12; dx += hx / hd * push; dy += hy / hd * push; }
  }
  const l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 40);
  return { dir: { x: dx / l * k, y: dy / l * k }, brace: false, dash: bd < 70 && p.dashCd <= 0 };
}

const rows = [];
for (let g = 0; g < ROUNDS.length; g++) {
  const tally = { win: 0, lose: 0, draw: 0 };
  for (let s = 0; s < N; s++) {
    const r = createRound(ROUNDS[g], 1000 + s);
    const jitter = [0, 0.5, -0.5][s % 3];
    while (!r.result) {
      const e = chooseEnemyMove(r);
      stepRound(r, simplePlayer(r, jitter), e.dir, e.brace, STEP, e.use);
    }
    tally[r.result]++;
  }
  rows.push(`${ROUNDS[g].god.padEnd(11)} bot wins ${String(Math.round(100 * tally.win / N)).padStart(3)}%   loses ${Math.round(100 * tally.lose / N)}%   draws ${Math.round(100 * tally.draw / N)}%`);
}
console.log(rows.join('\n'));
