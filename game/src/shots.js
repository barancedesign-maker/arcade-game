// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// an autopilot that predicts where the ball will land, so the frame is what a
// short game really looks like — and the same seed always gives the same frame.
// The end scene uses an anti-pilot that dodges the ball, so all three lives are
// lost and the game-over screen is real too.

import { FIELD, PADDLE, STEP } from './config.js';
import { launchBall, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 14;
const ACTION_SECONDS = 30;
const END_LIMIT_SECONDS = 900;

/** Where the first live ball crosses the paddle line, walls only, bricks ignored. */
function predictLandingX(state) {
  const ball = state.balls.find((b) => !b.stuck);
  if (!ball) return FIELD.width / 2;
  let { x, y, vx, vy } = ball;
  if (vy <= 0) return x;
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 20; i += 1) {
    x += vx * dt;
    y += vy * dt;
    if (x < FIELD.wall) { x = FIELD.wall; vx = Math.abs(vx); }
    if (x > FIELD.width - FIELD.wall) { x = FIELD.width - FIELD.wall; vx = -Math.abs(vx); }
    if (y < FIELD.wall) { y = FIELD.wall; vy = Math.abs(vy); }
    if (y >= PADDLE.y) return x;
  }
  return x;
}

function toward(state, targetX) {
  const centre = state.paddle.x + state.paddle.width / 2;
  const diff = targetX - centre;
  return diff > 6 ? 1 : diff < -6 ? -1 : 0;
}

/** A decent club player: chase the landing spot, else shadow the ball. */
function pilotAxis(state) {
  const ball = state.balls.find((b) => !b.stuck) ?? state.balls[0];
  if (!ball) return 0;
  if (ball.stuck || ball.vy <= 0) return toward(state, ball.x);
  return toward(state, predictLandingX(state));
}

/** A player determined to lose: run away from wherever the ball will land. */
function antiPilotAxis(state) {
  const ball = state.balls.find((b) => !b.stuck) ?? state.balls[0];
  if (!ball) return 0;
  const landing = ball.vy > 0 ? predictLandingX(state) : ball.x;
  const centre = state.paddle.x + state.paddle.width / 2;
  return landing > centre ? -1 : 1;
}

function run(state, seconds, pilot) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.phase === 'serve') launchBall(state);
    stepWorld(state, pilot(state), STEP);
    if (state.phase === 'over') break;
  }
}

/** Stage `shot` in `state` and return the screen the renderer should show. */
export function stageShot(state, shot) {
  if (shot === 'play') {
    run(state, PLAY_SECONDS, pilotAxis);
    return SCREEN_PLAY;
  }
  if (shot === 'action') {
    run(state, ACTION_SECONDS, pilotAxis);
    return SCREEN_PLAY;
  }
  if (shot === 'end') {
    run(state, END_LIMIT_SECONDS, antiPilotAxis);
    return SCREEN_OVER;
  }
  return SCREEN_TITLE; // start: a fresh wall behind the title
}
