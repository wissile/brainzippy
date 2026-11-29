import { createRng } from "../../engine/rng";
import type { Exercise, GameDefinition } from "../../engine/types";
import { AW_AGES, AW_MAX_LEVEL, BAND, SKILL, generateArcadeWorkshop, traceItem } from "./generator";

/**
 * Toggle's Arcade Workshop — DATA only. Items are generated per round (./generator.ts); the guided tutorial is
 * authored. The last stop of the Coding journey (Code Garden, host Toggle). Comet Catch, the prizes and every number
 * are fictional. Pedagogy, level table and accuracy notes: docs/worlds/arcade-workshop.md.
 *   cs.game.events   Rule Wiring (score trace, scripts vs playtests) and Playtest Night (the smallest fix)
 *   cs.game.nested   Level Loops (nested loops multiply) and Logic Doors (and / or / not)
 *   cs.text.bridge   Blocks to Python (Parsons lines, predict the print; outputs checked in real CPython)
 *   cs.ai.examples   Prize Sorter (a 1-nearest-neighbour sorter learns patterns from examples; lopsided examples)
 */
export const awTutorial: Exercise = { ...traceItem(createRng(13), false, "aw-tutorial-trace", 13, true), difficulty: 1 };

export const arcadeWorkshop: GameDefinition = {
  id: "arcade-workshop",
  title: "Toggle's Arcade Workshop",
  mascot: "toggle",
  ages: AW_AGES,
  skillIds: [SKILL.events, SKILL.nested, SKILL.bridge, SKILL.ai],
  learningObjective:
    "Design and test games like a developer: trace a score variable through events, check event scripts against playtests, multiply nested loops, evaluate and, or and not, translate block scripts into Python and predict what Python prints, explain how a nearest-neighbour sorter learns patterns from examples and why lopsided examples make it wrong, and choose the smallest fix for a failing playtest.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Hoot (skin.helper.explainKey), and the round still reaches level + 3 for the path skip rule.
  progression: { roundLength: BAND, maxLevel: AW_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [awTutorial],
  generate: generateArcadeWorkshop,
  achievement: { id: "arcade-engineer", title: "Arcade Engineer" },
};
