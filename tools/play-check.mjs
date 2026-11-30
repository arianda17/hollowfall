// Plays Hollowfall in headless Chromium with real key presses: start, walk, flip the anchor, dig and
// place, wait for a world event to land, then open the quest HUD by pausing. A development check,
// not part of the game.
import { createRequire } from 'node:module';

const require = createRequire('/home/hatch/workspace/makefun/node_modules/');
const { chromium } = require('playwright');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (error) => console.log('PAGE ERROR:', error.message));
page.on('console', (message) => {
  if (message.type() === 'error') console.log('console error:', message.text());
});
await page.goto(process.env.SHOT_BASE ?? 'http://localhost:8099/', { waitUntil: 'load' });
await page.waitForTimeout(600);
await page.screenshot({ path: '/tmp/check-title.jpg', type: 'jpeg', quality: 80 });

await page.keyboard.press('Space');
await page.waitForTimeout(400);
await page.keyboard.down('KeyD');
await page.waitForTimeout(600);
await page.keyboard.up('KeyD');
await page.mouse.move(760, 330);
await page.mouse.click(760, 330);
await page.waitForTimeout(300);
await page.keyboard.press('KeyF');
await page.waitForTimeout(1600);
await page.screenshot({ path: '/tmp/check-flip.jpg', type: 'jpeg', quality: 80 });

// The run must still be going: a flip lands the digger on the ceiling shelf, not in the ember.
const playing = await page.evaluate(() => window.__game?.run.mode === 'play');
console.log('still playing after flip:', playing);

// Wait for the scheduler's first event, which lands 40-55 s into the run (the loop runs in real time).
await page.waitForFunction(() => Boolean(window.__game?.events?.currentEvent()), null, { timeout: 70000, polling: 250 });
const live = await page.evaluate(() => {
  const game = window.__game;
  const event = game.events.currentEvent();
  return {
    event: event?.title ?? null,
    left: game.events.timeUntilNext(),
    time: game.run.time,
    quests: game.questList(),
  };
});
console.log('event banner:', live.event, 'countdown', live.left.toFixed(1) + 's', 'at run time', live.time.toFixed(1) + 's');
await page.screenshot({ path: '/tmp/check-event.jpg', type: 'jpeg', quality: 80 });

// Open the HUD's quest panel: pause keeps the HUD painted behind the card.
await page.keyboard.press('KeyP');
await page.waitForTimeout(350);
const paused = await page.evaluate(() => window.__game?.run.mode === 'paused');
await page.screenshot({ path: '/tmp/check-quests.jpg', type: 'jpeg', quality: 80 });
console.log('quest HUD open (paused):', paused);
console.log('quest lines:', live.quests.map((quest) => `${quest.name} ${quest.done ? 'DONE' : `${quest.progress}/${quest.goal}`}`).join(', '));
console.log('frames at /tmp/check-title.jpg, /tmp/check-flip.jpg, /tmp/check-event.jpg and /tmp/check-quests.jpg');
await browser.close();
