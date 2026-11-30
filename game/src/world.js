// A hollow's block grid: seeded generation of two mirrored shelves (moss over loam over slate,
// with drift pockets, ember pools and eight shards), cell access, digging and placing, and the
// twist's settle step. Every loose block slides toward whichever gravity anchor the digger holds,
// so flipping the anchor sends a shelf's drift to the opposite ceiling.
import {
  AIR, BLOCKS, CORE, CRYSTAL, CRYSTALS, DRIFT, EMBER, FALL_EVERY, SHARD, SHARDS, SOIL, STONE,
  TURF, WORLD,
} from './config.js';

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = { cells, shards: [], surface: new Int16Array(w), fallClock: 0, anchor: 1 };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : CORE);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;
  const mirrorRow = (y) => h - 1 - y;

  /** Paint a cell and its twin on the opposite shelf, so the islands never stop matching. */
  function paintTwin(x, y, id, only) {
    for (const cy of [y, mirrorRow(y)]) {
      if (only && !only.includes(get(x, cy))) continue;
      set(x, cy, id);
    }
  }

  function generate() {
    cells.fill(AIR);
    state.shards.length = 0;
    state.fallClock = 0;
    state.anchor = 1;
    let ground = WORLD.surface;
    for (let x = 0; x < w; x += 1) {
      ground += Math.round((random() - 0.5) * 2.2);
      ground = Math.max(WORLD.surface - 3, Math.min(WORLD.surface + 3, ground));
      state.surface[x] = ground;
      const face = mirrorRow(ground);
      for (let d = 0; d < WORLD.thickness; d += 1) {
        const id = d === 0 ? TURF : d < 4 ? SOIL : STONE;
        set(x, ground + d, id);
        set(x, face - d, id);
      }
      set(x, h - 1, CORE);
      set(x, 0, CORE);
    }
    // Pockets of drift a few rows beneath each crust: the loose blocks the twist moves.
    for (let pocket = 0; pocket < 12; pocket += 1) {
      const cx = 4 + Math.floor(random() * (w - 8));
      const cy = state.surface[cx] + 4 + Math.floor(random() * 3);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) paintTwin(cx + dx, cy + dy, DRIFT, [STONE]);
      }
    }
    // Ember pools sunk into each shelf's deep stone: they are how a run ends.
    for (let pool = 0; pool < 5; pool += 1) {
      const cx = 5 + Math.floor(random() * (w - 10));
      for (let dx = -3; dx <= 3; dx += 1) {
        const x = Math.max(0, Math.min(w - 1, cx + dx));
        for (let dy = 0; dy < 2; dy += 1) paintTwin(x, state.surface[x] + WORLD.thickness - 2 + dy, EMBER);
      }
    }
    // The shards: four buried in the lower shelf, their twins overhead.
    for (let i = 0; i < SHARDS / 2; i += 1) {
      const x = Math.floor(((i + 0.5) / (SHARDS / 2)) * w + (random() - 0.5) * 7);
      const cx = Math.max(3, Math.min(w - 4, x));
      const y = state.surface[cx] + 6 + Math.floor(random() * 2);
      paintTwin(cx, y, SHARD);
      state.shards.push([cx, y], [cx, mirrorRow(y)]);
    }
    // Crystal ore: twelve tiles set in the deep stone, six on each shelf and never at the spawn.
    let crystals = 0;
    let tries = 0;
    while (crystals < CRYSTALS / 2 && tries < 500) {
      tries += 1;
      const cx = 4 + Math.floor(random() * (w - 8));
      const depth = 4 + Math.floor(random() * (WORLD.thickness - 4));
      const cy = state.surface[cx] + depth;
      if (Math.abs(cx - w / 2) < 6) continue;
      if (get(cx, cy) !== STONE || get(cx, mirrorRow(cy)) !== STONE) continue;
      paintTwin(cx, cy, CRYSTAL);
      crystals += 1;
    }
  }

  /** Dig one cell. Returns what was there (moss yields loam), or AIR if it cannot be dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (!inside(x, y) || BLOCKS[id].hard) return AIR;
    set(x, y, AIR);
    return id === TURF ? SOIL : id;
  }

  /** Place `id` in an empty cell touching a solid one; false when that is not allowed. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    const touches = solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1);
    if (!touches) return false;
    set(x, y, id);
    return true;
  }

  /**
   * The settle step: a loose block with air toward the anchor slides one tile that way. Ember is
   * never fallen into (drift rests on the pool), and the whole shelf moves as one per tick.
   */
  function settle(dt) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    const dir = state.anchor;
    let fell = 0;
    const ys = [];
    for (let y = 0; y < h; y += 1) ys.push(y);
    if (dir > 0) ys.reverse();
    for (const y of ys) {
      for (let x = 0; x < w; x += 1) {
        const id = get(x, y);
        if (!BLOCKS[id].loose) continue;
        const ty = y + dir;
        const to = get(x, ty);
        if (to !== AIR) continue;
        set(x, ty, id);
        set(x, y, AIR);
        fell += 1;
      }
    }
    return fell;
  }

  /** How many crystal ore tiles are still in the stone, both shelves together. */
  function countCrystals() {
    let count = 0;
    for (let i = 0; i < cells.length; i += 1) if (cells[i] === CRYSTAL) count += 1;
    return count;
  }

  /**
   * Grow one fresh crystal ore tile in stone well away from the spawn column, mirrored onto the
   * opposite shelf like the generated ore. Returns the new cell, or null when no stone cell fit.
   */
  function spawnCrystal() {
    for (let tries = 0; tries < 120; tries += 1) {
      const x = 4 + Math.floor(random() * (w - 8));
      const depth = 4 + Math.floor(random() * (WORLD.thickness - 4));
      const y = state.surface[x] + depth;
      if (Math.abs(x - w / 2) < 6) continue;
      if (get(x, y) !== STONE || get(x, mirrorRow(y)) !== STONE) continue;
      paintTwin(x, y, CRYSTAL);
      return { x, y };
    }
    return null;
  }

  /**
   * Tip `count` loose drift blocks out from under the ceiling shelf. Each one lands in open air one
   * row below the ceiling's face, so the settle step carries it down to whatever shelf the anchor
   * points at. Returns how many were actually dropped.
   */
  function dropDrift(count) {
    let dropped = 0;
    for (let i = 0; i < count; i += 1) {
      const x = 2 + Math.floor(random() * (w - 4));
      const y = shelfRow(x, -1) + 1;
      if (get(x, y) !== AIR) continue;
      set(x, y, DRIFT);
      dropped += 1;
    }
    return dropped;
  }

  /**
   * The face of the shelf the anchor points at, in column x, found by scanning outward from the
   * hollow's middle row so the world's own core border is never taken for an island.
   */
  function shelfRow(x, anchor) {
    const mid = Math.floor(h / 2);
    if (anchor > 0) {
      for (let y = mid; y < h; y += 1) if (solid(x, y)) return y;
    } else {
      for (let y = mid; y >= 0; y -= 1) if (solid(x, y)) return y;
    }
    return mid;
  }

  generate();
  return {
    state, get, set, solid, dig, place, settle, shelfRow, generate, width: w, height: h,
    countCrystals, spawnCrystal, dropDrift,
  };
}
