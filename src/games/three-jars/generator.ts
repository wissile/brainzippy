import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, hashSeed, type Rng } from "../../engine/rng";
import {
  BIG_FIRST, COIN, COINS, EQUAL_PLAN, HALVES, JAR_WORD, PLANS, UNEQUAL_PLANS, THINGS, TOYS, TOY_IDS, TRIPS, TRIP_IDS,
  count, fmt, jarKey, jarOf, jarParams, jarWords, jarsOf, kinds, lookWords, partsOf, planWords, split, value, weeksTo, words,
  type Coin, type Jar, type JarName, type Plan, type Saver, type ThingId, type ToyId, type TripId,
} from "./model";

/**
 * Budge's Three Jars — procedural exercises. PURE: same (level, rng, index, band) → same exercise.
 * Six inner games on Budge's burrow shelf (docs/curriculum/money.md J2): Coin Detective (value, most, match), Count the
 * Jar (same kind, mixed), Toy Fair (buy, enough, how much more), Packing Time (needs and fun extras), Split the Jars
 * (halves, an unequal plan) and the Goal Chart finale. Each exercise names its form in `params.mode`. Index 0–6 of a
 * band hold the level's forms (newest first); index 7 is the Goal Chart (`closer`). Every amount is integer cents.
 *
 *   Lv  new idea (one; content review M2)          the band's seven slots                                     · Goal Chart
 *   0   tutorial: penny 1¢ and nickel 5¢               value goal value goal value goal value                     · coins (numbered)
 *   1   the small dime is worth more                   most value goal most value most value                      · coins
 *   2   count a jar of one coin kind                   same value most same most value same                       · coins
 *   3   which toy can he buy                           buy same most buy goal same most                           · coins
 *   4   10¢ a week                                     goal buy same most goal same buy                           · 10¢ a week
 *   5   needs vs fun extras for a trip                 sort buy same sort most buy sort                           · 10¢ a week
 *   6   split in halves                                halves sort buy halves same most halves                    · 10¢ a week
 *   7   three equal jars (Share appears)               plan halves sort plan buy same plan                        · 10¢ a week
 *   8   the quarter                                    match value most match sort (halves|plan) value            · 10¢ a week
 *   9   dimes, up to $1                                same buy (halves|plan) same match sort buy                 · 10¢ a week
 *   10  $1 a week (the toy note)                       goal same match buy goal sort (halves|plan)                · $1 a week
 *   11  count mixed coins, worth-the-most first        mixed match buy mixed sort (halves|plan) mixed             · $1 a week
 *   12  enough, exactly enough or not enough           enough mixed buy enough sort (halves|plan) enough          · $1 a week
 *   13  how much more                                  more enough mixed more sort match more                     · $1 a week
 *   14  unequal plans (2 : 1 : 1, 3 : 1 : 1)            plan (value|most|match) mixed plan (buy|enough|more) sort plan · $1 a week
 *   15  a head start                                   as level 14                                                · head start
 *   16  two savers                                     as level 14                                                · head start | two savers
 *
 * No repeats in a round: a round plan (one per round seed, `roundPlan`) deals every bank (coins, jars, toys, trips,
 * splits, goals) level by level, slot by slot, always taking the entry used longest ago, so items close together in
 * the round never share a jar, a toy, a trip or a goal. Pacing: a level's new forms share the variety key "new", so
 * the round picker serves one of them first and then forms the child knows. Rumble, Puff or Budge explains every form
 * the first time it appears in a round.
 */
export const TJ_AGES = [5, 8] as const;
export const SKILL = {
  value: "money.coins.value",
  count: "money.coins.count",
  afford: "money.spend.afford",
  needs: "money.spend.needs-wants",
  jars: "money.save.jars",
  goal: "money.save.goal",
} as const;

export type Form = "value" | "most" | "match" | "same" | "mixed" | "buy" | "enough" | "more" | "sort" | "halves" | "plan" | "goal";
/** Order matters (params.mode is the index): new forms are appended. */
export const FORMS: readonly Form[] = ["value", "most", "match", "same", "mixed", "buy", "enough", "more", "sort", "halves", "plan", "goal"];
export type Game = "coin-detective" | "count-jar" | "toy-fair" | "camping" | "split-jars" | "goal-chart";
export const GAME_OF: Record<Form, Game> = {
  value: "coin-detective", most: "coin-detective", match: "coin-detective",
  same: "count-jar", mixed: "count-jar",
  buy: "toy-fair", enough: "toy-fair", more: "toy-fair",
  sort: "camping",
  halves: "split-jars", plan: "split-jars",
  goal: "goal-chart",
};
export const GAME_TITLE: Record<Game, string> = {
  "coin-detective": "Coin Detective", "count-jar": "Count the Jar", "toy-fair": "Toy Fair", camping: "Packing Time", "split-jars": "Split the Jars", "goal-chart": "Goal Chart",
};
export const SKILL_OF: Record<Form, string> = {
  value: SKILL.value, most: SKILL.value, match: SKILL.value,
  same: SKILL.count, mixed: SKILL.count,
  buy: SKILL.afford, enough: SKILL.afford, more: SKILL.afford,
  sort: SKILL.needs,
  halves: SKILL.jars, plan: SKILL.jars,
  goal: SKILL.goal,
};

// ---------------------------------------------------------------- levels

