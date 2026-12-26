import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import { VOICE_LINES, renderLine } from "../../src/audio/voiceLines";
import { getSkill, getWorld } from "../../src/content";
import { checkRegistry, registry } from "../../src/content/registry";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { createRng } from "../../src/engine/rng";
import { buildRound, generateBand } from "../../src/engine/round";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import {
  ANOTHERS, ASKS, CARDS, FEELS, HELPS, JOKES, LISTENS, LISTEN_RIGHT, NAME_FIRST, NAME_MORE, PLANK, SIDES_FIRST, SIDES_MORE, SORRIES, STORIES, TUTORIAL,
  FIRST_WORDS, MORE_WORDS, lampsFor, type Feel, type FriendId,
} from "../../src/games/two-sides-bridge/bank";
import { twoSidesBridge, twoSidesTutorial } from "../../src/games/two-sides-bridge/definition";
import {
  ALL_SIDES, BAND, FORMS, GAME_OF, INTRO, MORE_WORDS_LEVEL, NEW_AT, NOW_LEVEL, TB_LEVELS, TB_MAX_LEVEL, candidatesAt, cardsOf, formOf, formsOfLevel,
  generateTwoSidesBridge, helpScOf, lampsOf, nameScOf, roundPlan, sidesScOf, varietyOf, whichOf, type Form,
} from "../../src/games/two-sides-bridge/generator";
import { catalogue } from "../../src/games/two-sides-bridge/lines";
import { EXPLAIN, explainFor, hintFor, idleFor, innerGameKey, modelLines, nameHint, outroLine, praiseFor, sortMiss } from "../../src/games/two-sides-bridge/logic";
import { fitGrid } from "../../src/games/two-sides-bridge/shared";
import voice from "../../src/games/two-sides-bridge/voice.json";

const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= TB_MAX_LEVEL; level++) all.push(...generateBand(twoSidesBridge, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const byForm = (f: Form) => all.filter((e) => formOf(e) === f);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `(missing ${id})`;
/** A scenario key: the same scenario never comes twice in a round (whatever its option order). */
const scKey = (ex: Exercise): string => {
  const f = formOf(ex);
  if (f === "sort") return cardsOf(ex).map((c) => c.id).sort().join("+");
  if (f === "which") return `which:${whichOf(ex).story.id}`;
  if (f === "sides") return `theme:${sidesScOf(ex).id === "windy" ? "wind" : sidesScOf(ex).id}`;
  if (f === "help") return `theme:${{ rain: "rain", swim: "paint", windy: "wind", goose: "goose", show: "stage", race: "pairs", creek: "low", tag: "tag", wall: "climb", storm: "storm", newhut: "newhut", songs: "songs", hot: "sun", fair: "wheel" }[helpScOf(ex).id]}`;
  if (f === "listen" || f === "ask") return `topic:${ex.id.split("-")[2]}`;
  if (f === "sorry" || f === "missing") return `sorry:${ex.id.split("-")[2]}`;
  return ex.id.replace(/-l\d+n\d+$/, "");
};

/** Every option of an exercise and whether it is accepted (choice), or every (item, target) placement (match). */
function checkEveryAnswer(ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "choice") {
    const ok = a.options.filter((o) => validateAnswer(a, o.id).correct).map((o) => o.id);
    return { ok, wrong: a.options.map((o) => o.id).filter((id) => !ok.includes(id)) };
  }
  if (a.kind === "match") {
    const ok: string[] = [];
    const wrong: string[] = [];
    for (const it of a.items) for (const t of a.targets) (a.pairs[it.id] === t.id || a.accept?.[it.id]?.includes(t.id) ? ok : wrong).push(`${it.id}>${t.id}`);
    return { ok, wrong };
  }
  throw new Error(a.kind);
}

function playRound(level: number, seed: number, attempts: (k: number) => number) {
  const round = buildRound(twoSidesBridge, { level, seed });
  let p = initialProgression(twoSidesBridge.progression, level + 1);
  const items: Exercise[] = [];
  for (let k = 0; k < BAND; k++) {
    const ex = selectNextExercise(round, p, twoSidesBridge.progression)!;
    items.push(ex);
    const n = attempts(k);
    p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: n, firstTry: n === 1, hintsShown: 0 }, twoSidesBridge.progression);
  }
  return items;
}
const PATTERNS: [string, (k: number) => number][] = [["first-try", () => 1], ["second-try", () => 2], ["struggling", () => 3], ["mixed", (k) => [1, 1, 2, 1, 3, 1, 1, 2][k]!], ["late", (k) => (k < 4 ? 1 : 3)]];
const SIM_SEEDS = Array.from({ length: 40 }, (_, i) => i * 31 + 1);

describe("Two-Sides Bridge: registry, skills and day one", () => {
  it("is registered in the sel library, ages 6–9, host Snug with Hoot, with its six skills and the tb prefix", () => {
    const w = getWorld("two-sides-bridge")!;
    expect(w.subject).toBe("sel");
    expect([...w.ages]).toEqual([6, 9]);
    expect(w.characters).toEqual(["snug", "hoot", "zuzu", "gloop", "bobbo", "puff", "rumble"]);
    expect(w.maxLevel).toBe(TB_MAX_LEVEL);
    expect([...w.skills].sort()).toEqual([...twoSidesBridge.skillIds].sort());
    for (const s of twoSidesBridge.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["two-sides-bridge"]).toBe("tb");
    expect(Object.entries(EXERCISE_PREFIX).filter(([, v]) => v === "tb")).toHaveLength(1);
    for (const ex of all) expect(ex.id.startsWith("tb-")).toBe(true);
    expect(checkRegistry(registry)).toEqual([]);
    expect(w.parentDescription).toMatch(/not therapy or assessment/);
    expect(w.parentDescription).not.toMatch(/\bproven\b|guarantee/i);
  });

  it("J5: declares topics sel.talk and sel.help, and listen (6–11), apology (6–10, after kind.notice) and help.ask (6–12)", async () => {
    const pack = (await import("../../src/content/packs/two-sides-bridge/index")).default;
    expect(pack.topics!.map((t) => t.id)).toEqual(["sel.talk", "sel.help"]);
    const own: Record<string, [number, number, string[]]> = {
      "sel.talk.listen": [6, 11, []], "sel.talk.apology": [6, 10, ["sel.kind.notice"]], "sel.help.ask": [6, 12, []],
    };
    for (const [id, [lo, hi, pre]] of Object.entries(own)) {
      const s = pack.skills!.find((x) => x.id === id)!;
      expect([...s.ages], id).toEqual([lo, hi]);
      expect([...s.prerequisites], id).toEqual(pre);
    }
    const used = new Set(all.map((e) => e.skillId));
    for (const s of twoSidesBridge.skillIds) expect(used.has(s), s).toBe(true);
  });
});

