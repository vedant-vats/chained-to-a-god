// Old Greek red-figure look: dark glaze field, clay columns, black pits,
// cream chain, hand-drawn wobble. Everything here only draws.
import { ARENA_W, ARENA_H, BODY_RADIUS, CRUMBLE_TIME, ROUND_TIME } from './config.js';
import { isBracing } from './physics.js';

export const GREEK = {
  field: '#2a211c', grainRGB: '240,210,170', drag: 'rgba(200,150,110,0.25)',
  pit: '#0e0a08', pitRim: '#7a4a33', spike: '#b0603f',
  col: '#c79574', colWorn: '#b98466', flute: '#8f6249', line: '#0e0a08', crack: '#e8d6b5',
  shadow: 'rgba(0,0,0,0.35)',
  chain: '#d8c4a4', chainTight: '#f0c98a', chainHi: '#0e0a08',
  cream: '#e8d6b5', blue: '#5f86ad', gold: '#cfa65a', clayRed: '#c4654a', darkRed: '#8a3a28',
  text: '#e8d6b5', textSoft: 'rgba(232,214,181,0.6)', slot: '#3a2e27',
};
const FONT = '"Cinzel", "Trajan Pro", Georgia, serif';

// ---------- small hand-drawn helpers ----------
function seeded(seed) {
  seed = Math.abs(Math.floor(seed)) % 2147483646 + 1;
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
const seedOf = (x, y) => Math.round(x * 7.31 + y * 13.7);

function blob(ctx, x, y, r, seed, j = 0.08) {
  const rand = seeded(seed), n = 26;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, rr = r * (1 - j / 2 + rand() * j);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}
function ring(ctx, x, y, r, seed, color, width) {
  const rand = seeded(seed), n = 30, start = rand() * 6;
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= n + 2; i++) {
    const a = start + (i / n) * Math.PI * 2, rr = r + (rand() - 0.5) * 2;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.stroke();
}
// tapered brush stroke
function stroke(ctx, x0, y0, x1, y1, w, color) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + nx * w, (y0 + y1) / 2 + ny * w, x1, y1);
  ctx.quadraticCurveTo((x0 + x1) / 2 - nx * w * 0.7, (y0 + y1) / 2 - ny * w * 0.7, x0, y0);
  ctx.fill();
}
function write(ctx, s, x, y, size, color, align = 'left', spacing = 0) {
  ctx.font = `600 ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(s, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
function meander(ctx, x, y, n, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const mx = x + i * 14;
    ctx.moveTo(mx, y + 8); ctx.lineTo(mx, y); ctx.lineTo(mx + 10, y); ctx.lineTo(mx + 10, y + 6); ctx.lineTo(mx + 5, y + 6); ctx.lineTo(mx + 5, y + 3);
  }
  ctx.stroke();
}

// ---------- background (drawn once) ----------
let field = null;
function background() {
  if (field || typeof document === 'undefined') return field;
  const c = document.createElement('canvas');
  c.width = ARENA_W; c.height = ARENA_H;
  const g = c.getContext('2d');
  g.fillStyle = GREEK.field; g.fillRect(0, 0, c.width, c.height);
  const rand = seeded(21);
  for (let i = 0; i < 4200; i++) {
    g.fillStyle = `rgba(${GREEK.grainRGB},${0.012 + rand() * 0.035})`;
    g.fillRect(rand() * c.width, rand() * c.height, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
  g.lineWidth = 0.6;
  for (let i = 0; i < 90; i++) {
    const x = rand() * c.width, y = rand() * c.height, a = rand() * Math.PI, l = 8 + rand() * 26;
    g.strokeStyle = `rgba(${GREEK.grainRGB},${0.03 + rand() * 0.04})`;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + rand() * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const v = g.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.3, c.width / 2, c.height / 2, c.width * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = v; g.fillRect(0, 0, c.width, c.height);
  field = c;
  return c;
}

// ---------- world ----------
function drawPit(ctx, p, i) {
  const s = seedOf(p.x, p.y);
  blob(ctx, p.x, p.y, p.r + 5, s + 1); ctx.fillStyle = GREEK.pitRim; ctx.fill();
  blob(ctx, p.x, p.y, p.r, s + 2, 0.06); ctx.fillStyle = GREEK.pit; ctx.fill();
  const r = seeded(s + 3);
  ctx.fillStyle = GREEK.spike;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + r() * 0.2, d = p.r * (0.15 + r() * 0.6);
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x - 3.5, y + 4); ctx.lineTo(x + 3.5, y + 4); ctx.closePath(); ctx.fill();
  }
}

function drawColumn(ctx, c, shakeT) {
  const s = seedOf(c.x, c.y);
  const w = Math.min(1, c.wear / CRUMBLE_TIME);
  // a worn column trembles a little
  const jx = w > 0.5 ? Math.sin(shakeT * 60 + s) * w * 1.2 : 0;
  const x = c.x + jx, y = c.y;
  blob(ctx, x + 5, y + 7, c.r, s + 1, 0.05); ctx.fillStyle = GREEK.shadow; ctx.fill();
  blob(ctx, x, y, c.r, s + 2, 0.04); ctx.fillStyle = w > 0 ? GREEK.colWorn : GREEK.col; ctx.fill();
  ring(ctx, x, y, c.r, s + 3, GREEK.line, 1.8);
  ctx.strokeStyle = GREEK.flute; ctx.lineWidth = 1;
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * c.r * 0.62, y + Math.sin(a) * c.r * 0.62);
    ctx.lineTo(x + Math.cos(a) * (c.r - 3), y + Math.sin(a) * (c.r - 3)); ctx.stroke();
  }
  ring(ctx, x, y, c.r * 0.6, s + 4, GREEK.line, 1.3);
  if (w > 0) {
    // chips bitten out of the edge, then cracks that grow with wear
    const r = seeded(s + 5);
    ctx.fillStyle = GREEK.field;
    const chips = Math.ceil(w * 4);
    for (let k = 0; k < chips; k++) {
      const a = r() * Math.PI * 2;
      blob(ctx, x + Math.cos(a) * c.r, y + Math.sin(a) * c.r, 4 + r() * 4 * w, s + 10 + k, 0.4); ctx.fill();
    }
    const cr = seeded(s + 6), lines = Math.ceil(w * 6);
    for (let k = 0; k < lines; k++) {
      const a = k * 1.1 + cr() * 0.5;
      let px = x + Math.cos(a) * 4, py = y + Math.sin(a) * 4;
      for (let j = 1; j <= 3; j++) {
        const nx = x + Math.cos(a + (cr() - 0.5) * 0.6) * c.r * w * j / 3.1;
        const ny = y + Math.sin(a + (cr() - 0.5) * 0.6) * c.r * w * j / 3.1;
        stroke(ctx, px, py, nx, ny, 2.4, GREEK.line); px = nx; py = ny;
      }
    }
  }
}

function drawChain(ctx, rope, tight) {
  const pts = rope.points;
  let carry = 0, k = 0;
  const step = 12;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    for (let t = carry; t < d; t += step) {
      const x = a.x + (b.x - a.x) * t / d, y = a.y + (b.y - a.y) * t / d;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = tight > 0.5 ? GREEK.chainTight : GREEK.chain; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 7, k % 2 ? 3.6 : 2.4, 0, 0, Math.PI * 2); ctx.stroke();
      if (k % 2) { ctx.strokeStyle = GREEK.chainHi; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.6, 0, 3.6, 5.8); ctx.stroke(); }
      ctx.restore();
      k++;
    }
    carry = (step - ((d - carry) % step)) % step;
  }
}

// facing: the shield points along the chain toward the other fighter
function drawFighter(ctx, b, other, look, seed, scale = 1) {
  const R = BODY_RADIUS * scale;
  const facing = Math.atan2(other.y - b.y, other.x - b.x);
  blob(ctx, b.x + 3, b.y + 5, R, seed + 9, 0.06); ctx.fillStyle = GREEK.shadow; ctx.fill();
  blob(ctx, b.x, b.y, R, seed, 0.06); ctx.fillStyle = look.body; ctx.fill();
  ring(ctx, b.x, b.y, R, seed + 4, GREEK.line, 1.6);
  const sx = b.x + Math.cos(facing) * R * 0.85, sy = b.y + Math.sin(facing) * R * 0.85;
  blob(ctx, sx, sy, R * 0.55, seed + 1, 0.05); ctx.fillStyle = look.shield; ctx.fill();
  ring(ctx, sx, sy, R * 0.55, seed + 2, GREEK.line, 1.4);
  ring(ctx, sx, sy, R * 0.3, seed + 6, GREEK.line, 1);
  ctx.beginPath(); ctx.arc(b.x, b.y, R * 0.5, 0, Math.PI * 2); ctx.fillStyle = GREEK.gold; ctx.fill();
  ring(ctx, b.x, b.y, R * 0.5, seed + 3, GREEK.line, 1.2);
  stroke(ctx, b.x - Math.cos(facing) * R * 0.7, b.y - Math.sin(facing) * R * 0.7,
    b.x + Math.cos(facing) * R * 0.45, b.y + Math.sin(facing) * R * 0.45, 3.2, look.crest);
  if (isBracing(b)) ring(ctx, b.x, b.y, R + 7, seed + 7, look.crest, 2.2);
  if (b.reelT > 0) ring(ctx, b.x, b.y, R + 11, seed + 8, GREEK.gold, 2);
  if (b.snapT > 0) ring(ctx, b.x, b.y, R + 5, seed + 11, GREEK.gold, 3.5); // feet planted at the snap
}
export const PLAYER_LOOK = { body: GREEK.cream, shield: GREEK.blue, crest: GREEK.blue };
export const ENEMY_LOOK = { body: GREEK.clayRed, shield: GREEK.darkRed, crest: GREEK.cream };

// pickups are little amphorae with a mark for what they do
function drawMark(ctx, kind, x, y, s, color) {
  if (kind === 'swap') {
    stroke(ctx, x - s, y - s * 0.35, x + s, y - s * 0.35, 2, color); stroke(ctx, x + s, y - s * 0.35, x + s * 0.45, y - s * 0.85, 1.6, color);
    stroke(ctx, x + s, y + s * 0.4, x - s, y + s * 0.4, 2, color); stroke(ctx, x - s, y + s * 0.4, x - s * 0.45, y + s * 0.9, 1.6, color);
  } else if (kind === 'reel') {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, s * 0.75, 0.3, Math.PI * 1.7); ctx.stroke();
    stroke(ctx, x + s * 0.6, y - s * 0.55, x + s * 0.9, y + s * 0.15, 1.8, color);
  } else if (kind === 'stake') {
    stroke(ctx, x, y - s, x, y + s * 0.8, 2.4, color);
    stroke(ctx, x - s * 0.6, y - s * 0.6, x + s * 0.6, y - s * 0.6, 1.8, color);
  }
}
export function drawAmphora(ctx, kind, x, y, t = 0, size = 1) {
  const bob = Math.sin(t * 3) * 2;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(size * 1.25, size * 1.25);
  ctx.fillStyle = GREEK.shadow; ctx.beginPath(); ctx.ellipse(2, 18 - bob, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = GREEK.cream; ctx.beginPath(); ctx.ellipse(0, 3, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-4, -16, 8, 8);
  ctx.strokeStyle = GREEK.cream; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(-9, -6, 5, 1.4, 4.4); ctx.stroke();
  ctx.beginPath(); ctx.arc(9, -6, 5, -1.3, 1.6); ctx.stroke();
  drawMark(ctx, kind, 0, 3, 7, GREEK.field);
  ctx.restore();
}

// amphora on the floor, with its name underneath
function drawPickup(ctx, p, t) {
  const blink = p.ttl < 1.5 ? 0.7 + 0.3 * Math.abs(Math.sin(t * 10)) : 1;
  drawAmphora(ctx, p.kind, p.x, p.y, t, blink);
  ctx.globalAlpha = blink;
  write(ctx, NAMES[p.kind], p.x, p.y + 34, 12, GREEK.text, 'center', 3);
  ctx.globalAlpha = 1;
}

// The Charge tell: enemy pulses red, and a dashed line shows the pit
// it means to throw you into. Stays up through the run so you can react.
function drawChargeTell(ctx, round, t) {
  const ai = round.ai;
  if (!ai || round.result || !['windup', 'approach', 'charge'].includes(ai.state)) return;
  const { enemy, player, def } = round;
  const pit = def.hazards[round.aiHazard ?? -1];
  if (ai.state === 'windup') {
    const k = 1 - ai.t / 0.5;
    ring(ctx, enemy.x, enemy.y, BODY_RADIUS + 8 + 10 * Math.abs(Math.sin(t * 14)), 41, GREEK.clayRed, 3);
    ring(ctx, enemy.x, enemy.y, BODY_RADIUS + 22 - 10 * k, 42, 'rgba(196,101,74,0.5)', 2);
  }
  if (pit) {
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 60;
    ctx.strokeStyle = 'rgba(196,101,74,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(pit.x, pit.y); ctx.stroke();
    ctx.restore();
    ring(ctx, pit.x, pit.y, pit.r + 8, 43, 'rgba(196,101,74,0.8)', 2.5);
  }
}

// small token over a fighter's head showing what it is holding
function heldToken(ctx, b, kind) {
  const x = b.x, y = b.y - BODY_RADIUS - 16;
  blob(ctx, x, y, 10, 31, 0.05); ctx.fillStyle = GREEK.cream; ctx.fill();
  ring(ctx, x, y, 10, 32, GREEK.line, 1.2);
  drawMark(ctx, kind, x, y, 6, GREEK.field);
}

// ---------- HUD ----------
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const NAMES = { reel: 'REEL', swap: 'SWAP', stake: 'STAKE' };
const WHAT = { reel: 'yank the chain in', swap: 'trade places', stake: 'plant a column' };

function hud(ctx, run, round) {
  write(ctx, `ROUND ${ROMAN[run.index]}`, 26, 36, 20, GREEK.text, 'left', 5);
  meander(ctx, 28, 56, 8, GREEK.text);
  const secs = Math.max(0, Math.ceil(ROUND_TIME - round.time));
  write(ctx, String(secs), ARENA_W - 30, 42, 34, secs <= 10 ? GREEK.clayRed : GREEK.text, 'right');

  // held item slot, bottom right
  const item = round.player.item;
  blob(ctx, ARENA_W - 50, ARENA_H - 48, 24, 14, 0.05); ctx.fillStyle = GREEK.slot; ctx.fill();
  ring(ctx, ARENA_W - 50, ARENA_H - 48, 24, 15, item ? GREEK.gold : GREEK.line, 1.6);
  if (item) {
    drawMark(ctx, item, ARENA_W - 50, ARENA_H - 48, 10, GREEK.cream);
    write(ctx, `E  ${NAMES[item]}`, ARENA_W - 84, ARENA_H - 56, 14, GREEK.text, 'right', 2);
    write(ctx, WHAT[item], ARENA_W - 84, ARENA_H - 37, 12, GREEK.textSoft, 'right', 1);
  }

  // brace status, bottom left
  const p = round.player;
  const brace = isBracing(p) ? 'BRACING' : p.braceCd > 0 ? `brace ${p.braceCd.toFixed(1)}` : 'SPACE  brace';
  const dash = p.dashCd > 0 ? `dash ${p.dashCd.toFixed(1)}` : 'SHIFT  dash';
  write(ctx, brace, 26, ARENA_H - 26, 13, GREEK.textSoft, 'left', 2);
  write(ctx, dash, 26, ARENA_H - 46, 13, p.dashCd > 0 ? GREEK.textSoft : GREEK.text, 'left', 2);
}

export function banner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(14,10,8,0.72)';
  ctx.fillRect(0, ARENA_H / 2 - 56, ARENA_W, 112);
  meander(ctx, ARENA_W / 2 - 63, ARENA_H / 2 - 44, 10, GREEK.gold);
  write(ctx, title, ARENA_W / 2, ARENA_H / 2 - 2, 36, GREEK.text, 'center', 4);
  write(ctx, sub, ARENA_W / 2, ARENA_H / 2 + 34, 14, GREEK.textSoft, 'center', 3);
}

// ---------- frame ----------
// fx: { shakeX, shakeY, t, particles, fall: { who, t } | null }
export function render(ctx, run, fx) {
  const round = run.round;
  const { def, player, enemy, rope } = round;
  ctx.save();
  ctx.clearRect(0, 0, ARENA_W, ARENA_H);
  ctx.translate(fx.shakeX, fx.shakeY);
  const bg = background();
  if (bg) ctx.drawImage(bg, 0, 0); else { ctx.fillStyle = GREEK.field; ctx.fillRect(0, 0, ARENA_W, ARENA_H); }

  def.hazards.forEach((h, i) => drawPit(ctx, h, i));
  for (const c of def.pillars) drawColumn(ctx, c, fx.t);
  if (round.pickup) drawPickup(ctx, round.pickup, fx.t);

  drawChain(ctx, rope, round.tight ? 1 : 0);

  // a fighter falling into a pit shrinks and spins down
  const fall = fx.fall;
  const scaleOf = who => (fall && (fall.who === who || fall.who === 'both') ? Math.max(0.05, 1 - fall.t / 0.8) : 1);
  drawChargeTell(ctx, round, fx.t);
  drawFighter(ctx, enemy, player, ENEMY_LOOK, 5, scaleOf('enemy'));
  drawFighter(ctx, player, enemy, PLAYER_LOOK, 3, scaleOf('player'));
  if (enemy.item && !round.result) heldToken(ctx, enemy, enemy.item);

  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  hud(ctx, run, round);
}