export type Slot = Form | readonly Form[];
const TOP: readonly Slot[] = ["plan", ["value", "most", "match"], "mixed", "plan", ["buy", "enough", "more"], "sort", "plan"];
export const TJ_LEVELS: readonly (readonly Slot[])[] = [
  ["value", "goal", "value", "goal", "value", "goal", "value"],
  ["most", "value", "goal", "most", "value", "most", "value"],
  ["same", "value", "most", "same", "most", "value", "same"],
  ["buy", "same", "most", "buy", "goal", "same", "most"],
  ["goal", "buy", "same", "most", "goal", "same", "buy"],
  ["sort", "buy", "same", "sort", "most", "buy", "sort"],
  ["halves", "sort", "buy", "halves", "same", "most", "halves"],
  ["plan", "halves", "sort", "plan", "buy", "same", "plan"],
  ["match", "value", "most", "match", "sort", ["halves", "plan"], "value"],
  ["same", "buy", ["halves", "plan"], "same", "match", "sort", "buy"],
  ["goal", "same", "match", "buy", "goal", "sort", ["halves", "plan"]],
  ["mixed", "match", "buy", "mixed", "sort", ["halves", "plan"], "mixed"],
  ["enough", "mixed", "buy", "enough", "sort", ["halves", "plan"], "enough"],
  ["more", "enough", "mixed", "more", "sort", "match", "more"],
  TOP,
  TOP,
  TOP,
];
export const TJ_MAX_LEVEL = TJ_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the Goal Chart. */
export const BAND = 8;
export const clampLevel = (level: number) => Math.max(0, Math.min(TJ_MAX_LEVEL, Math.floor(level) || 0));
/** Every form a slot can hold (index 7: the Goal Chart). */
export function candidatesAt(level: number, index: number): readonly Form[] {
  if (index % BAND === BAND - 1) return ["goal"];
  const slot = TJ_LEVELS[clampLevel(level)]![index % BAND]!;
  return typeof slot === "string" ? [slot] : slot;
}
const roundSeed = (band?: GeneratorBand) => band?.round ?? band?.seed ?? 0;
/** The form this slot holds in this round (a turn-taking slot is chosen by the round seed). */
export function formAt(level: number, index: number, band?: GeneratorBand): Form {
  const c = candidatesAt(level, index);
  return c.length === 1 ? c[0]! : c[hashSeed(roundSeed(band), "tj-turn", clampLevel(level), index % BAND) % c.length]!;
}
export const formsOfLevel = (level: number): Form[] => [...new Set([...TJ_LEVELS[clampLevel(level)]!.flatMap((s) => (typeof s === "string" ? [s] : [...s])), "goal" as Form])];
/** The level that introduces each form. */
export const INTRO: Record<Form, number> = Object.fromEntries(FORMS.map((f) => [f, TJ_LEVELS.findIndex((_, l) => formsOfLevel(l).includes(f))])) as Record<Form, number>;
export const NEW_VARIETY = "new";
export const varietyOf = (f: Form, level: number): string => (INTRO[f] === level ? NEW_VARIETY : f);

/** The levels that bring in an idea a form keeps using (one new idea per level). */
export const QUARTER_LEVEL = 8;
export const DIME_JAR_LEVEL = 9;
export const MIXED_LEVEL = 11;
export const UNEQUAL_LEVEL = 14;
/** What each level allows (money.md J2.4, re-paced in the content review M2). */
export const valueCoins = (lv: number): Coin[] => (lv === 0 ? [1, 5] : lv < QUARTER_LEVEL ? [1, 5, 10] : [...COINS]);
/** One-kind jars (Count the Jar · same, Toy Fair · buy before mixed jars, Split the Jars). Dimes from level 9. */
export const oneKindCoins = (lv: number): Coin[] => (lv < DIME_JAR_LEVEL ? [1, 5] : [1, 5, 10]);
export type GoalKind = "coins" | "dimes" | "dollars" | "start" | "race";
/** The Goal Chart's band: one penny a week (0–3), 10¢ a week (4–9), $1 a week (10–14), a head start (15), or two savers (16). */
export const goalKindsOf = (lv: number): GoalKind[] => (lv <= 3 ? ["coins"] : lv <= 9 ? ["dimes"] : lv <= 14 ? ["dollars"] : lv === 15 ? ["start"] : ["start", "race"]);

// ---------------------------------------------------------------- banks

/** Every one-kind jar: 2–10 pennies, nickels or dimes (≤ $1). */
export const ONE_KIND: readonly Jar[] = ([1, 5, 10] as Coin[]).flatMap((c) => Array.from({ length: 9 }, (_, i) => jarOf({ [c]: i + 2 })));
/**
 * Every mixed jar the world uses: at least two kinds, 3–10 coins, at most 5 pennies; dimes, nickels and pennies up to
 * 99¢, or with 1–3 quarters up to $1.00 (from level 11).
 */
function mixedJars(): Jar[] {
  const out: Jar[] = [];
  for (let q = 0; q <= 3; q++)
    for (let d = 0; d <= 9; d++)
      for (let n = 0; n <= 9; n++)
        for (let p = 0; p <= 5; p++) {
          const j = jarOf({ 25: q, 10: d, 5: n, 1: p });
          const c = count(j);
          if (c < 3 || c > 10 || kinds(j).length < 2) continue;
          if (q === 0 ? value(j) > 99 : value(j) > 100) continue;
          out.push(j);
        }
  return out;
}
export const MIXED: readonly Jar[] = mixedJars();
export const hasQuarter = (j: Jar) => j[25] > 0;
/** Halves (from level 6): an even number (4–10) of one kind; pennies or nickels, dimes too from level 9. */
export interface HalfSetup { coin: Coin; n: number }
export const HALF_SETUPS: readonly HalfSetup[] = ([1, 5, 10] as Coin[]).flatMap((coin) => [4, 6, 8, 10].map((n) => ({ coin, n })));
/** Plans: 1 : 1 : 1 from level 7, then 2 : 1 : 1 or 3 : 1 : 1 from level 14, with k coins of one kind per part (at most 10 coins). */
export interface PlanSetup { plan: number; coin: Coin; k: number }
export const PLAN_SETUPS: readonly PlanSetup[] = PLANS.flatMap((p, plan) => ([1, 5, 10] as Coin[]).flatMap((coin) => [1, 2, 3].filter((k) => k * partsOf(p) <= 10).map((k) => ({ plan, coin, k }))));
/** Goals by band. Coins: 3–10 coins (spec 3–6, widened so a round never repeats a goal) at one coin a week. Dimes: 20–60¢ at 10¢. Dollars: $3–$10 at $1. */
export const COIN_GOALS: readonly number[] = [3, 4, 5, 6, 7, 8, 9, 10];
export { EQUAL_PLAN, UNEQUAL_PLANS };
export const DIME_GOALS: readonly number[] = [20, 30, 40, 50, 60];
export const DOLLAR_GOALS: readonly number[] = [300, 400, 500, 600, 700, 800, 900, 1000];
/** Head starts: $2–$4 saved, $1 a week, 2–8 weeks to a goal of at most $10 (so G ÷ R is never w ± 1). */
export const START_GOALS: readonly Saver[] = [200, 300, 400].flatMap((start) => [2, 3, 4, 5, 6, 7, 8].filter((w) => start + 100 * w <= 1000).map((w) => ({ start, rate: 100, goal: start + 100 * w })));
/**
 * Two savers, Bobbo and Rumble, saving for the same goal ($5–$10): head starts $0–$4, $1 or $2 a week, whole weeks
 * 2–8 each. The one with the bigger head start or the bigger weekly amount is not always first, and about a quarter of
 * the races end in the same week.
 */
