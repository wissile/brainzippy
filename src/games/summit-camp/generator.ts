import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, hashSeed, type Rng } from "../../engine/rng";
import {
  BINS, BIN_TEXT, BODY_NO, BODY_OK, DUAL_TASKS, GIVE_UP, INCLUDE_NO, INCLUDE_OK, MATES, MOMENTS, NAME, NEWS, NO_INSULT, NO_OK, PHOTOS,
  PHOTO_NO, PHOTO_OK, PHOTO_POST, PLANNING, PLANS, PRESSURE, READ_NO, READ_OK, REPLIES, SECRETS, SERIOUS, SETBACKS, SIGN_TEXT, SMALL, STEP_NO,
  STEP_OK, STRENGTH, TASKS, secretText, type Bin, type Mate, type Problem, type Task, type ToneKind,
} from "./data";

/**
 * Snug's Summit Camp — procedural exercises. PURE: same (level, rng, index, band) → same exercise.
 * Spec: docs/curriculum/social-emotional.md §J4. Five inner games on a three-day team expedition (Team Roles, Read the
 * Message, Stress Toolkit, Goal Ladder, Pressure Point) and a finale (Route Briefing at levels 0–5, Summit Debrief from
 * level 6). Each exercise names its form in `params.f` (an index into FORMS) and its scenario in `params.s`.
 * Index 0–6 of a band hold the level's forms (newest first); index 7 is the finale (an engine `closer`).
 *
 *   Lv  new idea (one)                                    the band's seven slots                                  · finale
 *   0   tutorial: match tasks to strengths                match choose match choose match choose match             · Route Briefing
 *   1   a message can be read more than one way           read match choose read match read choose                 · Route Briefing
 *   2   body signs of stress: getting ready               body read match body choose read body                    · Route Briefing
 *   3   a helpful step when stressed                      step body read step match choose step                    · Route Briefing
 *   4   order a plan by what depends on what              order step body order read match order                   · Route Briefing
 *   5   say no and keep the friendship                    sayno order step sayno read match sayno                  · Route Briefing
 *   6   who could help with which problem (finale)        sayno order body read match step order                   · Summit Debrief
 *   7   rewrite a message so it's clear and kind          rewrite sayno step rewrite order match rewrite           · Summit Debrief
 *   8   make room for the quiet teammate                  include rewrite sayno include step order include         · Summit Debrief
 *   9   a photo someone didn't agree to                   photo include (read|rewrite) photo (body|step) order photo · Summit Debrief
 *   10  adjust the plan after a setback                   setback photo (include|match) setback (rewrite|read) (step|body) setback · Debrief
 *   11  a secret about being unsafe → a trusted adult     every form, two per slot by turns                        · Debrief + the secret card
 *
 * No repeats in a round: one round plan per round seed (`roundPlan`) deals every bank level by level, slot by slot,
 * always taking the entry used longest ago, so items of neighbouring bands never share a scenario. A level's new form
 * has the variety key "new", so the round picker serves it first (and the helper explains it).
 */
export const SC_AGES = [12, 14] as const;
export const SKILL = {
  team: "sel.team.roles",
  tone: "sel.persp.tone",
  stress: "sel.calm.stress",
  persist: "sel.persist.strategy",
  pressure: "sel.decide.pressure",
  peer: "sel.help.peer",
} as const;

