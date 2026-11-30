// The digger: a box that walks, jumps and falls through the block grid under whichever gravity
// anchor it holds, stopped by solid cells one axis at a time, with the reach and overlap tests the
// mouse's dig and place rely on. Flipping the anchor swaps which way it falls and which end is its
// feet, so a single set of physics serves both shelves.
import { DASH, DASH_TRAIL, EMBER, PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, dash: 0, dashCooldown: 0 };
  // After-images of a dash, newest last: the renderer paints them behind the digger for a moment.
  const trail = [];
  const TRAIL_MAX = 18;

  /** Stand the digger on the shelf the anchor points at, above column x. */
  function spawn(x, anchor) {
    const row = world.shelfRow(x, anchor);
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = anchor > 0 ? row - PLAYER.height - 0.01 : row + 1.01;
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
    body.dash = 0;
    body.dashCooldown = 0;
    trail.length = 0;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    }
    return false;
  }

  /**
   * Advance one step with `move` (-1, 0, 1), a `jump` request and the gravity `anchor` (+1 down,
   * -1 up). Returns true when the digger touches ember.
   */
  function update(dt, move, jump, dash, anchor) {
    body.dashCooldown = Math.max(0, body.dashCooldown - dt);
    body.dash = Math.max(0, body.dash - dt);
    if (move !== 0) body.facing = move;
    if (dash && body.onGround && body.dashCooldown === 0) {
      body.dash = DASH.time;
      body.dashCooldown = DASH.cooldown;
    }
    body.vx = body.dash > 0 ? body.facing * DASH.speed : move * PLAYER.speed;
    if (jump && body.onGround) body.vy = -PLAYER.jump * anchor;
    body.vy = Math.min(Math.max(body.vy + PLAYER.gravity * anchor * dt, -30), 30);

    // Age the dash's after-images out, and drop a fresh one while the burst lasts.
    for (let i = trail.length - 1; i >= 0; i -= 1) {
      trail[i].life -= dt;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }
    if (body.dash > 0) {
      trail.push({ x: body.x, y: body.y, facing: body.facing, life: DASH_TRAIL });
      if (trail.length > TRAIL_MAX) trail.shift();
    }

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else if (body.vy * anchor > 0) {
      // Moving with the anchor: this is a landing on the shelf.
      body.y = anchor > 0 ? Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001 : Math.ceil(ny) + 0.001;
      body.onGround = true;
      body.vy = 0;
    } else {
      // Moving against it, or knocked sideways: stop against the block.
      body.y = anchor > 0 ? Math.ceil(ny) : Math.floor(ny + PLAYER.height) - PLAYER.height;
      body.vy = 0;
    }
    if (blocked(body.x, body.y)) body.y += anchor * 1.02; // a block fell onto the digger: push it clear

    return touchesEmber();
  }

  /** Whether any cell under the digger's box is ember. */
  function touchesEmber() {
    const x0 = Math.floor(body.x);
    const x1 = Math.floor(body.x + PLAYER.width - 1e-4);
    const y0 = Math.floor(body.y);
    const y1 = Math.floor(body.y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.get(cx, cy) === EMBER) return true;
    }
    return false;
  }

  /** Whether a cell is within reach of the digger's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the digger's box, so no block may be placed into it. */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, trail, spawn, update, reaches, overlaps };
}
