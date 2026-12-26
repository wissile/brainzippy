import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, SKILL, TB_AGES, TB_MAX_LEVEL, TUTORIAL, TUTORIAL_SEED, generateTwoSidesBridge, nameExercise } from "./generator";

/**
 * Snug's Two-Sides Bridge — DATA only. Items are generated per round from the authored bank (./bank.ts, ./generator.ts);
 * the guided tutorial (Puff's own kite) is built once from a fixed seed, so it is the same for every child. Third stop of
 * the Feelings journey (ages 6–9, after Feelings Garden 4–7, before Treehouse Talks 9–12). Six inner games at Wobble Creek
 * (Feeling Words, Two Sides, Good Listener, A Real Sorry, Help Signal) and the Bridge Opening finale. Skill practice
 * through stories, not therapy or assessment. Pedagogy, level table and review flags: docs/worlds/two-sides-bridge.md;
 * plan: docs/curriculum/social-emotional.md J2, J5, J6.
 * Skills (declared in packs/two-sides-bridge unless noted):
 *   sel.feel.more        Feeling Words: proud, excited, disappointed; then frustrated, nervous, lonely   (library-sel)
 *   sel.persp.two-sides  Two Sides: the same event, two feelings; a joke that felt different            (library-sel)
 *   sel.kind.notice      Bridge Opening: an idea that fits what each friend wanted                     (library-sel)
 *   sel.talk.listen      Good Listener: what listening looks like, a follow-up question                (spec, 6–11)
 *   sel.talk.apology     A Real Sorry: says what happened and makes it right; what's missing          (spec, 6–10)
 *   sel.help.ask         Help Signal: try first, ask for help, tell a trusted grown-up; keep telling   (spec, 6–12)
 */
const tutorialItem = nameExercise(TUTORIAL, 0, createRng(TUTORIAL_SEED), 0, 0, { tut: true });
// the tutorial: proud, disappointed, excited; the pointing hand rests on "proud"
export const twoSidesTutorial: Exercise = { ...tutorialItem, difficulty: 1, tutorial: true };

export const twoSidesBridge: GameDefinition = {
  id: "two-sides-bridge",
  title: "Snug's Two-Sides Bridge",
  mascot: "snug",
  ages: TB_AGES,
  skillIds: [SKILL.more, SKILL.sides, SKILL.kind, SKILL.listen, SKILL.apology, SKILL.help],
  learningObjective:
    "Name finer feelings (proud, excited, disappointed, frustrated, nervous, lonely), including two at once; show that two friends can feel differently about the same event and that a joke can feel different to each friend; choose what might help each friend; tell what listening looks like and ask a follow-up question; choose a real sorry and what it is missing; and sort problems into try first, ask for help, and tell a trusted grown-up right away, telling another grown-up if the first can't help.",
  // stepUpAfter 3: an all-first-try round climbs at most two bands; each inner game is explained the first time it appears
  progression: { roundLength: BAND, maxLevel: TB_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [twoSidesTutorial],
  generate: generateTwoSidesBridge,
  achievement: { id: "bridge-builder", title: "Bridge Builder" },
};