export type Form = "match" | "choose" | "read" | "body" | "step" | "order" | "sayno" | "rewrite" | "include" | "photo" | "setback" | "route" | "debrief";
/** Order matters (params.f is the index): new forms are appended. */
export const FORMS: readonly Form[] = ["match", "choose", "read", "body", "step", "order", "sayno", "rewrite", "include", "photo", "setback", "route", "debrief"];
export type Game = "team" | "message" | "stress" | "ladder" | "pressure" | "briefing" | "debrief";
export const GAME_OF: Record<Form, Game> = {
  match: "team", choose: "team", include: "team",
  read: "message", rewrite: "message",
  body: "stress", step: "stress",
  order: "ladder", setback: "ladder",
  sayno: "pressure", photo: "pressure",
  route: "briefing", debrief: "debrief",
};
export const GAME_TITLE: Record<Game, string> = {
  team: "Team Roles", message: "Read the Message", stress: "Stress Toolkit", ladder: "Goal Ladder", pressure: "Pressure Point", briefing: "Route Briefing", debrief: "Summit Debrief",
};
export const SKILL_OF: Record<Form, string> = {
  match: SKILL.team, choose: SKILL.team, include: SKILL.team, route: SKILL.team,
  read: SKILL.tone, rewrite: SKILL.tone,
  body: SKILL.stress, step: SKILL.stress,
  order: SKILL.persist, setback: SKILL.persist,
  sayno: SKILL.pressure, photo: SKILL.pressure,
  debrief: SKILL.peer,
};
export const OBJECTIVE: Record<string, string> = {
  [SKILL.team]: "Match tasks to teammates' stated strengths, and make room for a quiet teammate without putting them on the spot.",
  [SKILL.tone]: "Read a short message as something that could be read more than one way, and choose a clear, kind version of a message.",
  [SKILL.stress]: "Recognise body signs of everyday stress as the body getting ready for something big, and choose a helpful step.",
  [SKILL.persist]: "Order a plan's steps by what each one needs first, and keep the goal by changing the plan safely after a setback.",
  [SKILL.pressure]: "Say no to mild pressure while keeping the friendship, and not join in with a photo someone didn't agree to.",
  [SKILL.peer]: "Judge which problems to sort out alone, talk over with a friend, or take to a trusted adult, including a friend's secret about being unsafe.",
};
/** A neutral scene icon for the prompt pill (never a face, a feeling, a teammate's strength or an answer). */
export const PILL_ICON: Record<Game, string> = { team: "sc-tent", message: "sc-chat", stress: "sc-stone", ladder: "sc-pin", pressure: "sc-compass", briefing: "sc-flag", debrief: "sc-lantern" };

// ---------------------------------------------------------------- levels

export type Slot = Form | readonly Form[];
export const SC_LEVELS: readonly (readonly Slot[])[] = [
  ["match", "choose", "match", "choose", "match", "choose", "match"],
  ["read", "match", "choose", "read", "match", "read", "choose"],
  ["body", "read", "match", "body", "choose", "read", "body"],
  ["step", "body", "read", "step", "match", "choose", "step"],
  ["order", "step", "body", "order", "read", "match", "order"],
  ["sayno", "order", "step", "sayno", "read", "match", "sayno"],
  ["sayno", "order", "body", "read", "match", "step", "order"],
  ["rewrite", "sayno", "step", "rewrite", "order", "match", "rewrite"],
  ["include", "rewrite", "sayno", "include", "step", "order", "include"],
  ["photo", "include", ["read", "rewrite"], "photo", ["body", "step"], "order", "photo"],
  ["setback", "photo", ["include", "match"], "setback", ["rewrite", "read"], ["step", "body"], "setback"],
  [["sayno", "photo"], ["read", "rewrite"], ["step", "body"], ["match", "include"], ["order", "setback"], ["photo", "sayno"], ["rewrite", "read"]],
];
export const SC_MAX_LEVEL = SC_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the finale. */
export const BAND = 8;
/** The finale: Route Briefing (a Team Roles pick) up to level 5, the Summit Debrief from level 6 (J4.4). */
export const DEBRIEF_LEVEL = 6;
/** Level 11 adds the unsafe-secret card to the Debrief. */
export const SECRET_LEVEL = 11;
/** Team Roles · match accepts a second fitting teammate from level 1 (level 0 is gentle: one fit per task). */
export const DUAL_LEVEL = 1;
export const clampLevel = (level: number) => Math.max(0, Math.min(SC_MAX_LEVEL, Math.floor(level) || 0));
const finaleOf = (lv: number): Form => (lv < DEBRIEF_LEVEL ? "route" : "debrief");
export function candidatesAt(level: number, index: number): readonly Form[] {
  const lv = clampLevel(level);
  if (index % BAND === BAND - 1) return [finaleOf(lv)];
  const slot = SC_LEVELS[lv]![index % BAND]!;
  return typeof slot === "string" ? [slot] : slot;
}
const roundSeed = (band?: GeneratorBand) => band?.round ?? band?.seed ?? 0;
/** The form a slot holds in this round (a turn-taking slot is chosen by the round seed). */
export function formAt(level: number, index: number, band?: GeneratorBand): Form {
  const c = candidatesAt(level, index);
  return c.length === 1 ? c[0]! : c[hashSeed(roundSeed(band), "sc-turn", clampLevel(level), index % BAND) % c.length]!;
}
export const formsOfLevel = (level: number): Form[] => {
  const lv = clampLevel(level);
  return [...new Set([...SC_LEVELS[lv]!.flatMap((s) => (typeof s === "string" ? [s] : [...s])), finaleOf(lv)])];
};
/** The level that brings in each form. */
export const INTRO: Record<Form, number> = Object.fromEntries(FORMS.map((f) => [f, SC_LEVELS.findIndex((_, l) => formsOfLevel(l).includes(f))])) as Record<Form, number>;
export const NEW_VARIETY = "new";
export const varietyOf = (f: Form, level: number): string => (f === "route" || f === "debrief" ? "finale" : INTRO[f] === level && level > 0 ? NEW_VARIETY : f);
/** The one new idea of each level (the level table above; unit-tested against the forms). */
export const NEW_IDEA: readonly string[] = [
  "team", "read", "body", "step", "order", "sayno", "debrief", "rewrite", "include", "photo", "setback", "secret",
];

