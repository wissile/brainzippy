import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import { ASKS, CARDS, LISTENS, SORRIES, lampsFor, type Feel, type Lamp, type SignalCard } from "./bank";
import { cardsOf, formOf, helpScOf, lampsOf, nameScOf, sidesScOf, whichOf, type Form } from "./generator";

/**
 * What Hoot (helper) and Snug (host) say, chosen per form, and the diagnosis of a miss (J2.5). Pure: no React, no audio.
 *  - innerGameKey: each inner game (and Feeling Words' fourth card, Help Signal's third lamp) is explained the first time
 *  - explainFor:   the idea, before the first item of a form
 *  - hintFor:      after a first miss, a line about THAT pick: it names only the clue that separates it from a fitting card
 *  - modelLines:   after a second miss, the worked model (the clue and the fitting cards), then what to press
 *  - praiseFor:    process praise from what the child just did (the friend, the clue, two feelings at once)
 */
const asString = (v: AnswerValue | null): string => (typeof v === "string" ? v : "");
const asMap = (v: AnswerValue | null): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});

// ---------------------------------------------------------------- explanations

export function innerGameKey(ex: Exercise): string {
  const f = formOf(ex);
  if (f === "name") return nameScOf(ex).set === "more" ? "name4" : "name";
  if (f === "sort") return lampsOf(ex) === 3 ? "sort3" : "sort2";
  return f;
}
export const EXPLAIN: Record<string, string> = {
  name: "tb.help.words", name4: "tb.help.more", which: "tb.help.which", sides: "tb.help.sides", joke: "tb.help.joke", help: "tb.help.kind",
  listen: "tb.help.listen", ask: "tb.help.ask", sorry: "tb.help.sorry", missing: "tb.help.missing", sort2: "tb.help.signal", sort3: "tb.help.now",
  another: "tb.help.another",
};
export const explainFor = (ex: Exercise): string => EXPLAIN[innerGameKey(ex)] ?? "tb.help.words";

// ---------------------------------------------------------------- diagnosis

export const GOOD: readonly Feel[] = ["happy", "proud", "excited"];
const good = (f: string) => (GOOD as readonly string[]).includes(f);
/** The clue line for a fitting feeling (asked as a question, so it never names the answer). */
export const CUE: Partial<Record<Feel, string>> = {
  proud: "tb.hint.cue.done", excited: "tb.hint.cue.soon", disappointed: "tb.hint.cue.missed", frustrated: "tb.hint.cue.again", nervous: "tb.hint.cue.next",
  lonely: "tb.hint.cue.alone", sad: "tb.hint.cue.missed", happy: "tb.hint.up",
};
/**
 * Feeling Words · name: the pick against the drawn clues.
 *  - "lonely" for a friend who is alone and smiling → the lonely rule (alone isn't always lonely)
 *  - a mixed pair (nervous and excited) → what is about to happen
 *  - a feeling on the other side of the face (a smile vs a frown) → the face
 *  - a feeling on the same side → the situation clue of the fitting feeling (done, coming soon, missed, again and again…)
 */
const CUE_LINE = { done: "tb.hint.cue.done", managed: "tb.hint.cue.managed", next: "tb.hint.cue.next", worry: "tb.hint.cue.worry" } as const;
export function nameHint(accepted: readonly Feel[], picked: string, cue?: keyof typeof CUE_LINE): string {
  const right = accepted[0]!;
  if (picked === "lonely" && accepted.includes("happy")) return "tb.hint.lonely";
  if (accepted.length > 1 && accepted.some(good) !== accepted.every(good)) return cue ? CUE_LINE[cue] : "tb.hint.cue.next";
  if (good(picked) !== good(right)) return good(right) ? "tb.hint.up" : "tb.hint.down";
  if (cue) return CUE_LINE[cue];
  return CUE[right] ?? "tb.hint.down";
}

