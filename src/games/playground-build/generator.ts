import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, hashSeed, type Rng } from "../../engine/rng";
import {
  BRICK_W, FIXES, PLANK_PROJECTS, PROBLEMS, PROBLEM_IDS, PROJECTS, PROJECT_IDS, RAMP_LENGTHS, RIDER_NAME, RIDER_W, RULE_TEXT, SLIDE_SETS, TESTS,
  broken, cap, clash, follows, planWords, ruleOf, ruleText, tip,
  type Attrs, type FixId, type Kind, type Load, type ProblemId, type ProjectId, type Rider, type Rule, type Side,
} from "./model";

/**
 * Brix's Playground Build — procedural exercises. PURE: same (level, rng, index, band) → same exercise.
 * Five inner games on one playground lot: Wish List (problem, rules), Plan Picker (pick, test, weak point), Seesaw
 * (down, lift, pivot, balance), Machine Yard (ramp, slide, pulley, two ropes, wheels) and the Test Day finale. Each
 * exercise names its form in `params.mode`. Index 0–6 of a band rotate through the level's forms (newest first);
 * index 7 is Test Day (`closer`). Rationale and the level table: docs/worlds/playground-build.md.
 *
 *   Lv  new ideas (≤ 3)                         the band's seven slots                           · Test Day
 *   0   tutorial; problem; simple Test Day       problem fixn problem fixn problem fixn problem   · named problem → fix
 *   1   Seesaw: which side goes down?            down problem fixn down problem fixn down         · named problem → fix
 *   2   rules (3 rules); Test Day by the rules   rules down problem rules down problem rules      · rule ✗ → fix
 *   3   Plan Picker · pick; ramp                 pick ramp rules down pick ramp rules             · rule ✗ → fix
 *   4   lift; pulley                             lift pulley pick ramp rules down lift            · rule ✗ → fix
 *   5   test; wheels; pivot                      test wheels pivot pick pulley lift rules         · (fancy trap; pulley both ways)
 *   6   weak point; slide; tap every rule        weak slide rulesSet test pivot ramp wheels       · 4-rule lists (ramp both ways, rollers)
 *   7   balance; two ropes; "the same"           balance ropes down test rulesSet pick slide      · 4-rule lists
 *
 * No repeats in a round: every bank (scenes, seesaw setups, ramp sets …) is shuffled once per round (band.round) and
 * each (level, slot) takes its own place in it, so two items of a round never share a scene or a setup.
 * Pacing (as in Rock Pool Rangers): a level's new forms share the variety key "new", so the round picker serves one of
 * them first and then forms the child knows. Rumble explains every form the first time it appears in a round.
 */
export const PG_AGES = [5, 8] as const;
export const SKILL = {
  problem: "engr.design.problem",
  criteria: "engr.design.criteria",
  compare: "engr.design.compare",
  iterate: "engr.design.iterate",
  lever: "engr.machine.lever",
  rampPulley: "engr.machine.ramp-pulley",
  wheel: "engr.machine.wheel",
} as const;

export type Form =
  | "problem" | "fixn" | "rules" | "rulesSet" | "pick" | "test" | "weak"
  | "down" | "lift" | "pivot" | "balance"
  | "ramp" | "slide" | "pulley" | "ropes" | "wheels"
  | "fix";
/** Order matters (params.mode is the index): new forms are appended. */
export const FORMS: readonly Form[] = ["problem", "fixn", "rules", "rulesSet", "pick", "test", "weak", "down", "lift", "pivot", "balance", "ramp", "slide", "pulley", "ropes", "wheels", "fix"];
export type Game = "wish-list" | "plan-picker" | "seesaw" | "machine-yard" | "test-day";
export const GAME_OF: Record<Form, Game> = {
  problem: "wish-list", rules: "wish-list", rulesSet: "wish-list",
  pick: "plan-picker", test: "plan-picker", weak: "plan-picker",
  down: "seesaw", lift: "seesaw", pivot: "seesaw", balance: "seesaw",
  ramp: "machine-yard", slide: "machine-yard", pulley: "machine-yard", ropes: "machine-yard", wheels: "machine-yard",
  fixn: "test-day", fix: "test-day",
};
export const GAME_TITLE: Record<Game, string> = { "wish-list": "Wish List", "plan-picker": "Plan Picker", seesaw: "Seesaw", "machine-yard": "Machine Yard", "test-day": "Test Day" };
export const SKILL_OF: Record<Form, string> = {
  problem: SKILL.problem, rules: SKILL.criteria, rulesSet: SKILL.criteria,
  pick: SKILL.compare, test: SKILL.compare, weak: SKILL.compare,
  down: SKILL.lever, lift: SKILL.lever, pivot: SKILL.lever, balance: SKILL.lever,
  ramp: SKILL.rampPulley, slide: SKILL.rampPulley, pulley: SKILL.rampPulley, ropes: SKILL.rampPulley,
  wheels: SKILL.wheel,
  fixn: SKILL.problem, fix: SKILL.iterate,
};

// ---------------------------------------------------------------- levels