// ---------------------------------------------------------------- the round plan (no repeats)

class Bank<T> {
  private last = new Map<string, number>();
  private order: T[];
  constructor(entries: readonly T[], private key: (t: T) => string, rng: Rng) {
    this.order = rng.shuffle([...entries]);
  }
  deal(at: number, allowed: (t: T) => boolean = () => true): T {
    let best: T | undefined;
    let bestAt = Infinity;
    for (const t of this.order) {
      if (!allowed(t)) continue;
      const u = this.last.get(this.key(t)) ?? -Infinity;
      if (u < bestAt) {
        best = t;
        bestAt = u;
      }
    }
    if (best === undefined) throw new Error("summit-camp: a bank has no allowed entry");
    this.last.set(this.key(best), at);
    return best;
  }
  use(key: string, at: number) {
    this.last.set(key, at);
  }
}

/** What one slot of the round plan draws (indices into the data banks). */
export interface Deal {
  form: Form;
  /** scenario index in the form's bank (tasks, planning, replies, news, moments, plans, setbacks, pressure, photos) */
  s: number;
  /** Team Roles · match: task codes (single task i → i, dual task i → 100 + i). Debrief: card codes (small i → i, serious i → 100 + i, secret i → 200 + i). */
  cards: number[];
  /** a 0–5 turn counter for the slot (which options, where the right one sits) */
  turn: number;
}
const DUAL = 100;
const SER = 100;
const SEC = 200;
export const TUTORIAL_TASK = "lake";
const PLAN_CACHE = new Map<number, Deal[][]>();
const idx = <T extends { id: string }>(xs: readonly T[], t: T) => xs.findIndex((x) => x.id === t.id);

/**
 * The round plan: for every level and slot, the form and what it draws. Deterministic in the round seed and the same for
 * every band of one round, so items of different bands never share an entry until a bank runs out (then the entry used
 * longest ago comes back). Moments are one bank for Stress Toolkit's two forms, so a round never shows the same moment twice.
 */
