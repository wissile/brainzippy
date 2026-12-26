import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, hashSeed, type Rng } from "../../engine/rng";
import {
  CALM_SCENARIOS, CLUE, EARLY, FEELS, FEEL_SCENARIOS, FRIENDS, FRIEND_NAME, IDEAS, JOIN_SCENARIOS, NO_SCENARIOS, PRONOUN, SNACKS, SNACK_NAME,
  SPECIAL_SCENARIOS, TUTORIAL_FEEL, ACTIVITY, MAKING, SPECIAL, calmText, ideasFor, joinText, noText, specialText,
  type CalmScenario, type Feel, type FeelScenario, type FriendId, type IdeaId, type IdeaJob, type JoinScenario, type NoScenario, type Snack, type SpecialScenario,
} from "./bank";

/**
 * Snug's Sandcastle Day — procedural exercises from the authored bank. PURE: same (level, rng, index, band) → same
 * exercise. Each exercise names its form in `params.mode`. Index 0–6 of a band hold the level's forms (newest first);
 * index 7 is the Castle Photo finale (`closer`). Spec: docs/curriculum/social-emotional.md §J1.4.
 *
 *   Lv  new idea (one)                                  the band's seven slots                          · finale
 *   0   tutorial: faces show feelings (happy, sad)      feel who feel who feel who feel                 · photo smiles
 *   1   taking turns: the front of the line goes next   turn feel who turn feel turn who                · photo smiles
 *   2   ask to join, don't grab                         join turn feel join who turn join               · photo smiles
 *   3   one for each friend (2–4 friends)               share join turn share feel who share            · photo smiles
 *   4   angry and scared faces are answers too          feel share join who turn feel who               · photo smiles
 *   5   a calm, safe idea for a big angry feeling       calm feel share calm join turn calm             · photo smiles
 *   6   invite a friend who is on their own (finale)    calm who join share feel turn calm              · include
 *   7   saying no kindly is OK                          no calm share no feel join no                   · include
 *   8   one special thing: take turns or play together  special no calm special turn feel special      · include
 *   9   review; every form at its hardest               turn (feel|who) share (join|no) calm special (feel|who) · include
 *
 * Hardest forms only at level 9 (one new idea per level): lines of 4 for Whose Turn?, 5 friends for the snack.
 * No repeats in a round: a round plan (one per round seed) deals every bank level by level, slot by slot, always
 * taking the entry used longest ago, so a child who steps up or down never meets an item twice.
 */
export const SD_AGES = [3, 5] as const;
export const SKILL = {
  feel: "sel.feel.basic",
  share: "sel.friend.share",
  join: "sel.friend.join",
  calm: "sel.calm.strategy",
} as const;

export type Form = "feel" | "who" | "turn" | "join" | "no" | "share" | "special" | "calm" | "photo" | "include";
/** Order matters (params.mode is the index): new forms are appended. */
export const FORMS: readonly Form[] = ["feel", "who", "turn", "join", "no", "share", "special", "calm", "photo", "include"];
export const SKILL_OF: Record<Form, string> = {
  feel: SKILL.feel, who: SKILL.feel, photo: SKILL.feel,
  turn: SKILL.share, share: SKILL.share, special: SKILL.share,
  join: SKILL.join, no: SKILL.join, include: SKILL.join,
  calm: SKILL.calm,
};
export type Slot = Form | readonly Form[];
export const SD_LEVELS: readonly (readonly Slot[])[] = [
  ["feel", "who", "feel", "who", "feel", "who", "feel"],
  ["turn", "feel", "who", "turn", "feel", "turn", "who"],
  ["join", "turn", "feel", "join", "who", "turn", "join"],
  ["share", "join", "turn", "share", "feel", "who", "share"],
  ["feel", "share", "join", "who", "turn", "feel", "who"],
  ["calm", "feel", "share", "calm", "join", "turn", "calm"],
  ["calm", "who", "join", "share", "feel", "turn", "calm"],
  ["no", "calm", "share", "no", "feel", "join", "no"],
  ["special", "no", "calm", "special", "turn", "feel", "special"],
  ["turn", ["feel", "who"], "share", ["join", "no"], "calm", "special", ["feel", "who"]],
];
export const SD_MAX_LEVEL = SD_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the Castle Photo. */
export const BAND = 8;
/** Angry and scared become answers (and Snug explains them) from this level. */
export const ANGRY_LEVEL = 4;
/** The Castle Photo switches from "everyone smiles" to "a friend on their own" at this level. */
export const INCLUDE_LEVEL = 6;
/** Every form at its hardest: lines of 4 friends, snacks for up to 5. */
export const HARDEST_LEVEL = 9;

