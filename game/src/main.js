// Boot and the single loop: input is read every frame, the game advances in fixed 1/60 s steps, and
// the renderer paints whatever is there. Title, play, paused, won and lost screens, plus the sounds that
// answer a dig, a place, a shard, a flip, a landing and an ending.
//
// ?seed=N pins the hollow. ?shot=start|flip|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
// The rules announce world events and completed quests; the shell answers them with a sound.
game.hooks.event = () => audio.event();
game.hooks.quest = () => audio.quest();
// A live handle for the dev tools (play-check, screenshots): the same object the loop plays.
window.__game = game;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function booted(instant = false) {
  const line = document.getElementById('boot');
  if (!line) return;
  if (instant) line.remove();
  else line.classList.add('done');
}

function runShot(name) {
  const best = stageShot(name, game);
  const mouse = { x: VIEW.width / 2 + 60, y: VIEW.height / 2 + 40 };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      booted(true);
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastRun = { dug: 0, placed: 0, shards: 0, flips: 0, onGround: false };

  /** Play whichever sounds the last step's events earned. */
  function sound() {
    const { run } = game;
    if (run.dug > lastRun.dug) audio.dig();
    if (run.placed > lastRun.placed) audio.place();
    if (run.shards > lastRun.shards) audio.shard();
    if (run.flips > lastRun.flips) audio.flip();
    if (game.player.body.onGround && !lastRun.onGround) audio.land();
    if (run.mode === MODE_LOST && lastRun.mode !== MODE_LOST) audio.lost();
    if (run.mode === MODE_WON && lastRun.mode !== MODE_WON) audio.won();
    lastRun = {
      dug: run.dug, placed: run.placed, shards: run.shards, flips: run.flips,
      onGround: game.player.body.onGround, mode: run.mode,
    };
  }

  function finish() {
    if (game.run.mode === MODE_WON && (best === 0 || game.run.time < best)) {
      best = Math.floor(game.run.time);
      try {
        window.localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // Storage can be off: the best time then lasts this visit only.
      }
    }
  }

  let shown = false;

  function frame(now) {
    requestAnimationFrame(frame);
    if (!shown) {
      shown = true;
      booted();
    }
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const { run } = game;
    const onMenu = run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST;
    if (actions & ACTION_PAUSE && run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
    else if (onMenu && actions & (ACTION_CONFIRM | ACTION_PAUSE)) {
      game.reset();
      run.mode = MODE_PLAY;
      input.takeClicks();
    }
    while (accumulator >= STEP) {
      const clicks = input.takeClicks();
      const before = run.mode;
      game.step(STEP, {
        move: input.move(), jump: input.jump(), flip: input.takeFlip(), dash: input.takeDash(),
        slot: input.takeSlot(), dig: clicks.dig, place: clicks.place, mouse: input.mouse,
      });
      if (before === MODE_PLAY && run.mode !== MODE_PLAY && run.mode !== MODE_PAUSED) finish();
      accumulator -= STEP;
    }
    sound();
    renderer.draw(game, input.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
