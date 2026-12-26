import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { type Rng, createRng, hashSeed } from "../../engine/rng";
import {
  BACK, BUILD, CALM, COUNCIL, COUNCIL_ONLY_B, COUNCIL_ONLY_Z, CROSS, type CrossScene, DEMANDS, DISGUISED, FAIR, type Friend, JUDGED, NAME, NOT_STEPS, OPENING, PICK, PLAN,
  type PickScene, STUCK, TALK, TUTORIAL,
} from "./bank";
import { LINES } from "./lines";
import { MODES, type Mode, POSTER, SLOTS, WHEN_LABEL, kindOf, pairKind } from "./logic";

/**
 * Snug's Treehouse Talks — seeded generator (pure: same level + rng + index → same exercise). Spec §J3.4; pedagogy and
 * the level table: docs/worlds/treehouse-talks.md. A round is one council session: 7 cases from the forms unlocked so
 * far (newest first), then the finale (an engine `closer`): Council Opening at levels 0–3, Council Decision from 4.
 *
 *   Lv  new idea (one)                                   new form(s)
 *   0   say how you feel without blaming (tutorial)      I-Statement · pick, · calm
 *   1   say back what you heard                          Say It Back
 *   2   cool down first, then say what you need          Talk-It-Out · next (poster steps 1–2)
 *   3   an I-statement has three parts                   I-Statement · build
 *   4   a fair idea meets both people's needs            Fair Idea; the finale becomes Council Decision
 *   5   when stuck, change the strategy, not the goal    Stuck Board · strategy
 *   6   a choice affects the chooser and others          Crossroads · who
 *   7   the whole talk-it-out poster                     Talk-It-Out · next (any step), · order
 *   8   consequences now and later                       Crossroads · when
 *   9   plan the steps of a big project                  Stuck Board · plan
 */
export const TT_AGES = [9, 12] as const;
export const SKILL = {
  i: "sel.talk.i-statement",
  listen: "sel.talk.listen",
  steps: "sel.conflict.steps",
  persist: "sel.persist.strategy",
  decide: "sel.decide.consequence",
} as const;
export const MODE_SKILL: Record<Mode, string> = {
  calm: SKILL.i, pick: SKILL.i, build: SKILL.i, opening: SKILL.i,
  back: SKILL.listen,
  next: SKILL.steps, order: SKILL.steps, fair: SKILL.steps, council: SKILL.steps,
  stuck: SKILL.persist, plan: SKILL.persist,
  who: SKILL.decide, when: SKILL.decide,
};
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  calm: "Choose the calm, clear I-statement over sarcasm and a threat",
  pick: "Tell an I-statement from blaming and name-calling",
  build: "Build an I-statement from a feeling word, what happened and a request",
  back: "Say back what someone said, keeping their meaning, to show they were heard",
  next: "Choose the next step of the talk-it-out poster",
  order: "Order the talk-it-out steps: say the need, think of ideas, then choose one",
  fair: "Choose the idea that meets both people's needs",
  stuck: "Choose a new strategy when the same way keeps not working",
  plan: "Put the steps of a big project in an order that works",
  who: "Sort the consequences of a choice: for the chooser or for others",
  when: "Sort the consequences of a choice: today or another day",
  opening: "Open the council with an I-statement instead of blame",
  council: "Choose the idea that meets both friends' needs in the treehouse",
};

/** One new idea per level (unit-tested: each is used at its level, and no slot practises an idea before it is taught). */
export const IDEAS: readonly string[] = ["i", "back", "poster", "parts", "fair", "stuck", "who", "whole", "when", "plan"];
export function ideaOf(mode: Mode, lv: number): string {
  switch (mode) {
    case "calm": case "pick": case "opening": return "i";
    case "back": return "back";
    case "next": return lv >= 7 ? "whole" : "poster";
    case "build": return "parts";
    case "fair": case "council": return "fair";
    case "stuck": return "stuck";
    case "who": return "who";
    case "order": return "whole";
    case "when": return "when";
    case "plan": return "plan";
  }
}

/** Items 0–6 rotate through the level's forms, newest first; item 7 is the finale. */
export const LEVELS: readonly (readonly Mode[])[] = [
  ["pick", "calm", "pick", "calm", "pick", "calm", "pick", "opening"],
  ["back", "pick", "back", "calm", "back", "pick", "calm", "opening"],
  ["next", "back", "next", "pick", "next", "back", "calm", "opening"],
  ["build", "next", "build", "back", "build", "pick", "next", "opening"],
  ["fair", "build", "fair", "next", "fair", "back", "pick", "council"],
  ["stuck", "fair", "stuck", "build", "stuck", "next", "back", "council"],
  ["who", "stuck", "who", "fair", "who", "build", "back", "council"],
  ["order", "next", "order", "back", "who", "stuck", "build", "council"],
  ["when", "order", "when", "who", "stuck", "build", "back", "council"],
  ["plan", "when", "plan", "back", "order", "stuck", "pick", "council"],
];
export const TT_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

