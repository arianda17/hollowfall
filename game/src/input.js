// Keyboard and mouse for Hollowfall. A and D (or the arrows) walk, W or Space jumps, F flips the
// gravity anchor, 1 to 3 pick a block, the left button digs and the right one places. Keys that act
// once (start, restart, flip, pause) are queued as flags and consumed once per simulation step.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false, place: false };
  let actions = 0;
  let flips = 0;
  let slot = -1;
  // Keys waiting to be taken once: an edge is posted on the key's first keydown and cleared when
  // something consumes it, so a held key never repeats and a tap is never lost to a long frame.
  const edges = new Set();

  window.addEventListener('keydown', (event) => {
    if (['Space', 'Enter'].includes(event.code) && !event.repeat) actions |= ACTION_CONFIRM;
    if (['KeyP', 'Escape'].includes(event.code) && !event.repeat) actions |= ACTION_PAUSE;
    if (['KeyF', 'KeyQ'].includes(event.code) && !event.repeat) flips += 1;
    if (['ShiftLeft', 'ShiftRight'].includes(event.code) && !event.repeat) edges.add('dash');
    if (/^Digit[1-3]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    edges.clear();
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
    actions |= ACTION_CONFIRM;
  });

  /** Take one queued edge by name: true once, then false until that key is pressed again. */
  function takeEdge(name) {
    if (!edges.has(name)) return false;
    edges.delete(name);
    return true;
  }

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeFlip() {
      const taken = flips > 0;
      flips = 0;
      return taken;
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeDash() {
      return takeEdge('dash');
    },
    takeEdge,
    hasEdge: (name) => edges.has(name),
    takeClicks() {
      const clicks = { dig: mouse.dig, place: mouse.place };
      mouse.dig = false;
      mouse.place = false;
      return clicks;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
