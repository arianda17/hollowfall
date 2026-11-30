// Headless smoke test of Hollowfall's rules with no DOM at all: the two shelves, the gravity flip,
// the drift settle step, digging a shard, placing a block, the ember ending, the timed world events
// and the side quests' pay-outs. The old checks print what they see; the newer ones assert, and the
// process exits non-zero if any assertion fails.
import { createRandom } from '../game/src/random.js';
import { createGame, MODE_PLAY, MODE_WON } from '../game/src/game.js';
import { AIR, CRYSTAL, DRIFT, QUESTS, SOIL, STONE } from '../game/src/config.js';
import { QUEST_DIG } from '../game/src/quests.js';

const IDLE = { move: 0, jump: false, flip: false, slot: -1, dig: false, place: false, mouse: { x: 0, y: 0 } };
const step = (game, n, extra = {}) => {
  for (let i = 0; i < n; i += 1) game.step(1 / 60, { ...IDLE, ...extra });
};

const failures = [];
function check(ok, label, detail = '') {
  if (ok) console.log(`ok   ${label}${detail ? ` (${detail})` : ''}`);
  else {
    failures.push(label);
    console.log(`FAIL ${label}${detail ? ` (${detail})` : ''}`);
  }
  return ok;
}

const game = createGame(createRandom(7));
game.run.mode = MODE_PLAY;
step(game, 30);
const w = game.world;
console.log('world', w.width, w.height, 'spawn', game.player.body.x.toFixed(2), game.player.body.y.toFixed(2), 'onGround', game.player.body.onGround);

// Two mirrored shelves.
const cols = [10, 30, 52, 80];
for (const x of cols) {
  const down = w.shelfRow(x, 1);
  const up = w.shelfRow(x, -1);
  console.log('col', x, 'lower shelf row', down, 'ceiling shelf row', up, 'gap', up - down);
}

// Shards on both shelves.
const shards = w.state.shards;
console.log('shards', shards.length, shards.map(([x, y]) => `${x},${y}`).join(' '));

// Flip: the digger falls up and lands on the ceiling shelf.
const beforeY = game.player.body.y;
game.flip();
step(game, 200);
const up = game.player.body;
console.log('after flip: anchor', game.anchorOf(), 'y', up.y.toFixed(2), 'fell', (beforeY - up.y).toFixed(2), 'onGround', up.onGround);
const headRoom = w.get(Math.floor(up.x + 0.4), Math.floor(up.y) - 1);
console.log('standing under ceiling? block above head =', headRoom, '(solid', !!w.solid(Math.floor(up.x + 0.4), Math.floor(up.y) - 1) + ')');

// Drift falls up: drop drift in the middle of the gap and let it settle.
w.set(40, 32, DRIFT);
step(game, 120);
let found = null;
for (let y = 0; y < 64; y += 1) if (w.get(40, y) === DRIFT) found = y;
console.log('drift from row 32 settled at row', found, '(should rise toward the ceiling)');

// Dig a shard within reach: teleport the digger beside one.
const [sx, sy] = shards.find(([, y]) => y > 25) ?? shards[0];
game.player.body.x = sx + 0.1;
game.player.body.y = sy + 2;
game.player.body.onGround = true;
const dugShard = game.digAt(sx, sy);
console.log('dug shard', dugShard, 'count', game.run.shards, 'mode', game.run.mode);

// Place a block beside the digger.
const px = Math.floor(game.player.body.x + 0.4) + 1;
const py = Math.floor(game.player.body.y) + 1;
game.run.slot = 0;
const placed = game.placeAt(px, py);
console.log('placed soil', placed, 'cell', w.get(px, py), '=== SOIL', w.get(px, py) === SOIL);

// Unreachable dig is refused.
check(game.digAt(2, 5) === false, 'far dig refused');

// Ember: walk the digger into a pool.
let ember = null;
for (let y = 0; y < 64 && !ember; y += 1) for (let x = 0; x < 104 && !ember; x += 1) if (w.get(x, y) === 6) ember = { x, y };
game.player.body.x = ember.x;
game.player.body.y = ember.y + 0.2;
step(game, 10);
console.log('ember kills:', game.run.mode, '(mode lost expected)', 'message:', game.run.message);
check(game.run.mode !== MODE_PLAY && game.run.message === 'Swallowed by the ember', 'ember ends the run');

// Win: dig the last shards programmatically.
game.reset();
game.run.mode = MODE_PLAY;
step(game, 10);
for (const [x, y] of game.world.state.shards) {
  game.player.body.x = x + 0.1;
  game.player.body.y = y + 2;
  game.digAt(x, y);
}
console.log('all shards ->', game.run.shards, 'mode', game.run.mode, game.run.mode === MODE_WON ? 'WON' : 'not won');
check(game.run.mode === MODE_WON, 'all eight shards win the run');