// ---------------------------------------------------------------- pools dealt without repeats in a round

/** The pool a form draws its scenario from. Next and Order share the Talk-It-Out cases; Who and When the Crossroads. */
export function poolKey(mode: Mode): string {
  if (mode === "next" || mode === "order") return "talk";
  if (mode === "who" || mode === "when") return "cross";
  return mode;
}
export const POOL_SIZE: Record<string, number> = {
  calm: CALM.length, pick: PICK.length, opening: OPENING.length, back: BACK.length, talk: TALK.length, build: BUILD.length,
  fair: FAIR.length, council: COUNCIL.length, stuck: STUCK.length, cross: CROSS.length, plan: PLAN.length,
};
/**
 * Every slot of the level table has an ordinal among the slots of its pool. A round deals one shuffle of each pool
 * (seeded by `band.round`, the same in every band), and the slot's ordinal picks from it. Every pool is at least as big
 * as its slots in the whole table (unit-tested), so no two slots of a round, in any band it can reach, share a scenario.
 */
export const POOL_SLOTS: Record<string, string[]> = {};
LEVELS.forEach((slots, lv) => slots.forEach((m, i) => (POOL_SLOTS[poolKey(m)] ??= []).push(`${lv}:${i}`)));
function dealt(rng: Rng, lv: number, index: number, key: string, band?: GeneratorBand): number {
  const n = POOL_SIZE[key]!;
  const k = (POOL_SLOTS[key] ?? []).indexOf(`${lv}:${index % BAND}`);
  if (band?.round === undefined || k < 0) return rng.int(0, n - 1);
  return createRng(hashSeed(band.round, "tt", key)).shuffle(Array.from({ length: n }, (_, i) => i))[k % n]!;
}

// ---------------------------------------------------------------- helpers

/** Fill {one} / {many} with the item's friends (the same rule as the voice catalogue). */
export function fill(text: string, one: Friend, many: Friend = one): string {
  const t = text.replace(/\{one\}/g, NAME[one]).replace(/\{many\}/g, NAME[many]);
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const promptOf = (line: string, one: Friend, many: Friend = one) => ({ line, text: fill(LINES[line]!.text, one, many) });
const opt = (id: string, text: string, say: string): AnswerOption => ({ id, text, say });
const mIndex = (m: Mode) => MODES.indexOf(m);

/** Voice-line ids for scenes and cards (catalogue.ts writes their text). */
export const sceneLine = (mode: string, id: string) => `tt.sc.${mode}.${id}`;
export const cardLine = (mode: string, id: string, part: string | number) => `tt.card.${mode}.${id}.${part}`;

type Item = Omit<Exercise, "difficulty">;
const base = (mode: Mode, id: string, seed: number, objectKind: string, lv: number, s: number): Pick<Item, "id" | "skillId" | "objective" | "ages" | "interaction" | "objectKind" | "seed" | "variety" | "closer"> & { params: Record<string, number> } => ({
  id, skillId: MODE_SKILL[mode], objective: OBJECTIVE[mode], ages: TT_AGES, interaction: "choose", objectKind, seed,
  variety: mode === "opening" || mode === "council" ? "council" : mode, closer: mode === "opening" || mode === "council" ? true : undefined,
  params: { m: mIndex(mode), s, lv },
});

// ---------------------------------------------------------------- item builders

function istateChoice(rng: Rng, mode: "pick" | "opening", sc: PickScene, s: number, id: string, seed: number, lv: number): Item {
  const poolName = mode === "opening" ? "opening" : sc === TUTORIAL ? "tutorial" : "pick";
  const options = rng.shuffle([opt("istate", sc.right, cardLine(poolName, sc.id, "right")), opt("blame", sc.blame, cardLine(poolName, sc.id, "blame")), opt("names", sc.names, cardLine(poolName, sc.id, "names"))]);
  return {
    ...base(mode, id, seed, pairKind(sc.speaker, sc.other), lv, s),
    answer: { kind: "choice", correct: "istate", options },
    prompt: promptOf("tt.prompt.pick", sc.speaker, sc.other),
    a11yDescription: `${mode === "opening" ? "Council opening. " : ""}${sc.scene} Three things ${NAME[sc.speaker]} could say.`,
  };
}

function calmItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const sc = CALM[s]!;
  const options = rng.shuffle([opt("istate", sc.right, cardLine("calm", sc.id, "right")), opt("sarcasm", sc.sarcasm, cardLine("calm", sc.id, "sarcasm")), opt("threat", sc.threat, cardLine("calm", sc.id, "threat"))]);
  return {
    ...base("calm", id, seed, pairKind(sc.speaker, sc.other), lv, s),
    answer: { kind: "choice", correct: "istate", options },
    prompt: promptOf("tt.prompt.calm", sc.speaker, sc.other),
    a11yDescription: `${sc.scene} Three things ${NAME[sc.speaker]} could say.`,
  };
}

function backItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const sc = BACK[s]!;
  const options = rng.shuffle([opt("para", sc.para, cardLine("back", sc.id, "para")), opt("argue", sc.argue, cardLine("back", sc.id, "argue")), opt("subject", sc.subject, cardLine("back", sc.id, "subject"))]);
  return {
    ...base("back", id, seed, pairKind(sc.speaker, sc.listener), lv, s),
    answer: { kind: "choice", correct: "para", options },
    prompt: promptOf("tt.prompt.back", sc.speaker, sc.listener),
    a11yDescription: `${NAME[sc.speaker]} says to ${NAME[sc.listener]}: "${sc.quote}" Three things ${NAME[sc.listener]} could say back.`,
  };
}

/** Talk-It-Out · next: `d` poster steps are done (ticked); the right card acts out step d + 1; two non-steps. */
function nextItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const c = TALK[s]!;
  const d = lv >= 7 ? rng.int(0, 4) : rng.int(0, 1);
  const nots = rng.shuffle(NOT_STEPS.map((_, i) => i)).slice(0, 2);
  const options = rng.shuffle([opt(`step${d + 1}`, c.steps[d]!, cardLine("talk", c.id, d + 1)), ...nots.map((i) => opt(`not${i}`, NOT_STEPS[i]!, `tt.card.talk.not.${i}`))]);
  const ticked = POSTER.slice(0, d).map((x) => x.n);
  return {
    ...base("next", id, seed, pairKind(c.a, c.b), lv, s),
    params: { m: mIndex("next"), s, lv, d },
    answer: { kind: "choice", correct: `step${d + 1}`, options },
    prompt: promptOf("tt.prompt.next", c.a, c.b),
    a11yDescription: `${c.scene} The council poster has five steps: ${POSTER.map((x) => `${x.n}, ${x.label}`).join("; ")}. ${ticked.length ? `Done and ticked: step${ticked.length > 1 ? "s" : ""} ${ticked.join(" and ")}.` : "No step is ticked yet."}`,
  };
}

/** Talk-It-Out · order: the case's need, ideas and choice (forced: you can't choose before there are ideas). */
function orderItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const c = TALK[s]!;
  const parts = [{ role: "need", step: 2 }, { role: "ideas", step: 4 }, { role: "choose", step: 5 }] as const;
  const shown = rng.shuffle(parts.map((x) => x));
  const pieces = shown.map((x, i) => opt(`c${i + 1}`, c.steps[x.step - 1]!, cardLine("talk", c.id, x.step)));
  const order = parts.map((x) => `c${shown.indexOf(x) + 1}`);
  return {
    ...base("order", id, seed, pairKind(c.a, c.b), lv, s),
    answer: { kind: "sequence", order, pieces },
    prompt: promptOf("tt.prompt.order", c.a, c.b),
    a11yDescription: `${c.scene} Three steps they took, to put in order: first, next, last.`,
  };
}

function buildItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const sc = BUILD[s]!;
  const di = rng.int(0, DISGUISED.length - 1), ji = rng.int(0, JUDGED.length - 1), mi = rng.int(0, DEMANDS.length - 1);
  const pieces = rng.shuffle([
    opt("feel", sc.feel, cardLine("build", sc.id, "feel")), opt("when", sc.when, cardLine("build", sc.id, "when")), opt("like", sc.like, cardLine("build", sc.id, "like")),
    opt("dis", DISGUISED[di]!, `tt.card.build.dis.${di}`), opt("jud", JUDGED[ji]!, `tt.card.build.jud.${ji}`), opt("dem", DEMANDS[mi]!, `tt.card.build.dem.${mi}`),
  ]);
  return {
    ...base("build", id, seed, pairKind(sc.speaker, sc.other), lv, s),
    params: { m: mIndex("build"), s, lv, di, ji, mi },
    answer: { kind: "sequence", order: ["feel", "when", "like"], pieces },
    prompt: promptOf("tt.prompt.build", sc.speaker, sc.other),
    a11yDescription: `${sc.scene} Three slots: ${SLOTS.join(", ")}. Six word tiles.`,
  };
}

