import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import { KIND_OPTIONS, animalOf, awakeQ, babyOf, isChanger, modeOf, needOf, sceneOf, subjectAnimal, type Animal, type Baby, type Eater, type HomeAnimal, type Need, type Waker } from "./generator";

/**
 * What Hoot (the helper) and Ripple say, per inner game, and the diagnosis of typical wrong answers. Pure: no React,
 * no audio. Every hint line belongs to one inner game and fits what is on the board at that moment.
 *  - explainFor: the idea, the first time each kind of item appears in a round (helper.explainKey)
 *  - hintFor:    a clue after the first miss, chosen from the wrong answer (named misconceptions in the world doc)
 *  - praiseFor:  process praise for what the child actually did
 */

const asMap = (v: AnswerValue | null): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/**
 * Home Sweet Home. The animal whose home went wrong decides the clue; every clue names the NEED the home meets (wet skin,
 * safe underground, dry and high up, dark and damp), against "animals choose homes for fun". The `home` question is
 * about one animal; in `homes` it is the first animal put in a wrong home.
 */
export function missedHomeAnimal(ex: Exercise, value: AnswerValue | null): HomeAnimal {
  const a = ex.answer;
  if (modeOf(ex) === "home") return subjectAnimal(ex) as HomeAnimal;
  if (a.kind !== "match") return "duck";
  const got = asMap(value);
  const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
  return animalOf(wrong.art) as HomeAnimal;
}

/**
 * Who's My Grown-Up? The baby decides the clue. For a tadpole, picking the trout is the named misconception ("it looks
 * like a little fish, so it grows into a fish"); for every baby the clue points at a body part babies and grown-ups
 * share (look-alikes) or at how the baby will change (tadpole, caterpillar).
 */
export type GrownMiss = Baby | "tadpole-fish" | "caterpillar-bug";
export function diagnoseGrown(baby: Baby, picked: Animal | null): GrownMiss {
  if (baby === "tadpole" && picked === "trout") return "tadpole-fish";
  if (baby === "caterpillar" && picked === "beetle") return "caterpillar-bug";
  return baby;
}
export function missedBaby(ex: Exercise, value: AnswerValue | null): { baby: Baby; picked: Animal | null } {
  const a = ex.answer;
  if (modeOf(ex) === "grown") {
    const picked = a.kind === "choice" ? a.options.find((o) => o.id === value)?.art : undefined;
    return { baby: babyOf(ex), picked: picked ? animalOf(picked) : null };
  }
  if (a.kind !== "match") return { baby: "duckling", picked: null };
  const got = asMap(value);
  const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
  const t = got[wrong.id];
  return { baby: animalOf(wrong.art) as Baby, picked: t ? (t as Animal) : null };
}

/**
 * Snack Time, plant: like the tap-every-hat form in Splash Lab, the line fits what is left to do after the miss (right
 * picks stay chosen, the wrong one is greyed out):
 *  ready-<thing> — sunshine and water already picked, plus a cookie or ball: that one is out, so now press Ready
 *  more          — one need picked and nothing wrong: one more to find
 *  <thing>       — a cookie or ball picked (and not both needs): plants don't eat food / a toy doesn't help
 */
export type PlantMiss = "cookie" | "ball" | "ready-cookie" | "ready-ball" | "more";
export function diagnosePlant(ex: Exercise, value: AnswerValue | null): PlantMiss {
  const a = ex.answer;
  if (a.kind !== "set") return "more";
  const picked = Array.isArray(value) ? (value as string[]) : [];
  const wrong = a.options.find((o) => picked.includes(o.id) && !a.correct.includes(o.id));
  if (!wrong) return "more";
  const w = needOf(wrong.art) as Exclude<Need, "sun" | "water">;
  const allNeeds = a.correct.every((c) => picked.includes(c));
  return allNeeds ? `ready-${w}` : w;
}

/** Day or Night: the animal picked (awake) or put on the wrong side (sort) decides the clue. */
export function missedWaker(ex: Exercise, value: AnswerValue | null): Waker {
  const a = ex.answer;
  if (a.kind === "choice") {
    const art = a.options.find((o) => o.id === value)?.art ?? a.options.find((o) => o.id !== a.correct)?.art;
    return animalOf(art) as Waker;
  }
  if (a.kind !== "match") return "owl";
  const got = asMap(value);
  const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
  return animalOf(wrong.art) as Waker;
}

/** Family Roll Call: more than there are (counted one twice), or fewer (one was missed). */
export type RollMiss = "tooMany" | "tooFew";
export const diagnoseRoll = (ex: Exercise, picked: number): RollMiss => (ex.answer.kind === "number" && picked > ex.answer.value ? "tooMany" : "tooFew");

