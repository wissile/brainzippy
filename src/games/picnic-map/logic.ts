import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import {
  GOES, LANDMARKS, LM_NAME, clothesOf, goOf, goerOf, isDepth, lmOf, modeOf, pathPlan, placeOf, posOf, subjectLandmark, targetPos, viewOfArt, weatherOf,
  type Clothes, type Goer, type Landmark, type Pos, type Weather,
} from "./generator";

/**
 * What Zephy (the helper) and Yonder say, per inner game, and the diagnosis of typical wrong answers. Pure: no React,
 * no audio. Every hint line belongs to one inner game and fits what is on the board at that moment (hint lines carry
 * no variables: the runner passes only numbers to helper lines).
 *  - explainFor: the idea, the first time each kind of item appears in a round (helper.explainKey)
 *  - hintFor:    a clue after the first miss, chosen from the wrong answer (named misconceptions in the world doc)
 *  - praiseFor:  process praise for what the child actually did (a modelled-answer line after the worked model)
 */
const asMap = (v: AnswerValue | null): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});
const asList = (v: AnswerValue | null): string[] => (Array.isArray(v) ? (v as string[]) : []);

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/** Where's the Basket?: the position picked. `put` options are the positions; `which` options carry them in their art. */
export function pickedPos(ex: Exercise, value: AnswerValue | null): Pos | null {
  const a = ex.answer;
  if (a.kind !== "choice" || typeof value !== "string") return null;
  if (modeOf(ex) === "put") return (value as Pos) ?? null;
  const o = a.options.find((x) => x.id === value);
  return o ? posOf(o.art).pos : null;
}
/** The position line: target × what was picked ("behind" picked for "in front of" is the named viewpoint misconception). */
export function positionMiss(ex: Exercise, value: AnswerValue | null): string {
  const target = targetPos(ex);
  const picked = pickedPos(ex, value);
  const fallback: Record<Pos, Pos> = { on: "under", under: "on", next: isDepth(ex) ? "front" : "on", behind: "front", front: "behind" };
  return `${target}.${picked && picked !== target ? picked : fallback[target]}`;
}

/** Bird's-Eye Match: the subject decides the clue; picking its own side view again is the "a top view looks like a side view" idea. */
export type ViewMiss = { lm: Landmark; side: boolean };
export function viewMiss(ex: Exercise, value: AnswerValue | null): ViewMiss {
  const a = ex.answer;
  if (modeOf(ex) === "view" && a.kind === "choice") {
    const o = a.options.find((x) => x.id === value);
    return { lm: subjectLandmark(ex), side: !!o && viewOfArt(o.art) === "ground" };
  }
  if (a.kind !== "match") return { lm: "tree", side: false };
  const got = asMap(value);
  const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
  return { lm: lmOf(wrong.art), side: false };
}

/**
 * Picture Path: a landmark the footprints don't pass ("off"), the order turned round (from the lost thing back to
 * Bobbo, "back"), or another order mix-up ("order").
 */
export type PathMiss = { kind: "off"; lm: Landmark } | { kind: "back" } | { kind: "order" };
export function pathMiss(ex: Exercise, value: AnswerValue | null): PathMiss {
  const a = ex.answer;
  if (a.kind !== "sequence") return { kind: "order" };
  const got = asList(value);
  const stray = got.find((id) => !a.order.includes(id));
  if (stray) return { kind: "off", lm: lmOf(a.pieces.find((p) => p.id === stray)?.art) };
  const rev = [...a.order].reverse();
  if (got.length === rev.length && got.every((id, i) => id === rev[i])) return { kind: "back" };
  return { kind: "order" };
}

/** Land, Water, Sky (go, sort): the thing placed wrong decides the clue. */
export function missedGoer(ex: Exercise, value: AnswerValue | null): Goer {
  const a = ex.answer;
  if (modeOf(ex) === "go") return goerOf(ex);
  if (a.kind !== "match") return "car";
  const got = asMap(value);
  const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
  return goOf(wrong.art);
}

