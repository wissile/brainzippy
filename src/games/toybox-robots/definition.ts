import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, SKILL, TR_AGES, TR_MAX_LEVEL, generateToyboxRobots, tutorialExercise } from "./generator";

/**
 * Toggle's Toybox Robots — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored
 * (built once from a fixed seed so it is the same for every child): which card comes first for the ice cream?
 * First stop of the Coding journey (ages 3–5). Five inner games in Toggle's toybox (Getting Ready, Robot Hop, Robot
 * Dance, Remote Control, Silly Step) and the Party Run finale. Pedagogy and level table: docs/worlds/toybox-robots.md.
 * Skills (registered in packs/toybox-robots unless noted):
 *   cs.seq.order         put picture steps in an order that builds a finished picture          (spec, registered here)
 *   cs.seq.follow        follow arrow cards one hop each and predict where a robot stops         (spec, registered here)
 *   math.pattern.repeat  continue a repeating pattern (robot dance moves)                        (existing, math-pattern-parade)
 *   cs.io.cause          a button (input) makes the robot do one move (output), the same every time (new)
 *   cs.debug.spot        spot the step that makes a robot do something silly                      (new; hands off to cs.debug.sequence)
 *   cs.seq.build         build a short arrow program that reaches a goal                          (existing, library-cs; Garden Path's skill)
 */
export const toyboxTutorial: Exercise = { ...tutorialExercise(), tutorial: true, difficulty: 1, seed: 11 };

export const toyboxRobots: GameDefinition = {
  id: "toybox-robots",
  title: "Toggle's Toybox Robots",
  mascot: "toggle",
  ages: TR_AGES,
  skillIds: [SKILL.order, SKILL.follow, SKILL.pattern, SKILL.cause, SKILL.debug, SKILL.build],
  learningObjective:
    "Give a robot exact step-by-step picture instructions: put steps in order to build a finished picture, follow arrow cards one hop at a time, continue a repeating dance, see that each remote button makes the same move every time, spot a silly step, and build a short arrow program that reaches a goal.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most (items 4 and 7), so at most two new inner games
  // arrive mid-round, each introduced by Puff (skin.helper.explainKey)
  progression: { roundLength: BAND, maxLevel: TR_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [toyboxTutorial],
  generate: generateToyboxRobots,
  achievement: { id: "robot-coder", title: "Robot Coder" },
};
