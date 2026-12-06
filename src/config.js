// All tuning numbers live here so playtest changes touch one file.
export const ARENA_W = 960;
export const ARENA_H = 540;

export const ROPE_LENGTH = 260;      // px of rope before it pulls
export const ROPE_SEGMENTS = 20;
export const ROPE_ITERATIONS = 12;   // constraint passes per step
export const ROPE_DAMPING = 0.9;     // how much rope swing carries over

export const PLAYER_SPEED = 220;     // px per second
export const PLAYER_MASS = 1;
export const BODY_RADIUS = 14;

export const BRACE_MASS = 5;         // mass while bracing
export const BRACE_TIME = 1.0;       // seconds
export const BRACE_COOLDOWN = 2.0;   // seconds, counted after the brace ends
export const BRACE_SPEED_MULT = 0.4;

export const STEP = 1 / 60;
export const MAX_STEPS = 4;
