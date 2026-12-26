import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, hashSeed, type Rng } from "../../engine/rng";
import {
  ANOTHERS, ANOTHER_GIVEUP, ANOTHER_RIGHT, ANOTHER_SECRET, ASKS, BLAME, CARDS, FEEL_WORD, FRIEND_NAME, HELPS, JOKES, LAMP_TEXT, LISTENS,
  LISTEN_TEXT, NAME_FIRST, NAME_MORE, PLANK, SIDES_FIRST, SIDES_MORE, SORRIES, SORRY_RUN, STOP_IDEA, STORIES, TOPICS, TUTORIAL, WHATEVER,
  lampsFor, type CardLevel, type Feel, type FriendId, type HelpSc, type Lamp, type NameSc, type SidesSc, type SignalCard, type Story,
} from "./bank";

/**
 * Snug's Two-Sides Bridge — round content. PURE: same (level, rng, index, band) → same exercise.
 * Six inner games at Wobble Creek (docs/curriculum/social-emotional.md J2.4): Feeling Words (name, which), Two Sides
 * (sides, and the joke that hurt), Good Listener (picture, ask), A Real Sorry (pick, missing), Help Signal (sort, keep
 * telling) and the Bridge Opening finale. Each exercise names its form in `params.mode` and its scenario in `params.sc`.
 * Index 0–6 of a band hold the level's forms (newest first); index 7 is the finale (`closer`).
 *
 *   Lv  new idea (one)                                       the band's seven slots                              · finale
 *   0   tutorial: proud, excited, disappointed               which name which which name which which             · Plank Day (a name item)
 *   1   the same event, two different feelings               sides name which sides name sides which             · a Two Sides item
 *   2   what could help each friend                          sides name sides which name sides name              · Bridge Opening
 *   3   what listening looks like                            listen sides name listen sides name listen          · Bridge Opening
 *   4   three more words (frustrated, nervous, lonely)       name listen sides name listen sides name            · Bridge Opening
 *   5   a real sorry says what happened and makes it right   sorry name listen sorry sides name sorry            · Bridge Opening
 *   6   a good follow-up question                            ask sorry sides ask name listen ask                 · Bridge Opening
 *   7   small problems: try first, or ask for help           sort ask sorry sort name sides sort                 · Bridge Opening
 *   8   a joke can feel different to each friend             joke sort name joke ask sorry joke                  · Bridge Opening
 *   9   hurt, lost or unsafe: tell a grown-up right away     sort joke ask sort name sorry sort                  · Bridge Opening
 *   10  if the first grown-up can't help, tell another       another sort sides another name ask another         · Bridge Opening
 *   11  review; what's missing from a sorry                  missing (sort|another) joke missing name (listen|ask) (sorry|sides) · Bridge Opening
 *
 * No repeats in a round: one round plan per round seed deals every bank level by level, slot by slot, always taking
 * the entry used longest ago (Two Sides and the finale share event themes; Good Listener's picture and question items
 * share topics; both sorry forms share accidents). The right card's position turns through the round. Pacing: a
 * level's new form holds slot 0, so the round picker serves it first.
 */
export const TB_AGES = [6, 9] as const;
export const SKILL = {
  more: "sel.feel.more",
  sides: "sel.persp.two-sides",
  kind: "sel.kind.notice",
  listen: "sel.talk.listen",
  apology: "sel.talk.apology",
  help: "sel.help.ask",
} as const;

export type Form = "name" | "which" | "sides" | "joke" | "help" | "listen" | "ask" | "sorry" | "missing" | "sort" | "another";
/** Order matters (params.mode is the index): new forms are appended. */
export const FORMS: readonly Form[] = ["name", "which", "sides", "joke", "help", "listen", "ask", "sorry", "missing", "sort", "another"];
export type Game = "words" | "sides" | "opening" | "listen" | "sorry" | "signal";
export const GAME_OF: Record<Form, Game> = {
  name: "words", which: "words", sides: "sides", joke: "sides", help: "opening", listen: "listen", ask: "listen", sorry: "sorry", missing: "sorry", sort: "signal", another: "signal",
};
export const GAME_TITLE: Record<Game, string> = {
  words: "Feeling Words", sides: "Two Sides", opening: "Bridge Opening", listen: "Good Listener", sorry: "A Real Sorry", signal: "Help Signal",
};
export const SKILL_OF: Record<Form, string> = {
  name: SKILL.more, which: SKILL.more, sides: SKILL.sides, joke: SKILL.sides, help: SKILL.kind, listen: SKILL.listen, ask: SKILL.listen,
  sorry: SKILL.apology, missing: SKILL.apology, sort: SKILL.help, another: SKILL.help,
};

// ---------------------------------------------------------------- levels

