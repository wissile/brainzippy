import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, SKILL, SL_AGES, SL_LEVELS, SL_MAX_LEVEL, generateSplashLab, guessExercise } from "./generator";

/**
 * Dabble's Splash Lab — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored
 * (built once from a fixed seed so it is the same for every child): will the wooden block float or sink?
 * First stop of the Science journey (ages 3–5). Four inner games around one test tank (Sink or Float, Push the Boat,
 * Rain Hat Shop, Sunny Ice Pops) and the Parade Check finale. Pedagogy and level table: docs/worlds/splash-lab.md.
 * Skills (all registered in packs/splash-lab):
 *   sci.matter.float       predict and test whether solid things float or sink, from what they are made of   (new)
 *   sci.force.push-pull    a harder push makes the same boat go farther                                     (spec, K-PS2-1)
 *   sci.matter.properties  choose a material that keeps rain out; the two-part parade check                  (spec, 2-PS1-1 context)
 *   sci.matter.heat        sunshine warms things: ice melts faster in the sun than in the shade              (new, K-PS3-1)
 */
const tutorialItem = guessExercise(0, createRng(20261127), 0, SL_LEVELS[0]!.things, undefined, "block");
export const labTutorial: Exercise = { ...tutorialItem, tutorial: true, difficulty: 1, seed: 11 };

export const splashLab: GameDefinition = {
  id: "splash-lab",
  title: "Dabble's Splash Lab",
  mascot: "dabble",
  ages: SL_AGES,
  skillIds: [SKILL.float, SKILL.push, SKILL.props, SKILL.heat],
  learningObjective:
    "Predict and then test whether solid things float or sink, using what they are made of; see that a harder push makes a boat go farther; choose materials that keep rain out; and see that ice melts faster in sunshine than in shade.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most (items 4 and 7), so at most two new inner games
  // arrive mid-round, each introduced by Gloop (skin.helper.explainKey); two bands are what the path's U1 skip rule needs.
  progression: { roundLength: BAND, maxLevel: SL_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [labTutorial],
  generate: generateSplashLab,
  achievement: { id: "splash-scientist", title: "Splash Scientist" },
};
