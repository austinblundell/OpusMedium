// Central configuration — real NBA dimensions (in metres) for realism.
// 1 foot = 0.3048 m.

export const COURT = {
  LENGTH: 28.65,   // 94 ft baseline-to-baseline
  WIDTH: 15.24,    // 50 ft sideline-to-sideline
  LINE_W: 0.05,    // painted line width
  BORDER: 2.4,     // out-of-bounds apron
  CENTER_CIRCLE_R: 1.8,
  KEY_WIDTH: 4.88,        // 16 ft lane
  KEY_LENGTH: 5.79,       // 19 ft from baseline to FT line
  FT_CIRCLE_R: 1.8,
  THREE_RADIUS: 7.24,     // 23'9"
  THREE_CORNER: 6.70,     // 22 ft corners
  THREE_SIDE_X: 6.70,     // corner three straight section x
  RESTRICTED_R: 1.22,     // 4 ft restricted area
};

export const HOOP = {
  RIM_HEIGHT: 3.05,       // 10 ft
  RIM_RADIUS: 0.2286,     // 18 in diameter
  RIM_TUBE: 0.018,
  BOARD_W: 1.8288,        // 6 ft board
  BOARD_H: 1.0668,        // 3.5 ft
  BOARD_THICK: 0.05,
  BOARD_BOTTOM: 2.90,     // bottom edge height
  RIM_FROM_BOARD: 0.15,   // rim centre offset from backboard face
  NET_LENGTH: 0.45,
  NET_SEGMENTS: 12,
};

export const BALL = {
  RADIUS: 0.1197,         // 29.5" circumference
  MASS: 0.62,
  RESTITUTION: 0.78,      // bounciness
  FRICTION: 0.55,
  AIR_DRAG: 0.012,
};

export const PHYS = {
  GRAVITY: -9.81,
  SUBSTEPS: 4,
};

export const PLAYER = {
  HEIGHT: 1.98,           // 6'6"
  RADIUS: 0.34,
  WALK_SPEED: 4.6,
  SPRINT_SPEED: 7.4,
  ACCEL: 34,
  JUMP_V: 4.6,
  HAND_HEIGHT: 2.15,      // release point
};

export const GAME = {
  QUARTER_SECONDS: 720,   // 12 min (accelerated in play)
  CLOCK_SPEED: 8,         // game-seconds per real second
  SHOT_CLOCK: 24,
};

// Team / arena colours
export const COLORS = {
  homeJersey: 0xe8b13a,
  awayJersey: 0x2f6fd0,
  skin: 0x8a5a3c,
  floorLight: 0xd9a86a,
  floorDark: 0xc79256,
  paint: 0xc0472e,
  line: 0xf3f0e8,
  rim: 0xf05a1e,
  board: 0xffffff,
};