export type Slot = Form | readonly Form[];
export const TB_LEVELS: readonly (readonly Slot[])[] = [
  ["which", "name", "which", "which", "name", "which", "which"],
  ["sides", "name", "which", "sides", "name", "sides", "which"],
  ["sides", "name", "sides", "which", "name", "sides", "name"],
  ["listen", "sides", "name", "listen", "sides", "name", "listen"],
  ["name", "listen", "sides", "name", "listen", "sides", "name"],
  ["sorry", "name", "listen", "sorry", "sides", "name", "sorry"],
  ["ask", "sorry", "sides", "ask", "name", "listen", "ask"],
  ["sort", "ask", "sorry", "sort", "name", "sides", "sort"],
  ["joke", "sort", "name", "joke", "ask", "sorry", "joke"],
  ["sort", "joke", "ask", "sort", "name", "sorry", "sort"],
  ["another", "sort", "sides", "another", "name", "ask", "another"],
  ["missing", ["sort", "another"], "joke", "missing", "name", ["listen", "ask"], ["sorry", "sides"]],
];
export const TB_MAX_LEVEL = TB_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the finale. */
export const BAND = 8;
/** The level where Feeling Words gets its fourth card and the three more words. */
export const MORE_WORDS_LEVEL = 4;
/** The level where Help Signal gets its third lamp ("Tell a trusted grown-up right away"). */
export const NOW_LEVEL = 9;
export const clampLevel = (level: number) => Math.max(0, Math.min(TB_MAX_LEVEL, Math.floor(level) || 0));
/** The finale's form at a level: Plank Day (a name item) at 0, a Two Sides item at 1, the Bridge Opening from 2. */
export const finaleForm = (lv: number): Form => (lv === 0 ? "name" : lv === 1 ? "sides" : "help");
export function candidatesAt(level: number, index: number): readonly Form[] {
  const lv = clampLevel(level);
  if (index % BAND === BAND - 1) return [finaleForm(lv)];
  const slot = TB_LEVELS[lv]![index % BAND]!;
  return typeof slot === "string" ? [slot] : slot;
}
const roundSeed = (band?: GeneratorBand) => band?.round ?? band?.seed ?? 0;
/** The form this slot holds in this round (a turn-taking slot is chosen by the round seed). */
export function formAt(level: number, index: number, band?: GeneratorBand): Form {
  const c = candidatesAt(level, index);
  return c.length === 1 ? c[0]! : c[hashSeed(roundSeed(band), "tb-turn", clampLevel(level), index % BAND) % c.length]!;
}
export const formsOfLevel = (level: number): Form[] => {
  const lv = clampLevel(level);
  return [...new Set([...TB_LEVELS[lv]!.flatMap((s) => (typeof s === "string" ? [s] : [...s])), finaleForm(lv)])];
};
/** The level that introduces each form. */
export const INTRO: Record<Form, number> = Object.fromEntries(FORMS.map((f) => [f, TB_LEVELS.findIndex((_, l) => formsOfLevel(l).includes(f))])) as Record<Form, number>;
/** The form each level brings in (its one new idea): the finale's Bridge Opening at 2, the 4th word card at 4, the third lamp at 9. */
export const NEW_AT: readonly Form[] = ["name", "sides", "help", "listen", "name", "sorry", "ask", "sort", "joke", "sort", "another", "missing"];
/**
 * The variety key is the form itself, in every band: a struggling child who steps down through several bands still meets
 * at most four items of one form (a separate "new" key per band would let the picker count one form as two kinds). A
 * level's new form is served first anyway, because it holds slot 0 of its band (the picker's first choice).
 */
export const varietyOf = (f: Form, _level: number): string => f;

// ---------------------------------------------------------------- dealing (one plan per round)

/** Least-recently-used dealing: the entry used longest ago (never used first), ties in the round's shuffle order. */
class Bank<T> {
  private order: T[];
  constructor(entries: readonly T[], private key: (t: T) => string, rng: Rng, private last = new Map<string, number>()) {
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
    if (best === undefined) throw new Error("two-sides-bridge: a bank has no allowed entry");
    this.last.set(this.key(best), at);
    return best;
  }
}

/** Two Sides events and Bridge Opening events that tell the same story share a theme (never both close together). */
export const HELP_THEME: Record<string, string> = {
  rain: "rain", swim: "paint", windy: "wind", goose: "goose", show: "stage", race: "pairs", creek: "low", tag: "tag", wall: "climb",
  storm: "storm", newhut: "newhut", songs: "songs", hot: "sun", fair: "wheel",
};
export const sidesTheme = (s: SidesSc) => (s.id === "windy" ? "wind" : s.id);