export interface Race { a: Saver; b: Saver }
function races(): Race[] {
  const out: Race[] = [];
  const savers = (goal: number): Saver[] => [0, 100, 200, 300, 400].flatMap((start) => [100, 200].map((rate) => ({ start, rate, goal }))).filter((s) => (s.goal - s.start) % s.rate === 0 && weeksTo(s) >= 2 && weeksTo(s) <= 8);
  for (let goal = 500; goal <= 1000; goal += 100)
    for (const a of savers(goal))
      for (const b of savers(goal)) {
        if (a.start === b.start && a.rate === b.rate) continue;
        // the race is worth reading only when one has the bigger head start and the other saves more each week: neither
        // alone decides (no saver has both, content review L3)
        if ((a.start - b.start) * (a.rate - b.rate) >= 0) continue;
        out.push({ a, b });
      }
  return out;
}
export const RACES: readonly Race[] = races();

/**
 * One dealt item: what the slot's form draws from its banks. Every field is optional; each form reads its own.
 */
export interface Deal {
  form: Form;
  coin?: Coin;
  /** Coin Detective · value before the quarter: [coin, then the three cards in order]. */
  cards?: readonly number[];
  /** Coin Detective · most: the three coins, and whether it asks for the least. */
  set?: readonly Coin[];
  least?: boolean;
  /** Where the right card goes (0–2), turning round slot by slot so it lands in every position. */
  pos?: number;
  jar?: Jar;
  toys?: readonly ToyId[];
  /** Toy Fair: the right tag is exactly the jar (buy), or the outcome (enough). */
  exact?: boolean;
  outcome?: "some" | "exact" | "short";
  trip?: TripId;
  half?: HalfSetup;
  plan?: PlanSetup;
  ask?: JarName;
  goal?: Saver;
  goalKind?: GoalKind;
  goalCoin?: Coin;
  race?: Race;
}