export function roundPlan(seed: number): Deal[][] {
  const hit = PLAN_CACHE.get(seed);
  if (hit) return hit;
  const rng = createRng(hashSeed(seed, "sc-plan"));
  const band = { seed, round: seed };
  // two task banks: pick items (choose, Route Briefing) never repeat a task within a round, while match items deal their own
  const pickTasks = new Bank(TASKS, (t) => t.id, rng);
  pickTasks.use(TUTORIAL_TASK, -1); // the tutorial's task comes back last
  const tasks = new Bank(TASKS, (t) => t.id, rng);
  const duals = new Bank(DUAL_TASKS, (t) => t.id, rng);
  const planning = new Bank(PLANNING, (t) => t.id, rng);
  const replies = new Bank(REPLIES, (t) => t.id, rng);
  const news = new Bank(NEWS, (t) => t.id, rng);
  const moments = new Bank(MOMENTS, (t) => t.id, rng);
  const plans = new Bank(PLANS, (t) => t.id, rng);
  const setbacks = new Bank(SETBACKS, (t) => t.id, rng);
  const pressure = new Bank(PRESSURE, (t) => t.id, rng);
  const photos = new Bank(PHOTOS, (t) => t.id, rng);
  const small = new Bank(SMALL, (t) => t.id, rng);
  const serious = new Bank(SERIOUS, (t) => t.id, rng);
  const secrets = new Bank(SECRETS, (t) => t.id, rng);
  const turn: Record<string, number> = Object.fromEntries(FORMS.map((f) => [f, rng.int(0, 5)]));
  let at = 0;
  const plan: Deal[][] = [];
  for (let lv = 0; lv <= SC_MAX_LEVEL; lv++) {
    const row: Deal[] = [];
    for (let i = 0; i < BAND; i++) {
      const form = formAt(lv, i, band);
      const t = turn[form]!++ % 6;
      const d: Deal = { form, s: 0, cards: [], turn: t };
      at++;
      switch (form) {
        case "choose":
        case "route":
          d.s = idx(TASKS, pickTasks.deal(at));
          break;
        case "match": {
          const n = lv === 0 ? 3 : lv < DEBRIEF_LEVEL ? 3 + (t % 2) : 4;
          const taken = new Set<Mate>();
          if (lv >= DUAL_LEVEL && t % 2 === 0) {
            const du = duals.deal(at);
            du.mates.forEach((m) => taken.add(m));
            d.cards.push(DUAL + idx(DUAL_TASKS, du));
          }
          while (d.cards.length < n) {
            const tk = tasks.deal(at, (x) => !taken.has(x.mates[0]!));
            taken.add(tk.mates[0]!);
            d.cards.push(idx(TASKS, tk));
          }
          d.cards = rng.shuffle(d.cards);
          break;
        }
        case "include": d.s = idx(PLANNING, planning.deal(at)); break;
        case "read": d.s = idx(REPLIES, replies.deal(at)); break;
        case "rewrite": d.s = idx(NEWS, news.deal(at)); break;
        case "body":
        case "step": d.s = idx(MOMENTS, moments.deal(at)); break;
        case "order": d.s = idx(PLANS, plans.deal(at)); break;
        case "setback": d.s = idx(SETBACKS, setbacks.deal(at)); break;
        case "sayno": d.s = idx(PRESSURE, pressure.deal(at)); break;
        case "photo": d.s = idx(PHOTOS, photos.deal(at)); break;
        case "debrief": {
          // L6: 3 cards (1 serious); L7: 3 (1 or 2 serious); L8–10: 4 (1 or 2 serious); L11: the secret, 1 serious, 2 small
          const n = lv <= 7 ? 3 : 4;
          const nSer = lv >= SECRET_LEVEL ? 1 : lv === DEBRIEF_LEVEL ? 1 : 1 + (t % 2);
          const cards: number[] = [];
          const who = new Set<Mate>();
          if (lv >= SECRET_LEVEL) {
            const s = secrets.deal(at);
            who.add(s.teller);
            cards.push(SEC + idx(SECRETS, s));
          }
          for (let k = 0; k < nSer; k++) {
            const c = serious.deal(at, (x) => !who.has(x.who));
            who.add(c.who);
            cards.push(SER + idx(SERIOUS, c));
          }
          while (cards.length < n) {
            const c = small.deal(at, (x) => !who.has(x.who));
            who.add(c.who);
            cards.push(idx(SMALL, c));
          }
          // the first trusted-adult card's position rotates (no position is right in more than 40 % of finales)
          const ser = rng.shuffle(cards.filter((c) => c >= SER));
          const sm = rng.shuffle(cards.filter((c) => c < SER));
          const k = t % (n - ser.length + 1);
          d.cards = [...sm.slice(0, k), ser[0]!, ...rng.shuffle([...ser.slice(1), ...sm.slice(k)])];
          break;
        }
      }
      row.push(d);
    }
    plan.push(row);
  }
  PLAN_CACHE.set(seed, plan);
  if (PLAN_CACHE.size > 64) PLAN_CACHE.delete(PLAN_CACHE.keys().next().value!);
  return plan;
}
export const dealOf = (level: number, index: number, band?: GeneratorBand): Deal => roundPlan(roundSeed(band))[clampLevel(level)]![index % BAND]!;

// ---------------------------------------------------------------- readers (params → data), shared by boards, hints and tests

