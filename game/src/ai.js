// The brains: where each player wants to stand, who chases the ball, how the
// keeper guards the mouth and what the player on the ball does with it.

import { PITCH, TEAMS, PLAY, GOAL } from './config.js';
import { clamp, dist, norm } from './util.js';

const CENTER = { x: PITCH.left + PITCH.width / 2, y: PITCH.cy };

export function goalCenter(teamIndex) {
  const dir = TEAMS[teamIndex].direction;
  return { x: dir > 0 ? PITCH.right : PITCH.left, y: PITCH.cy };
}

// The spot a player drifts toward: its squad spot pulled with the ball.
export function formationPoint(p) {
  const own = p.team === 0 ? PITCH.left : PITCH.right;
  const dir = TEAMS[p.team].direction;
  const homeX = own + dir * p.fx * PITCH.width;
  const homeY = PITCH.top + p.fy * PITCH.height;
  const ball = p.ballRef.pos;
  const pull = p.role === 'back' ? 0.18 : p.role === 'mid' ? 0.3 : 0.38;
  return {
    x: clamp(homeX + (ball.x - CENTER.x) * pull, PITCH.left + 18, PITCH.right - 18),
    y: clamp(homeY + (ball.y - homeY) * 0.35, PITCH.top + 18, PITCH.bottom - 18),
  };
}

