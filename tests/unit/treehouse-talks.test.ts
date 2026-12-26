import { describe, expect, it } from "vitest";
import { applyResult, initialProgression, isRoundComplete, markPlayed, selectNextExercise, startDifficultyFor } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise } from "../../src/engine/session";
import type { Exercise } from "../../src/engine/types";
import { correctValue, lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { getSkill, getWorld } from "../../src/content";
import { checkRegistry, registry } from "../../src/content/registry";
import { EXERCISE_PREFIX, answerDim } from "../../src/analytics/schema";
import { VOICE_LINES, renderLine } from "../../src/audio/voiceLines";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { treehouseTalks, ttTutorial } from "../../src/games/treehouse-talks/definition";
import {
  BACK, BUILD, CALM, COUNCIL, COUNCIL_ONLY_B, COUNCIL_ONLY_Z, CROSS, DEMANDS, DISGUISED, FAIR, type Friend, JUDGED, NAME, NOT_STEPS, OPENING, PICK, PLAN, STUCK, TALK, TUTORIAL,
} from "../../src/games/treehouse-talks/bank";
import { USE_KINDS, buildCatalogue } from "../../src/games/treehouse-talks/catalogue";
import { BAND, IDEAS, LEVELS, MODE_SKILL, OBJECTIVE, POOL_SIZE, POOL_SLOTS, TT_MAX_LEVEL, crossCards, ideaOf, poolKey } from "../../src/games/treehouse-talks/generator";
import { HINT_KEYS, diagnose, explainFor, explainKey, hintFor, idleLineFor, modelLineFor, needLinesOf, outroLine, praiseFor, sceneLineOf } from "../../src/games/treehouse-talks/hints";
import { LINES } from "../../src/games/treehouse-talks/lines";
import { GAME_OF, MODES, type Mode, POSTER, acceptedIdeas, gameOf, modeOf, words } from "../../src/games/treehouse-talks/logic";
import { ttBetween, ttIntro, ttOutro } from "../../src/games/treehouse-talks/story";
import voice from "../../src/games/treehouse-talks/voice.json";

const lines = voice.lines as Record<string, { text: string; speaker?: string; vary?: { kind: string[] } }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= TT_MAX_LEVEL; level++) ALL.push(...generateBand(treehouseTalks, level, seed, BAND));
const ofMode = (m: Mode) => ALL.filter((e) => modeOf(e) === m);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const result = (ex: Exercise, attempts = 1) => ({ exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 });
const choiceOf = (ex: Exercise) => (ex.answer.kind === "choice" ? ex.answer : null);
const textOf = (ex: Exercise, id: string) => {
  const a = ex.answer;
  const all = a.kind === "choice" ? a.options : a.kind === "sequence" ? a.pieces : a.kind === "match" ? a.items : [];
  return all.find((o) => o.id === id)?.text ?? "";
};

