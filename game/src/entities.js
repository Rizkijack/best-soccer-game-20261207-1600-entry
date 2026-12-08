// The pieces a match is made of: the ten players, the ball, and the world
// object every other module reads and writes.

import { PITCH, TEAMS, SQUAD } from './config.js';
import { rng, clamp } from './util.js';

let nextNumber = 2;

export function makePlayer(teamIndex, spec, slot) {
  const team = TEAMS[teamIndex];
  return {
    team: teamIndex,
    slot,
    role: spec.role,
    isKeeper: spec.role === 'keeper',
    fx: spec.fx,
    fy: spec.fy,
    pos: { x: 0, y: 0 },
    vel: { x: 0, y: 0 },
    facing: { x: team.direction, y: 0 },
    stamina: 100,
    number: slot === 0 ? 1 : nextNumber++ % 99,
    tackleCooldown: 0,
  };
}

export function makeWorld() {
  const world = {
    players: [],
    ball: {
      pos: { x: PITCH.left + PITCH.width / 2, y: PITCH.cy },
      vel: { x: 0, y: 0 },
      z: 0,
      vz: 0,
      owner: null,
      lastTouch: null,
      cooldown: 0,
      trail: [],
    },
    score: [0, 0],
    matchSeconds: 0,
    phase: 'title', // title | kickoff | play | goal | halftime | fulltime
    message: '',
    subMessage: '',
    goalTimer: 0,
    kickoffTimer: 0,
    half: 1,
    particles: [],
    shake: 0,
    controlled: null,
    crowd: 0.25,
    stats: { shots: [0, 0], saves: [0, 0], passes: [0, 0], possession: [0, 0] },
    commentary: [],
    commentTimer: 0,
    rng: rng(7),
    flash: 0,
  };
  TEAMS.forEach((t, ti) => {
    SQUAD.forEach((spec, si) => world.players.push(makePlayer(ti, spec, si)));
  });
  return world;
}

export function teamPlayers(world, teamIndex) {
  return world.players.filter((p) => p.team === teamIndex);
}

export function keeperOf(world, teamIndex) {
  return world.players.find((p) => p.team === teamIndex && p.isKeeper);
}

// Where a player stands when nothing has happened yet: its squad spot.
export function homeSpot(teamIndex, spec) {
  const own = teamIndex === 0 ? PITCH.left : PITCH.right;
  const dir = TEAMS[teamIndex].direction;
  return {
    x: own + dir * spec.fx * PITCH.width,
    y: PITCH.top + spec.fy * PITCH.height,
  };
}

// Put everyone back for a kickoff; the kicking side's midfielder starts on the ball.
export function placeKickoff(world, kickingTeam = 0) {
  const ball = world.ball;
  ball.pos = { x: PITCH.left + PITCH.width / 2, y: PITCH.cy };
  ball.vel = { x: 0, y: 0 };
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.cooldown = 0;
  ball.trail.length = 0;
  for (const p of world.players) {
    const home = homeSpot(p.team, p);
    p.pos = { ...home };
    p.vel = { x: 0, y: 0 };
    p.facing = { x: TEAMS[p.team].direction, y: 0 };
    p.stamina = 100;
    p.tackleCooldown = 0;
    if (p.team === kickingTeam && p.role === 'mid') {
      p.pos = { x: ball.pos.x - TEAMS[p.team].direction * 26, y: ball.pos.y };
    }
    if (p.isKeeper) {
      p.pos.x = (p.team === 0 ? PITCH.left : PITCH.right) + TEAMS[p.team].direction * 26;
      p.pos.y = PITCH.cy;
    }
  }
  selectControlled(world);
}

// The human always steers the player closest to the ball, or the one on it.
export function selectControlled(world) {
  const ball = world.ball;
  if (ball.owner && ball.owner.team === 0 && !ball.owner.isKeeper) {
    world.controlled = ball.owner;
    return;
  }
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 0 || p.isKeeper) continue;
    const d = (p.pos.x - ball.pos.x) ** 2 + (p.pos.y - ball.pos.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  world.controlled = best;
}

export function addParticle(world, particle) {
  if (world.particles.length > 180) world.particles.shift();
  world.particles.push(particle);
}

export function say(world, text, sub = '') {
  world.message = text;
  world.subMessage = sub;
  world.commentTimer = 2.4;
  world.commentary.unshift({ text, sub });
  world.commentary.length = Math.min(world.commentary.length, 4);
}

// Clamp a point into the playable rectangle with a margin.
export function inPitch(point, margin = 0) {
  return {
    x: clamp(point.x, PITCH.left + margin, PITCH.right - margin),
    y: clamp(point.y, PITCH.top + margin, PITCH.bottom - margin),
  };
}