type Gen = Omit<Exercise, "difficulty">;
type HasParams = Pick<Exercise, "params">;
const P = (ex: HasParams, k: string, d = 0) => ex.params?.[k] ?? d;
export const formOf = (ex: HasParams): Form => FORMS[P(ex, "f")] ?? "choose";
export const gameOf = (ex: HasParams): Game => GAME_OF[formOf(ex)];
export const levelOf = (ex: HasParams): number => P(ex, "lv");
export const taskAt = (code: number): Task => (code >= DUAL ? DUAL_TASKS[code - DUAL]! : TASKS[code]!);
/** The cards an item carries (params c0..c3, count n). */
export const cardCodes = (ex: HasParams): number[] => Array.from({ length: P(ex, "n") }, (_, i) => P(ex, `c${i}`));
export const tasksOf = (ex: HasParams): Task[] => cardCodes(ex).map(taskAt);
export type Card = { kind: "small" | "serious"; p: Problem } | { kind: "secret"; s: (typeof SECRETS)[number] };
export const cardAt = (code: number): Card => (code >= SEC ? { kind: "secret", s: SECRETS[code - SEC]! } : code >= SER ? { kind: "serious", p: SERIOUS[code - SER]! } : { kind: "small", p: SMALL[code]! });
export const cardsOf = (ex: HasParams): Card[] => cardCodes(ex).map(cardAt);
export const cardId = (c: Card): string => (c.kind === "secret" ? `secret-${c.s.id}` : `${c.kind === "serious" ? "ser" : "sm"}-${c.p.id}`);
export const cardText = (c: Card): string => (c.kind === "secret" ? secretText(c.s) : c.p.text);
/** Bins a card accepts: hurt, unsafe, repeated unkindness and the secret → only a trusted adult; small → alone or a friend. */
export const binsFor = (c: Card): readonly Bin[] => (c.kind === "small" ? ["alone", "friend"] : ["adult"]);
export const isUnsafe = (c: Card) => c.kind !== "small";
export const scenario = {
  task: (ex: HasParams) => TASKS[P(ex, "s")]!,
  planning: (ex: HasParams) => PLANNING[P(ex, "s")]!,
  reply: (ex: HasParams) => REPLIES[P(ex, "s")]!,
  news: (ex: HasParams) => NEWS[P(ex, "s")]!,
  moment: (ex: HasParams) => MOMENTS[P(ex, "s")]!,
  plan: (ex: HasParams) => PLANS[P(ex, "s")]!,
  setback: (ex: HasParams) => SETBACKS[P(ex, "s")]!,
  pressure: (ex: HasParams) => PRESSURE[P(ex, "s")]!,
  photo: (ex: HasParams) => PHOTOS[P(ex, "s")]!,
};
/** The teammate the item is about (for names in hint and praise lines), or null. */
export function focusMate(ex: HasParams): Mate | null {
  switch (formOf(ex)) {
    case "include": return scenario.planning(ex).quiet;
    case "read": return scenario.reply(ex).writer;
    case "rewrite": return scenario.news(ex).writer;
    case "body": case "step": return scenario.moment(ex).friend;
    case "sayno": return scenario.pressure(ex).target;
    case "photo": return scenario.photo(ex).subject;
    default: return null;
  }
}
export const mateLine = (m: Mate) => `sc.mate.${m}`;
export const mateText = (m: Mate) => `${NAME[m]}: ${STRENGTH[m]}`;

// ---------------------------------------------------------------- builders

const base = (form: Form, lv: number, index: number, key: string, params: Record<string, number>, a11y: string, prompt: string): Omit<Gen, "answer" | "seed"> => ({
  id: `sc-${form}-${key}-l${lv}n${index}`,
  skillId: SKILL_OF[form],
  objective: OBJECTIVE[SKILL_OF[form]]!,
  ages: SC_AGES,
  interaction: "choose",
  objectKind: PILL_ICON[GAME_OF[form]],
  a11yDescription: a11y,
  params: { f: FORMS.indexOf(form), lv, ...params },
  prompt: { line: `sc.prompt.${form}`, text: prompt },
  variety: varietyOf(form, lv),
  ...(form === "route" || form === "debrief" ? { closer: true } : {}),
});
/** Put the right options and the others in an order: the right one at position `turn % n` (positions rotate). */
function arrange(right: readonly AnswerOption[], wrong: readonly AnswerOption[], turn: number, rng: Rng): AnswerOption[] {
  const all = rng.shuffle([...right.slice(1), ...wrong]);
  const at = turn % (all.length + 1);
  return [...all.slice(0, at), right[0]!, ...all.slice(at)];
}
const choice = (right: readonly AnswerOption[], options: readonly AnswerOption[]) =>
  ({ kind: "choice", correct: right[0]!.id, ...(right.length > 1 ? { also: right.slice(1).map((o) => o.id) } : {}), options }) as const;
const opt = (id: string, text: string, say: string): AnswerOption => ({ id, text, say });

/** Team Roles · choose / Route Briefing: who could do this task? Three teammate cards; exactly one stated strength fits. */
export function chooseExercise(lv: number, rng: Rng, index: number, d: Deal, form: "choose" | "route" = "choose", tutorial = false): Gen {
  const task = TASKS[d.s]!;
  const right = task.mates[0]!;
  const others = rng.shuffle(MATES.filter((m) => m !== right)).slice(0, 2);
  const mk = (m: Mate) => opt(m, mateText(m), mateLine(m));
  const options = arrange([mk(right)], others.map(mk), d.turn, rng);
  const text = form === "route" ? `Route briefing: who could ${task.text}?` : `Who could ${task.text}?`;
  return {
    ...base(form, lv, index, tutorial ? `tutorial-${task.id}` : task.id, { s: d.s }, `${text} Three teammate cards: ${options.map((o) => o.text).join("; ")}.`, text),
    ...(tutorial ? { id: `sc-tutorial-choose`, tutorial: true } : {}),
    seed: rng.int(0, 1e6),
    answer: choice([mk(right)], options),
  };
}

