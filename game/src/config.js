// Gobble's Great Escape — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. The turkey runs
// from the farmyard, through the barn, into the kitchen, and out the back
// door to freedom: 1200 metres, with the farmer chasing the whole way.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Metres of freedom: reach this distance and the turkey escapes. */
export const GOAL_METRES = 1200;

/** Pixels of scroll per metre of distance. */
export const PX_PER_METRE = 45;

export const TURKEY = {
  width: 64,
  height: 58,
  slideHeight: 34,
  minX: 170,
  maxX: 560,
  homeX: 300,
  moveSpeed: 420,
  gravity: 2600,
  jumpVelocity: -980,
  doubleJumpVelocity: -840,
  maxJumps: 2,
  invulnerable: 1.6,
};

/** The farmer's gap: 100 means far behind, 0 means he has caught the turkey. */
export const FARMER = {
  gapStart: 70,
  gapMax: 100,
  hitLoss: 28,
  hideGain: 12,
  cornGain: 3,
  regenPerSecond: 3.5,
  regenDelay: 2,
  catchDistance: 0,
};

export const LIVES = 3;

export const DASH = { speed: 1.55, seconds: 0.45, cooldown: 2.5 };

export const STAGES = [
  { name: 'Farmyard', from: 0, speed: 380, bonus: 0 },
  { name: 'The Barn', from: 400, speed: 435, bonus: 150 },
  { name: 'The Kitchen', from: 800, speed: 490, bonus: 150 },
];

export const PICKUP = {
  corn: { points: 10, size: 26 },
  feather: { points: 25, size: 30 },
  pie: { points: 50, size: 30 },
};

/** How many obstacles, pickups and falling knives can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  backdrop: '#241a12',
  skyTop: '#f7b733',
  skyMid: '#fc9d6d',
  skyLow: '#f78d5c',
  sun: '#fff3b0',
  cloud: '#fff6e0',
  hillFar: '#c98a4b',
  hillNear: '#a86f38',
  ground: '#7d5a2e',
  grass: '#5e8c3a',
  grassDark: '#4c7430',
  barn: '#a63a2a',
  barnRoof: '#7e2a1e',
  kitchenWall: '#e8d9b8',
  kitchenTile: '#b8452f',
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c94f38'],
  head: '#e8e0d0',
  beak: '#f2a541',
  wattle: '#e5534b',
  farmerShirt: '#b8452f',
  farmerOveralls: '#3a5a8c',
  farmerHat: '#e8c95a',
  farmerSkin: '#e8b98a',
  fence: '#8a6a42',
  hay: '#e8c95a',
  hayDark: '#c9a83c',
  pumpkin: '#e8722a',
  oven: '#5a5a66',
  ovenFire: '#ff9d2e',
  knifeBlade: '#d7dce4',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornHusk: '#5e8c3a',
  feather: '#ffd94d',
  pie: '#c98a4b',
  panel: '#2a1e14',
  panelEdge: '#e8a33c',
  text: '#fff6e0',
  muted: '#d8c49a',
  danger: '#ff5a4b',
  good: '#7ddb6a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobbles-great-escape.best';