export const clampLevel = (level: number) => Math.max(0, Math.min(SD_MAX_LEVEL, Math.floor(level) || 0));
export const finaleOf = (lv: number): Form => (clampLevel(lv) >= INCLUDE_LEVEL ? "include" : "photo");
export function candidatesAt(level: number, index: number): readonly Form[] {
  if (index % BAND === BAND - 1) return [finaleOf(level)];
  const slot = SD_LEVELS[clampLevel(level)]![index % BAND]!;
  return typeof slot === "string" ? [slot] : slot;
}
const roundSeed = (band?: GeneratorBand) => band?.round ?? band?.seed ?? 0;
export function formAt(level: number, index: number, band?: GeneratorBand): Form {
  const c = candidatesAt(level, index);
  return c.length === 1 ? c[0]! : c[hashSeed(roundSeed(band), "sd-turn", clampLevel(level), index % BAND) % c.length]!;
}
export const formsOfLevel = (level: number): Form[] => [...new Set([...SD_LEVELS[clampLevel(level)]!.flatMap((s) => (typeof s === "string" ? [s] : [...s])), finaleOf(level)])];
/** The level that introduces each form. */
export const INTRO: Record<Form, number> = Object.fromEntries(FORMS.map((f) => [f, SD_LEVELS.findIndex((_, l) => formsOfLevel(l).includes(f))])) as Record<Form, number>;
/** The forms that carry a level's one new idea (served first: they share the variety key "new"). */
export const newFormsOf = (lv: number): Form[] => {
  const l = clampLevel(lv);
  if (l === ANGRY_LEVEL) return ["feel", "who"];
  return FORMS.filter((f) => INTRO[f] === l && f !== finaleOf(l));
};
export const NEW_VARIETY = "new";
export const varietyOf = (f: Form, lv: number): string => (newFormsOf(lv).includes(f) ? NEW_VARIETY : f);

/** Feelings that may be the answer at a level. */
export const answerFeels = (lv: number): readonly Feel[] => (clampLevel(lv) < ANGRY_LEVEL ? EARLY : FEELS);
/** Line lengths for Whose Turn? and snack sizes, by level. */
export const lineLengths = (lv: number): number[] => (clampLevel(lv) >= HARDEST_LEVEL ? [3, 4] : [2, 3]);
export const snackSizes = (lv: number): number[] => (clampLevel(lv) >= HARDEST_LEVEL ? [2, 3, 4, 5] : [2, 3, 4]);

// ---------------------------------------------------------------- the round plan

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
    if (best === undefined) throw new Error("sandcastle-day: a bank has no allowed entry");
    this.last.set(this.key(best), at);
    return best;
  }
  use(key: string, at: number) {
    this.last.set(key, at);
  }
}

export interface WhoSet { friends: readonly FriendId[]; faces: readonly Feel[]; ask: number }
export interface TurnLine { done: FriendId; line: readonly FriendId[] }
/** Every friend triple (whoever stands where is shuffled per item). */
const triples = (): FriendId[][] => {
  const out: FriendId[][] = [];
  for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 6; c++) out.push([FRIENDS[a]!, FRIENDS[b]!, FRIENDS[c]!]);
  return out;
};
export const TRIPLES: readonly (readonly FriendId[])[] = triples();
/** Every turn line: the friend who just had a go, then 2–4 friends waiting (front first). */
function turnLines(): TurnLine[] {
  const out: TurnLine[] = [];
  const grow = (done: FriendId, line: FriendId[]) => {
    if (line.length >= 2) out.push({ done, line: [...line] });
    if (line.length === 4) return;
    for (const f of FRIENDS) if (f !== done && !line.includes(f)) grow(done, [...line, f]);
  };
  for (const d of FRIENDS) grow(d, []);
  return out;
}
export const TURN_LINES: readonly TurnLine[] = turnLines();

