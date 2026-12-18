import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, GG_AGES, GG_MAX_LEVEL, SKILL, generateGearGarage, tutorialItem } from "./generator";

/**
 * Brix's Gear Garage — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored.
 * The oldest stop of the Engineering journey (Build Yard, host Brix), ages 12–14. Pedagogy, level table and accuracy
 * notes: docs/worlds/gear-garage.md. Spec: docs/curriculum/engineering.md §J3.
 *   engr.mech.gears      Gear Bench (direction, turns, speed vs turning force, idlers, compound, chains) and Hill Climb Day
 *   engr.struct.forces   Roof Truss (tension, compression, no force; the rafter force; the hoist moves)
 *   engr.test.fair       Test Track (a fair plan; why repeat trials)
 *   engr.test.data       Test Track (the mean; re-run a faulty trial; don't drop a surprise; combine the best parts)
 *   engr.design.matrix   Design Review (weighted totals; constraints rule designs out; new weights)
 * Every number is exact and solver-checked (tests/unit/gear-garage.test.ts). Pedal pushes, distances, scores and prices
 * are game numbers; truss loads are example loads; gears are ideal (no friction).
 */
export const ggTutorial: Exercise = { ...tutorialItem(), difficulty: 1 };

export const gearGarage: GameDefinition = {
  id: "gear-garage",
  title: "Brix's Gear Garage",
  mascot: "brix",
  ages: GG_AGES,
  skillIds: [SKILL.gears, SKILL.forces, SKILL.fair, SKILL.data, SKILL.matrix],
  learningObjective:
    "Predict the direction and speed of gear and chain trains from tooth counts (including idlers and two-stage trains) and explain the speed–turning-force trade-off; label truss members as in tension, compression or carrying no force and work out member forces in a 3-4-5 truss; plan a fair test, average repeated trials, re-run a trial with a logged fault and combine the best-performing features; and choose between designs with a weighted decision matrix in which any constraint failure rules a design out.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Dabble (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: GG_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [ggTutorial],
  generate: generateGearGarage,
  achievement: { id: "gear-garage", title: "Gear Garage" },
};
