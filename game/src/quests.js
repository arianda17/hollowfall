// Three side goals that run alongside the shard hunt: DIG_DEEP, CRYSTAL_HUNTER and FLIP_MASTER.
//
// Each one keeps its own progress, counted from the run as it happens (a successful dig, a crystal
// brought up, a gravity flip). `checkCompletions` is the only place a quest can finish: it pays the
// reward into the carried blocks once, sets run.message, and hands back the quests that just
// completed so the caller can sound a chime or paint a flash.
import { QUESTS, SOIL, STONE } from './config.js';

export const QUEST_DIG = 'dig';
export const QUEST_CRYSTAL = 'crystal';
export const QUEST_FLIP = 'flip';

/** The three quests in HUD order, each with its goal and its label. */
export const QUEST_DEFS = [
  { id: QUEST_DIG, name: 'Dig Deep', goal: QUESTS.digGoal },
  { id: QUEST_CRYSTAL, name: 'Crystal Hunter', goal: QUESTS.crystalGoal },
  { id: QUEST_FLIP, name: 'Flip Master', goal: QUESTS.flipGoal },
];

export function createQuests() {
  const progress = { [QUEST_DIG]: 0, [QUEST_CRYSTAL]: 0, [QUEST_FLIP]: 0 };
  const done = { [QUEST_DIG]: false, [QUEST_CRYSTAL]: false, [QUEST_FLIP]: false };

  /** Keep a counter inside its quest's goal, so a HUD line never reads 24 / 20. */
  const clamp = (id, value) => Math.min(QUEST_DEFS.find((q) => q.id === id).goal, Math.max(0, value));

  /** Count a dig from the run's own dug total (crystals and shards count as digs too). */
  function trackDig(run) {
    progress[QUEST_DIG] = clamp(QUEST_DIG, run.dug);
  }

  /** One more crystal brought up out of the stone. */
  function trackCrystal() {
    progress[QUEST_CRYSTAL] = clamp(QUEST_CRYSTAL, progress[QUEST_CRYSTAL] + 1);
  }

  /** One more gravity flip of the anchor. */
  function trackFlip() {
    progress[QUEST_FLIP] = clamp(QUEST_FLIP, progress[QUEST_FLIP] + 1);
  }

  /**
   * Pay out every quest whose progress has reached its goal and that has not paid yet. Returns the
   * quests completed by this call; run.carried gains the reward and run.message says so.
   */
  function checkCompletions(run) {
    const fresh = [];
    for (const quest of QUEST_DEFS) {
      if (done[quest.id] || progress[quest.id] < quest.goal) continue;
      done[quest.id] = true;
      run.carried[SOIL] = (run.carried[SOIL] ?? 0) + QUESTS.rewardSoil;
      run.carried[STONE] = (run.carried[STONE] ?? 0) + QUESTS.rewardStone;
      run.message = `Quest complete: ${quest.name}! +${QUESTS.rewardSoil} soil, +${QUESTS.rewardStone} stone`;
      fresh.push(quest);
    }
    return fresh;
  }

  /** Every quest with its live progress, for the HUD. */
  function list() {
    return QUEST_DEFS.map((quest) => ({
      id: quest.id,
      name: quest.name,
      goal: quest.goal,
      progress: progress[quest.id],
      done: done[quest.id],
    }));
  }

  /** A fresh run: every quest back to zero and unpaid. */
  function reset() {
    for (const quest of QUEST_DEFS) {
      progress[quest.id] = 0;
      done[quest.id] = false;
    }
  }

  return {
    trackDig,
    trackCrystal,
    trackFlip,
    checkCompletions,
    list,
    reset,
    progressOf: (id) => progress[id] ?? 0,
    completed: () => QUEST_DEFS.filter((quest) => done[quest.id]).length,
    allDone: () => QUEST_DEFS.every((quest) => done[quest.id]),
  };
}