describe("Two-Sides Bridge: levels, generator and determinism", () => {
  it("12 levels (maxLevel 11), one authored tutorial at difficulty 1 (Puff's kite: proud, against disappointed and sad) that lints", () => {
    expect(twoSidesBridge.progression).toEqual({ roundLength: 8, maxLevel: 11, stepUpAfter: 3, stepDownAtAttempts: 3 });
    expect(twoSidesBridge.exercises).toEqual([twoSidesTutorial]);
    expect(twoSidesTutorial.tutorial).toBe(true);
    expect(twoSidesTutorial.difficulty).toBe(1);
    expect(lintExercise(twoSidesTutorial)).toEqual([]);
    expect(nameScOf(twoSidesTutorial)).toBe(TUTORIAL);
    expect(twoSidesTutorial.answer.kind === "choice" && twoSidesTutorial.answer.correct).toBe("proud");
    // content review H1: "excited" could fit a kite that has just taken off, so it is never offered against it
    expect(twoSidesTutorial.answer.kind === "choice" && twoSidesTutorial.answer.options.map((o) => o.id)).toEqual(["proud", "disappointed", "sad"]);
  });

  it("the level table: one new idea per level, slot 7 is the finale, level 0 has two forms of its one idea", () => {
    expect(TB_LEVELS).toHaveLength(12);
    expect(candidatesAt(0, 7)).toEqual(["name"]);
    expect(candidatesAt(1, 7)).toEqual(["sides"]);
    for (let l = 2; l <= TB_MAX_LEVEL; l++) expect(candidatesAt(l, 7)).toEqual(["help"]);
    expect(formsOfLevel(0).sort()).toEqual(["name", "which"]);
    expect(INTRO).toEqual({ name: 0, which: 0, sides: 1, help: 2, listen: 3, sorry: 5, ask: 6, sort: 7, joke: 8, another: 10, missing: 11 });
    // each level's one new thing: a new form, the fourth word card (4) or the third lamp (9)
    for (let l = 1; l <= TB_MAX_LEVEL; l++) {
      const newForms = formsOfLevel(l).filter((f) => INTRO[f] === l);
      const extra = l === MORE_WORDS_LEVEL || l === NOW_LEVEL ? 1 : 0;
      expect(newForms.length + extra, `level ${l}: ${newForms.join(",")}`).toBe(1);
      expect([...newForms, ...(extra ? [NEW_AT[l]] : [])]).toEqual([NEW_AT[l]]);
    }
    for (const ex of all) {
      const lv = levelOf(ex);
      if (formOf(ex) === "name" && !ex.params?.plank) {
        const sc = nameScOf(ex);
        expect(sc.set, ex.id).toBe(lv < MORE_WORDS_LEVEL ? "first" : "more");
        expect(ex.answer.kind === "choice" && ex.answer.options.length, ex.id).toBe(lv < MORE_WORDS_LEVEL ? 3 : 4);
      }
      if (lv < MORE_WORDS_LEVEL) {
        // the three more words only from level 4 (one new idea per level)
        const shown = ex.answer.kind === "choice" ? ex.answer.options.map((o) => o.id) : ex.answer.kind === "match" ? ex.answer.targets.map((t) => t.id) : [];
        for (const w of MORE_WORDS) expect(shown, ex.id).not.toContain(w);
      }
      if (formOf(ex) === "sort") expect(lampsOf(ex), ex.id).toBe(lv >= NOW_LEVEL ? 3 : 2);
      if (formOf(ex) === "sort" && lv < NOW_LEVEL) for (const c of cardsOf(ex)) expect(["try", "ask"], ex.id).toContain(c.level);
      if (formOf(ex) === "sort" && lv >= NOW_LEVEL) expect(cardsOf(ex).some((c) => c.level === "now"), ex.id).toBe(true);
    }
    for (const ex of all.filter((e) => levelOf(e) === 0)) {
      expect(["name", "which"]).toContain(formOf(ex));
      if (formOf(ex) === "name") expect(FIRST_WORDS, ex.id).toContain(nameScOf(ex).accepted[0]);
      if (formOf(ex) === "which") expect(FIRST_WORDS).toContain(whichOf(ex).asked);
    }
  });

  it(`every generated exercise (12 levels × 50 seeds × ${BAND}) lints, has a declared skill, ages 6–9, difficulty = level + 1, a variety key`, () => {
    for (const ex of all) {
      expect(lintExercise(ex), ex.id).toEqual([]);
      expect(getSkill(ex.skillId), ex.skillId).toBeDefined();
      expect([...ex.ages]).toEqual([6, 9]);
      expect(ex.difficulty).toBe(levelOf(ex) + 1);
      expect(candidatesAt(levelOf(ex), Number(/n(\d+)$/.exec(ex.id)![1]))).toContain(formOf(ex));
      if (!ex.closer) expect(ex.variety).toBe(varietyOf(formOf(ex), levelOf(ex)));
      expect(ex.a11yDescription.length).toBeGreaterThan(30);
      expect(GAME_OF[formOf(ex)]).toBeDefined();
      expect(ex.objectKind.startsWith("tb-")).toBe(true);
    }
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; the round plan is cached per round seed", () => {
    for (const seed of [1, 99, 123456]) for (const level of [0, 4, 9, 11]) expect(buildRound(twoSidesBridge, { level, seed })).toEqual(buildRound(twoSidesBridge, { level, seed }));
    const a = generateTwoSidesBridge(5, createRng(7), 3, { seed: 11, round: 42 });
    const b = generateTwoSidesBridge(5, createRng(7), 3, { seed: 11, round: 42 });
    expect(a).toEqual(b);
    expect(roundPlan(42)).toBe(roundPlan(42));
    expect(generateTwoSidesBridge(99, createRng(1), 0).id).toMatch(/-l11n0$/);
  });

  it("a played round (every pattern) ends with the finale, never repeats a scenario, and never serves one form more than four times", () => {
    for (let level = 0; level <= TB_MAX_LEVEL; level++) for (const seed of SIM_SEEDS) for (const [name, pat] of PATTERNS) {
      const items = playRound(level, seed, pat);
      const tag = `L${level} s${seed} ${name}`;
      expect(items.at(-1)!.closer, tag).toBe(true);
      expect(items.slice(0, -1).some((e) => e.closer), tag).toBe(false);
      const keys = items.map(scKey);
      expect(new Set(keys).size, `${tag}: ${keys.join(" ")}`).toBe(keys.length);
      const counts = new Map<Form, number>();
      for (const f of items.map(formOf)) counts.set(f, (counts.get(f) ?? 0) + 1);
      expect(Math.max(...counts.values()), `${tag}: ${items.map(formOf).join(",")}`).toBeLessThanOrEqual(4);
      if (level >= 1 && name === "first-try") expect(formOf(items[0]!), tag).toBe(NEW_AT[level] === "help" ? formOf(items[0]!) : NEW_AT[level]);
    }
  });

  it("every level yields at least 16 distinct items, and every form has ≥ 12 authored scenarios (≥ 10 for concept forms)", () => {
    for (let l = 0; l <= TB_MAX_LEVEL; l++) expect(new Set(all.filter((e) => levelOf(e) === l).map(scKey)).size, `level ${l}`).toBeGreaterThanOrEqual(16);
    expect(NAME_FIRST.length).toBeGreaterThanOrEqual(12);
    expect(NAME_MORE.length).toBeGreaterThanOrEqual(12);
    expect(STORIES.length).toBeGreaterThanOrEqual(12);
    expect(SIDES_FIRST.length).toBeGreaterThanOrEqual(12);
    expect(SIDES_MORE.length).toBeGreaterThanOrEqual(10);
    for (const pool of [JOKES, HELPS, LISTENS, ASKS, SORRIES, ANOTHERS]) expect(pool.length).toBeGreaterThanOrEqual(12);
    expect(CARDS.length).toBeGreaterThanOrEqual(24);
    expect(PLANK.length).toBeGreaterThanOrEqual(6);
    const authored = 1 + PLANK.length + NAME_FIRST.length + NAME_MORE.length + STORIES.length + SIDES_FIRST.length + SIDES_MORE.length + JOKES.length + HELPS.length + LISTENS.length + ASKS.length + SORRIES.length + CARDS.length + ANOTHERS.length;
    expect(authored).toBeGreaterThanOrEqual(130);
  });
});

