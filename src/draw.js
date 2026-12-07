// Old Greek red-figure look: dark glaze field, clay columns, black pits,
// cream chain, hand-drawn wobble. Everything here only draws.
import { ARENA_W, ARENA_H, BODY_RADIUS, CRUMBLE_TIME, ROUND_TIME, EDGE } from './config.js';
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

// One look per god. Anything not listed falls back to GREEK.
// pitKind: spikes | liquid | lava | chasm   ambient: leaves | wind | motes | embers | ash | mist | dust | fireflies | rain
export const THEMES = {
  vineyard: { field: '#2a1f2a', grainRGB: '230,200,220', pitRim: '#5b2a4a', pit: '#1a0a14', liquid: '#6a2250', pitKind: 'liquid',
    col: '#b7a07a', colWorn: '#a98c68', flute: '#8a7656', deco: 'vines', decoColor: '#5f7a3a',
    ambient: 'leaves', ambientColor: ['#6f8a3a', '#7a2f5a'], enemy: { body: '#8c3b6e', shield: '#5a2a4a', crest: '#cfa65a' } },
  road: { field: '#23262b', grainRGB: '220,225,235', pitRim: '#4a4f58', pit: '#07080a', pitKind: 'chasm',
    col: '#c9c4b8', colWorn: '#b5ae9f', flute: '#9a958a', ambient: 'wind', ambientColor: ['rgba(230,235,245,0.35)'],
    enemy: { body: '#d9b35a', shield: '#6a7d9a', crest: '#f4f0e6' } },
  sun: { field: '#2e2516', grainRGB: '255,225,160', pitRim: '#a8813a', pit: '#120d05', spike: '#d9b45a', pitKind: 'spikes',
    col: '#e6cf8f', colWorn: '#d6b97a', flute: '#b39a5a', ambient: 'motes', ambientColor: ['rgba(255,215,120,0.6)'],
    enemy: { body: '#e8b84a', shield: '#c4654a', crest: '#fff2c0' } },
  forge: { field: '#1f1a18', grainRGB: '255,170,120', pitRim: '#6b2a14', pit: '#8a1d05', liquid: '#ff7a1a', pitKind: 'lava',
    col: '#5a5550', colWorn: '#6a5a50', flute: '#3d3a37', ambient: 'embers', ambientColor: ['#ff9a3a', '#ffcf6a'],
    enemy: { body: '#6b5a4a', shield: '#8a3a28', crest: '#ff9a3a' } },
  war: { field: '#2a1715', grainRGB: '240,190,170', pitRim: '#6b2a20', pit: '#0e0606', spike: '#c4b8a8', pitKind: 'spikes',
    col: '#a87a3a', colWorn: '#97693a', flute: '#7a5428', deco: 'shield', decoColor: '#5a3a1a',
    ambient: 'ash', ambientColor: ['rgba(180,170,160,0.5)'], enemy: { body: '#9e2a1e', shield: '#c9a23a', crest: '#e8d6b5' } },
  cave: { field: '#1a2020', grainRGB: '190,230,210', pitRim: '#3a4a44', pit: '#050807', spike: '#6a8a7a', pitKind: 'spikes',
    col: '#9aa39e', colWorn: '#8a928d', flute: '#6e7772', deco: 'statue', decoColor: '#6e7772',
    ambient: 'motes', ambientColor: ['rgba(150,220,180,0.55)'], enemy: { body: '#b8925a', shield: '#d6c9a0', crest: '#5f86ad' } },
  cliff: { field: '#262320', grainRGB: '230,215,195', pitRim: '#4a4038', pit: '#050403', pitKind: 'chasm',
    col: '#7a6a5a', colWorn: '#6e5f50', flute: '#5a4c40', deco: 'chains', decoColor: '#b0a090',
    ambient: 'dust', ambientColor: ['rgba(210,190,160,0.45)'], enemy: { body: '#a0703c', shield: '#5a4a3a', crest: '#e8d6b5' } },
  swamp: { field: '#1c221a', grainRGB: '200,230,180', pitRim: '#3a4a2a', pit: '#0a1208', liquid: '#2f4a22', pitKind: 'liquid',
    col: '#7a8a5a', colWorn: '#6a7a4e', flute: '#56653f', deco: 'vines', decoColor: '#3d5a2a',
    ambient: 'fireflies', ambientColor: ['#d6f06a'], enemy: { body: '#c48a4a', shield: '#6a4a2a', crest: '#e8d6b5' } },
  storm: { field: '#161a26', grainRGB: '200,215,255', pitRim: '#4a5a7a', pit: '#05070d', pitKind: 'chasm',
    col: '#cfd6e6', colWorn: '#b9c1d3', flute: '#98a2b8', ambient: 'rain', ambientColor: ['rgba(180,200,240,0.45)'],
    enemy: { body: '#d8b24a', shield: '#4a5a8a', crest: '#ffffff' } },
};
// current look, set at the start of every frame
let T = GREEK;

