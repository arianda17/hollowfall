// Timed world events: every 40 to 55 seconds of play one of three things happens to the hollow.
//
//   Crystal Bloom  a fresh ore tile grows in the deep stone (only while fewer than twelve are left)
//   Drift Storm    three loose drift blocks tip out from under the ceiling shelf
//   Ember Pulse    the ember pools flare bright for five seconds (looks only, no rules change)
//
// The table is weighted, so a storm is the common sight and the bloom the rare one. The scheduler
// drives itself off the fixed step's dt, which means a headless run and a played run see the same
// events at the same moments for a given seed.
import { EVENTS } from './config.js';
import { pickWeighted } from './random.js';

export const EVENT_BLOOM = 'bloom';
export const EVENT_STORM = 'storm';
export const EVENT_PULSE = 'pulse';

/** The three events, with the weight that decides how often each one comes up. */
export const EVENT_TABLE = [
  { value: EVENT_BLOOM, weight: 2 },
  { value: EVENT_STORM, weight: 3 },
  { value: EVENT_PULSE, weight: 2 },
];

const TITLES = {
  [EVENT_BLOOM]: 'Crystal Bloom',
  [EVENT_STORM]: 'Drift Storm',
  [EVENT_PULSE]: 'Ember Pulse',
};

/**
 * A scheduler bound to one hollow. `random` is the run's seeded generator, so every event is
 * decided from the seed; `world` is the grid the bloom and the storm actually touch.
 */
export function createEvents(random, world) {
  const state = { active: null, until: 0, gap: 0, fired: 0 };
  let ranOnce = false;

  /** A fresh interval between two events, in seconds, drawn from the configured range. */
  function nextGap() {
    return EVENTS.minGap + random() * (EVENTS.maxGap - EVENTS.minGap);
  }

  function remaining() {
    return state.active ? Math.max(0, state.active.duration - state.active.elapsed) : Math.max(0, state.until);
  }

  /**
   * Fire one event now. `kind` defaults to a weighted draw from the table; the event's own rules
   * run here (and may find nothing to do, e.g. a bloom on a full hollow), then it is announced.
   */
  function fire(kind = pickWeighted(EVENT_TABLE, random)) {
    const title = TITLES[kind] ?? 'World Event';
    let detail = '';
    let duration = EVENTS.bannerTime;
    if (kind === EVENT_BLOOM) {
      const cell = world.countCrystals() < EVENTS.crystalCap ? world.spawnCrystal() : null;
      detail = cell ? 'new ore in the deep stone' : 'the stone is already full';
    } else if (kind === EVENT_STORM) {
      const dropped = world.dropDrift(EVENTS.driftCount);
      detail = `${dropped} drift block${dropped === 1 ? '' : 's'} fall from the ceiling`;
    } else {
      duration = EVENTS.pulseTime;
      detail = 'the ember pools flare bright';
    }
    state.active = { kind, title, detail, duration, elapsed: 0 };
    state.fired += 1;
    return state.active;
  }

  /**
   * Advance the scheduler one step and announce what happened on `run.message`. Returns the active
   * event (null when none is running).
   */
  function update(dt, run) {
    if (state.active) {
      state.active.elapsed += dt;
      if (state.active.elapsed < state.active.duration) return state.active;
      state.active = null;
      state.until = nextGap();
      return null;
    }
    if (!ranOnce) {
      ranOnce = true;
      state.until = nextGap();
    }
    state.until -= dt;
    if (state.until > 0) return null;
    const event = fire();
    if (run) run.message = `${event.title} — ${event.detail}`;
    return event;
  }

  /** Start a run over with a fresh, random first gap. */
  function reset() {
    state.active = null;
    state.gap = nextGap();
    state.until = state.gap;
    state.fired = 0;
    ranOnce = true;
  }

  return {
    state,
    update,
    reset,
    fire,
    remaining,
    currentEvent: () => state.active,
    timeUntilNext: remaining,
    fired: () => state.fired,
    titleOf: (kind) => TITLES[kind] ?? 'World Event',
  };
}
