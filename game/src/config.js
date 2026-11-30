// Every tuning number of Hollowfall in one place: the hollow's dimensions, the block kinds, the
// digger's body, speed and reach, and which way its gravity anchor can point.
//
// A hollow is one world of two island shelves mirrored about its middle row: an ordinary island
// beneath the digger's feet and its upside-down twin overhead. Lengths are in tiles.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/**
 * The hollow, in tiles. The lower island's crust rolls around row `surface`, and each island is
 * `thickness` rows of stone: thin shelves with open air beyond them, so both read as floating.
 */
export const WORLD = { width: 104, height: 64, surface: 40, thickness: 9 };
/** How many shards a hollow hides: half on each shelf, so half need the ceiling to reach. */
export const SHARDS = 8;
/** Crystal ore tiles sunk in the stone: half on each shelf, counted separately from the shards. */
export const CRYSTALS = 12;
/** Loose drift slides one tile toward the gravity anchor every this many seconds. */
export const FALL_EVERY = 0.13;

/**
 * World events: one lands every 40 to 55 seconds of play, so a run always has a beat beyond the
 * shard hunt. A crystal bloom only grows while fewer than `crystalCap` ore tiles are left; a drift
 * storm drops `driftCount` loose blocks; an ember pulse is a five-second flare with no rules change.
 */
export const EVENTS = {
  minGap: 40,
  maxGap: 55,
  crystalCap: 12,
  driftCount: 3,
  pulseTime: 5,
  bannerTime: 6,
};

/**
 * The side quests' goals and what finishing one pays: every completed quest hands the digger six
 * more loam and six more slate, so a steady run keeps a build in stock.
 */
export const QUESTS = {
  digGoal: 20,
  crystalGoal: 6,
  flipGoal: 5,
  rewardSoil: 6,
  rewardStone: 6,
};

/** Gravity pulls the digger down (it stands on the lower shelf)… */
export const GRAVITY_DOWN = 1;
/** …or up (it stands on the mirrored shelf overhead) once the anchor is flipped. */
export const GRAVITY_UP = -1;

export const AIR = 0;
export const TURF = 1;
export const SOIL = 2;
export const STONE = 3;
export const DRIFT = 4;
export const SHARD = 5;
export const EMBER = 6;
export const CORE = 7;
export const CRYSTAL = 8;

/**
 * Each block kind: its name, its flat colour, whether it stops the digger, and whether it is loose
 * (drift slides toward whichever gravity anchor the digger holds).
 */
export const BLOCKS = [
  { name: 'Air', color: null, solid: false, loose: false, hard: true },
  { name: 'Moss', color: '#5fa269', solid: true, loose: false, hard: false },
  { name: 'Loam', color: '#8a6144', solid: true, loose: false, hard: false },
  { name: 'Slate', color: '#6c7484', solid: true, loose: false, hard: false },
  { name: 'Drift', color: '#d9c68c', solid: true, loose: true, hard: false },
  { name: 'Shard', color: '#59e6cf', solid: true, loose: false, hard: false },
  { name: 'Ember', color: '#f05a2a', solid: false, loose: false, hard: true },
  { name: 'Core', color: '#262b36', solid: true, loose: false, hard: true },
  { name: 'Crystal', color: '#3d7ec9', solid: true, loose: false, hard: false },
];

/** The blocks the digger may place, in hotbar order (keys 1 to 3). */
export const HOTBAR = [SOIL, STONE, DRIFT];

/** The digger's box, speed and reach: tiles, and tiles per second. */
export const PLAYER = { width: 0.8, height: 1.7, speed: 6.5, jump: 11, gravity: 30, reach: 5.5 };
/** A ground dash: a short burst at `speed`, then `cooldown` seconds before it may fire again. */
export const DASH = { cooldown: 2.5, speed: 14, time: 0.16 };
/** What the digger carries at the start of a run, by block id. */
export const START = { [SOIL]: 12, [STONE]: 8, [DRIFT]: 6 };
export const BEST_KEY = 'hollowfall-best-shards';

/** The anchor the digger holds, spelled the way the HUD shows it. */
export const ANCHOR_LABEL = { [GRAVITY_DOWN]: 'DOWN', [GRAVITY_UP]: 'UP' };

/** How fast the dash's trailing after-images fade, in seconds. */
export const DASH_TRAIL = 0.3;