/** One dealt item: what the slot's form draws from its banks. */
export interface Deal {
  form: Form;
  pos: number;
  feel?: FeelScenario;
  /** feel: the two other face cards. */
  others?: readonly Feel[];
  who?: WhoSet;
  turn?: TurnLine;
  /** Whose Turn?: the friend in the line offered besides the front one (1 = the second, else the last). */
  back?: number;
  join?: JoinScenario;
  no?: NoScenario;
  special?: SpecialScenario;
  calm?: CalmScenario;
  /** idea items: the fitting ideas on screen (first = the modelled one) and the ones that don't help yet. */
  fit?: readonly IdeaId[];
  unfit?: readonly IdeaId[];
  n?: number;
  snack?: Snack;
  friends?: readonly FriendId[];
  /** photo: the third face card; include: the friend on their own. */
  third?: Feel;
  alone?: FriendId;
}

/** Turning counters that make ideas, faces and positions take turns through a round. */
class Turner<T> {
  private i: number;
  constructor(private items: readonly T[], rng: Rng) {
    this.i = rng.int(0, Math.max(0, items.length - 1));
  }
  next(): T {
    return this.items[this.i++ % this.items.length]!;
  }
}

const PLAN_CACHE = new Map<number, Deal[][]>();
export function roundPlan(seed: number): Deal[][] {
  const hit = PLAN_CACHE.get(seed);
  if (hit) return hit;
  const rng = createRng(hashSeed(seed, "sd-plan"));
  const band = { seed, round: seed };
  const feel = new Bank<FeelScenario>(FEEL_SCENARIOS, (s) => s.id, rng);
  feel.use(TUTORIAL_FEEL, -1); // the tutorial's scenario comes back last
  const who = new Bank(TRIPLES, (t) => t.join("."), rng);
  const turns = new Bank(TURN_LINES, (t) => `${t.done}:${t.line.join(".")}`, rng);
  const joins = new Bank(JOIN_SCENARIOS, (s) => s.id, rng);
  const nos = new Bank(NO_SCENARIOS, (s) => s.id, rng);
  const specials = new Bank(SPECIAL_SCENARIOS, (s) => s.id, rng);
  const calms = new Bank(CALM_SCENARIOS, (s) => s.id, rng);
  const alone = new Bank(FRIENDS, String, rng);
  const photoSets = new Bank(TRIPLES, (t) => t.join("."), rng);
  const pos = new Turner([0, 1, 2], rng);
  // how many fitting cards an idea item shows (one or two; never three: at least one card doesn't fit)
  const fitCount = new Turner([1, 2, 1, 2, 2, 1], rng);
  // the include finale has four fitting ideas: mostly one on screen, so no idea is right in more than ~1 in 3 finales
  const fitCountInclude = new Turner([1, 1, 2], rng);
  const fitTurn: Record<IdeaJob, Turner<IdeaId>> = {
    join: new Turner(ideasFor("join", true), rng),
    no: new Turner(ideasFor("no", true), rng),
    special: new Turner(ideasFor("special", true), rng),
    calm: new Turner(ideasFor("calm", true), rng),
    include: new Turner(ideasFor("include", true), rng),
  };
  const unfitTurn: Record<IdeaJob, Turner<IdeaId>> = {
    join: new Turner(ideasFor("join", false), rng),
    no: new Turner(ideasFor("no", false), rng),
    special: new Turner(ideasFor("special", false), rng),
    calm: new Turner(ideasFor("calm", false), rng),
    include: new Turner(ideasFor("include", false), rng),
  };
  const strong = new Turner<Feel>(["angry", "scared"], rng);
  const back = new Turner([1, 2], rng);
  const snack = new Turner(SNACKS, rng);
  const sizes: Record<string, Turner<number>> = { early: new Turner([2, 3, 4], rng), late: new Turner([5, 2, 3, 4], rng) };
  const lens: Record<string, Turner<number>> = { early: new Turner([2, 3], rng), late: new Turner([4, 3], rng) };
  const ideaSet = (job: IdeaJob): { fit: IdeaId[]; unfit: IdeaId[] } => {
    const k = (job === "include" ? fitCountInclude : fitCount).next();
    const fit: IdeaId[] = [];
    const pool = ideasFor(job, true);
    for (let g = 0; fit.length < Math.min(k, pool.length) && g < 12; g++) {
      const f = fitTurn[job].next();
      if (!fit.includes(f)) fit.push(f);
    }
    const unfit: IdeaId[] = [];
    for (let g = 0; unfit.length < 3 - fit.length && g < 12; g++) {
      const u = unfitTurn[job].next();
      if (!unfit.includes(u)) unfit.push(u);
    }
    return { fit, unfit };
  };

  const plan: Deal[][] = [];
  for (let lv = 0; lv <= SD_MAX_LEVEL; lv++) {
    const row: Deal[] = [];
    for (let i = 0; i < BAND; i++) {
      const at = lv * BAND + i;
      const form = formAt(lv, i, band);
      const d: Deal = { form, pos: pos.next() };
      const isNew = varietyOf(form, lv) === NEW_VARIETY;
      switch (form) {
        case "feel": {
          const ok = answerFeels(lv);
          // the level that brings in angry and scared serves them on its new slots
          const want = lv === ANGRY_LEVEL && isNew ? strong.next() : undefined;
          const s = feel.deal(at, (x) => ok.includes(x.face) && (want === undefined || x.face === want));
          d.feel = s;
          d.others = feelOthers(s, lv, rng);
          break;
        }
        case "who": {
          const friends = rng.shuffle(who.deal(at));
          const faces = whoFaces(lv, rng, lv === ANGRY_LEVEL && isNew ? strong.next() : undefined);
          d.who = { friends, faces: faces.faces, ask: faces.ask };
          break;
        }
        case "turn": {
          const want = (lv >= HARDEST_LEVEL ? lens.late! : lens.early!).next();
          d.turn = turns.deal(at, (t) => t.line.length === want);
          d.back = d.turn.line.length === 2 ? 1 : back.next() === 1 ? 1 : d.turn.line.length - 1;
          break;
        }
        case "join":
          d.join = joins.deal(at);
          Object.assign(d, ideaSet("join"));
          break;
        case "no":
          d.no = nos.deal(at);
          Object.assign(d, ideaSet("no"));
          break;
        case "special":
          d.special = specials.deal(at);
          Object.assign(d, ideaSet("special"));
          break;
        case "calm":
          d.calm = calms.deal(at);
          Object.assign(d, ideaSet("calm"));
          break;
        case "share": {
          const n = (lv >= HARDEST_LEVEL ? sizes.late! : sizes.early!).next();
          d.n = n;
          d.snack = snack.next();
          d.friends = rng.shuffle([...FRIENDS]).slice(0, n);
          break;
        }
        case "photo":
          d.friends = rng.shuffle(photoSets.deal(at));
          d.third = strong.next();
          break;
        case "include": {
          const a = alone.deal(at);
          d.alone = a;
          d.friends = rng.shuffle(FRIENDS.filter((f) => f !== a));
          Object.assign(d, ideaSet("include"));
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

/** The two other face cards for a feel scenario: never a feeling the scene could also fit (its `excluded` list). */
export function feelOthers(s: FeelScenario, lv: number, rng: Rng): Feel[] {
  const free = FEELS.filter((f) => f !== s.face && !s.excluded.includes(f));
  if (clampLevel(lv) < ANGRY_LEVEL) {
    // the other early face, and one later face the drawn face contradicts (angry or scared, never one that fits)
    const early = EARLY.find((f) => f !== s.face)!;
    const late = rng.shuffle(free.filter((f) => !EARLY.includes(f)));
    return [early, late[0]!];
  }
  return rng.shuffle(free).slice(0, 2);
}
/** Faces for "who looks…?": three different faces; the asked one is an answer feeling of the level. */
export function whoFaces(lv: number, rng: Rng, want?: Feel): { faces: Feel[]; ask: number } {
  let faces: Feel[];
  if (clampLevel(lv) < ANGRY_LEVEL) faces = rng.shuffle<Feel>(["happy", "sad", rng.pick<Feel>(["angry", "scared"])]);
  else faces = rng.shuffle(FEELS).slice(0, 3);
  if (want && !faces.includes(want)) faces[rng.int(0, 2)] = want;
  const ok = answerFeels(lv);
  const choices = faces.map((f, i) => [f, i] as const).filter(([f]) => ok.includes(f) && (!want || f === want));
  return { faces, ask: rng.pick(choices)[1] };
}

// ---------------------------------------------------------------- exercise builders

type Gen = Omit<Exercise, "difficulty">;
export const modeOf = (f: Form) => FORMS.indexOf(f);
export const formOf = (ex: Pick<Exercise, "params">): Form => FORMS[ex.params?.mode ?? 0] ?? "feel";
const fIdx = (f: FriendId) => FRIENDS.indexOf(f);
export const friendAt = (i: number | undefined): FriendId => FRIENDS[i ?? 0] ?? "bobbo";
const feelIdx = (f: Feel) => FEELS.indexOf(f);
export const feelAt = (i: number | undefined): Feel => FEELS[i ?? 0] ?? "happy";

const base = (rng: Rng, f: Form, key: string, level: number, index: number, tutorial = false) => ({
  id: tutorial ? `sd-${f}-${key}-tutorial` : `sd-${f}-${key}-l${clampLevel(level)}n${index}`,
  ages: SD_AGES,
  interaction: "choose" as const,
  seed: rng.int(1, 999_999),
  variety: tutorial ? "tutorial" : varietyOf(f, clampLevel(level)),
  skillId: SKILL_OF[f],
  ...(index % BAND === BAND - 1 && !tutorial ? { closer: true } : {}),
});
/** Put `right` at position `pos` among `others` (the rest shuffled). */
function placeAt<T>(rng: Rng, right: T, others: readonly T[], pos: number): T[] {
  const rest = rng.shuffle([...others]);
  rest.splice(Math.min(pos, rest.length), 0, right);
  return rest;
}
export const faceOption = (f: Feel): AnswerOption => ({ id: f, text: f, art: `face~${f}`, say: `sd.name.${f}` });
export const friendOption = (f: FriendId, face?: Feel): AnswerOption => ({ id: f, text: FRIEND_NAME[f], art: face ? `friend~${f}~${face}` : `friend~${f}`, say: `sd.name.${f}` });
export const ideaOption = (i: IdeaId): AnswerOption => ({ id: i, text: IDEAS[i].text, art: `idea~${i}`, say: `sd.idea.${i}` });
const prompt = (line: string, text: string, vars?: Record<string, string | number>) => ({ line, text, ...(vars ? { vars } : {}) });
const faceWords = (fs: readonly Feel[]) => fs.join(", ");

export function feelExercise(level: number, rng: Rng, index: number, band?: GeneratorBand, tutorial = false): Gen {
  const lv = clampLevel(level);
  const d = tutorial ? undefined : dealOf(lv, index, band);
  const s = d?.feel ?? FEEL_SCENARIOS.find((x) => x.id === TUTORIAL_FEEL)!;
  const others = tutorial ? (["sad", "angry"] as Feel[]) : d?.others ?? feelOthers(s, lv, rng);
  const feels = tutorial ? (["happy", "sad", "angry"] as Feel[]) : placeAt(rng, s.face, others, d?.pos ?? 0);
  return {
    ...base(rng, "feel", s.id, lv, index, tutorial),
    objective: "Read how a friend might feel from a clear face in a clear scene",
    answer: { kind: "choice", correct: s.face, options: feels.map(faceOption) },
    objectKind: "sd-shell",
    params: { mode: modeOf("feel"), sc: FEEL_SCENARIOS.indexOf(s) },
    prompt: tutorial ? prompt("sd.prompt.tutorial", "Puff is on the swing. Tap the face that shows how Puff might feel.") : prompt(`sd.p.feel.${s.id}`, s.text),
    a11yDescription: `${s.scene} Three face cards: ${faceWords(feels)}.`,
  };
}

export function whoExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const w = d.who ?? { friends: ["bobbo", "zuzu", "hoot"] as FriendId[], faces: ["happy", "sad", "angry"] as Feel[], ask: 0 };
  // the asked friend goes to the slot's position (the faces move with their friends)
  const pairs = w.friends.map((f, i) => [f, w.faces[i]!] as const);
  const right = pairs[w.ask]!;
  const order = placeAt(rng, right, pairs.filter((p) => p !== right), d.pos);
  const feel = right[1];
  return {
    ...base(rng, "who", `${order.map(([f, e]) => `${f}${e[0]}`).join("")}`, lv, index),
    objective: "Find the friend whose face shows a feeling",
    answer: { kind: "choice", correct: right[0], options: order.map(([f, e]) => friendOption(f, e)) },
    objectKind: "sd-shell",
    params: { mode: modeOf("who"), f0: fIdx(order[0]![0]), f1: fIdx(order[1]![0]), f2: fIdx(order[2]![0]), e0: feelIdx(order[0]![1]), e1: feelIdx(order[1]![1]), e2: feelIdx(order[2]![1]), ask: feelIdx(feel) },
    prompt: prompt(`sd.prompt.who.${feel}`, `Who looks ${feel}?`),
    a11yDescription: `Three friends: ${order.map(([f, e]) => `${FRIEND_NAME[f]} has ${CLUE[e]}`).join("; ")}.`,
  };
}

export function turnExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const t = d.turn ?? { done: "zuzu" as FriendId, line: ["hoot", "bobbo"] as FriendId[] };
  const bi = d.back ?? 1;
  const front = t.line[0]!;
  const opts = placeAt(rng, front, [t.done, t.line[bi]!], d.pos).map((f) => friendOption(f));
  const names = t.line.map((f) => FRIEND_NAME[f]);
  return {
    ...base(rng, "turn", `${t.done}-${t.line.join("")}`, lv, index),
    objective: "Find whose turn is next: the friend at the front of the line goes next",
    answer: { kind: "choice", correct: front, options: opts },
    objectKind: "sd-flag",
    params: { mode: modeOf("turn"), done: fIdx(t.done), k: t.line.length, back: bi, ...Object.fromEntries(t.line.map((f, i) => [`l${i}`, fIdx(f)])) },
    prompt: prompt("sd.prompt.turn", "Whose turn is next on the swing?"),
    a11yDescription: `${FRIEND_NAME[t.done]} just had a turn on the swing and walks away, waving. ${names[0]} stands on the flag stone at the front of the line${names.length > 1 ? `; behind: ${names.slice(1).join(", then ")}` : ""}.`,
  };
}

/** Idea items: the modelled fitting idea at the slot's position, the other cards shuffled around it. */
function ideaAnswer(rng: Rng, d: Deal): { correct: string; also?: string[]; options: AnswerOption[] } {
  const fit = d.fit ?? [];
  const unfit = d.unfit ?? [];
  const order = placeAt(rng, fit[0]!, [...fit.slice(1), ...unfit], d.pos);
  return { correct: fit[0]!, ...(fit.length > 1 ? { also: fit.slice(1) } : {}), options: order.map(ideaOption) };
}
const ideaWords = (o: readonly AnswerOption[]) => o.map((x) => x.text).join("; ");

export function joinExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const s = d.join ?? JOIN_SCENARIOS[0]!;
  const a = ideaAnswer(rng, d);
  return {
    ...base(rng, "join", s.id, lv, index),
    objective: "Choose a friendly way to join a game: ask, don't grab",
    answer: { kind: "choice", ...a },
    objectKind: "sd-spade",
    params: { mode: modeOf("join"), sc: JOIN_SCENARIOS.indexOf(s) },
    prompt: prompt(`sd.p.join.${s.id}`, joinText(s)),
    a11yDescription: `${FRIEND_NAME[s.players[0]]} and ${FRIEND_NAME[s.players[1]]} ${ACTIVITY[s.activity].doing}. ${FRIEND_NAME[s.joiner]} stands nearby, watching. Three idea cards: ${ideaWords(a.options)}.`,
  };
}

export function noExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const s = d.no ?? NO_SCENARIOS[0]!;
  const a = ideaAnswer(rng, d);
  return {
    ...base(rng, "no", s.id, lv, index),
    objective: "Say no kindly when you want to finish something on your own",
    answer: { kind: "choice", ...a },
    objectKind: "sd-spade",
    params: { mode: modeOf("no"), sc: NO_SCENARIOS.indexOf(s) },
    prompt: prompt(`sd.p.no.${s.id}`, noText(s)),
    a11yDescription: `${FRIEND_NAME[s.builder]} is making a ${MAKING[s.making].noun} on ${PRONOUN[s.builder].his} own. ${FRIEND_NAME[s.asker]} comes over with a bucket and asks to play. Three idea cards: ${ideaWords(a.options)}.`,
  };
}

export function specialExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const s = d.special ?? SPECIAL_SCENARIOS[0]!;
  const a = ideaAnswer(rng, d);
  return {
    ...base(rng, "special", s.id, lv, index),
    objective: "When there's only one special thing, take turns or play together",
    answer: { kind: "choice", ...a },
    objectKind: "sd-shell",
    params: { mode: modeOf("special"), sc: SPECIAL_SCENARIOS.indexOf(s) },
    prompt: prompt(`sd.p.special.${s.id}`, specialText(s)),
    a11yDescription: `${FRIEND_NAME[s.a]} and ${FRIEND_NAME[s.b]} both reach for ${SPECIAL[s.thing].only}. Three idea cards: ${ideaWords(a.options)}.`,
  };
}

