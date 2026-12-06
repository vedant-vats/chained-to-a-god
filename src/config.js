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

// Five rounds, each a bit harder. Arena is 960 x 540.
// enemy: speed px/s, mass, can it brace, does it use pillars (smart)
export const ROUNDS = [
  { // 1: one pillar, learn wrapping
    pillars: [{ x: 480, y: 130, r: 45 }],
    hazards: [{ x: 480, y: 300, r: 50 }, { x: 820, y: 140, r: 40 }],
    playerStart: { x: 160, y: 300 }, enemyStart: { x: 380, y: 420 },
    enemy: { speed: 225, mass: 1, canBrace: false, smart: false, charge: false },
  },
  { // 2: two pillars, enemy starts using them
    pillars: [{ x: 360, y: 160, r: 40 }, { x: 620, y: 400, r: 40 }],
    hazards: [{ x: 560, y: 250, r: 45 }, { x: 200, y: 460, r: 40 }],
    playerStart: { x: 150, y: 200 }, enemyStart: { x: 380, y: 300 },
    enemy: { speed: 265, mass: 1, canBrace: false, smart: true, charge: true },
  },
  { // 3: hazard in the middle, enemy can brace
    pillars: [{ x: 260, y: 150, r: 40 }, { x: 700, y: 150, r: 40 }, { x: 480, y: 420, r: 40 }],
    hazards: [{ x: 480, y: 250, r: 55 }],
    playerStart: { x: 200, y: 300 }, enemyStart: { x: 420, y: 380 },
    enemy: { speed: 285, mass: 1.5, canBrace: true, smart: false, charge: true },
  },
  { // 4: two pits in a row, three pillars
    pillars: [{ x: 300, y: 270, r: 40 }, { x: 660, y: 170, r: 40 }, { x: 660, y: 380, r: 40 }],
    hazards: [{ x: 480, y: 270, r: 45 }, { x: 820, y: 270, r: 45 }],
    playerStart: { x: 150, y: 270 }, enemyStart: { x: 360, y: 140 },
    enemy: { speed: 305, mass: 1.5, canBrace: true, smart: true, charge: true },
  },
  { // 5: four pillars, three pits
    pillars: [{ x: 320, y: 180, r: 35 }, { x: 640, y: 180, r: 35 }, { x: 320, y: 360, r: 35 }, { x: 640, y: 360, r: 35 }],
    hazards: [{ x: 480, y: 270, r: 45 }, { x: 160, y: 100, r: 45 }, { x: 800, y: 440, r: 45 }],
    playerStart: { x: 160, y: 270 }, enemyStart: { x: 400, y: 270 },
    enemy: { speed: 325, mass: 2, canBrace: true, smart: true, charge: true },
  },
];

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
