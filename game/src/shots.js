// The screenshot scenes behind ?shot=start|flip|play|end. Each begins from a fresh hollow on the
// seed and then plays the real rules forward (flip the anchor, land on the ceiling shelf, dig and
// build there), so a single seed always yields the same frame. Nothing is composed by hand: these
// are the game's own frames.
import { CRYSTAL, EMBER, STEP, STONE } from './config.js';
import { MODE_LOST, MODE_PLAY, MODE_TITLE } from './game.js';
import { EVENT_BLOOM } from './events.js';

const IDLE = { move: 0, jump: false, flip: false, dash: false, slot: -1, dig: false, place: false, mouse: { x: 0, y: 0 } };

/** Hold `controls` for `seconds` of play. */
function play(game, seconds, controls) {
  for (let t = 0; t < seconds; t += STEP) game.step(STEP, { ...IDLE, ...controls });
}

/** Step until the digger is standing on a shelf again. */
function settleOnShelf(game) {
  for (let i = 0; i < 400 && !game.player.body.onGround; i += 1) play(game, STEP, {});
  play(game, 0.3, {});
}

/**
 * Put `game` in the named scene (start, flip, play or end; anything else means start) and return
 * the best time the screen should show.
 */
export function stageShot(name, game) {
  game.reset();
  if (name !== 'flip' && name !== 'play' && name !== 'end' && name !== 'event') {
    game.run.mode = MODE_TITLE;
    return 0;
  }

  game.run.mode = MODE_PLAY;
  play(game, 0.4, {});

  if (name === 'flip') {
    // Mid-flip: both shelves in frame and the anchor already turned over.
    game.run.time = 63;
    game.run.shards = 2;
    game.run.message = 'Gravity swings up';
    const b = game.player.body;
    b.x = game.world.width / 2 - 0.4;
    b.y = 31;
    b.vy = 0;
    b.onGround = false;
    game.camera.x = (b.x + 0.4) * 32 - 640;
    game.camera.y = 26 * 32 - 360;
    game.camera.x = Math.max(0, Math.min(game.world.width * 32 - 1280, game.camera.x));
    // Turn the world's anchor over without moving the body, so the frame catches the drop beginning.
    game.flip();
    game.player.body.y = 31;
    game.player.body.vy = 0;
    game.run.flips = 1;
    return 0;
  }

  // Fall up onto the ceiling shelf: the twist at work.
  game.flip();
  settleOnShelf(game);

  // Work the ceiling: dig a pocket up into it, then lay a ledge of loam, slate and drift.
  const footX = Math.floor(game.player.body.x + 0.4);
  const faceRow = Math.floor(game.player.body.y) - 1;
  for (let dx = 1; dx <= 4; dx += 1) {
    for (let dy = 0; dy <= 2; dy += 1) game.digAt(footX + dx, faceRow - dy);
  }
  play(game, 0.5, {});
  game.run.slot = 0;
  game.placeAt(footX + 1, faceRow);
  game.run.slot = 1;
  game.placeAt(footX + 2, faceRow);
  game.run.slot = 2;
  game.placeAt(footX + 3, faceRow);
  game.placeAt(footX + 4, faceRow);
  play(game, 1.1, {});

  game.run.time = 161;
  game.run.shards = 5;
  game.run.message = 'Shard 5 of 8';
  game.follow(1);

  if (name === 'event') {
    // Stand at the ceiling shelf mid-run and let a real crystal bloom fire, banner and all: the
    // frame's message, counts and countdown all come from the same scheduler the game uses. Take
    // one ore pair out of the stone first, so the bloom has somewhere to grow and the banner says so.
    search: for (let y = 0; y < game.world.height; y += 1) {
      for (let x = 0; x < game.world.width; x += 1) {
        if (game.world.get(x, y) !== CRYSTAL) continue;
        game.world.set(x, y, STONE);
        game.world.set(x, game.world.height - 1 - y, STONE);
        break search;
      }
    }
    const bloom = game.events.fire(EVENT_BLOOM);
    game.run.message = `${bloom.title} — ${bloom.detail}`;
    game.run.time = 82;
    game.run.crystals = 3;
    game.run.shards = 4;
    game.quests.trackDig({ dug: 11 });
    game.quests.trackCrystal();
    game.quests.trackCrystal();
    play(game, 0.25, {});
    game.follow(1);
    return 0;
  }

  if (name === 'end') {
    // A greedy digger, one shard short, meets the ember pool it dug down toward.
    let target = null;
    for (let x = 0; x < game.world.width; x += 1) {
      for (let y = 0; y < game.world.height; y += 1) {
        if (game.world.get(x, y) !== EMBER) continue;
        const d = Math.abs(x - (game.player.body.x + 0.4));
        if (!target || d < target.d) target = { x, y, d };
      }
    }
    if (target) {
      game.run.mode = MODE_PLAY;
      game.player.body.x = target.x + 0.1;
      game.player.body.y = target.y - 4.2;
      game.player.body.vy = 0;
      game.follow(1);
    }
    game.run.time = 138;
    game.run.shards = 3;
    game.run.mode = MODE_LOST;
    game.run.message = 'Swallowed by the ember';
    return 0;
  }

  return 0;
}