export function calmExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const s = d.calm ?? CALM_SCENARIOS[0]!;
  const a = ideaAnswer(rng, d);
  return {
    ...base(rng, "calm", s.id, lv, index),
    objective: "Pick a calm, safe idea for a big angry feeling",
    answer: { kind: "choice", ...a },
    objectKind: "sd-wave",
    params: { mode: modeOf("calm"), sc: CALM_SCENARIOS.indexOf(s) },
    prompt: prompt(`sd.p.calm.${s.id}`, calmText(s)),
    a11yDescription: `${s.scene}. ${FRIEND_NAME[s.friend]} is frowning, fists tight. A breathing shell lies on the sand nearby (just for fun). Three idea cards: ${ideaWords(a.options)}.`,
  };
}

export function shareExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const n = d.n ?? 2;
  const snack = d.snack ?? "melon";
  const friends = d.friends ?? FRIENDS.slice(0, n);
  return {
    ...base(rng, "share", `${snack}${n}-${friends.map((f) => f[0]).join("")}`, lv, index),
    objective: "Share fairly when everyone is having a snack: one for each friend",
    answer: { kind: "number", value: n },
    objectKind: "sd-plate",
    params: { mode: modeOf("share"), n, pile: n + 2, snack: SNACKS.indexOf(snack), ...Object.fromEntries(friends.map((f, i) => [`f${i}`, fIdx(f)])) },
    prompt: prompt("sd.prompt.share", `There are ${n} friends. Give one slice to each friend!`, { n }),
    a11yDescription: `${friends.map((f) => FRIEND_NAME[f]).join(", ")} sit on the picnic blanket, each with an empty plate. A pile of ${n + 2} ${SNACK_NAME[snack].many} waits to be shared.`,
  };
}

