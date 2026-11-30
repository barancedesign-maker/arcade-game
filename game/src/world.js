// Prism Break — the world: paddle, balls, the brick wall, falling capsules and
// particles, advanced in fixed steps. Pure rules, no drawing: the renderer reads
// this state, and the screenshot scenes steer it with an autopilot.

import { BALL, BRICK, CAPSULE, FIELD, LIVES, PADDLE } from './config.js';

export const EVENT_BRICK = 'brick';
export const EVENT_PADDLE = 'paddle';
export const EVENT_WALL = 'wall';
export const EVENT_CAPSULE = 'capsule';
export const EVENT_LOSE = 'lose';
export const EVENT_LEVEL = 'level';
export const EVENT_OVER = 'over';

export const CAPSULE_KINDS = ['wide', 'multi', 'slow', 'life'];
/** Row colours, top row first: a prism fanned across the wall. */
export const ROW_COLORS = ['#ff5d8f', '#ff9f45', '#f9f871', '#51e6a8', '#4dc9ff', '#b78bff'];

const PATTERNS = ['wall', 'checker', 'columns', 'diamond', 'rain'];

export function createWorld(random) {
  const state = {
    random,
    paddle: { x: (FIELD.width - PADDLE.width) / 2, width: PADDLE.width, wideTimer: 0, vx: 0 },
    balls: [],
    bricks: [],
    capsules: [],
    particles: [],
    popups: [],
    score: 0,
    lives: LIVES,
    level: 1,
    combo: 0,
    bestCombo: 0,
    broken: 0,
    slowTimer: 0,
    shake: 0,
    phase: 'serve', // serve | play | over
    events: [],
  };
  buildLevel(state, 1);
  resetServe(state);
  return state;
}

/** Brick grid geometry for a column/row. */
export function brickRect(col, row) {
  const inner = FIELD.width - FIELD.wall * 2 - BRICK.gap * 2;
  const w = (inner - BRICK.gap * (BRICK.cols - 1)) / BRICK.cols;
  return {
    x: FIELD.wall + BRICK.gap + col * (w + BRICK.gap),
    y: BRICK.top + row * (BRICK.height + BRICK.gap),
    w,
    h: BRICK.height,
  };
}

function patternHas(pattern, col, row, rows) {
  const mid = (BRICK.cols - 1) / 2;
  switch (pattern) {
    case 'checker':
      return (col + row) % 2 === 0 || row === rows - 1;
    case 'columns':
      return col % 2 === 0 || row < 2;
    case 'diamond':
      return Math.abs(col - mid) + Math.abs(row - (rows - 1) / 2) <= rows - 1;
    case 'rain':
      return row === 0 || (col * 7 + row * 3) % 5 !== 0;
    default:
      return true;
  }
}

export function buildLevel(state, level) {
  const rows = Math.min(6, 4 + Math.ceil(level / 1));
  const pattern = PATTERNS[(level - 1) % PATTERNS.length];
  state.bricks = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < BRICK.cols; col += 1) {
      if (!patternHas(pattern, col, row, rows)) continue;
      const rect = brickRect(col, row);
      // From level 2 up, a few bricks are steel: two hits, double points.
      const steel = level >= 2 && state.random.chance(0.1 + level * 0.012);
      state.bricks.push({
        ...rect,
        row,
        hp: steel ? 2 : 1,
        steel,
        alive: true,
        color: ROW_COLORS[row % ROW_COLORS.length],
        points: (BRICK.rowPoints[row] ?? 10) * (steel ? 2 : 1),
      });
    }
  }
  state.capsules = [];
}

function ballSpeed(state) {
  return Math.min(BALL.maxSpeed, BALL.baseSpeed + (state.level - 1) * BALL.speedPerLevel);
}

function resetServe(state) {
  state.balls = [{
    x: state.paddle.x + state.paddle.width / 2,
    y: PADDLE.y - BALL.radius - 1,
    vx: 0,
    vy: 0,
    stuck: true,
  }];
  state.phase = 'serve';
  state.combo = 0;
}

export function launchBall(state) {
  for (const ball of state.balls) {
    if (!ball.stuck) continue;
    const angle = state.random.signed(0.5); // radians from vertical
    const speed = ballSpeed(state);
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    ball.stuck = false;
  }
  if (state.phase === 'serve') state.phase = 'play';
}

function emit(state, type) {
  state.events.push(type);
}

