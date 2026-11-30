// Prism Break — shared constants: the play field, the paddle, the ball and the brick wall.
// Everything is in field units; the renderer scales the field to the canvas.

export const FIELD = {
  width: 960,
  height: 640,
  wall: 12, // thickness of the side and top walls
};

export const PADDLE = {
  width: 118,
  height: 14,
  y: FIELD.height - 42,
  speed: 560, // field units per second at full tilt
  wideWidth: 168, // while the wide power-up lasts
  wideSeconds: 12,
  english: 0.32, // fraction of the paddle's own velocity a moving paddle adds to the ball
};

export const BALL = {
  radius: 8,
  baseSpeed: 380, // at level 1
  speedPerLevel: 26, // added per cleared level
  maxSpeed: 640,
  minVertical: 0.22, // |vy| fraction of speed, so rallies never go flat
};

export const BRICK = {
  cols: 10,
  gap: 6,
  top: 84,
  height: 22,
  // points for a brick in row r (top row first): the top of the wall pays most
  rowPoints: [50, 40, 30, 20, 10],
};

export const CAPSULE = {
  width: 34,
  height: 15,
  fallSpeed: 150,
  dropChance: 0.22, // chance a broken brick drops a capsule
};

export const LIVES = 3;
export const STEP = 1 / 120; // physics step, seconds (two per 60 fps frame)
export const BEST_KEY = 'prism-break-best';
