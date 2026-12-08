// Dusk Cup — shared constants and tiny math helpers.
// One job: the numbers every other module agrees on (pitch, goals, teams, timing).

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch sits under the stands strip; the goals hang off its left/right ends.
export const PITCH = { x: 30, y: 84, w: 1220, h: 612 };
export const PITCH_RIGHT = PITCH.x + PITCH.w; // 1250
export const PITCH_BOTTOM = PITCH.y + PITCH.h; // 696
export const PITCH_CX = PITCH.x + PITCH.w / 2; // 640
export const PITCH_CY = PITCH.y + PITCH.h / 2; // 390

export const GOAL_HALF = 70; // half the height of a goal mouth
export const GOAL_DEPTH = 26; // how far the net box sticks out past the line
export const POST_R = 5;

export const MATCH_SECONDS = 120; // a full match lasts 2:00
export const GOAL_PAUSE_SECONDS = 3.0; // celebration before the next kick-off

export const PLAYER_R = 13;
export const BALL_R = 7;

export const TEAMS = {
  ember: {
    key: 'ember',
    name: 'EMBER FC',
    short: 'EMB',
    shirt: '#e8491d',
    shirtDark: '#a92e0e',
    trim: '#ffb347',
    shorts: '#2b2b33',
    attackDir: 1, // attacks the right-hand goal
  },
  azure: {
    key: 'azure',
    name: 'AZURE FC',
    short: 'AZU',
    shirt: '#1f6feb',
    shirtDark: '#144a9e',
    trim: '#7cc4ff',
    shorts: '#f2f2f2',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Kick-off formation spots, in pitch coordinates. Five a side: keeper + 4.
export const FORMATION = {
  ember: [
    { role: 'gk', num: 1, x: 78, y: 390 },
    { role: 'df', num: 2, x: 300, y: 250 },
    { role: 'df', num: 3, x: 300, y: 530 },
    { role: 'mf', num: 4, x: 520, y: 390 },
    { role: 'fw', num: 9, x: 610, y: 390 },
  ],
  azure: [
    { role: 'gk', num: 1, x: 1202, y: 390 },
    { role: 'df', num: 2, x: 980, y: 250 },
    { role: 'df', num: 3, x: 980, y: 530 },
    { role: 'mf', num: 4, x: 760, y: 390 },
    { role: 'fw', num: 9, x: 670, y: 390 },
  ],
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
