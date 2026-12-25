import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, PG_AGES, PG_MAX_LEVEL, SKILL, TUTORIAL_SEED, generatePlaygroundBuild, problemExercise } from "./generator";

/**
 * Brix's Playground Build — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored
 * (built once from a fixed seed, so it is the same for every child). Second stop of the Engineering journey (ages 5–8,
 * after Block Builders 3–5, before Budget Bridge 8–12). Five inner games on a worn-out playground lot (Wish List, Plan
 * Picker, Seesaw, Machine Yard) and the Test Day finale. Pedagogy, level table and review notes:
 * docs/worlds/playground-build.md.
 * Skills (registered in packs/playground-build unless noted):
 *   engr.design.problem     Wish List · problem: say what a design must solve        (block-builders; shared)
 *   engr.design.criteria    Wish List · rules: must / must not (criteria, constraints) (library-engr; widened to 5–10)
 *   engr.design.compare     Plan Picker: compare plans and tested builds            (new)
 *   engr.design.iterate     Test Day: fix only the part that failed                (library-engr; widened to 5–12)
 *   engr.machine.lever      Seesaw: farther from the pivot lifts more               (new)
 *   engr.machine.ramp-pulley Machine Yard: ramps, slides, pulleys                    (new)
 *   engr.machine.wheel      Machine Yard · wheels: wheels and rollers               (new; prerequisite machine.roll-slide)
 */
const tutorialItem = problemExercise(0, createRng(TUTORIAL_SEED), 0, undefined, true);
// the tutorial: one clear problem (a wagon stuck at a tall step) among two problems not in the picture
export const playgroundTutorial: Exercise = { ...tutorialItem, difficulty: 1, seed: 23 };

export const playgroundBuild: GameDefinition = {
  id: "playground-build",
  title: "Brix's Playground Build",
  mascot: "brix",
  ages: PG_AGES,
  skillIds: [SKILL.problem, SKILL.criteria, SKILL.compare, SKILL.iterate, SKILL.lever, SKILL.rampPulley, SKILL.wheel],
  learningObjective:
    "Say what problem a design must solve, check a plan against a must / must-not list, compare plans and tested builds to find strengths and weak points, and fix only the part that failed; and use simple machines: sit farther from the pivot to lift, choose a gentler ramp for a smaller push (over a longer way), pull down on a pulley rope to lift, and put heavy things on wheels.",
  // stepUpAfter 3: an all-first-try round climbs at most two bands; Rumble explains every form the first time it appears
  progression: { roundLength: BAND, maxLevel: PG_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [playgroundTutorial],
  generate: generatePlaygroundBuild,
  achievement: { id: "playground-planner", title: "Playground Planner" },
};