function nearestOf(world, filter) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (!filter(p)) continue;
    const d = dist(p.pos.x, p.pos.y, world.ball.pos.x, world.ball.pos.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Choose the open teammate a pass should reach: forward progress matters, a
// marked player loses points, and a lead is added so the pass arrives in stride.
export function bestPassTarget(world, passer) {
  const dir = TEAMS[passer.team].direction;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate === passer || mate.team !== passer.team) continue;
    const ahead = (mate.pos.x - passer.pos.x) * dir;
    let nearestOpp = Infinity;
    for (const opp of world.players) {
      if (opp.team === passer.team) continue;
      nearestOpp = Math.min(nearestOpp, dist(opp.pos.x, opp.pos.y, mate.pos.x, mate.pos.y));
    }
    const open = clamp(nearestOpp / 160, 0, 1);
    const range = dist(passer.pos.x, passer.pos.y, mate.pos.x, mate.pos.y);
    const score = ahead * 0.6 + open * 120 - range * 0.25 + (mate.isKeeper ? -220 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// A pass with a lead: aim where the mate will be, not where it is.
export function passVector(passer, mate) {
  const lead = 0.16;
  const tx = mate.pos.x + mate.vel.x * lead;
  const ty = mate.pos.y + mate.vel.y * lead;
  const v = norm(tx - passer.pos.x, ty - passer.pos.y);
  const speed = clamp(PLAY.passSpeed + dist(passer.pos.x, passer.pos.y, mate.pos.x, mate.pos.y) * 0.35, 420, 820);
  return { x: v.x * speed, y: v.y * speed };
}

function keeperBrain(world, p, dt) {
  const ball = world.ball;
  const own = p.team === 0 ? PITCH.left : PITCH.right;
  const dir = TEAMS[p.team].direction; // +1 for team 0: its goal is on the left
  const lineX = own + dir * 26;
  const mouthTop = PITCH.cy - GOAL.mouth / 2 + 16;
  const mouthBottom = PITCH.cy + GOAL.mouth / 2 - 16;

  // Rush a loose ball inside the area, or one an opponent is lining up.
  const inBox = Math.abs(ball.pos.x - own) < 150;
  const loose = !ball.owner;
  const threat = ball.owner && ball.owner.team !== p.team;
  let targetX = lineX;
  let targetY = clamp(ball.pos.y + ball.vel.y * 0.12, mouthTop, mouthBottom);

  if (inBox && (loose && ball.z < 12) && dist(p.pos.x, p.pos.y, ball.pos.x, ball.pos.y) < 120) {
    targetX = ball.pos.x;
    targetY = ball.pos.y;
  } else if (threat && dist(ball.pos.x, ball.pos.y, own, PITCH.cy) < 170) {
    const nearLine = Math.min(own + 8, own + dir * 180);
    const farLine = Math.max(own + 8, own + dir * 180);
    targetX = clamp(ball.pos.x, nearLine, farLine); // step out a little
    targetY = clamp(ball.pos.y, mouthTop - 10, mouthBottom + 10);
  } else if (ball.vel.x * dir < 0) {
    // A shot coming at the mouth: read where it crosses the line.
    const t = Math.abs((own - ball.pos.x) / (ball.vel.x || 0.0001));
    targetY = clamp(ball.pos.y + ball.vel.y * Math.min(t, 1.2), mouthTop - 26, mouthBottom + 26);
  }
  const v = norm(targetX - p.pos.x, targetY - p.pos.y);
  const urgency = threat || (loose && inBox) ? 1.35 : 1;
  return { x: v.x * PLAY.keeperSpeed * urgency, y: v.y * PLAY.keeperSpeed * urgency };
}

function carrierBrain(world, p) {
  const goal = goalCenter(p.team);
  const dGoal = dist(p.pos.x, p.pos.y, goal.x, goal.y);
  let pressure = Infinity;
  let presser = null;
  for (const opp of world.players) {
    if (opp.team === p.team) continue;
    const d = dist(opp.pos.x, opp.pos.y, p.pos.x, p.pos.y);
    if (d < pressure) {
      pressure = d;
      presser = opp;
    }
  }

  // Shoot when in range and the lane is not shut.
  if (dGoal < 300 && pressure > 16) {
    const lane = norm(goal.x - p.pos.x, goal.y - p.pos.y);
    const blocked = world.players.some((opp) => {
      if (opp.team === p.team) return false;
      const along = (opp.pos.x - p.pos.x) * lane.x + (opp.pos.y - p.pos.y) * lane.y;
      if (along < 0 || along > dGoal) return false;
      const across = Math.abs((opp.pos.x - p.pos.x) * lane.y - (opp.pos.y - p.pos.y) * lane.x);
      return across < 18;
    });
    if (!blocked || dGoal < 150) {
      return { kind: 'shoot', aim: goal };
    }
  }

  // Under pressure, pass; otherwise carry the ball toward goal.
  if (pressure < 34) {
    const mate = bestPassTarget(world, p);
    if (mate) return { kind: 'pass', mate };
  }

  const v = norm(goal.x - p.pos.x, goal.y - p.pos.y);
  return { kind: 'dribble', dir: v };
}

// One tick of every AI player. The human's controlled player is skipped for
// movement (main.js drives it), but its team-mates still play around it.
export function updateAI(world, dt) {
  const ball = world.ball;
  for (const p of world.players) {
    p.ballRef = ball;
  }
  for (const team of [0, 1]) {
    const owner = ball.owner && ball.owner.team === team ? ball.owner : null;
    const chasing = !owner;
    const chaser = chasing ? nearestOf(world, (p) => p.team === team && !p.isKeeper) : null;

    for (const p of world.players) {
      if (p.team !== team) continue;
      if (p === world.controlled && team === 0) continue; // the human moves this one
      if (p.isKeeper) {
        const v = keeperBrain(world, p, dt);
        p.desired = v;
        continue;
      }
      if (owner === p && team === 1) {
        const plan = carrierBrain(world, p);
        p.plan = plan;
        if (plan.kind === 'dribble') {
          p.desired = { x: plan.dir.x * PLAY.walk, y: plan.dir.y * PLAY.walk };
        } else {
          p.desired = { x: 0, y: 0 };
        }
        continue;
      }
      if (p === chaser) {
        // Meet the ball where it will be.
        const tx = ball.pos.x + ball.vel.x * 0.1;
        const ty = ball.pos.y + ball.vel.y * 0.1;
        const v = norm(tx - p.pos.x, ty - p.pos.y);
        p.desired = { x: v.x * PLAY.walk * 1.08, y: v.y * PLAY.walk * 1.08 };
        continue;
      }
      if (ball.owner && ball.owner.team !== team) {
        // Mark: stand between the carrier and our goal.
        const own = team === 0 ? PITCH.left : PITCH.right;
        const mark = { x: (ball.owner.pos.x + own) / 2, y: (ball.owner.pos.y + PITCH.cy) / 2 };
        const anchor = formationPoint(p);
        const v = norm(mark.x - p.pos.x, mark.y - p.pos.y);
        const w = dist(p.pos.x, p.pos.y, mark.x, mark.y);
        p.desired = w > 40 ? { x: v.x * PLAY.walk * 0.85, y: v.y * PLAY.walk * 0.85 } : { x: (anchor.x - p.pos.x) * 1.2, y: (anchor.y - p.pos.y) * 1.2 };
        continue;
      }
      const anchor = formationPoint(p);
      p.desired = { x: (anchor.x - p.pos.x) * 2.2, y: (anchor.y - p.pos.y) * 2.2 };
    }
  }
}
