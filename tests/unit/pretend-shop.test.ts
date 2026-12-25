import { describe, expect, it } from "vitest";
import { VOICE_LINES, renderLine } from "../../src/audio/voiceLines";
import { checkRegistry, getWorld } from "../../src/content";
import { registry } from "../../src/content/registry";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { Answer, AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import { pretendShop, shopTutorial } from "../../src/games/pretend-shop/definition";
import {
  BAND, COINS, COIN_MM, CONFUSABLE, EXTRAS, FRIENDS, FRIEND_NAME, GAME_OF, JAR_SETUPS, NEEDS, PACK_SCENES, PS_LEVELS, PS_MAX_LEVEL, SITUATION, SITUATIONS, TOYS, TUTORIAL_TOY,
  artKind, coinOf, coinScale, extrasFor, friendOf, generatePretendShop, jarChoices, jarOf, kindAt, layoutOf, modeOf, nOf, packExtras, packNeeds, packSceneOf, priceOf,
  situationOf, sortKindsOf, targetCoin, thingOf, toyOf, toyOfEx,
  type InnerGame, type Mode,
} from "../../src/games/pretend-shop/generator";
import {
  alongSayFor, alongStepsFor, countMiss, explainFor, hintFor, idleFor, innerGameKey, jarMiss, meetsJob, modelTapFor, packMiss, payMiss, praiseFor, rightAnswers, sortMiss, usesReady, usesTray,
} from "../../src/games/pretend-shop/logic";
import pack from "../../src/content/packs/pretend-shop";
import { coinGridBox, coinGridCols, countPlacement, gridFor } from "../../src/games/pretend-shop/layout";

type ChoiceA = Extract<Answer, { kind: "choice" }>;
type MatchA = Extract<Answer, { kind: "match" }>;
type NumberA = Extract<Answer, { kind: "number" }>;
const choiceOf = (e: Exercise) => e.answer as ChoiceA;
const matchOf = (e: Exercise) => e.answer as MatchA;
const numOf = (e: Exercise) => e.answer as NumberA;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 3);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= PS_MAX_LEVEL; level++) all.push(...generateBand(pretendShop, level, seed, BAND));
const levelOf = (ex: Exercise) => (ex.tutorial ? 0 : Number(/-l(\d+)n\d+$/.exec(ex.id)![1]));
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byMode = (m: Mode) => all.filter((e) => modeOf(e) === m);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `MISSING ${id}`;
const missWith = (ex: Exercise, value: AnswerValue) => exerciseReducer(initExercise(ex), { type: "SUBMIT", value });
const gamesAt = (l: number) => new Set([...PS_LEVELS[l]!.kinds, "count" as Mode].map((m) => GAME_OF[m]));

/** Typical wrong answers for any item. */
function wrongsFor(ex: Exercise): AnswerValue[] {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "pay") return [nOf(ex) - 1, nOf(ex) + 1].filter((v) => v >= 1 && v <= (ex.params?.purse ?? 0));
  if (a.kind === "number") return (a.choices ?? []).filter((c) => c !== a.value);
  if (a.kind === "choice") return a.options.filter((o) => o.id !== a.correct).map((o) => o.id);
  if (a.kind === "match") {
    const ts = a.targets.map((t) => t.id);
    return [Object.fromEntries(a.items.map((it) => [it.id, ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!]))];
  }
  return [];
}
/** What an item is about (no item content twice in one played round). */
const subjectOf = (ex: Exercise): string => {
  const m = modeOf(ex);
  if (m === "pay") return `toy:${toyOfEx(ex)}`;
  if (m === "buy") return `toy:${toyOfEx(ex)}`;
  if (m === "jar") return `jar:${jarOf(ex).m}-${jarOf(ex).f}`;
  if (m === "need") return `sit:${situationOf(ex)}`;
  if (m === "pack") return `sit:${packSceneOf(ex)}`;
  // counting items are about their count and layout (a friend's purse and Closing Time alike), not the friend
  if (m === "purse" || m === "count") return `count:${nOf(ex)}:${layoutOf(ex)}`;
  return `${m}:${ex.id.replace(/-l\d+n\d+$/, "")}`;
};

