// All tuning numbers live here so playtest changes touch one file.
export const ARENA_W = 960;
export const ARENA_H = 540;

export const ROPE_LENGTH = 260;      // px of rope before it pulls
export const ROPE_SEGMENTS = 20;
export const ROPE_ITERATIONS = 12;   // constraint passes per step
export const ROPE_DAMPING = 0.9;     // how much rope swing carries over
// Springy chain: each step only CHAIN.spring of the stretch is pulled back (1 = rigid),
// and it can never stretch more than CHAIN.stretch of its length
export const CHAIN = { spring: 0.35, stretch: 0.15 };

export const PLAYER_SPEED = 330;     // px per second
export const PLAYER_MASS = 1;
export const ACCEL = 14;             // how fast you reach your walking speed (per second); lower = slidier
export const MAX_SPEED = 700;       // px per second, yanks included
export const BODY_RADIUS = 18;

// Edge grab: a body whose centre slips over a pit's edge hangs on. It falls after `hold` seconds
// over the edge, or at once if dragged deeper than `deep` x the pit's radius from the centre.
export const EDGE = { hold: 0.7, deep: 0.5 };
export const BRACE_MASS = 5;         // mass while bracing
export const BRACE_TIME = 1.0;       // seconds
export const BRACE_COOLDOWN = 1.5;   // seconds, counted after the brace ends
export const BRACE_SPEED_MULT = 0.4;

export const ROUND_TIME = 30;      // seconds; no result by then = draw

// Anti-stalemate (playtest: hugging a wrapped pillar made every round a draw)
export const CRUMBLE_TIME = 2;     // seconds of tight rope on a pillar before it breaks
export const SHRINK_START = 5;    // seconds into a round before the rope starts shortening
export const SHRINK_RATE = 5;      // px per second
export const ROPE_MIN = 150;       // rope never gets shorter than this

export const STEP = 1 / 60;
export const MAX_STEPS = 4;

// Nine rounds, one god each, harder every time; Zeus last.
// twists: 'wine' | 'gusts' | 'orbit' | 'breathe' | 'warcry' | 'lightning'  (see TWISTS)
// Every god has the same fighter; the arena twist is what makes each round hard.
const E = (speed, mass, canBrace, smart, charge) => ({ speed, mass, canBrace, smart, charge });
const GOD = () => E(290, 1.3, true, true, true); // same fighter every round
// Arenas are point-symmetric (each half mirrors the other through the centre),
// and both fighters start in mirrored spots, so the layout itself is fair.
const sym = list => list.concat(list.map(o => ({ ...o, x: ARENA_W - o.x, y: ARENA_H - o.y })));
const starts = (x, y) => ({ playerStart: { x, y }, enemyStart: { x: ARENA_W - x, y: ARENA_H - y } });
export const ROUNDS = [
  { god: 'DIONYSUS', theme: 'vineyard', hint: 'spilled wine is slippery, and he stumbles', twists: ['wine'],
    pillars: sym([{ x: 480, y: 140, r: 40 }]),
    hazards: sym([{ x: 250, y: 150, r: 44 }]),
    slicks: sym([{ x: 330, y: 330, r: 60 }]),
    ...starts(380, 300), enemy: GOD() },
  { god: 'HERMES', theme: 'road', hint: 'the wind shoves you both', twists: ['gusts'],
    pillars: sym([{ x: 330, y: 320, r: 38 }]),
    hazards: sym([{ x: 200, y: 150, r: 42 }, { x: 480, y: 90, r: 34 }]),
    ...starts(380, 250), enemy: GOD() },
  { god: 'APOLLO', theme: 'sun', hint: 'the columns turn with the sun', twists: ['orbit'],
    pillars: sym([{ x: 300, y: 150, r: 36 }, { x: 300, y: 390, r: 36 }]),
    hazards: [{ x: 480, y: 270, r: 50 }],
    ...starts(450, 390), enemy: GOD() },
  { god: 'HEPHAESTUS', theme: 'forge', hint: 'the lava breathes', twists: ['breathe'],
    pillars: sym([{ x: 640, y: 120, r: 34 }]),
    hazards: [{ x: 480, y: 270, r: 34 }, ...sym([{ x: 300, y: 150, r: 40 }])],
    ...starts(360, 320), enemy: GOD() },
  { god: 'ARES', theme: 'war', hint: 'he charges twice as often', twists: ['warcry'],
    pillars: sym([{ x: 330, y: 180, r: 32 }, { x: 330, y: 360, r: 32 }]),
    hazards: [{ x: 480, y: 270, r: 40 }, ...sym([{ x: 200, y: 270, r: 44 }])],
    ...starts(420, 160), enemy: GOD() },
  { god: 'PERSEUS', theme: 'cave', hint: 'the statues circle, he charges often', twists: ['orbit', 'warcry'],
    pillars: sym([{ x: 310, y: 270, r: 30 }, { x: 480, y: 110, r: 30 }]),
    hazards: [{ x: 480, y: 270, r: 40 }, ...sym([{ x: 150, y: 100, r: 40 }])],
    ...starts(420, 380), enemy: GOD() },
  { god: 'KRATOS', theme: 'cliff', hint: 'cliff winds, and he binds the chain faster', twists: ['gusts', 'warcry'], shrinkRate: 9,
    pillars: sym([{ x: 300, y: 170, r: 36 }]),
    hazards: [{ x: 480, y: 270, r: 46 }, ...sym([{ x: 260, y: 420, r: 44 }])],
    ...starts(420, 380), enemy: GOD() },
  { god: 'HERACLES', theme: 'swamp', hint: 'the swamp breathes, he charges often', twists: ['breathe', 'warcry'],
    pillars: [{ x: 480, y: 270, r: 34 }, ...sym([{ x: 200, y: 400, r: 32 }])],
    hazards: sym([{ x: 350, y: 190, r: 40 }, { x: 860, y: 110, r: 36 }]),
    ...starts(380, 330), enemy: GOD() },
  { god: 'ZEUS', theme: 'storm', hint: 'lightning strikes where it glows', twists: ['lightning', 'gusts'],
    pillars: sym([{ x: 330, y: 390, r: 32 }]),
    hazards: [{ x: 480, y: 270, r: 46 }, ...sym([{ x: 180, y: 120, r: 40 }])],
    ...starts(420, 380), enemy: GOD() },
];