/** Fair Idea: levels 4–5 show three ideas (both, one side, none); from 6, four (both, each side, none). */
function fairItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const c = FAIR[s]!;
  const side = rng.int(0, 1);
  const four = lv >= 6;
  const ideas = [opt("both", c.both, cardLine("fair", c.id, "both")), ...(four || side === 0 ? [opt("only-a", c.onlyA, cardLine("fair", c.id, "onlyA"))] : []), ...(four || side === 1 ? [opt("only-b", c.onlyB, cardLine("fair", c.id, "onlyB"))] : []), opt("none", c.none, cardLine("fair", c.id, "none"))];
  return {
    ...base("fair", id, seed, pairKind(c.a, c.b), lv, s),
    params: { m: mIndex("fair"), s, lv, side, four: four ? 1 : 0 },
    answer: { kind: "choice", correct: "both", options: rng.shuffle(ideas) },
    prompt: promptOf("tt.prompt.fair", c.a, c.b),
    a11yDescription: `${c.scene} Needs board: ${NAME[c.a]} needs ${c.needA}. ${NAME[c.b]} needs ${c.needB}.`,
  };
}

function councilItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const c = COUNCIL[s]!;
  const side = rng.int(0, 1);
  const four = lv >= 6;
  const ideas = [opt("both", c.both, cardLine("council", c.id, "both")), ...(four || side === 0 ? [opt("only-bobbo", COUNCIL_ONLY_B, "tt.card.council.onlyB")] : []), ...(four || side === 1 ? [opt("only-zuzu", COUNCIL_ONLY_Z, "tt.card.council.onlyZ")] : []), opt("near", c.near, cardLine("council", c.id, "near"))];
  return {
    ...base("council", id, seed, pairKind("bobbo", "zuzu"), lv, s),
    params: { m: mIndex("council"), s, lv, side, four: four ? 1 : 0 },
    answer: { kind: "choice", correct: "both", options: rng.shuffle(ideas) },
    prompt: promptOf("tt.prompt.fair", "bobbo", "zuzu"),
    a11yDescription: `Treehouse Council decision. Needs board: Bobbo needs ${c.needB}. Zuzu needs ${c.needZ}.`,
  };
}

/** Stuck Board · strategy: levels 5–6 show one strategy (three cards); from 7, both strategies (four cards). */
function stuckItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const c = STUCK[s]!;
  const four = lv >= 7;
  const w = rng.int(0, 1);
  const ways = four ? [0, 1] : [w];
  const options = rng.shuffle([...ways.map((i) => opt(`way${i + 1}`, c.ways[i]!, cardLine("stuck", c.id, `way${i + 1}`))), opt("fixed", c.fixed, cardLine("stuck", c.id, "fixed")), opt("same", c.same, cardLine("stuck", c.id, "same"))]);
  const right = ways.map((i) => `way${i + 1}`);
  return {
    ...base("stuck", id, seed, kindOf(c.friend), lv, s),
    params: { m: mIndex("stuck"), s, lv, w, four: four ? 1 : 0 },
    answer: { kind: "choice", correct: right[0]!, ...(right.length > 1 ? { also: right.slice(1) } : {}), options },
    prompt: promptOf("tt.prompt.stuck", c.friend),
    a11yDescription: `${c.scene}`,
  };
}

function planItem(rng: Rng, s: number, id: string, seed: number, lv: number): Item {
  const c = PLAN[s]!;
  const idx = c.steps.map((_, i) => i);
  let shown = rng.shuffle(idx);
  // never already in order
  for (let g = 0; g < 20 && shown.every((x, i) => x === i); g++) shown = rng.shuffle(idx);
  const pieces = shown.map((x, i) => opt(`c${i + 1}`, c.steps[x]!, cardLine("plan", c.id, x)));
  const order = idx.map((x) => `c${shown.indexOf(x) + 1}`);
  return {
    ...base("plan", id, seed, kindOf(c.friend), lv, s),
    answer: { kind: "sequence", order, pieces },
    prompt: promptOf("tt.prompt.plan", c.friend),
    a11yDescription: `${c.title} ${c.steps.length} steps to put in order.`,
  };
}