describe("Pretend Shop: levels, generator and determinism", () => {
  it("8 levels (maxLevel 7), one authored tutorial at difficulty 1 (a ball with 2 dots) that lints", () => {
    expect(PS_LEVELS).toHaveLength(8);
    expect(pretendShop.progression).toMatchObject({ roundLength: BAND, maxLevel: 7, stepUpAfter: 3, stepDownAtAttempts: 3 });
    expect(pretendShop.exercises.filter((e) => e.tutorial)).toEqual([shopTutorial]);
    expect(shopTutorial.difficulty).toBe(1);
    expect(lintExercise(shopTutorial)).toEqual([]);
    expect(modeOf(shopTutorial)).toBe("pay");
    expect(nOf(shopTutorial)).toBe(2);
    expect(toyOfEx(shopTutorial)).toBe(TUTORIAL_TOY);
    expect(shopTutorial.prompt!.text).toBe("This ball has 2 dots. Put 2 pennies on the counter, then tap Pay!");
    expect(renderLine(shopTutorial.prompt!.line)).toBe(shopTutorial.prompt!.text);
    expect(pack.worlds![0]!.maxLevel).toBe(PS_MAX_LEVEL);
  });

  it("level 0 is Penny Pay at 1–3 and counting (a friend's 2–4 pennies, Closing Time 3–5) only; each level unlocks at most one new inner game, its newest kind first", () => {
    expect([...gamesAt(0)].sort()).toEqual(["closing-time", "penny-pay"]);
    for (const ex of all.filter((e) => levelOf(e) === 0)) {
      expect(["pay", "purse", "count"], ex.id).toContain(modeOf(ex));
      if (modeOf(ex) === "pay") expect(nOf(ex), ex.id).toBeLessThanOrEqual(3);
      else expect(nOf(ex), ex.id).toBeGreaterThanOrEqual(modeOf(ex) === "purse" ? 2 : 5);
      if (modeOf(ex) !== "pay") expect(nOf(ex), ex.id).toBeLessThanOrEqual(modeOf(ex) === "purse" ? 4 : 5);
    }
    const kindsBefore = new Set<string>(all.filter((e) => levelOf(e) === 0).map((e) => innerGameKey(e)));
    for (let l = 1; l <= PS_MAX_LEVEL; l++) {
      const added = [...gamesAt(l)].filter((g) => !gamesAt(l - 1).has(g));
      expect(added.length, `level ${l}`).toBeLessThanOrEqual(1);
      if (added.length) expect(GAME_OF[PS_LEVELS[l]!.kinds[0]!], `level ${l} starts with its new game`).toBe(added[0]);
      // the level's new kind of item (a new inner game or a new form, such as names or four coins) comes first
      // four coins (sort 4 and name 4) are one idea, met in both coin forms at level 6
      const idea = (e: Exercise) => innerGameKey(e).replace(/^(sort|name)4$/, "coins4");
      const keys = new Set(all.filter((e) => levelOf(e) === l).map(idea));
      const fresh = [...keys].filter((k) => !kindsBefore.has(k));
      for (const k of keys) kindsBefore.add(k);
      expect(fresh.length, `level ${l}: ${fresh.join(",")}`).toBeLessThanOrEqual(1);
    }
    for (let l = 5; l <= PS_MAX_LEVEL; l++) expect(gamesAt(l).size, `level ${l}`).toBe(6);
  });

  it(`every generated exercise (8 levels × 50 seeds × ${BAND}) lints, has a declared skill and the ps- prefix, ages 3–5, difficulty = level + 1; Closing Time is last`, () => {
    const problems: string[] = [];
    const skills = new Set(registry.skills.map((s) => s.id));
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!pretendShop.skillIds.includes(ex.skillId) || !skills.has(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (!ex.id.startsWith(`${EXERCISE_PREFIX["pretend-shop"]}-`)) problems.push(`${ex.id}: prefix`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 3 || ex.ages[1] !== 5) problems.push(`${ex.id}: ages`);
      const m = modeOf(ex);
      if (m !== "count" && !PS_LEVELS[levelOf(ex)]!.kinds.includes(m)) problems.push(`${ex.id}: kind not unlocked at its level`);
      if ((indexOf(ex) === BAND - 1) !== (m === "count") || !!ex.closer !== (m === "count")) problems.push(`${ex.id}: closer placement`);
      if (ex.variety !== m) problems.push(`${ex.id}: variety`);
      if (ex.interaction !== "choose") problems.push(`${ex.id}: interaction`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= PS_MAX_LEVEL; level++) for (const ex of buildRound(pretendShop, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= PS_MAX_LEVEL; level++) {
      expect(buildRound(pretendShop, { level, seed: 99 })).toEqual(buildRound(pretendShop, { level, seed: 99 }));
      expect(generatePretendShop(level, createRng(5), 3)).toEqual(generatePretendShop(level, createRng(5), 3));
    }
    expect(buildRound(pretendShop, { level: 1, seed: 1 }).exercises.map((e) => e.id)).not.toEqual(buildRound(pretendShop, { level: 1, seed: 2 }).exercises.map((e) => e.id));
    expect(modeOf(generatePretendShop(99, createRng(1), 0))).toBe(PS_LEVELS[PS_MAX_LEVEL]!.kinds[0]);
    expect(modeOf(generatePretendShop(-3, createRng(1), 0))).toBe(PS_LEVELS[0]!.kinds[0]);
  });

  it("a round never serves more than 4 items of one form (every level, three play patterns); Closing Time is the last item", () => {
    for (const seed of SEEDS.slice(0, 20)) for (let level = 0; level <= PS_MAX_LEVEL; level++) for (const pattern of [1, 2, 3]) {
      const round = buildRound(pretendShop, { level, seed });
      let p = initialProgression(pretendShop.progression, level + 1);
      const played: Exercise[] = [];
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, pretendShop.progression)!;
        // the first time a kind appears in the round, Puff explains it (explainKey)
        if (!played.some((e) => innerGameKey(e) === innerGameKey(ex))) expect(shouldExplain(ex, played.map((e) => e.id), round.exercises, played.length, innerGameKey), ex.id).toBe(true);
        played.push(ex);
        const attempts = pattern === 1 ? 1 : pattern === 2 ? 2 : k % 2 ? 1 : 3;
        p = { ...p, played: [...p.played, ex.id] };
        p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, pretendShop.progression);
      }
      const counts = new Map<string, number>();
      for (const e of played) counts.set(modeOf(e), (counts.get(modeOf(e)) ?? 0) + 1);
      for (const [m, c] of counts) expect(c, `L${level} s${seed} p${pattern} ${m}`).toBeLessThanOrEqual(4);
      expect(modeOf(played.at(-1)!), `L${level} s${seed} p${pattern}`).toBe("count");
      expect(played.slice(0, -1).some((e) => modeOf(e) === "count")).toBe(false);
    }
  });

  it("no subject repeats in a band, and no toy paid for or bought, jar, situation or item repeats in a played round (three play patterns)", () => {
    for (const seed of SEEDS) for (let level = 0; level <= PS_MAX_LEVEL; level++) {
      const band = generateBand(pretendShop, level, seed, BAND);
      const subj = band.map(subjectOf);
      expect(new Set(subj).size, `L${level} s${seed}: ${subj.join(",")}`).toBe(subj.length);
      // every toy on screen in a band (paid for, bought or on a buy shelf) is different
      const toys = band.flatMap((e) => (modeOf(e) === "pay" ? [toyOfEx(e)] : modeOf(e) === "buy" ? choiceOf(e).options.map((o) => toyOf(o.art)) : []));
      expect(new Set(toys).size, `L${level} s${seed} toys`).toBe(toys.length);
      const coinsAsked = band.filter((e) => modeOf(e) === "name").map(targetCoin);
      expect(new Set(coinsAsked).size, `L${level} s${seed} names`).toBe(coinsAsked.length);
    }
    for (const seed of SEEDS) for (let level = 0; level <= PS_MAX_LEVEL; level++) for (const pattern of [1, 2, 3]) {
      const round = buildRound(pretendShop, { level, seed });
      let p = initialProgression(pretendShop.progression, level + 1);
      const played: Exercise[] = [];
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, pretendShop.progression)!;
        played.push(ex);
        const attempts = pattern === 1 ? 1 : pattern === 2 ? 2 : k % 2 ? 1 : 3;
        p = { ...p, played: [...p.played, ex.id] };
        p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, pretendShop.progression);
      }
      // across levels a friend's purse may repeat a count with another friend (only 2–4 exist; within a band never)
      const subj = played.map((e) => (modeOf(e) === "purse" ? `purse:${friendOf(e)}:${nOf(e)}` : subjectOf(e)));
      expect(new Set(subj).size, `L${level} s${seed} p${pattern}: ${subj.join(",")}`).toBe(subj.length);
    }
  });

  it("every level yields ≥ 16 distinct items (a child who steps down never meets a repeat); pools: 16 toys, 12 situations × ≥ 9 extras, the jar setups", () => {
    for (let l = 0; l <= PS_MAX_LEVEL; l++) {
      const content = new Set(all.filter((e) => levelOf(e) === l).map((e) => e.id.replace(/-l\d+n\d+$/, "")));
      expect(content.size, `level ${l}`).toBeGreaterThanOrEqual(16);
    }
    expect(TOYS).toHaveLength(16);
    expect(SITUATIONS).toHaveLength(12);
    expect(EXTRAS).toHaveLength(12);
    for (const s of SITUATIONS) expect(extrasFor(s).length, s).toBeGreaterThanOrEqual(9);
    // review L4/L5: no glitter jar beside the water bottle; no sun hat sold as a toy (it is a need)
    expect(SITUATION.thirsty.excluded).toContain("glitterjar");
    expect(TOYS).not.toContain("sunhat" as never);
    expect(JAR_SETUPS.length).toBe(13);
    for (const s of JAR_SETUPS) expect(s.m - s.f).toBeGreaterThanOrEqual(1);
    for (const s of JAR_SETUPS) expect(s.m - s.f).toBeLessThanOrEqual(4);
  });
});

