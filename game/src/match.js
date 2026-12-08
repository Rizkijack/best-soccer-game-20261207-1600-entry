// The match as a story: the clock, the halves, a goal and its celebration,
// the kickoff after it, full time, and the words the crowd hears.

import { MATCH, PITCH, TEAMS, PLAY } from './config.js';
import { addParticle, placeKickoff, say } from './entities.js';
import { sfx, setCrowd } from './audio.js';

const GAME_SECONDS_PER_REAL_SECOND = 60 / MATCH.realSecondsPerMinute;

export function startMatch(world) {
  world.score = [0, 0];
  world.matchSeconds = 0;
  world.half = 1;
  world.stats = { shots: [0, 0], saves: [0, 0], passes: [0, 0], possession: [0, 0] };
  world.commentary = [];
  world.particles = [];
  world.phase = 'kickoff';
  world.kickoffTimer = MATCH.kickoffPause;
  placeKickoff(world, 0);
  say(world, 'Kick off!', 'Kampung Cup, five a side');
  sfx.whistle();
}

// The ball crossed a line inside the mouth.
export function registerGoal(world, team) {
  world.score[team] += 1;
  world.phase = 'goal';
  world.goalTimer = MATCH.goalPause;
  world.shake = 14;
  world.flash = 0.5;
  const scorer = TEAMS[team].name;
  const other = TEAMS[1 - team].name;
  say(world, `GOAL! ${scorer}`, `${world.score[0]} - ${world.score[1]} against ${other}`);
  sfx.goal();
  world.crowd = 1;
  const goalX = team === 0 ? PITCH.right : PITCH.left;
  for (let i = 0; i < 90; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = 40 + world.rng() * 320;
    addParticle(world, {
      x: goalX,
      y: PITCH.cy + (world.rng() - 0.5) * 120,
      vx: Math.cos(a) * s * (team === 0 ? -1 : 1),
      vy: Math.sin(a) * s,
      life: 0.6 + world.rng() * 0.9,
      max: 1.5,
      color: world.rng() < 0.5 ? TEAMS[team].shirt : TEAMS[team].trim,
      size: 2 + world.rng() * 4,
    });
  }
  world.kickoffAfterGoal = 1 - team; // the side that conceded restarts
}

function halfTime(world) {
  world.phase = 'halftime';
  world.kickoffTimer = 2.2;
  say(world, 'Half time', `${TEAMS[0].short} ${world.score[0]} - ${world.score[1]} ${TEAMS[1].short}`);
  sfx.whistle();
}

function fullTime(world) {
  world.phase = 'fulltime';
  const [a, b] = world.score;
  const verdict = a === b ? 'A draw, honours shared' : a > b ? `${TEAMS[0].name} take it!` : `${TEAMS[1].name} take it!`;
  say(world, 'Full time', verdict);
  sfx.whistle();
}

export function updateMatch(world, dt) {
  if (world.commentTimer > 0) world.commentTimer -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 22);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 1.6);

  // Sparks from a goal celebration.
  for (const part of world.particles) {
    part.life -= dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vx *= 0.96;
    part.vy = part.vy * 0.96 + 220 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);

  if (world.phase === 'goal') {
    world.goalTimer -= dt;
    setCrowd(1);
    if (world.goalTimer <= 0) {
      world.phase = 'kickoff';
      world.kickoffTimer = MATCH.kickoffPause;
      placeKickoff(world, world.kickoffAfterGoal ?? 0);
    }
    return;
  }
  if (world.phase === 'halftime') {
    world.kickoffTimer -= dt;
    if (world.kickoffTimer <= 0) {
      world.half = 2;
      world.phase = 'kickoff';
      world.kickoffTimer = MATCH.kickoffPause;
      placeKickoff(world, 1);
      say(world, 'Second half', 'Back on the pitch');
      sfx.whistle();
    }
    return;
  }
  if (world.phase === 'kickoff') {
    world.kickoffTimer -= dt;
    if (world.kickoffTimer <= 0) world.phase = 'play';
    return;
  }
  if (world.phase !== 'play') return;

  world.matchSeconds += dt * GAME_SECONDS_PER_REAL_SECOND;
  if (world.half === 1 && world.matchSeconds >= MATCH.halfTimeMinute * 60) {
    halfTime(world);
    return;
  }
  if (world.matchSeconds >= MATCH.minutes * 60) {
    fullTime(world);
    return;
  }

  // The crowd follows the danger: louder near the boxes, hushed in midfield.
  const b = world.ball;
  const nearLeft = Math.abs(b.pos.x - PITCH.left) < 240;
  const nearRight = Math.abs(b.pos.x - PITCH.right) < 240;
  const danger = nearLeft || nearRight ? 0.55 : 0.25;
  const excitement = Math.max(danger, b.owner ? 0.35 : 0.3);
  world.crowd += (excitement - world.crowd) * Math.min(1, dt * 3);
  setCrowd(world.crowd);
}