export function photoExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const friends = d.friends ?? ["bobbo", "zuzu", "hoot"];
  const third = d.third ?? "angry";
  const feels = placeAt<Feel>(rng, "happy", ["sad", third], d.pos);
  return {
    ...base(rng, "photo", friends.map((f) => f[0]).join(""), lv, index),
    objective: "Read how friends might feel from their faces in a photo",
    answer: { kind: "choice", correct: "happy", options: feels.map(faceOption) },
    objectKind: "sd-camera",
    params: { mode: modeOf("photo"), ...Object.fromEntries(friends.map((f, i) => [`f${i}`, fIdx(f)])), x: feelIdx(third) },
    prompt: prompt("sd.prompt.photo", "Snap! Here's the castle photo. How might the friends feel?"),
    a11yDescription: `The castle photo: Snug and ${friends.map((f) => FRIEND_NAME[f]).join(", ")} stand by the sandcastle, all with big smiles. Three face cards: ${faceWords(feels)}.`,
  };
}

export function includeExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  const alone = d.alone ?? "hoot";
  const a = ideaAnswer(rng, d);
  return {
    ...base(rng, "include", alone, lv, index),
    objective: "Invite a friend who is on their own",
    answer: { kind: "choice", ...a },
    objectKind: "sd-camera",
    params: { mode: modeOf("include"), alone: fIdx(alone) },
    prompt: prompt(`sd.prompt.include.${alone}`, `Photo time! ${FRIEND_NAME[alone]} is on ${PRONOUN[alone].his} own. What could we do?`),
    a11yDescription: `The friends gather by the sandcastle for the photo. ${FRIEND_NAME[alone]} sits on ${PRONOUN[alone].his} own by a rock. Three idea cards: ${ideaWords(a.options)}.`,
  };
}

