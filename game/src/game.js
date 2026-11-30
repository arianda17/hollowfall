// A run's rules: the hollow, the digger and its gravity anchor, the blocks carried, the shards
// brought up, the clock, and the two ways a run ends (all eight shards up, or the digger in ember).
// Each step settles the twist's loose blocks, moves the body and performs the mouse's dig or place;
// flipping the anchor turns the world's gravity over.
import {
  AIR, BLOCKS, CRYSTAL, CRYSTALS, DRIFT, HOTBAR, SHARD, SHARDS, SOIL, START, STONE, TILE, VIEW,
} from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createEvents } from './events.js';
import { createQuests } from './quests.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const START_CARRIED = () => ({ [SOIL]: START[SOIL], [STONE]: START[STONE], [DRIFT]: START[DRIFT] });

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const events = createEvents(random, world);
  const quests = createQuests();
  // The main loop hangs its sounds here; the rules stay free of audio and of the DOM.
  const hooks = { event: null, quest: null };
  const run = {
    mode: MODE_TITLE, time: 0, shards: 0, crystals: 0, slot: 0, carried: START_CARRIED(), dug: 0, placed: 0, flips: 0, message: '',
  };
  const camera = { x: 0, y: 0 };
  let anchor = 1;

  function reset() {
    world.generate();
    anchor = 1;
    world.state.anchor = anchor;
    player.spawn(Math.floor(world.width / 2), anchor);
    Object.assign(run, {
      time: 0, shards: 0, crystals: 0, slot: 0, carried: START_CARRIED(), dug: 0, placed: 0, flips: 0, message: '',
    });
    events.reset();
    quests.reset();
    follow(1);
  }

  /** Reverse the world's gravity: digger and loose blocks swap floor and ceiling. */
  function flip() {
    anchor = -anchor;
    world.state.anchor = anchor;
    player.body.vy = 0;
    player.body.onGround = false;
    run.flips += 1;
    quests.trackFlip();
    run.message = anchor > 0 ? 'Gravity swings down' : 'Gravity swings up';
  }

  /** Ease the camera toward the digger, held inside the hollow. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + 0.4) * TILE - VIEW.width / 2;
    const ty = (b.y + 0.8) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** The cell under a point on the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    quests.trackDig(run);
    if (id === SHARD) {
      run.shards += 1;
      run.message = run.shards === SHARDS ? 'That is the last shard!' : `Shard ${run.shards} of ${SHARDS}`;
      if (run.shards === SHARDS) run.mode = MODE_WON;
      return true;
    }
    if (id === CRYSTAL) {
      run.crystals += 1;
      quests.trackCrystal();
      run.message = `Crystal found (${run.crystals}/${CRYSTALS})`;
      return true;
    }
    if (id in run.carried) run.carried[id] += 1;
    return true;
  }

  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if (run.carried[id] <= 0 || !player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    return true;
  }

  /** One step of play. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    world.settle(dt);
    const event = events.update(dt, run);
    if (event && hooks.event) hooks.event(event);
    if (player.update(dt, controls.move, controls.jump, controls.dash, anchor)) {
      run.mode = MODE_LOST;
      run.message = 'Swallowed by the ember';
    }
    if (controls.flip) flip();
    if (controls.slot >= 0) run.slot = controls.slot;
    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig) digAt(cell.x, cell.y);
    if (controls.place) placeAt(cell.x, cell.y);
    const finished = quests.checkCompletions(run);
    if (finished.length && hooks.quest) hooks.quest(finished);
    follow(0.12);
  }

  reset();
  return {
    world, player, run, camera, events, quests, hooks, reset, flip, step, follow, cellAt, digAt, placeAt,
    questList: () => quests.list(),
    anchorOf: () => anchor,
    blockName: (id) => BLOCKS[id].name,
  };
}
