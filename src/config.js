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

// Nine rounds, one god each, harder every time; Zeus last.
// twists: 'gusts' | 'orbit' | 'breathe' | 'warcry' | 'lightning'  (see TWISTS)
const E = (speed, mass, canBrace, smart, charge) => ({ speed, mass, canBrace, smart, charge });
export const ROUNDS = [
  { god: 'DIONYSUS', theme: 'vineyard', hint: 'drag him into a pit', twists: [],
    pillars: [{ x: 480, y: 130, r: 45 }],
    hazards: [{ x: 480, y: 300, r: 50 }, { x: 820, y: 140, r: 40 }],
    playerStart: { x: 160, y: 300 }, enemyStart: { x: 380, y: 420 },
    enemy: E(225, 1, false, false, false) },
  { god: 'HERMES', theme: 'road', hint: 'the wind shoves you both', twists: ['gusts'],
    pillars: [{ x: 360, y: 160, r: 40 }, { x: 620, y: 400, r: 40 }],
    hazards: [{ x: 560, y: 250, r: 45 }, { x: 200, y: 460, r: 40 }],
    playerStart: { x: 150, y: 200 }, enemyStart: { x: 380, y: 300 },
    enemy: E(245, 1, false, true, true) },
  { god: 'APOLLO', theme: 'sun', hint: 'the columns turn with the sun', twists: ['orbit'],
    pillars: [{ x: 260, y: 150, r: 40 }, { x: 700, y: 150, r: 40 }, { x: 480, y: 420, r: 40 }],
    hazards: [{ x: 480, y: 250, r: 55 }],
    playerStart: { x: 200, y: 300 }, enemyStart: { x: 420, y: 380 },
    enemy: E(265, 1.2, true, false, true) },
  { god: 'HEPHAESTUS', theme: 'forge', hint: 'the lava breathes', twists: ['breathe'],
    pillars: [{ x: 300, y: 270, r: 40 }, { x: 660, y: 170, r: 40 }, { x: 660, y: 380, r: 40 }],
    hazards: [{ x: 480, y: 270, r: 45 }, { x: 820, y: 270, r: 45 }],
    playerStart: { x: 150, y: 270 }, enemyStart: { x: 360, y: 140 },
    enemy: E(280, 1.4, true, true, true) },
  { god: 'ARES', theme: 'war', hint: 'he charges twice as often', twists: ['warcry'],
    pillars: [{ x: 320, y: 180, r: 35 }, { x: 640, y: 180, r: 35 }, { x: 320, y: 360, r: 35 }, { x: 640, y: 360, r: 35 }],
    hazards: [{ x: 480, y: 270, r: 45 }, { x: 160, y: 100, r: 45 }, { x: 800, y: 440, r: 45 }],
    playerStart: { x: 160, y: 270 }, enemyStart: { x: 400, y: 270 },
    enemy: E(295, 1.5, true, true, true) },
  { god: 'PERSEUS', theme: 'cave', hint: 'the statues circle, he charges often', twists: ['orbit', 'warcry'],
    pillars: [{ x: 310, y: 270, r: 32 }, { x: 650, y: 270, r: 32 }, { x: 480, y: 110, r: 32 }, { x: 480, y: 430, r: 32 }],
    hazards: [{ x: 480, y: 270, r: 40 }, { x: 120, y: 100, r: 40 }, { x: 840, y: 440, r: 40 }],
    playerStart: { x: 150, y: 270 }, enemyStart: { x: 330, y: 420 },
    enemy: E(305, 1.6, true, true, true) },
  { god: 'KRATOS', theme: 'cliff', hint: 'cliff winds, and he binds the chain faster', twists: ['gusts', 'warcry'], shrinkRate: 9,
    pillars: [{ x: 300, y: 170, r: 38 }, { x: 660, y: 380, r: 38 }],
    hazards: [{ x: 480, y: 270, r: 50 }, { x: 250, y: 420, r: 45 }, { x: 720, y: 120, r: 45 }],
    playerStart: { x: 130, y: 250 }, enemyStart: { x: 370, y: 330 },
    enemy: E(315, 1.8, true, true, true) },
  { god: 'HERACLES', theme: 'swamp', hint: 'the swamp breathes, he charges often', twists: ['breathe', 'warcry'],
    pillars: [{ x: 480, y: 270, r: 36 }, { x: 200, y: 420, r: 36 }, { x: 760, y: 460, r: 30 }],
    hazards: [{ x: 360, y: 200, r: 42 }, { x: 620, y: 340, r: 42 }, { x: 860, y: 120, r: 40 }],
    playerStart: { x: 140, y: 150 }, enemyStart: { x: 320, y: 320 },
    enemy: E(325, 2, true, true, true) },
  { god: 'ZEUS', theme: 'storm', hint: 'lightning strikes where it glows', twists: ['lightning', 'gusts'],
    pillars: [{ x: 330, y: 380, r: 34 }, { x: 630, y: 160, r: 34 }],
    hazards: [{ x: 480, y: 270, r: 48 }, { x: 180, y: 120, r: 40 }, { x: 780, y: 430, r: 40 }],
    playerStart: { x: 150, y: 300 }, enemyStart: { x: 380, y: 250 },
    enemy: E(330, 2, true, true, true) },
];

// Arena twists
export const TWISTS = {
  gusts: { every: 6, warn: 1, time: 1.2, speed: 160 },
  orbit: { speed: 0.25, cx: 480, cy: 270 },
  breathe: { amount: 0.3, period: 4 },
  warcry: { cooldownMult: 0.5 },
  lightning: { every: 4, warn: 1, radius: 70, knock: 30, nearPlayer: 0.6 },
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