// ---------------------------------------------------------------- the generator

export const generateSandcastleDay: ExerciseGenerator = (level, rng, index, band) => {
  const lv = clampLevel(level);
  switch (formAt(lv, index, band)) {
    case "feel": return feelExercise(lv, rng, index, band);
    case "who": return whoExercise(lv, rng, index, band);
    case "turn": return turnExercise(lv, rng, index, band);
    case "join": return joinExercise(lv, rng, index, band);
    case "no": return noExercise(lv, rng, index, band);
    case "special": return specialExercise(lv, rng, index, band);
    case "calm": return calmExercise(lv, rng, index, band);
    case "share": return shareExercise(lv, rng, index, band);
    case "photo": return photoExercise(lv, rng, index, band);
    case "include": return includeExercise(lv, rng, index, band);
  }
};
export const TUTORIAL_SEED = 20261226;

// ---------------------------------------------------------------- readers for the boards, hints and tests

export const levelOf = (ex: Pick<Exercise, "difficulty">) => clampLevel(ex.difficulty - 1);
export const feelScenarioOf = (ex: Pick<Exercise, "params">): FeelScenario => FEEL_SCENARIOS[ex.params?.sc ?? 0] ?? FEEL_SCENARIOS[0]!;
export const joinOf = (ex: Pick<Exercise, "params">): JoinScenario => JOIN_SCENARIOS[ex.params?.sc ?? 0] ?? JOIN_SCENARIOS[0]!;
export const noOf = (ex: Pick<Exercise, "params">): NoScenario => NO_SCENARIOS[ex.params?.sc ?? 0] ?? NO_SCENARIOS[0]!;
export const specialOf = (ex: Pick<Exercise, "params">): SpecialScenario => SPECIAL_SCENARIOS[ex.params?.sc ?? 0] ?? SPECIAL_SCENARIOS[0]!;
export const calmOf = (ex: Pick<Exercise, "params">): CalmScenario => CALM_SCENARIOS[ex.params?.sc ?? 0] ?? CALM_SCENARIOS[0]!;
/** who: the three friends in order, with their faces. */
export const whoOf = (ex: Pick<Exercise, "params">): { friend: FriendId; face: Feel }[] =>
  [0, 1, 2].map((i) => ({ friend: friendAt(ex.params?.[`f${i}`]), face: feelAt(ex.params?.[`e${i}`]) }));