/** A slot holds one form, or a few that take turns from round to round (the round seed picks one). */
export type Slot = Form | readonly Form[];
interface Level {
  /** The band's seven regular slots, in order (index 7 is Test Day). */
  forms: readonly Slot[];
  /** Rule lists hold 4 rules (levels 6–7) instead of 3. */
  rules4: boolean;
  /** Plan Picker: the plan that breaks the plank limit is the biggest, fanciest one (from level 4). */
  trap: boolean;
  /**
   * Level 7, "the other way round": the answer can be the other end or neither. Half the machine items ask the
   * reversed question (shortest way up, slowest slide, hardest seat or log spot, which way the bucket goes); "the same"
   * and "stays level" can be right; wheels become log rollers; builds have 3 tests.
   */
  other: boolean;
  /** Plan Picker · test: tests per build. */
  tests: 2 | 3;
}
const BASE: Omit<Level, "forms"> = { rules4: false, trap: false, other: false, tests: 2 };
/** Level 7's machine slot and plan slot take turns between their forms, so no idea drops out at the top level. */
export const L7_MACHINE: readonly Form[] = ["lift", "pivot", "ramp", "pulley", "slide", "wheels"];
export const L7_PLAN: readonly Form[] = ["rulesSet", "pick"];
export const PG_LEVELS: readonly Level[] = [
  { ...BASE, forms: ["problem", "fixn", "problem", "fixn", "problem", "fixn", "problem"] },
  { ...BASE, forms: ["down", "problem", "fixn", "down", "problem", "down", "down"] },
  { ...BASE, forms: ["rules", "down", "problem", "rules", "down", "down", "rules"] },
  { ...BASE, forms: ["pick", "ramp", "rules", "problem", "pick", "ramp", "down"] },
  { ...BASE, forms: ["lift", "pulley", "pick", "ramp", "problem", "rules", "lift"], trap: true },
  { ...BASE, forms: ["test", "wheels", "pivot", "problem", "pick", "pulley", "lift"], trap: true },
  { ...BASE, forms: ["weak", "slide", "rulesSet", "problem", "pivot", "ramp", "wheels"], trap: true, rules4: true },
  { ...BASE, forms: ["balance", "ropes", "down", "test", "problem", L7_MACHINE, L7_PLAN], trap: true, rules4: true, other: true, tests: 3 },
];
export const PG_MAX_LEVEL = PG_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is Test Day. */
export const BAND = 8;
/** Test Day: a named problem and its fix before the rules arrive (levels 0–1), then "rule ✗ → fix". */
export const finaleOf = (level: number): Form => (clampLevel(level) <= 1 ? "fixn" : "fix");
const clampLevel = (level: number) => Math.max(0, Math.min(PG_MAX_LEVEL, Math.floor(level) || 0));
/** Every form a slot can hold. */
export function candidatesAt(level: number, index: number): readonly Form[] {
  if (index % BAND === BAND - 1) return [finaleOf(level)];
  const slot = PG_LEVELS[clampLevel(level)]!.forms[index % BAND]!;
  return typeof slot === "string" ? [slot] : slot;
}
/** The form this slot holds in this round (a turn-taking slot is chosen by the round seed). */
export function formAt(level: number, index: number, band?: GeneratorBand): Form {
  const c = candidatesAt(level, index);
  return c.length === 1 ? c[0]! : c[hashSeed(band?.round ?? band?.seed ?? 0, "pg-turn", clampLevel(level), index % BAND) % c.length]!;
}
/** Every form a level can serve. */
export const formsOfLevel = (level: number): Form[] => [...new Set(PG_LEVELS[clampLevel(level)]!.forms.flatMap((s) => (typeof s === "string" ? [s] : [...s])))];
/** The level that introduces each form. */
export const INTRO: Record<Form, number> = Object.fromEntries(FORMS.map((f) => [f, f === "fixn" ? 0 : f === "fix" ? 2 : PG_LEVELS.findIndex((_, l) => formsOfLevel(l).includes(f))])) as Record<Form, number>;
export const NEW_VARIETY = "new";
export const varietyOf = (f: Form, level: number): string => (f !== "fix" && INTRO[f] === level ? NEW_VARIETY : f);

// ---------------------------------------------------------------- banks: no item twice in a round

/**
 * The bank an item draws from. Problem and named-fix items share the scenes; the seesaw "down" item uses Puff and
 * Bobbo at levels 1–2 and two equal crates from level 3. Every (level, slot) of a bank gets its own place in the
 * round's shuffle of that bank (`bankIndex`), so a round never deals one entry twice. A turn-taking slot keeps a place
 * in the bank of every form it can hold.
 */
export function bankOf(f: Form, level: number): string {
  if (f === "problem" || f === "fixn") return "scene";
  if (f === "down") return level <= 2 ? "down-riders" : "down-crates";
  if (f === "rules" || f === "rulesSet") return "pj-rules";
  return f;
}
/** This slot's place in `bank`: every slot of the bank in lower levels first, then the slots before it in its band. */
export function bankIndex(level: number, index: number, bank: string): number {
  const lv = clampLevel(level);
  const uses = (l: number, i: number) => candidatesAt(l, i).some((f) => bankOf(f, l) === bank);
  let n = 0;
  for (let l = 0; l < lv; l++) for (let i = 0; i < BAND; i++) if (uses(l, i)) n++;
  for (let i = 0; i < index % BAND; i++) if (uses(lv, i)) n++;
  return n;
}
function roundOrder<T>(band: GeneratorBand | undefined, tag: string, xs: readonly T[]): T[] {
  return createRng(hashSeed(band?.round ?? band?.seed ?? 0, "pg", tag)).shuffle([...xs]);
}
const nth = <T,>(xs: readonly T[], k: number): T => xs[((k % xs.length) + xs.length) % xs.length]!;
/** The bank entry for this slot. */
function dealt<T>(band: GeneratorBand | undefined, level: number, index: number, xs: readonly T[], tag?: string): T {
  const bank = bankOf(formAt(level, index, band), clampLevel(level));
  return nth(roundOrder(band, tag ?? bank, xs), bankIndex(level, index, bank));
}

type Gen = Omit<Exercise, "difficulty">;
const mode = (f: Form) => FORMS.indexOf(f);
const base = (rng: Rng, f: Form, level: number, index: number) => ({
  id: `pg-${f.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}-l${clampLevel(level)}n${index}`,
  ages: PG_AGES,
  interaction: "choose" as const,
  seed: rng.int(1, 999_999),
  variety: varietyOf(f, clampLevel(level)),
  skillId: SKILL_OF[f],
  ...(f === finaleOf(level) && index % BAND === BAND - 1 ? { closer: true } : {}),
});
const lettered = <T,>(xs: readonly T[], f: (x: T, i: number) => Omit<AnswerOption, "id">): AnswerOption[] => xs.map((x, i) => ({ id: `o${i + 1}`, ...f(x, i) }));
export const parseKey = (art: string | undefined): string[] => (art ?? "").split("~");

// ---------------------------------------------------------------- Wish List · problem, and Test Day · named fix

/** The tutorial's scene (always the same; dealt last in every round's scene bank, so it never comes back in a round). */
export const TUTORIAL_PROBLEM: ProblemId = "step";
export const TUTORIAL_SEED = 20261218;
const SCENE_BANK: readonly ProblemId[] = PROBLEM_IDS.filter((p) => p !== TUTORIAL_PROBLEM);
function sceneFor(band: GeneratorBand | undefined, level: number, index: number): ProblemId {
  const order = [...roundOrder(band, "scene", SCENE_BANK), TUTORIAL_PROBLEM];
  return nth(order, bankIndex(level, index, "scene"));
}
/** Two others that clash with neither the scene nor each other (never drawn in the scene; never a second right answer). */
function othersFor(rng: Rng, p: ProblemId): ProblemId[] {
  const pool = rng.shuffle(PROBLEM_IDS.filter((q) => !clash(q, p)));
  const a = pool[0]!;
  const b = pool.find((q) => q !== a && !clash(q, a))!;
  return [a, b];
}

export function problemExercise(level: number, rng: Rng, index: number, band?: GeneratorBand, tutorial = false): Gen {
  const p = tutorial ? TUTORIAL_PROBLEM : sceneFor(band, level, index);
  const shown = rng.shuffle([p, ...othersFor(rng, p)]);
  const options = lettered(shown, (q) => ({ art: `card~${q}`, text: cap(PROBLEMS[q].phrase), say: `pg.say.card.${q}` }));
  return {
    ...base(rng, "problem", level, index),
    ...(tutorial ? { id: "pg-problem-tutorial", tutorial: true } : {}),
    objective: "Say what problem a design must solve, from a picture of the playground",
    answer: { kind: "choice", correct: options[shown.indexOf(p)]!.id, options },
    objectKind: "scene",
    params: { mode: mode("problem"), pb: PROBLEM_IDS.indexOf(p) },
    prompt: { line: "pg.prompt.problem", text: "What's the problem?" },
    a11yDescription: `A picture of the playground. ${PROBLEMS[p].shows} Three problem cards: ${shown.map((q) => cap(PROBLEMS[q].phrase)).join("; ")}. Choose the problem in the picture.`,
  };
}