/**
 * Land, Water, Sky · every place (like a tap-every-one form, the line fits what is left after the miss: right picks
 * stay chosen, the wrong one is greyed out):
 *  ready — every right place chosen, plus a wrong one: that one is out now, so press the green button
 *  wrong — a place it can't go (a penguin in the sky: "wings mean sky only")
 *  more  — only right places, but not all of them (a duck in the sky only)
 */
export type PlacesMiss = "ready" | "wrong" | "more";
export function placesMiss(ex: Exercise, value: AnswerValue | null): PlacesMiss {
  const a = ex.answer;
  if (a.kind !== "set") return "more";
  const picked = asList(value);
  const wrong = picked.some((id) => !a.correct.includes(id));
  const all = a.correct.every((c) => picked.includes(c));
  return wrong ? (all ? "ready" : "wrong") : "more";
}

/** Places a "tap every place" answer left out (in the order land, water, sky), e.g. "land-water" for a duck picked in the sky only. */
export function missingPlaces(ex: Exercise, value: AnswerValue | null): string {
  const a = ex.answer;
  if (a.kind !== "set") return "";
  const picked = asList(value);
  return a.options.filter((o) => a.correct.includes(o.id) && !picked.includes(o.id)).map((o) => placeOf(o.art)).sort((x, y) => PLACE_ORDER.indexOf(x) - PLACE_ORDER.indexOf(y)).join("-");
}
const PLACE_ORDER = ["land", "water", "sky"];

/** Weather Wardrobe: the first thing picked that doesn't fit the weather; for the tap-every-one form, ready / more as above. */
export function dressMiss(ex: Exercise, value: AnswerValue | null): { w: Weather; kind: "item"; item: Clothes } | { w: Weather; kind: "ready" | "more" } {
  const a = ex.answer;
  const w = weatherOf(ex);
  if (a.kind === "choice") {
    const o = a.options.find((x) => x.id === value) ?? a.options.find((x) => x.id !== a.correct)!;
    return { w, kind: "item", item: clothesOf(o.art) };
  }
  if (a.kind !== "set") return { w, kind: "more" };
  const picked = asList(value);
  const wrong = a.options.find((o) => picked.includes(o.id) && !a.correct.includes(o.id));
  if (!wrong) return { w, kind: "more" };
  if (a.correct.every((c) => picked.includes(c))) return { w, kind: "ready" };
  return { w, kind: "item", item: clothesOf(wrong.art) };
}

/** Picnic Map: the first thing put by the wrong landmark; the clue is about the landmark it belongs next to. */
export function missedMapLandmark(ex: Exercise, value: AnswerValue | null): Landmark {
  const a = ex.answer;
  if (a.kind !== "match") return "tree";
  const got = asMap(value);
  const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
  const lm = a.pairs[wrong.id] as Landmark;
  return LANDMARKS.includes(lm) ? lm : "tree";
}

// ---------------------------------------------------------------- helper lines

/** Which kind of item an exercise is (Zephy explains each kind the first time it appears in a round). Behind / in front of is its own kind. */
export function innerGameKey(ex: Exercise): string {
  const m = modeOf(ex);
  if (m === "which" && isDepth(ex)) return "which-depth";
  // "next to" arrives with three pictures: its own first-time explanation (level 0 asks only on and under)
  if (m === "which" && ex.answer.kind === "choice" && ex.answer.options.length === 3) return "which-next";
  return m;
}

export function explainFor(ex: Exercise): string {
  const k = innerGameKey(ex);
  return k === "which-next" ? "pm.help.which" : k === "which" ? "pm.help.which.onunder" : `pm.help.${k}`;
}

