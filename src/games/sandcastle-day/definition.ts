import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, SD_AGES, SD_MAX_LEVEL, SKILL, TUTORIAL_SEED, feelExercise, generateSandcastleDay } from "./generator";

/**
 * Snug's Sandcastle Day — DATA only. Items are generated per round from the authored scenario bank (./bank.ts,
 * ./generator.ts); the guided tutorial is authored (Puff on the swing: happy, sad or angry; the pointing hand rests on
 * happy). First stop of the Feelings journey ("Understand feelings with Snug", library `sel`, Calm Cove), ages 3–5.
 * Skill practice through stories, not therapy or assessment. Pedagogy, level table and review flags:
 * docs/worlds/sandcastle-day.md; plan: docs/curriculum/social-emotional.md J1, J5, J6.
 * Skills:
 *   sel.feel.basic     Feeling Faces (feel, who) and the photo-smiles finale    (library-sel; widened to 3–6 in J5)
 *   sel.friend.share   Whose Turn?, Share the Snack, one special thing          (declared in packs/sandcastle-day)
 *   sel.friend.join    Can I Play? (join, no thanks) and the include finale     (declared in packs/sandcastle-day)
 *   sel.calm.strategy  Wave Breaths                                             (library-sel; widened to 3–8 in J5)
 */
export const sandcastleTutorial: Exercise = { ...feelExercise(0, createRng(TUTORIAL_SEED), 0, undefined, true), tutorial: true, difficulty: 1, seed: 26 };

export const sandcastleDay: GameDefinition = {
  id: "sandcastle-day",
  title: "Snug's Sandcastle Day",
  mascot: "snug",
  ages: SD_AGES,
  skillIds: [SKILL.feel, SKILL.share, SKILL.join, SKILL.calm],
  learningObjective:
    "Read how a friend might feel from a clear face in a clear scene, find whose turn is next in a line, choose a friendly way to join a game, give one snack to each friend, pick a calm and safe idea for a cross friend, say no kindly, share one special thing by taking turns or playing together, and invite a friend who is on their own.",
  // stepUpAfter 3: an all-first-try round climbs at most two bands; Rumble explains each kind of item the first time it appears
  progression: { roundLength: BAND, maxLevel: SD_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [sandcastleTutorial],
  generate: generateSandcastleDay,
  achievement: { id: "sandcastle-friend", title: "Sandcastle Friend" },
};