export function fixnExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const p = sceneFor(band, level, index);
  const fixes: FixId[] = [PROBLEMS[p].fix, ...othersFor(rng, p).map((q) => PROBLEMS[q].fix)];
  const shown = rng.shuffle(fixes);
  const options = lettered(shown, (f) => ({ art: `fix~${f}`, text: FIXES[f].text, say: `pg.say.fix.${f}` }));
  return {
    ...base(rng, "fixn", level, index),
    objective: "Match a named problem to the fix that solves it",
    answer: { kind: "choice", correct: options[shown.indexOf(PROBLEMS[p].fix)]!.id, options },
    objectKind: "scene",
    params: { mode: mode("fixn"), pb: PROBLEM_IDS.indexOf(p) },
    // "Test Day!" only on the round's finale; mid-round named-fix items just ask
    prompt: index % BAND === BAND - 1
      ? { line: `pg.prompt.testday.${p}`, text: `Test Day! ${cap(PROBLEMS[p].phrase)}. Which fix helps?` }
      : { line: `pg.prompt.fixn.${p}`, text: `${cap(PROBLEMS[p].phrase)}. Which fix helps?` },
    a11yDescription: `The problem: ${PROBLEMS[p].phrase}. ${PROBLEMS[p].shows} Three fix cards: ${shown.map((f) => FIXES[f].text).join("; ")}. Choose the fix that helps.`,
  };
}

// ---------------------------------------------------------------- plans and rule lists

export const KINDS: readonly Kind[] = ["seats", "wobble", "planks", "back", "shade", "block", "reach", "rails", "steep", "rain", "wind", "handle", "fit", "baby"];
/** Attributes in a fixed order, for the art key (`plan~bench~seats=3,legs=4,…`). */
export const encodeAttrs = (a: Attrs): string => Object.keys(a).sort().map((k) => `${k}=${a[k]}`).join(",");
export function decodeAttrs(s: string | undefined): Attrs {
  const out: Attrs = {};
  for (const part of (s ?? "").split(",")) {
    const [k, v] = part.split("=");
    if (k) out[k] = Number(v);
  }
  return out;
}
/** A rule list for a project: `count` of its four rules, always holding `must` when given (e.g. the plank limit). */
function ruleList(rng: Rng, pj: ProjectId, count: 3 | 4, must?: Kind): Rule[] {
  const defs = PROJECTS[pj].rules;
  let kinds = defs.map((d) => d.kind);
  if (count === 3) {
    const keep = rng.shuffle(kinds.filter((k) => k !== must)).slice(0, must ? 2 : 3);
    kinds = kinds.filter((k) => keep.includes(k) || k === must);
  }
  const n = rng.pick(PROJECTS[pj].nRange ?? [2]);
  const k = rng.int(5, 9);
  return kinds.map((kind) => ({ kind, p: ruleOf(pj, kind).param === "n" ? n : ruleOf(pj, kind).param === "k" ? k : 0 }));
}
/**
 * A plan (or a build) of project `pj` that breaks exactly the listed rules in `breaks` and follows the others. Rules
 * not on the list get a following value too (so nothing else on the plan looks wrong). `fancy`: flags and trim, and the
 * most seats or swings. `planksAtMost` keeps room for a fix that adds a plank (Test Day).
 */
export function makePlan(rng: Rng, pj: ProjectId, rules: readonly Rule[], breaks: readonly Kind[], opts: { fancy?: boolean; planksAtMost?: number } = {}): Attrs {
  const P = PROJECTS[pj];
  const a: Attrs = { ...P.base, paint: rng.int(0, 2), fancy: opts.fancy ? 1 : 0 };
  for (const def of P.rules) {
    const r = rules.find((x) => x.kind === def.kind);
    const p = r?.p ?? (def.param === "n" ? 2 : def.param === "k" ? 9 : 0);
    let vals = breaks.includes(def.kind) ? def.fail(p) : def.pass(p);
    if (def.kind === "planks" && opts.planksAtMost !== undefined && !breaks.includes("planks")) vals = vals.filter((v) => v <= opts.planksAtMost!);
    if (opts.fancy && (def.attr === "seats" || def.attr === "swings") && !breaks.includes(def.kind)) vals = [Math.max(...vals)];
    a[def.attr] = rng.pick(vals);
  }
  if (pj === "cover") a.planks = 0;
  return a;
}
const PJ_INDEX = (pj: ProjectId) => PROJECT_IDS.indexOf(pj);
export const projectOf = (ex: Pick<Exercise, "params">): ProjectId => PROJECT_IDS[ex.params?.pj ?? 0] ?? "bench";
/** The item's rule list (kinds and numbers), stored in params r0…r3 / n / k. */
export function rulesOf(ex: Pick<Exercise, "params">): Rule[] {
  const pj = projectOf(ex);
  const out: Rule[] = [];
  for (let i = 0; i < (ex.params?.nr ?? 0); i++) {
    const kind = KINDS[ex.params?.[`r${i}`] ?? 0]!;
    const def = ruleOf(pj, kind);
    out.push({ kind, p: def.param === "n" ? (ex.params?.n ?? 0) : def.param === "k" ? (ex.params?.k ?? 0) : 0 });
  }
  return out;
}
const ruleParams = (pj: ProjectId, rules: readonly Rule[]) => ({
  pj: PJ_INDEX(pj),
  nr: rules.length,
  n: rules.find((r) => ruleOf(pj, r.kind).param === "n")?.p ?? 0,
  k: rules.find((r) => r.kind === "planks")?.p ?? 0,
  ...Object.fromEntries(rules.map((r, i) => [`r${i}`, KINDS.indexOf(r.kind)])),
});
/** The plan drawn on the board (rules forms, weak point, Test Day), stored as params a_<attr>. */
export const planParams = (a: Attrs) => Object.fromEntries(Object.entries(a).map(([k, v]) => [`a_${k}`, v]));
export function boardPlanOf(ex: Pick<Exercise, "params">): Attrs {
  return Object.fromEntries(Object.entries(ex.params ?? {}).filter(([k]) => k.startsWith("a_")).map(([k, v]) => [k.slice(2), v]));
}
const listWords = (pj: ProjectId, rules: readonly Rule[]) => rules.map((r) => ruleText(pj, r)).join("; ");
function projectFor(band: GeneratorBand | undefined, level: number, index: number, allowed: readonly ProjectId[]): ProjectId {
  return dealt(band, level, index, allowed);
}