// ---------- small hand-drawn helpers ----------
export function seeded(seed) {
  seed = Math.abs(Math.floor(seed)) % 2147483646 + 1;
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
const seedOf = (x, y) => Math.round(x * 7.31 + y * 13.7);

export function blob(ctx, x, y, r, seed, j = 0.08) {
  const rand = seeded(seed), n = 26;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, rr = r * (1 - j / 2 + rand() * j);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}
export function ring(ctx, x, y, r, seed, color, width) {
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
export function stroke(ctx, x0, y0, x1, y1, w, color) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + nx * w, (y0 + y1) / 2 + ny * w, x1, y1);
  ctx.quadraticCurveTo((x0 + x1) / 2 - nx * w * 0.7, (y0 + y1) / 2 - ny * w * 0.7, x0, y0);
  ctx.fill();
}
// phones: small text gets bigger, keyboard hints hide, controls get room
let TOUCH_UI = false;
export const isTouchUI = () => TOUCH_UI;
export function setTouchUI(on) { TOUCH_UI = on; }

export function write(ctx, s, x, y, size, color, align = 'left', spacing = 0) {
  if (TOUCH_UI && size < 18) size = Math.round(size * 1.35);
  ctx.font = `600 ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(s, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
export function meander(ctx, x, y, n, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const mx = x + i * 14;
    ctx.moveTo(mx, y + 8); ctx.lineTo(mx, y); ctx.lineTo(mx + 10, y); ctx.lineTo(mx + 10, y + 6); ctx.lineTo(mx + 5, y + 6); ctx.lineTo(mx + 5, y + 3);
  }
  ctx.stroke();
}

// ---------- render scale (sharp on any screen) ----------
// The game is laid out in 960 x 540 units; the canvas is as many real pixels as the
// screen gives it. Cached pictures are drawn at that scale so they stay sharp.
let SCALE = 1;
export const getScale = () => SCALE;
export function setScale(s) { SCALE = s; }
export function makeLayer() {
  const c = document.createElement('canvas');
  c.width = Math.round(ARENA_W * SCALE); c.height = Math.round(ARENA_H * SCALE);
  const g = c.getContext('2d'); g.scale(SCALE, SCALE);
  return { c, g };
}

// ---------- background (drawn once per scale) ----------
const fields = {};
function background(key) {
  key = `${key}@${SCALE}`;
  if (fields[key] || typeof document === 'undefined') return fields[key] ?? null;
  const { c, g } = makeLayer();
  g.fillStyle = T.field; g.fillRect(0, 0, ARENA_W, ARENA_H);
  const rand = seeded(21);
  for (let i = 0; i < 4200; i++) {
    g.fillStyle = `rgba(${T.grainRGB},${0.012 + rand() * 0.035})`;
    g.fillRect(rand() * ARENA_W, rand() * ARENA_H, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
  g.lineWidth = 0.6;
  for (let i = 0; i < 90; i++) {
    const x = rand() * ARENA_W, y = rand() * ARENA_H, a = rand() * Math.PI, l = 8 + rand() * 26;
    g.strokeStyle = `rgba(${T.grainRGB},${0.03 + rand() * 0.04})`;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + rand() * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const v = g.createRadialGradient(ARENA_W / 2, ARENA_H / 2, ARENA_H * 0.3, ARENA_W / 2, ARENA_H / 2, ARENA_W * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = v; g.fillRect(0, 0, ARENA_W, ARENA_H);
  fields[key] = c;
  return c;
}

// ---------- world ----------
function drawPit(ctx, p, t) {
  const s = seedOf(p.x, p.y);
  const swell = p.baseR ? p.r / p.baseR : 1; // breathing pits glow as they grow
  blob(ctx, p.x, p.y, p.r + 5, s + 1); ctx.fillStyle = T.pitRim; ctx.fill();
  blob(ctx, p.x, p.y, p.r, s + 2, 0.06); ctx.fillStyle = T.pit; ctx.fill();
  const r = seeded(s + 3);
  const kind = T.pitKind ?? 'spikes';
  if (kind === 'spikes') {
    ctx.fillStyle = T.spike;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + r() * 0.2, d = p.r * (0.15 + r() * 0.6);
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x - 3.5, y + 4); ctx.lineTo(x + 3.5, y + 4); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'liquid' || kind === 'lava') {
    // a vat of wine, swamp water or lava: inner pool with slow ripples
    blob(ctx, p.x, p.y, p.r * 0.86, s + 4, 0.05); ctx.fillStyle = T.liquid; ctx.fill();
    ctx.strokeStyle = kind === 'lava' ? 'rgba(255,220,140,0.55)' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {
      const rr = p.r * 0.86 * (((t * 0.25 + k / 3) % 1));
      ctx.beginPath(); ctx.arc(p.x + Math.sin(k * 2.1) * 6, p.y + Math.cos(k * 1.7) * 6, rr, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (kind === 'chasm') {
    // a drop into nothing: depth rings
    for (let k = 1; k <= 3; k++) { ctx.strokeStyle = `rgba(255,255,255,${0.06 * k})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * 0.22), 0, Math.PI * 2); ctx.stroke(); }
  }
  if (swell > 1.02) {
    ctx.strokeStyle = kind === 'lava' ? `rgba(255,140,40,${(swell - 1) * 2.2})` : `rgba(200,255,150,${(swell - 1) * 2})`;
    ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 7, 0, Math.PI * 2); ctx.stroke();
  }
}