// A placed block in mid-air without support is refused.
const airX = 50;
const airY = 32;
check(game.placeAt(airX, airY) === false && w.get(airX, airY) === AIR, 'mid-air place refused');

// ---------------------------------------------------------------- world events
// A fresh hollow, played forward with no input: the first scheduled event must land inside a minute.
const ev = createGame(createRandom(11));
ev.run.mode = MODE_PLAY;
let firedAt = null;
for (let i = 0; i < 60 * 60 && firedAt === null; i += 1) {
  ev.step(1 / 60, IDLE);
  if (ev.events.fired() > 0) firedAt = (i + 1) / 60;
}
check(firedAt !== null && firedAt <= 60, 'an event fires within 60 simulated seconds', firedAt ? `${firedAt.toFixed(1)}s` : 'none');
check(Boolean(ev.events.currentEvent()), 'the fired event is active and banner-ready');
check(typeof ev.run.message === 'string' && ev.run.message.length > 0, 'the event announces itself', ev.run.message);
const untilBefore = ev.events.timeUntilNext();
check(untilBefore >= 0, 'the next-event countdown is a real number of seconds', `${untilBefore.toFixed(1)}s`);

// A bloom only grows ore while the hollow is under its cap, and always inside stone.
const growth = createGame(createRandom(12));
// Take one generated ore tile (and its twin) back out, so the bloom has somewhere to grow.
let ore = null;
for (let y = 0; y < growth.world.height && !ore; y += 1) {
  for (let x = 0; x < growth.world.width && !ore; x += 1) if (growth.world.get(x, y) === CRYSTAL) ore = { x, y };
}
growth.world.set(ore.x, ore.y, STONE);
growth.world.set(ore.x, growth.world.height - 1 - ore.y, STONE);
const oreBefore = growth.world.countCrystals();
growth.events.fire('bloom');
const oreAfter = growth.world.countCrystals();
check(oreAfter === oreBefore + 2, 'crystal bloom grows one mirrored ore pair in stone', `${oreBefore} -> ${oreAfter}`);
check(oreAfter <= 12, 'crystal bloom leaves no more than the cap of ore', `${oreAfter} tiles`);

// A drift storm actually tips loose blocks into the hollow.
const storm = createGame(createRandom(13));
let driftAfter = 0;
for (let y = 0; y < storm.world.height; y += 1) {
  for (let x = 0; x < storm.world.width; x += 1) if (storm.world.get(x, y) === DRIFT) driftAfter += 1;
}
storm.events.fire('storm');
let stormCount = 0;
for (let y = 0; y < storm.world.height; y += 1) {
  for (let x = 0; x < storm.world.width; x += 1) if (storm.world.get(x, y) === DRIFT) stormCount += 1;
}
check(stormCount > driftAfter, 'drift storm drops loose blocks', `${driftAfter} -> ${stormCount}`);

// ---------------------------------------------------------------- side quests
const qg = createGame(createRandom(3));
qg.run.mode = MODE_PLAY;
const soilBefore = qg.run.carried[SOIL];
const stoneBefore = qg.run.carried[STONE];
qg.run.dug = QUESTS.digGoal;
qg.quests.trackDig(qg.run);
const fresh = qg.quests.checkCompletions(qg.run);
check(fresh.length === 1 && fresh[0].id === QUEST_DIG, 'digging to the goal completes Dig Deep', `${QUESTS.digGoal} digs`);
check(qg.run.carried[SOIL] === soilBefore + QUESTS.rewardSoil, 'quest reward adds soil', `${soilBefore} -> ${qg.run.carried[SOIL]}`);
check(qg.run.carried[STONE] === stoneBefore + QUESTS.rewardStone, 'quest reward adds stone', `${stoneBefore} -> ${qg.run.carried[STONE]}`);
check(qg.run.message.startsWith('Quest complete: Dig Deep'), 'quest pay-out is announced', qg.run.message);
check(qg.quests.checkCompletions(qg.run).length === 0, 'a paid quest does not pay twice');

const qf = createGame(createRandom(4));
qf.run.mode = MODE_PLAY;
for (let i = 0; i < QUESTS.flipGoal; i += 1) qf.flip();
const flipsFresh = qf.quests.checkCompletions(qf.run);
check(flipsFresh.some((quest) => quest.id === 'flip'), 'five flips complete Flip Master');
check(qf.quests.list().filter((quest) => quest.done).length === 1, 'only the finished quest reads DONE');

// Reset wipes both systems clean.
qf.reset();
check(qf.quests.list().every((quest) => quest.progress === 0 && !quest.done), 'quest state resets with the run');
check(qf.events.currentEvent() === null && qf.events.fired() === 0, 'event state resets with the run');

console.log(failures.length === 0 ? '\nall checks passed' : `\n${failures.length} check(s) failed: ${failures.join(', ')}`);
if (failures.length > 0) process.exitCode = 1;