describe("Pretend Shop: every item has exactly one right answer (the checker)", () => {
  it("every item at every level (50 seeds): the checker finds exactly one right answer, and it is the answer key", () => {
    for (const ex of [shopTutorial, ...all]) {
      const r = rightAnswers(ex);
      const a = ex.answer;
      if (r.picks) {
        expect(r.picks, ex.id).toHaveLength(1);
        if (a.kind === "number") expect(r.picks[0], ex.id).toBe(a.value);
        if (a.kind === "choice") expect(r.picks[0], ex.id).toBe(a.correct);
      } else {
        const m = matchOf(ex);
        for (const it of m.items) expect(r.perItem![it.id], `${ex.id} ${it.id}`).toEqual([m.pairs[it.id]]);
      }
      // the key passes validation; every typical wrong answer fails
      const right: AnswerValue = a.kind === "number" ? a.value : a.kind === "choice" ? a.correct : (a as MatchA).pairs;
      expect(validateAnswer(a, right).correct, ex.id).toBe(true);
      for (const w of wrongsFor(ex)) expect(validateAnswer(a, w).correct, `${ex.id} ${JSON.stringify(w)}`).toBe(false);
    }
  });

  it("every pick-one item has exactly 3 options, all different", () => {
    for (const ex of all) {
      const a = ex.answer;
      if (a.kind === "choice") {
        expect(a.options, ex.id).toHaveLength(3);
        expect(new Set(a.options.map((o) => o.art)).size, ex.id).toBe(3);
      }
      if (a.kind === "number" && a.choices) {
        expect(a.choices, ex.id).toHaveLength(3);
        expect(new Set(a.choices).size, ex.id).toBe(3);
        expect([...a.choices].sort((x, y) => x - y), ex.id).toEqual([...a.choices]);
        expect(Math.min(...a.choices), ex.id).toBeGreaterThanOrEqual(1);
        // review H1: number cards are 1–10, so every card's dots match its numeral
        expect(Math.max(...a.choices), ex.id).toBeLessThanOrEqual(10);
      }
    }
  });

  it("pennies only: no coin above 1¢ in Penny Pay, What Can We Buy? or Closing Time; coins appear only in Coin Sort", () => {
    for (const ex of all) {
      const m = modeOf(ex);
      const a = ex.answer;
      const arts = a.kind === "choice" ? a.options.map((o) => o.art) : a.kind === "match" ? [...a.items, ...a.targets].map((o) => o.art) : [];
      const coins = arts.filter((x) => artKind(x) === "c");
      if (m === "sort" || m === "name") expect(coins.length, ex.id).toBe(arts.length);
      else expect(coins, ex.id).toEqual([]);
      if (m === "pay" || m === "purse" || m === "count") expect(ex.objectKind, ex.id).toBe("penny");
      // review H2: the prompt icon never shows a coin a name item asks for
      if (m === "name") expect(ex.objectKind, ex.id).toBe("coins");
    }
  });

  it("Penny Pay: 1–3 at level 0, 1–5 at levels 1–6, 1–8 at level 7; the purse holds n + 3 (at most 10); no amount more than twice in a band", () => {
    const ranges = [3, 5, 5, 5, 5, 5, 5, 8];
    for (const ex of byMode("pay")) {
      const n = nOf(ex);
      expect(n, ex.id).toBeGreaterThanOrEqual(1);
      expect(n, ex.id).toBeLessThanOrEqual(ranges[levelOf(ex)]!);
      expect(ex.params!.purse, ex.id).toBe(Math.min(10, n + 3));
      expect(ex.poolSize, ex.id).toBe(ex.params!.purse);
    }
    for (const seed of SEEDS) for (let l = 0; l <= PS_MAX_LEVEL; l++) {
      const ns = generateBand(pretendShop, l, seed, BAND).filter((e) => modeOf(e) === "pay").map(nOf);
      for (const n of ns) expect(ns.filter((x) => x === n).length, `L${l} s${seed}`).toBeLessThanOrEqual(2);
    }
    // level 7 reaches the five-frame-plus-extras tags
    expect(byMode("pay").some((e) => levelOf(e) === 7 && nOf(e) >= 6)).toBe(true);
  });

  it("What Can We Buy?: k 2–5, exactly one toy costs ≤ k (exactly k in ≥ 1/3 of items), the other two cost k+1 to k+3, both different", () => {
    let exact = 0;
    const items = byMode("buy");
    for (const ex of items) {
      const k = ex.params!.k!;
      expect(k, ex.id).toBeGreaterThanOrEqual(2);
      expect(k, ex.id).toBeLessThanOrEqual(5);
      const prices = choiceOf(ex).options.map((o) => priceOf(o.art));
      const cheap = prices.filter((p) => p <= k);
      expect(cheap, ex.id).toHaveLength(1);
      if (cheap[0] === k) exact++;
      const dear = prices.filter((p) => p > k);
      expect(new Set(dear).size, ex.id).toBe(2);
      for (const p of dear) expect(p, ex.id).toBeLessThanOrEqual(k + 3);
      expect(new Set(choiceOf(ex).options.map((o) => toyOf(o.art))).size, ex.id).toBe(3);
    }
    expect(exact / items.length).toBeGreaterThanOrEqual(1 / 3);
  });

  it("Coin Sort · name: the confusable coin is always an option (dime for the penny, nickel for the quarter); levels 4–5 ask only the penny or the quarter", () => {
    for (const ex of byMode("name")) {
      const t = targetCoin(ex);
      const coins = choiceOf(ex).options.map((o) => coinOf(o.art));
      expect(coins, ex.id).toContain(CONFUSABLE[t]);
      expect(new Set(coins).size, ex.id).toBe(3);
      if (levelOf(ex) <= 5) expect(["penny", "quarter"], ex.id).toContain(t);
    }
    for (const c of COINS) expect(byMode("name").some((e) => targetCoin(e) === c), c).toBe(true);
    expect(CONFUSABLE.penny).toBe("dime");
    expect(CONFUSABLE.quarter).toBe("nickel");
  });

  it("Coin Sort · sort: penny and quarter only at levels 1–5, all four from level 6; every kind is dealt; slots take many coins (no last-coin giveaway)", () => {
    for (const ex of byMode("sort")) {
      const m = matchOf(ex);
      const kinds = new Set(m.items.map((it) => coinOf(it.art)));
      const slots = m.targets.map((t) => t.id);
      expect(kinds.size, ex.id).toBe(slots.length);
      expect(slots.length, ex.id).toBe(levelOf(ex) >= 6 ? 4 : 2);
      if (levelOf(ex) < 6) expect([...kinds].sort(), ex.id).toEqual(["penny", "quarter"]);
      expect(m.items.length, ex.id).toBeGreaterThan(slots.length);
      expect(m.items.length, ex.id).toBeGreaterThanOrEqual(4);
      expect(m.items.length, ex.id).toBeLessThanOrEqual(8);
      // the till's places are in size order, smallest first
      expect(slots, ex.id).toEqual([...slots].sort((a, b) => COIN_MM[a as keyof typeof COIN_MM] - COIN_MM[b as keyof typeof COIN_MM]));
    }
  });

  it("house coins: real relative sizes (dime < penny < nickel < quarter); a dime at 64 px makes the penny ≈ 68, the nickel ≈ 76 and the quarter ≈ 87 px", () => {
    expect([...COINS].sort((a, b) => COIN_MM[a] - COIN_MM[b])).toEqual(["dime", "penny", "nickel", "quarter"]);
    expect(Math.round(64 * coinScale("penny"))).toBe(68);
    expect(Math.round(64 * coinScale("nickel"))).toBe(76);
    expect(Math.round(64 * coinScale("quarter"))).toBe(87);
  });

  it("Saving Jar: m 3–5 at level 3, 3–6 later; the cards are m − f, f and m (or (m − f) ± 1 when two coincide), always 3 different ones", () => {
    for (const ex of byMode("jar")) {
      const { m, f } = jarOf(ex);
      expect(m, ex.id).toBeLessThanOrEqual(levelOf(ex) === 3 ? 5 : 6);
      expect(f, ex.id).toBeGreaterThanOrEqual(1);
      expect(f, ex.id).toBeLessThan(m);
      expect(numOf(ex).value).toBe(m - f);
      expect(numOf(ex).choices, ex.id).toEqual(jarChoices({ m, f }));
    }
    for (const s of JAR_SETUPS) {
      const c = jarChoices(s);
      expect(c).toHaveLength(3);
      expect(c).toContain(s.m - s.f);
      if (s.f !== s.m - s.f) expect(c).toContain(s.f);
      expect(c).toContain(s.m);
    }
    expect(jarChoices({ m: 4, f: 2 })).toEqual([2, 3, 4]);
  });

  it("Picnic Packing: each situation offers exactly one need; extras that could also do the job are never offered; level 7 sorts 1 need + 3 extras or rain-and-mud (2 needs + 2 extras)", () => {
    for (const ex of byMode("need")) {
      const s = situationOf(ex);
      const things = choiceOf(ex).options.map((o) => thingOf(o.art));
      expect(things.filter((t) => NEEDS.includes(t)), ex.id).toEqual([SITUATION[s].need]);
      for (const t of things) if (t !== SITUATION[s].need) expect(SITUATION[s].excluded, ex.id).not.toContain(t);
    }
    for (const ex of byMode("pack")) {
      const scene = packSceneOf(ex);
      const m = matchOf(ex);
      const things = m.items.map((it) => thingOf(it.art));
      expect(things.filter((t) => m.pairs[m.items[things.indexOf(t)]!.id] === "need").sort(), ex.id).toEqual([...packNeeds(scene)].sort());
      expect(m.items, ex.id).toHaveLength(4);
      for (const t of things) if (!packNeeds(scene).includes(t)) expect(packExtras(scene), ex.id).toContain(t);
      expect(m.targets.map((t) => t.id)).toEqual(["need", "extra"]);
    }
    expect(PACK_SCENES).toContain("rainmud");
    expect(byMode("pack").some((e) => packSceneOf(e) === "rainmud")).toBe(true);
    // the need table: every need is drawn once, needs and extras don't overlap
    expect(new Set(SITUATIONS.map((s) => SITUATION[s].need)).size).toBe(12);
    for (const t of NEEDS) expect(EXTRAS).not.toContain(t);
    for (const s of SITUATIONS) expect(meetsJob(s)[0]).toBe(SITUATION[s].need);
  });

  it("Closing Time: 5 in a row (levels 0–1), 5–7 in a row (2–4), 5–10 in two rows (5–6), 5–10 scattered (7); a friend's purse 2–4", () => {
    for (const ex of byMode("count")) {
      const l = levelOf(ex);
      const n = nOf(ex);
      const [lo, hi, lay] = l <= 1 ? [5, 5, "row"] : l <= 4 ? [5, 7, "row"] : l <= 6 ? [5, 10, "rows"] : [5, 10, "scatter"];
      expect(n, ex.id).toBeGreaterThanOrEqual(lo as number);
      expect(n, ex.id).toBeLessThanOrEqual(hi as number);
      expect(layoutOf(ex), ex.id).toBe(lay);
    }
    for (const ex of byMode("purse")) expect(levelOf(ex)).toBeLessThanOrEqual(1);
    // review M3/M4: two or three purse items a band, and Closing Time never repeats a purse's count
    for (const seed of SEEDS) for (const l of [0, 1]) {
      const band = generateBand(pretendShop, l, seed, BAND);
      const purses = band.filter((e) => modeOf(e) === "purse").map(nOf);
      expect(purses.length, `L${l}`).toBeLessThanOrEqual(3);
      expect(new Set(purses).size, `L${l} s${seed}`).toBe(purses.length);
      expect(purses, `L${l} s${seed}`).not.toContain(nOf(band.find((e) => modeOf(e) === "count")!));
      expect(band.filter((e) => modeOf(e) === "sort").length, `L${l}`).toBeLessThanOrEqual(3);
    }
  });
});

