// Drawing: both island shelves in flat colours with a bevel that reads at a glance, the digger (its
// head turns toward the ceiling once the anchor is up), the aimed cell, the HUD (shards, clock, the
// gravity anchor, the three blocks carried) and the title, pause, win and lost screens.
import { AIR, BLOCKS, CRYSTAL, CRYSTALS, EMBER, HOTBAR, PLAYER, SHARD, SHARDS, TILE, VIEW } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { EVENT_PULSE } from './events.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0b1220');
  sky.addColorStop(0.45, '#1b1730');
  sky.addColorStop(1, '#0e0c15');

  function drawSky() {
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTiles(game, time) {
    const { world, camera } = game;
    // An ember pulse only changes the paint: every pool burns a shade brighter while it runs.
    const flare = game.events?.currentEvent()?.kind === EVENT_PULSE ? 1.6 : 1;
    const x0 = Math.floor(camera.x / TILE);
    const y0 = Math.floor(camera.y / TILE);
    for (let y = y0; y <= y0 + VIEW.height / TILE + 1; y += 1) {
      for (let x = x0; x <= x0 + VIEW.width / TILE + 1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        if (id === EMBER) {
          const pulse = 0.7 + 0.3 * Math.sin(time * 6 + x * 1.7);
          g.fillStyle = '#4a1608';
          g.fillRect(sx, sy, TILE, TILE);
          const heat = Math.min(1, (0.65 + pulse * 0.35) * flare);
          g.fillStyle = `rgba(240, 90, 42, ${heat})`;
          g.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
          g.fillStyle = flare > 1 ? '#ffe9a8' : '#ffd27a';
          g.fillRect(sx + 8, sy + 10, TILE - 16, 5);
          if (flare > 1) {
            g.fillStyle = 'rgba(255, 170, 90, 0.18)';
            g.fillRect(sx - 6, sy - 6, TILE + 12, TILE + 12);
          }
          continue;
        }
        g.fillStyle = BLOCKS[id].color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = 'rgba(255,255,255,0.13)';
        g.fillRect(sx, sy, TILE, 3);
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(sx, sy + TILE - 4, TILE, 4);
        if (id === SHARD) {
          g.fillStyle = 'rgba(120,255,235,0.35)';
          g.beginPath();
          g.arc(sx + TILE / 2, sy + TILE / 2, 18, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#d8fff8';
          g.beginPath();
          g.moveTo(sx + TILE / 2, sy + 5);
          g.lineTo(sx + TILE - 7, sy + TILE / 2);
          g.lineTo(sx + TILE / 2, sy + TILE - 5);
          g.lineTo(sx + 7, sy + TILE / 2);
          g.closePath();
          g.fill();
          continue;
        }
        if (id === CRYSTAL) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 3.5 + x * 0.8 + y * 0.5);
          g.fillStyle = `rgba(126, 200, 255, ${0.24 + pulse * 0.5})`;
          g.fillRect(sx - 2, sy - 2, TILE + 4, TILE + 4);
          g.fillStyle = '#bfe4ff';
          g.beginPath();
          g.moveTo(sx + TILE / 2, sy + 5);
          g.lineTo(sx + TILE - 7, sy + TILE / 2);
          g.lineTo(sx + TILE / 2, sy + TILE - 5);
          g.lineTo(sx + 7, sy + TILE / 2);
          g.closePath();
          g.fill();
          continue;
        }
        g.strokeStyle = 'rgba(0,0,0,0.22)';
        g.lineWidth = 1;
        g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
      }
    }
  }

  /** The faint copies a dash leaves behind, oldest first and dimmest. */
  function drawTrail(game) {
    const trail = game.player.trail ?? [];
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    trail.forEach((ghost, i) => {
      const alpha = (ghost.life / 0.3) * (0.05 + (i / Math.max(1, trail.length)) * 0.12);
      g.fillStyle = `rgba(126, 200, 255, ${alpha})`;
      const sx = ghost.x * TILE - game.camera.x;
      const sy = ghost.y * TILE - game.camera.y;
      g.beginPath();
      g.roundRect(sx, sy, w, h, 6);
      g.fill();
    });
  }

  function drawDigger(game) {
    const b = game.player.body;
    const up = game.anchorOf();
    const px = b.x * TILE - game.camera.x;
    const py = b.y * TILE - game.camera.y;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const head = up > 0 ? py : py + h - 14;

    g.fillStyle = 'rgba(255,214,110,0.16)';
    g.beginPath();
    g.arc(px + w / 2, py + h / 2, 46, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd964';
    g.beginPath();
    g.roundRect(px, py, w, h, 6);
    g.fill();
    g.fillStyle = '#3a2d12';
    g.fillRect(px + 4, py + 6, w - 8, 10);
    g.fillStyle = '#1b1b22';
    g.fillRect(px + (b.facing > 0 ? w - 12 : 3), head, 9, 7);
    g.fillStyle = '#59e6cf';
    g.fillRect(px + (b.facing > 0 ? w - 10 : 5), head + 2, 4, 3);
    g.fillStyle = '#c9a83c';
    g.fillRect(px + w / 2 - 5, py + h * 0.55, 10, h * 0.45 - 3);
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    if (!game.player.reaches(cell.x, cell.y)) return;
    const sx = cell.x * TILE - game.camera.x;
    const sy = cell.y * TILE - game.camera.y;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
  }

  function drawHud(game) {
    const { run } = game;
    const up = game.anchorOf();
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = `bold 30px ${FONT}`;
    g.fillText(`SHARDS ${run.shards} / ${SHARDS}`, 24, 44);
    g.font = `18px ${FONT}`;
    g.fillStyle = '#a8b6cc';
    g.fillText(`TIME ${formatTime(run.time)}`, 24, 70);

    // The goal bar: one notch per shard.
    for (let i = 0; i < SHARDS; i += 1) {
      g.fillStyle = i < run.shards ? '#59e6cf' : 'rgba(255,255,255,0.18)';
      g.fillRect(24 + i * 22, 82, 16, 8);
    }
    // Crystal ore is a bonus, not the goal: the count is all it feeds.
    g.fillStyle = '#7ec8ff';
    g.font = `bold 17px ${FONT}`;
    g.fillText(`CRYSTALS ${run.crystals} / ${CRYSTALS}`, 24, 116);
    const cooldown = game.player.body.dashCooldown;
    g.font = `bold 13px ${FONT}`;
    g.fillStyle = cooldown > 0 ? 'rgba(126,200,255,0.4)' : '#7ec8ff';
    g.fillText(cooldown > 0 ? `SHIFT dash · ${cooldown.toFixed(1)}s` : 'SHIFT dash · ready', 24, 138);

    // The gravity anchor: the twist's one control.
    const pillW = 186;
    const px = VIEW.width - pillW - 24;
    g.fillStyle = 'rgba(10,14,24,0.65)';
    g.beginPath();
    g.roundRect(px, 18, pillW, 58, 10);
    g.fill();
    g.strokeStyle = up > 0 ? '#59e6cf' : '#ffd964';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#a8b6cc';
    g.font = `12px ${FONT}`;
    g.fillText('GRAVITY ANCHOR', px + 14, 38);
    g.fillStyle = up > 0 ? '#59e6cf' : '#ffd964';
    g.font = `bold 24px ${FONT}`;
    g.fillText(up > 0 ? '↓ DOWN' : '↑ UP', px + 14, 64);
    g.fillStyle = '#8f9db4';
    g.font = `bold 13px ${FONT}`;
    g.fillText('[F] flip', px + 110, 62);

    if (run.message) {
      g.textAlign = 'center';
      g.font = `bold 22px ${FONT}`;
      g.fillStyle = '#ffffff';
      g.fillText(run.message, VIEW.width / 2, 112);
    }

    // The world event: a banner with its countdown while one is running, otherwise the wait.
    const event = game.events?.currentEvent();
    g.textAlign = 'center';
    if (event) {
      const left = Math.max(0, event.duration - event.elapsed);
      g.fillStyle = 'rgba(10,14,24,0.74)';
      g.beginPath();
      g.roundRect(VIEW.width / 2 - 200, 128, 400, 58, 10);
      g.fill();
      g.strokeStyle = '#ffd964';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = '#ffd964';
      g.font = `bold 18px ${FONT}`;
      g.fillText(event.title.toUpperCase(), VIEW.width / 2, 152);
      g.fillStyle = '#c9d6e8';
      g.font = `13px ${FONT}`;
      g.fillText(`${event.detail} · ${left.toFixed(1)}s`, VIEW.width / 2, 174);
    } else if (game.events) {
      g.fillStyle = 'rgba(168,182,204,0.72)';
      g.font = `13px ${FONT}`;
      g.fillText(`Next world event in ${Math.ceil(game.events.timeUntilNext())}s`, VIEW.width / 2, 150);
    }
    g.textAlign = 'left';

    // Side quests, directly under the anchor pill: name on the left, progress or DONE on the right,
    // on their own panel so the lines stay legible over bright stone.
    g.fillStyle = 'rgba(10,14,24,0.55)';
    g.beginPath();
    g.roundRect(px - 12, 88, pillW + 24, 92, 10);
    g.fill();
    g.fillStyle = '#8f9db4';
    g.font = `bold 12px ${FONT}`;
    g.fillText('SIDE QUESTS', px, 106);
    game.questList().forEach((quest, i) => {
      const qy = 126 + i * 22;
      g.fillStyle = quest.done ? '#59e6cf' : '#ffffff';
      g.font = `bold 14px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(quest.name, px, qy);
      g.textAlign = 'right';
      g.fillStyle = quest.done ? '#59e6cf' : '#8f9db4';
      g.fillText(quest.done ? 'DONE' : `${quest.progress}/${quest.goal}`, px + pillW, qy);
    });
    g.textAlign = 'left';

    const slots = HOTBAR.length;
    const sw = 64;
    const left = VIEW.width / 2 - (slots * (sw + 12)) / 2;
    HOTBAR.forEach((id, i) => {
      const x = left + i * (sw + 12);
      const y = VIEW.height - 84;
      g.fillStyle = 'rgba(8,11,20,0.72)';
      g.beginPath();
      g.roundRect(x, y, sw, sw, 8);
      g.fill();
      g.fillStyle = BLOCKS[id].color;
      g.fillRect(x + 14, y + 12, 36, 34);
      g.strokeStyle = i === run.slot ? '#ffffff' : 'rgba(255,255,255,0.18)';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(x, y, sw, sw, 8);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = `bold 15px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(String(run.carried[id]), x + 8, y + 20);
      g.fillStyle = '#8f9db4';
      g.font = `11px ${FONT}`;
      g.fillText(String(i + 1), x + sw - 16, y + sw - 8);
    });
    g.textAlign = 'left';
    g.fillStyle = '#8f9db4';
    g.font = `13px ${FONT}`;
    g.fillText('A/D walk  W jump  F flip  LMB dig  RMB place', 24, VIEW.height - 28);
    g.fillText(`Dug ${run.dug}  Placed ${run.placed}  Flips ${run.flips}`, 24, VIEW.height - 10);
  }

  function card(lines, dim = 0.68) {
    g.fillStyle = `rgba(6,8,14,${dim})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    lines.forEach(([text, size, y, color]) => {
      g.fillStyle = color ?? '#ffffff';
      g.font = `${size >= 34 ? 'bold ' : ''}${size}px ${FONT}`;
      g.fillText(text, VIEW.width / 2, y);
    });
  }

  /** Paint a whole frame: `mouse` is aiming at a cell, `best` is the best time kept (0 for none). */
  function draw(game, mouse, best) {
    drawSky();
    drawTiles(game, game.run.time);
    drawTrail(game);
    drawDigger(game);
    const { run } = game;
    if (run.mode === MODE_PLAY) {
      drawAim(game, mouse);
      drawHud(game);
    } else if (run.mode === MODE_TITLE) {
      card([
        ['HOLLOWFALL', 78, 210, '#ffd964'],
        ['An upside-down voxel mine: two islands, one hollow, and gravity on a hinge.', 22, 268, '#c9d6e8'],
        ['A / D walk    W or Space jump    F flips gravity    left click dig, right click place    1-3 pick a block', 17, 330],
        ['Flip the anchor and you fall up onto the ceiling island. Everything loose goes with you:', 19, 382, '#c9d6e8'],
        ['the drift you mine, and any drift you build with. Mine all eight shards, one shelf at a time.', 19, 410, '#c9d6e8'],
        ['The ember pools at the bottom of each shelf end the run.', 19, 438, '#ff9d76'],
        ['Press Space or click to drop in', 26, 512, '#ffffff'],
        [best > 0 ? `Best clear ${formatTime(best)}` : 'Each hollow hides its shards in a new place', 17, 556, '#8f9db4'],
      ]);
    } else if (run.mode === MODE_PAUSED) {
      drawHud(game);
      card([
        ['Paused', 54, 330],
        ['Press P or Space to go on', 22, 386, '#c9d6e8'],
      ]);
    } else if (run.mode === MODE_WON) {
      card([
        ['HOLLOW CLEARED', 62, 250, '#59e6cf'],
        [`All ${SHARDS} shards in ${formatTime(run.time)}`, 30, 312],
        [`${run.dug} blocks dug   ${run.placed} placed   ${run.flips} gravity flips${best > 0 ? `   best ${formatTime(best)}` : ''}`, 19, 356, '#c9d6e8'],
        ['Press Space to drop into a new hollow', 24, 430],
      ]);
    } else if (run.mode === MODE_LOST) {
      card([
        [run.message || 'Run over', 54, 260, '#ff9d76'],
        [`${run.shards} of ${SHARDS} shards in ${formatTime(run.time)}  ·  ${run.flips} flips`, 24, 322, '#c9d6e8'],
        ['Press Space to try a new hollow', 24, 398],
      ]);
    }
  }

  return { draw };
}