/** Least-recently-used dealing: the entry used longest ago (never used first), ties in the round's shuffle order. */
/** Coin Detective · value before the quarter (level 8): a coin and the order of the 1¢, 5¢ and 10¢ cards (every order). */
export interface ValueCards { coin: Coin; cards: readonly number[] }
const perms = (xs: readonly number[]): number[][] => (xs.length <= 1 ? [[...xs]] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
export const VALUE_CARDS: readonly ValueCards[] = ([1, 5, 10] as Coin[]).flatMap((coin) => perms([1, 5, 10]).map((cards) => ({ coin, cards: [coin, ...cards] })));
export const TUTORIAL_CARDS = [1, 1, 5, 10] as const;
/** From level 8: a coin and two other values (5¢ always with the dime), in every order. */
export const VALUE_CARDS_Q: readonly ValueCards[] = COINS.flatMap((coin) => {
  const rest = COINS.filter((v) => v !== coin);
  const pairs = coin === 10 ? [[5, 1], [5, 25]] : [[rest[0]!, rest[1]!], [rest[0]!, rest[2]!], [rest[1]!, rest[2]!]];
  return pairs.flatMap((pr) => perms([coin, ...pr]).map((cards) => ({ coin, cards: [coin, ...cards] })));
});
/** Coin Detective · most: three coins in every order (the quarter sets from level 14). J2.4's "the least" variant is left out (one new idea per level, content review M2). */
export interface MostCards { coins: readonly Coin[]; least: boolean }
export const MOST_EARLY: readonly MostCards[] = perms([1, 5, 10]).map((p) => ({ coins: p as Coin[], least: false }));
export const MOST_LATE: readonly MostCards[] = [[1, 5, 10], [1, 10, 25], [5, 10, 25]].flatMap((set) => perms(set).map((p) => ({ coins: p as Coin[], least: false })));
/** Coin Detective · match: the four coins in every order. */
export const MATCH_ORDERS: readonly (readonly Coin[])[] = perms([...COINS]) as Coin[][];
class Bank<T> {
  private last = new Map<string, number>();
  private order: T[];
  constructor(entries: readonly T[], private key: (t: T) => string, rng: Rng) {
    this.order = rng.shuffle([...entries]);
  }
  deal(at: number, allowed: (t: T) => boolean = () => true, avoid: readonly string[] = []): T {
    let best: T | undefined;
    let bestAt = Infinity;
    for (const t of this.order) {
      const k = this.key(t);
      if (!allowed(t) || avoid.includes(k)) continue;
      const u = this.last.get(k) ?? -Infinity;
      if (u < bestAt) {
        best = t;
        bestAt = u;
      }
    }
    if (best === undefined) throw new Error("three-jars: a bank has no allowed entry");
    this.last.set(this.key(best), at);
    return best;
  }
  /** Mark an entry as used at `at` (e.g. the tutorial's item, so it comes back last). */
  use(key: string, at: number) {
    this.last.set(key, at);
  }
}

const PLAN_CACHE = new Map<number, Deal[][]>();
/**
 * The round plan: for every level and slot, the form and what it draws. Deterministic in the round seed, and the same
 * for every band of one round, so items of different bands never share an entry until a bank runs out (and then the
 * entry used longest ago comes back).
 */
export function roundPlan(seed: number): Deal[][] {
  const hit = PLAN_CACHE.get(seed);
  if (hit) return hit;
  const rng = createRng(hashSeed(seed, "tj-plan"));
  const band = { seed, round: seed };
  const valueCards = new Bank<ValueCards>(VALUE_CARDS, (v) => v.cards.join("."), rng);
  valueCards.use(TUTORIAL_CARDS.join("."), -1); // the tutorial's penny and card order comes back last
  const valueCardsQ = new Bank<ValueCards>(VALUE_CARDS_Q, (v) => v.cards.join("."), rng);
  const mostEarly = new Bank<MostCards>(MOST_EARLY, (m) => m.coins.join("."), rng);
  const mostLate = new Bank<MostCards>(MOST_LATE, (m) => `${m.coins.join(".")}${m.least ? "L" : ""}`, rng);
  const matchOrders = new Bank<readonly Coin[]>(MATCH_ORDERS, (o) => o.join("."), rng);
  const jars1 = new Bank<Jar>(ONE_KIND, jarKey, rng);
  const mixed = new Bank<Jar>(MIXED, jarKey, rng);
  const toys = new Bank<ToyId>(TOY_IDS, String, rng);
  const trips = new Bank<TripId>(TRIP_IDS, String, rng);
  const halves = new Bank<HalfSetup>(HALF_SETUPS, (h) => `${h.coin}x${h.n}`, rng);
  const plans = new Bank<PlanSetup>(PLAN_SETUPS, (p) => `${p.plan}.${p.coin}.${p.k}`, rng);
  const coinGoals = new Bank<number>(COIN_GOALS, String, rng);
  const dimeGoals = new Bank<number>(DIME_GOALS, String, rng);
  const dollarGoals = new Bank<number>(DOLLAR_GOALS, String, rng);
  const startGoals = new Bank<Saver>(START_GOALS, (s) => `${s.start}-${s.goal}`, rng);
  const raceBank = new Bank<Race>(RACES, (r) => `${r.a.start}.${r.a.rate}.${r.b.start}.${r.b.rate}.${r.a.goal}`, rng);
  // turning counters: positions, outcomes, asked jars and "exactly the jar" tags rotate through the round
  const turn = { pos: rng.int(0, 2), outcome: rng.int(0, 2), exact: rng.int(0, 2), half: rng.int(0, 1), plan: rng.int(0, 4), equal: rng.int(0, 2) };
  const ASK_PLAN: readonly JarName[] = ["save", "spend", "save", "share", "save"];
  const ASK_EQUAL: readonly JarName[] = ["share", "save", "spend"];
  const plan: Deal[][] = [];
  for (let lv = 0; lv <= TJ_MAX_LEVEL; lv++) {
    const row: Deal[] = [];
    for (let i = 0; i < BAND; i++) {
      const at = lv * BAND + i;
      const form = formAt(lv, i, band);
      const d: Deal = { form, pos: turn.pos++ % 3 };
      switch (form) {
        case "value":
          if (lv < QUARTER_LEVEL) {
            const v = valueCards.deal(at, (e) => valueCoins(lv).includes(e.coin));
            d.coin = v.coin;
            d.cards = v.cards;
          } else {
            const v = valueCardsQ.deal(at);
            d.coin = v.coin;
            d.cards = v.cards;
          }
          break;
        case "most": {
          const m = lv < UNEQUAL_LEVEL ? mostEarly.deal(at) : mostLate.deal(at);
          d.set = m.coins;
          d.least = m.least;
          break;
        }
        case "match":
          d.set = matchOrders.deal(at);
          break;
        case "same":
          d.jar = jars1.deal(at, (j) => oneKindCoins(lv).includes(kinds(j)[0]!));
          break;
        case "mixed":
          d.jar = mixed.deal(at);
          break;
        case "buy":
        case "enough":
        case "more": {
          // Toy Fair jars: one kind before mixed jars (counted at level 2), mixed from level 11; 5–80¢ so no toy costs
          // 1–4¢ and tags stay at most $1
          const fair = (j: Jar) => value(j) <= 80 && value(j) >= (form === "buy" ? 5 : 15);
          d.jar = lv < MIXED_LEVEL ? jars1.deal(at, (j) => oneKindCoins(lv).includes(kinds(j)[0]!) && fair(j)) : mixed.deal(at, fair);
          const n = form === "buy" ? 3 : 1;
          const got: ToyId[] = [];
          for (let k = 0; k < n; k++) got.push(toys.deal(at, () => true, got));
          d.toys = got;
          if (form === "buy") d.exact = [0, 2].includes(turn.exact++ % 5);
          if (form === "enough") d.outcome = (["some", "exact", "short"] as const)[turn.outcome++ % 3];
          break;
        }
        case "sort":
          d.trip = trips.deal(at);
          break;
        case "halves":
          d.half = halves.deal(at, (h) => oneKindCoins(lv).includes(h.coin));
          d.ask = turn.half++ % 2 === 0 ? "save" : "spend";
          break;
        case "plan":
          // three equal parts until level 14 (Share appears and stays equal), then the unequal plans
          d.plan = plans.deal(at, (p) => (lv < UNEQUAL_LEVEL ? p.plan === EQUAL_PLAN : UNEQUAL_PLANS.includes(p.plan)) && oneKindCoins(lv).includes(p.coin));
          d.ask = lv < UNEQUAL_LEVEL ? ASK_EQUAL[turn.equal++ % ASK_EQUAL.length] : ASK_PLAN[turn.plan++ % ASK_PLAN.length];
          break;
        case "goal": {
          const kindsHere = goalKindsOf(lv);
          // level 16 has one Goal Chart (the finale): a head start or two savers, by the round seed
          const gk = kindsHere.length === 1 ? kindsHere[0]! : kindsHere[hashSeed(seed, "tj-goal", i) % kindsHere.length]!;
          d.goalKind = gk;
          if (gk === "coins") {
            const g = coinGoals.deal(at);
            d.goal = { start: 0, rate: 1, goal: g };
            // one penny a week: the count of coins is also their value, so nothing clashes with Count the Jar (M3)
            d.goalCoin = 1;
          } else if (gk === "dimes") d.goal = { start: 0, rate: 10, goal: dimeGoals.deal(at) };
          else if (gk === "dollars") d.goal = { start: 0, rate: 100, goal: dollarGoals.deal(at) };
          else if (gk === "start") d.goal = startGoals.deal(at);
          else d.race = raceBank.deal(at);
          break;
        }
      }
      row.push(d);
    }
    plan.push(row);
  }
  if (PLAN_CACHE.size > 64) PLAN_CACHE.clear();
  PLAN_CACHE.set(seed, plan);
  return plan;
}
export const dealOf = (level: number, index: number, band?: GeneratorBand): Deal => roundPlan(roundSeed(band))[clampLevel(level)]![index % BAND]!;

// ---------------------------------------------------------------- exercise builders

type Gen = Omit<Exercise, "difficulty">;
export const modeOf = (f: Form) => FORMS.indexOf(f);
export const formOf = (ex: Pick<Exercise, "params">): Form => FORMS[ex.params?.mode ?? 0] ?? "value";
const base = (rng: Rng, f: Form, level: number, index: number) => ({
  id: `tj-${f}-l${clampLevel(level)}n${index}`,
  ages: TJ_AGES,
  interaction: "choose" as const,
  seed: rng.int(1, 999_999),
  variety: varietyOf(f, clampLevel(level)),
  skillId: SKILL_OF[f],
  ...(f === "goal" && index % BAND === BAND - 1 ? { closer: true } : {}),
});
/** Put `right` at position `pos` among `others` (the rest shuffled). */
function placeAt<T>(rng: Rng, right: T, others: readonly T[], pos: number): T[] {
  const rest = rng.shuffle([...others]);
  rest.splice(Math.min(pos, rest.length), 0, right);
  return rest;
}
export const valueCard = (v: number): AnswerOption => ({ id: `v${v}`, text: fmt(v), say: `tj.say.v${v}` });
export const coinOption = (c: Coin): AnswerOption => ({ id: `c${c}`, art: `coin~${c}` });
export const coinOfId = (id: string): Coin => Number(id.slice(1)) as Coin;
export const valueOfId = (id: string): number => Number(id.slice(1));
/** The prompt pill and the voice say the same words (the caption is the pill). */
const promptOf = (line: string, text: string, vars?: Record<string, string | number>) => ({ line, text, ...(vars ? { vars } : {}) });

/** Coin Detective · value: one coin (emblem face), three value cards. */
export function valueExercise(level: number, rng: Rng, index: number, band?: GeneratorBand, tutorial = false): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const c: Coin = tutorial ? 1 : d.coin ?? 1;
  // before the quarter (level 8) the cards are always 1¢, 5¢ and 10¢; then two others, with 5¢ whenever it's a dime
  const others: number[] = lv < QUARTER_LEVEL ? [1, 5, 10].filter((v) => v !== c) : c === 10 ? [5, rng.pick([1, 25])] : rng.shuffle(COINS.filter((v) => v !== c)).slice(0, 2);
  const vals = tutorial ? [1, 5, 10] : d.cards ? d.cards.slice(1) : placeAt(rng, c as number, others, d.pos ?? 0);
  const options = vals.map(valueCard);
  return {
    ...base(rng, "value", lv, index),
    ...(tutorial ? { id: "tj-value-tutorial", tutorial: true } : {}),
    objective: "Name a US coin's value from how it looks (color, size and edge)",
    answer: { kind: "choice", correct: `v${c}`, options },
    objectKind: "coin",
    params: { mode: modeOf("value"), coin: c },
    prompt: promptOf("tj.prompt.value", "How much is this coin worth?"),
    a11yDescription: `One coin: ${lookWords(c)}. Three value cards: ${vals.map(fmt).join(", ")}. Choose what the coin is worth.`,
  };
}