export interface Deal {
  form: Form;
  /** index into the form's bank */
  sc: number;
  /** where the right card goes (choice forms), turning slot by slot */
  pos: number;
  /** Feeling Words · which: the friend and the asked feeling, and the three story indices (right first) */
  friend?: FriendId;
  asked?: "proud" | "excited" | "disappointed";
  stories?: readonly number[];
  /** Help Signal · sort: the situation card indices; lamps 2 or 3 */
  cards?: readonly number[];
  lamps?: 2 | 3;
  /** wording variants (keep telling: right, secret, give-up) */
  v?: readonly number[];
  /** Good Listener · ask: the good question shown, and the topic change */
  good?: number;
  /** plank day (level-0 finale) */
  plank?: boolean;
}

const PLAN_CACHE = new Map<number, Deal[][]>();
const idx = <T>(list: readonly T[], t: T) => list.indexOf(t);
const ASKED: readonly ("proud" | "excited" | "disappointed")[] = ["proud", "excited", "disappointed"];

/** The round plan: for every level and slot, the form and what it draws. Deterministic in the round seed. */
export function roundPlan(seed: number): Deal[][] {
  const hit = PLAN_CACHE.get(seed);
  if (hit) return hit;
  const rng = createRng(hashSeed(seed, "tb-plan"));
  const band = { seed, round: seed };
  const nameFirst = new Bank<NameSc>(NAME_FIRST, (s) => s.id, rng);
  const nameMore = new Bank<NameSc>(NAME_MORE, (s) => s.id, rng);
  const plank = new Bank<NameSc>(PLANK, (s) => s.id, rng);
  const themes = new Map<string, number>();
  const sides = new Bank<SidesSc>([...SIDES_FIRST, ...SIDES_MORE], sidesTheme, rng, themes);
  const helps = new Bank<HelpSc>(HELPS, (h) => HELP_THEME[h.id]!, rng, themes);
  const jokes = new Bank<SidesSc>(JOKES, (s) => s.id, rng);
  const topics = new Map<string, number>();
  const listens = new Bank(LISTENS, (s) => s.id, rng, topics);
  const asks = new Bank(ASKS, (s) => s.id, rng, topics);
  const sorries = new Bank(SORRIES, (s) => s.id, rng);
  const anothers = new Bank(ANOTHERS, (s) => s.id, rng);
  const cardBank = new Bank<SignalCard>(CARDS, (c) => c.id, rng);
  const storyBank = new Bank<Story>(STORIES, (s) => s.id, rng);
  const friends = new Bank<FriendId>(["zuzu", "gloop", "bobbo", "puff", "hoot", "rumble"], String, rng);
  const turn = { pos: rng.int(0, 11), asked: rng.int(0, 2), v: rng.int(0, 5), good: rng.int(0, 1), sort: rng.int(0, 3) };
  const plan: Deal[][] = [];
  for (let lv = 0; lv <= TB_MAX_LEVEL; lv++) {
    const row: Deal[] = [];
    for (let i = 0; i < BAND; i++) {
      const at = lv * BAND + i;
      const form = formAt(lv, i, band);
      const finale = i === BAND - 1;
      const d: Deal = { form, sc: 0, pos: turn.pos++ };
      switch (form) {
        case "name":
          if (finale && lv === 0) {
            d.plank = true;
            d.sc = idx(PLANK, plank.deal(at));
          } else if (lv < MORE_WORDS_LEVEL) d.sc = idx(NAME_FIRST, nameFirst.deal(at));
          else d.sc = idx(NAME_MORE, nameMore.deal(at));
          break;
        case "which": {
          const asked = ASKED[turn.asked++ % 3]!;
          d.asked = asked;
          d.friend = friends.deal(at);
          const right = storyBank.deal(at, (s) => s.feel === asked);
          // asked excited: never a proud story beside it (finishing something can feel exciting too), so two disappointed ones
          const others: Story[] =
            asked === "proud" ? [storyBank.deal(at, (s) => s.feel === "excited"), storyBank.deal(at, (s) => s.feel === "disappointed")]
              : asked === "excited" ? [storyBank.deal(at, (s) => s.feel === "disappointed"), storyBank.deal(at, (s) => s.feel === "disappointed", [])]
                : [storyBank.deal(at, (s) => s.feel === "proud"), storyBank.deal(at, (s) => s.feel === "excited")];
          if (others[0] === others[1]) others[1] = storyBank.deal(at, (s) => s.feel === others[0]!.feel && s !== others[0]);
          d.stories = [right, ...others].map((s) => idx(STORIES, s));
          break;
        }
        case "sides": {
          const pool = lv < MORE_WORDS_LEVEL ? (s: SidesSc) => s.set === "first" : () => true;
          d.sc = idx([...SIDES_FIRST, ...SIDES_MORE], sides.deal(at, pool));
          break;
        }
        case "joke":
          d.sc = idx(JOKES, jokes.deal(at));
          break;
        case "help":
          d.sc = idx(HELPS, helps.deal(at));
          break;
        case "listen":
          d.sc = idx(LISTENS, listens.deal(at));
          break;
        case "ask":
          d.sc = idx(ASKS, asks.deal(at));
          d.good = turn.good++;
          break;
        case "sorry":
        case "missing":
          d.sc = idx(SORRIES, sorries.deal(at));
          break;
        case "sort": {
          const three = lv >= NOW_LEVEL;
          d.lamps = three ? 3 : 2;
          // two lamps: try-first and ask-for-help cards only (a card both lamps take would be free); three lamps: at least
          // one "right away" card, at least one small problem, and now and then one that both small-problem lamps take
          const k = turn.sort++ % 4;
          const levels: CardLevel[] = three
            ? (k === 0 ? ["now", "try", "ask", "both"] : k === 1 ? ["now", "now", "try", "ask"] : k === 2 ? ["now", "try", "both", "ask"] : ["now", "ask", "try", "now"])
            : (k % 2 === 0 ? ["try", "ask", "try", "ask"] : ["ask", "try", "ask"]);
          const got: SignalCard[] = [];
          for (const l of levels) got.push(cardBank.deal(at, (c) => c.level === l, got.map((g) => g.id)));
          d.cards = got.map((c) => idx(CARDS, c));
          break;
        }
        case "another":
          d.sc = idx(ANOTHERS, anothers.deal(at));
          d.v = [turn.v % ANOTHER_RIGHT.length, (turn.v + 1) % ANOTHER_SECRET.length, (turn.v + 2) % ANOTHER_GIVEUP.length];
          turn.v++;
          break;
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
export const formOf = (ex: Pick<Exercise, "params">): Form => FORMS[ex.params?.mode ?? 0] ?? "name";
export const ALL_SIDES: readonly SidesSc[] = [...SIDES_FIRST, ...SIDES_MORE];
const N = FRIEND_NAME;
/**
 * The exercise's object kind names the friend(s) it is about ("tb-zuzu", "tb-zuzu-gloop"): the voice catalogue's
 * `objects` turn it into {one} for the helper's and Snug's lines (Feelings Garden's pattern), since the runner passes only
 * number params and the kind to those lines. The prompt pill always shows the neutral plank icon for it (art.tsx).
 */
export const kindOf = (a: FriendId, b?: FriendId) => (b ? `tb-${a}-${b}` : `tb-${a}`);
const lc = (s: string) => s.toLowerCase();
const listWords = (xs: readonly string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

export const feelOption = (f: Feel): AnswerOption => ({ id: f, text: FEEL_WORD[f], art: `face~${f}`, say: `tb.f.${f}` });
/** Put `right` at position `pos` among `others` (the rest shuffled). */
function placeAt<T>(rng: Rng, right: T, others: readonly T[], pos: number): T[] {
  const rest = rng.shuffle([...others]);
  rest.splice(Math.min(pos, rest.length), 0, right);
  return rest;
}
const base = (rng: Rng, f: Form, level: number, index: number, key: string) => ({
  id: `tb-${f}-${key}-l${clampLevel(level)}n${index}`,
  ages: TB_AGES,
  interaction: "choose" as const,
  seed: rng.int(1, 999_999),
  variety: index % BAND === BAND - 1 ? `finale` : varietyOf(f, clampLevel(level)),
  skillId: SKILL_OF[f],
  ...(index % BAND === BAND - 1 ? { closer: true } : {}),
});

/** The name scenario an exercise shows (tutorial, Plank Day, first words, more words). */
export function nameScOf(ex: Pick<Exercise, "params">): NameSc {
  const p = ex.params ?? {};
  if (p.tut) return TUTORIAL;
  if (p.plank) return PLANK[p.sc ?? 0]!;
  return ((p.set ?? 0) === 1 ? NAME_MORE : NAME_FIRST)[p.sc ?? 0]!;
}
export function nameExercise(sc: NameSc, lv: number, rng: Rng, index: number, pos: number, tag: { tut?: boolean; plank?: boolean } = {}): Gen {
  const four = sc.set === "more";
  const n = four ? 4 : 3;
  const right = sc.accepted[0]!;
  // mixed feelings: both fitting cards are shown (the child never has to pick two); the rest are contradicted feelings
  const alsoShown = four ? sc.accepted.slice(1) : [];
  // an excited item shows "proud" whenever its scene rules it out (nothing is done yet): a card on the same side of the
  // face, so the situation, not a smile, picks the word (content review M7)
  const pool = rng.shuffle([...sc.contra]);
  const sameSide = right === "excited" && pool.includes("proud") ? ["proud" as Feel] : [];
  const contra = [...sameSide, ...pool.filter((f) => !sameSide.includes(f))].slice(0, n - 1 - alsoShown.length);
  const ids = tag.tut ? ["proud", "disappointed", "sad"] as Feel[] : placeAt(rng, right, [...alsoShown, ...contra], pos % n);
  const key = tag.tut ? "tutorial" : `${tag.plank ? "plank-" : ""}${sc.id}`;
  return {
    ...base(rng, "name", lv, index, key),
    ...(tag.tut ? { id: "tb-name-tutorial" } : {}),
    objective: four ? `Name how ${N[sc.friend]} might feel with a finer feeling word (frustrated, nervous, lonely), including two feelings at once` : `Name how ${N[sc.friend]} might feel with a finer feeling word (proud, excited, disappointed)`,
    answer: { kind: "choice", correct: right, ...(alsoShown.length ? { also: alsoShown } : {}), options: ids.map(feelOption) },
    objectKind: kindOf(sc.friend),
    // vf: from level 1 the first-words friend shows only a smile or no smile (not the answer's own face), so the
    // situation picks the finer word (content review M7); the tutorial and Plank Day (level 0) keep the full face
    params: { mode: modeOf("name"), sc: tag.tut ? 0 : tag.plank ? PLANK.indexOf(sc) : (four ? NAME_MORE : NAME_FIRST).indexOf(sc), set: four ? 1 : 0, plank: tag.plank ? 1 : 0, tut: tag.tut ? 1 : 0, level: lv, vf: !four && !tag.tut && !tag.plank && lv >= 1 ? 1 : 0 },
    prompt: { line: tag.tut ? "tb.s.tutorial" : `tb.s.${tag.plank ? "plank" : "name"}.${sc.id}`, text: sc.say },
    a11yDescription: `${sc.a11y} Feeling cards: ${listWords(ids.map((f) => lc(FEEL_WORD[f])))}. Choose how ${N[sc.friend]} might feel.`,
  };
}

export function whichExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const stories = (d.stories ?? [0, 5, 10]).map((i) => STORIES[i]!);
  const friend = d.friend ?? "zuzu";
  const asked = d.asked ?? "proud";
  const order = placeAt(rng, stories[0]!, stories.slice(1), d.pos % 3);
  return {
    ...base(rng, "which", lv, index, `${asked}-${stories[0]!.id}`),
    objective: `Choose the story that might make ${N[friend]} feel ${asked}`,
    answer: { kind: "choice", correct: stories[0]!.id, options: order.map((s) => ({ id: s.id, text: s.text, art: `pic~${s.prop}`, say: `tb.c.story.${s.id}` })) },
    objectKind: kindOf(friend),
    params: { mode: modeOf("which"), sc: STORIES.indexOf(stories[0]!), asked: ASKED.indexOf(asked), friend: FRIENDS_ORDER.indexOf(friend), level: lv },
    prompt: { line: "tb.prompt.which", vars: { friend: N[friend], feeling: asked }, text: `Which story might make ${N[friend]} feel ${asked}?` },
    a11yDescription: `${N[friend]} and three story cards: ${listWords(order.map((s) => lc(s.text)))}. Choose the story that might make ${N[friend]} feel ${asked}.`,
  };
}
export const FRIENDS_ORDER: readonly FriendId[] = ["zuzu", "gloop", "bobbo", "puff", "hoot", "rumble"];

/** The two-friend scenario of a Two Sides or joke item. */
export function sidesScOf(ex: Pick<Exercise, "params">): SidesSc {
  return formOf(ex) === "joke" ? JOKES[ex.params?.sc ?? 0]! : ALL_SIDES[ex.params?.sc ?? 0]!;
}
/** Feeling targets for a Two Sides item: every fitting feeling for either friend, plus the spare(s), shuffled. */
export function sidesExercise(sc: SidesSc, lv: number, rng: Rng, index: number): Gen {
  const f: Form = sc.set === "joke" ? "joke" : "sides";
  const feels = [...new Set([...sc.a.accepted, ...sc.b.accepted, ...sc.spare])] as Feel[];
  const targets = rng.shuffle(feels);
  const accept: Record<string, readonly string[]> = {};
  if (sc.a.accepted.length > 1) accept[sc.a.friend] = sc.a.accepted.slice(1);
  if (sc.b.accepted.length > 1) accept[sc.b.friend] = sc.b.accepted.slice(1);
  const A = N[sc.a.friend];
  const B = N[sc.b.friend];
  return {
    ...base(rng, f, lv, index, sc.id),
    objective: f === "joke" ? `See that a joke can feel different to ${A}, who laughed, and to ${B}` : `Show that ${A} and ${B} can feel differently about the same event`,
    answer: {
      kind: "match",
      pairs: { [sc.a.friend]: sc.a.accepted[0]!, [sc.b.friend]: sc.b.accepted[0]! },
      ...(Object.keys(accept).length ? { accept } : {}),
      items: [{ id: sc.a.friend, text: A }, { id: sc.b.friend, text: B }],
      targets: targets.map(feelOption),
    },
    objectKind: kindOf(sc.a.friend, sc.b.friend),
    params: { mode: modeOf(f), sc: f === "joke" ? JOKES.indexOf(sc) : ALL_SIDES.indexOf(sc), level: lv },
    prompt: { line: `tb.s.${f}.${sc.id}`, text: sc.say },
    a11yDescription: f === "joke"
      ? `${sc.a11y} ${A} is laughing. ${B} looks down. Feeling cards: ${listWords(targets.map((t) => lc(FEEL_WORD[t])))}. Give a feeling card to ${A} and one to ${B}.`
      : `${sc.a11y} ${A}'s thought bubble: ${sc.a.wantText}. ${B}'s thought bubble: ${sc.b.wantText}. Feeling cards: ${listWords(targets.map((t) => lc(FEEL_WORD[t])))}. Give a feeling card to ${A} and one to ${B}.`,
  };
}

export const ideaOption = (i: { id: string; text: string; pic: string }): AnswerOption => ({ id: i.id, text: i.text, art: `pic~${i.pic}`, say: `tb.c.idea.${i.id}` });
export function helpExercise(sc: HelpSc, lv: number, rng: Rng, index: number): Gen {
  const targets = rng.shuffle([sc.a.idea, sc.b.idea, STOP_IDEA]);
  const A = N[sc.a.friend];
  const B = N[sc.b.friend];
  return {
    ...base(rng, "help", lv, index, sc.id),
    objective: `Choose what could help ${A} and ${B}, from what each one wanted`,
    answer: {
      kind: "match",
      pairs: { [sc.a.friend]: sc.a.idea.id, [sc.b.friend]: sc.b.idea.id },
      items: [{ id: sc.a.friend, text: A }, { id: sc.b.friend, text: B }],
      targets: targets.map(ideaOption),
    },
    objectKind: kindOf(sc.a.friend, sc.b.friend),
    params: { mode: modeOf("help"), sc: HELPS.indexOf(sc), level: lv },
    prompt: { line: `tb.s.help.${sc.id}`, text: sc.say },
    a11yDescription: `${sc.a11y} ${A} might feel ${sc.a.feel}; ${A}'s thought bubble: ${sc.a.wantText}. ${B} might feel ${sc.b.feel}; ${B}'s thought bubble: ${sc.b.wantText}. Idea cards: ${listWords(targets.map((t) => lc(t.text)))}. Bring each friend an idea that fits what they wanted.`,
  };
}

export const LISTEN_WRONG = ["over", "away"] as const;
export function listenExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const sc = LISTENS[d.sc]!;
  const order = placeAt(rng, sc.right, [...LISTEN_WRONG], d.pos % 3);
  return {
    ...base(rng, "listen", lv, index, sc.id),
    objective: `Tell which picture shows ${N[sc.listener]} listening: paying attention and letting the friend finish`,
    answer: { kind: "choice", correct: sc.right, options: order.map((p) => ({ id: p, text: LISTEN_TEXT[p], art: `listen~${p}`, say: `tb.c.listen.${p}` })) },
    objectKind: kindOf(sc.listener),
    params: { mode: modeOf("listen"), sc: d.sc, level: lv },
    prompt: { line: `tb.s.listen.${sc.id}`, text: sc.say },
    a11yDescription: `${N[sc.talker]} is talking, with a speech bubble about it. Three pictures of ${N[sc.listener]}: ${listWords(order.map((p) => lc(LISTEN_TEXT[p])))}. Choose the picture that shows ${N[sc.listener]} listening.`,
  };
}

export function askExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const sc = ASKS[d.sc]!;
  const g = (d.good ?? 0) % sc.good.length;
  const right = { id: `g${g}`, text: sc.good[g]!, say: `tb.c.ask.${sc.id}.${g}` };
  const others = [{ id: "no", text: sc.dismiss, say: `tb.c.ask.${sc.id}.no` }, { id: "topic", text: sc.topic, say: `tb.c.topic.${TOPICS.indexOf(sc.topic)}` }];
  const order = placeAt(rng, right, others, d.pos % 3);
  return {
    ...base(rng, "ask", lv, index, sc.id),
    objective: `Choose a question that helps ${N[sc.talker]} tell more`,
    answer: { kind: "choice", correct: right.id, options: order },
    objectKind: kindOf(sc.talker),
    params: { mode: modeOf("ask"), sc: d.sc, good: g, level: lv },
    prompt: { line: `tb.s.ask.${sc.id}`, text: sc.say },
    a11yDescription: `${N[sc.talker]} is talking to ${N[sc.listener]}. Three things ${N[sc.listener]} could say: ${order.map((o) => `"${o.text}"`).join(", ")}. Choose one that helps ${N[sc.talker]} tell more.`,
  };
}

export function sorryExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const sc = SORRIES[d.sc]!;
  const real = { id: "real", text: `Sorry I ${sc.what}. ${sc.fix}`, say: `tb.c.sorry.${sc.id}` };
  const others = [{ id: "but", text: `Sorry, ${sc.but}`, say: `tb.c.but.${sc.id}` }, { id: "run", text: SORRY_RUN, art: "pic~run", say: "tb.c.run" }];
  const order = placeAt(rng, real, others, d.pos % 3);
  return {
    ...base(rng, "sorry", lv, index, sc.id),
    objective: `Choose a real sorry from ${N[sc.bumper]}: one that says what happened and offers to make it right`,
    answer: { kind: "choice", correct: "real", options: order },
    objectKind: kindOf(sc.bumper),
    params: { mode: modeOf("sorry"), sc: d.sc, level: lv },
    prompt: { line: `tb.s.sorry.${sc.id}`, text: sc.say },
    a11yDescription: `${sc.a11y} ${N[sc.other]} looks down. Three things ${N[sc.bumper]} could do: ${order.map((o) => (o.id === "run" ? "say sorry and run off" : `say "${o.text}"`)).join("; ")}. Choose the real sorry.`,
  };
}
export function missingExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const sc = SORRIES[d.sc]!;
  const add = sc.missing === "fix" ? { id: "add", text: sc.fix, say: `tb.c.fix.${sc.id}` } : { id: "add", text: `I ${sc.what}.`, say: `tb.c.what.${sc.id}` };
  const order = placeAt(rng, add, [{ id: "blame", text: BLAME, say: "tb.c.blame" }, { id: "whatever", text: WHATEVER, say: "tb.c.whatever" }], d.pos % 3);
  const said = sc.missing === "fix" ? `Sorry I ${sc.what}.` : `Sorry! ${sc.fix}`;
  return {
    ...base(rng, "missing", lv, index, sc.id),
    objective: `Find what ${N[sc.bumper]}'s sorry is missing: ${sc.missing === "fix" ? "a way to make it right" : "saying what happened"}`,
    answer: { kind: "choice", correct: "add", options: order },
    objectKind: kindOf(sc.bumper),
    params: { mode: modeOf("missing"), sc: d.sc, level: lv },
    prompt: { line: `tb.s.missing.${sc.id}`, text: sc.sayMissing },
    a11yDescription: `${sc.a11y} ${N[sc.bumper]} has said: "${said}" Three things ${N[sc.bumper]} could add: ${order.map((o) => `"${o.text}"`).join(", ")}. Choose what the sorry is missing.`,
  };
}