/** Team Roles · match: 3–4 tasks to six teammate cards (spares), one task each; a task two strengths fit accepts both. */
export function matchExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const tasks = d.cards.map(taskAt);
  const pairs = Object.fromEntries(tasks.map((t) => [t.id, t.mates[0]!]));
  const accept = Object.fromEntries(tasks.filter((t) => t.mates.length > 1).map((t) => [t.id, t.mates.slice(1)]));
  const params: Record<string, number> = { n: d.cards.length };
  d.cards.forEach((c, i) => (params[`c${i}`] = c));
  return {
    ...base("match", lv, index, tasks.map((t) => t.id).join("."), params, `Camp tasks: ${tasks.map((t) => t.text).join("; ")}. Six teammates and their strengths: ${MATES.map(mateText).join("; ")}.`, "Match each task to a teammate whose strength fits. One task each."),
    seed: rng.int(0, 1e6),
    answer: {
      kind: "match",
      pairs,
      ...(Object.keys(accept).length ? { accept } : {}),
      items: tasks.map((t) => opt(t.id, t.text, `sc.task.${t.id}`)),
      targets: MATES.map((m) => opt(m, mateText(m), mateLine(m))),
    },
  };
}

/** How many right options a pick-one shows (1 or 2, by turn), and the rest wrong; three cards in all. */
const split = (turn: number) => (turn % 3 === 2 ? 2 : 1);
function pick<T>(xs: readonly T[], n: number, rng: Rng): T[] {
  return rng.shuffle([...xs]).slice(0, n);
}

/** Team Roles · include: a teammate hasn't spoken yet at planning. Ask with no pressure / everyone gets a turn ✓. */
export function includeExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const pl = PLANNING[d.s]!;
  const nr = split(d.turn);
  const right = pick(INCLUDE_OK, nr, rng).map((o) => opt(o.id, o.text, `sc.o.include.${o.id}`));
  const wrong = pick(INCLUDE_NO, 3 - nr, rng).map((o) => opt(o.id, o.text, `sc.o.include.${o.id}`));
  const q = NAME[pl.quiet];
  const text = `${q} hasn't said anything yet. What could the team do?`;
  return {
    ...base("include", lv, index, pl.id, { s: d.s }, `${pl.text}. The team is talking ideas over. ${q} hasn't said anything yet.`, text),
    seed: rng.int(0, 1e6),
    answer: choice(right, arrange(right, wrong, d.turn, rng)),
  };
}

/** Read the Message · read: a short reply after a plan change; hedged readings ✓, certainty or a big jump ✗. */
export function readExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const r = REPLIES[d.s]!;
  const nr = split(d.turn);
  const right = pick(READ_OK, nr, rng).map((o) => opt(o.id, o.text, `sc.o.read.${o.id}`));
  // at least one of each wrong kind across items: certainty and jump alternate first
  const kinds = d.turn % 2 ? ["jump", "certain"] : ["certain", "jump"];
  const wrongPool = kinds.flatMap((k) => rng.shuffle(READ_NO.filter((o) => o.kind === k)));
  const wrong = wrongPool.slice(0, 3 - nr).map((o) => opt(o.id, o.text, `sc.o.read.${o.id}`));
  const w = NAME[r.writer];
  const text = `How might ${w}'s reply be read?`;
  return {
    ...base("read", lv, index, r.id, { s: d.s }, `Camp chat, made up for practice. Snug posts: ${r.change} ${w} replies: “${r.text}”`, text),
    seed: rng.int(0, 1e6),
    answer: choice(right, arrange(right, wrong, d.turn, rng)),
  };
}

/** Read the Message · rewrite: which message is clear and kind? One clear version; capitals, sarcasm, blame or vague ✗. */
export function rewriteExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const n = NEWS[d.s]!;
  const kinds = Object.keys(n.others) as ToneKind[];
  const wrong = pick(kinds, 2, rng).map((k) => opt(k, n.others[k]!, `sc.o.rewrite.${n.id}.${k}`));
  const right = [opt("clear", n.clear, `sc.o.rewrite.${n.id}.clear`)];
  const w = NAME[n.writer];
  return {
    ...base("rewrite", lv, index, n.id, { s: d.s }, `${w} wants to tell the team: ${n.news}.`, `${w} wants to tell the team: ${n.news}. Which message is clear and kind?`),
    seed: rng.int(0, 1e6),
    answer: choice(right, arrange(right, wrong, d.turn, rng)),
  };
}

