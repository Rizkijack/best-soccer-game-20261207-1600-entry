// The picture: the stands, the pitch and its markings, the goals, the ten
// players and the ball, plus the sparks a goal throws.

import { VIEW, PITCH, GOAL, TEAMS, COLORS, PLAY } from './config.js';

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

// Two banks of seats: a dark stand with flecks of crowd above and below.
export function drawStands(ctx, world, t) {
  const banks = [
    { top: 0, bottom: PITCH.top },
    { top: PITCH.bottom, bottom: VIEW.height },
  ];
  for (let bank = 0; bank < banks.length; bank++) {
    const { top, bottom } = banks[bank];
    const h = bottom - top;
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, COLORS.stand);
    g.addColorStop(1, '#0a1424');
    ctx.fillStyle = g;
    ctx.fillRect(0, top, VIEW.width, h);
    // Seats in rows, with the crowd bobbing harder as the crowd gets loud.
    const rows = Math.floor(h / 14);
    for (let row = 0; row < rows; row++) {
      const y = top + 8 + row * 14;
      for (let x = 8; x < VIEW.width; x += 17) {
        const hcell = hash(x * 0.37 + row * 9.1 + bank * 51);
        if (hcell > 0.82) {
          const bob = Math.sin(t * (2 + hcell * 4) + hcell * 20) * world.crowd * 3;
          ctx.fillStyle = hcell > 0.93 ? COLORS.amber : hcell > 0.88 ? '#7fb3ff' : COLORS.standSeat;
          ctx.fillRect(x, y + bob, 3.2, 3.2);
        }
      }
    }
    // A thin rail at the pitch side of each stand.
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, bank === 0 ? bottom - 3 : top, VIEW.width, 3);
  }
}

function drawPitch(ctx) {
  const { left, top, right, bottom, width, height } = PITCH;
  // Mown stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grass : COLORS.grassAlt;
    ctx.fillRect(left + (i * width) / stripes, top, width / stripes + 1, height);
  }
  // A soft vignette so the eye lands in the middle.
  const vg = ctx.createRadialGradient(left + width / 2, top + height / 2, height * 0.3, left + width / 2, top + height / 2, width * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(left, top, width, height);

  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(left, top, width, height);
  ctx.beginPath();
  ctx.moveTo(left + width / 2, top);
  ctx.lineTo(left + width / 2, bottom);
  ctx.stroke();

  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(left + width / 2, PITCH.cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(left + width / 2, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Boxes and spots at both ends.
  for (const end of [0, 1]) {
    const x = end === 0 ? left : right;
    const dir = end === 0 ? 1 : -1;
    // Penalty area, goal area, spot and the D.
    ctx.strokeRect(end === 0 ? x : x - 168, PITCH.cy - 132, 168, 264);
    ctx.strokeRect(end === 0 ? x : x - 58, PITCH.cy - 72, 58, 144);
    const spotX = x + dir * 112;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH.cy, 62, end === 0 ? -Math.PI / 2.6 : Math.PI - Math.PI / 2.6, end === 0 ? Math.PI / 2.6 : Math.PI + Math.PI / 2.6);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [top, bottom]) {
      ctx.beginPath();
      ctx.arc(end === 0 ? left : right, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const top = PITCH.cy - GOAL.mouth / 2;
  const h = GOAL.mouth;
  for (const end of [0, 1]) {
    const x = end === 0 ? PITCH.left : PITCH.right;
    const dir = end === 0 ? -1 : 1;
    const backX = x + dir * GOAL.depth;
    // The net: a grid inside the goal.
    ctx.strokeStyle = COLORS.net;
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const ny = top + (i * h) / 8;
      ctx.beginPath();
      ctx.moveTo(x, ny);
      ctx.lineTo(backX, ny);
      ctx.stroke();
    }
    for (let i = 1; i < 5; i++) {
      const nx = x + (dir * GOAL.depth * i) / 4;
      ctx.beginPath();
      ctx.moveTo(nx, top);
      ctx.lineTo(nx, top + h);
      ctx.stroke();
    }
    // Posts and the back bar, heavy enough to read at thumbnail size.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(backX, top);
    ctx.moveTo(x, top + h);
    ctx.lineTo(backX, top + h);
    ctx.moveTo(backX, top);
    ctx.lineTo(backX, top + h);
    ctx.stroke();
  }
}

function drawPlayer(ctx, world, p) {
  const team = TEAMS[p.team];
  const r = p.isKeeper ? PLAY.keeperRadius : PLAY.playerRadius;
  const { x, y } = p.pos;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + r * 0.45, r * 0.95, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt with the shorts showing behind the facing.
  ctx.fillStyle = p.isKeeper ? team.keeper : team.shirt;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // A facing wedge in the trim colour.
  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, r + 3.5, Math.atan2(p.facing.y, p.facing.x) - 0.42, Math.atan2(p.facing.y, p.facing.x) + 0.42);
  ctx.closePath();
  ctx.fill();
  // Number, small and dark on the shirt.
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), x, y + 0.5);
  // The human's player wears a pulsing ring and an arrow.
  if (p === world.controlled) {
    const pulse = 3 + Math.sin(performance.now() / 160) * 2;
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 6 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.amber;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - r - 16);
    ctx.lineTo(x + 5, y - r - 16);
    ctx.lineTo(x, y - r - 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Trail.
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    const a = (i / b.trail.length) * 0.3;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 2 + (i / b.trail.length) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const lift = b.z * 0.22;
  // Shadow stays on the grass while the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(b.pos.x + 2, b.pos.y + 4, PLAY.ballRadius * (1 - lift * 0.02), PLAY.ballRadius * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = b.pos.x;
  const by = b.pos.y - lift;
  const r = PLAY.ballRadius * (1 + lift * 0.01);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Two dark patches so the ball reads while it spins fast.
  ctx.fillStyle = '#1e293b';
  const spin = performance.now() / 90;
  ctx.beginPath();
  ctx.arc(bx + Math.cos(spin) * r * 0.45, by + Math.sin(spin) * r * 0.45, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - Math.cos(spin) * r * 0.45, by - Math.sin(spin) * r * 0.45, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, world, t) {
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawStands(ctx, world, t);
  drawPitch(ctx);
  drawGoals(ctx);
  const ordered = [...world.players].sort((a, b) => a.pos.y - b.pos.y);
  for (const p of ordered) drawPlayer(ctx, world, p);
  drawBall(ctx, world);
  drawParticles(ctx, world);
  ctx.restore();
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(world.flash * 0.5).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
