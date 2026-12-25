import type { ContentPack } from "../../types";

/**
 * Budge's Month Planner (ages 9–12), the fourth stop of the Money journey (Market Square, host Budge). Plan:
 * docs/curriculum/money.md §J3 (world) and §J5 (registry) · world doc docs/worlds/month-planner.md.
 * Prices, pay, deductions and interest rates are game numbers; "deductions" and simple interest are labelled
 * simplified models. Every answer is exact (integer cents) and solver-checked (tests/unit/month-planner.test.ts).
 *
 * Declares (§J5, "Declared in: month-planner") two new topics, money.earn and money.budget, and five skills. Outside
 * prerequisites end at age 9 or below, so a new 9–11 child can play on day one (unit-tested with the daily planner):
 *   money.earn.wages            → none (spec: math.mult.arrays, dropped by §J5 so day one isn't locked)
 *   money.budget.plan           → money.earn.wages (here), money.spend.needs-wants (packs/pretend-shop, ages 4–9)
 *   money.spend.compare         → none
 *   money.save.simple-interest  → none
 *   money.save.banks            → money.save.goal (packs/three-jars, ages 5–8)
 */
const pack: ContentPack = {
  id: "month-planner",
  title: "Budge's Month Planner (money, ages 9–12)",
  topics: [
    { id: "money.earn", subject: "money", title: "Earning income", description: "Pay from hours worked and an hourly rate, and take-home pay after deductions." },
    { id: "money.budget", subject: "money", title: "Budgeting", description: "Monthly plans that pay savings first, never spend more than the pay, keep an emergency fund and name what a choice gives up." },
    // ---- TEMPORARY stub (remove at integration): these two topics are declared by packs/pretend-shop (§J5), which is
    // being built in parallel. They are here only so this pack's skills resolve on its own branch.
    { id: "money.spend", subject: "money", title: "Spending choices", description: "Needs and fun extras, comparing prices and better value." },
    { id: "money.save", subject: "money", title: "Saving and interest", description: "Saving a little at a time, saving goals, interest and keeping savings safe." },
    // ---- end TEMPORARY stub
  ],
  skills: [
    {
      id: "money.earn.wages",
      title: "Earning pay",
      topic: "money.earn",
      ages: [9, 12],
      prerequisites: [],
      objective: "Work out pay as hours worked times the hourly rate, and take-home pay as pay minus deductions (taxes and other deductions as one amount, a simplified model).",
    },
    {
      id: "money.budget.plan",
      title: "Making a budget",
      topic: "money.budget",
      ages: [9, 12],
      prerequisites: ["money.earn.wages", "money.spend.needs-wants"],
      objective: "Build a monthly budget that pays savings first and never plans more than the pay, use an emergency fund for a surprise cost, and name the opportunity cost of a choice.",
    },
    {
      id: "money.spend.compare",
      title: "Comparing prices",
      topic: "money.spend",
      ages: [9, 12],
      prerequisites: [],
      objective: "Compare packs by the price for one item to find the better value, and check whether a sale is really a better deal.",
    },
    {
      id: "money.save.simple-interest",
      title: "Simple interest",
      topic: "money.save",
      ages: [10, 12],
      prerequisites: [],
      objective: "Compute simple interest as the money saved times the yearly rate times the years, and the total after interest.",
    },
    {
      id: "money.save.banks",
      title: "Banks and deposit insurance",
      topic: "money.save",
      ages: [10, 12],
      prerequisites: ["money.save.goal"],
      objective: "Explain why people keep savings in insured banks and credit unions: deposits are protected, up to a limit, even if the bank closes, and they can earn interest; cash at home is not protected by deposit insurance.",
    },
    // ---- TEMPORARY stub (remove at integration): declared by packs/pretend-shop (needs-wants) and packs/three-jars
    // (save.goal) per §J5, both built in parallel. Same ids, ages and topics as §J5, so the prerequisites above resolve.
    { id: "money.spend.needs-wants", title: "Needs and fun extras", topic: "money.spend", ages: [4, 9], prerequisites: [], objective: "Sort things into needs and fun extras and explain a choice." },
    { id: "money.save.goal", title: "Saving for a goal", topic: "money.save", ages: [5, 8], prerequisites: [], objective: "Work out how long it takes to reach a saving goal." },
    // ---- end TEMPORARY stub
  ],
  worlds: [
    {
      id: "month-planner",
      subject: "money",
      topic: "money.budget",
      skills: ["money.earn.wages", "money.budget.plan", "money.spend.compare", "money.save.simple-interest", "money.save.banks"],
      ages: [9, 12],
      maxLevel: 9,
      title: "Budge's Month Planner",
      gameType: "money game",
      blurb: "Plan a whole month with Budge: pay, envelopes, best buys, a storm surprise and Hoot's seed bank.",
      parentDescription:
        "A money world about one month at the Seaside Hut, where Budge has a summer job. On Payday, children work out pay from hours times an hourly rate and take-home pay after deductions (shown as one amount: a simplified model). In the Envelope Planner they choose a plan that spends no more than the pay and work out what is left after paying savings first. At Best Buy they compare packs by the price for one and check whether a \"Sale!\" is really a better deal. A storm cracks the hut's window, so they use the emergency fund for the repair, and they name the opportunity cost of a choice. At Hoot's seed bank they compute simple interest (a simplified model, paid once a year) and learn that money deposited in FDIC-insured banks and federally insured credit unions is protected by deposit insurance, up to a limit. Every round ends with the Month-End Review on a four-week calendar (a simplified model: a month shown as 4 weeks with the same spending each week). Game numbers: real prices, pay and interest rates vary. No real money, purchases, banks or product recommendations. Wrong answers get a hint that names the likely mix-up, then a worked example.",
      characters: ["budge", "hoot", "brix"],
      load: () => import("../../../games/month-planner/MonthPlanner"),
      loadDefinition: () => import("../../../games/month-planner/definition").then((m) => m.monthPlanner),
      voice: "src/games/month-planner/voice.json",
    },
  ],
};

export default pack;