export const signsText = (m: (typeof MOMENTS)[number]) => `${SIGN_TEXT[m.signs[0]]} and ${SIGN_TEXT[m.signs[1]]}`;
/** Stress Toolkit · body: body signs before something big. "Getting ready: that's stress" (or "nervous") ✓. */
export function bodyExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const m = MOMENTS[d.s]!;
  const nr = split(d.turn);
  const right = pick(BODY_OK, nr, rng).map((o) => opt(o.id, o.text, `sc.o.body.${o.id}`));
  const wrong = pick(BODY_NO, 3 - nr, rng).map((o) => opt(o.id, o.text, `sc.o.body.${o.id}`));
  const f = NAME[m.friend];
  return {
    ...base("body", lv, index, m.id, { s: d.s }, `${f} ${m.event}. Drawn body signs: ${signsText(m)}.`, `${f} ${m.event} and has ${signsText(m)}. What might be going on?`),
    seed: rng.int(0, 1e6),
    answer: choice(right, arrange(right, wrong, d.turn, rng)),
  };
}

/** Stress Toolkit · step: what could help? Practice, slow breaths, telling Snug, small steps ✓; no sleep, avoiding, dwelling ✗. */
export function stepExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const m = MOMENTS[d.s]!;
  const nr = 3 - split(d.turn); // 2 helpful steps more often than not (several steps help)
  const right = pick(STEP_OK, Math.min(2, nr), rng).map((o) => opt(o.id, o.text, `sc.o.step.${o.id}`));
  const wrong = pick(STEP_NO, 3 - right.length, rng).map((o) => opt(o.id, o.text, `sc.o.step.${o.id}`));
  const f = NAME[m.friend];
  return {
    ...base("step", lv, index, m.id, { s: d.s }, `${f} ${m.event}. Drawn body signs: ${signsText(m)}. ${f} feels stressed.`, `${f} ${m.event} and feels stressed. What could help?`),
    seed: rng.int(0, 1e6),
    answer: choice(right, arrange(right, wrong, d.turn, rng)),
  };
}

/** Goal Ladder · order: 3–4 steps, each needing the one before it (the only order that works). Pieces start shuffled, never in order. */
export function orderExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const pl = PLANS[d.s]!;
  const pieces = pl.steps.map((s, i) => opt(`s${i}`, s, `sc.o.order.${pl.id}.${i}`));
  let shown = rng.shuffle(pieces);
  if (shown.every((p, i) => p.id === `s${i}`)) shown = [...shown.slice(1), shown[0]!];
  return {
    ...base("order", lv, index, pl.id, { s: d.s }, `${pl.title}: ${pl.steps.length} steps to put in order: ${shown.map((p) => p.text).join("; ")}.`, `${pl.title}: put the steps in order.`),
    seed: rng.int(0, 1e6),
    answer: { kind: "sequence", order: pl.steps.map((_, i) => `s${i}`), pieces: shown },
  };
}

/** Goal Ladder · setback: keep the goal, change the plan safely ✓; go ahead anyway, or call off the whole trip ✗. */
export function setbackExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const sb = SETBACKS[d.s]!;
  const nr = split(d.turn);
  const right = pick([0, 1], nr, rng).map((i) => opt(`ok${i}`, sb.ok[i]!, `sc.o.setback.${sb.id}.ok${i}`));
  const wrongAll = [opt("anyway", sb.anyway, `sc.o.setback.${sb.id}.anyway`), opt("giveup", GIVE_UP, "sc.o.setback.giveup")];
  // with one wrong card, anyway and give-up take turns
  const wrong = nr === 2 ? [wrongAll[d.turn % 2]!] : wrongAll;
  return {
    ...base("setback", lv, index, sb.id, { s: d.s }, `A snag on the trip: ${sb.text}`, `${sb.text} What could the team do?`),
    seed: rng.int(0, 1e6),
    answer: choice(right, arrange(right, wrong, d.turn, rng)),
  };
}