/** Pick 4 of a scene's 6 cards: who needs both sides; when needs a today card and another-day card, and ≤ 1 untimed. */
export function crossCards(rng: Rng, sc: CrossScene, mode: "who" | "when"): number[] {
  const ok = (xs: number[]) => {
    const cs = xs.map((i) => sc.cards[i]!);
    if (mode === "who") return cs.some((c) => c.who === "self") && cs.some((c) => c.who === "others");
    return cs.some((c) => c.when === "now") && cs.some((c) => c.when === "later") && cs.filter((c) => c.when === "any").length <= 1;
  };
  for (let g = 0; g < 200; g++) {
    const xs = rng.shuffle(sc.cards.map((_, i) => i)).slice(0, 4);
    if (ok(xs)) return xs;
  }
  return mode === "who" ? [0, 2, 4, 5] : [0, 1, 2, 3];
}
function crossItem(rng: Rng, mode: "who" | "when", s: number, id: string, seed: number, lv: number): Item {
  const sc = CROSS[s]!;
  const xs = crossCards(rng, sc, mode);
  const items = xs.map((i) => opt(`c${i}`, sc.cards[i]!.text, cardLine("cross", sc.id, i)));
  const targets = mode === "who" ? [{ id: "self", text: `For ${NAME[sc.chooser]}` }, { id: "others", text: "For others" }] : [{ id: "now", text: WHEN_LABEL.now }, { id: "later", text: WHEN_LABEL.later }];
  const pairs: Record<string, string> = {};
  const accept: Record<string, string[]> = {};
  for (const i of xs) {
    const c = sc.cards[i]!;
    if (mode === "who") pairs[`c${i}`] = c.who;
    else if (c.when === "any") { pairs[`c${i}`] = "now"; accept[`c${i}`] = ["later"]; }
    else pairs[`c${i}`] = c.when;
  }
  return {
    ...base(mode, id, seed, kindOf(sc.chooser), lv, s),
    params: { m: mIndex(mode), s, lv },
    answer: { kind: "match", pairs, ...(Object.keys(accept).length ? { accept } : {}), items, targets },
    prompt: promptOf(`tt.prompt.${mode}`, sc.chooser),
    a11yDescription: `Crossroads. ${sc.choice} Four things that could happen, to sort ${mode === "who" ? `for ${NAME[sc.chooser]} or for others` : "into today or another day"}.`,
  };
}

function itemFor(rng: Rng, mode: Mode, lv: number, index: number, band?: GeneratorBand): Item {
  const s = dealt(rng, lv, index, poolKey(mode), band);
  const seed = rng.int(1, 999_999);
  const sid = (id: string) => `tt-${mode}-${id}-l${lv}n${index}`;
  switch (mode) {
    case "calm": return calmItem(rng, s, sid(CALM[s]!.id), seed, lv);
    case "pick": return istateChoice(rng, "pick", PICK[s]!, s, sid(PICK[s]!.id), seed, lv);
    case "opening": return istateChoice(rng, "opening", OPENING[s]!, s, sid(OPENING[s]!.id), seed, lv);
    case "back": return backItem(rng, s, sid(BACK[s]!.id), seed, lv);
    case "next": return nextItem(rng, s, sid(TALK[s]!.id), seed, lv);
    case "order": return orderItem(rng, s, sid(TALK[s]!.id), seed, lv);
    case "build": return buildItem(rng, s, sid(BUILD[s]!.id), seed, lv);
    case "fair": return fairItem(rng, s, sid(FAIR[s]!.id), seed, lv);
    case "council": return councilItem(rng, s, sid(COUNCIL[s]!.id), seed, lv);
    case "stuck": return stuckItem(rng, s, sid(STUCK[s]!.id), seed, lv);
    case "plan": return planItem(rng, s, sid(PLAN[s]!.id), seed, lv);
    case "who": case "when": return crossItem(rng, mode, s, sid(CROSS[s]!.id), seed, lv);
  }
}

/** The guided first exercise (level 0): an I-statement pick about the treehouse, with the right card in the middle. */
export function tutorialItem(): Item {
  const sc = TUTORIAL;
  const item = istateChoice(createRng(1), "pick", sc, -1, "tt-tutorial-pick", 7, 0);
  const a = item.answer.kind === "choice" ? item.answer : null;
  const byId = (k: string) => a!.options.find((o) => o.id === k)!;
  return { ...item, tutorial: true, answer: { kind: "choice", correct: "istate", options: [byId("blame"), byId("istate"), byId("names")] } };
}

export const generateTreehouse: ExerciseGenerator = (level, rng, index, band) => {
  const lv = Math.max(0, Math.min(TT_MAX_LEVEL, level));
  const mode = LEVELS[lv]![index % BAND]!;
  return itemFor(rng, mode, lv, index, band);
};