/** Coin Detective · most: three different coins (emblem face). */
export function mostExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const coins = [...(d.set ?? [1, 5, 10])];
  const right = Math.max(...coins) as Coin;
  const options = coins.map(coinOption);
  return {
    ...base(rng, "most", lv, index),
    objective: "Compare three coins by value and find the one worth the most",
    answer: { kind: "choice", correct: `c${right}`, options },
    objectKind: "coin",
    params: { mode: modeOf("most"), least: 0 },
    prompt: promptOf("tj.prompt.most", "Which coin is worth the most?"),
    a11yDescription: `Three coins. ${coins.map((c, i) => `Coin ${i + 1}: ${lookWords(c)}.`).join(" ")} Choose the coin worth the most.`,
  };
}

/** The spare value card in Coin Detective · match: no coin is worth 50¢, so the last coin is never free. */
export const SPARE = 50;
/** Coin Detective · match: the four coins (emblem face) onto five value cards (1¢, 5¢, 10¢, 25¢ and a spare 50¢). */
export function matchExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const coins = [...(dealOf(lv, index, band).set ?? COINS)];
  const cards = [1, 5, 10, 25, SPARE];
  return {
    ...base(rng, "match", lv, index),
    objective: "Put each US coin on its value: penny 1¢, nickel 5¢, dime 10¢, quarter 25¢",
    answer: {
      kind: "match",
      pairs: Object.fromEntries(coins.map((c) => [`c${c}`, `v${c}`])),
      items: coins.map(coinOption),
      targets: cards.map(valueCard),
    },
    objectKind: "coin",
    params: { mode: modeOf("match") },
    prompt: promptOf("tj.prompt.match", "Put each coin on its value."),
    a11yDescription: `Four coins: ${coins.map((c, i) => `coin ${i + 1}, ${lookWords(c)}`).join("; ")}. Five value cards: 1¢, 5¢, 10¢, 25¢ and 50¢. Put each coin on its value card (one card stays empty), then press Ready.`,
  };
}

// ---------------------------------------------------------------- Count the Jar

/**
 * The distractor kinds for a counting item. Each wrong choice is generated as one of them, and `countMiss` maps it
 * back (the tests check the round trip), so the first-miss line always names the mistake made.
 *   coins     the number of coins (counted coins, not value)
 *   oneStep   every coin counted by the biggest coin's step (mixed only)
 *   plus/minus one coin of a kind in the jar (a skip-count slip): c is that coin
 */