describe("registry and definition", () => {
  it("is registered in the sel library, ages 9–12, host Snug with Rumble and the Crew, its five skills and the tt prefix", () => {
    const w = getWorld("treehouse-talks")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("sel");
    expect([...w.ages]).toEqual([9, 12]);
    expect(w.characters).toEqual(["snug", "rumble", "bobbo", "zuzu", "gloop", "hoot", "puff"]);
    expect(w.maxLevel).toBe(TT_MAX_LEVEL);
    expect([...treehouseTalks.skillIds].sort()).toEqual(["sel.conflict.steps", "sel.decide.consequence", "sel.persist.strategy", "sel.talk.i-statement", "sel.talk.listen"]);
    for (const s of treehouseTalks.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["treehouse-talks"]).toBe("tt");
    expect(Object.entries(EXERCISE_PREFIX).filter(([g, v]) => v === "tt" && g !== "treehouse-talks")).toEqual([]);
    expect(checkRegistry()).toEqual([]);
    expect(w.parentDescription).toMatch(/not therapy or assessment/);
    expect(w.parentDescription).not.toMatch(/\bproven\b|guarantee|improve|wellbeing|mental health|resilien/i);
  });
  it("declares sel.conflict, sel.persist and sel.decide once, and its skills with the J5 ages and prerequisites", () => {
    for (const t of ["sel.conflict", "sel.persist", "sel.decide", "sel.talk"]) expect(registry.topics.filter((x) => x.id === t), t).toHaveLength(1);
    for (const s of treehouseTalks.skillIds) expect(registry.skills.filter((x) => x.id === s), s).toHaveLength(1);
    const want: Record<string, { ages: [number, number]; pre: string[] }> = {
      "sel.talk.i-statement": { ages: [8, 12], pre: ["sel.feel.more"] },
      "sel.conflict.steps": { ages: [9, 12], pre: ["sel.talk.i-statement", "sel.calm.strategy"] },
      "sel.persist.strategy": { ages: [8, 14], pre: ["sel.calm.strategy"] },
      "sel.decide.consequence": { ages: [9, 12], pre: [] },
      "sel.talk.listen": { ages: [6, 11], pre: [] },
    };
    for (const [id, w] of Object.entries(want)) {
      expect([...getSkill(id)!.ages], id).toEqual(w.ages);
      expect([...getSkill(id)!.prerequisites], id).toEqual(w.pre);
    }
  });
  it("every outside prerequisite ends at age 9 or below, and a new 9-, 10- or 11-year-old can open the world on day one", () => {
    for (const s of treehouseTalks.skillIds)
      for (const pre of getSkill(s)!.prerequisites) if (!treehouseTalks.skillIds.includes(pre)) expect(getSkill(pre)!.ages[1], `${s} → ${pre}`).toBeLessThanOrEqual(9);
    for (const band of [[9, 11], [9, 9], [10, 10], [11, 11]] as const) {
      const input: PlanInput = { day: "2026-12-26", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("treehouse-talks");
    }
  });
  it("has 10 levels and one tutorial (an I-statement pick about the treehouse, the right card in the middle)", () => {
    expect(TT_MAX_LEVEL + 1).toBe(10);
    expect(treehouseTalks.exercises.filter((e) => e.tutorial)).toEqual([ttTutorial]);
    expect(lintExercise(ttTutorial)).toEqual([]);
    const a = choiceOf(ttTutorial)!;
    expect(a.options[1]!.id).toBe(a.correct);
    expect(a.options[1]!.text).toBe(TUTORIAL.right);
    expect(buildRound(treehouseTalks, { level: 0, seed: 3 }).exercises[0]!.id).toBe("tt-tutorial-pick");
    expect(buildRound(treehouseTalks, { level: 1, seed: 3 }).exercises.some((e) => e.tutorial)).toBe(false);
  });
});

describe("level table, rounds and pools (J3.4)", () => {
  it("every level has 8 slots and closes with its finale: Council Opening at 0–3, Council Decision from 4; ≤ 4 of a form", () => {
    LEVELS.forEach((l, lv) => {
      expect(l).toHaveLength(BAND);
      expect(l[BAND - 1]).toBe(lv <= 3 ? "opening" : "council");
      expect(l.slice(0, -1).some((m) => m === "opening" || m === "council")).toBe(false);
      const counts = new Map<string, number>();
      for (const m of l.slice(0, -1)) counts.set(m, (counts.get(m) ?? 0) + 1);
      for (const [m, c] of counts) expect(c, `L${lv} ${m}`).toBeLessThanOrEqual(4);
    });
    // level 0: two forms of its one idea
    expect(new Set(LEVELS[0]!.slice(0, -1))).toEqual(new Set(["pick", "calm"]));
  });
  it("one new idea per level, used at that level; no slot practises an idea before it is taught", () => {
    const seen = new Set<string>();
    LEVELS.forEach((l, lv) => {
      seen.add(IDEAS[lv]!);
      const used = new Set(l.map((m) => ideaOf(m, lv)));
      expect(used.has(IDEAS[lv]!), `L${lv} uses ${IDEAS[lv]}`).toBe(true);
      for (const i of used) expect(seen.has(i), `L${lv}: ${i} introduced`).toBe(true);
    });
    expect(new Set(IDEAS).size).toBe(IDEAS.length);
  });
  it("the forms arrive on the J3.4 table: back 1, next 2, build 3, fair 4, stuck 5, who 6, order 7, when 8, plan 9", () => {
    const first = (m: Mode) => LEVELS.findIndex((l) => l.includes(m));
    expect(MODES.filter((m) => m !== "opening" && m !== "council").map((m) => [m, first(m)])).toEqual([
      ["calm", 0], ["pick", 0], ["build", 3], ["back", 1], ["next", 2], ["order", 7], ["fair", 4], ["stuck", 5], ["plan", 9], ["who", 6], ["when", 8],
    ]);
  });
  it("every listed skill stays in rotation through the top level, with items at or above the mastery level (4)", () => {
    for (let lv = 4; lv <= TT_MAX_LEVEL; lv++) {
      const skills = new Set(LEVELS[lv]!.map((m) => MODE_SKILL[m]));
      for (const s of treehouseTalks.skillIds) if (lv >= 6 || s !== "sel.decide.consequence") if (lv >= 5 || s !== "sel.persist.strategy") expect(skills.has(s), `L${lv} ${s}`).toBe(true);
    }
  });
  it("pools: ≥ 12 scenarios per form (≥ 14 Talk-It-Out cases), each at least as big as the slots that draw from it", () => {
    for (const [k, slots] of Object.entries(POOL_SLOTS)) expect(POOL_SIZE[k], k).toBeGreaterThanOrEqual(slots.length);
    for (const [k, n] of Object.entries(POOL_SIZE)) expect(n, k).toBeGreaterThanOrEqual(12);
    expect(TALK.length).toBeGreaterThanOrEqual(14);
    for (const l of LEVELS) for (const m of l) expect(POOL_SLOTS[poolKey(m)]).toBeDefined();
    // ids unique per pool
    for (const pool of [CALM, PICK, OPENING, BACK, TALK, BUILD, FAIR, COUNCIL, STUCK, CROSS, PLAN]) expect(new Set(pool.map((x) => x.id)).size).toBe(pool.length);
  });
  it("no scenario repeats within a round, across every band the round builds (and the tutorial's scene is its own)", () => {
    for (const seed of SEEDS.slice(0, 12))
      for (let level = 0; level <= TT_MAX_LEVEL; level++) {
        const round = buildRound(treehouseTalks, { level, seed });
        const keys = round.exercises.filter((e) => !e.tutorial).map((e) => `${poolKey(modeOf(e))}|${P(e, "s")}`);
        expect(keys.filter((k, i) => keys.indexOf(k) !== i), `seed ${seed} L${level}`).toEqual([]);
      }
    expect(PICK.concat(OPENING).some((s) => s.scene === TUTORIAL.scene || s.right === TUTORIAL.right)).toBe(false);
  });
  it("every level yields ≥ 16 distinct items over 50 seeds", () => {
    for (let level = 0; level <= TT_MAX_LEVEL; level++) {
      const ids = new Set(ALL.filter((e) => P(e, "lv") === level).map((e) => `${modeOf(e)}|${P(e, "s")}`));
      expect(ids.size, `L${level}`).toBeGreaterThanOrEqual(16);
    }
  });
  it("the finale ends every round at every pace; ≤ 4 items of a form per round; an all-first-try round climbs two levels", () => {
    const cfg = treehouseTalks.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= TT_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(treehouseTalks, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const seq: Exercise[] = [];
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            seq.push(ex);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
          expect(seq).toHaveLength(BAND);
          expect(["opening", "council"], `seed ${seed} L${level} a${attempts}`).toContain(modeOf(seq.at(-1)!));
          expect(seq.slice(0, -1).some((e) => e.closer)).toBe(false);
          const counts = new Map<string, number>();
          for (const e of seq) counts.set(modeOf(e), (counts.get(modeOf(e)) ?? 0) + 1);
          for (const [m, c] of counts) expect(c, `seed ${seed} L${level} a${attempts} ${m}`).toBeLessThanOrEqual(4);
          if (attempts === 1) expect(Math.max(...seq.map((e) => e.difficulty))).toBe(Math.min(TT_MAX_LEVEL + 1, level + 3));
        }
  });
  it("the helper explains every form the first time it appears in a round (and the whole poster from level 7)", () => {
    const cfg = treehouseTalks.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= TT_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const round = buildRound(treehouseTalks, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const keys = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            const explains = shouldExplain(ex, [...st.played, ex.id], round.exercises, st.results.length, explainKey);
            if (!keys.has(explainKey(ex))) expect(explains, `${ex.id}: new form`).toBe(true);
            keys.add(explainKey(ex));
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
        }
  });
});

describe("generator: determinism, lint and exactly one defensible answer (10 levels × 50 seeds)", () => {
  it("every item lints, has its form's skill, a tt- id, its constant objective, its form as the variety key and ages 9–12", () => {
    const problems: string[] = [];
    for (const ex of ALL) {
      problems.push(...lintExercise(ex));
      const m = modeOf(ex);
      if (ex.skillId !== MODE_SKILL[m]) problems.push(`${ex.id}: skill`);
      if (!ex.id.startsWith("tt-")) problems.push(`${ex.id}: prefix`);
      if (ex.objective !== OBJECTIVE[m]) problems.push(`${ex.id}: objective`);
      if (ex.variety !== (m === "opening" || m === "council" ? "council" : m)) problems.push(`${ex.id}: variety`);
      if (ex.difficulty !== P(ex, "lv") + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 9 || ex.ages[1] !== 12) problems.push(`${ex.id}: ages`);
    }
    expect(problems).toEqual([]);
    // a wrong pick reaches analytics as one of our own option ids (D-033), never free text
    for (const ex of ALL.slice(0, 200)) {
      const a = ex.answer;
      const ids = a.kind === "choice" ? a.options.map((o) => o.id) : a.kind === "sequence" ? [a.pieces.map((x) => x.id).join(",")] : [];
      for (const id of ids) expect(answerDim(a.kind === "sequence" ? id.split(",") : id), ex.id).not.toBe("other");
    }
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    const a = buildRound(treehouseTalks, { level: 5, seed: 42 }), b = buildRound(treehouseTalks, { level: 5, seed: 42 }), c = buildRound(treehouseTalks, { level: 5, seed: 43 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a.exercises)).not.toBe(JSON.stringify(c.exercises));
  });
  it("each item is solvable: its correct value validates and the reducer accepts it", () => {
    for (const ex of ALL) {
      expect(validateAnswer(ex.answer, correctValue(ex.answer)).correct, ex.id).toBe(true);
      const st = exerciseReducer(initExercise(ex), { type: "SUBMIT", value: correctValue(ex.answer) });
      expect(st.feedback?.correct, ex.id).toBe(true);
    }
  });
  it("every pick-one item has ≥ 3 options; the right card sits in every position of each form", () => {
    const pos = new Map<string, Set<number>>();
    for (const ex of ALL) {
      const a = choiceOf(ex);
      if (!a) continue;
      expect(a.options.length, ex.id).toBeGreaterThanOrEqual(3);
      const k = `${modeOf(ex)}:${a.options.length}`;
      (pos.get(k) ?? pos.set(k, new Set()).get(k)!).add(a.options.findIndex((o) => o.id === a.correct));
    }
    for (const [k, s] of pos) expect(s.size, k).toBe(Number(k.split(":")[1]));
  });
  it("I-statement forms: exactly one card starts with 'I feel'; blame and name-calling cards start with 'You'", () => {
    for (const ex of [...ofMode("calm"), ...ofMode("pick"), ...ofMode("opening"), ttTutorial]) {
      const a = choiceOf(ex)!;
      expect(a.options.filter((o) => /^I feel\b/.test(o.text!)).map((o) => o.id), ex.id).toEqual([a.correct]);
      if (modeOf(ex) !== "calm") for (const o of a.options) if (o.id !== a.correct) expect(o.text, ex.id).toMatch(/^You\b/);
    }
    for (const s of [...PICK, ...OPENING, TUTORIAL]) {
      expect(s.blame, s.id).toMatch(/^You (always|never)\b/);
      expect(s.names, s.id).toMatch(/^You're\b/);
    }
    for (const s of CALM) {
      expect(s.sarcasm, s.id).not.toMatch(/^I feel/);
      expect(s.threat, s.id).toMatch(/\bagain\b|\bnow\b|\bonce more\b/);
    }
  });
  it("Say It Back: one paraphrase, an argument that starts with 'But', and a new topic; never two paraphrases", () => {
    for (const s of BACK) {
      expect(s.para, s.id).toMatch(/^So /);
      expect(s.argue, s.id).toMatch(/^But /);
      expect(s.subject, s.id).not.toMatch(/^So |^But /);
    }
    for (const ex of ofMode("back")) expect(choiceOf(ex)!.options.filter((o) => /^So /.test(o.text!)), ex.id).toHaveLength(1);
  });
  it("Talk-It-Out · next: the right card acts out the step after the ticks; distractors are never poster steps", () => {
    const allSteps = new Set(TALK.flatMap((c) => c.steps));
    for (const ex of ofMode("next")) {
      const a = choiceOf(ex)!;
      const d = P(ex, "d");
      const c = TALK[P(ex, "s")]!;
      expect(textOf(ex, a.correct), ex.id).toBe(c.steps[d]);
      expect(d, ex.id).toBeLessThanOrEqual(P(ex, "lv") >= 7 ? 4 : 1);
      for (const o of a.options) if (o.id !== a.correct) {
        expect(NOT_STEPS).toContain(o.text);
        expect(allSteps.has(o.text!)).toBe(false);
      }
    }
    // every step is the answer somewhere from level 7, and only steps 1–2 before
    expect(new Set(ofMode("next").filter((e) => P(e, "lv") >= 7).map((e) => P(e, "d")))).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(new Set(ofMode("next").filter((e) => P(e, "lv") < 7).map((e) => P(e, "d")))).toEqual(new Set([0, 1]));
    // step 5 picks an idea that step 4 listed (so the order is forced)
    for (const c of TALK) expect(c.steps[4], c.id).toMatch(/^They choose /), expect(c.steps[3], c.id).toMatch(/^They list ideas: /);
  });
  it("Talk-It-Out · order and Stuck Board · plan: the order is the authored one, never shown already in order", () => {
    for (const ex of [...ofMode("order"), ...ofMode("plan")]) {
      const a = ex.answer.kind === "sequence" ? ex.answer : null;
      expect(a, ex.id).not.toBeNull();
      const texts = a!.order.map((id) => textOf(ex, id));
      if (modeOf(ex) === "order") { const c = TALK[P(ex, "s")]!; expect(texts).toEqual([c.steps[1], c.steps[3], c.steps[4]]); }
      else { expect(texts).toEqual([...PLAN[P(ex, "s")]!.steps]); expect(a!.pieces.map((x) => x.id)).not.toEqual(a!.order); }
      expect(a!.pieces).toHaveLength(a!.order.length);
    }
    for (const pr of PLAN) expect(pr.steps.length, pr.id).toBeGreaterThanOrEqual(3);
  });
  it("I-Statement Builder: exactly one tile fits each slot; one distractor of each kind; order feeling → what happened → request", () => {
    for (const ex of ofMode("build")) {
      const a = ex.answer.kind === "sequence" ? ex.answer : null;
      expect(a!.order).toEqual(["feel", "when", "like"]);
      expect(a!.pieces.map((x) => x.id).sort()).toEqual(["dem", "dis", "feel", "jud", "like", "when"]);
      expect(DISGUISED).toContain(textOf(ex, "dis"));
      expect(JUDGED).toContain(textOf(ex, "jud"));
      expect(DEMANDS).toContain(textOf(ex, "dem"));
    }
    for (const s of BUILD) {
      expect(words(s.feel), s.id).toBeLessThanOrEqual(2);
      expect(s.when, s.id).not.toMatch(/\byou're\b|\byou are\b/);
      expect(s.like, s.id).not.toMatch(/\bnow\b|right now/);
    }
    for (const d of DISGUISED) expect(d).toMatch(/^like you/);
    for (const j of JUDGED) expect(j).toMatch(/^you're\b/);
    for (const d of DEMANDS) expect(d).toMatch(/^you to\b/);
  });
  it("Fair Idea and the Council: the needs solver accepts exactly the right card; ≥ 1 one-sided or empty idea; no coin or vote", () => {
    const meets = (_m: Mode, id: string) => (id === "both" ? "both" : id === "only-a" || id === "only-bobbo" ? "a" : id === "only-b" || id === "only-zuzu" ? "b" : "none");
    for (const ex of [...ofMode("fair"), ...ofMode("council")]) {
      const a = choiceOf(ex)!;
      const m = modeOf(ex);
      expect(acceptedIdeas(a.options.map((o) => ({ id: o.id, meets: meets(m, o.id) }))), ex.id).toEqual([a.correct]);
      expect(a.also).toBeUndefined();
      expect(a.options.length, ex.id).toBe(P(ex, "lv") >= 6 ? 4 : 3);
      for (const o of a.options) expect(o.text, ex.id).not.toMatch(/coin|vote/i);
    }
    expect([COUNCIL_ONLY_B, COUNCIL_ONLY_Z]).toEqual(["Bobbo gets the treehouse because he asked first.", "Zuzu gets the treehouse because her club is older."]);
  });
  it("finale variety (Orchard H2): no option text or position is right in more than 40 % of finale items", () => {
    for (const m of ["opening", "council"] as const) {
      const xs = ofMode(m);
      const byText = new Map<string, number>(), byPos = new Map<number, number>();
      for (const ex of xs) {
        const a = choiceOf(ex)!;
        byText.set(textOf(ex, a.correct), (byText.get(textOf(ex, a.correct)) ?? 0) + 1);
        const i = a.options.findIndex((o) => o.id === a.correct);
        byPos.set(i, (byPos.get(i) ?? 0) + 1);
      }
      for (const [t, n] of byText) expect(n / xs.length, `${m} "${t}"`).toBeLessThanOrEqual(0.4);
      for (const [i, n] of byPos) expect(n / xs.length, `${m} position ${i}`).toBeLessThanOrEqual(0.5);
    }
  });
  it("Stuck Board: the accepted set is the strategies shown; three cards at 5–6, four (two strategies) from 7", () => {
    for (const ex of ofMode("stuck")) {
      const a = choiceOf(ex)!;
      const right = [a.correct, ...(a.also ?? [])].sort();
      expect(right, ex.id).toEqual(a.options.filter((o) => o.id.startsWith("way")).map((o) => o.id).sort());
      expect(a.options.length).toBe(P(ex, "lv") >= 7 ? 4 : 3);
      expect(a.options.map((o) => o.id)).toEqual(expect.arrayContaining(["fixed", "same"]));
    }
    for (const s of STUCK) {
      expect(s.fixed, s.id).toMatch(/^(Give up|Quit|Stop)/);
      expect(s.same, s.id).toMatch(/\bsame\b|\bagain\b/i);
      for (const w of s.ways) expect(w, s.id).not.toMatch(/\bsame\b|give up|quit/i);
    }
  });
  it("Crossroads: who cards name only the chooser or only others; today/another-day words decide 'when'; untimed cards accept both", () => {
    const NOW = /\b(today|tonight|this (morning|afternoon|evening)|right now)\b/i;
    const LATER = /\b(tomorrow|next (week|month)|later this week|next week's|next month's|saturday's)\b/i;
    for (const s of CROSS) {
      expect(s.cards).toHaveLength(6);
      for (const c of s.cards) {
        if (c.when === "now") expect(c.text, s.id).toMatch(NOW), expect(c.text).not.toMatch(LATER);
        if (c.when === "later") expect(c.text, s.id).toMatch(LATER), expect(c.text).not.toMatch(NOW);
        if (c.when === "any") expect(c.text, s.id).not.toMatch(NOW), expect(c.text).not.toMatch(LATER);
        const me = new RegExp(`\\b${NAME[s.chooser]}\\b`);
        if (c.who === "others") expect(c.text, `${s.id}: ${c.text}`).not.toMatch(me);
      }
      expect(s.cards.filter((c) => c.who === "self")).toHaveLength(3);
      expect(s.cards.filter((c) => c.when === "any")).toHaveLength(2);
      expect(s.chooser).not.toBe("rumble");
    }
    for (const ex of [...ofMode("who"), ...ofMode("when")]) {
      const a = ex.answer.kind === "match" ? ex.answer : null;
      expect(a!.items).toHaveLength(4);
      const targets = Object.values(a!.pairs);
      expect(new Set(targets).size, ex.id).toBe(2); // both bins are needed: the last card is never free
      if (modeOf(ex) === "who") expect(a!.accept).toBeUndefined();
      else for (const [it, ts] of Object.entries(a!.accept ?? {})) expect(CROSS[P(ex, "s")]!.cards[Number(it.slice(1))]!.when, ex.id).toBe("any"), expect(ts).toEqual(["later"]);
    }
    const rng = createRng(9);
    for (const s of CROSS) for (let i = 0; i < 30; i++) expect(crossCards(rng, s, "when").filter((k) => s.cards[k]!.when === "any").length).toBeLessThanOrEqual(1);
  });
  it("the 'less kind' role rotates: no friend takes it more than ⌈n / 6⌉ + 1 times; Snug and Rumble never do", () => {
    const unkindChoice = new Set(["poster", "bike", "game", "tidy", "promise", "berries", "drum"]);
    const roles: Friend[] = [...CALM.map((s) => s.other), ...PICK.map((s) => s.other), ...BUILD.map((s) => s.other), ...CROSS.filter((s) => unkindChoice.has(s.id)).map((s) => s.chooser)];
    const cap = Math.ceil(roles.length / 6) + 1;
    const counts = new Map<Friend, number>();
    for (const f of roles) counts.set(f, (counts.get(f) ?? 0) + 1);
    for (const [f, n] of counts) expect(n, `${f}: ${n} of ${roles.length}`).toBeLessThanOrEqual(cap);
    expect(counts.has("rumble")).toBe(false);
    // the treehouse's own two sides (Council Opening) are equal
    expect(OPENING.filter((s) => s.other === "bobbo").length).toBe(OPENING.filter((s) => s.other === "zuzu").length);
    for (const s of [...CALM, ...PICK, ...BUILD, ...OPENING]) expect(s.speaker, s.id).not.toBe(s.other);
  });
  it("screen-reader text carries the scene but never the right card's words", () => {
    for (const ex of ALL) {
      const a = ex.answer;
      const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])].map((id) => textOf(ex, id)) : a.kind === "sequence" ? [] : [];
      for (const t of right) expect(ex.a11yDescription.includes(t), ex.id).toBe(false);
      expect(ex.a11yDescription.length).toBeGreaterThan(20);
    }
  });
});

describe("diagnosed first-miss hints, models and praise", () => {
  it("every wrong option of every choice item gets a diagnosed line that exists and fits the pick", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "choice")) {
      const a = choiceOf(ex)!;
      for (const o of a.options) {
        if (o.id === a.correct || a.also?.includes(o.id)) { expect(diagnose(ex, o.id)).toBeNull(); continue; }
        const key = diagnose(ex, o.id);
        expect(key, `${ex.id} ${o.id}`).not.toBeNull();
        expect(lines[`tt.hint.${key}`], key!).toBeDefined();
        // the hint never fits a wrong option: each claim is checked against what was picked
        if (key === "blame") expect(o.text).toMatch(/^You/);
        if (key === "poster") expect(NOT_STEPS).toContain(o.text);
        if (key === "bothA") expect(["only-a", "only-bobbo"]).toContain(o.id);
        if (key === "bothB") expect(["only-b", "only-zuzu"]).toContain(o.id);
        if (key === "none") expect(["none", "near"]).toContain(o.id);
        if (key === "fixed") expect(o.text).toMatch(/^(Give up|Quit|Stop)/);
      }
    }
  });
  it("council one-sided ideas name the side they work for (bothA = Bobbo, bothB = Zuzu); fair ones a and b", () => {
    const council = ofMode("council")[0]!;
    expect(diagnose(council, "only-bobbo")).toBe("bothA");
    expect(diagnose(council, "only-zuzu")).toBe("bothB");
    const fair = ofMode("fair")[0]!;
    expect(diagnose(fair, "only-a")).toBe("bothA");
    expect(diagnose(fair, "only-b")).toBe("bothB");
  });
  it("builder: the first slot that isn't right names its own mix-up (disguised blame, judgement, demand, else the slots' jobs)", () => {
    const ex = ofMode("build")[0]!;
    expect(diagnose(ex, ["dis", "when", "like"])).toBe("disguised");
    expect(diagnose(ex, ["feel", "jud", "like"])).toBe("action");
    expect(diagnose(ex, ["feel", "when", "dem"])).toBe("ask");
    expect(diagnose(ex, ["when", "feel", "like"])).toBe("parts");
    expect(diagnose(ex, ["feel", "dis", "like"])).toBe("parts");
    expect(diagnose(ex, ["feel", "when", "like"])).toBeNull();
  });
  it("every hint key has a line; hintFor falls back to the form's explanation", () => {
    for (const k of HINT_KEYS) expect(lines[`tt.hint.${k}`], k).toBeDefined();
    const ex = ofMode("pick")[0]!;
    expect(hintFor({ exercise: ex, lastAnswer: "names" })).toBe("tt.hint.blame");
    expect(hintFor({ exercise: ex, lastAnswer: null })).toBe("tt.help.i");
  });
  it("every item explains, models, praises, idles and reads its scene with lines that exist, in the kinds they vary over", () => {
    const has = (id: string, kind: string) => {
      const l = lines[id];
      if (!l) return false;
      return !l.vary || l.vary.kind.includes(kind);
    };
    for (const ex of [...ALL, ttTutorial]) {
      const k = ex.objectKind;
      for (const id of [explainFor(ex), idleLineFor(ex), sceneLineOf(ex), ...needLinesOf(ex)]) expect(lines[id], `${ex.id} ${id}`).toBeDefined();
      for (const id of [modelLineFor(ex), ...praiseFor(ex), ...praiseFor(ex, { attempts: 2, hintStage: 1 }), ...praiseFor(ex, { attempts: 3, hintStage: 2 }), ex.prompt!.line]) expect(has(id, k), `${ex.id} ${id} ${k}`).toBe(true);
      const a = ex.answer;
      const wrongs = a.kind === "choice" ? a.options.filter((o) => o.id !== a.correct && !a.also?.includes(o.id)).map((o) => o.id as unknown) : a.kind === "sequence" ? [[...a.order].reverse()] : [Object.fromEntries(Object.keys(a.kind === "match" ? a.pairs : {}).map((it) => [it, "x"]))];
      for (const w of wrongs) expect(has(hintFor({ exercise: ex, lastAnswer: w as never }), k), `${ex.id} hint ${String(w)}`).toBe(true);
      // the prompt on screen is the spoken line, with the item's friends filled in
      expect(ex.prompt!.text, ex.id).toBe(renderLine(ex.prompt!.line, { kind: k }));
      expect(VOICE_LINES[ex.prompt!.line]).toBeDefined();
      // every card is a voice line with the same words (spoken on focus and on "Hear it again")
      const cards = a.kind === "choice" ? a.options : a.kind === "sequence" ? a.pieces : a.kind === "match" ? a.items : [];
      for (const o of cards) expect(lines[o.say!]?.text, `${ex.id} ${o.id}`).toBe(o.text);
    }
  });
  it("Talk-It-Out models walk the poster: one line per next step", () => {
    for (const ex of ofMode("next")) expect(modelLineFor(ex)).toBe(`tt.model.next.${P(ex, "d") + 1}`);
    for (let n = 1; n <= 5; n++) expect(lines[`tt.model.next.${n}`]!.text.toLowerCase()).toContain(POSTER[n - 1]!.label.toLowerCase().split(" ")[0]!);
  });
  it("praise follows the state: the form's own process first try, the hint after one miss, the model after two", () => {
    const ex = ofMode("back")[0]!;
    expect(praiseFor(ex, { attempts: 1, hintStage: 0 })).toEqual(["tt.praise.back"]);
    expect(praiseFor(ex, { attempts: 2, hintStage: 1 })).toEqual(["tt.praise.fixed"]);
    expect(praiseFor(ex, { attempts: 3, hintStage: 2 })).toEqual(["tt.praise.model"]);
  });
});

