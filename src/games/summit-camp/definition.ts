import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, SC_AGES, SC_MAX_LEVEL, SKILL, generateSummit, tutorialItem } from "./generator";

/**
 * Snug's Summit Camp — DATA only. Items are generated per round (./generator.ts) from the authored banks in ./data.ts;
 * the guided tutorial is built once from a fixed seed. The oldest stop of the Feelings journey ("Understand feelings
 * with Snug", Calm Cove), ages 12–14. Spec: docs/curriculum/social-emotional.md §J4; world doc docs/worlds/summit-camp.md.
 *   sel.team.roles        Team Roles (match tasks to strengths; make room for a quiet teammate); Route Briefing (finale L0–5)
 *   sel.persp.tone        Read the Message (a short reply can be read more than one way; a clear, kind message)
 *   sel.calm.stress       Stress Toolkit (body signs: the body getting ready; a helpful step)
 *   sel.persist.strategy  Goal Ladder (order by what depends on what; adjust after a setback)   (treehouse-talks; reused)
 *   sel.decide.pressure   Pressure Point (say no and keep the friendship; a photo someone didn't agree to)
 *   sel.help.peer         Summit Debrief (alone, a friend, or a trusted adult; a friend's unsafe secret) (finale L6+)
 * Skill practice through a fictional camping trip: not therapy or assessment; it never asks about the learner's own life.
 */
export const scTutorial: Exercise = { ...tutorialItem(), difficulty: 1 };

export const summitCamp: GameDefinition = {
  id: "summit-camp",
  title: "Snug's Summit Camp",
  mascot: "snug",
  ages: SC_AGES,
  skillIds: [SKILL.team, SKILL.tone, SKILL.stress, SKILL.persist, SKILL.pressure, SKILL.peer],
  learningObjective:
    "Match tasks to teammates' strengths and include a quiet teammate, read how a message might land and choose a clearer, kinder version, recognise body signs of stress and choose a helpful step, order a plan's steps and adjust it after a setback, say no to mild pressure while keeping the friendship (including not joining in with a photo someone didn't agree to), and judge which problems to handle alone, talk over with a friend or take to a trusted adult, including a friend's secret about being unsafe.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most; each idea is explained the first time it appears
  progression: { roundLength: BAND, maxLevel: SC_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [scTutorial],
  generate: generateSummit,
  achievement: { id: "summit-camp", title: "Summit Team" },
};