export type CountMiss = { kind: "coins" } | { kind: "oneStep" } | { kind: "slip"; coin: Coin } | { kind: "other" };
export function countMiss(j: Jar, picked: number): CountMiss {
  const v = value(j);
  if (picked === count(j) && picked !== v) return { kind: "coins" };
  const ks = kinds(j);
  if (ks.length > 1 && picked === ks[0]! * count(j)) return { kind: "oneStep" };
  for (const c of ks) if (Math.abs(picked - v) === c) return { kind: "slip", coin: c };
  return { kind: "other" };
}
function countChoices(rng: Rng, j: Jar, mixed: boolean): number[] {
  const v = value(j);
  const n = count(j);
  const ks = kinds(j);
  const out = [v];
  const add = (x: number) => {
    if (x > 0 && x <= 100 && !out.includes(x) && out.length < 3) out.push(x);
  };
  if (mixed) {
    const step = ks[0]! * n;
    if (rng.chance(0.35) && step <= 100) add(step);
    else add(n);
  } else if (n !== v) add(n);
  for (const c of rng.shuffle(ks)) for (const s of rng.shuffle([1, -1])) add(v + s * c);
  for (const s of [1, -1]) add(v + s * ks.at(-1)!);
  return rng.shuffle(out);
}

/** Count the Jar · same (one kind) or mixed: how much money is in the jar? Three amount cards. */
export function countExercise(level: number, rng: Rng, index: number, mixed: boolean, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const f: Form = mixed ? "mixed" : "same";
  const j = dealOf(lv, index, band).jar ?? jarOf({ 5: 4 });
  const v = value(j);
  const choices = countChoices(rng, j, mixed);
  return {
    ...base(rng, f, lv, index),
    objective: mixed ? "Count a mixed collection of coins by value, starting with the coins worth the most" : `Count a jar of ${COIN[kinds(j)[0]!].plural} by value (skip-count by ${kinds(j)[0]!}s)`,
    answer: { kind: "number", value: v, choices },
    objectKind: "jar",
    params: { mode: modeOf(f), ...jarParams(j) },
    prompt: promptOf("tj.prompt.count", "How much money is in the jar?"),
    a11yDescription: `Bobbo's jar holds ${jarWords(j)}. Three amounts: ${choices.map(words).join(", ")}. Choose how much money is in the jar.`,
  };
}

// ---------------------------------------------------------------- Toy Fair

export const toyOption = (t: ToyId, price: number, i: number): AnswerOption => ({ id: `o${i + 1}`, art: `toy~${t}~${price}`, text: TOYS[t].replace(/^./, (s) => s.toUpperCase()), say: `tj.say.toy.${t}` });
export const toyOfOption = (o: AnswerOption | undefined): { toy: ToyId; price: number } => {
  const [, t = "ball", p = "0"] = (o?.art ?? "").split("~");
  return { toy: t as ToyId, price: Number(p) };
};
/** Tags move in steps of 5¢ when the jar has no pennies (every amount is then a multiple of 5). */
const stepOf = (j: Jar) => (j[1] > 0 ? 1 : 5);

/** Toy Fair · buy: three toys with tags; exactly one costs no more than the jar (in ≥ 1/3 of items, exactly the jar). */
export function buyExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const j = d.jar ?? jarOf({ 5: 4 });
  const T = value(j);
  const s = stepOf(j);
  const right = d.exact ? T : Math.max(s, T - s * rng.int(1, Math.min(3, Math.floor((T - 1) / s) || 1)));
  const ups = rng.shuffle([1, 2, 3, 4].map((k) => T + s * k)).slice(0, 2).sort((a, b) => a - b);
  const toys = d.toys ?? ["ball", "car", "duck"];
  const prices = placeAt(rng, right, ups, d.pos ?? 0);
  const options = prices.map((p, i) => toyOption(toys[i]!, p, i));
  const correct = options[prices.indexOf(right)]!.id;
  return {
    ...base(rng, "buy", lv, index),
    objective: "Compare the money in a jar with three prices and find the toy that can be bought",
    answer: { kind: "choice", correct, options },
    objectKind: "toy",
    params: { mode: modeOf("buy"), ...jarParams(j), exact: d.exact ? 1 : 0 },
    prompt: promptOf("tj.prompt.buy", "Which toy can Bobbo buy with the money in his jar?"),
    a11yDescription: `Bobbo's jar holds ${jarWords(j)}. Three toys: ${options.map((o) => `${o.text}, ${words(toyOfOption(o).price)}`).join("; ")}. Choose the toy Bobbo can buy with the money in his jar.`,
  };
}

export const OUTCOMES = ["some", "exact", "short"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const OUTCOME_TEXT: Record<Outcome, string> = { some: "Enough, with some left", exact: "Exactly enough", short: "Not enough" };
export const outcomeOf = (T: number, p: number): Outcome => (T > p ? "some" : T === p ? "exact" : "short");

/** Toy Fair · enough (levels 8–9): one toy; enough with some left, exactly enough, or not enough (balanced). */
export function enoughExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const j = d.jar ?? jarOf({ 10: 3, 5: 1 });
  const T = value(j);
  const s = stepOf(j);
  const out = d.outcome ?? "some";
  const p = out === "exact" ? T : out === "some" ? T - s * rng.int(1, Math.max(1, Math.min(3, Math.floor((T - 1) / s)))) : T + s * rng.int(1, 3);
  const toy = d.toys?.[0] ?? "ball";
  const options: AnswerOption[] = OUTCOMES.map((o) => ({ id: o, text: OUTCOME_TEXT[o], say: `tj.say.${o}` }));
  return {
    ...base(rng, "enough", lv, index),
    objective: "Compare the money in a jar with a price: enough with some left, exactly enough, or not enough",
    answer: { kind: "choice", correct: outcomeOf(T, p), options },
    objectKind: "toy",
    params: { mode: modeOf("enough"), ...jarParams(j), price: p, toy: TOY_IDS.indexOf(toy) },
    prompt: promptOf("tj.prompt.enough", "Is there enough for this toy?"),
    a11yDescription: `Bobbo's jar holds ${jarWords(j)}. The ${TOYS[toy]} costs ${words(p)}. Choose: enough, with some left; exactly enough; or not enough.`,
  };
}

