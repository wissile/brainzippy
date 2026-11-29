import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, FF_AGES, FF_MAX_LEVEL, SKILL, danceBuildExercise, generateFireflyFestival } from "./generator";

/**
 * Toggle's Firefly Festival — DATA only. Items are generated per round (./generator.ts); the guided tutorial is
 * authored (built once from a fixed seed so it is the same for every child). Middle stop of the Coding journey
 * (ages 10–12): five inner games (Firefly Dance, When Tapped, Fruit Sorter, Pixel Lanterns, Gate Counter) and a
 * finale (the Opening Show, then Bug Patrol). Every program is run by the interpreters in ./logic.
 * Pedagogy, level table and review notes: docs/worlds/firefly-festival.md.
 * Skills (packs/firefly-festival declares the new ones; the loop skills live in packs/library-cs):
 *   cs.loop.repeat    Firefly Dance: count, predict, build; the Opening Show        (existing, review)
 *   cs.loop.debug     Firefly Dance: fix a wrong count or body block                (existing)
 *   cs.cond.events    When Tapped: which scripts run, in what order; wire hats      (spec, 1B-AP-10)
 *   cs.cond.if-else   Fruit Sorter: route a fruit; build if / else(-if) rules       (spec, 1B-AP-10)
 *   cs.debug.test     Bug Patrol: the test that catches the bug; the fix that passes all (spec, 1B-AP-15)
 *   cs.data.encode    Pixel Lanterns: binary and run-length codes                   (spec, 1A-AP-09)
 *   cs.var.counter    Gate Counter: tally, reset with if, value vs formula          (spec, 2-AP-11)
 */
// the tutorial: repeat [yellow, dark], the cue card asks for three rounds; the pointing hand rests on the + button
export const ffTutorial: Exercise = { ...danceBuildExercise("count", 0, createRng(20261128), 0, true), difficulty: 1, seed: 17 };

export const fireflyFestival: GameDefinition = {
  id: "firefly-festival",
  title: "Toggle's Firefly Festival",
  mascot: "toggle",
  ages: FF_AGES,
  skillIds: [SKILL.repeat, SKILL.loopDebug, SKILL.events, SKILL.ifElse, SKILL.test, SKILL.encode, SKILL.counter],
  learningObjective:
    "Read, build, test and fix short block programs: repeat blocks that make a light pattern, event scripts that run when their event happens (not in screen order), if / else-if / else rules where exactly one branch runs, codes that turn numbers into pictures, variables that count, reset and store values, and test cases that catch a bug.",
  // stepUpAfter 3: an all-first-try 8-item round climbs at most two bands (after items 3 and 6), so at most two new
  // inner games arrive mid-round, each explained by Fenn the first time it appears (skin.helper.explainKey)
  progression: { roundLength: BAND, maxLevel: FF_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [ffTutorial],
  generate: generateFireflyFestival,
  achievement: { id: "festival-coder", title: "Festival Coder" },
};