describe("Pretend Shop: diagnosed hints, explanations and praise", () => {
  it("Penny Pay: fewer → 'some dots have no penny yet'; more → 'more pennies than dots'", () => {
    for (const ex of byMode("pay").slice(0, 300)) {
      const n = nOf(ex);
      if (n > 1) expect(hintFor(missWith(ex, n - 1))).toBe("ps.hint.fewer");
      expect(hintFor(missWith(ex, n + 1))).toBe("ps.hint.more");
      expect(payMiss(ex, n + 2)).toBe("more");
    }
    expect(text("ps.hint.fewer")).toBe("Some dots have no penny yet. One penny for each dot!");
    expect(text("ps.hint.more")).toBe("That's more pennies than dots. One penny for each dot, then stop!");
  });

  it("Saving Jar: f → count the empty spaces; m → that's every space; otherwise touch each empty space", () => {
    for (const ex of byMode("jar")) {
      const { m, f } = jarOf(ex);
      for (const c of numOf(ex).choices!) {
        if (c === m - f) continue;
        const want = c === f ? "full" : c === m ? "all" : "touch";
        expect(jarMiss(ex, c), ex.id).toBe(want);
        expect(hintFor(missWith(ex, c))).toBe(`ps.hint.${want}`);
      }
    }
  });

  it("counting: not every penny touched → touch each once; every penny touched → the last number tells how many (the board passes the touches)", () => {
    for (const ex of [...byMode("count"), ...byMode("purse")].slice(0, 300)) {
      const w = numOf(ex).choices!.find((c) => c !== nOf(ex))!;
      const s = missWith(ex, w);
      const m = modeOf(ex);
      expect(hintFor(s, 0)).toBe(`ps.hint.${m}.touch`);
      expect(hintFor(s, nOf(ex) - 1)).toBe(`ps.hint.${m}.touch`);
      expect(hintFor(s, nOf(ex))).toBe(`ps.hint.${m}.last`);
      expect(countMiss(ex, undefined)).toBe("touch");
    }
  });

  it("coins: a name miss gets the line for the asked coin and the coin picked (it describes the picked coin's look and names only the asked coin); a sort miss the line for the first coin put in another coin's place (two-coin lines name only the penny and the quarter)", () => {
    for (const ex of byMode("name")) for (const w of wrongsFor(ex)) {
      const picked = coinOf(choiceOf(ex).options.find((o) => o.id === w)!.art);
      expect(hintFor(missWith(ex, w))).toBe(`ps.hint.name.${targetCoin(ex)}.${picked}`);
    }
    for (const t of COINS) for (const p of COINS) {
      if (t === p) continue;
      const line = text(`ps.hint.name.${t}.${p}`);
      expect(line, `${t}.${p}`).toMatch(new RegExp(`The ${t}`));
      for (const o of COINS.filter((c) => c !== t)) expect(line, `${t}.${p} names ${o}`).not.toMatch(new RegExp(`\\b${o}`));
    }
    for (const ex of byMode("sort").slice(0, 300)) {
      const m = matchOf(ex);
      const first = m.items[0]!;
      const other = m.targets.find((t) => t.id !== m.pairs[first.id])!.id;
      const value = Object.fromEntries(m.items.map((it, i) => [it.id, i === 0 ? other : m.pairs[it.id]!]));
      expect(sortMiss(ex, value)).toBe(coinOf(first.art));
      expect(hintFor(missWith(ex, value))).toBe(`ps.hint.sort${sortKindsOf(ex)}.${coinOf(first.art)}`);
    }
    for (const c of ["penny", "quarter"]) expect(text(`ps.hint.sort2.${c}`)).not.toMatch(/nickel|dime/);
    // review M7: the penny is copper-colored (it is copper-plated zinc), not "the only copper coin"
    expect(text("ps.hint.sort4.penny")).toMatch(/only copper-colored coin/);
  });

  it("buying and needs: a dearer toy → 'more dots than pennies'; a fun extra → that situation's line, which never calls an extra bad; pack misses name the bag", () => {
    for (const ex of byMode("buy").slice(0, 100)) for (const w of wrongsFor(ex)) expect(hintFor(missWith(ex, w))).toBe("ps.hint.enough");
    for (const ex of byMode("need")) for (const w of wrongsFor(ex)) expect(hintFor(missWith(ex, w))).toBe(`ps.hint.need.${situationOf(ex)}`);
    for (const s of SITUATIONS) expect(text(`ps.hint.need.${s}`)).toMatch(/fun extras are nice/);
    for (const ex of byMode("pack")) {
      const m = matchOf(ex);
      const needId = m.items.find((it) => m.pairs[it.id] === "need")!.id;
      const extraId = m.items.find((it) => m.pairs[it.id] === "extra")!.id;
      const needWrong = { ...m.pairs, [needId]: "extra" };
      const extraWrong = { ...m.pairs, [extraId]: "need" };
      expect(packMiss(ex, needWrong)).toBe("need");
      expect(hintFor(missWith(ex, needWrong))).toBe(`ps.hint.pack.need.${packSceneOf(ex)}`);
      expect(hintFor(missWith(ex, extraWrong))).toBe("ps.hint.pack.extra");
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("ps.")) expect(line.text.toLowerCase(), id).not.toMatch(/\bbad\b|naughty|silly|greedy|spoil|waste/);
  });

  it("every hint line exists and belongs to one inner game only; no hint ever says 'wrong'", () => {
    const owner = new Map<string, InnerGame>();
    for (const ex of all) {
      for (const w of wrongsFor(ex)) {
        for (const touched of [0, 99]) {
          const line = hintFor(missWith(ex, w), touched);
          expect(VOICE_LINES[line], `${ex.id} → ${line}`).toBeDefined();
          const g = GAME_OF[modeOf(ex)];
          if (owner.has(line)) expect(owner.get(line), line).toBe(g);
          owner.set(line, g);
        }
      }
    }
    expect(owner.size).toBeGreaterThan(40);
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("ps.")) expect(line.text, id).not.toMatch(/\bwrong\b|\bno!|\boops\b|mistake/i);
  });

  it("explanations, idle lines, model lines and praise exist for every kind; praise never names ability or speed", () => {
    for (const ex of all) {
      expect(VOICE_LINES[explainFor(ex)], explainFor(ex)).toBeDefined();
      expect(VOICE_LINES[idleFor(ex)], idleFor(ex)).toBeDefined();
      expect(VOICE_LINES[modelTapFor(ex)], modelTapFor(ex)).toBeDefined();
      for (const p of praiseFor(ex)) expect(VOICE_LINES[p], p).toBeDefined();
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("ps.praise.")) expect(line.text.toLowerCase(), id).not.toMatch(/smart|clever|genius|brilliant|fast|quick|speedy|good girl|good boy/);
    expect(innerGameKey(byMode("sort").find((e) => sortKindsOf(e) === 4)!)).toBe("sort4");
    expect(explainFor(byMode("sort").find((e) => sortKindsOf(e) === 2)!)).toBe("ps.help.coins");
    expect(explainFor(byMode("name").find((e) => sortKindsOf(e) === 2)!)).toBe("ps.help.name");
    expect(text("ps.help.name")).not.toMatch(/nickel|dime/);
    for (const id of ["ps.check", "ps.hint.show", "ps.hint.payTap", "ps.hint.readyTap", "ps.hint.cardTap", "ps.hint.yourTurn", "ps.retry", "ps.idle"]) expect(VOICE_LINES[id], id).toBeDefined();
  });

  it("praise uses the round's state: the dots and pennies, the count, the empty spaces, the coins sorted, just enough vs some left over, the coin named, the situation's job; after the model, following it", () => {
    for (const ex of all) {
      for (const id of praiseFor(ex)) {
        const vary = VOICE_LINES[id]!.vary;
        // the runner passes the item's params and the number answer: every variant the item needs is rendered
        if (vary?.n) expect(vary.n, `${ex.id} ${id}`).toContain(ex.answer.kind === "number" ? ex.answer.value : nOf(ex));
      }
    }
    for (const ex of byMode("pay")) expect(praiseFor(ex)).toEqual([nOf(ex) === 1 ? "ps.praise.pay.one" : "ps.praise.pay"]);
    for (const ex of byMode("pack")) expect(praiseFor(ex)).toEqual([`ps.praise.pack.${packSceneOf(ex)}`]);
    expect(renderLine("ps.praise.pay", { n: 4 })).toBe("4 dots, 4 pennies: one penny for each dot!");
    expect(renderLine("ps.praise.save", { n: 3 })).toMatch(/^3 empty spaces, so 3 more days/);
    for (const ex of byMode("buy")) expect(praiseFor(ex)).toEqual([ex.params!.price === ex.params!.k ? "ps.praise.enough.exact" : "ps.praise.enough.left"]);
    for (const ex of byMode("name")) expect(praiseFor(ex)).toEqual([`ps.praise.name.${targetCoin(ex)}`]);
    for (const ex of byMode("need")) expect(praiseFor(ex)).toEqual([`ps.praise.need.${situationOf(ex)}`]);
    for (const ex of all.slice(0, 1500)) {
      expect(praiseFor(ex, { hintStage: 2 })).toEqual(["ps.praise.model"]);
      expect(praiseFor(ex, { hintStage: 1 })).not.toContain("ps.praise.model");
    }
    expect(text("ps.praise.model")).toBe("You watched Puff show you, then you did it yourself!");
  });

  it("prompt variants cover every value the generator uses; prompts say what the screen shows; US English", () => {
    for (const ex of [shopTutorial, ...all]) {
      const line = VOICE_LINES[ex.prompt!.line];
      expect(line, ex.prompt!.line).toBeDefined();
      expect(renderLine(ex.prompt!.line, ex.prompt!.vars ?? {}), ex.id).toBe(ex.prompt!.text);
      const vary = line!.vary;
      if (!vary) continue;
      for (const [k, values] of Object.entries(vary)) expect(values, `${ex.id} ${k}`).toContain(ex.prompt!.vars![k]);
    }
    for (const ex of byMode("buy")) expect(ex.prompt!.text).toContain(FRIEND_NAME[friendOf(ex)]);
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("ps.")) expect(line.text, id).not.toMatch(/colour|favourite|nappy|plaster|torch|jumper|wellies|cosy|grey|\btill\b/i);
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("ps.")) expect(line.text, id).not.toMatch(/press Ready|tap Ready/i);
    for (const f of FRIENDS) expect(VOICE_LINES["ps.prompt.buy"]!.vary!.friend).toContain(FRIEND_NAME[f]);
  });

  it("worked examples: Puff places one penny per dot, counts each penny or empty jar space aloud, carries each coin or thing; one-picks glow", () => {
    for (const ex of all.slice(0, 2000)) {
      const m = modeOf(ex);
      const n = alongStepsFor(ex);
      if (m === "pay" || m === "purse" || m === "count") expect(n).toBe(nOf(ex));
      else if (m === "jar") expect(n).toBe(jarOf(ex).m - jarOf(ex).f);
      else if (ex.answer.kind === "match") expect(n).toBe(ex.answer.items.length);
      else expect(n).toBe(0);
      expect(alongSayFor(ex, 0)).toBe(m === "pay" || m === "purse" || m === "count" || m === "jar" ? 1 : null);
      expect(usesReady(ex)).toBe(ex.answer.kind === "match");
      expect(usesTray(ex)).toBe(ex.answer.kind === "match" || m === "pay");
    }
  });
});