export const askedOf = (ex: Pick<Exercise, "params">): Feel => feelAt(ex.params?.ask);
export const turnOf = (ex: Pick<Exercise, "params">): TurnLine => ({ done: friendAt(ex.params?.done), line: Array.from({ length: ex.params?.k ?? 2 }, (_, i) => friendAt(ex.params?.[`l${i}`])) });
export const nOf = (ex: Pick<Exercise, "params">) => ex.params?.n ?? 2;
export const snackOf = (ex: Pick<Exercise, "params">): Snack => SNACKS[ex.params?.snack ?? 0] ?? "melon";
export const shareFriends = (ex: Pick<Exercise, "params">): FriendId[] => Array.from({ length: nOf(ex) }, (_, i) => friendAt(ex.params?.[`f${i}`]));
export const photoFriends = (ex: Pick<Exercise, "params">): FriendId[] => [0, 1, 2].map((i) => friendAt(ex.params?.[`f${i}`]));
export const aloneOf = (ex: Pick<Exercise, "params">): FriendId => friendAt(ex.params?.alone);
export const optionIds = (ex: Pick<Exercise, "answer">): string[] => (ex.answer.kind === "choice" ? ex.answer.options.map((o) => o.id) : []);
export const isFeel = (id: string): id is Feel => (FEELS as readonly string[]).includes(id);