/** Wish List · rules: a plan and its list; it breaks exactly one rule (levels 2–5), or 1–2 of 4 (levels 6–7, set). */
export function rulesExercise(level: number, rng: Rng, index: number, set: boolean, band?: GeneratorBand): Gen {
  const f: Form = set ? "rulesSet" : "rules";
  const pj = projectFor(band, level, index, PROJECT_IDS);
  const rules = ruleList(rng, pj, set ? 4 : 3);
  const nBreak = set ? rng.int(1, 2) : 1;
  const breaks = rng.shuffle(rules.map((r) => r.kind)).slice(0, nBreak);
  const plan = makePlan(rng, pj, rules, breaks);
  const options = lettered(rules, (r) => ({ art: `rule~${pj}~${r.kind}~${r.p}`, text: ruleText(pj, r), say: `pg.rule.${pj}.${r.kind}` }));
  const right = options.filter((_, i) => breaks.includes(rules[i]!.kind)).map((o) => o.id);
  return {
    ...base(rng, f, level, index),
    objective: set ? "Check a plan against every rule on a list and find each rule it breaks" : "Check a plan against a list of rules (must and must not) and find the rule it breaks",
    answer: set ? { kind: "set", correct: right, options } : { kind: "choice", correct: right[0]!, options },
    objectKind: pj,
    params: { mode: mode(f), ...ruleParams(pj, rules), ...planParams(plan) },
    prompt: set ? { line: "pg.prompt.rules.every", text: "Tap every rule this plan breaks." } : { line: "pg.prompt.rules", text: "Which rule does this plan break?" },
    a11yDescription: `A plan for a ${PROJECTS[pj].name}: ${planWords(pj, plan)}. The rules: ${listWords(pj, rules)}. ${set ? "Tap every rule the plan breaks, then press Ready." : "Choose the rule the plan breaks."}`,
  };
}

/** Plan Picker · pick: three plans, one list; exactly one plan follows every rule, the others break one each (different rules). */
export function pickExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const pj = projectFor(band, level, index, lv.trap ? PLANK_PROJECTS : PROJECT_IDS);
  const rules = ruleList(rng, pj, lv.rules4 ? 4 : 3, lv.trap ? "planks" : undefined);
  const kinds = rules.map((r) => r.kind);
  const [b1, b2] = lv.trap ? ["planks" as Kind, rng.pick(kinds.filter((k) => k !== "planks"))] : rng.shuffle(kinds).slice(0, 2);
  const plans = [
    { a: makePlan(rng, pj, rules, []), breaks: null as Kind | null },
    { a: makePlan(rng, pj, rules, [b1!], { fancy: lv.trap && b1 === "planks" }), breaks: b1! },
    { a: makePlan(rng, pj, rules, [b2!]), breaks: b2! },
  ];
  const shown = rng.shuffle(plans);
  const options = lettered(shown, (p, i) => ({ art: `plan~${pj}~${encodeAttrs(p.a)}`, text: `Plan ${"ABC"[i]}`, say: `pg.say.plan.${"abc"[i]}` }));
  return {
    ...base(rng, "pick", level, index),
    objective: "Compare plans against a list of rules and pick the one that follows every rule",
    answer: { kind: "choice", correct: options[shown.findIndex((p) => p.breaks === null)]!.id, options },
    objectKind: pj,
    params: { mode: mode("pick"), ...ruleParams(pj, rules), trap: lv.trap ? 1 : 0 },
    prompt: { line: "pg.prompt.pick", text: "Which plan follows every rule?" },
    a11yDescription: `Three plans for a ${PROJECTS[pj].name}. ${shown.map((p, i) => `Plan ${"ABC"[i]}: ${planWords(pj, p.a)}.`).join(" ")} The rules: ${listWords(pj, rules)}. Choose the plan that follows every rule.`,
  };
}

/** The picture tests of a project (its rules that can be tested by looking; planks are counted, not tested). */
export const testsOf = (pj: ProjectId): Kind[] => PROJECTS[pj].rules.filter((r) => r.test).map((r) => r.kind);
/** Does a build pass the test for rule kind? (the same predicate as the rule) */
export const passes = (pj: ProjectId, a: Attrs, kind: Kind, n: number): boolean => follows(pj, a, { kind, p: ruleOf(pj, kind).param === "n" ? n : 0 });
/** The tests an item runs (params t0…t2) and the seat number n. */
export function testKindsOf(ex: Pick<Exercise, "params">): Kind[] {
  return Array.from({ length: ex.params?.nt ?? 0 }, (_, i) => KINDS[ex.params?.[`t${i}`] ?? 0]!);
}
export const SAME = "same";

/** Plan Picker · test: builds A and B and their test rows; one passed every test and the other failed one (level 7: sometimes the same). */
export function testExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const pj = projectFor(band, level, index, PROJECT_IDS);
  const kinds = rng.shuffle(testsOf(pj)).slice(0, lv.tests);
  const n = rng.pick(PROJECTS[pj].nRange ?? [2]);
  const rules: Rule[] = kinds.map((kind) => ({ kind, p: ruleOf(pj, kind).param === "n" ? n : 0 }));
  const same = lv.other && rng.chance(0.25);
  const fail = rng.pick(kinds);
  const bothFail = same && rng.chance(0.5);
  const good = makePlan(rng, pj, rules, bothFail ? [fail] : []);
  let bad = makePlan(rng, pj, rules, same ? (bothFail ? [fail] : []) : [fail]);
  if (bad.paint === good.paint) bad = { ...bad, paint: (good.paint! + 1) % 3 };
  const goodFirst = rng.chance(0.5);
  const [A, B] = goodFirst ? [good, bad] : [bad, good];
  const options: AnswerOption[] = [
    { id: "a", art: `build~${pj}~${encodeAttrs(A)}`, text: "Build A", say: "pg.say.build.a" },
    { id: "b", art: `build~${pj}~${encodeAttrs(B)}`, text: "Build B", say: "pg.say.build.b" },
    { id: SAME, art: "same", text: "They did the same", say: "pg.say.same" },
  ];
  const marks = (a: Attrs) => kinds.map((k) => `${TESTS[ruleOf(pj, k).test!]} ${passes(pj, a, k, n) ? "passed" : "failed"}`).join(", ");
  return {
    ...base(rng, "test", level, index),
    objective: "Compare two tested builds by their test results",
    answer: { kind: "choice", correct: same ? SAME : goodFirst ? "a" : "b", options },
    objectKind: pj,
    params: { mode: mode("test"), pj: PJ_INDEX(pj), n, nt: kinds.length, ...Object.fromEntries(kinds.map((k, i) => [`t${i}`, KINDS.indexOf(k)])), same: same ? 1 : 0 },
    prompt: { line: "pg.prompt.better", text: "Which one did better?" },
    a11yDescription: `Two built ${PROJECTS[pj].name}s. Build A: ${marks(A)}. Build B: ${marks(B)}. Choose the build that did better, or They did the same.`,
  };
}

/**
 * Plan Picker · weak point: one build and its row of three tests (✓/✗, on the board), exactly one failed. The options
 * are the build's PARTS (the seats, the legs, the back …): the weak point is the part the failed test checks. Projects
 * whose tests check three different parts only (the shade roof's sun and slide tests both check the roof).
 */