// ---------------------------------------------------------------- helper lines

/**
 * Which kind of item an exercise is: Hoot explains each kind the first time it appears in a round (GameRunner
 * `helper.explainKey`). Babies that change as they grow, and the day question, count as their own kind.
 */
export function innerGameKey(ex: Exercise): string {
  const m = modeOf(ex);
  if (m === "grown") return isChanger(ex) ? "grown-change" : "grown";
  if (m === "awake") return `awake-${awakeQ(ex)}`;
  return m;
}

export function explainFor(ex: Exercise): string {
  switch (modeOf(ex)) {
    case "home":
      return "rh.help.home";
    case "homes":
      return "rh.help.homes";
    case "grown":
      return isChanger(ex) ? "rh.help.grown.change" : "rh.help.grown";
    case "families":
      return "rh.help.families";
    case "snack":
      return "rh.help.snack";
    case "plant":
      return "rh.help.plant";
    case "awake":
      return awakeQ(ex) === "day" ? "rh.help.awake.day" : "rh.help.awake.night";
    case "sort":
      return "rh.help.sort";
    case "kind":
      return "rh.help.kind";
    case "roll":
      return "rh.help.roll";
  }
}

export function hintFor(s: ExerciseState): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (modeOf(ex)) {
    case "home":
    case "homes":
      return `rh.hint.home.${missedHomeAnimal(ex, v)}`;
    case "grown":
    case "families": {
      const m = missedBaby(ex, v);
      return `rh.hint.grown.${diagnoseGrown(m.baby, m.picked)}`;
    }
    case "snack":
      return `rh.hint.snack.${subjectAnimal(ex) as Eater}`;
    case "plant":
      return `rh.hint.plant.${diagnosePlant(ex, v)}`;
    case "awake":
    case "sort":
      return `rh.hint.awake.${missedWaker(ex, v)}`;
    case "kind": {
      const scene = sceneOf(ex);
      const k = KIND_OPTIONS[scene];
      const picked = typeof v === "string" && k.wrong.includes(v) ? v : k.wrong[0];
      return `rh.hint.kind.${scene}.${picked}`;
    }
    case "roll":
      return `rh.hint.roll.${diagnoseRoll(ex, typeof v === "number" ? v : 0)}`;
  }
}

/**
 * Praise only for what the child really did: after the worked model (second miss) the child followed it, so the line
 * says so; Gentle Explorer praises the choice (not "listening to each idea", which a child may have skipped); the roll
 * call praises finding how many (a child may pick the number without tapping every baby).
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "hintStage">): string[] {
  if (st?.hintStage === 2) return ["rh.praise.model"];
  switch (modeOf(ex)) {
    case "home":
      return ["rh.praise.home.1", "rh.praise.home.2"];
    case "homes":
      return ["rh.praise.homes"];
    case "grown":
      return [isChanger(ex) ? "rh.praise.grown.change" : "rh.praise.grown"];
    case "families":
      return ["rh.praise.families"];
    case "snack":
      return ["rh.praise.snack"];
    case "plant":
      return ["rh.praise.plant"];
    case "awake":
      return ["rh.praise.awake"];
    case "sort":
      return ["rh.praise.sort"];
    case "kind":
      return ["rh.praise.kind"];
    case "roll":
      return ["rh.praise.roll"];
  }
}

/** Idle help, per item kind: what to press. */
export function idleFor(ex: Exercise): string | undefined {
  switch (modeOf(ex)) {
    case "homes":
    case "families":
    case "sort":
      return "rh.idle.match";
    case "plant":
      return "rh.idle.plant";
    case "kind":
      return "rh.idle.kind";
    case "roll":
      return "rh.idle.roll";
    default:
      return undefined;
  }
}

/** Steps of the worked example on the board: animals walk home one by one, needs light one by one, babies counted one by one. */
export function alongStepsFor(ex: Exercise): number {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "homes":
    case "families":
    case "sort":
      return a.kind === "match" ? a.items.length : 0;
    case "plant":
      return a.kind === "set" ? a.correct.length : 0;
    case "roll":
      return a.kind === "number" ? a.value : 0;
    default:
      return 0;
  }
}
/**
 * The runner says no count-along numbers itself: the roll call's board says each number as a captioned line (the
 * runner's quick number words are not captioned), for the child's own taps and for the worked model alike.
 */
export const alongSayFor = (_ex: Exercise, _i: number): number | null => null;
/** The captioned line for a number said while counting (core catalogue: "One.", "Two." ...). */
export const numberLine = (n: number): string => `number.${n}`;

