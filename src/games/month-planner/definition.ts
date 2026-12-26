import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, MP_AGES, MP_MAX_LEVEL, SKILL, generateMonthPlanner, tutorialItem } from "./generator";

/**
 * Budge's Month Planner — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored.
 * The 9–12 stop of the Money journey (Market Square, host Budge; Hoot keeps the seed bank, Brix fixes the window).
 * Pedagogy, level table and accuracy notes: docs/worlds/month-planner.md. Spec: docs/curriculum/money.md §J3.
 *   money.earn.wages            Payday (gross, take-home) and the "enough?" finale (levels 0–1)
 *   money.budget.plan           Envelope Planner, Storm Surprise, Opportunity Cost, Month-End Review (fix, leftover, surprise)
 *   money.spend.compare         Best Buy (unit price, the sale)
 *   money.save.simple-interest  Seed Bank (interest, total, who pays)
 *   money.save.banks            Seed Bank (deposit insurance) and "where does the leftover go?"
 * All money is integer cents; every answer is exact and solver-checked (tests/unit/month-planner.test.ts). Prices,
 * pay, deductions and rates are game numbers; deductions and simple interest are labelled simplified models.
 */
export const mpTutorial: Exercise = { ...tutorialItem(), difficulty: 1 };

export const monthPlanner: GameDefinition = {
  id: "month-planner",
  title: "Budge's Month Planner",
  mascot: "budge",
  ages: MP_AGES,
  skillIds: [SKILL.wages, SKILL.budget, SKILL.compare, SKILL.interest, SKILL.banks],
  learningObjective:
    "Work out pay from hours × rate and take-home pay after deductions, build a monthly budget that pays savings first and never plans more than the pay, compare unit prices (and see through a sale that isn't better value), use an emergency fund for a surprise cost, name the opportunity cost of a choice, compute simple interest, and explain why savings in an insured bank or credit union are protected up to a limit.",
  // stepUpAfter 3: an all-first-try round climbs at most two levels beyond its own, so at most two new ideas arrive
  // mid-round, each introduced by its helper (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: MP_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [mpTutorial],
  generate: generateMonthPlanner,
  achievement: { id: "month-planner", title: "Month Planner" },
};