/** Drain the events queued since the last call (sounds, status line). */
export function takeEvents(state) {
  const out = state.events;
  state.events = [];
  return out;
}

function spawnParticles(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.random.range(0, Math.PI * 2);
    const v = state.random.range(speed * 0.3, speed);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 40,
      life: 0,
      maxLife: state.random.range(0.35, 0.8),
      color,
      size: state.random.range(2, 4.5),
    });
  }
}

function breakBrick(state, brick) {
  brick.alive = false;
  state.broken += 1;
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  const gained = brick.points + (state.combo - 1) * 2;
  state.score += gained;
  state.popups.push({ x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, text: `+${gained}`, life: 0, color: brick.color });
  spawnParticles(state, brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, 9, 190);
  state.shake = Math.min(6, state.shake + 1.6);
  emit(state, EVENT_BRICK);
  if (state.random.chance(CAPSULE.dropChance)) {
    state.capsules.push({
      x: brick.x + brick.w / 2 - CAPSULE.width / 2,
      y: brick.y + brick.h,
      kind: state.random.pick(CAPSULE_KINDS),
      vy: CAPSULE.fallSpeed,
    });
  }
}

function hitBrick(state, brick) {
  brick.hp -= 1;
  if (brick.hp > 0) {
    spawnParticles(state, brick.x + brick.w / 2, brick.y + brick.h / 2, '#cfd8e3', 4, 120);
    state.score += 5;
    return;
  }
  breakBrick(state, brick);
}

function applyCapsule(state, kind) {
  const paddle = state.paddle;
  if (kind === 'wide') {
    paddle.width = PADDLE.wideWidth;
    paddle.wideTimer = PADDLE.wideSeconds;
    paddle.x = Math.min(FIELD.width - FIELD.wall - paddle.width, Math.max(FIELD.wall, paddle.x - (PADDLE.wideWidth - PADDLE.width) / 2));
  } else if (kind === 'multi') {
    const source = state.balls.filter((b) => !b.stuck);
    const extra = [];
    for (const ball of source) {
      for (const tilt of [-0.45, 0.45]) {
        if (state.balls.length + extra.length >= 3) break;
        const speed = Math.hypot(ball.vx, ball.vy);
        const base = Math.atan2(ball.vy, ball.vx) + tilt;
        extra.push({ x: ball.x, y: ball.y, vx: Math.cos(base) * speed, vy: Math.sin(base) * speed, stuck: false });
      }
      if (state.balls.length + extra.length >= 3) break;
    }
    state.balls.push(...extra);
  } else if (kind === 'slow') {
    state.slowTimer = 8;
    for (const ball of state.balls) { ball.vx *= 0.68; ball.vy *= 0.68; }
  } else if (kind === 'life') {
    state.lives = Math.min(5, state.lives + 1);
  }
  state.score += 25;
  emit(state, EVENT_CAPSULE);
}

function bounceOffPaddle(state, ball) {
  const paddle = state.paddle;
  const rel = Math.max(-1, Math.min(1, (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2)));
  const speed = ballSpeed(state) * (state.slowTimer > 0 ? 0.68 : 1);
  const angle = rel * 1.05; // up to ~60 degrees from vertical
  ball.vx = Math.sin(angle) * speed;
  ball.vy = -Math.cos(angle) * speed;
  // English: a paddle still moving at the catch lends the ball some of its
  // sideways speed, so a skilled player can steer a rally, not just survive it.
  ball.vx += (paddle.vx ?? 0) * PADDLE.english;
  const spun = Math.hypot(ball.vx, ball.vy);
  if (spun > 0) { ball.vx = (ball.vx / spun) * speed; ball.vy = (ball.vy / spun) * speed; }
  ball.y = PADDLE.y - BALL.radius - 0.5;
  state.combo = 0;
  emit(state, EVENT_PADDLE);
}

