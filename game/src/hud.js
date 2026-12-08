// The furniture around the pitch: the scoreboard and clock, the stamina bar,
// the commentary line, the title card and the full-time panel.

import { VIEW, TEAMS, COLORS, PLAY, MATCH } from './config.js';
import { clockText } from './util.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function badge(ctx, team, x, y) {
  ctx.fillStyle = team.shirt;
  roundRect(ctx, x, y, 40, 24, 6);
  ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.short, x + 20, y + 12.5);
}

function drawScoreboard(ctx, world) {
  const w = 330;
  const x = VIEW.width / 2 - w / 2;
  const y = 22;
  ctx.fillStyle = 'rgba(8,14,26,0.88)';
  roundRect(ctx, x, y, w, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  badge(ctx, TEAMS[0], x + 14, y + 17);
  badge(ctx, TEAMS[1], x + w - 54, y + 17);

  ctx.fillStyle = COLORS.paper;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${world.score[0]}  -  ${world.score[1]}`, x + w / 2, y + 30);

  ctx.font = 'bold 13px ui-monospace, monospace';
  ctx.fillStyle = COLORS.amber;
  ctx.fillText(`${clockText(world.matchSeconds)}  ·  ${world.half === 1 ? '1ST' : '2ND'} HALF`, x + w / 2, y + 48);
}

function drawStamina(ctx, world) {
  const p = world.controlled;
  if (!p) return;
  const x = 24;
  const y = VIEW.height - 58;
  const w = 210;
  ctx.fillStyle = 'rgba(8,14,26,0.82)';
  roundRect(ctx, x, y, w, 34, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA · #${p.number} ${p.role.toUpperCase()}`, x + 10, y + 10);
  const barW = w - 20;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 10, y + 18, barW, 8, 4);
  ctx.fill();
  const share = Math.max(0, Math.min(1, p.stamina / 100));
  ctx.fillStyle = share > 0.5 ? '#4ade80' : share > 0.25 ? COLORS.amber : '#ef4444';
  roundRect(ctx, x + 10, y + 18, barW * share, 8, 4);
  ctx.fill();
}

function drawCommentary(ctx, world) {
  if (world.commentTimer <= 0 || !world.message) return;
  const alpha = Math.min(1, world.commentTimer / 0.4);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,14,26,0.82)';
  const w = 560;
  roundRect(ctx, VIEW.width / 2 - w / 2, VIEW.height - 64, w, 40, 10);
  ctx.fill();
  ctx.fillStyle = COLORS.paper;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, VIEW.width / 2, VIEW.height - 48);
  if (world.subMessage) {
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(world.subMessage, VIEW.width / 2, VIEW.height - 32);
  }
  ctx.globalAlpha = 1;
}

function drawControls(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('WASD move · SPACE pass · MOUSE/J shoot · SHIFT sprint · Q switch', VIEW.width - 18, VIEW.height - 12);
}

function drawGoalOverlay(ctx, world) {
  if (world.phase !== 'goal') return;
  const team = world.kickoffAfterGoal === 0 ? 1 : 0;
  const pop = Math.min(1, (MATCH.goalPause - world.goalTimer) * 4);
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${54 + pop * 10}px system-ui, sans-serif`;
  ctx.fillStyle = TEAMS[team].shirt;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 6;
  ctx.strokeText('GOAL!', VIEW.width / 2, 250);
  ctx.fillText('GOAL!', VIEW.width / 2, 250);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = COLORS.paper;
  ctx.fillText(`${TEAMS[team].name}   ${world.score[0]} - ${world.score[1]}`, VIEW.width / 2, 300);
  ctx.restore();
}

function drawTitle(ctx, world) {
  if (world.phase !== 'title') return;
  ctx.fillStyle = 'rgba(6,11,22,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.amber;
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillText('KAMPUNG CUP', VIEW.width / 2, 240);
  ctx.fillStyle = COLORS.paper;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Five-a-side street football', VIEW.width / 2, 296);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`${TEAMS[0].name}  vs  ${TEAMS[1].name}`, VIEW.width / 2, 340);
  const blink = Math.sin(performance.now() / 320) > -0.2;
  if (blink) {
    ctx.fillStyle = COLORS.paper;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO KICK OFF', VIEW.width / 2, 430);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('90 minutes · five a side · one street pitch', VIEW.width / 2, 476);
}

function drawFullTime(ctx, world) {
  if (world.phase !== 'fulltime') return;
  ctx.fillStyle = 'rgba(6,11,22,0.7)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.paper;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 260);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = COLORS.amber;
  ctx.fillText(`${world.score[0]}  -  ${world.score[1]}`, VIEW.width / 2, 340);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.paper;
  const [a, b] = world.score;
  ctx.fillText(`${TEAMS[0].short} ${a > b ? 'win' : a === b ? 'draw' : 'lose'} · ${TEAMS[1].short} ${b > a ? 'win' : b === a ? 'draw' : 'lose'}`, VIEW.width / 2, 392);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R for a rematch', VIEW.width / 2, 452);
}

function drawHalfTime(ctx, world) {
  if (world.phase !== 'halftime') return;
  ctx.fillStyle = 'rgba(6,11,22,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.paper;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('HALF TIME', VIEW.width / 2, VIEW.height / 2 - 16);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('Catch your breath, the second half is coming', VIEW.width / 2, VIEW.height / 2 + 26);
}

export function drawHud(ctx, world) {
  drawScoreboard(ctx, world);
  drawStamina(ctx, world);
  drawCommentary(ctx, world);
  drawControls(ctx);
  drawHalfTime(ctx, world);
  drawGoalOverlay(ctx, world);
  drawTitle(ctx, world);
  drawFullTime(ctx, world);
}
