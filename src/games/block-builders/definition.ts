import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, BL_AGES, BL_MAX_LEVEL, SKILL, generateBlockBuilders, tutorialPick } from "./generator";

/**
 * Brix's Block Builders — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored
 * (which tower stays up when the board wobbles: big-first, big on top, or a ball at the bottom?). First stop of the
 * Engineering journey (ages 3–5). Four inner games in Brix's yard (Tower Stack, Roll or Stack, Right Stuff, Fix-It
 * Friends) and the Train Day finale. Pedagogy and level table: docs/worlds/block-builders.md. Skills:
 *   engr.struct.stable       towers that stay up: big, flat and wide at the bottom, small on top  (new, packs/block-builders)
 *   engr.machine.roll-slide  round things roll; flat sides stack and slide                         (new, packs/block-builders)
 *   sci.matter.properties    a material suits a job by its property                                (existing, packs/splash-lab)
 *   engr.design.problem      say what a friend's problem is, and choose the build that fixes it    (new, packs/block-builders)
 */
// its own variety key, so the round selector serves one more tower pick next (the same idea) before the first bottom
export const blockTutorial: Exercise = { ...tutorialPick(createRng(20261218)), tutorial: true, difficulty: 1, seed: 23, variety: "tutorial" };

export const blockBuilders: GameDefinition = {
  id: "block-builders",
  title: "Brix's Block Builders",
  mascot: "brix",
  ages: BL_AGES,
  skillIds: [SKILL.stable, SKILL.roll, SKILL.matter, SKILL.problem],
  learningObjective:
    "Build a tower that stays up (big, wide blocks at the bottom), tell which shapes roll and which have flat sides that stack and slide, pick a material that suits a job, and say what a friend's problem is and choose the build that fixes it.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Gloop (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: BL_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [blockTutorial],
  generate: generateBlockBuilders,
  achievement: { id: "block-builder", title: "Block Builder" },
};
