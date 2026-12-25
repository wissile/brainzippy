import type { ContentPack } from "../../types";

/**
 * Budge's Orchard of Choices (ages 12–14), the oldest stop of the Money journey (Market Square, host Budge). Plan:
 * docs/curriculum/money.md §J4 (world) and §J5 (registry) · world doc docs/worlds/orchard-of-choices.md.
 * Trees are a metaphor; every season is pre-written; every rate, price, premium and harvest is a game number; every
 * board says "Simplified model". No real product, ticker, fund, company, bank, app, payment brand or cryptocurrency.
 *
 * Declares (§J5, "Declared in: orchard-of-choices") three new topics, money.credit, money.invest and money.risk, and six
 * skills. Outside prerequisites end at age 12 or below, so a new 12–14 child can play on day one (unit-tested):
 *   money.save.compound       → money.save.simple-interest (Month Planner, 10–12)
 *   money.credit.borrow       → money.save.simple-interest
 *   money.credit.record       → money.credit.borrow (this world)
 *   money.invest.risk-return  → money.save.compound (this world)
 *   money.risk.insurance      → money.budget.plan (Month Planner, 9–12)
 *   money.risk.scams          → cyber.scam.clues (library-cyber, 7–11)
 */
const pack: ContentPack = {
  id: "orchard-of-choices",
  title: "Budge's Orchard of Choices (money, ages 12–14)",
  topics: [
    { id: "money.credit", subject: "money", title: "Borrowing and credit", description: "The cost of borrowing, interest from an APR, payment plans and credit records (concepts)." },
    { id: "money.invest", subject: "money", title: "Risk and return", description: "Steady and bumpy growth, why past results promise nothing, and why spreading out lowers risk (concepts)." },
    { id: "money.risk", subject: "money", title: "Insurance and scams", description: "Insurance as many people sharing a rare cost, premiums, deductibles and claims, and spotting too-good offers." },
    // ---- TEMPORARY STUB (remove when packs/pretend-shop and packs/month-planner merge; they declare these, §J5) ----
    { id: "money.save", subject: "money", title: "Saving and interest", description: "Saving a little at a time, saving goals, and interest: simple then compound." },
    { id: "money.budget", subject: "money", title: "Budgeting", description: "Budgets where planned spending fits the income, and opportunity cost." },
    // ---- END TEMPORARY STUB ----
  ],
  skills: [
    {
      id: "money.save.compound",
      title: "Compound growth",
      topic: "money.save",
      ages: [12, 14],
      prerequisites: ["money.save.simple-interest"],
      objective: "Compute compound growth year by year, compare it with simple interest, and explain why starting early matters.",
    },
    {
      id: "money.credit.borrow",
      title: "The cost of borrowing",
      topic: "money.credit",
      ages: [12, 14],
      prerequisites: ["money.save.simple-interest"],
      objective: "Work out the total cost of borrowing and one month's interest from an APR (simplified), and show from a table that a smaller payment takes longer and costs more.",
    },
    {
      id: "money.credit.record",
      title: "Credit reports and scores (concept)",
      topic: "money.credit",
      ages: [12, 14],
      prerequisites: ["money.credit.borrow"],
      objective: "Explain that a credit record is a history of paying back what was borrowed and that a credit score predicts paying back on time (for when you're an adult).",
    },
    {
      id: "money.invest.risk-return",
      title: "Risk, return and spreading out",
      topic: "money.invest",
      ages: [12, 14],
      prerequisites: ["money.save.compound"],
      objective: "Compare steady and bumpy growth by their ups and downs and their totals, explain that past results promise nothing, and show why a mix lowers the damage from one bad season without removing risk.",
    },
    {
      id: "money.risk.insurance",
      title: "Insurance as shared risk",
      topic: "money.risk",
      ages: [12, 14],
      prerequisites: ["money.budget.plan"],
      objective: "Explain insurance as many people sharing the cost of rare events, and work out a simplified premium and what a claim pays after a deductible.",
    },
    {
      id: "money.risk.scams",
      title: "Too-good offers",
      topic: "money.risk",
      ages: [12, 14],
      prerequisites: ["cyber.scam.clues"],
      objective: "Spot the red flags of a too-good-to-be-true money offer (big promises with no risk, a rush, a crowd, a stranger, a secret, a strange way to pay) and choose to tell a trusted adult.",
    },
    // ---- TEMPORARY STUB (remove when packs/month-planner merges; it declares these, §J5) ----
    {
      id: "money.save.simple-interest",
      title: "Simple interest",
      topic: "money.save",
      ages: [10, 12],
      prerequisites: [],
      objective: "Compute simple interest: the starting amount × the rate × the years.",
    },
    {
      id: "money.budget.plan",
      title: "Making a budget",
      topic: "money.budget",
      ages: [9, 12],
      prerequisites: [],
      objective: "Build a budget where planned spending is no more than income, and name the opportunity cost.",
    },
    // ---- END TEMPORARY STUB ----
  ],
  worlds: [
    {
      id: "orchard-of-choices",
      subject: "money",
      topic: "money.invest",
      skills: ["money.save.compound", "money.credit.borrow", "money.credit.record", "money.invest.risk-return", "money.risk.insurance", "money.risk.scams"],
      ages: [12, 14],
      maxLevel: 11,
      title: "Budge's Orchard of Choices",
      gameType: "money game",
      blurb: "Plan the village orchard for ten years with Budge: grow the fund, pay for a bike, spread the risk and spot a too-good offer.",
      parentDescription:
        "A money world for older children in Budge's village orchard, where kinds of tree stand for kinds of saving and investing. In Growing Leaves they work out compound interest year by year, compare it with simple interest and see why starting early adds up. On the Pay-Later Bike they work out the total cost of borrowing, one month's interest from an APR, and compare payment plans to see that a smaller payment takes longer and costs more; they also learn what a credit record shows, for when they're adults. In the Orchard Mix they compare steady and bumpy trees over pre-written seasons, learn that past seasons promise nothing about the future, and see why a mix drops less in a frost while still being able to lose. In the Umbrella Club they work out a simple insurance premium and what a claim pays after a deductible. At the Too-Good Offer they spot the red flags in a made-up message and choose to tell a trusted adult. Every round ends with a Ten-Year Plan that brings the jobs together. Simplified models: interest is added once a year, card interest once a month, and premiums leave out the insurer's costs. Game numbers: real rates, prices and returns vary. No real money, purchases, products, banks, apps or cryptocurrency, and no randomness: every outcome is written in advance and explained. Wrong answers get a hint that names the likely mix-up, then a worked example.",
      characters: ["budge", "rumble", "fenn"],
      load: () => import("../../../games/orchard-of-choices/OrchardOfChoices"),
      loadDefinition: () => import("../../../games/orchard-of-choices/definition").then((m) => m.orchardOfChoices),
      voice: "src/games/orchard-of-choices/voice.json",
    },
  ],
};

export default pack;
