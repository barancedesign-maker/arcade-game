// Prism Break — the renderer: paints the world on the canvas with a neon glow,
// and draws the title, pause and game-over screens over it. The canvas is scaled
// to the window; the field is letterboxed inside it and shaken a touch when a
// brick breaks.

import { BALL, BRICK, CAPSULE, FIELD, PADDLE } from './config.js';
import { ROW_COLORS } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CAPSULE_STYLE = {
  wide: { label: 'W', color: '#4dc9ff' },
  multi: { label: '3', color: '#f9f871' },
  slow: { label: 'S', color: '#51e6a8' },
  life: { label: '+', color: '#ff5d8f' },
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, ox: 0, oy: 0, w: 0, h: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    view = { scale: scale * dpr, ox: (w * dpr - FIELD.width * scale * dpr) / 2, oy: (h * dpr - FIELD.height * scale * dpr) / 2, w: w * dpr, h: h * dpr };
  }
  window.addEventListener('resize', resize);
  resize();

  function fieldToClient(x) {
    return view.ox + (x * view.scale);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground(t) {
    ctx.fillStyle = '#0b0e1a';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    // faint starfield grid, drifting very slowly
    ctx.fillStyle = '#10142a';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.strokeStyle = 'rgba(90,110,200,0.10)';
    ctx.lineWidth = 1;
    const grid = 48;
    const off = (t * 6) % grid;
    ctx.beginPath();
    for (let x = -grid + off; x < FIELD.width; x += grid) { ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.height); }
    for (let y = 0; y < FIELD.height; y += grid) { ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); }
    ctx.stroke();
    ctx.restore();
  }

  function drawWalls() {
    ctx.fillStyle = '#2a3358';
    ctx.fillRect(0, 0, FIELD.wall, FIELD.height);
    ctx.fillRect(FIELD.width - FIELD.wall, 0, FIELD.wall, FIELD.height);
    ctx.fillRect(0, 0, FIELD.width, FIELD.wall);
    ctx.fillStyle = 'rgba(120,160,255,0.5)';
    ctx.fillRect(FIELD.wall - 2, 0, 2, FIELD.height);
    ctx.fillRect(FIELD.width - FIELD.wall, 0, 2, FIELD.height);
    ctx.fillRect(0, FIELD.wall - 2, FIELD.width, 2);
  }

  function drawBricks(state) {
    for (const brick of state.bricks) {
      if (!brick.alive) continue;
      ctx.save();
      ctx.shadowColor = brick.color;
      ctx.shadowBlur = brick.steel ? 0 : 12;
      ctx.fillStyle = brick.color;
      roundRect(brick.x, brick.y, brick.w, brick.h, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      roundRect(brick.x + 3, brick.y + 3, brick.w - 6, 6, 3);
      ctx.fill();
      if (brick.steel) {
        ctx.strokeStyle = brick.hp === 2 ? '#e8eef7' : '#7d8aa5';
        ctx.lineWidth = 2.5;
        roundRect(brick.x + 1.5, brick.y + 1.5, brick.w - 3, brick.h - 3, 4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPaddle(state) {
    const p = state.paddle;
    ctx.save();
    ctx.shadowColor = '#6ee7ff';
    ctx.shadowBlur = 16;
    const grad = ctx.createLinearGradient(p.x, 0, p.x + p.width, 0);
    grad.addColorStop(0, '#37b6ff');
    grad.addColorStop(0.5, '#a5f3ff');
    grad.addColorStop(1, '#37b6ff');
    ctx.fillStyle = grad;
    roundRect(p.x, PADDLE.y, p.width, PADDLE.height, 7);
    ctx.fill();
    ctx.restore();
    if (p.wideTimer > 0) {
      ctx.fillStyle = 'rgba(165,243,255,0.75)';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`WIDE ${Math.ceil(p.wideTimer)}`, p.x + p.width / 2, PADDLE.y + 30);
    }
  }

  function drawBalls(state) {
    for (const ball of state.balls) {
      // A short comet streak opposite the velocity, so speed reads at a glance.
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 1) {
        const tail = Math.min(46, speed * 0.09);
        const ux = ball.vx / speed;
        const uy = ball.vy / speed;
        const grad = ctx.createLinearGradient(ball.x, ball.y, ball.x - ux * tail, ball.y - uy * tail);
        grad.addColorStop(0, 'rgba(255,255,255,0.55)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = BALL.radius * 1.15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ball.x, ball.y);
        ctx.lineTo(ball.x - ux * tail, ball.y - uy * tail);
        ctx.stroke();
      }
      ctx.save();
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 15;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawCapsules(state) {
    for (const capsule of state.capsules) {
      const style = CAPSULE_STYLE[capsule.kind];
      ctx.save();
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#141a30';
      roundRect(capsule.x, capsule.y, CAPSULE.width, CAPSULE.height, 8);
      ctx.fill();
      ctx.strokeStyle = style.color;
      ctx.lineWidth = 2;
      roundRect(capsule.x + 1, capsule.y + 1, CAPSULE.width - 2, CAPSULE.height - 2, 7);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = style.color;
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.label, capsule.x + CAPSULE.width / 2, capsule.y + CAPSULE.height / 2 + 0.5);
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const a = 1 - p.life / p.maxLife;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, 1 - pop.life / 0.9);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best) {
    ctx.fillStyle = '#e8ecf8';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${state.score}`, FIELD.wall + 10, 38);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fb4ff';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`LEVEL ${state.level}`, FIELD.width / 2, 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8ecf8';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width - FIELD.wall - 10, 38);
    // lives as little paddles
    for (let i = 0; i < state.lives; i += 1) {
      ctx.fillStyle = '#6ee7ff';
      roundRect(FIELD.wall + 12 + i * 34, 52, 26, 6, 3);
      ctx.fill();
    }
    if (state.combo >= 3) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f9f871';
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 60);
    }
    if (state.slowTimer > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#51e6a8';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(`SLOW ${Math.ceil(state.slowTimer)}s`, FIELD.width - FIELD.wall - 12, 60);
    }
  }

  function veil(alpha) {
    ctx.fillStyle = `rgba(5,7,16,${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function centred(text, y, font, color) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, FIELD.width / 2, y);
  }

  function drawTitle(state, t) {
    veil(0.45);
    // The word PRISM in the wall's own colours, letter by letter.
    const word = 'PRISM';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 92px system-ui, sans-serif';
    const total = ctx.measureText(`${word} BREAK`).width;
    let x = FIELD.width / 2 - total / 2;
    for (let i = 0; i < word.length; i += 1) {
      const ch = word[i];
      const w = ctx.measureText(ch).width;
      ctx.fillStyle = ROW_COLORS[i % ROW_COLORS.length];
      ctx.shadowColor = ROW_COLORS[i % ROW_COLORS.length];
      ctx.shadowBlur = 22;
      ctx.fillText(ch, x + w / 2, 218 + Math.sin(t * 2 + i * 0.7) * 5);
      x += w;
    }
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#e8ecf8';
    ctx.shadowColor = '#6ee7ff';
    const rest = ' BREAK';
    const rw = ctx.measureText(rest).width;
    ctx.fillText(rest, x + rw / 2, 218);
    ctx.restore();
    centred('Bounce the ball. Shatter the prism wall. Catch the capsules.', 292, '500 19px system-ui, sans-serif', '#b9c6ee');
    centred('← → or A / D to steer · SPACE to launch · P to pause', 330, '500 16px system-ui, sans-serif', '#8fa0cf');
    const pulse = 0.65 + 0.35 * Math.sin(t * 3.2);
    ctx.globalAlpha = pulse;
    centred('PRESS SPACE TO START', 420, '700 24px system-ui, sans-serif', '#f9f871');
    ctx.globalAlpha = 1;
    centred('W wide paddle · 3 triple balls · S slow motion · + extra life', 486, '500 15px system-ui, sans-serif', '#8fa0cf');
    void state;
  }

  function drawPaused() {
    veil(0.55);
    centred('PAUSED', 300, '800 54px system-ui, sans-serif', '#e8ecf8');
    centred('Press P to keep playing', 356, '500 18px system-ui, sans-serif', '#b9c6ee');
  }

  function drawOver(state, best) {
    veil(0.62);
    centred('GAME OVER', 236, '800 64px system-ui, sans-serif', '#ff5d8f');
    centred(`SCORE ${state.score}`, 312, '700 30px system-ui, sans-serif', '#e8ecf8');
    centred(`Best ${Math.max(best, state.score)} · Level ${state.level} · ${state.broken} bricks · Best combo x${state.bestCombo}`, 352, '500 17px system-ui, sans-serif', '#b9c6ee');
    centred('PRESS SPACE TO PLAY AGAIN', 428, '700 22px system-ui, sans-serif', '#f9f871');
  }

  function drawServeHint(state) {
    if (state.phase !== 'serve') return;
    centred('SPACE TO LAUNCH', PADDLE.y - 56, '700 17px system-ui, sans-serif', '#e8ecf8');
  }

  return {
    /** Client-pixel x of a field x, for pointer steering. */
    toFieldX(clientX) {
      const rect = canvas.getBoundingClientRect();
      return ((clientX - rect.left) * (canvas.width / rect.width) - view.ox) / view.scale;
    },
    draw(state, screen, best, t) {
      drawBackground(t);
      ctx.save();
      const sx = state.shake > 0 ? (Math.sin(t * 90) * state.shake) : 0;
      const sy = state.shake > 0 ? (Math.cos(t * 83) * state.shake * 0.6) : 0;
      ctx.translate(view.ox + sx * view.scale / 10, view.oy + sy * view.scale / 10);
      ctx.scale(view.scale, view.scale);
      drawWalls();
      drawBricks(state);
      drawCapsules(state);
      drawPaddle(state);
      drawBalls(state);
      drawParticles(state);
      drawPopups(state);
      drawHud(state, best);
      if (screen === SCREEN_TITLE) drawTitle(state, t);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
      else drawServeHint(state);
      ctx.restore();
    },
  };
}