export const partsOf = (pj: ProjectId): Kind[] => PROJECTS[pj].rules.filter((r) => r.test && r.part).map((r) => r.kind);
export const WEAK_PROJECTS: readonly ProjectId[] = PROJECT_IDS.filter((pj) => partsOf(pj).length >= 3);
export function weakExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const pj = projectFor(band, level, index, WEAK_PROJECTS);
  const kinds = rng.shuffle(partsOf(pj)).slice(0, 3);
  const n = rng.pick(PROJECTS[pj].nRange ?? [2]);
  const rules: Rule[] = kinds.map((kind) => ({ kind, p: ruleOf(pj, kind).param === "n" ? n : 0 }));
  const fail = rng.pick(kinds);
  const build = makePlan(rng, pj, rules, [fail]);
  const parts = rng.shuffle(kinds);
  const options = lettered(parts, (k) => ({ art: `part~${pj}~${k}`, text: ruleOf(pj, k).part!, say: `pg.say.part.${pj}.${k}` }));
  return {
    ...base(rng, "weak", level, index),
    objective: "Find a tested build's weak point: the part its failed test checks",
    answer: { kind: "choice", correct: options[parts.indexOf(fail)]!.id, options },
    objectKind: pj,
    params: { mode: mode("weak"), pj: PJ_INDEX(pj), n, nt: 3, ...Object.fromEntries(kinds.map((k, i) => [`t${i}`, KINDS.indexOf(k)])), ...planParams(build) },
    prompt: { line: "pg.prompt.weak", text: "What is this build's weak point?" },
    a11yDescription: `A built ${PROJECTS[pj].name}: ${planWords(pj, build)}. Its tests: ${kinds.map((k) => `${TESTS[ruleOf(pj, k).test!]} (checks ${ruleOf(pj, k).part!.toLowerCase()}) ${k === fail ? "failed" : "passed"}`).join(", ")}. Choose the part that is the weak point.`,
  };
}

/**
 * Test Day (levels 2–7): a build and its list (always with the plank limit). Rumble's test marks one rule ✗. Options:
 * fix that part (passes every rule) · start over with a whole new plan (always breaks the plank limit) · change a part
 * that already passed (the ✗ stays).
 */
export type FixType = "fix" | "restart" | "other";
export function fixExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const pj = projectFor(band, level, index, PLANK_PROJECTS);
  const rules = ruleList(rng, pj, lv.rules4 ? 4 : 3, "planks");
  const k = rules.find((r) => r.kind === "planks")!.p;
  const nonPlank = rules.filter((r) => r.kind !== "planks");
  const fail = rng.pick(nonPlank).kind;
  const def = ruleOf(pj, fail);
  const build = makePlan(rng, pj, rules, [fail], { planksAtMost: k - def.fix.planks });
  const failRule = rules.find((r) => r.kind === fail)!;
  const fixed: Attrs = { ...build, [def.attr]: Math.min(...def.pass(failRule.p)), planks: build.planks! + def.fix.planks };
  const restart: Attrs = { ...makePlan(rng, pj, rules, ["planks"], { fancy: true }), paint: (build.paint! + 1) % 3 };
  const otherKind = rng.pick(nonPlank.filter((r) => r.kind !== fail)).kind;
  const changed: Attrs = { ...build, painted: KINDS.indexOf(otherKind) + 1 };
  const opts: { type: FixType; a: Attrs; text: string }[] = rng.shuffle([
    { type: "fix" as const, a: fixed, text: def.fix.text },
    { type: "restart" as const, a: restart, text: "Start over with a new plan" },
    { type: "other" as const, a: changed, text: ruleOf(pj, otherKind).other.text },
  ]);
  const options = lettered(opts, (o) => ({ art: `fixopt~${o.type}~${pj}~${encodeAttrs(o.a)}~${o.type === "other" ? otherKind : fail}`, text: o.text, say: o.type === "restart" ? "pg.say.restart" : o.type === "fix" ? `pg.say.repair.${pj}.${fail}` : `pg.say.other.${pj}.${otherKind}` }));
  return {
    ...base(rng, "fix", level, index),
    objective: "Use a test result to improve a design: fix only the part that failed",
    answer: { kind: "choice", correct: options[opts.findIndex((o) => o.type === "fix")]!.id, options },
    objectKind: pj,
    params: { mode: mode("fix"), ...ruleParams(pj, rules), fail: KINDS.indexOf(fail), other: KINDS.indexOf(otherKind), ...planParams(build) },
    prompt: { line: "pg.prompt.fix", text: "Which fix makes it pass?" },
    a11yDescription: `Test Day for the ${PROJECTS[pj].name}: ${planWords(pj, build)}. The rules: ${rules.map((r) => `${ruleText(pj, r)} ${r.kind === fail ? "✗ failed" : "✓ passed"}`).join("; ")}. Three fixes: ${opts.map((o) => o.text).join("; ")}. Choose the fix that makes it pass every rule.`,
  };
}

// ---------------------------------------------------------------- Seesaw

/** Down setups: Puff and Bobbo on different seats (levels 1–2); two equal crates (level 3 on); equal seats (level 7). */
export interface DownSetup { who: "riders" | "crates"; left: number; right: number; puffSide: Side; bricks: number }
const SEATS = [1, 2, 3] as const;
export const DOWN_RIDERS: readonly DownSetup[] = SEATS.flatMap((l) => SEATS.filter((r) => r !== l).flatMap((r) => (["left", "right"] as const).map((s) => ({ who: "riders" as const, left: l, right: r, puffSide: s, bricks: 0 }))));
export const DOWN_CRATES: readonly DownSetup[] = [1, 2, 3].flatMap((b) => SEATS.flatMap((l) => SEATS.filter((r) => r !== l).map((r) => ({ who: "crates" as const, left: l, right: r, puffSide: "left" as Side, bricks: b }))));
export const DOWN_EQUAL: readonly DownSetup[] = SEATS.flatMap((s) => (["left", "right"] as const).map((p) => ({ who: "riders" as const, left: s, right: s, puffSide: p, bricks: 0 })));
export const downLoads = (d: DownSetup): Load[] => {
  const w = d.who === "riders" ? RIDER_W : d.bricks * BRICK_W;
  return [{ w, seat: d.left, side: "left" }, { w, seat: d.right, side: "right" }];
};
export function downOf(ex: Pick<Exercise, "params">): DownSetup {
  const p = ex.params ?? {};
  return { who: p.cr ? "crates" : "riders", left: p.ls ?? 1, right: p.rs ?? 2, puffSide: p.ps ? "right" : "left", bricks: p.cb ?? 0 };
}
/** Who sits on a side (the option's words). */
export const sideName = (d: DownSetup, s: Side): string => (d.who === "crates" ? (s === "left" ? "The red crate's side" : "The blue crate's side") : s === d.puffSide ? "Puff's side" : "Bobbo's side");

