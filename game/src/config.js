// Every number the match plays by: the view, the pitch, the goal mouth,
// the two clubs, the squad shape and the physics.

export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  left: 64,
  right: 1216,
  top: 104,
  bottom: 656,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get cy() { return (this.top + this.bottom) / 2; },
};

// The mouth is the gap in each end line a goal is scored through.
export const GOAL = { mouth: 176, depth: 32 };

export const TEAMS = [
  {
    id: 'merapi', name: 'Merapi FC', short: 'MER',
    shirt: '#e23b2e', shorts: '#7c1d14', trim: '#ffd166', keeper: '#f59f00',
    direction: 1, // attacks toward the right goal
  },
  {
    id: 'samudra', name: 'Samudra United', short: 'SAM',
    shirt: '#2f6fed', shorts: '#132a5c', trim: '#9be7ff', keeper: '#20c997',
    direction: -1, // attacks toward the left goal
  },
];

// Five a side: a keeper and four outfield players. fx is how far from the
// squad's own goal line a player lives, fy its share of the pitch height.
export const SQUAD = [
  { role: 'keeper', fx: 0.045, fy: 0.5 },
  { role: 'back', fx: 0.20, fy: 0.30 },
  { role: 'back', fx: 0.20, fy: 0.70 },
  { role: 'mid', fx: 0.38, fy: 0.50 },
  { role: 'wing', fx: 0.55, fy: 0.44 },
];

export const PLAY = {
  playerRadius: 13,
  keeperRadius: 15,
  ballRadius: 7.5,
  walk: 220,
  sprint: 312,
  keeperSpeed: 212,
  accel: 1650,
  playerFriction: 0.80,
  passSpeed: 590,
  shotSpeed: 1010,
  maxShotCharge: 0.55, // seconds to a full-power shot
  ballDamping: 0.90, // share of speed kept per 1/60 s
  ballGravity: 1500,
  possessionRange: 15,
  tackleRange: 24,
  tackleChance: 0.42, // per second of contact
  staminaDrain: 26,
  staminaRegen: 13,
  staminaFloor: 18, // below this the legs go
  dribbleOffset: 17,
};

export const MATCH = {
  minutes: 90,
  realSecondsPerMinute: 1.4, // a 90 minute match lasts about two minutes
  halfTimeMinute: 45,
  goalPause: 2.0, // seconds the celebration holds before the kickoff
  kickoffPause: 0.8,
};

export const COLORS = {
  space: '#0b1220',
  grass: '#2f7d4e',
  grassAlt: '#2b744a',
  grassDark: '#25663f',
  line: 'rgba(255,255,255,0.82)',
  net: 'rgba(255,255,255,0.28)',
  ink: '#0f172a',
  paper: '#f8fafc',
  amber: '#ffd166',
  stand: '#101d33',
  standSeat: '#1b2f4f',
};
