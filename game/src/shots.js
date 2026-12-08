// Deterministic scenes for screenshots: ?shot=start|play|goal|end&seed=N
// sets the world to a fixed moment so every capture of a scene is the same.

import { PITCH, PLAY, MATCH, TEAMS } from './config.js';
import { rng } from './util.js';
import { placeKickoff, selectControlled } from './entities.js';
import { registerGoal } from './match.js';

function put(world, team, slot, x, y, facing) {
  const p = world.players.find((pp) => pp.team === team && pp.slot === slot);
  p.pos = { x, y };
  p.vel = { x: 0, y: 0 };
  if (facing) p.facing = facing;
  return p;
}

export function applyShot(world, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 1);
  world.rng = rng(seed * 7919 + 13);
  world.frozen = true;
  placeKickoff(world, 0);

  if (shot === 'start') {
    world.phase = 'title';
    return true;
  }

  if (shot === 'play') {
    world.phase = 'play';
    world.matchSeconds = 23 * 60 + 41;
    world.score = [1, 1];
    world.crowd = 0.6;
    const wing = put(world, 0, 4, 862, 296, { x: 1, y: 0.1 });
    put(world, 0, 3, 742, 430, { x: 0.8, y: -0.6 });
    put(world, 0, 1, 560, 240, { x: 1, y: 0.2 });
    put(world, 0, 2, 590, 500, { x: 1, y: -0.2 });
    put(world, 0, 0, 92, 392, { x: 1, y: 0 });
    put(world, 1, 1, 1002, 318, { x: -1, y: 0 });
    put(world, 1, 2, 1024, 452, { x: -1, y: 0 });
    put(world, 1, 3, 946, 372, { x: -1, y: 0 });
    put(world, 1, 4, 878, 196, { x: -1, y: 0.4 });
    put(world, 1, 0, 1178, 388, { x: -1, y: 0 });
    const ball = world.ball;
    ball.owner = wing;
    ball.pos = { x: wing.pos.x + 17, y: wing.pos.y + 2 };
    ball.trail = [1, 2, 3, 4, 5, 6].map((i) => ({ x: wing.pos.x - i * 16, y: wing.pos.y + i * 2.4, z: 0 }));
    wing.stamina = 72;
    world.controlled = wing;
    world.message = 'Merapi pressing high';
    world.subMessage = 'A chance is brewing on the right';
    world.commentTimer = 3;
    return true;
  }

  if (shot === 'goal') {
    world.score = [1, 1];
    world.matchSeconds = 38 * 60 + 12;
    world.crowd = 1;
    registerGoal(world, 0);
    world.goalTimer = 1.25;
    world.ball.owner = null;
    world.ball.pos = { x: PITCH.right - 10, y: PITCH.cy + 12 };
    world.ball.vel = { x: 0, y: 0 };
    world.ball.trail = [];
    world.controlled = world.players.find((p) => p.team === 0 && p.slot === 4);
    return true;
  }

  if (shot === 'end') {
    world.score = [3, 2];
    world.matchSeconds = MATCH.minutes * 60;
    world.half = 2;
    world.phase = 'fulltime';
    world.message = 'Full time';
    world.subMessage = 'Merapi FC take it!';
    world.commentTimer = 8;
    world.controlled = world.players.find((p) => p.team === 0 && p.slot === 4);
    return true;
  }

  return false;
}