describe("Pretend Shop: the hint ladder through the real reducer", () => {
  it("Penny Pay (a number with no cards): miss 1 is diagnosed, miss 2 models n; the child still presses Pay", () => {
    const ex = byMode("pay").find((e) => nOf(e) >= 2)!;
    let s = submit(initExercise(ex), nOf(ex) + 1);
    expect(s.hintStage).toBe(1);
    expect(s.phase).toBe("answering");
    s = submit(s, nOf(ex) - 1);
    expect(s.hintStage).toBe(2);
    expect(s.model).toBe(nOf(ex));
    s = submit(s, nOf(ex));
    expect(s.phase).toBe("solved");
  });

  it("number cards and one-picks: miss 1 greys the wrong pick, miss 2 models the answer", () => {
    for (const m of ["jar", "count", "purse", "buy", "name", "need"] as Mode[]) {
      const ex = byMode(m)[0]!;
      const [w1, w2] = wrongsFor(ex) as (string | number)[];
      let s = submit(initExercise(ex), w1!);
      expect(s.hintStage, m).toBe(1);
      expect(s.eliminated, m).toEqual([w1]);
      s = submit(s, w2!);
      expect(s.hintStage, m).toBe(2);
      const key = ex.answer.kind === "number" ? ex.answer.value : choiceOf(ex).correct;
      expect(s.model, m).toBe(key);
    }
  });

  it("sorts: a wrong answer marks parts (right coins stay); miss 2 reaches the model", () => {
    for (const m of ["sort", "pack"] as Mode[]) {
      const ex = byMode(m)[0]!;
      const w = wrongsFor(ex)[0]!;
      let s = submit(initExercise(ex), w);
      expect(s.hintStage, m).toBe(1);
      expect(s.check?.parts, m).toBeDefined();
      s = submit(s, w);
      expect(s.model, m).not.toBeNull();
      expect(validateAnswer(ex.answer, s.model!).correct, m).toBe(true);
    }
  });
});

