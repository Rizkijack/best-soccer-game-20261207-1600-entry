// The laws of the game: how bodies move, how the ball flies, who wins the
// ball, what the walls and the goal mouth do, and when a goal is a goal.

import { PITCH, PLAY, GOAL, TEAMS } from './config.js';
import { clamp, dist, norm, damp } from './util.js';
import { sfx } from './audio.js';

const mouthTop = () => PITCH.cy - GOAL.mouth / 2;
const mouthBottom = () => PITCH.cy + GOAL.mouth / 2;

function approach(current, target, rate, dt) {
  const k = 1 - Math.exp(-rate * dt);
  return current + (target - current) * k;
}

// Move every player with the velocity its brain asked for, then keep them
// inside the touchline and out of each other.
export function stepPlayers(world, dt) {
  for (const p of world.players) {
    const d = p.desired || { x: 0, y: 0 };
    p.vel.x = approach(p.vel.x, d.x, 10, dt);
    p.vel.y = approach(p.vel.y, d.y, 10, dt);
    p.pos.x = clamp(p.pos.x + p.vel.x * dt, PITCH.left + 8, PITCH.right - 8);
    p.pos.y = clamp(p.pos.y + p.vel.y * dt, PITCH.top + 8, PITCH.bottom - 8);
    const speed = Math.hypot(p.vel.x, p.vel.y);
    if (speed > 40) {
      p.facing = { x: p.vel.x / speed, y: p.vel.y / speed };
    }
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
  }
  // Soft body collision: nobody stands inside anybody.
  for (let i = 0; i < world.players.length; i++) {
    for (let j = i + 1; j < world.players.length; j++) {
      const a = world.players[i];
      const b = world.players[j];
      const rr = (a.isKeeper ? PLAY.keeperRadius : PLAY.playerRadius) + (b.isKeeper ? PLAY.keeperRadius : PLAY.playerRadius);
      const d = dist(a.pos.x, a.pos.y, b.pos.x, b.pos.y);
      if (d < rr && d > 0.001) {
        const push = (rr - d) / 2;
        const nx = (a.pos.x - b.pos.x) / d;
        const ny = (a.pos.y - b.pos.y) / d;
        a.pos.x += nx * push;
        a.pos.y += ny * push;
        b.pos.x -= nx * push;
        b.pos.y -= ny * push;
      }
    }
  }
}

// The ball: it rides a dribbler's feet, or flies with damping, gravity and a
// bounce off the boards. Returns the team that scored, or null.
export function stepBall(world, dt) {
  const b = world.ball;
  b.cooldown = Math.max(0, b.cooldown - dt);
  if (b.owner) {
    const p = b.owner;
    b.pos.x = p.pos.x + p.facing.x * PLAY.dribbleOffset;
    b.pos.y = p.pos.y + p.facing.y * PLAY.dribbleOffset;
    b.vel.x = p.vel.x;
    b.vel.y = p.vel.y;
    b.z = 0;
    b.vz = 0;
    return null;
  }

  const d = damp(PLAY.ballDamping, dt);
  b.vel.x *= d;
  b.vel.y *= d;
  b.pos.x += b.vel.x * dt;
  b.pos.y += b.vel.y * dt;

  if (b.z > 0 || b.vz > 0) {
    b.vz -= PLAY.ballGravity * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
      b.vel.x *= 0.94;
      b.vel.y *= 0.94;
    }
  }

  b.trail.push({ x: b.pos.x, y: b.pos.y, z: b.z });
  if (b.trail.length > 14) b.trail.shift();

  const r = PLAY.ballRadius;
  if (b.pos.y < PITCH.top + r) {
    b.pos.y = PITCH.top + r;
    b.vel.y = Math.abs(b.vel.y) * 0.62;
  } else if (b.pos.y > PITCH.bottom - r) {
    b.pos.y = PITCH.bottom - r;
    b.vel.y = -Math.abs(b.vel.y) * 0.62;
  }

  const inMouth = b.pos.y > mouthTop() && b.pos.y < mouthBottom();
  if (b.pos.x < PITCH.left + r) {
    if (inMouth) return 1; // the left goal is Samudra's to attack: team 1 scores
    b.pos.x = PITCH.left + r;
    b.vel.x = Math.abs(b.vel.x) * 0.62;
  } else if (b.pos.x > PITCH.right - r) {
    if (inMouth) return 0; // the right goal is Merapi's
    b.pos.x = PITCH.right - r;
    b.vel.x = -Math.abs(b.vel.x) * 0.62;
  }
  return null;
}

// Who has the ball: a touch picks it up, a defender close by can knock it off.
export function stepPossession(world, dt) {
  const b = world.ball;

  if (b.owner && b.owner.isKeeper) {
    b.keeperHold = (b.keeperHold || 0) + dt;
    if (b.keeperHold > 0.45) {
      const keeper = b.owner;
      const dir = TEAMS[keeper.team].direction;
      b.owner = null;
      b.keeperHold = 0;
      b.vel = { x: dir * 720, y: (world.rng() - 0.5) * 360 };
      b.vz = 230;
      b.lastTouch = keeper.team;
      b.cooldown = 0.3;
      sfx.kick(0.8);
    }
    return;
  }

  if (b.owner) {
    for (const p of world.players) {
      if (p.team === b.owner.team || p.tackleCooldown > 0) continue;
      const d = dist(p.pos.x, p.pos.y, b.owner.pos.x, b.owner.pos.y);
      if (d < PLAY.tackleRange && world.rng() < PLAY.tackleChance * dt) {
        b.owner = p;
        b.lastTouch = p.team;
        p.tackleCooldown = 0.5;
        b.owner.tackleCooldown = 0.5;
        sfx.tackle();
      }
    }
    return;
  }

  if (b.cooldown > 0 || b.z > 18) return;
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    const d = dist(p.pos.x, p.pos.y, b.pos.x, b.pos.y);
    const reach = (p.isKeeper ? PLAY.keeperRadius : PLAY.playerRadius) + PLAY.ballRadius + 6;
    if (d < reach && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    b.owner = best;
    b.lastTouch = best.team;
    b.vel = { x: 0, y: 0 };
    b.z = 0;
    b.vz = 0;
    if (best.isKeeper) {
      sfx.save();
      world.stats.saves[best.team] += 1;
      world.crowd = Math.max(world.crowd, 0.85);
    }
  }
}

// The speed a wall or keeper takes off a shot, for the shot's power reading.
export function shotPower(speed) {
  return clamp(speed / PLAY.shotSpeed, 0, 1);
}