/** The friend whose card didn't fit (two-friend boards), and what was given. */
export function firstWrong(ex: Exercise, v: AnswerValue | null): { item: string; given: string } | null {
  if (ex.answer.kind !== "match") return null;
  const a = ex.answer;
  const given = asMap(v);
  for (const it of a.items) {
    const t = given[it.id];
    if (t === undefined) continue;
    if (t !== a.pairs[it.id] && !a.accept?.[it.id]?.includes(t)) return { item: it.id, given: t };
  }
  return null;
}
/** Help Signal: the first misplaced card in order of safety (a hurt / lost / unsafe card first). */
export function sortMiss(ex: Exercise, v: AnswerValue | null): "now" | "try" | "self" | "reach" | null {
  const given = asMap(v);
  const cards = cardsOf(ex);
  const three = lampsOf(ex) === 3;
  const wrong = (c: SignalCard) => given[c.id] !== undefined && !lampsFor(c.level, three).includes(given[c.id] as Lamp);
  if (cards.some((c) => c.level === "now" && wrong(c))) return "now";
  if (cards.some((c) => c.level !== "now" && wrong(c) && given[c.id] === "now")) return "try";
  if (cards.some((c) => c.level === "try" && wrong(c))) return "self";
  if (cards.some((c) => c.level === "ask" && wrong(c))) return "reach";
  return null;
}

export function hintFor(s: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (formOf(ex)) {
    case "name":
      return nameHint(nameScOf(ex).accepted, asString(v), nameScOf(ex).cue);
    case "which":
      return `tb.hint.which.${whichOf(ex).asked}`;
    case "sides": {
      const sc = sidesScOf(ex);
      const w = firstWrong(ex, v);
      if (!w) return "tb.hint.sides";
      const otherSide = w.item === sc.a.friend ? sc.b : sc.a;
      return (otherSide.accepted as readonly string[]).includes(w.given) ? "tb.hint.sides" : "tb.hint.look";
    }
    case "joke": {
      const sc = sidesScOf(ex);
      const given = asMap(v);
      // impact first: the friend who looks down was given "happy"
      if (given[sc.b.friend] !== undefined && !(sc.b.accepted as readonly string[]).includes(given[sc.b.friend]!)) return "tb.hint.joke";
      return "tb.hint.joke.laugh";
    }
    case "help": {
      const w = firstWrong(ex, v);
      if (w?.given === "stop") return "tb.hint.stop";
      // both bubbles show the same thing: the feeling decides
      return byFeeling(ex) ? "tb.hint.feel" : "tb.hint.wanted";
    }
    case "listen":
      return asString(v) === "over" ? "tb.hint.over" : "tb.hint.away";
    case "ask":
      return asString(v) === "no" ? "tb.hint.dismiss" : "tb.hint.topic";
    case "sorry":
      return asString(v) === "run" ? "tb.hint.sorry.more" : "tb.hint.sorry.but";
    case "missing":
      if (asString(v) === "blame") return "tb.hint.sorry.but";
      // "Whatever." points at the part this sorry is still missing (a fix, or saying what happened)
      return SORRIES[ex.params?.sc ?? 0]!.missing === "what" ? "tb.hint.whatever.what" : "tb.hint.whatever";
    case "sort":
      return `tb.hint.${sortMiss(ex, v) ?? "try"}`;
    case "another":
      return asString(v) === "secret" ? "tb.hint.secret" : "tb.hint.another";
  }
}

// ---------------------------------------------------------------- the worked model

/** What the board says for the worked model (after Snug's "Let's look together."), then what to press. */
/** Both friends' bubbles show the same thing (a finale where the feeling decides what could help). */
export const byFeeling = (ex: Exercise): boolean => {
  const h = helpScOf(ex);
  return h.a.want === h.b.want;
};

