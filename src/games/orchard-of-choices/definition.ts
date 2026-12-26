import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, OC_AGES, OC_MAX_LEVEL, SKILL, generateOrchard, tutorialItem } from "./generator";

/**
 * Budge's Orchard of Choices — DATA only. Items are generated per round (./generator.ts) from pre-written stories and
 * fixed pools; the guided tutorial is authored. The oldest stop of the Money journey (Market Square, host Budge), ages
 * 12–14. Pedagogy, level table and accuracy notes: docs/worlds/orchard-of-choices.md. Spec: docs/curriculum/money.md §J4.
 *   money.save.compound       Growing Leaves (interest, year balances, simple vs compound, starting early); Ten-Year Plan
 *   money.credit.borrow       Pay-Later Bike (the cost of borrowing, one month's interest, payment plans, a growing balance)
 *   money.credit.record       Pay-Later Bike · record (credit records and scores, concept)
 *   money.invest.risk-return  Orchard Mix (steady vs bumpy, the past is no promise, spreading out)
 *   money.risk.insurance      Umbrella Club (premium, a calm year, deductible and claim)
 *   money.risk.scams          Too-Good Offer (red flags; tell a trusted adult)
 * All money is integer cents and solver-checked (tests/unit/orchard-of-choices.test.ts). Every rate, price, premium and
 * harvest is a game number, and every board says "Simplified model".
 */
export const ocTutorial: Exercise = { ...tutorialItem(), difficulty: 1 };

export const orchardOfChoices: GameDefinition = {
  id: "orchard-of-choices",
  title: "Budge's Orchard of Choices",
  mascot: "budge",
  ages: OC_AGES,
  skillIds: [SKILL.compound, SKILL.borrow, SKILL.record, SKILL.risk, SKILL.insure, SKILL.scams],
  learningObjective:
    "Compute compound growth year by year and compare it with simple interest, explain why starting early matters, work out the total cost of borrowing and one month's interest on a balance (simplified), show from a table that paying only a small amount takes longer and costs more, say what a credit score predicts, compare steady and bumpy growth and explain why a mix lowers the risk (with no promise against losses), work out an insurance pool's premium and what a claim pays after a deductible, and spot the red flags of a too-good offer and tell a trusted adult.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by the helper (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: OC_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [ocTutorial],
  generate: generateOrchard,
  achievement: { id: "orchard-of-choices", title: "Orchard Planner" },
};
