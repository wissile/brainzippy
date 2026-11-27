import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, SKILL, WF_AGES, WF_MAX_LEVEL, generateWonderFair, rampExercise } from "./generator";

/**
 * Dabble's Wonder Fair — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored
 * (built once from a fixed seed so it is the same for every child). Second stop of the Science journey (ages 5–8).
 * Five stalls (Ramp Racers, Drum & String Stall, Shadow Theatre, Ice-Lolly Freezer, Magnet Fishing) and the Golden
 * Ticket finale. Pedagogy, level table and review notes: docs/worlds/wonder-fair.md.
 * Skills (all registered in packs/wonder-fair):
 *   sci.force.push-pull     Ramp Racers: a bigger push (or a higher ramp) makes a bigger change; heavier needs more   (spec, K-PS2-1)
 *   sci.wave.sound          Drum Stall: sound comes from vibration; pitch from size / thickness / length / tightness   (spec, 1-PS4-1)
 *   sci.wave.light          Shadow Theatre: shadows, and how much light materials let through                         (new, 1-PS4-3)
 *   sci.matter.reversible   Ice-Lolly Freezer: melting and freezing can be undone; cooking can't                       (spec, 2-PS1-4)
 *   sci.elec.magnet         Magnet Fishing: magnets pull iron and steel, not every metal                               (spec, 3-PS2-3 context)
 * The Golden Ticket credits the skill of the stall its two tests come from.
 */
const tutorialItem = rampExercise("push", 0, createRng(20261127), 0, 2, true);
// the tutorial: two identical wagons, a soft push and a hard push; the pointing hand rests on the hard-push lane
export const fairTutorial: Exercise = { ...tutorialItem, difficulty: 1, seed: 11 };

export const wonderFair: GameDefinition = {
  id: "wonder-fair",
  title: "Dabble's Wonder Fair",
  mascot: "dabble",
  ages: WF_AGES,
  skillIds: [SKILL.push, SKILL.sound, SKILL.light, SKILL.reversible, SKILL.magnet],
  learningObjective:
    "Predict and test everyday science: a bigger push or a higher ramp makes a bigger change and heavier things need a bigger push; sound comes from shaking, and size, thickness, length and tightness change how high it sounds; a shadow forms where light is blocked, on the far side, and materials let all, some or no light through; melting and freezing can be undone but cooking can't; magnets pull iron and steel but not every metal; and find the one change that made the difference in a fair test.",
  // stepUpAfter 3: an all-first-try 8-item round climbs at most two bands (after items 3 and 6), so at most two new
  // stalls arrive mid-round, each explained by Rumble (skin.helper.explainKey); and a round still reaches level + 3
  // (the path's U1 evidence rule, tests/unit/paths.test.ts).
  progression: { roundLength: BAND, maxLevel: WF_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [fairTutorial],
  generate: generateWonderFair,
  achievement: { id: "golden-ticket", title: "Golden Ticket" },
};
