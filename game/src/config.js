// Kite Bay Cup — one clear job: every tunable number for the match lives here.
// Nothing here moves, draws or decides; the other files read these constants.
export const STEP = 1 / 60;

// The canvas is one fixed broadcast frame: 1280 x 720, the whole pitch in view.
export const VIEW = { width: 1280, height: 720 };

// Scoreboard strip at the top; the stands fill the ring between it and the pitch.
export const HUD_HEIGHT = 64;

// The pitch rectangle, in canvas pixels. Goals sit on its left and right edges.
export const PITCH = { x: 96, y: 116, width: 1088, height: 548 };
export const GOAL_HALF = 74; // half the height of a goal mouth
export const GOAL_DEPTH = 26; // how far the net sticks out past the goal line

// A full 90-minute match is compressed into two real minutes.
export const MATCH_MINUTES = 90;
export const MATCH_SECONDS = 120;
export const MINUTES_PER_SECOND = MATCH_MINUTES / MATCH_SECONDS;

// Players run, sprint and slide at these speeds (pixels per second).
export const PLAYER_SPEED = 255;
export const SPRINT_SPEED = 335;
export const AI_SPEED = 245;
export const KEEPER_SPEED = 300;

// Stamina: sprint drains it, standing still or walking restores it.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34;
export const STAMINA_REGEN = 20;
export const STAMINA_SPRINT_MIN = 18;

// The ball: how it rolls, how a shot climbs, how big its shadow is.
export const BALL_RADIUS = 9;
export const BALL_FRICTION = 1.9; // velocity lost per second while rolling
export const BALL_MAX_SPEED = 980;
export const SHOT_UP = 340; // vertical speed of a full-power shot
export const PASS_SPEED = 520;
export const GRAVITY = 620; // pulls a rising ball back down

// How long a shot charge takes to fill, and how long the GOAL! banner stays up.
export const SHOT_CHARGE_SECONDS = 0.9;
export const GOAL_BANNER_SECONDS = 2.6;
export const KICKOFF_FREEZE_SECONDS = 0.8;

// The two teams. Ember Kites attack right, Tide Wolves attack left.
export const TEAMS = {
  home: { key: 'home', name: 'Ember Kites', short: 'EMB', colour: '#f97316', dark: '#c2410c', trim: '#fff7ed' },
  away: { key: 'away', name: 'Tide Wolves', short: 'TID', colour: '#0d9488', dark: '#0f766e', trim: '#ecfeff' },
};

// Five-a-side formations, in pitch fractions (0..1 across, 0..1 down the pitch).
// The home team attacks right; the away team mirrors it and attacks left.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5, num: 1 },
  { role: 'DF', x: 0.24, y: 0.24, num: 2 },
  { role: 'DF', x: 0.24, y: 0.76, num: 3 },
  { role: 'MF', x: 0.5, y: 0.5, num: 8 },
  { role: 'FW', x: 0.72, y: 0.5, num: 9 },
];

export const BEST_KEY = 'kite-bay-cup-best';
