// Takes the game's own screenshot scenes in headless Chromium at 1280x720 and writes them into
// screenshots/ as JPEGs. The scene list lives in shots.json (name plus query), so the same file
// that documents the shots is the one this script runs. The scenes are staged by the game itself
// (?shot=...), never edited; one of them is the world-event scene with its banner live.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';

const require = createRequire('/home/hatch/workspace/makefun/node_modules/');
const { chromium } = require('playwright');

const base = process.env.SHOT_BASE ?? 'http://localhost:8099';
const scenes = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));

/** Poll the server's /health receipt so the browser never races a half-started server. */
async function ready() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const res = await fetch(`${base}/health`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`no server answering at ${base}/health`);
}

await ready();
mkdirSync('screenshots', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (error) => console.log('PAGE ERROR:', error.message));
page.on('console', (message) => {
  if (message.type() === 'error' || message.type() === 'warning') console.log('console', message.type(), message.text());
});

for (const shot of scenes) {
  const scene = new URLSearchParams(shot.query).get('shot') ?? 'start';
  await page.goto(`${base}/${shot.query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 20000 });
  const state = await page.evaluate(() => ({
    w: document.querySelector('canvas').width,
    h: document.querySelector('canvas').height,
    banner: window.__game?.events?.currentEvent()?.title ?? null,
  }));
  await page.screenshot({ path: `screenshots/${shot.name}`, type: 'jpeg', quality: 84 });
  console.log(shot.name, scene, `${state.w}x${state.h}`, state.banner ? `event: ${state.banner}` : '');
}
await browser.close();