/** Toy Fair · more (levels 8–9): not enough; how much more is needed? Choices: the gap, the whole price, the jar. */
export function moreExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const j = d.jar ?? jarOf({ 10: 3, 5: 1 });
  const T = value(j);
  const s = stepOf(j);
  let gap = s * rng.int(1, Math.floor(20 / s));
  if (gap === T) gap = gap === s ? 2 * s : gap - s;
  const p = T + gap;
  const toy = d.toys?.[0] ?? "ball";
  const choices = rng.shuffle([gap, p, T]);
  return {
    ...base(rng, "more", lv, index),
    objective: "Find how much more money is needed to reach a price, by counting up from the money in the jar",
    answer: { kind: "number", value: gap, choices },
    objectKind: "toy",
    params: { mode: modeOf("more"), ...jarParams(j), price: p, toy: TOY_IDS.indexOf(toy) },
    prompt: promptOf("tj.prompt.more", "How much more does Bobbo need?"),
    a11yDescription: `Bobbo's jar holds ${jarWords(j)}. The ${TOYS[toy]} costs ${words(p)}. There isn't enough. Three amounts: ${choices.map(words).join(", ")}. Choose how much more Bobbo needs.`,
  };
}

// ---------------------------------------------------------------- Packing Time (game id camping)

export const BINS: readonly AnswerOption[] = [
  { id: "need", text: "Need for the trip", say: "tj.say.bin.need" },
  { id: "fun", text: "Fun extra", say: "tj.say.bin.fun" },
];
export const thingOption = (t: ThingId): AnswerOption => ({ id: t, art: `thing~${t}`, text: THINGS[t].replace(/^./, (s) => s.toUpperCase()), say: `tj.say.thing.${t}` });
/** Packing Time: 2 needs and 2 fun extras from one trip's row (never an excluded thing), into two bags. */
export function sortExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const trip = dealOf(lv, index, band).trip ?? "beach";
  const T = TRIPS[trip];
  const needs = rng.shuffle([...T.needs]).slice(0, 2);
  const extras = rng.shuffle([...T.extras]).slice(0, 2);
  const things = rng.shuffle([...needs, ...extras]);
  return {
    ...base(rng, "sort", lv, index),
    objective: "Sort what a trip needs from fun extras, thinking about the trip",
    answer: {
      kind: "match",
      pairs: Object.fromEntries(things.map((t) => [t, needs.includes(t) ? "need" : "fun"])),
      items: things.map(thingOption),
      targets: BINS,
    },
    objectKind: "trip",
    params: { mode: modeOf("sort"), trip: TRIP_IDS.indexOf(trip) },
    prompt: promptOf(`tj.prompt.trip.${trip}`, `${T.phrase.replace(/^./, (s) => s.toUpperCase())}! Sort: need, or fun extra?`),
    a11yDescription: `The trip: ${T.phrase}. Four things: ${things.map((t) => THINGS[t]).join(", ")}. Put each one in a bag, Need for the trip or Fun extra, then press Ready.`,
  };
}
export const tripOf = (ex: Pick<Exercise, "params">): TripId => TRIP_IDS[ex.params?.trip ?? 0] ?? "beach";

// ---------------------------------------------------------------- Split the Jars

export const JAR_INDEX: readonly JarName[] = ["save", "spend", "share"];
/** The split item's numbers: the plan, the coin, how many coins in all, the asked jar and every jar's part in cents. */
export interface SplitItem { plan: Plan; coin: Coin; n: number; ask: JarName; parts: Record<JarName, number> }
export function splitOf(ex: Pick<Exercise, "params">): SplitItem {
  const p = ex.params ?? {};
  const plan: Plan = { save: p.sa ?? 1, spend: p.sp ?? 1, share: p.sh ?? 0 };
  const coin = (p.coin ?? 1) as Coin;
  const n = p.n ?? 4;
  return { plan, coin, n, ask: JAR_INDEX[p.ask ?? 0] ?? "save", parts: split(plan, coin, n)! };
}
function splitExercise(level: number, rng: Rng, index: number, f: "halves" | "plan", plan: Plan, coin: Coin, n: number, ask: JarName): Gen {
  const parts = split(plan, coin, n)!;
  const ans = parts[ask];
  const kindWords = `${n} ${COIN[coin].plural}`;
  return {
    ...base(rng, f, level, index),
    objective: f === "halves" ? "Split money into two equal parts, Save and Spend, by a picture plan" : "Split money into Save, Spend and Share jars by an unequal picture plan",
    answer: { kind: "number", value: ans },
    objectKind: "jars",
    params: { mode: modeOf(f), sa: plan.save, sp: plan.spend, sh: plan.share, coin, n, ask: JAR_INDEX.indexOf(ask) },
    prompt: promptOf(`tj.prompt.jar.${ask}`, `Fill the ${JAR_WORD[ask]} jar with its part of the plan.`),
    a11yDescription: `Bobbo has ${kindWords} to put in his jars. The plan: ${planWords(plan)}${f === "halves" ? " (two equal parts)" : ""}. Fill the ${JAR_WORD[ask]} jar with its part: press coins to move them into it, then press Ready.`,
  };
}
export function halvesExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const h = d.half ?? { coin: 5 as Coin, n: 6 };
  return splitExercise(lv, rng, index, "halves", HALVES, h.coin, h.n, d.ask ?? "save");
}
export function planExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const s = d.plan ?? { plan: 0, coin: 5 as Coin, k: 2 };
  const plan = PLANS[s.plan]!;
  return splitExercise(lv, rng, index, "plan", plan, s.coin, s.k * partsOf(plan), d.ask ?? "save");
}

// ---------------------------------------------------------------- Goal Chart