export function hintFor(s: ExerciseState): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (modeOf(ex)) {
    case "put":
      return `pm.hint.put.${positionMiss(ex, v)}`;
    case "which":
      return `pm.hint.which.${positionMiss(ex, v)}`;
    case "view":
    case "views": {
      const m = viewMiss(ex, v);
      return m.side ? `pm.hint.view.side.${m.lm}` : `pm.hint.view.${m.lm}`;
    }
    case "path": {
      const m = pathMiss(ex, v);
      return m.kind === "off" ? `pm.hint.path.off.${m.lm}` : `pm.hint.path.${m.kind}`;
    }
    case "go":
    case "sort":
      return `pm.hint.go.${missedGoer(ex, v)}`;
    case "places": {
      const m = placesMiss(ex, v);
      // a duck goes everywhere: the line names what is still missing (it can fly; can it swim, too? can it waddle?)
      if (goerOf(ex) === "duck" && m === "more") return `pm.hint.places.duck.more.${missingPlaces(ex, v)}`;
      return `pm.hint.places.${goerOf(ex)}.${m}`;
    }
    case "dress":
    case "wardrobe": {
      const m = dressMiss(ex, v);
      if (m.kind === "item") return `pm.hint.dress.${m.w}.${m.item}`;
      return m.kind === "ready" ? "pm.hint.wardrobe.ready" : `pm.hint.wardrobe.more.${m.w}`;
    }
    case "map":
      return `pm.hint.map.${missedMapLandmark(ex, v)}`;
  }
}

/**
 * Praise only for what the child really did: after the worked model (second miss) the child followed it, so the line
 * says so; otherwise one line per kind, naming the step every child took for that kind.
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "hintStage">): string[] {
  if (st?.hintStage === 2) return ["pm.praise.model"];
  const m = modeOf(ex);
  if (m === "which" && isDepth(ex)) return ["pm.praise.which.depth"];
  if (m === "put") return ["pm.praise.put.1", "pm.praise.put.2"];
  return [`pm.praise.${m}`];
}

/** Idle help, per item kind: what to press. */
export function idleFor(ex: Exercise): string | undefined {
  switch (modeOf(ex)) {
    case "views":
    case "sort":
      return "pm.idle.match";
    case "places":
    case "wardrobe":
      return "pm.idle.set";
    case "path":
      return "pm.idle.path";
    case "map":
      return "pm.idle.map";
    case "put":
      return "pm.idle.put";
    default:
      return undefined;
  }
}

/** Ready-answer kinds (built up first, then the green button) vs one direct pick. */
export const usesReady = (ex: Pick<Exercise, "params">): boolean => {
  const m = modeOf(ex);
  return m === "views" || m === "sort" || m === "places" || m === "wardrobe" || m === "path" || m === "map";
};

/** Steps of the worked example on the board: things carried one by one, places lit one by one, path cards one by one. */
export function alongStepsFor(ex: Exercise): number {
  const a = ex.answer;
  if (a.kind === "match") return a.items.length;
  if (a.kind === "set") return a.correct.length;
  if (a.kind === "sequence") return a.order.length;
  return 0;
}
/** The worked examples here are pictures, not numbers: the runner says no count-along numbers. */
export const alongSayFor = (_ex: Exercise, _i: number): number | null => null;

/** The clue spoken when a Picnic Map thing is tapped (catalogue line "pm.clue" with thing + landmark). */
export function clueVars(ex: Exercise, itemId: string): { thing: string; lm: string } | null {
  const a = ex.answer;
  if (a.kind !== "match") return null;
  const it = a.items.find((x) => x.id === itemId);
  const lm = a.pairs[itemId] as Landmark | undefined;
  if (!it || !lm) return null;
  return { thing: (it.art ?? "").split("~")[1] ?? "ball", lm: LM_NAME[lm] };
}

/** The places a Land/Water/Sky thing can go (for boards' accessible names after a right answer). */
export const placesOfGoer = (g: Goer) => GOES[g];
/** Path helper re-export for boards. */
export { pathPlan, placeOf };
