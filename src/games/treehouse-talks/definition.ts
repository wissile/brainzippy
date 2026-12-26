import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, SKILL, TT_AGES, TT_MAX_LEVEL, generateTreehouse, tutorialItem } from "./generator";

/**
 * Snug's Treehouse Talks — DATA only. Items are generated per round (./generator.ts) from the authored bank (./bank.ts);
 * the guided tutorial is authored. The 9–12 stop of the Feelings journey (Calm Cove, host Snug, helper Rumble).
 * Pedagogy, level table and review flags: docs/worlds/treehouse-talks.md. Spec: docs/curriculum/social-emotional.md §J3.
 *   sel.talk.i-statement    I-Statement Builder (calm · pick · build); Council Opening (finale, levels 0–3)
 *   sel.talk.listen         Say It Back
 *   sel.conflict.steps      Talk-It-Out Steps (next · order); Fair Idea; Council Decision (finale, levels 4–9)
 *   sel.persist.strategy    Stuck Board (strategy · plan)
 *   sel.decide.consequence  Crossroads (who · when)
 * Skill practice through stories, not therapy or assessment: the player picks words and ideas for named Critter Crew
 * friends and is never asked about their own feelings or life.
 */
export const ttTutorial: Exercise = { ...tutorialItem(), difficulty: 1 };

export const treehouseTalks: GameDefinition = {
  id: "treehouse-talks",
  title: "Snug's Treehouse Talks",
  mascot: "snug",
  ages: TT_AGES,
  skillIds: [SKILL.i, SKILL.listen, SKILL.steps, SKILL.persist, SKILL.decide],
  learningObjective:
    "Tell an I-statement from blame and build one (a feeling, what happened and a request), say back what someone said to show they were heard, use the talk-it-out steps (cool down, say what you need, say back, think of ideas, choose a fair one), pick an idea that meets both people's needs, choose a new strategy when stuck and plan the steps of a project, and sort the consequences of a choice for the chooser and for others, today and on another day.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new forms arrive mid-round, each
  // introduced by the helper (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: TT_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [ttTutorial],
  generate: generateTreehouse,
  achievement: { id: "treehouse-talks", title: "Council Chair" },
};