export const LAMPS: readonly Lamp[] = ["try", "ask", "now"];
export const lampOption = (l: Lamp): AnswerOption => ({ id: l, text: LAMP_TEXT[l], art: `lamp~${l}`, say: `tb.c.lamp.${l}` });
/** The situation cards of a Help Signal item (from params c0..c3). */
export function cardsOf(ex: Pick<Exercise, "params">): SignalCard[] {
  const p = ex.params ?? {};
  return [p.c0, p.c1, p.c2, p.c3].filter((x): x is number => x !== undefined && x >= 0).map((i) => CARDS[i]!);
}
export const lampsOf = (ex: Pick<Exercise, "params">): 2 | 3 => ((ex.params?.lamps ?? 2) === 3 ? 3 : 2);
export function sortExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const cards = (d.cards ?? [0, 8]).map((i) => CARDS[i]!);
  const lamps = LAMPS.slice(0, d.lamps ?? 2);
  const items = rng.shuffle(cards);
  const accept: Record<string, readonly string[]> = {};
  const three = lamps.length === 3;
  for (const c of items) if (lampsFor(c.level, three).length > 1) accept[c.id] = lampsFor(c.level, three).slice(1);
  return {
    ...base(rng, "sort", lv, index, items.map((c) => c.id).join("-")),
    objective: lamps.length === 3 ? "Sort problems: try first, ask for help, or tell a trusted grown-up right away when someone is hurt, lost or unsafe" : "Sort small problems: ones a friend can try first, and ones to ask for help with",
    answer: {
      kind: "match",
      pairs: Object.fromEntries(items.map((c) => [c.id, lampsFor(c.level, three)[0]!])),
      ...(Object.keys(accept).length ? { accept } : {}),
      // the picture shows the card's own friend where it draws one (hurt, unkind, stuck up high)
      items: items.map((c) => ({ id: c.id, text: c.text, art: `pic~${c.pic}~${c.friend}`, say: `tb.c.card.${c.id}` })),
      targets: lamps.map(lampOption),
    },
    objectKind: "tb-lamp",
    params: { mode: modeOf("sort"), lamps: lamps.length, level: lv, ...Object.fromEntries(items.map((c, k) => [`c${k}`, CARDS.indexOf(c)])) },
    prompt: { line: lamps.length === 3 ? "tb.prompt.sort3" : "tb.prompt.sort2", text: "Which lamp fits each problem?" },
    a11yDescription: `The lighthouse lamps: ${listWords(lamps.map((l) => `"${LAMP_TEXT[l]}"`))}. Problem cards: ${items.map((c) => c.text).join(" ")} Put each card on a lamp that fits, then press Ready.`,
  };
}