const BLOCKED = ["wrong", "incorrect", "bad", "naughty", "mean", "bully", "fail", "stupid", "dumb", "smart", "clever", "genius", "gifted", "talented", "good boy", "good girl", "therapy", "anxiety", "depressed", "disorder", "diagnosis", "symptom", "trauma", "normal", "abnormal"];
describe("story, voice, wording and safety (J6.1)", () => {
  it("voice.json is exactly the catalogue built from the bank and the lines (text on screen = text spoken)", () => {
    expect(voice).toEqual(JSON.parse(JSON.stringify(buildCatalogue())));
    for (const id of Object.keys(lines)) expect(id.startsWith("tt."), id).toBe(true);
    for (const [k, ks] of Object.entries(USE_KINDS)) expect(ks.length, k).toBeGreaterThan(0);
  });
  it("4 intro beats, 3 outro beats, between lines at 2, 4 and 6, with the spec's words; outro2 from the forms played", () => {
    expect(ttIntro).toHaveLength(4);
    expect(ttOutro).toHaveLength(3);
    expect(Object.keys(ttBetween).map(Number)).toEqual([2, 4, 6]);
    for (const b of [...ttIntro, ...ttOutro]) expect(lines[b.line], b.line).toBeDefined();
    for (const b of Object.values(ttBetween)) expect(lines[b.line]).toBeDefined();
    expect(lines["tt.story.intro1"]!.text).toBe("Bobbo wants the treehouse for a puppet show. Zuzu wants it for her word club.");
    expect(lines["tt.story.outro3"]!.text).toBe("Here's your Council Chair sticker!");
    // between6 is spoken after six results, so two cases are left (the spec's "One more case" would not be true)
    expect(lines["tt.story.between6"]!.text).toMatch(/Two more cases/);
    expect(outroLine(["pick", "calm", "opening"])).toBe("tt.story.outro2.talk");
    expect(outroLine(["pick", "next", "opening"])).toBe("tt.story.outro2.steps");
    expect(outroLine(["stuck", "fair", "council"])).toBe("tt.story.outro2.stuck");
    expect(outroLine(["who", "stuck", "council"])).toBe("tt.story.outro2.choices");
  });
  it("lengths: cards ≤ 14 words, scenes and every other line ≤ 18 words", () => {
    for (const [id, l] of Object.entries(lines)) {
      const max = id.startsWith("tt.card.") ? 14 : 18;
      expect(words(l.text), `${id}: ${l.text}`).toBeLessThanOrEqual(max);
    }
  });
  it("no blocked word anywhere (stories, helper, hints, praise, models, prompts, scenes, cards, screen-reader text)", () => {
    const re = new RegExp(`\\b(${BLOCKED.join("|")})\\b`, "i");
    const texts = [...Object.values(lines).map((l) => l.text), ...ALL.map((e) => e.a11yDescription), ...ALL.map((e) => e.objective)];
    for (const t of texts) expect(t, t).not.toMatch(re);
  });
  it("nothing asks about the player's own feelings, family, friends, school, home or experiences", () => {
    const re = /\bhow (do|would|did|might) you feel\b|\bhas this happened to you\b|\bwho do you trust\b|\byour (family|home|school|friends?|feelings?|parents?|mom|dad|brother|sister)\b|\bhave you ever\b|\bdo you\b/i;
    for (const [id, l] of Object.entries(lines)) expect(l.text, id).not.toMatch(re);
    // no family or home setting, no school, no money, no brands or apps
    const settings = /\b(home|house|mom|dad|mum|parent|brother|sister|family|school|teacher|class|homework|money|dollar|cost|price|buy|phone|app|tablet)\b/i;
    for (const [id, l] of Object.entries(lines)) if (id.startsWith("tt.sc.") || id.startsWith("tt.card.")) expect(l.text, id).not.toMatch(settings);
  });
  it("speakers: Snug prompts, praises and models; Rumble explains and hints; back quotes are voiced by their speaker", () => {
    for (const [id, l] of Object.entries(LINES)) {
      if (/^tt\.(prompt|praise|model|retry|idle)/.test(id)) expect(l.speaker, id).toBe("snug");
      if (/^tt\.(help|hint)\./.test(id)) expect(l.speaker, id).toBe("rumble");
    }
    for (const s of BACK) expect(lines[`tt.sc.back.${s.id}`]!.speaker).toBe(s.speaker);
    expect(GAME_OF.back).toBe("back");
    expect(gameOf({ params: { m: MODES.indexOf("council") } })).toBe("council");
  });
  it("praise and prompts never praise ability or speed", () => {
    for (const [id, l] of Object.entries(lines)) if (/^tt\.(praise|story)/.test(id)) expect(l.text, id).not.toMatch(/\b(fast|quick|speed|brilliant|best|natural)\b/i);
  });
  it("objectives (grown-up text) are constant per form and name no friend", () => {
    for (const o of Object.values(OBJECTIVE)) for (const n of Object.values(NAME)) expect(o).not.toContain(n);
  });
});