export function downExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const equal = lv.other && rng.chance(0.34);
  const d = equal ? dealt(band, level, index, DOWN_EQUAL, "down-equal") : dealt(band, level, index, level <= 2 ? DOWN_RIDERS : DOWN_CRATES);
  const t = tip(downLoads(d));
  const options: AnswerOption[] = [
    { id: "left", art: "tilt~left", text: sideName(d, "left"), say: d.who === "crates" ? "pg.say.side.red" : `pg.say.side.${d.puffSide === "left" ? "puff" : "bobbo"}` },
    { id: "level", art: "tilt~level", text: "It stays level", say: "pg.say.side.level" },
    { id: "right", art: "tilt~right", text: sideName(d, "right"), say: d.who === "crates" ? "pg.say.side.blue" : `pg.say.side.${d.puffSide === "right" ? "puff" : "bobbo"}` },
  ];
  const who = (s: Side) => (d.who === "crates" ? `${s === "left" ? "a red" : "a blue"} crate of ${d.bricks} ${d.bricks === 1 ? "brick" : "bricks"}` : s === d.puffSide ? "Puff" : "Bobbo");
  return {
    ...base(rng, "down", level, index),
    objective: "Predict which way a seesaw tips: the same weight farther from the middle pushes down more",
    answer: { kind: "choice", correct: t.side, options },
    objectKind: "seesaw",
    params: { mode: mode("down"), cr: d.who === "crates" ? 1 : 0, ls: d.left, rs: d.right, ps: d.puffSide === "right" ? 1 : 0, cb: d.bricks },
    prompt: d.who === "crates" ? { line: "pg.prompt.down.crates", text: "The two crates weigh the same. Which side goes down?" } : { line: "pg.prompt.down", text: "Puff and Bobbo are the same weight. Which side goes down?" },
    a11yDescription: `A seesaw with seat marks 1, 2 and 3 on each side of the middle. On the left, ${who("left")} at seat ${d.left}. On the right, ${who("right")} at seat ${d.right}. Which side goes down, or does it stay level?`,
  };
}

/**
 * Lift: a big sand crate (3 bricks, drawn bigger than a rider) at seat 1 on one side; the rider chooses a seat on the
 * other. The question asks what the picture shows (distance from the middle), not the hidden weights: "where is the
 * lift easiest?" (seat 3: farthest out, the biggest push) or, at level 7, half the time "where is it hardest?"
 * (seat 1). The test on the board (solver-checked, margin ≥ 1) shows seat 3 lifting it and seats 1–2 not.
 */
export interface LiftSetup { rider: Rider; riderSide: Side; bricks: number; crateSeat: number }
export const LIFT_BRICKS = 3;
export const LIFTS: readonly LiftSetup[] = (["puff", "bobbo"] as const).flatMap((rider) => (["left", "right"] as const).map((riderSide) => ({ rider, riderSide, bricks: LIFT_BRICKS, crateSeat: 1 })));
export const liftOf = (ex: Pick<Exercise, "params">): LiftSetup => ({ rider: ex.params?.rd ? "bobbo" : "puff", riderSide: ex.params?.sd ? "right" : "left", bricks: ex.params?.cb ?? 3, crateSeat: ex.params?.cs ?? 1 });
/** Margin of a lift from seat s (> 0 lifts). */
export const liftMargin = (l: LiftSetup, seat: number): number => RIDER_W * seat - l.bricks * BRICK_W * l.crateSeat;
const seatWord = (s: number) => (s === 1 ? "Seat 1, next to the middle" : s === 2 ? "Seat 2" : "Seat 3, at the end, farthest from the middle");
/** "hardest" items (level 7): the reversed question. */
export const isHard = (ex: Pick<Exercise, "params">): boolean => (ex.params?.q ?? 0) === 1;

export function liftExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const l = dealt(band, level, index, LIFTS);
  const hard = lv.other && rng.chance(0.5);
  const options: AnswerOption[] = SEATS.map((s) => ({ id: `s${s}`, art: `seat~${s}`, text: `Seat ${s}` }));
  const name = RIDER_NAME[l.rider];
  return {
    ...base(rng, "lift", level, index),
    objective: "Compare seats on a seesaw: sitting farther from the middle gives a bigger push, so lifting is easier",
    answer: { kind: "choice", correct: hard ? "s1" : "s3", options },
    objectKind: "seesaw",
    params: { mode: mode("lift"), rd: l.rider === "bobbo" ? 1 : 0, sd: l.riderSide === "right" ? 1 : 0, cb: l.bricks, cs: l.crateSeat, q: hard ? 1 : 0 },
    prompt: hard
      ? { line: "pg.prompt.lift.hard", vars: { rider: name }, text: `Where is lifting the crate hardest for ${name}?` }
      : { line: "pg.prompt.lift", vars: { rider: name }, text: `Where can ${name} lift the crate most easily?` },
    a11yDescription: `A seesaw. On the ${l.riderSide === "left" ? "right" : "left"}, a big sand crate of ${l.bricks} bricks sits at seat ${l.crateSeat}, next to the middle. ${name} can sit at seat 1, 2 or 3 on the ${l.riderSide}. ${seatWord(3)}.`,
  };
}

/**
 * Pivot: a plank 6 long, the crate (3 bricks) at one end, the rider pushing at the other; the log at spot 1 (by the
 * crate), 2, or 3 (halfway along). "Where makes the lift easiest?" → spot 1 (the rider's side is longest); level 7
 * sometimes asks "hardest?" → spot 3. Solver-checked: only spot 1 lifts it, for any plank weight 0–1.
 */
export interface PivotSetup { rider: Rider; crateSide: Side }
export const PIVOTS: readonly PivotSetup[] = (["puff", "bobbo"] as const).flatMap((rider) => (["left", "right"] as const).map((crateSide) => ({ rider, crateSide })));
export const PIVOT_BRICKS = 3;
export const pivotOf = (ex: Pick<Exercise, "params">): PivotSetup => ({ rider: ex.params?.rd ? "bobbo" : "puff", crateSide: ex.params?.sd ? "right" : "left" });
export function pivotExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const p = dealt(band, level, index, PIVOTS);
  const hard = lv.other && rng.chance(0.5);
  const options: AnswerOption[] = SEATS.map((x) => ({ id: `x${x}`, art: `log~${x}`, text: x === 1 ? "Spot 1, by the crate" : x === 3 ? "Spot 3, halfway along" : "Spot 2" }));
  const name = RIDER_NAME[p.rider];
  return {
    ...base(rng, "pivot", level, index),
    objective: "Compare where to put a lever's pivot: closer to the load makes the lift easier",
    answer: { kind: "choice", correct: hard ? "x3" : "x1", options },
    objectKind: "seesaw",
    params: { mode: mode("pivot"), rd: p.rider === "bobbo" ? 1 : 0, sd: p.crateSide === "right" ? 1 : 0, cb: PIVOT_BRICKS, q: hard ? 1 : 0 },
    prompt: hard ? { line: "pg.prompt.pivot.hard", text: "Where would the log make the lift hardest?" } : { line: "pg.prompt.pivot", text: "Where should the log go to make the lift easiest?" },
    a11yDescription: `A long plank. A big sand crate of ${PIVOT_BRICKS} bricks sits on the ${p.crateSide} end; ${name} pushes down on the other end. The log can go at spot 1 (by the crate), spot 2, or spot 3 (halfway along the plank).`,
  };
}