// Arena twists
export const TWISTS = {
  wine: { slickAccel: 0.15, stumbleMin: 3, stumbleMax: 5, stumbleTime: 0.5 },
  gusts: { every: 6, warn: 1, time: 1.2, speed: 230 },
  orbit: { speed: 0.4, cx: 480, cy: 270 },
  breathe: { amount: 0.4, period: 4 },
  warcry: { cooldownMult: 0.5 },
  lightning: { every: 3, warn: 1, radius: 70, knock: 30, nearPlayer: 0.5, nearEnemy: 0.35 },
};

// Player Whip dash (Shift): a burst; if the chain snaps tight during or just after it,
// you plant your feet (snapMass) and the enemy takes the whip; from round 3 the enemy
// reads the dash and braces after enemyReact seconds if its brace is ready
export const DASH = { time: 0.25, mult: 2.0, cooldown: 3, window: 0.5, snapMass: 3, enemyReact: 0.25 };

// Enemy Charge: tell, run at you (chain goes slack), turn and sprint away, brace as the chain snaps tight = whip
// windup = the tell (feet planted); runIn = how far it runs at you first; safe = no charge this close to a pit
export const CHARGE = { on: true, windup: 0.5, runIn: 140, approach: 0.6, time: 1.6, cooldown: 6, jitter: 1.5, sprint: 1.3, snap: 0.4, minDist: 140, safe: 90 };

// Pickups (amphorae dropped into the arena)
export const PICKUP_FIRST = 2;     // seconds into a round before the first one
export const PICKUP_EVERY = 5;     // seconds after one is taken or expires
export const PICKUP_TTL = 5;       // seconds it stays on the floor
export const PICKUP_KINDS = ['reel', 'swap', 'stake'];
export const REEL_TIME = 0.6;      // seconds the yank lasts
export const REEL_AMOUNT = 70;     // px the rope is shortened during a yank
export const STAKE_R = 26;         // radius of a planted column