// little touches that make a column belong to its god
function columnDeco(ctx, c) {
  const s = seedOf(c.x, c.y), r = seeded(s + 20);
  if (T.deco === 'vines') {
    ctx.strokeStyle = T.decoColor; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 3.2, rr = c.r * (0.45 + 0.5 * (k / 24)); const px = c.x + Math.cos(a) * rr, py = c.y + Math.sin(a) * rr; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    ctx.fillStyle = T.decoColor;
    for (let k = 0; k < 5; k++) { const a = r() * 6.28; blob(ctx, c.x + Math.cos(a) * c.r * 0.9, c.y + Math.sin(a) * c.r * 0.9, 4, s + 30 + k, 0.3); ctx.fill(); }
  } else if (T.deco === 'shield') {
    ring(ctx, c.x, c.y, c.r * 0.35, s + 21, T.decoColor, 3);
    ctx.fillStyle = T.decoColor; ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
  } else if (T.deco === 'statue') {
    // a stone face looking up: two eyes and a mouth
    ctx.fillStyle = T.decoColor;
    ctx.beginPath(); ctx.arc(c.x - 6, c.y - 4, 2.5, 0, 6.28); ctx.arc(c.x + 6, c.y - 4, 2.5, 0, 6.28); ctx.fill();
    stroke(ctx, c.x - 5, c.y + 7, c.x + 5, c.y + 7, 1.5, T.decoColor);
  } else if (T.deco === 'chains') {
    ctx.strokeStyle = T.decoColor; ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28; ctx.beginPath(); ctx.ellipse(c.x + Math.cos(a) * c.r * 0.8, c.y + Math.sin(a) * c.r * 0.8, 5, 2.6, a + 1.57, 0, 6.28); ctx.stroke(); }
  }
}