/** Balance (level 7): the big crate at a seat; where does the small crate balance it? (bricks × seat the same on both sides) */
export interface BalanceSetup { side: Side; big: number; bigSeat: number; small: number }
export const BALANCES: readonly BalanceSetup[] = [{ big: 2, bigSeat: 1, small: 1 }, { big: 3, bigSeat: 1, small: 1 }, { big: 3, bigSeat: 2, small: 2 }].flatMap((b) => (["left", "right"] as const).map((side) => ({ side, ...b })));
export const balanceOf = (ex: Pick<Exercise, "params">): BalanceSetup => ({ side: ex.params?.sd ? "right" : "left", big: ex.params?.bb ?? 2, bigSeat: ex.params?.bs ?? 1, small: ex.params?.sb ?? 1 });
/** 0 = balanced at that seat; otherwise the side that goes down. */
export const balanceTip = (b: BalanceSetup, seat: number) => tip([{ w: b.big * BRICK_W, seat: b.bigSeat, side: b.side }, { w: b.small * BRICK_W, seat, side: b.side === "left" ? "right" : "left" }]);
export const balanceKey = (b: Pick<BalanceSetup, "big" | "bigSeat">): string => `${b.big}at${b.bigSeat}`;
export function balanceExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const b = dealt(band, level, index, BALANCES);
  const options: AnswerOption[] = SEATS.map((s) => ({ id: `s${s}`, art: `seat~${s}`, text: `Seat ${s}` }));
  const right = SEATS.filter((s) => balanceTip(b, s).side === "level");
  return {
    ...base(rng, "balance", level, index),
    objective: "Balance a seesaw: a lighter load sits farther from the middle (weight × distance the same on both sides)",
    answer: { kind: "choice", correct: `s${right[0]}`, options },
    objectKind: "seesaw",
    params: { mode: mode("balance"), sd: b.side === "right" ? 1 : 0, bb: b.big, bs: b.bigSeat, sb: b.small },
    prompt: { line: "pg.prompt.balance", text: "Where does the small crate balance the big one?" },
    a11yDescription: `A seesaw. On the ${b.side}, a big crate of ${b.big} bricks at seat ${b.bigSeat}. On the ${b.side === "left" ? "right" : "left"}, a small crate of ${b.small} ${b.small === 1 ? "brick" : "bricks"} can go at seat 1, 2 or 3.`,
  };
}

// ---------------------------------------------------------------- Machine Yard

const PERMS3 = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] as const;
export const CARGO = ["sand", "logs", "toys"] as const;
export interface RampSetup { perm: number; cargo: number; way: boolean }
export const RAMPS: readonly RampSetup[] = PERMS3.flatMap((_, perm) => CARGO.map((_c, cargo) => ({ perm, cargo, way: false })));

/** Ramps up to the deck (all 2 high, lengths 3, 4 and 6): "smallest push?" → the longest; "shortest way up?" → the shortest. */
export function rampExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const r = dealt(band, level, index, RAMPS);
  const way = lv.other && rng.chance(0.5);
  const lens: number[] = PERMS3[r.perm]!.map((i) => RAMP_LENGTHS[i]!);
  const options = lettered(lens, (L) => ({ art: `ramp~${L}`, text: L === 6 ? "Long ramp" : L === 4 ? "Middle ramp" : "Short ramp" }));
  const target = way ? Math.min(...lens) : Math.max(...lens);
  return {
    ...base(rng, "ramp", level, index),
    objective: way ? "Compare ramps: a steeper ramp is a shorter way up, but needs a bigger push" : "Compare ramps: a longer, gentler ramp needs a smaller push",
    answer: { kind: "choice", correct: options[lens.indexOf(target)]!.id, options },
    objectKind: "ramp",
    params: { mode: mode("ramp"), q: way ? 1 : 0, cg: r.cargo, pm: r.perm },
    prompt: way ? { line: "pg.prompt.ramp.way", text: "Which is the shortest way up?" } : { line: "pg.prompt.ramp", text: "Which ramp needs the smallest push?" },
    a11yDescription: `Three ramps up to the same deck, for a wagon of ${CARGO[r.cargo]}: ${lens.map((L) => (L === 6 ? "a long, gentle ramp" : L === 4 ? "a middle ramp" : "a short, steep ramp")).join(", ")}.`,
  };
}

export interface SlideSetup { set: number; perm: number }
export const SLIDES: readonly SlideSetup[] = SLIDE_SETS.flatMap((_, set) => PERMS3.map((_p, perm) => ({ set, perm })));
/** Slides from the same deck: "first to the bottom?" → the steepest; level 7 also "slowest?" → the gentlest. */
export function slideExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const s = dealt(band, level, index, SLIDES);
  const slow = lv.other && rng.chance(0.5);
  const angles = PERMS3[s.perm]!.map((i) => SLIDE_SETS[s.set]![i]!);
  const options = lettered(angles, (a) => ({ art: `slide~${a}`, text: a === Math.max(...angles) ? "Steep slide" : a === Math.min(...angles) ? "Gentle slide" : "Middle slide" }));
  const target = slow ? Math.min(...angles) : Math.max(...angles);
  return {
    ...base(rng, "slide", level, index),
    objective: "Compare slides from the same height: the steeper slide is quicker to the bottom",
    answer: { kind: "choice", correct: options[angles.indexOf(target)]!.id, options },
    objectKind: "slide",
    params: { mode: mode("slide"), q: slow ? 1 : 0, ss: s.set, pm: s.perm },
    prompt: slow ? { line: "pg.prompt.slide.slow", text: "Which slide is the slowest?" } : { line: "pg.prompt.slide", text: "Which slide gets you to the bottom first?" },
    a11yDescription: `Three slides from the same deck: ${angles.map((a) => (a === Math.max(...angles) ? "a steep slide" : a === Math.min(...angles) ? "a gentle slide" : "a middle slide")).join(", ")}.`,
  };
}

export const LOADS = ["sand", "apples", "toys"] as const;
export interface PulleySetup { who: Rider; load: number }
export const PULLEYS: readonly PulleySetup[] = (["puff", "bobbo"] as const).flatMap((who) => LOADS.map((_l, load) => ({ who, load })));
/** Pulley: a fixed pulley on the treehouse beam. "How do you lift it?" or (level 5 on) "which way does the bucket go?" */
export function pulleyExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const p = dealt(band, level, index, PULLEYS);
  const dir = lv.other && rng.chance(0.5);
  const name = RIDER_NAME[p.who];
  const options: AnswerOption[] = rng.shuffle(dir
    ? [{ id: "up", art: "dir~up", text: "It goes up", say: "pg.say.dir.up" }, { id: "down", art: "dir~down", text: "It goes down", say: "pg.say.dir.down" }, { id: "stays", art: "dir~stays", text: "It stays", say: "pg.say.dir.stays" }]
    : [{ id: "pull", art: "act~pull", text: "Pull the rope down", say: "pg.say.act.pull" }, { id: "push", art: "act~push", text: "Push the rope up", say: "pg.say.act.push" }, { id: "letgo", art: "act~letgo", text: "Let go of the rope", say: "pg.say.act.letgo" }]);
  return {
    ...base(rng, "pulley", level, index),
    objective: "Use a pulley: pulling down on the rope lifts the load (a rope can only pull)",
    answer: { kind: "choice", correct: dir ? "up" : "pull", options },
    objectKind: "pulley",
    params: { mode: mode("pulley"), q: dir ? 1 : 0, wh: p.who === "bobbo" ? 1 : 0, ld: p.load },
    prompt: dir ? { line: "pg.prompt.pulley.dir", vars: { who: name }, text: `${name} pulls down. Which way does the bucket go?` } : { line: "pg.prompt.pulley", text: "How do you lift the bucket?" },
    a11yDescription: `A pulley wheel hangs from the treehouse beam. A rope goes over it: one end holds a bucket of ${LOADS[p.load]} on the ground, and ${name} holds the other end.`,
  };
}