function stepBall(state, ball, dt) {
  if (ball.stuck) {
    ball.x = state.paddle.x + state.paddle.width / 2;
    ball.y = PADDLE.y - BALL.radius - 1;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const r = BALL.radius;
  // Walls: left, right, top. The bottom is open — that is where balls are lost.
  if (ball.x < FIELD.wall + r) { ball.x = FIELD.wall + r; ball.vx = Math.abs(ball.vx); emit(state, EVENT_WALL); }
  if (ball.x > FIELD.width - FIELD.wall - r) { ball.x = FIELD.width - FIELD.wall - r; ball.vx = -Math.abs(ball.vx); emit(state, EVENT_WALL); }
  if (ball.y < FIELD.wall + r) { ball.y = FIELD.wall + r; ball.vy = Math.abs(ball.vy); emit(state, EVENT_WALL); }
  // Keep some vertical in the flight so a rally cannot flatten out.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0 && Math.abs(ball.vy) < speed * BALL.minVertical) {
    const sign = ball.vy < 0 ? -1 : 1;
    ball.vy = sign * speed * BALL.minVertical;
    ball.vx = Math.sign(ball.vx || 1) * Math.sqrt(speed * speed - ball.vy * ball.vy);
  }
  // Paddle.
  const paddle = state.paddle;
  if (ball.vy > 0 && ball.y + r >= PADDLE.y && ball.y - r <= PADDLE.y + PADDLE.height
      && ball.x >= paddle.x - r && ball.x <= paddle.x + paddle.width + r) {
    bounceOffPaddle(state, ball);
  }
  // Bricks: nearest overlap wins; bounce off the shallower axis.
  for (const brick of state.bricks) {
    if (!brick.alive) continue;
    const nearX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
    const nearY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
    const dx = ball.x - nearX;
    const dy = ball.y - nearY;
    if (dx * dx + dy * dy > r * r) continue;
    const overlapX = (brick.w / 2 + r) - Math.abs(ball.x - (brick.x + brick.w / 2));
    const overlapY = (brick.h / 2 + r) - Math.abs(ball.y - (brick.y + brick.h / 2));
    if (overlapX < overlapY) ball.vx = ball.x < brick.x + brick.w / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    else ball.vy = ball.y < brick.y + brick.h / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    hitBrick(state, brick);
    break;
  }
}

/** Advance the whole world by dt seconds. `axis` is the steering input, -1..1. */
export function stepWorld(state, axis, dt) {
  const paddle = state.paddle;
  paddle.vx = axis * PADDLE.speed;
  paddle.x += paddle.vx * dt;
  paddle.x = Math.max(FIELD.wall, Math.min(FIELD.width - FIELD.wall - paddle.width, paddle.x));
  if (paddle.wideTimer > 0) {
    paddle.wideTimer -= dt;
    if (paddle.wideTimer <= 0) paddle.width = PADDLE.width;
  }
  if (state.slowTimer > 0) state.slowTimer -= dt;
  state.shake = Math.max(0, state.shake - dt * 14);

  for (const ball of [...state.balls]) stepBall(state, ball, dt);

  // Balls that fell past the paddle are gone.
  state.balls = state.balls.filter((ball) => ball.y - BALL.radius <= FIELD.height + 20);
  if (state.phase === 'play' && state.balls.length === 0) {
    state.lives -= 1;
    emit(state, EVENT_LOSE);
    if (state.lives <= 0) {
      state.phase = 'over';
      emit(state, EVENT_OVER);
    } else {
      resetServe(state);
    }
    return;
  }

  // Capsules fall; the paddle catches, the floor swallows.
  for (const capsule of state.capsules) {
    capsule.y += capsule.vy * dt;
    if (capsule.y + CAPSULE.height >= PADDLE.y && capsule.y <= PADDLE.y + PADDLE.height
        && capsule.x + CAPSULE.width >= paddle.x && capsule.x <= paddle.x + paddle.width) {
      capsule.caught = true;
      spawnParticles(state, capsule.x + CAPSULE.width / 2, PADDLE.y, '#ffffff', 7, 130);
      applyCapsule(state, capsule.kind);
    }
  }
  state.capsules = state.capsules.filter((c) => !c.caught && c.y < FIELD.height);

  // Particles and score popups drift and fade.
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
  for (const pop of state.popups) {
    pop.life += dt;
    pop.y -= 34 * dt;
  }
  state.popups = state.popups.filter((pop) => pop.life < 0.9);

  // A cleared wall means the next level: faster ball, fresh pattern, bonus points.
  if (state.phase !== 'over' && state.bricks.every((b) => !b.alive)) {
    state.level += 1;
    state.score += 250;
    state.popups.push({ x: FIELD.width / 2, y: FIELD.height / 2 - 30, text: `LEVEL ${state.level} · +250`, life: 0, color: '#f9f871' });
    buildLevel(state, state.level);
    resetServe(state);
    emit(state, EVENT_LEVEL);
  }
}
