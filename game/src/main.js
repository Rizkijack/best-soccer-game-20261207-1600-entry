// Boot and the game loop: wire the canvas, read the player, run a tick of the
// match, and draw it. The human steers one player; the rest are the AI's.

import { VIEW, PLAY, TEAMS } from './config.js';
import { norm, clockText } from './util.js';
import { attachInput, input } from './input.js';
import { ensureAudio, sfx } from './audio.js';
import { makeWorld, placeKickoff, selectControlled } from './entities.js';
import { updateAI, bestPassTarget, passVector } from './ai.js';
import { stepPlayers, stepBall, stepPossession } from './physics.js';
import { startMatch, registerGoal, updateMatch } from './match.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('pitch');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

attachInput(canvas);
window.addEventListener('keydown', ensureAudio, { once: true });
window.addEventListener('pointerdown', ensureAudio, { once: true });

const world = makeWorld();
let last = performance.now();

// ---- the human's two buttons -------------------------------------------------

function doPass(p) {
  if (world.ball.owner !== p) return;
  const mate = bestPassTarget(world, p);
  if (!mate) return;
  world.ball.owner = null;
  world.ball.vel = passVector(p, mate);
  world.ball.cooldown = 0.12;
  world.ball.lastTouch = p.team;
  world.stats.passes[p.team] += 1;
  sfx.pass();
}

function doShot(p, power) {
  if (world.ball.owner !== p) return;
  const aim = norm(input.mouse.x - p.pos.x, input.mouse.y - p.pos.y);
  const dir = aim.x || aim.y ? aim : p.facing;
  world.ball.owner = null;
  world.ball.vel = { x: dir.x * PLAY.shotSpeed * power, y: dir.y * PLAY.shotSpeed * power };
  world.ball.vz = 300 * power;
  world.ball.cooldown = 0.12;
  world.ball.lastTouch = p.team;
  world.stats.shots[p.team] += 1;
  sfx.kick(power);
}

function cycleControl() {
  const outfield = world.players
    .filter((p) => p.team === 0 && !p.isKeeper)
    .sort((a, b) => Math.hypot(a.pos.x - world.ball.pos.x, a.pos.y - world.ball.pos.y) - Math.hypot(b.pos.x - world.ball.pos.x, b.pos.y - world.ball.pos.y));
  const i = outfield.indexOf(world.controlled);
  world.controlled = outfield[(i + 1) % outfield.length];
  world.switchLock = 1.4;
}

function humanActions(dt) {
  if (world.switchLock > 0) world.switchLock -= dt;
  else selectControlled(world);
  const p = world.controlled;
  if (!p) return;

  const stick = input.axis();
  const sprint = (input.held('ShiftLeft') || input.held('ShiftRight')) && p.stamina > PLAY.staminaFloor;
  const speed = sprint ? PLAY.sprint : PLAY.walk;
  p.desired = { x: stick.x * speed, y: stick.y * speed };
  if ((stick.x || stick.y) && sprint) p.stamina = Math.max(0, p.stamina - PLAY.staminaDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PLAY.staminaRegen * dt);

  // Standing still, the mouse aims you; running, you face where you run.
  if (Math.hypot(p.vel.x, p.vel.y) < 40) {
    const aim = norm(input.mouse.x - p.pos.x, input.mouse.y - p.pos.y);
    if (aim.x || aim.y) p.facing = aim;
  }

  if (input.take('KeyQ')) cycleControl();
  if (input.take('Space')) doPass(p);

  const clicked = input.mouse.click;
  const pressedJ = input.take('KeyJ');
  if (clicked || pressedJ) {
    const held = clicked ? Math.min(1, (performance.now() - input.mouse.downSince) / 1000 / PLAY.maxShotCharge) : 0.7;
    doShot(p, 0.55 + 0.45 * held);
  }
}

// ---- one tick of the world ---------------------------------------------------

function tick(dt) {
  if (world.frozen) return;

  if (world.phase === 'title') {
    if (input.take('Enter') || input.take('NumpadEnter')) startMatch(world);
    return;
  }
  if (world.phase === 'fulltime') {
    if (input.take('KeyR')) startMatch(world);
    return;
  }
  if (world.phase !== 'play') {
    updateMatch(world, dt);
    return;
  }

  humanActions(dt);
  updateAI(world, dt);
  stepPlayers(world, dt);
  const goal = stepBall(world, dt);
  stepPossession(world, dt);
  if (goal !== null) registerGoal(world, goal);
  updateMatch(world, dt);
}

// ---- drawing -----------------------------------------------------------------

function render(t) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawWorld(ctx, world, t);
  drawHud(ctx, world);
  if (statusLine) {
    statusLine.textContent = `${TEAMS[0].short} ${world.score[0]} to ${world.score[1]} ${TEAMS[1].short}, ${clockText(world.matchSeconds)}, ${world.phase}`;
  }
}

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  tick(dt);
  render(now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}

// A screenshot scene, when the URL asks for one; otherwise the title screen.
const params = new URLSearchParams(window.location.search);
if (!applyShot(world, params)) {
  world.phase = 'title';
  placeKickoff(world, 0);
}
// Paint once before the first animation frame: a headless capture that fires
// at the load event then still sees the game, not an empty canvas.
render(0);
requestAnimationFrame(frame);