describe("Pretend Shop: registry, pack and daily plan", () => {
  it("the pack declares the topics money.spend and money.save and four skills (ages per §J5); no prerequisites; the world lists every skill", () => {
    const w = getWorld("pretend-shop")!;
    expect(w).toBeDefined();
    expect([...w.skills].sort()).toEqual([...pretendShop.skillIds].sort());
    expect(pack.topics!.map((t) => t.id).sort()).toEqual(["money.save", "money.spend"]);
    const ages = Object.fromEntries(pack.skills!.map((s) => [s.id, s.ages]));
    expect(ages).toEqual({ "money.coins.identify": [3, 6], "money.coins.exchange": [3, 6], "money.save.wait": [3, 6], "money.spend.needs-wants": [4, 9] });
    const topic = Object.fromEntries(pack.skills!.map((s) => [s.id, s.topic]));
    expect(topic).toEqual({ "money.coins.identify": "money.coins", "money.coins.exchange": "money.spend", "money.save.wait": "money.save", "money.spend.needs-wants": "money.spend" });
    for (const id of w.skills) {
      const s = registry.skills.find((x) => x.id === id);
      expect(s, id).toBeDefined();
      expect(s!.prerequisites, id).toEqual([]);
    }
    expect(w.characters).toEqual(["budge", "puff", "bobbo", "zuzu", "gloop", "hoot", "rumble"]);
    expect(w.subject).toBe("money");
    expect(w.ages).toEqual([3, 5]);
  });

  it("the parent card: the choking-hazard note, the penny's status, the suggestion, 'game numbers'; no efficacy claims", () => {
    const w = getWorld("pretend-shop")!;
    expect(w.parentDescription).toMatch(/choking hazard/);
    expect(w.parentDescription).toMatch(/American Academy of Pediatrics/);
    expect(w.parentDescription).toMatch(/last circulating penny in November 2025/);
    expect(w.parentDescription).toMatch(/legal tender/);
    expect(w.parentDescription).toMatch(/size, color and edge/);
    expect(w.parentDescription).toMatch(/Game numbers/);
    expect(w.parentDescription).not.toMatch(/proven|guarantee|scientifically/i);
  });

  it("a brand-new child aged 3–5 can be planned into this world on day one (it is never locked)", () => {
    for (const band of [[3, 5], [4, 6]] as const) {
      const input: PlanInput = { day: "2026-12-25", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("pretend-shop");
    }
  });

  it("checkRegistry only reports the expected library-age gap (money is 7–14 until the main agent widens it to 3–14)", () => {
    const problems = checkRegistry().filter((p) => p.includes("pretend-shop") || /money\.(spend|save)/.test(p));
    for (const p of problems) expect(p).toMatch(/world pretend-shop: ages 3–5 must sit inside library money ages 7–14/);
  });

  it("art keys resolve: every toy, coin and thing dealt is in its table; every option the child can hear has a name line", () => {
    for (const ex of all) {
      const a = ex.answer;
      const opts = a.kind === "choice" ? a.options : a.kind === "match" ? [...a.items, ...a.targets] : [];
      for (const o of opts) if (o.say) expect(VOICE_LINES[o.say], `${ex.id} ${o.say}`).toBeDefined();
      if (a.kind === "choice" || modeOf(ex) === "pack") for (const o of opts) expect(o.say, `${ex.id} ${o.id} has no spoken name`).toBeDefined();
    }
    for (const t of TOYS) expect(VOICE_LINES[`ps.name.${t}`], t).toBeDefined();
    for (const t of [...NEEDS, ...EXTRAS]) expect(VOICE_LINES[`ps.name.${t}`], t).toBeDefined();
    for (const c of COINS) expect(text(`ps.look.${c}`), c).not.toMatch(new RegExp(c));
  });
});

describe("Pretend Shop: layout maths (QA H1–H3, L1, M3)", () => {
  it("gridFor: the 10-penny purse plus Pay (two cells) fits at 64 px in the purse box of an 863×360 phone on its side; a narrow phone gets 4 × 3, not 5 × 2 spilling off the side", () => {
    // purse box at 863×360 ≈ 340 × 217 px inside its border (board 678 × 225; purse column ≥ 296 px), 4 px gaps
    const g = gridFor(12, 330, 207, 92, 4);
    expect(g.cell).toBeGreaterThanOrEqual(64);
    expect(g.cols * g.cell + (g.cols - 1) * 4).toBeLessThanOrEqual(330);
    expect(Math.ceil(12 / g.cols) * g.cell + (Math.ceil(12 / g.cols) - 1) * 4).toBeLessThanOrEqual(207 + 1);
    const narrow = gridFor(10, 306, 236, 92, 6);
    expect(narrow.cols).toBeLessThanOrEqual(4);
    expect(narrow.cell).toBeGreaterThanOrEqual(64);
  });

  it("coinGridCols: six coins (even three quarters) fit the bench of an 863×360 phone at their real sizes with a 64 px dime", () => {
    const px = (c: "penny" | "nickel" | "dime" | "quarter") => Math.round(64 * coinScale(c));
    for (const coins of [["quarter", "quarter", "quarter", "nickel", "penny", "dime"], ["dime", "penny", "dime", "nickel", "nickel", "quarter"], ["quarter", "nickel", "quarter", "nickel", "penny", "dime"]] as const) {
      const sizes = coins.map(px);
      const { cols, fits } = coinGridCols(sizes, 300, 195, 8);
      expect(fits, coins.join(",")).toBe(true);
      const box = coinGridBox(sizes, cols, 8);
      expect(box.w).toBeLessThanOrEqual(300);
      expect(box.h).toBeLessThanOrEqual(195);
    }
  });

  it("countPlacement: pennies never overlap (circles, 2 px slack), stay in the field, are ≥ 64 px and come in reading order, at every field size the six viewports give", () => {
    const fields: [number, number][] = [[454, 199], [440, 150], [316, 260], [300, 200], [340, 300], [520, 420], [780, 600], [380, 230]];
    for (const [w, h] of fields) for (const kind of ["row", "rows", "scatter"] as const) for (let n = 2; n <= 10; n++) for (const seed of [1, 7, 99, 12345]) {
      const p = countPlacement(n, kind, w, h, seed);
      const tag = `${kind} n${n} ${w}×${h} s${seed}`;
      expect(p.spots, tag).toHaveLength(n);
      expect(p.size, tag).toBeGreaterThanOrEqual(64);
      for (let i = 0; i < n; i++) {
        const a = p.spots[i]!;
        expect(a.x - p.size / 2, tag).toBeGreaterThanOrEqual(-0.5);
        expect(a.x + p.size / 2, tag).toBeLessThanOrEqual(w + 0.5);
        expect(a.y - p.size / 2, tag).toBeGreaterThanOrEqual(-0.5);
        expect(a.y + p.size / 2, tag).toBeLessThanOrEqual(h + 0.5);
        for (let j = i + 1; j < n; j++) {
          const b = p.spots[j]!;
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${tag} ${i}/${j}`).toBeGreaterThanOrEqual(p.size + 2);
        }
        // reading order: row by row, left to right (cell indices increase)
        if (i > 0) expect(p.cells[i]!, tag).toBeGreaterThan(p.cells[i - 1]!);
      }
    }
  });
});