export function modelLines(ex: Exercise, last: AnswerValue | null = null): string[] {
  const p = ex.params ?? {};
  switch (formOf(ex)) {
    case "name": {
      const sc = nameScOf(ex);
      return [p.tut ? "tb.m.name.tutorial" : `tb.m.${p.plank ? "plank" : "name"}.${sc.id}`, "tb.model.tap"];
    }
    case "which":
      return [`tb.m.which.${whichOf(ex).story.id}`, "tb.model.tap"];
    case "sides":
    case "joke":
      return [`tb.m.${formOf(ex)}.${sidesScOf(ex).id}`, "tb.model.bring"];
    case "help":
      return [`tb.m.help.${helpScOf(ex).id}`, "tb.model.bring"];
    case "listen":
      return [`tb.m.listen.${listenId(ex)}`, "tb.model.tap"];
    case "ask":
      return [`tb.m.ask.${askId(ex)}.${p.good ?? 0}`, "tb.model.tap"];
    case "sorry":
      return [`tb.m.sorry.${sorryId(ex)}`, "tb.model.tap"];
    case "missing":
      return [`tb.m.missing.${sorryId(ex)}`, "tb.model.tap"];
    case "sort":
      if (!cardsOf(ex).some((c) => c.level === "now")) return ["tb.m.sort.two", "tb.model.sort"];
      // a small problem on the other small-problem lamp: the model explains that rule too (content review M2c)
      const m = sortMiss(ex, last);
      return [...(m === "self" || m === "reach" ? ["tb.m.sort.two"] : []), "tb.m.sort.now", "tb.m.keep", "tb.m.trouble", "tb.model.sort"];
    case "another":
      return ["tb.m.another", "tb.m.trouble", "tb.model.tap"];
  }
}
const listenId = (ex: Exercise) => LISTENS[ex.params?.sc ?? 0]!.id;
const askId = (ex: Exercise) => ASKS[ex.params?.sc ?? 0]!.id;
const sorryId = (ex: Exercise) => SORRIES[ex.params?.sc ?? 0]!.id;

// ---------------------------------------------------------------- idle, praise, story

export function idleFor(ex: Exercise): string {
  const f = formOf(ex);
  if (f === "sort") return "tb.idle.sort";
  if (ex.answer.kind === "match") return "tb.idle.bring";
  return "tb.idle.pick";
}

/** Process praise for what the child did; after a hint, praise for looking again (never ability words). */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "attempts" | "lastAnswer">): string[] {
  if (st && st.attempts > 1) return ["tb.praise.again"];
  switch (formOf(ex)) {
    case "name": {
      const shown = ex.answer.kind === "choice" ? [ex.answer.correct, ...(ex.answer.also ?? [])] : [];
      const picked = asString(st?.lastAnswer ?? null);
      // two fitting feelings on the board: the praise adds the one the child didn't pick ("…and maybe excited too!")
      const other = shown.length > 1 ? shown.find((f) => f !== picked) : undefined;
      return [other ? `tb.praise.mixed.${other}` : "tb.praise.word"];
    }
    case "which": return ["tb.praise.which"];
    case "sides": return ["tb.praise.sides"];
    case "joke": return ["tb.praise.joke"];
    case "help": return ["tb.praise.help"];
    case "listen": return ["tb.praise.listen"];
    case "ask": return ["tb.praise.ask"];
    case "sorry": return ["tb.praise.sorry"];
    case "missing": return ["tb.praise.missing"];
    case "sort": return [cardsOf(ex).some((c) => c.level === "now") ? "tb.praise.now" : "tb.praise.signal"];
    case "another": return ["tb.praise.another"];
  }
}
/** "…and maybe {feeling} too" for each feeling that can be the second of two. */
export const MIXED_OTHERS: readonly Feel[] = ["excited", "nervous", "disappointed", "lonely"];

/** The outro's second line, from the forms solved this round (the most recent kind of skill the round practised). */
export function outroLine(forms: readonly string[]): string {
  const has = (...fs: Form[]) => forms.some((f) => (fs as string[]).includes(f));
  if (has("sort", "another")) return "tb.story.outro2.help";
  if (has("sorry", "missing")) return has("listen", "ask") ? "tb.story.outro2.talk" : "tb.story.outro2.sorry";
  if (has("listen", "ask")) return "tb.story.outro2.listen";
  if (has("sides", "joke", "help")) return "tb.story.outro2.sides";
  return "tb.story.outro2.words";
}

/** For tests: every card id a Help Signal item can show. */
export const CARD_IDS = CARDS.map((c) => c.id);