/** Two ropes (level 7): a bucket on one rope, and a bucket on a moving pulley held by two ropes. */
export function ropesExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const load = dealt(band, level, index, [0, 1, 2]);
  const options: AnswerOption[] = rng.shuffle([
    { id: "one", art: "ropes~one", text: "One rope", say: "pg.say.ropes.one" },
    { id: "two", art: "ropes~two", text: "Two ropes", say: "pg.say.ropes.two" },
    { id: SAME, art: "ropes~same", text: "The same pull", say: "pg.say.ropes.same" },
  ]);
  return {
    ...base(rng, "ropes", level, index),
    objective: "Compare pulleys: a load held by two ropes needs about half the pull (but twice the rope)",
    answer: { kind: "choice", correct: "two", options },
    objectKind: "pulley",
    params: { mode: mode("ropes"), ld: load },
    prompt: { line: "pg.prompt.ropes", text: "Which needs a smaller pull?" },
    a11yDescription: `Two buckets of ${LOADS[load]}, the same size. One hangs from one rope over a wheel. The other hangs from a wheel held up by two ropes.`,
  };
}

export const THINGS = ["sandbox", "toy chest", "planter", "brick crate"] as const;
/** Wheels: drag it, on round wheels, or on square wheels (level 6 on: drag, round log rollers, square posts). */
export function wheelsExercise(level: number, rng: Rng, index: number, lv: Level, band?: GeneratorBand): Gen {
  const obj = dealt(band, level, index, [0, 1, 2, 3]);
  const rollers = lv.other;
  const options: AnswerOption[] = rng.shuffle(rollers
    ? [{ id: "drag", art: "move~drag", text: "Drag it", say: "pg.say.move.drag" }, { id: "round", art: "move~logs", text: "On round logs", say: "pg.say.move.logs" }, { id: "square", art: "move~posts", text: "On square posts", say: "pg.say.move.posts" }]
    : [{ id: "drag", art: "move~drag", text: "Drag it", say: "pg.say.move.drag" }, { id: "round", art: "move~round", text: "On round wheels", say: "pg.say.move.round" }, { id: "square", art: "move~square", text: "On square wheels", say: "pg.say.move.square" }]);
  const thing = THINGS[obj]!;
  return {
    ...base(rng, "wheels", level, index),
    objective: rollers ? "Move a heavy load on round rollers: they roll instead of rubbing along the ground" : "Put a heavy load on round wheels: wheels roll instead of rubbing along the ground",
    answer: { kind: "choice", correct: "round", options },
    objectKind: "wheels",
    params: { mode: mode("wheels"), ob: obj, rl: rollers ? 1 : 0 },
    prompt: { line: "pg.prompt.wheels", vars: { thing }, text: `Which way is easiest to move the ${thing}?` },
    a11yDescription: `A heavy ${thing}. Three ways to move it: ${options.map((o) => o.text!.toLowerCase()).join(", ")}.`,
  };
}

// ---------------------------------------------------------------- dispatcher

export const generatePlaygroundBuild: ExerciseGenerator = (rawLevel, rng, index, band) => {
  const level = clampLevel(rawLevel);
  const lv = PG_LEVELS[level]!;
  const form = formAt(level, index, band);
  switch (form) {
    case "problem":
      return problemExercise(level, rng, index, band);
    case "fixn":
      return fixnExercise(level, rng, index, band);
    case "rules":
      return rulesExercise(level, rng, index, false, band);
    case "rulesSet":
      return rulesExercise(level, rng, index, true, band);
    case "pick":
      return pickExercise(level, rng, index, lv, band);
    case "test":
      return testExercise(level, rng, index, lv, band);
    case "weak":
      return weakExercise(level, rng, index, band);
    case "down":
      return downExercise(level, rng, index, lv, band);
    case "lift":
      return liftExercise(level, rng, index, lv, band);
    case "pivot":
      return pivotExercise(level, rng, index, lv, band);
    case "balance":
      return balanceExercise(level, rng, index, band);
    case "ramp":
      return rampExercise(level, rng, index, lv, band);
    case "slide":
      return slideExercise(level, rng, index, lv, band);
    case "pulley":
      return pulleyExercise(level, rng, index, lv, band);
    case "ropes":
      return ropesExercise(level, rng, index, band);
    case "wheels":
      return wheelsExercise(level, rng, index, lv, band);
    case "fix":
      return fixExercise(level, rng, index, lv, band);
  }
};

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const formOf = (ex: Pick<Exercise, "params">): Form => FORMS[ex.params?.mode ?? 0] ?? "problem";
export const gameOf = (ex: Pick<Exercise, "params">): Game => GAME_OF[formOf(ex)];
export const problemOf = (ex: Pick<Exercise, "params">): ProblemId => PROBLEM_IDS[ex.params?.pb ?? 0] ?? "hot";
export const kindAt = (i: number | undefined): Kind => KINDS[i ?? 0] ?? "seats";
export { RULE_TEXT };
/** Seat word for an accessible name. */
export { seatWord };
/** A test chip's art: `test~<test>~<1 passed | 0 failed>`. */
export const parseTest = (art: string | undefined) => {
  const [, test = "sit", ok = "1"] = parseKey(art);
  return { test, ok: ok === "1" };
};
/** A Test Day option's art: `fixopt~<type>~<project>~<attrs>~<kind>`. */
export function parseFixOpt(art: string | undefined): { type: FixType; pj: ProjectId; a: Attrs; kind: Kind } {
  const [, type = "fix", pj = "bench", attrs = "", kind = "seats"] = parseKey(art);
  return { type: type as FixType, pj: pj as ProjectId, a: decodeAttrs(attrs), kind: kind as Kind };
}
/** A plan or build option's art: `plan~<project>~<attrs>` / `build~…`. */
export function parsePlan(art: string | undefined): { pj: ProjectId; a: Attrs } {
  const [, pj = "bench", attrs = ""] = parseKey(art);
  return { pj: pj as ProjectId, a: decodeAttrs(attrs) };
}
export const brokenOf = broken;