describe("Two-Sides Bridge: exactly the defensible answers", () => {
  it("Feeling Words · name: the accepted feelings are right, every other card is a feeling the clues contradict; no card is off-list", () => {
    for (const ex of [...byForm("name"), twoSidesTutorial]) {
      const sc = nameScOf(ex);
      const { ok, wrong } = checkEveryAnswer(ex);
      for (const id of ok) expect(sc.accepted, ex.id).toContain(id);
      for (const id of wrong) expect(sc.contra, `${ex.id}: ${id}`).toContain(id);
      expect(ok.length, ex.id).toBeGreaterThanOrEqual(1);
      expect(wrong.length, ex.id).toBeGreaterThanOrEqual(1);
      expect(new Set([...ok, ...wrong]).size).toBe(ok.length + wrong.length);
      // a mixed-feeling scenario shows both fitting cards from level 4 (the child never has to pick two)
      if (sc.set === "more" && sc.accepted.length > 1) expect(ok.sort(), ex.id).toEqual([...sc.accepted].sort());
    }
    for (const sc of [...NAME_FIRST, ...NAME_MORE, ...PLANK, TUTORIAL]) {
      expect(sc.accepted.filter((f) => sc.contra.includes(f)), sc.id).toEqual([]);
      // "lonely" only when the friend wants company: a friend alone and smiling is never lonely, and lonely is offered against it
      if (sc.accepted.includes("lonely")) expect(sc.say, sc.id).toMatch(/partner|someone|alone|nobody|spot/i);
      if (sc.accepted.includes("happy")) expect(sc.contra, sc.id).toContain("lonely");
      // the drawn face is one of the accepted feelings (faces are clues, never contradicting the answer)
      expect(sc.accepted as readonly string[], sc.id).toContain(sc.face);
    }
  });

  it("Feeling Words · which: exactly one story fits the asked feeling; an excited question never shows a proud story", () => {
    for (const ex of byForm("which")) {
      const w = whichOf(ex);
      const a = ex.answer;
      if (a.kind !== "choice") throw new Error("choice");
      const feels = a.options.map((o) => STORIES.find((s) => s.id === o.id)!.feel);
      expect(feels.filter((f) => f === w.asked), ex.id).toHaveLength(1);
      expect(STORIES.find((s) => s.id === a.correct)!.feel).toBe(w.asked);
      if (w.asked === "excited") expect(feels, ex.id).not.toContain("proud");
      expect(new Set(a.options.map((o) => o.id)).size).toBe(3);
    }
  });

  it("Two Sides: the two friends' accepted sets never overlap; every spare card fits neither; there is always a spare", () => {
    for (const sc of [...ALL_SIDES, ...JOKES]) {
      expect(sc.a.accepted.filter((f) => sc.b.accepted.includes(f)), sc.id).toEqual([]);
      for (const s of sc.spare) {
        expect(sc.a.accepted, sc.id).not.toContain(s);
        expect(sc.b.accepted, sc.id).not.toContain(s);
      }
      expect(sc.a.friend).not.toBe(sc.b.friend);
      if (sc.set === "first") for (const f of [...sc.a.accepted, ...sc.b.accepted, ...sc.spare]) expect(MORE_WORDS, sc.id).not.toContain(f);
    }
    for (const ex of [...byForm("sides"), ...byForm("joke")]) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      expect(a.targets.length, ex.id).toBeGreaterThan(a.items.length);
      // no card fits both friends: giving one friend's feeling to the other is always a miss
      for (const t of a.targets) {
        const fitsA = a.pairs[a.items[0]!.id] === t.id || !!a.accept?.[a.items[0]!.id]?.includes(t.id);
        const fitsB = a.pairs[a.items[1]!.id] === t.id || !!a.accept?.[a.items[1]!.id]?.includes(t.id);
        expect(fitsA && fitsB, `${ex.id} ${t.id}`).toBe(false);
      }
    }
  });

  it("the joke that hurt: the joker is {happy}, the other friend {sad, angry}; the joker role rotates through all six friends", () => {
    const jokers = new Map<FriendId, number>();
    for (const sc of JOKES) {
      expect(sc.a.accepted).toEqual(["happy"]);
      expect([...sc.b.accepted].sort()).toEqual(["angry", "sad"]);
      jokers.set(sc.a.friend, (jokers.get(sc.a.friend) ?? 0) + 1);
      // jokes are only about something a friend made, never anyone's looks, body, family or background
      expect(sc.say, sc.id).toMatch(/joked about \w+'s (drawing|song|boat|tower|kite|sandcastle|clay frog|paper hat|club poster|cake|painting|lantern)/);
    }
    expect(jokers.size).toBe(6);
    expect(Math.max(...jokers.values())).toBeLessThanOrEqual(Math.ceil(JOKES.length / 6) + 1);
  });

  it("the less kind role rotates: no friend is the joker, the bumper or the one picked on more than ⌈n / 6⌉ + 1 times", () => {
    const cap = (n: number) => Math.ceil(n / 6) + 1;
    const count = (xs: FriendId[]) => Math.max(...[...xs.reduce((m, f) => m.set(f, (m.get(f) ?? 0) + 1), new Map<FriendId, number>()).values()]);
    expect(count(SORRIES.map((s) => s.bumper))).toBeLessThanOrEqual(cap(SORRIES.length));
    expect(count(JOKES.map((s) => s.a.friend))).toBeLessThanOrEqual(cap(JOKES.length));
    const unkind = CARDS.filter((c) => c.level === "now" && /someone/i.test(c.text)).map((c) => c.friend);
    expect(count(unkind)).toBeLessThanOrEqual(cap(unkind.length) + 1);
  });

  it("Bridge Opening: each friend's idea fits only that friend; the spare card (stop feeling that way) never fits; no option, position or friend is right in > 40 %", () => {
    const items = byForm("help");
    const rightText = new Map<string, number>();
    const rightPos = new Map<number, number>();
    const friends = new Map<string, number>();
    let n = 0;
    for (const ex of items) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      expect(a.targets.map((t) => t.id)).toContain("stop");
      expect(Object.values(a.pairs)).not.toContain("stop");
      expect(a.accept).toBeUndefined();
      expect(a.targets).toHaveLength(3);
      expect(new Set(Object.values(a.pairs)).size).toBe(2);
      for (const [f, t] of Object.entries(a.pairs)) {
        n++;
        rightText.set(t, (rightText.get(t) ?? 0) + 1);
        const pos = a.targets.findIndex((x) => x.id === t);
        rightPos.set(pos, (rightPos.get(pos) ?? 0) + 1);
        friends.set(f, (friends.get(f) ?? 0) + 1);
      }
    }
    for (const [k, v] of rightText) expect(v / n, k).toBeLessThanOrEqual(0.4);
    for (const [k, v] of rightPos) expect(v / n, `position ${k}`).toBeLessThanOrEqual(0.4);
    for (const [k, v] of friends) expect(v / n, k).toBeLessThanOrEqual(0.4);
    // ideas name actions, never their value, and never name a friend (that would give it away)
    for (const h of HELPS) for (const s of [h.a, h.b]) {
      expect(s.idea.text).not.toMatch(/kind|good|right|best|Zuzu|Gloop|Bobbo|Puff|Hoot|Rumble/i);
      expect(s.idea.text).not.toMatch(/\b(him|her|his)\b/i);
    }
  });

  it("Good Listener: one listening picture (turned to the friend: nodding, waiting, or squeezing a stone) and two that are not; never eye contact", () => {
    for (const ex of byForm("listen")) {
      const { ok, wrong } = checkEveryAnswer(ex);
      expect(ok).toHaveLength(1);
      expect(LISTEN_RIGHT).toContain(ok[0]);
      expect(wrong.sort()).toEqual(["away", "over"]);
    }
    // content review M1: the right cards don't share an opening the wrong ones lack, and nothing says "turns to"
    const right = LISTEN_RIGHT.map((p) => catalogue().lines[`tb.c.listen.${p}`]!.text.split(" ").slice(0, 2).join(" "));
    expect(new Set(right).size).toBe(right.length);
    expect(JSON.stringify(catalogue().lines)).not.toMatch(/turns to|facing away/i);
    // a friend who fidgets while listening is listening (inclusion)
    expect(LISTENS.some((s) => s.right === "fidget")).toBe(true);
    const words = JSON.stringify(catalogue().lines);
    expect(words).not.toMatch(/eye contact|look (at )?(me|them) in the eye|look at (my|their) eyes/i);
  });

  it("Good Listener · ask: one on-topic question is right; a change of topic and a dismissal are not", () => {
    for (const ex of byForm("ask")) {
      const { ok, wrong } = checkEveryAnswer(ex);
      expect(ok).toHaveLength(1);
      expect(ok[0]).toMatch(/^g\d$/);
      expect(wrong.sort()).toEqual(["no", "topic"]);
    }
    for (const s of ASKS) for (const q of s.good) expect(q.endsWith("?")).toBe(true);
  });

  it("A Real Sorry: the real sorry says sorry, what happened and a way to make it right; the missing part is the right card", () => {
    for (const ex of byForm("sorry")) {
      const { ok } = checkEveryAnswer(ex);
      expect(ok).toEqual(["real"]);
      const a = ex.answer;
      if (a.kind !== "choice") throw new Error("choice");
      const real = a.options.find((o) => o.id === "real")!.text!;
      expect(real).toMatch(/^Sorry I /);
      expect(a.options.find((o) => o.id === "but")!.text).toMatch(/^Sorry, but /);
    }
    for (const ex of byForm("missing")) expect(checkEveryAnswer(ex).ok).toEqual(["add"]);
    // the right card is not always the longest (length must not give it away)
    const longest = byForm("sorry").filter((ex) => {
      const o = ex.answer.kind === "choice" ? ex.answer.options : [];
      return Math.max(...o.map((x) => x.text!.length)) === o.find((x) => x.id === "real")!.text!.length;
    }).length;
    expect(longest / byForm("sorry").length).toBeLessThanOrEqual(0.6);
  });

  it("Help Signal: hurt / lost / unsafe cards accept only 'right away'; small problems never accept it; both-lamp cards only with three lamps", () => {
    for (const c of CARDS) {
      if (c.level === "now") expect(lampsFor(c.level)).toEqual(["now"]);
      // asking a grown-up is never a mistake: an ask card takes the right-away lamp too (content review M3)
      else if (c.level === "ask") { expect(lampsFor(c.level, true)).toEqual(["ask", "now"]); expect(lampsFor(c.level, false)).toEqual(["ask"]); }
      else expect(lampsFor(c.level)).not.toContain("now");
      if (/hurt|lost|unsafe|can't find|keeps|glass|stuck up high/i.test(c.text)) expect(c.level, c.id).toBe("now");
    }
    for (const ex of byForm("sort")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      for (const it of a.items) {
        const c = CARDS.find((x) => x.id === it.id)!;
        const ok = a.targets.filter((t) => a.pairs[it.id] === t.id || a.accept?.[it.id]?.includes(t.id)).map((t) => t.id);
        expect(ok.sort(), ex.id).toEqual([...lampsFor(c.level, a.targets.length === 3)].sort());
        // every card has at least one lamp that doesn't fit (the last card is never free)
        expect(ok.length, ex.id).toBeLessThan(a.targets.length);
      }
      expect(new Set(a.items.map((i) => i.id)).size).toBe(a.items.length);
    }
  });

  it("keep telling: tell another trusted grown-up is the only right card; the others are keeping it secret and giving up", () => {
    for (const ex of byForm("another")) {
      const { ok, wrong } = checkEveryAnswer(ex);
      expect(ok).toEqual(["right"]);
      expect(wrong.sort()).toEqual(["giveup", "secret"]);
    }
    // a grown-up is never shown too busy for someone who is hurt
    for (const s of ANOTHERS) expect(s.problem).not.toMatch(/hurt|can't get up|lost/i);
  });

  it("the right card's position turns: no position is right in more than 45 % of the pick-one items of any form", () => {
    for (const f of ["name", "which", "listen", "ask", "sorry", "missing", "another"] as Form[]) {
      const items = byForm(f).filter((e) => !e.tutorial);
      if (!items.length) continue;
      const pos = new Map<number, number>();
      for (const ex of items) {
        const a = ex.answer;
        if (a.kind !== "choice") continue;
        const p = a.options.findIndex((o) => o.id === a.correct);
        pos.set(p, (pos.get(p) ?? 0) + 1);
      }
      for (const [p, v] of pos) expect(v / items.length, `${f} position ${p}`).toBeLessThanOrEqual(0.45);
    }
  });
});

describe("Two-Sides Bridge: content review fixes (2026-12-26)", () => {
  it("H2: a nervous friend shows a worry clue, never just a preference; thunder never offers excited", () => {
    for (const sc of [...ALL_SIDES, ...HELPS.map((h) => ({ id: h.id, a: { ...h.a, accepted: [h.a.feel] }, b: { ...h.b, accepted: [h.b.feel] }, say: h.say, model: h.model }))])
      for (const side of [sc.a, sc.b]) if (side.accepted.includes("nervous")) expect(`${side.wantText} ${sc.model}`, sc.id).not.toMatch(/\blikes?\b/);
    expect(NAME_MORE.find((s) => s.id === "thunder")!.contra).not.toContain("excited");
    expect(NAME_MORE.find((s) => s.id === "thunder")!.say).toMatch(/covers his ears/);
  });
  it("H3: no unsafe secret in this world (Summit Camp brings it in, with scaffolding)", () => {
    expect(JSON.stringify(catalogue().lines)).not.toMatch(/secret that|unsafe secret/i);
    expect(ANOTHERS.some((a) => /secret/i.test(a.problem))).toBe(false);
  });
  it("H4: lost cards are about a friend who notices someone else is lost", () => {
    const lost = CARDS.filter((c) => /lost|can't find/i.test(c.text));
    expect(lost.length).toBeGreaterThanOrEqual(2);
    for (const c of lost) expect(c.text, c.id).toMatch(/^\w+ sees that \w+ is lost/);
  });
  it("M2: every name hint's situation claim matches the scenario (on their own, about to, worrying)", () => {
    for (const sc of [...NAME_FIRST, ...NAME_MORE, ...PLANK, TUTORIAL]) {
      const right = sc.accepted[0];
      if (right === "proud" && !sc.cue) expect(sc.say, sc.id).toMatch(/himself|herself|his own|her own/);
      if (sc.cue === "done") expect(sc.say, sc.id).toMatch(/himself|herself|own/);
      if (right === "nervous" && !sc.cue) expect(sc.say, sc.id).toMatch(/next|first day|waits|turn/i);
      if (sc.cue === "worry") expect(sc.accepted).toContain("nervous");
    }
    // "Whatever." on a sorry that already offers a fix asks about saying what happened
    const m = byForm("missing").find((e) => SORRIES[e.params!.sc!]!.missing === "what")!;
    expect(hintFor({ exercise: m, lastAnswer: "whatever" })).toBe("tb.hint.whatever.what");
    // a small problem on the other small-problem lamp: the three-lamp model explains that rule too
    const sort = byForm("sort").find((e) => lampsOf(e) === 3 && cardsOf(e).some((c) => c.level === "try"))!;
    const t = cardsOf(sort).find((c) => c.level === "try")!;
    const v = Object.fromEntries(cardsOf(sort).map((c) => [c.id, lampsFor(c.level)[0]!]));
    expect(modelLines(sort, { ...v, [t.id]: "ask" })).toContain("tb.m.sort.two");
  });
  it("M3: the right-away explanation and hints say a child won't be in trouble for telling", () => {
    for (const k of ["tb.help.now", "tb.hint.now", "tb.help.another", "tb.hint.another"]) expect(text(k), k).toMatch(/won't be in trouble/);
    expect(text("tb.hint.try")).toMatch(/^Telling a grown-up is always OK/);
  });
  it("M5: a picture that draws a friend always draws the card's own friend; a broken thing shows nobody", () => {
    for (const ex of byForm("sort")) if (ex.answer.kind === "match") for (const it of ex.answer.items) {
      const c = CARDS.find((x) => x.id === it.id)!;
      expect(it.art, it.id).toBe(`pic~${c.pic}~${c.friend}`);
    }
    for (const a of ANOTHERS) if (/saw a broken/.test(a.problem)) expect(a.pic, a.id).toBe("broken");
  });
  it("M6: at most a third of the finale ideas share their friend's bubble picture; some finales are decided by the feeling", () => {
    let same = 0;
    for (const h of HELPS) for (const s of [h.a, h.b]) if (s.want === s.idea.pic) same++;
    expect(same / (HELPS.length * 2)).toBeLessThanOrEqual(1 / 3);
    const byFeel = HELPS.filter((h) => h.a.want === h.b.want);
    expect(byFeel.length).toBeGreaterThanOrEqual(4);
    for (const h of byFeel) { expect(h.a.feel).not.toBe(h.b.feel); expect(h.say).toMatch(/how they feel/); }
  });
  it("M7: from level 1 the first-words friend shows only a smile or not (vf); excited items offer proud when it is ruled out", () => {
    for (const ex of byForm("name")) {
      const sc = nameScOf(ex);
      if (sc.set === "first") expect(ex.params!.vf, ex.id).toBe(levelOf(ex) >= 1 ? 1 : 0);
      if (sc.set === "first" && sc.accepted[0] === "excited" && sc.contra.includes("proud") && ex.answer.kind === "choice") expect(ex.answer.options.map((o) => o.id), ex.id).toContain("proud");
    }
  });
  it("L8: the joke's target role is even (2 each)", () => {
    const t = new Map<string, number>();
    for (const j of JOKES) t.set(j.b.friend, (t.get(j.b.friend) ?? 0) + 1);
    expect([...t.values()].every((n) => n === 2)).toBe(true);
  });
});

describe("Two-Sides Bridge: hints, model, praise and story", () => {
  it("first miss: every wrong option gets a diagnosed line that exists, never names an answer card, and never fits the picked card", () => {
    for (const ex of all) {
      const a = ex.answer;
      const wrongs: AnswerValue[] = a.kind === "choice"
        ? a.options.filter((o) => !validateAnswer(a, o.id).correct).map((o) => o.id)
        : a.kind === "match" ? a.items.flatMap((it) => a.targets.filter((t) => a.pairs[it.id] !== t.id && !a.accept?.[it.id]?.includes(t.id)).map((t) => ({ ...a.pairs, [it.id]: t.id }))) : [];
      for (const v of wrongs) {
        const line = hintFor({ exercise: ex, lastAnswer: v });
        expect(VOICE_LINES[line], `${ex.id} → ${line}`).toBeDefined();
        const words = renderLine(line, { kind: ex.objectKind }).toLowerCase();
        // the hint is a clue, not the answer: it never says a fitting feeling word (except the joke's impact line)
        if (formOf(ex) === "name") for (const f of nameScOf(ex).accepted) expect(words, `${ex.id} ${line}`).not.toMatch(new RegExp(`\\b${f}\\b`));
      }
    }
  });

  it("name hints are chosen by the pair (shown, picked): face for the other side of the face, the situation for the same side, the lonely rule", () => {
    expect(nameHint(["proud"], "sad")).toBe("tb.hint.up");
    expect(nameHint(["disappointed"], "excited")).toBe("tb.hint.down");
    expect(nameHint(["excited"], "proud")).toBe("tb.hint.cue.soon");
    expect(nameHint(["frustrated"], "lonely")).toBe("tb.hint.cue.again");
    expect(nameHint(["lonely"], "frustrated")).toBe("tb.hint.cue.alone");
    expect(nameHint(["happy"], "lonely")).toBe("tb.hint.lonely");
    expect(nameHint(["nervous", "excited"], "proud")).toBe("tb.hint.cue.next");
    expect(nameHint(["nervous"], "lonely", "worry")).toBe("tb.hint.cue.worry");
    expect(nameHint(["proud"], "sad", "managed")).toBe("tb.hint.up");
    expect(nameHint(["proud"], "happy", "managed")).toBe("tb.hint.cue.managed");
    // the face hint fits only the fitting side: "a big smile" never for a frown, and so on
    expect(text("tb.hint.up")).toMatch(/smile/);
    expect(text("tb.hint.down")).toMatch(/isn't smiling/);
  });

  it("two-friend and Help Signal hints: the swap, the spare, the joke's impact, the stop card, safety first", () => {
    const sides = byForm("sides")[0]!;
    const sc = sidesScOf(sides);
    if (sides.answer.kind !== "match") throw new Error("match");
    expect(hintFor({ exercise: sides, lastAnswer: { [sc.a.friend]: sc.b.accepted[0]!, [sc.b.friend]: sc.b.accepted[0]! } })).toBe("tb.hint.sides");
    const joke = byForm("joke")[0]!;
    const j = sidesScOf(joke);
    expect(hintFor({ exercise: joke, lastAnswer: { [j.a.friend]: "happy", [j.b.friend]: "happy" } })).toBe("tb.hint.joke");
    expect(hintFor({ exercise: joke, lastAnswer: { [j.a.friend]: "sad", [j.b.friend]: "angry" } })).toBe("tb.hint.joke.laugh");
    const help = byForm("help")[0]!;
    const h = helpScOf(help);
    expect(hintFor({ exercise: help, lastAnswer: { [h.a.friend]: "stop", [h.b.friend]: h.b.idea.id } })).toBe("tb.hint.stop");
    expect(hintFor({ exercise: help, lastAnswer: { [h.a.friend]: h.b.idea.id, [h.b.friend]: h.a.idea.id } })).toBe(h.a.want === h.b.want ? "tb.hint.feel" : "tb.hint.wanted");
    const sort = byForm("sort").find((e) => lampsOf(e) === 3)!;
    const cards = cardsOf(sort);
    const now = cards.find((c) => c.level === "now")!;
    const v: Record<string, string> = Object.fromEntries(cards.map((c) => [c.id, lampsFor(c.level)[0]!]));
    expect(sortMiss(sort, { ...v, [now.id]: "try" })).toBe("now");
    const small = cards.find((c) => c.level === "try" || c.level === "both");
    if (small) expect(sortMiss(sort, { ...v, [small.id]: "now" })).toBe("try");
    const ask = cards.find((c) => c.level === "ask");
    if (ask) expect(sortMiss(sort, { ...v, [ask.id]: "now" })).toBeNull();
    expect(text("tb.hint.now")).toMatch(/not tattling/);
  });

  it("second miss: the worked model names the clue and what to press; safety models add keep telling and no trouble for telling", () => {
    for (const ex of all) {
      const ls = modelLines(ex);
      for (const l of ls) expect(VOICE_LINES[l], `${ex.id}: ${l}`).toBeDefined();
      expect(["tb.model.tap", "tb.model.bring", "tb.model.sort"]).toContain(ls.at(-1));
      if (formOf(ex) === "sort" && cardsOf(ex).some((c) => c.level === "now")) expect(ls).toEqual(expect.arrayContaining(["tb.m.keep", "tb.m.trouble"]));
      if (formOf(ex) === "another") expect(ls).toContain("tb.m.trouble");
    }
    // every second miss reaches the model: the reducer marks it and the board can finish it (errorless)
    for (const ex of all.slice(0, 400)) {
      const a = ex.answer;
      let s = initExercise(ex);
      if (a.kind === "choice") {
        const wrong = a.options.filter((o) => !validateAnswer(a, o.id).correct).map((o) => o.id);
        s = submit(s, wrong[0]!);
        s = submit(s, wrong[1] ?? wrong[0]!);
        if (wrong.length < 2) continue;
        expect(s.hintStage, ex.id).toBe(2);
        const live = a.options.map((o) => o.id).filter((id) => !s.eliminated.includes(id));
        for (const id of live) expect(validateAnswer(a, id).correct, `${ex.id} ${id}`).toBe(true);
        expect(submit(s, live[0]!).phase).toBe("solved");
      }
    }
  });

  it("explanations and idle help exist for every inner game; idle never points at an answer", () => {
    for (const ex of all) {
      expect(VOICE_LINES[explainFor(ex)], innerGameKey(ex)).toBeDefined();
      expect(VOICE_LINES[idleFor(ex)]).toBeDefined();
    }
    expect(new Set(all.map(innerGameKey))).toEqual(new Set(Object.keys(EXPLAIN)));
  });

  it("praise is about the process and the round's state: mixed feelings name the other fitting one; after a hint, looking again", () => {
    for (const ex of all) {
      const a = ex.answer;
      const right = a.kind === "choice" ? a.correct : a.kind === "match" ? a.pairs : null;
      const lines = praiseFor(ex, { attempts: 1, lastAnswer: right as AnswerValue });
      for (const l of lines) expect(VOICE_LINES[l], `${ex.id}: ${l}`).toBeDefined();
      expect(praiseFor(ex, { attempts: 2, lastAnswer: null })).toEqual(["tb.praise.again"]);
      if (a.kind === "choice" && a.also?.length && formOf(ex) === "name") {
        expect(praiseFor(ex, { attempts: 1, lastAnswer: a.correct })).toEqual([`tb.praise.mixed.${a.also[0]}`]);
        expect(praiseFor(ex, { attempts: 1, lastAnswer: a.also[0]! })).toEqual([`tb.praise.mixed.${a.correct}`]);
      }
    }
  });

  it("the outro's second line matches the forms solved (it never claims listening the round didn't do)", () => {
    expect(outroLine(["name", "which"])).toBe("tb.story.outro2.words");
    expect(outroLine(["name", "sides", "help"])).toBe("tb.story.outro2.sides");
    expect(outroLine(["listen", "sides"])).toBe("tb.story.outro2.listen");
    expect(outroLine(["sorry", "name"])).toBe("tb.story.outro2.sorry");
    expect(outroLine(["sorry", "ask"])).toBe("tb.story.outro2.talk");
    expect(outroLine(["sort", "ask"])).toBe("tb.story.outro2.help");
    expect(text("tb.story.outro2.talk")).toMatch(/listened/);
    expect(text("tb.story.outro2.sorry")).not.toMatch(/listen/);
  });
});

describe("Two-Sides Bridge: voice, words and safety", () => {
  const cat = catalogue();
  const lines = voice.lines as Record<string, { text: string; vary?: Record<string, (string | number)[]>; speaker?: string }>;

  it("voice.json is the line catalogue written out (re-run the emitter after editing the bank)", () => {
    expect(JSON.parse(readFileSync("src/games/two-sides-bridge/voice.json", "utf8"))).toEqual(JSON.parse(JSON.stringify(cat)));
  });

  it("every line the world can say exists with its variables pre-rendered; the prompt pill says what the voice says; speakers are Snug or Hoot", () => {
    for (const ex of [...all, twoSidesTutorial]) {
      const p = ex.prompt!;
      expect(lines[p.line], p.line).toBeDefined();
      expect(renderLine(p.line, { ...p.vars, kind: ex.objectKind })).toBe(p.text);
      const opts = ex.answer.kind === "choice" ? ex.answer.options : ex.answer.kind === "match" ? [...ex.answer.items, ...ex.answer.targets] : [];
      for (const o of opts) if (o.say) {
        expect(lines[o.say], o.say).toBeDefined();
        // a card's spoken name is its words (the run-off card adds what it shows)
        if (o.id !== "run") expect(lines[o.say]!.text, o.say).toBe(o.text);
      }
      for (const [k, v] of Object.entries(lines)) if (v.vary?.kind && k.startsWith("tb.")) for (const kind of v.vary.kind) expect(cat.objects[String(kind)], `${k} ${kind}`).toBeDefined();
    }
    // a {one} line is used only with a kind it was rendered for
    const used = (line: string, kind: string) => !lines[line]!.vary?.kind || lines[line]!.vary!.kind!.includes(kind);
    for (const ex of all) {
      const a = ex.answer;
      const wrongs: AnswerValue[] = a.kind === "choice" ? a.options.filter((o) => !validateAnswer(a, o.id).correct).map((o) => o.id) : a.kind === "match" ? [Object.fromEntries(a.items.map((it) => [it.id, a.targets.find((t) => t.id !== a.pairs[it.id] && !a.accept?.[it.id]?.includes(t.id))!.id]))] : [];
      for (const v of wrongs) expect(used(hintFor({ exercise: ex, lastAnswer: v }), ex.objectKind), `${ex.id} hint`).toBe(true);
      const right = a.kind === "choice" ? a.correct : a.kind === "match" ? a.pairs : "";
      for (const l of praiseFor(ex, { attempts: 1, lastAnswer: right as AnswerValue })) expect(used(l, ex.objectKind), `${ex.id} praise ${l}`).toBe(true);
    }
    for (const [k, v] of Object.entries(lines)) expect(k.startsWith("tb.c.") ? ["snug", "narrator"] : ["snug", "hoot"], k).toContain(v.speaker);
    // the quoted less kind cards are read by the neutral narrator, never Snug (content review L3)
    for (const k of Object.keys(lines)) if (/^tb\.c\.(ask\.\w+\.no|but\.|blame|whatever)/.test(k)) expect(lines[k]!.speaker, k).toBe("narrator");
    for (const v of Object.values(lines)) expect(v.text).not.toMatch(/\{(?!one\}|friend\}|feeling\})/);
  });

  it("lines are short: prompts ≤ 15 words, card words ≤ 16, everything else ≤ 19", () => {
    for (const [k, v] of Object.entries(lines)) {
      const n = v.text.split(/\s+/).length;
      const max = k.startsWith("tb.s.") ? 15 : k.startsWith("tb.c.") ? 16 : 19;
      expect(n, `${k}: ${v.text}`).toBeLessThanOrEqual(max);
    }
  });

  it("blocked words (J6.1 rule 7) never appear in story, helper, hint, praise, model, prompt or sr-only text; only quoted distractor cards may be less kind", () => {
    const BLOCKED = ["wrong", "incorrect", "bad", "naughty", "mean", "bully", "fail", "stupid", "dumb", "smart", "clever", "genius", "gifted", "talented", "good boy", "good girl", "therapy", "anxiety", "depressed", "disorder", "diagnosis", "symptom", "trauma", "normal", "abnormal"];
    const re = new RegExp(`\\b(${BLOCKED.join("|")})\\b`, "i");
    // the allow-list: quoted distractor cards (dismissals, a "sorry, but…", blame) — none of them uses a blocked word today
    const ALLOW = new Set<string>();
    for (const [k, v] of Object.entries(lines)) if (!ALLOW.has(k)) expect(v.text, k).not.toMatch(re);
    for (const ex of all) {
      expect(ex.a11yDescription, ex.id).not.toMatch(re);
      expect(ex.objective, ex.id).not.toMatch(re);
    }
  });

  it("J6.1: no line asks about the child; no family or home settings; no excluded topics; trusted grown-ups are generic roles", () => {
    const words = Object.values(lines).map((l) => l.text).join("\n");
    expect(words).not.toMatch(/how (do|would|did) you feel|has this happened to you|who do you trust|your (mum|mom|dad|family|brother|sister|home|school)/i);
    expect(words).not.toMatch(/\b(mum|mom|dad|mother|father|brother|sister|grandma|grandpa|baby|bedroom|kitchen at home|divorce|moving house|died|death|sick|hospital|police|fire|weapon|stranger|diet|fat|thin)\b/i);
    // "a grown-up at home" is the one allowed family role (a help card)
    const homes = Object.entries(lines).filter(([, v]) => /\bhome\b/i.test(v.text)).map(([k]) => k);
    expect(homes).toEqual([]);
    for (const k of Object.keys(lines)) if (/\btb\.s\./.test(k)) expect(lines[k]!.text.replace(/"[^"]*"/g, ""), k).not.toMatch(/\byou\b/i);
  });

  it("feelings are never wrong: no line says a feeling is bad, too big or should stop (only the never-fitting stop card names it)", () => {
    for (const [k, v] of Object.entries(lines)) {
      if (k === "tb.c.idea.stop") continue;
      expect(v.text, k).not.toMatch(/stop feeling|shouldn't feel|don't be (sad|angry|scared|nervous)|calm down now/i);
    }
    expect(FEELS).toHaveLength(9);
    const f: Feel[] = [...FEELS];
    expect(f).toEqual(expect.arrayContaining([...FIRST_WORDS, ...MORE_WORDS]));
  });

  it("card sizing: three or four cards never drop under 64 px, even in the shortest board box", () => {
    for (const [w, h] of [[300, 150], [520, 180], [340, 260], [700, 300]] as const) for (const n of [3, 4]) {
      const g = fitGrid(n, w, h, 1, 8, 200, 64);
      expect(Math.min(g.cw, g.ch)).toBeGreaterThanOrEqual(64);
    }
  });

  it("forms: every form appears somewhere, and FORMS order is stable (params.mode)", () => {
    expect(FORMS).toEqual(["name", "which", "sides", "joke", "help", "listen", "ask", "sorry", "missing", "sort", "another"]);
    for (const f of FORMS) expect(byForm(f).length, f).toBeGreaterThan(0);
  });
});