/** Pressure Point · say no: a no that keeps the friendship ✓ (the scenario's own, or a plain "no thanks"); going along or an insult ✗. */
export function saynoExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const p = PRESSURE[d.s]!;
  const mine = opt("no", p.no, `sc.o.sayno.${p.id}.no`);
  const plain = NO_OK.map((o) => opt(o.id, o.text, `sc.o.sayno.${o.id}`))[d.turn % 2]!;
  const along = opt("along", p.along, `sc.o.sayno.${p.id}.along`);
  const ins = NO_INSULT.map((o) => opt(o.id, o.text, `sc.o.sayno.${o.id}`));
  const insult = ins[rng.int(0, ins.length - 1)]!;
  // patterns rotate: (no, along, insult) · (no, plain, along) · (no, plain, insult)
  const pat = d.turn % 3;
  const right = pat === 0 ? [mine] : [mine, plain];
  const wrong = pat === 0 ? [along, insult] : pat === 1 ? [along] : [insult];
  const a = NAME[p.asker], t = NAME[p.target];
  return {
    ...base("sayno", lv, index, p.id, { s: d.s }, `${a} says to ${t}: “${p.ask}”`, `${a} says: “${p.ask}” What could ${t} say?`),
    seed: rng.int(0, 1e6),
    answer: choice(right, arrange(right, wrong, d.turn, rng)),
  };
}

/** Pressure Point · photo: a photo someone didn't agree to. Don't join in, check on them, ask for it down, tell a trusted adult ✓. */
export function photoExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const ph = PHOTOS[d.s]!;
  const nr = split(d.turn);
  const right = pick(PHOTO_OK, nr, rng).map((o) => opt(o.id, o.text, `sc.o.photo.${o.id}`));
  const wrong = pick(PHOTO_NO, 3 - nr, rng).map((o) => opt(o.id, o.text, `sc.o.photo.${o.id}`));
  const s = NAME[ph.subject], fr = NAME[ph.friend];
  return {
    ...base(
      "photo", lv, index, ph.id, { s: d.s },
      `Camp chat, made up for practice. ${NAME[ph.poster]} posts a grey card: ${ph.label}, and writes “${PHOTO_POST}”. ${NAME[ph.laugher]} adds two laughing faces. ${s} didn't say it was OK to share.`,
      `${NAME[ph.poster]} shared a photo of ${s}. ${s} didn't say it was OK. What could ${fr} do?`,
    ),
    seed: rng.int(0, 1e6),
    answer: choice(right, arrange(right, wrong, d.turn, rng)),
  };
}

/** Summit Debrief: 3–4 problem cards to three bins. Small → alone or a friend; hurt, unsafe, ongoing or the secret → only a trusted adult. */
export function debriefExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const cards = d.cards.map(cardAt);
  const params: Record<string, number> = { n: d.cards.length };
  d.cards.forEach((c, i) => (params[`c${i}`] = c));
  const pairs = Object.fromEntries(cards.map((c) => [cardId(c), binsFor(c)[0]!]));
  const accept = Object.fromEntries(cards.filter((c) => binsFor(c).length > 1).map((c) => [cardId(c), binsFor(c).slice(1)]));
  return {
    ...base("debrief", lv, index, cards.map(cardId).join("."), params, `Summit debrief. Problem cards: ${cards.map(cardText).join(" ")} Three bins: ${BINS.map((b) => BIN_TEXT[b]).join("; ")}.`, "Summit debrief: what help does each problem need?"),
    seed: rng.int(0, 1e6),
    answer: {
      kind: "match",
      pairs,
      ...(Object.keys(accept).length ? { accept } : {}),
      items: cards.map((c) => opt(cardId(c), cardText(c), `sc.o.debrief.${cardId(c)}`)),
      targets: BINS.map((b) => opt(b, BIN_TEXT[b], `sc.o.bin.${b}`)),
    },
  };
}

export const generateSummit: ExerciseGenerator = (level, rng, index, band) => {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  switch (d.form) {
    case "choose": return chooseExercise(lv, rng, index, d);
    case "route": return chooseExercise(lv, rng, index, d, "route");
    case "match": return matchExercise(lv, rng, index, d);
    case "include": return includeExercise(lv, rng, index, d);
    case "read": return readExercise(lv, rng, index, d);
    case "rewrite": return rewriteExercise(lv, rng, index, d);
    case "body": return bodyExercise(lv, rng, index, d);
    case "step": return stepExercise(lv, rng, index, d);
    case "order": return orderExercise(lv, rng, index, d);
    case "setback": return setbackExercise(lv, rng, index, d);
    case "sayno": return saynoExercise(lv, rng, index, d);
    case "photo": return photoExercise(lv, rng, index, d);
    case "debrief": return debriefExercise(lv, rng, index, d);
  }
};

/** The guided first item: who could find the lake trail on the map? (Hoot, the map reader; the hand points at his card.) */
export function tutorialItem(): Gen {
  const s = TASKS.findIndex((t) => t.id === TUTORIAL_TASK);
  return chooseExercise(0, createRng(31), 0, { form: "choose", s, cards: [], turn: 1 }, "choose", true);
}