export function anotherExercise(lv: number, rng: Rng, index: number, d: Deal): Gen {
  const sc = ANOTHERS[d.sc]!;
  const [r, s, g] = d.v ?? [0, 0, 0];
  const right = { id: "right", text: ANOTHER_RIGHT[r!]!, art: "pic~tell", say: `tb.c.another.right.${r}` };
  const others = [{ id: "secret", text: ANOTHER_SECRET[s!]!, art: "pic~shh", say: `tb.c.another.secret.${s}` }, { id: "giveup", text: ANOTHER_GIVEUP[g!]!, art: "pic~stop", say: `tb.c.another.giveup.${g}` }];
  const order = placeAt(rng, right, others, d.pos % 3);
  return {
    ...base(rng, "another", lv, index, sc.id),
    objective: `Know that ${N[sc.friend]} can tell another trusted grown-up when the first one can't help`,
    answer: { kind: "choice", correct: "right", options: order },
    objectKind: kindOf(sc.friend),
    params: { mode: modeOf("another"), sc: d.sc, r: r!, s: s!, g: g!, level: lv },
    prompt: { line: `tb.s.another.${sc.id}`, text: sc.say },
    a11yDescription: `${sc.a11y} Three ideas: ${order.map((o) => `"${o.text}"`).join(", ")}. Choose what ${N[sc.friend]} could do.`,
  };
}