// weather and life in the air, drawn without state from the clock
function ambient(ctx, t) {
  const kind = T.ambient; if (!kind) return;
  const cols = T.ambientColor, rand = seeded(77);
  const n = kind === 'rain' ? 90 : kind === 'wind' ? 26 : 40;
  for (let i = 0; i < n; i++) {
    const sx = rand() * ARENA_W, sy = rand() * ARENA_H, sp = 0.5 + rand(), ph = rand() * 6.28;
    ctx.fillStyle = ctx.strokeStyle = cols[i % cols.length];
    const wrap = (v, m) => ((v % m) + m) % m;
    if (kind === 'leaves') {
      const x = wrap(sx + Math.sin(t * 0.8 + ph) * 30 + t * 12 * sp, ARENA_W), y = wrap(sy + t * 22 * sp, ARENA_H);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * sp + ph); ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.ellipse(0, 0, 4, 2, 0, 0, 6.28); ctx.fill(); ctx.restore();
    } else if (kind === 'wind') {
      const x = wrap(sx + t * 260 * sp, ARENA_W + 200) - 100, y = sy;
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 * sp, y + 2); ctx.stroke();
    } else if (kind === 'motes' || kind === 'embers' || kind === 'fireflies') {
      const up = kind === 'embers' ? 40 : 10;
      const x = wrap(sx + Math.sin(t * sp + ph) * 14, ARENA_W), y = wrap(sy - t * up * sp, ARENA_H);
      ctx.globalAlpha = kind === 'fireflies' ? 0.3 + 0.7 * Math.abs(Math.sin(t * 2 * sp + ph)) : 0.7;
      ctx.beginPath(); ctx.arc(x, y, kind === 'embers' ? 1.8 : 1.5, 0, 6.28); ctx.fill(); ctx.globalAlpha = 1;
    } else if (kind === 'ash' || kind === 'dust') {
      const x = wrap(sx + t * (kind === 'dust' ? 30 : 8) * sp, ARENA_W), y = wrap(sy + t * (kind === 'ash' ? 14 : 4) * sp, ARENA_H);
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 6.28); ctx.fill();
    } else if (kind === 'mist') {
      const x = wrap(sx + t * 6 * sp, ARENA_W), y = sy + Math.sin(t * 0.5 + ph) * 10;
      ctx.globalAlpha = 0.08; blob(ctx, x, y, 10 + 6 * sp, i + 300, 0.4); ctx.fill(); ctx.globalAlpha = 1;
    } else if (kind === 'rain') {
      const x = wrap(sx - t * 120 * sp, ARENA_W), y = wrap(sy + t * 520 * sp, ARENA_H);
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// warnings for the arena twists: gust arrows, lightning marks
function drawTwists(ctx, round, t) {
  const g = round.gust;
  if (g && (g.phase === 'warn' || g.phase === 'blow')) {
    const a = Math.atan2(g.dy, g.dx);
    ctx.save(); ctx.globalAlpha = g.phase === 'warn' ? 0.35 + 0.35 * Math.abs(Math.sin(t * 12)) : 0.55;
    for (let i = 0; i < 12; i++) {
      const x = 80 + (i % 4) * 260 + (g.phase === 'blow' ? (t * 300) % 260 : 0), y = 90 + Math.floor(i / 4) * 180;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      stroke(ctx, -24, 0, 24, 0, 2.5, GREEK.cream); stroke(ctx, 24, 0, 10, -10, 2, GREEK.cream); stroke(ctx, 24, 0, 10, 10, 2, GREEK.cream);
      ctx.restore();
    }
    ctx.restore();
  }
  const b = round.bolt;
  if (b && b.phase === 'warn') {
    const k = 1 - b.t / 1;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.5 * k;
    ctx.fillStyle = 'rgba(150,190,255,0.25)';
    ctx.beginPath(); ctx.arc(b.x, b.y, 70, 0, Math.PI * 2); ctx.fill();
    ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 40;
    ctx.strokeStyle = '#cfe0ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, 70 * (1 - 0.15 * k), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

// a bolt from the sky, drawn for a moment after a strike
export function drawBolt(ctx, x, y, alpha) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#eaf2ff'; ctx.lineWidth = 4; ctx.lineJoin = 'bevel';
  ctx.beginPath(); let px = x + 40, py = 0; ctx.moveTo(px, py);
  const r = seeded(Math.round(x + y));
  while (py < y) { px += (r() - 0.5) * 50; py += 40 + r() * 30; ctx.lineTo(Math.min(px, x + 60), Math.min(py, y)); }
  ctx.lineTo(x, y); ctx.stroke();
  ctx.restore();
}

function drawColumn(ctx, c, shakeT) {
  const s = seedOf(c.x, c.y);
  const w = Math.min(1, c.wear / CRUMBLE_TIME);
  // a worn column trembles a little
  const jx = w > 0.5 ? Math.sin(shakeT * 60 + s) * w * 1.2 : 0;
  const x = c.x + jx, y = c.y;
  blob(ctx, x + 5, y + 7, c.r, s + 1, 0.05); ctx.fillStyle = GREEK.shadow; ctx.fill();
  blob(ctx, x, y, c.r, s + 2, 0.04); ctx.fillStyle = w > 0 ? T.colWorn : T.col; ctx.fill();
  ring(ctx, x, y, c.r, s + 3, GREEK.line, 1.8);
  ctx.strokeStyle = T.flute; ctx.lineWidth = 1;
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * c.r * 0.62, y + Math.sin(a) * c.r * 0.62);
    ctx.lineTo(x + Math.cos(a) * (c.r - 3), y + Math.sin(a) * (c.r - 3)); ctx.stroke();
  }
  ring(ctx, x, y, c.r * 0.6, s + 4, GREEK.line, 1.3);
  if (w > 0) {
    // chips bitten out of the edge, then cracks that grow with wear
    const r = seeded(s + 5);
    ctx.fillStyle = T.field;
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
  drawMark(ctx, kind, 0, 3, 7, T.field);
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
  drawMark(ctx, kind, x, y, 6, T.field);
}

// ---------- HUD ----------
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const NAMES = { reel: 'REEL', swap: 'SWAP', stake: 'STAKE' };
const WHAT = { reel: 'yank the chain in', swap: 'trade places', stake: 'plant a column' };

function hud(ctx, run, round) {
  write(ctx, `${ROMAN[run.index]}  ·  ${round.def.god ?? ''}`, 26, 36, 20, GREEK.text, 'left', 5);
  meander(ctx, 28, 56, 8, GREEK.text);
  const secs = Math.max(0, Math.ceil(ROUND_TIME - round.time));
  write(ctx, String(secs), ARENA_W - 30, 42, 34, secs <= 10 ? GREEK.clayRed : GREEK.text, 'right');

  if (TOUCH_UI) return; // phones: the USE button shows the item, the buttons show cooldowns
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

// Round intro: the god's name and what this arena does (the game waits for it).
// A retry gets a short FIGHT instead.  intro = { t: seconds left, full: bool, total }
export function roundIntro(ctx, run, round, intro) {
  if (!intro || intro.t <= 0) return;
  const k = intro.t / intro.total;          // 1 -> 0
  const a = Math.min(1, k * 4);             // fade out over the last quarter
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(14,10,8,0.6)'; ctx.fillRect(0, ARENA_H / 2 - 70, ARENA_W, 140);
  if (intro.full) {
    write(ctx, `ROUND ${ROMAN[run.index]}`, ARENA_W / 2, ARENA_H / 2 - 40, 16, GREEK.textSoft, 'center', 6);
    write(ctx, round.def.god ?? '', ARENA_W / 2, ARENA_H / 2, 44, GREEK.text, 'center', 8);
    meander(ctx, ARENA_W / 2 - 63, ARENA_H / 2 + 26, 10, GREEK.gold);
    write(ctx, round.def.hint ?? '', ARENA_W / 2, ARENA_H / 2 + 52, 15, GREEK.cream, 'center', 2);
  } else {
    write(ctx, 'FIGHT', ARENA_W / 2, ARENA_H / 2, 48 + 20 * (1 - k), GREEK.text, 'center', 10);
  }
  ctx.restore();
}

// Round 1 only: show what to do (arrow from the enemy to the nearest pit)
export function tutorial(ctx, run, round) {
  if (run.index !== 0 || round.result || round.time > 6) return;
  const { enemy, def } = round;
  const pit = def.hazards.reduce((a, b) => Math.hypot(b.x - enemy.x, b.y - enemy.y) < Math.hypot(a.x - enemy.x, a.y - enemy.y) ? b : a);
  const a = Math.atan2(pit.y - enemy.y, pit.x - enemy.x), d = Math.hypot(pit.x - enemy.x, pit.y - enemy.y) - pit.r - 10;
  const pulse = 0.6 + 0.4 * Math.abs(Math.sin(round.time * 5));
  ctx.save(); ctx.globalAlpha = pulse; ctx.setLineDash([12, 8]);
  ctx.strokeStyle = GREEK.gold; ctx.lineWidth = 3;
  const ex = enemy.x + Math.cos(a) * 28, ey = enemy.y + Math.sin(a) * 28, tx = enemy.x + Math.cos(a) * d, ty = enemy.y + Math.sin(a) * d;
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
  stroke(ctx, tx, ty, tx - Math.cos(a - 0.5) * 16, ty - Math.sin(a - 0.5) * 16, 2.5, GREEK.gold);
  stroke(ctx, tx, ty, tx - Math.cos(a + 0.5) * 16, ty - Math.sin(a + 0.5) * 16, 2.5, GREEK.gold);
  ctx.restore();
  const by = TOUCH_UI ? 120 : ARENA_H - 92; // phones: keep clear of the thumb controls
  ctx.fillStyle = 'rgba(14,10,8,0.6)'; ctx.fillRect(0, by, ARENA_W, 34);
  write(ctx, `walk away to pull the chain  ·  drag ${round.def.god} into a pit`, ARENA_W / 2, by + 17, 15, GREEK.text, 'center', 2);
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
  T = { ...GREEK, ...(THEMES[def.theme] ?? {}) };
  ctx.save();
  ctx.clearRect(0, 0, ARENA_W, ARENA_H);
  ctx.translate(fx.shakeX, fx.shakeY);
  const bg = background(def.theme ?? 'greek');
  if (bg) ctx.drawImage(bg, 0, 0, ARENA_W, ARENA_H); else { ctx.fillStyle = T.field; ctx.fillRect(0, 0, ARENA_W, ARENA_H); }

  for (const sl of def.slicks ?? []) {   // spilled wine: slippery puddles
    // pale glossy sheen with a dashed edge: clearly not the dark, deadly vats
    blob(ctx, sl.x, sl.y, sl.r, seedOf(sl.x, sl.y) + 7, 0.25); ctx.fillStyle = 'rgba(230,170,205,0.13)'; ctx.fill();
    ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(255,220,240,0.35)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    for (let k = 0; k < 3; k++) stroke(ctx, sl.x - sl.r * 0.5 + k * 12, sl.y - sl.r * 0.3 + k * 8, sl.x - sl.r * 0.2 + k * 12, sl.y - sl.r * 0.4 + k * 8, 1.2, 'rgba(255,235,245,0.35)');
  }
  def.hazards.forEach(h => drawPit(ctx, h, fx.t));
  for (const c of def.pillars) { drawColumn(ctx, c, fx.t); columnDeco(ctx, c); }
  drawTwists(ctx, round, fx.t);
  if (round.pickup) drawPickup(ctx, round.pickup, fx.t);

  drawChain(ctx, rope, round.tight ? 1 : 0);

  // a fighter falling into a pit shrinks and spins down
  const fall = fx.fall;
  const scaleOf = who => (fall && (fall.who === who || fall.who === 'both') ? Math.max(0.05, 1 - fall.t / 0.8) : 1);
  drawChargeTell(ctx, round, fx.t);
  drawFighter(ctx, enemy, player, T.enemy ?? ENEMY_LOOK, 5, scaleOf('enemy'));
  drawFighter(ctx, player, enemy, PLAYER_LOOK, 3, scaleOf('player'));
  if (enemy.item && !round.result) heldToken(ctx, enemy, enemy.item);
  // edge grab: a red ring that runs out while a fighter hangs over a pit
  for (const [who, b] of [['enemy', enemy], ['player', player]]) {
    const t = round.edge?.[who] ?? 0;
    if (t <= 0 || round.result) continue;
    const left = 1 - t / EDGE.hold, wob = Math.sin(fx.t * 40) * 2;
    ctx.strokeStyle = GREEK.clayRed; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(b.x + wob, b.y, BODY_RADIUS + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
  }

  ambient(ctx, fx.t);
  if (fx.bolt && fx.bolt.t < 0.25) drawBolt(ctx, fx.bolt.x, fx.bolt.y, 1 - fx.bolt.t / 0.25);
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  hud(ctx, run, round);
}
