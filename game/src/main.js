// Prism Break — boot and the one loop: input is read every frame, the world
// advances in fixed steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Screens: title, play, paused, game over.
//
// ?seed=N fixes the brick layouts and capsule drops. ?shot=start|play|action|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, launchBall, stepWorld, takeEvents } from './world.js';
import { EVENT_BRICK, EVENT_CAPSULE, EVENT_LEVEL, EVENT_LOSE, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_LAUNCH, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const input = createInput(window);
const renderer = createRenderer(canvas);

let best = readBest();
let world = createWorld(createRandom(seed));
let screen = SCREEN_TITLE;
let elapsed = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(text) {
  if (status) status.textContent = text;
}

function describeEvents(events) {
  for (const event of events) {
    if (event === EVENT_BRICK) announce(`Brick broken. Score ${world.score}.`);
    else if (event === EVENT_CAPSULE) announce(`Power-up caught. Score ${world.score}.`);
    else if (event === EVENT_LOSE) announce(`Ball lost. ${world.lives} lives left.`);
    else if (event === EVENT_LEVEL) announce(`Level ${world.level}. Score ${world.score}.`);
    else if (event === EVENT_OVER) announce(`Game over. Final score ${world.score}.`);
  }
}

function restart(newSeed) {
  world = createWorld(createRandom(newSeed ?? Math.floor(Math.random() * 4294967296)));
  screen = SCREEN_PLAY;
  announce(`New game. Level 1. ${world.lives} lives.`);
}

// Walking away mid-rally should not cost a life: auto-pause when the tab hides.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === SCREEN_PLAY) {
    screen = SCREEN_PAUSED;
    announce('Paused.');
  }
});

canvas.addEventListener('pointermove', (event) => {
  input.setPointer(event.clientX);
});
canvas.addEventListener('pointerdown', (event) => {
  input.setPointer(event.clientX);
  if (screen === SCREEN_TITLE || screen === SCREEN_OVER) restart(seed);
  else if (screen === SCREEN_PLAY && world.phase === 'serve') launchBall(world);
});

function frame(now) {
  requestAnimationFrame(frame);
  const t = now / 1000;
  const dt = Math.min(MAX_FRAME, t - (frame.last ?? t));
  frame.last = t;
  elapsed = t;

  if (input.consume(ACTION_PAUSE)) {
    if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
  }
  if (screen === SCREEN_TITLE && (input.consume(ACTION_LAUNCH) || input.consume(ACTION_CONFIRM))) {
    screen = SCREEN_PLAY;
    announce('Level 1. Space to launch the ball.');
  } else if (screen === SCREEN_OVER && (input.consume(ACTION_LAUNCH) || input.consume(ACTION_CONFIRM))) {
    restart();
  } else if (screen === SCREEN_PLAY) {
    if (input.consume(ACTION_LAUNCH) && world.phase === 'serve') launchBall(world);
    // Pointer steering: if the pointer has moved, glide the paddle toward it.
    let axis = input.axis();
    const pointer = input.pointer();
    if (pointer !== null && axis === 0) {
      const target = renderer.toFieldX(pointer) - world.paddle.width / 2;
      const diff = target - world.paddle.x;
      axis = diff > 4 ? 1 : diff < -4 ? -1 : 0;
      // Snap the last few units so the paddle settles under the pointer.
      if (Math.abs(diff) <= 4) world.paddle.x += diff * 0.5;
    }
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(STEP, remaining);
      stepWorld(world, axis, step);
      remaining -= step;
      if (world.phase === 'over') break;
    }
    describeEvents(takeEvents(world));
    if (world.score > best) { best = world.score; saveBest(best); }
    if (world.phase === 'over') screen = SCREEN_OVER;
  }
  renderer.draw(world, screen, best, elapsed);
}

if (shot) {
  screen = stageShot(world, shot);
  renderer.draw(world, screen, best, 1.25);
  renderer.draw(world, screen, best, 1.25);
  window.__shotReady = true;
  announce(`Prism Break screenshot scene: ${shot}. Score ${world.score}.`);
} else {
  requestAnimationFrame(frame);
}