// ---------------------------------------------------------------- the generator

export const generateTwoSidesBridge: ExerciseGenerator = (level, rng, index, band) => {
  const lv = clampLevel(level);
  const d = dealOf(lv, index, band);
  switch (d.form) {
    case "name":
      if (d.plank) return nameExercise(PLANK[d.sc]!, lv, rng, index, d.pos, { plank: true });
      return nameExercise((lv < MORE_WORDS_LEVEL ? NAME_FIRST : NAME_MORE)[d.sc]!, lv, rng, index, d.pos);
    case "which": return whichExercise(lv, rng, index, d);
    case "sides": return sidesExercise(ALL_SIDES[d.sc]!, lv, rng, index);
    case "joke": return sidesExercise(JOKES[d.sc]!, lv, rng, index);
    case "help": return helpExercise(HELPS[d.sc]!, lv, rng, index);
    case "listen": return listenExercise(lv, rng, index, d);
    case "ask": return askExercise(lv, rng, index, d);
    case "sorry": return sorryExercise(lv, rng, index, d);
    case "missing": return missingExercise(lv, rng, index, d);
    case "sort": return sortExercise(lv, rng, index, d);
    case "another": return anotherExercise(lv, rng, index, d);
  }
};

// ---------------------------------------------------------------- readers for the boards, hints and tests

export const helpScOf = (ex: Pick<Exercise, "params">): HelpSc => HELPS[ex.params?.sc ?? 0]!;
export const listenScOf = (ex: Pick<Exercise, "params">) => LISTENS[ex.params?.sc ?? 0]!;
export const askScOf = (ex: Pick<Exercise, "params">) => ASKS[ex.params?.sc ?? 0]!;
export const sorryScOf = (ex: Pick<Exercise, "params">) => SORRIES[ex.params?.sc ?? 0]!;
export const anotherScOf = (ex: Pick<Exercise, "params">) => ANOTHERS[ex.params?.sc ?? 0]!;
export const storyOf = (id: string): Story | undefined => STORIES.find((s) => s.id === id);
export const whichOf = (ex: Pick<Exercise, "params">): { friend: FriendId; asked: "proud" | "excited" | "disappointed"; story: Story } => ({
  friend: FRIENDS_ORDER[ex.params?.friend ?? 0]!,
  asked: ASKED[ex.params?.asked ?? 0]!,
  story: STORIES[ex.params?.sc ?? 0]!,
});
export const TUTORIAL_SEED = 20261226;
export { TUTORIAL };