export const GOAL_KINDS: readonly GoalKind[] = ["coins", "dimes", "dollars", "start", "race"];
export const goalKindOf = (ex: Pick<Exercise, "params">): GoalKind => GOAL_KINDS[ex.params?.gk ?? 0] ?? "coins";
export const saverOf = (ex: Pick<Exercise, "params">, who: "a" | "b" = "a"): Saver => ({ start: ex.params?.[`${who}s`] ?? 0, rate: ex.params?.[`${who}r`] ?? 1, goal: ex.params?.g ?? 3 });
/** Amounts in the chart's own unit: coins (count) for one coin a week, else money. */
export const amountWords = (gk: GoalKind, cents: number) => (gk === "coins" ? `${cents} ${cents === 1 ? "coin" : "coins"}` : words(cents));
export const amountText = (gk: GoalKind, cents: number) => (gk === "coins" ? `${cents} ${cents === 1 ? "coin" : "coins"}` : fmt(cents));
export const weeksText = (w: number) => `${w} ${w === 1 ? "week" : "weeks"}`;
export const RACE_OPTIONS: readonly AnswerOption[] = [
  { id: "bobbo", text: "Bobbo", say: "tj.say.bobbo" },
  { id: "rumble", text: "Rumble", say: "tj.say.rumble" },
  { id: "same", text: "Same week", say: "tj.say.same" },
];

export function goalExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const gk = d.goalKind ?? "coins";
  if (gk === "race") {
    const r = d.race ?? RACES[0]!;
    const winner = weeksTo(r.a) < weeksTo(r.b) ? "bobbo" : weeksTo(r.b) < weeksTo(r.a) ? "rumble" : "same";
    const who = (s: Saver, name: string) => `${name} starts with ${words(s.start)} and saves ${words(s.rate)} each week`;
    return {
      ...base(rng, "goal", lv, index),
      objective: "Read two saving charts and compare how many weeks each saver needs to reach the same goal",
      answer: { kind: "choice", correct: winner, options: RACE_OPTIONS },
      objectKind: "chart",
      params: { mode: modeOf("goal"), gk: GOAL_KINDS.indexOf("race"), g: r.a.goal, as: r.a.start, ar: r.a.rate, bs: r.b.start, br: r.b.rate },
      prompt: promptOf("tj.prompt.first", "Who reaches the goal first?"),
      a11yDescription: `Two saving charts with the same goal, ${words(r.a.goal)}. ${who(r.a, "Bobbo")}. ${who(r.b, "Rumble")}. Each column is a week. Choose who reaches the goal first, or Same week.`,
    };
  }
  const s = d.goal ?? { start: 0, rate: 1, goal: 4 };
  const w = weeksTo(s);
  const choices = gk === "start" ? rng.shuffle([w, s.goal / s.rate, rng.chance(0.5) ? w + 1 : w - 1]) : rng.shuffle([w, w + 1, w - 1]);
  const coin = d.goalCoin ?? 1;
  const prompt =
    gk === "coins" ? promptOf("tj.prompt.goal.coins", `Bobbo saves one coin each week. How many weeks until he has ${s.goal} coins?`, { g: s.goal })
      : gk === "dimes" ? promptOf("tj.prompt.goal.dimes", `Bobbo saves 10 cents each week. How many weeks until he has ${s.goal} cents?`, { g: s.goal })
        : gk === "dollars" ? promptOf("tj.prompt.goal.dollars", `Bobbo saves one dollar each week. How many weeks until he has ${s.goal / 100} dollars?`, { g: s.goal / 100 })
          : promptOf("tj.prompt.goal.start", `Bobbo has ${s.start / 100} dollars saved. He saves one dollar each week. How many weeks until he has ${s.goal / 100} dollars?`, { s: s.start / 100, g: s.goal / 100 });
  return {
    ...base(rng, "goal", lv, index),
    objective: gk === "start" ? "Count the weeks to a saving goal from a head start (what is already saved counts)" : "Count the weeks to a saving goal on a chart: the same amount each week adds up",
    answer: { kind: "number", value: w, choices },
    objectKind: "chart",
    params: { mode: modeOf("goal"), gk: GOAL_KINDS.indexOf(gk), g: s.goal, as: s.start, ar: s.rate, coin, num: lv === 0 ? 1 : 0 },
    prompt,
    a11yDescription: `A saving chart. ${s.start ? `Bobbo already has ${words(s.start)}. ` : ""}Each column is a week, and Bobbo adds ${gk === "coins" ? `one ${COIN[coin].name}` : words(s.rate)} each week. The goal line is at ${amountWords(gk, s.goal)}. Three choices: ${choices.map(weeksText).join(", ")}. Choose how many weeks until Bobbo reaches the goal.`,
  };
}

// ---------------------------------------------------------------- the generator

export const TUTORIAL_SEED = 20261225;
export const generateThreeJars: ExerciseGenerator = (level, rng, index, band) => {
  const lv = clampLevel(level);
  const f = formAt(lv, index, band);
  switch (f) {
    case "value": return valueExercise(lv, rng, index, band);
    case "most": return mostExercise(lv, rng, index, band);
    case "match": return matchExercise(lv, rng, index, band);
    case "same": return countExercise(lv, rng, index, false, band);
    case "mixed": return countExercise(lv, rng, index, true, band);
    case "buy": return buyExercise(lv, rng, index, band);
    case "enough": return enoughExercise(lv, rng, index, band);
    case "more": return moreExercise(lv, rng, index, band);
    case "sort": return sortExercise(lv, rng, index, band);
    case "halves": return halvesExercise(lv, rng, index, band);
    case "plan": return planExercise(lv, rng, index, band);
    case "goal": return goalExercise(lv, rng, index, band);
  }
};

// ---------------------------------------------------------------- readers for the boards, hints and tests

export { BIG_FIRST, jarsOf };
export const coinOf = (ex: Pick<Exercise, "params">): Coin => (ex.params?.coin ?? 1) as Coin;
export const isLeast = (ex: Pick<Exercise, "params">) => (ex.params?.least ?? 0) === 1;
export const toyOf = (ex: Pick<Exercise, "params">): ToyId => TOY_IDS[ex.params?.toy ?? 0] ?? "ball";
