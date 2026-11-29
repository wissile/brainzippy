import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import cast from "../../src/audio/cast.json";
import { renderLine } from "../../src/audio/voiceLines";
import { getSkill, getWorld } from "../../src/content";
import { registry } from "../../src/content/registry";
import { type PlanInput, dayWorlds, planDay } from "../../src/daily/planner";
import { startWorldIndex } from "../../src/engine/pathProgress";
import { emptyDailyLog, type DailyPlanStop } from "../../src/engine/progressSchema";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise } from "../../src/engine/session";
import type { AnswerValue, Exercise } from "../../src/engine/types";
import { correctValue, lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { fireflyFestival, ffTutorial } from "../../src/games/firefly-festival/definition";
import {
  BAND, FF_LEVELS, FF_MAX_LEVEL, FORMS, GAME_OF, IDEAS, type Form, SKILL_OF, codeOf, counterSpecOf, evOf, formOf, fruitOf, gameOf, givenDance, gridOf,
  paletteOf, patternOf, progOf, ruleOf, ruleOfArt, scriptsOf, solutionDance, targetOf, testsOf,
} from "../../src/games/firefly-festival/generator";
import { HINT_KEYS, alongStepsFor, diagnose, explainFor, explainKey, hintFor, hintLine, idleFor, modelTapFor, praiseFor } from "../../src/games/firefly-festival/hints";
import {
  type Beat, BOTH, type Dance, danceAnswer, type Ev, FRUIT_IDS, type Rule, type Script, counterMistakes, counterProgram, danceValue, decodeRle, diagnoseCounter, diagnoseDance, diagnoseLantern,
  diagnoseListen, diagnoseRoute, diagnoseRules, diagnoseWire, encodeOptions, failing, finalValue, firstOnly, fixVerdict, holds, invertGrid, litCells, mirrorGrid, packGrid, react,
  readDance, readRule, readWire, rleRow, ruleId, rulesValue, runBlocks, runCounter, runDance, runShow, runTests, sortFruit, wireValue,
} from "../../src/games/firefly-festival/logic";
import { allPaths, toPathDef } from "../../src/paths/registry";
import { planWithPath } from "../../src/paths/plan";
import voice from "../../src/games/firefly-festival/voice.json";

const lines = voice.lines as Record<string, { text: string; vary?: Record<string, string[]>; speaker?: string }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 11);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= FF_MAX_LEVEL; level++) ALL.push(...generateBand(fireflyFestival, level, seed, BAND));
const ofForm = (f: Form) => ALL.filter((e) => formOf(e) === f);
const submit = (ex: Exercise, value: AnswerValue) => exerciseReducer(initExercise(ex), { type: "SUBMIT", value });
const choiceOf = (ex: Exercise) => (ex.answer.kind === "choice" ? ex.answer : null)!;
const wrongWith = (ex: Exercise, w: number) => choiceOf(ex).options.find((_, i) => ex.params?.[`w${i}`] === w)!.id;

describe("registry, definition and the daily plan", () => {
  it("is registered in the cs library, ages 10–12, host Toggle with Fenn and Rumble, with its skills and the ff prefix", () => {
    const w = getWorld("firefly-festival")!;
    expect(w.subject).toBe("cs");
    expect([...w.ages]).toEqual([10, 12]);
    expect(w.characters).toEqual(["toggle", "fenn", "rumble"]);
    expect(w.maxLevel).toBe(FF_MAX_LEVEL);
    for (const s of fireflyFestival.skillIds) expect(getSkill(s), s).toBeDefined();
    expect([...w.skills].sort()).toEqual([...fireflyFestival.skillIds].sort());
    expect(EXERCISE_PREFIX["firefly-festival"]).toBe("ff");
  });
  it("every prerequisite is taught in this world or assumed by age for a 9–11 child (no cross-world gate)", () => {
    for (const s of fireflyFestival.skillIds)
      for (const q of getSkill(s)!.prerequisites) {
        const inWorld = fireflyFestival.skillIds.includes(q);
        expect(inWorld || getSkill(q)!.ages[1] <= 9, `${s} → ${q}`).toBe(true);
      }
    // the planned link cs.loop.debug → cs.cond.events is kept: the Firefly Dance "fix" items teach cs.loop.debug here
    expect(getSkill("cs.cond.events")!.prerequisites).toEqual(["cs.loop.debug"]);
    expect(ofForm("fix").every((e) => e.skillId === "cs.loop.debug")).toBe(true);
  });
  it("a new 11-year-old (band 9–11) and a new 12-year-old (band 12–14) can play it on day one; the path starts here at 11 and 12", () => {
    for (const band of [[9, 11], [12, 14]] as const) {
      const input: PlanInput = { day: "2026-11-28", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("firefly-festival");
      const stored = planDay(input).map((x): DailyPlanStop => ({ w: x.world, k: x.kind, ...(x.options ? { o: x.options } : {}) }));
      const withPath = planWithPath(stored, { world: "firefly-festival", warm: null }, true);
      expect(withPath.some((x) => x.w === "firefly-festival" && x.k !== "pick"), `band ${band}`).toBe(true);
    }
    const def = toPathDef(allPaths().find((p) => p.id === "cs")!);
    expect(def.worlds[startWorldIndex(def, 11)]!.id).toBe("firefly-festival");
    expect(def.worlds[startWorldIndex(def, 12)]!.id).toBe("firefly-festival");
  });
  it("has 9 levels and exactly one tutorial (difficulty 1): repeat [yellow, dark], three rounds", () => {
    expect(FF_MAX_LEVEL + 1).toBe(9);
    expect(fireflyFestival.exercises.filter((e) => e.tutorial)).toEqual([ffTutorial]);
    expect(ffTutorial.difficulty).toBe(1);
    expect(formOf(ffTutorial)).toBe("count");
    expect(targetOf(ffTutorial)).toEqual(["Y", "D", "Y", "D", "Y", "D"]);
    expect(lintExercise(ffTutorial)).toEqual([]);
  });
});

describe("level table: inner games, variety, new ideas and pacing", () => {
  it("level 0 is one inner game (Firefly Dance) and every band ends with a finale", () => {
    expect(new Set(FF_LEVELS[0]!.forms.map((f) => GAME_OF[f]))).toEqual(new Set(["dance"]));
    for (const seed of SEEDS.slice(0, 10))
      for (let l = 0; l <= FF_MAX_LEVEL; l++) {
        const band = generateBand(fireflyFestival, l, seed, BAND);
        expect(band[BAND - 1]!.closer, `L${l}`).toBe(true);
        expect(band.slice(0, -1).some((e) => e.closer)).toBe(false);
        expect(["show", "ptest", "pfix"]).toContain(formOf(band[BAND - 1]!));
      }
  });
  it("from level 1 every band mixes ≥ 2 inner games, at most 4 items of one inner game", () => {
    for (let l = 0; l <= FF_MAX_LEVEL; l++) {
      const band = generateBand(fireflyFestival, l, SEEDS[0]!, BAND).filter((e) => !e.closer);
      const counts = new Map<string, number>();
      for (const e of band) counts.set(gameOf(e), (counts.get(gameOf(e)) ?? 0) + 1);
      if (l >= 1) expect(counts.size, `L${l}`).toBeGreaterThanOrEqual(2);
      if (l >= 1) expect(Math.max(...counts.values()), `L${l}`).toBeLessThanOrEqual(4);
      // level 0 has one inner game, but two item types (count, predict): never one repeated item type
      expect(new Set(band.map(formOf)).size).toBeGreaterThanOrEqual(2);
    }
  });
  it("each level adds at most 3 new ideas, and every new form, finale and parameter is one of them (counted honestly)", () => {
    const seenForms = new Set<string>();
    for (let l = 0; l <= FF_MAX_LEVEL; l++) {
      const p = FF_LEVELS[l]!;
      const prev = l > 0 ? FF_LEVELS[l - 1]! : null;
      expect(IDEAS[l]!.length, `L${l}`).toBeLessThanOrEqual(3);
      const fresh = [...p.forms, ...p.closers].filter((f) => !seenForms.has(f));
      [...p.forms, ...p.closers].forEach((f) => seenForms.add(f));
      for (const f of fresh) expect(IDEAS[l], `L${l} new form ${f}`).toContain(f);
      const flags: [boolean, string][] = [
        [p.share && !prev?.share, "shared-hats"],
        [p.families.includes("boundary") && !prev?.families.includes("boundary"), "or-more"],
        [p.conds.some((c) => c.k === "wt" && c.op === "ge") && !prev?.conds.some((c) => c.k === "wt" && c.op === "ge"), "or-more"],
        [(p.rulesElif && !prev?.rulesElif) || (p.families.includes("elif") && !prev?.families.includes("elif")), "rules-elif"],
        [(p.lantern === 5 && prev?.lantern !== 5) || (p.wireFlies === 3 && prev?.wireFlies !== 3), "more-pieces"],
      ];
      for (const [isNew, idea] of flags) if (isNew) expect(IDEAS[l], `L${l} ${idea}`).toContain(idea);
    }
  });
  it("an all-first-try round climbs at most two bands, and never meets more than two NEW inner games", () => {
    expect(fireflyFestival.progression.stepUpAfter).toBe(3);
    for (let l = 0; l <= FF_MAX_LEVEL; l++) {
      const have = new Set(FF_LEVELS[l]!.forms.map((f) => GAME_OF[f]));
      const add = new Set<string>();
      for (const k of [l + 1, l + 2]) for (const f of FF_LEVELS[Math.min(FF_MAX_LEVEL, k)]!.forms) if (!have.has(GAME_OF[f])) add.add(GAME_OF[f]);
      expect(add.size, `from L${l}`).toBeLessThanOrEqual(2);
    }
  });
  it("Fenn explains each form (and else-if rules) the first time it appears in a round", () => {
    const round = buildRound(fireflyFestival, { level: 4, seed: 99 });
    const pool = round.exercises;
    const wire = pool.find((e) => formOf(e) === "wire")!;
    const decode = pool.filter((e) => formOf(e) === "decode");
    expect(shouldExplain(wire, [decode[0]!.id], pool, 1, explainKey)).toBe(true);
    expect(shouldExplain(decode[1]!, [decode[0]!.id], pool, 1, explainKey)).toBe(false);
    const elif = ALL.find((e) => formOf(e) === "rules" && e.params?.elif === 1)!;
    const plain = ALL.find((e) => formOf(e) === "rules" && e.params?.elif === 0)!;
    expect(explainKey(elif)).not.toBe(explainKey(plain));
    for (const f of FORMS) expect(lines[explainFor(ofForm(f)[0]!)], f).toBeDefined();
    expect(lines[explainFor(elif)]!.text).toMatch(/first true rule wins/);
    const edge = ALL.find((e) => formOf(e) === "route" && ruleOf(e).c1.k === "wt" && (ruleOf(e).c1 as { op: string }).op === "ge")!;
    expect(explainKey(edge)).toBe("route:or-more");
    expect(lines[explainFor(edge)]!.text).toMatch(/100 g or more includes exactly 100 g/);
    // the edge idea first appears at level 4 (IDEAS), never earlier
    for (const e of ALL) if (explainKey(e).endsWith(":or-more")) expect(e.params!.lv!).toBeGreaterThanOrEqual(4);
  });
  it("hint choice is by FORM: the first item of every form in a round is explained with that form's own line (the edge only adds to it)", () => {
    const own = (e: Exercise) => (formOf(e) === "rules" && e.params?.elif === 1 ? "ff.help.rules.elif" : `ff.help.${formOf(e)}`);
    for (const seed of SEEDS.slice(0, 20))
      for (let level = 0; level <= FF_MAX_LEVEL; level++) {
        const pool = buildRound(fireflyFestival, { level, seed }).exercises;
        const played: string[] = [];
        const met = new Set<string>();
        for (const e of pool) {
          const first = !met.has(own(e));
          if (first) {
            // never silent: the first item of a form is always explained, and with a line of its own form
            expect(shouldExplain(e, played, pool, played.length + 1, explainKey), `${e.id}`).toBe(true);
            expect(explainFor(e) === own(e) || explainFor(e) === `${own(e)}.ormore`, `${e.id} → ${explainFor(e)}`).toBe(true);
            expect(lines[explainFor(e)], explainFor(e)).toBeDefined();
          }
          met.add(own(e));
          played.push(e.id);
        }
      }
    // every edge line still explains its form AND the edge
    for (const f of ["route", "elif", "rules", "ptest", "pfix"]) expect(lines[`ff.help.${f}.ormore`]!.text, f).toMatch(/100 g or more includes/);
    expect(lines["ff.help.rules.elif.ormore"]!.text).toMatch(/first true rule wins/);
    expect(lines["ff.help.elif.ormore"]!.text).toMatch(/first true one decides/);
    // Bug Patrol's boundary bugs explain the edge (content review #3)
    for (const e of ofForm("ptest").filter((x) => x.params?.fam === 2)) expect(explainFor(e)).toBe("ff.help.ptest.ormore");
  });
  it("the world doc's level table lists exactly the forms the generator serves (docs = code)", () => {
    const doc = readFileSync("docs/worlds/firefly-festival.md", "utf8");
    for (let l = 0; l <= FF_MAX_LEVEL; l++) {
      const row = doc.split("\n").find((r) => r.startsWith(`| ${l} |`));
      expect(row, `doc row for L${l}`).toBeDefined();
      const forms = new Set([...row!.matchAll(/`([a-z]+)`/g)].map((m) => m[1]!).filter((x) => (FORMS as readonly string[]).includes(x)));
      expect(forms, `L${l}`).toEqual(new Set([...FF_LEVELS[l]!.forms, ...FF_LEVELS[l]!.closers]));
    }
  });
  it("the doc's CSTA codes per skill are exactly those in docs/curriculum/computer-science.md §2", () => {
    const cur = readFileSync("docs/curriculum/computer-science.md", "utf8");
    const doc = readFileSync("docs/worlds/firefly-festival.md", "utf8");
    for (const s of fireflyFestival.skillIds) {
      const curRow = cur.split("\n").find((r) => r.startsWith(`| \`${s}\``))!;
      const docRow = doc.split("\n").find((r) => r.startsWith(`| \`${s}\``));
      expect(docRow, s).toBeDefined();
      const codes = (r: string) => new Set([...r.matchAll(/\b(?:\d[AB]?|E\d|EK|MS|HS)-[A-Z]{2,3}-[A-Z0-9-]+\b/g)].map((m) => m[0]));
      expect(codes(docRow!), s).toEqual(codes(curRow));
    }
  });
});

describe("generator: determinism, lint, ids, prompts and voice", () => {
  it("same seed → same round; every level × 50 seeds lints, uses a declared skill, ff- ids", () => {
    expect(buildRound(fireflyFestival, { level: 6, seed: 5 })).toEqual(buildRound(fireflyFestival, { level: 6, seed: 5 }));
    for (const ex of ALL) {
      expect(lintExercise(ex), ex.id).toEqual([]);
      expect(fireflyFestival.skillIds).toContain(ex.skillId);
      expect(ex.skillId).toBe(SKILL_OF[formOf(ex)]);
      expect(ex.id).toMatch(/^ff-[a-z]+(-[a-z0-9]+)?-l\d+n\d+$/);
      expect(ex.variety).toBe(GAME_OF[formOf(ex)]);
    }
    expect(new Set(ALL.map(formOf))).toEqual(new Set(FORMS));
  });
  it("captions match speech: every prompt's text is its voice line rendered, and vary covers every value", () => {
    for (const ex of [...ALL, ffTutorial]) {
      const p = ex.prompt!;
      const line = lines[p.line];
      expect(line, p.line).toBeDefined();
      for (const [k, v] of Object.entries(p.vars ?? {})) expect(line!.vary?.[k], `${p.line} ${k}`).toContain(String(v));
      expect(renderLine(p.line, (p.vars ?? {}) as Record<string, string>)).toBe(p.text);
    }
  });
  it("voice: every line has a cast speaker; lines are short; praise is about process, never ability or speed", () => {
    const speakers = Object.keys((cast as { speakers: Record<string, unknown> }).speakers);
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("ff."), id).toBe(true);
      expect(speakers, id).toContain(l.speaker);
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(26);
      expect(l.text.toLowerCase(), id).not.toMatch(/smart|genius|clever|brilliant|fast|quick/);
      const vars = [...l.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
      for (const v of vars) expect(l.vary?.[v]?.length, `${id} {${v}}`).toBeGreaterThan(0);
      if (l.vary) expect(Object.values(l.vary).reduce((n, xs) => n * xs.length, 1), id).toBeLessThan(150);
    }
  });
  it("objectives never contain the answer", () => {
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind === "choice") expect(ex.objective.toLowerCase()).not.toContain((a.options.find((o) => o.id === a.correct)!.text ?? "").toLowerCase());
      if (a.kind === "number") expect(ex.objective).not.toMatch(new RegExp(`\\b${a.value}\\b`));
    }
  });
  it("the right answer is never in a fixed place: every option position holds it for every pick-one form", () => {
    for (const f of ["predict", "show", "order", "ptest", "pfix", "encode", "route", "elif"] as Form[]) {
      const pos = new Set(ofForm(f).map((e) => choiceOf(e).options.findIndex((o) => o.id === choiceOf(e).correct)));
      const n = Math.min(...ofForm(f).map((e) => choiceOf(e).options.length - (f === "ptest" || f === "route" ? 1 : 0)));
      for (let i = 0; i < n; i++) expect(pos.has(i), `${f} position ${i}`).toBe(true);
    }
    // the misconception extras ("Both crates", "None: it works") are never right
    for (const e of [...ofForm("route"), ...ofForm("ptest")]) expect([BOTH, "none"]).not.toContain(choiceOf(e).correct);
  });
});

describe("interpreters", () => {
  it("repeat runs its body n times (nested too), stops runaway programs, ignores empty slots", () => {
    expect(runBlocks([{ t: "repeat", n: 3, body: [{ t: "beat", b: "Y" }, { t: "beat", b: "D" }] }])).toEqual(["Y", "D", "Y", "D", "Y", "D"]);
    expect(runBlocks([{ t: "repeat", n: 2, body: [{ t: "repeat", n: 2, body: [{ t: "beat", b: "G" }] }, { t: "beat", b: "D" }] }])).toEqual(["G", "G", "D", "G", "G", "D"]);
    expect(runBlocks([{ t: "repeat", n: 1000, body: [{ t: "beat", b: "Y" }] }]).length).toBe(64);
    expect(runDance({ count: 2, body: ["Y", null, "D"] })).toEqual(["Y", "D", "Y", "D"]);
    expect(firstOnly({ count: 3, body: ["Y", "D"] })).toEqual(["Y", "Y", "Y", "D"]);
  });
  it("events: every script whose hat matches runs (not the top one); tap hats hear only their own firefly", () => {
    const s: Script[] = [{ fly: "a", hat: "moon" }, { fly: "b", hat: "drum" }, { fly: "c", hat: "drum" }];
    expect(react(s, "drum")).toEqual(["b", "c"]);
    expect(react([{ fly: "a", hat: "tap" }, { fly: "b", hat: "tap" }], "tapb")).toEqual(["b"]);
    expect(runShow(s, ["moon", "start"])).toEqual([["a"], []]);
  });
  it("sorter: exactly one crate per fruit; the first true rule wins; boundaries are exact", () => {
    const r: Rule = { c1: { k: "col", c: "red" }, b1: "L", c2: { k: "wt", op: "gt", g: 100 }, b2: "M", els: "R" };
    expect(sortFruit(r, "apple")).toBe("L"); // red AND over 100 g: the first rule decides
    expect(sortFruit(r, "pear")).toBe("M");
    expect(sortFruit(r, "lime")).toBe("R");
    expect(holds({ k: "wt", op: "gt", g: 100 }, "lemon")).toBe(false);
    expect(holds({ k: "wt", op: "ge", g: 100 }, "lemon")).toBe(true);
  });
  it("run-length codes start with dark and round-trip; binary misreadings are distinct pictures", () => {
    expect(rleRow("01110")).toEqual([1, 3, 1]);
    expect(rleRow("11001")).toEqual([0, 2, 2, 1]);
    expect(rleRow("00000")).toEqual([5]);
    for (const row of ["01010", "11111", "10001", "11011", "00100"]) expect(decodeRle(rleRow(row), 5)).toBe(row);
    expect(decodeRle([2, 2], 5)).toBeNull();
    const g = ["1100", "0110", "0011", "0000"];
    expect(litCells(invertGrid(g))).not.toEqual(litCells(g));
    expect(mirrorGrid(g)[0]).toBe("0011");
    expect(packGrid(g)[2]).toBe("1100");
  });
  it("counter: set stores a value (not a formula); if resets run when they become true", () => {
    const formula = counterProgram({ kind: "formula", start: 3, step: 1, opens: 2, k: 5, ask: "total", op: "add", b: 2 });
    expect(finalValue(formula, 2, "total")).toBe(5);
    expect(finalValue(formula, 2, "visitors")).toBe(5);
    const reset = counterProgram({ kind: "reset", start: 0, step: 1, opens: 7, k: 5, ask: "visitors", op: "add", b: 0 });
    expect(runCounter(reset, 7).map((h) => h.visitors)).toEqual([0, 1, 2, 3, 4, 0, 1, 2]);
    expect(finalValue(reset, 7, "lanterns")).toBe(1);
  });
});

describe("every answer is checked by running a program", () => {
  it("dance builds: the intended program's run is the answer; any program that performs right passes; a wrong run is submittable and wrong", () => {
    for (const ex of [...ofForm("count"), ...ofForm("build"), ...ofForm("fix")]) {
      const sol = solutionDance(ex);
      const target = targetOf(ex);
      expect(validateAnswer(ex.answer, danceValue(target, sol)).correct, ex.id).toBe(true);
      expect(validateAnswer(ex.answer, correctValue(ex.answer)).correct).toBe(true);
      expect(runDance(readDance(correctValue(ex.answer), ex.params!.k!))).toEqual(target); // the model is a working program
      const extra = submit(ex, danceValue(target, { ...sol, count: sol.count + 1 }));
      expect(extra.attempts).toBe(1);
      expect(extra.feedback?.correct).toBe(false);
      if (ex.params?.gn !== undefined) expect(validateAnswer(ex.answer, danceValue(target, givenDance(ex)!)).correct, `${ex.id} given program is buggy`).toBe(false);
    }
    // any program with the same performance passes (no single canonical answer): six yellow blinks from repeat 3 [Y Y]
    // are just as right as repeat 6 [Y _]; repeat 2 [Y Y] is not
    const six: Beat[] = ["Y", "Y", "Y", "Y", "Y", "Y"];
    const answer = danceAnswer(six, { count: 3, body: ["Y", "Y"] });
    expect(validateAnswer(answer, danceValue(six, { count: 6, body: ["Y", null] })).correct).toBe(true);
    expect(validateAnswer(answer, danceValue(six, { count: 2, body: ["Y", "Y"] })).correct).toBe(false);
    expect(validateAnswer(answer, danceValue(six, { count: 4, body: ["Y", "Y"] })).correct).toBe(false); // longer run: "more"
  });
  it("predict / show: exactly one option's run is the program's / the cue card's", () => {
    for (const ex of ofForm("predict")) {
      const run = runDance(solutionDance(ex)).join("");
      expect(choiceOf(ex).options.filter((o) => patternOf(o.art).join("") === run).map((o) => o.id)).toEqual([choiceOf(ex).correct]);
    }
    for (const ex of ofForm("show")) {
      const cue = targetOf(ex).join("");
      expect(choiceOf(ex).options.filter((o) => runDance(progOf(o.art)).join("") === cue).map((o) => o.id)).toEqual([choiceOf(ex).correct]);
    }
  });
  it("listen / order / wire: answers come from running the scripts", () => {
    for (const ex of ofForm("listen")) {
      const lit = react(scriptsOf(ex), evOf(ex.params?.ev));
      expect(ex.answer.kind === "set" && [...ex.answer.correct].sort()).toEqual([...lit].sort());
      expect(lit.length).toBeGreaterThan(0);
      expect(lit.length).toBeLessThan(ex.params!.nf!);
    }
    // half the listen items leave the TOP script silent (screen-order misconception is testable)
    expect(ofForm("listen").filter((e) => !(e.answer.kind === "set" && e.answer.correct.includes("a"))).length).toBeGreaterThan(ofForm("listen").length / 3);
    for (const ex of ofForm("order")) {
      const seq = runShow(scriptsOf(ex), [evOf(ex.params?.e1), evOf(ex.params?.e2)]).flat().join("");
      const c = choiceOf(ex);
      expect(c.options.find((o) => o.id === c.correct)!.art).toBe(`ord~${seq}`);
      expect(c.options.find((o) => o.id === wrongWith(ex, 1))!.art).toBe(`ord~${[...seq].sort().join("")}`); // screen order differs
    }
    for (const ex of ofForm("wire")) {
      const sol = scriptsOf(ex);
      const events: Ev[] = Array.from({ length: ex.params!.ne! }, (_, i) => evOf(ex.params?.[`e${i}`]));
      expect(validateAnswer(ex.answer, wireValue(sol, events)).correct).toBe(true);
      const allStart = sol.map((s) => ({ ...s, hat: "start" as const }));
      expect(validateAnswer(ex.answer, wireValue(allStart, events)).correct).toBe(false);
      expect(readWire(correctValue(ex.answer), sol.map((s) => s.fly))).toEqual(sol);
    }
  });
  it("route / rules: the crate comes from running the rule; the goal is the only palette program that sorts every test", () => {
    for (const ex of [...ofForm("route"), ...ofForm("elif")]) expect(choiceOf(ex).correct).toBe(sortFruit(ruleOf(ex), fruitOf(ex)));
    // else-if items mostly use fruit for which BOTH conditions hold (the first true rule wins)
    const elif = ofForm("elif");
    expect(elif.filter((e) => holds(ruleOf(e).c1, fruitOf(e)) && holds(ruleOf(e).c2!, fruitOf(e))).length).toBeGreaterThan(elif.length / 3);
    for (const ex of ofForm("rules")) {
      const goal = ruleOf(ex);
      const tests = testsOf(ex);
      const want = runTests(goal, tests).join();
      expect(validateAnswer(ex.answer, rulesValue(goal, tests)).correct).toBe(true);
      const conds = paletteOf(ex);
      const bins = goal.c2 ? (["L", "M", "R"] as const) : (["L", "R"] as const);
      let passing = 0;
      for (const c1 of conds) for (const b1 of bins) for (const els of bins) {
        if (goal.c2) { for (const c2 of conds) for (const b2 of bins) if (runTests({ c1, b1, c2, b2, els }, tests).join() === want) passing++; }
        else if (runTests({ c1, b1, els }, tests).join() === want) passing++;
      }
      expect(passing, ex.id).toBe(1);
      expect(ruleId(readRule(correctValue(ex.answer))!)).toBe(ruleId(goal));
    }
  });
  it("Bug Patrol: exactly one test catches the bug; exactly one fix passes every test (each candidate is run)", () => {
    for (const ex of ofForm("ptest")) {
      const bad = failing(ruleOf(ex, "x"), ruleOf(ex, "g"), testsOf(ex));
      expect(bad, ex.id).toHaveLength(1);
      expect(choiceOf(ex).correct).toBe(`t${bad[0]}`);
    }
    for (const ex of ofForm("pfix")) {
      const goal = ruleOf(ex, "g");
      const buggy = ruleOf(ex, "x");
      const verdicts = choiceOf(ex).options.map((o) => fixVerdict(ruleOfArt(o.art)!, goal, testsOf(ex), buggy));
      expect(verdicts.filter((v) => v === "fixed")).toHaveLength(1);
      expect(new Set(verdicts)).toEqual(new Set(["fixed", "breaks", "still"]));
      expect(choiceOf(ex).options[verdicts.indexOf("fixed")]!.id).toBe(choiceOf(ex).correct);
    }
  });
  it("Bug Patrol fix: the right fix sorts every fruit like the goal card (not just the four tests), and is always offered", () => {
    expect(ofForm("pfix").length).toBeGreaterThan(30);
    for (const ex of ofForm("pfix")) {
      const goal = ruleOf(ex, "g");
      const right = ruleOfArt(choiceOf(ex).options.find((o) => o.id === choiceOf(ex).correct)!.art)!;
      for (const f of FRUIT_IDS) expect(sortFruit(right, f), `${ex.id} ${f}`).toBe(sortFruit(goal, f));
      // no other option passes all four tests
      expect(choiceOf(ex).options.filter((o) => failing(ruleOfArt(o.art)!, goal, testsOf(ex)).length === 0)).toHaveLength(1);
    }
  });
  it("lanterns: decode = the lit cells; exactly one encode option decodes to the row", () => {
    for (const ex of [...ofForm("decode"), ...ofForm("rle")]) expect(ex.answer.kind === "set" && [...ex.answer.correct].sort()).toEqual(litCells(gridOf(ex)).sort());
    for (const ex of ofForm("encode")) {
      const row = gridOf(ex)[ex.params!.row!]!;
      const ok = choiceOf(ex).options.filter((o) => decodeRle(codeOf(o.art), 5) === row);
      expect(ok.map((o) => o.id)).toEqual([choiceOf(ex).correct]);
      expect(choiceOf(ex).options.length).toBeGreaterThanOrEqual(3);
    }
    expect(ofForm("encode").some((e) => gridOf(e)[e.params!.row!]![0] === "1")).toBe(true); // rows that start lit (the leading 0)
  });
  it("counter: the answer is the program's final value; typical mistakes differ from it", () => {
    for (const ex of [...ofForm("tally"), ...ofForm("reset"), ...ofForm("formula")]) {
      const s = counterSpecOf(ex);
      expect(ex.answer.kind === "number" && ex.answer.value).toBe(finalValue(counterProgram(s), s.opens, s.ask));
      for (const m of counterMistakes(s)) expect(m.value).not.toBe(ex.answer.kind === "number" ? ex.answer.value : -1);
    }
  });
});

describe("diagnosis: typical wrong answers are submittable and get a hint that fits the item", () => {
  const firstMiss = (ex: Exercise, value: AnswerValue) => {
    const s = submit(ex, value);
    expect(s.attempts, `${ex.id} submittable`).toBe(1);
    expect(s.feedback?.correct).toBe(false);
    return { key: diagnose(ex, value), line: hintFor(s), text: lines[hintFor(s)]!.text };
  };
  it("repeat off-by-one: one round too many → 'extra' (count, build, predict, show)", () => {
    const c = ofForm("count")[0]!;
    const sol = solutionDance(c);
    const m = firstMiss(c, danceValue(targetOf(c), { ...sol, count: sol.count + 1 }));
    expect(m.key).toBe("extra");
    expect(m.text).toMatch(/One round too many/);
    const b = ofForm("build")[3]!;
    expect(firstMiss(b, danceValue(targetOf(b), { ...solutionDance(b), count: solutionDance(b).count + 1 })).text).toMatch(/One round too many/);
    expect(firstMiss(b, danceValue(targetOf(b), { ...solutionDance(b), count: targetOf(b).length })).key).toBe("beats");
    const p = ofForm("predict")[0]!;
    expect(firstMiss(p, wrongWith(p, 1)).text).toMatch(/one round too many/);
    expect(firstMiss(p, wrongWith(p, 2)).text).toMatch(/whole body repeats/);
    const sh = ofForm("show")[0]!;
    expect(firstMiss(sh, wrongWith(sh, 1)).text).toMatch(/one round too many/);
  });
  it("dance body mistakes: empty body, wrong order, and fixing the wrong part of a buggy program", () => {
    const b = ofForm("build").find((e) => new Set(solutionDance(e).body).size === solutionDance(e).body.length)!;
    const sol = solutionDance(b);
    expect(firstMiss(b, danceValue(targetOf(b), { count: sol.count, body: sol.body.map(() => null) })).key).toBe("empty");
    expect(firstMiss(b, danceValue(targetOf(b), { count: sol.count, body: [...sol.body].reverse() })).key).toBe("order");
    const fixBody = ofForm("fix").find((e) => givenDance(e)!.count === solutionDance(e).count)!;
    const g = givenDance(fixBody)!;
    const m = firstMiss(fixBody, danceValue(targetOf(fixBody), { ...g, count: g.count + 1 }));
    expect(m.key).toBe("fixcount");
    expect(m.text).toMatch(/inside the body/);
    const fixCount = ofForm("fix").find((e) => givenDance(e)!.count !== solutionDance(e).count)!;
    const g2 = givenDance(fixCount)!;
    const other: Beat = g2.body[0] === "Y" ? "G" : "Y";
    const m2 = firstMiss(fixCount, danceValue(targetOf(fixCount), { ...g2, body: [other, ...g2.body.slice(1)] }));
    expect(m2.key).toBe("fixbody");
    expect(m2.text).toMatch(/the count is the bug/);
  });
  it("events in screen order: listen 'all' / 'top' and order 'screen'; wire 'start' and 'swap'", () => {
    const l = ofForm("listen").find((e) => e.answer.kind === "set" && !e.answer.correct.includes("a"))!;
    expect(firstMiss(l, scriptsOf(l).map((s) => s.fly)).key).toBe("all");
    expect(firstMiss(l, ["a"]).text).toMatch(/top doesn't make a script run/);
    const shared = ofForm("listen").find((e) => e.answer.kind === "set" && e.answer.correct.length === 2)!;
    const sharedRight = shared.answer.kind === "set" ? shared.answer.correct : [];
    expect(firstMiss(shared, [sharedRight[0]!]).key).toBe("missed");
    const o = ofForm("order")[0]!;
    expect(firstMiss(o, wrongWith(o, 1)).text).toMatch(/don't run in screen order/);
    expect(firstMiss(o, wrongWith(o, 2)).key).toBe("all");
    const w = ofForm("wire").find((e) => e.params?.nf === 2)!;
    const sol = scriptsOf(w);
    const events: Ev[] = Array.from({ length: w.params!.ne! }, (_, i) => evOf(w.params?.[`e${i}`]));
    expect(firstMiss(w, wireValue(sol.map((s) => ({ ...s, hat: "start" })), events)).text).toMatch(/runs once, at the very start/);
    const swapped = [{ ...sol[0]!, hat: sol[1]!.hat }, { ...sol[1]!, hat: sol[0]!.hat }];
    expect(firstMiss(w, wireValue(swapped, events)).key).toBe(swapped.some((s) => s.hat === "tap") ? expect.stringMatching(/swap|tapme/) : "swap");
    expect(firstMiss(w, wireValue([{ ...sol[0]!, hat: null }, sol[1]!], events)).key).toBe("nohat");
  });
  it("if runs both branches: route 'both'; the condition misread; else-if 'last match wins'", () => {
    const r = ofForm("route")[0]!;
    const m = firstMiss(r, BOTH);
    expect(m.key).toBe("both");
    expect(m.text).toMatch(/one crate only/);
    const rf = ofForm("route").find((e) => !holds(ruleOf(e).c1, fruitOf(e)))!;
    expect(firstMiss(rf, ruleOf(rf).b1).key).toBe("iffalse");
    const e = ofForm("elif").find((x) => holds(ruleOf(x).c1, fruitOf(x)) && holds(ruleOf(x).c2!, fruitOf(x)))!;
    const em = firstMiss(e, ruleOf(e).b2!);
    expect(em.key).toBe("lastmatch");
    expect(em.text).toMatch(/first true rule wins/);
  });
  it("rules: swapped crates, one crate for both branches, else-if order", () => {
    const ex = ofForm("rules").find((e) => e.params?.elif === 0)!;
    const g = ruleOf(ex);
    const tests = testsOf(ex);
    expect(firstMiss(ex, rulesValue({ ...g, b1: g.els, els: g.b1 }, tests)).key).toBe("swap");
    expect(firstMiss(ex, rulesValue({ ...g, els: g.b1 }, tests)).text).toMatch(/same crate/);
    const el = ofForm("rules").find((e) => e.params?.elif === 1)!;
    const ge = ruleOf(el);
    const flipped: Rule = { c1: ge.c2!, b1: ge.b1, c2: ge.c1, b2: ge.b2, els: ge.els };
    const v = rulesValue(flipped, testsOf(el));
    if (!validateAnswer(el.answer, v).correct) expect(firstMiss(el, v).key).toBe("order");
  });
  it("one passing test proves it works → 'none'; a passing test → 'passing'; fixes that break or don't fix", () => {
    const p = ofForm("ptest")[0]!;
    expect(firstMiss(p, "none").text).toMatch(/One of these tests goes to the wrong crate/);
    expect(firstMiss(p, "none").text).not.toMatch(/three/);
    const pass = choiceOf(p).options.find((o) => o.id !== "none" && o.id !== choiceOf(p).correct)!.id;
    expect(firstMiss(p, pass).key).toBe("passing");
    const f = ofForm("pfix")[0]!;
    expect(firstMiss(f, wrongWith(f, 1)).text).toMatch(/breaks another/);
    expect(firstMiss(f, wrongWith(f, 2)).key).toBe("still");
  });
  it("numbers only mean amounts: lanterns inverted / mirrored / packed; run-length 'starts lit' and 'every number lit'", () => {
    const d = ofForm("decode").find((e) => litCells(mirrorGrid(gridOf(e))).sort().join() !== litCells(gridOf(e)).sort().join())!;
    expect(firstMiss(d, litCells(invertGrid(gridOf(d)))).text).toMatch(/1 means lit/);
    expect(firstMiss(d, litCells(mirrorGrid(gridOf(d)))).key).toBe("mirrored");
    const packed = ofForm("decode").find((e) => litCells(packGrid(gridOf(e))).sort().join() !== litCells(gridOf(e)).sort().join())!;
    expect(firstMiss(packed, litCells(packGrid(gridOf(packed)))).key).toBe("amount");
    const r = ofForm("rle")[0]!;
    expect(firstMiss(r, litCells(invertGrid(gridOf(r)))).text).toMatch(/start with dark/);
    expect(firstMiss(r, litCells(gridOf(r).map((row) => "1".repeat(row.length)))).key).toBe("full");
    const enc = ofForm("encode").find((e) => gridOf(e)[e.params!.row!]![0] === "1")!;
    expect(firstMiss(enc, wrongWith(enc, 1)).text).toMatch(/must start with 0/);
    expect(firstMiss(enc, wrongWith(enc, 3)).key).toBe("count");
  });
  it("a variable stores a value, not a formula: the recomputed total → 'formula'; resets and tallies", () => {
    const f = ofForm("formula").find((e) => counterSpecOf(e).ask === "total")!;
    const s = counterSpecOf(f);
    const recomputed = s.op === "add" ? s.start + s.opens + s.b : (s.start + s.opens) * s.b;
    const m = firstMiss(f, recomputed);
    expect(m.key).toBe("formula");
    expect(m.text).toMatch(/keeps that number/);
    const r = ofForm("reset").find((e) => counterSpecOf(e).ask === "visitors" && counterSpecOf(e).opens % counterSpecOf(e).k !== 0)!;
    expect(firstMiss(r, counterSpecOf(r).opens).key).toBe("noreset");
    const t = ofForm("tally").find((e) => counterSpecOf(e).start > 0)!;
    const ts = counterSpecOf(t);
    expect(firstMiss(t, ts.step * ts.opens).text).toMatch(/start value/);
    // any number 0–99 can be checked (never blocked), and a non-typical one gets the trace hint
    expect(diagnoseCounter(ts, 97)).toBe("trace");
    expect(submit(t, 97).attempts).toBe(1);
  });
  it("reset hints fit the question: lantern questions get lantern lines (content review #4)", () => {
    const lan = ofForm("reset").find((e) => counterSpecOf(e).ask === "lanterns" && counterSpecOf(e).opens % counterSpecOf(e).k !== 0)!;
    const s = counterSpecOf(lan);
    const atk = firstMiss(lan, s.opens); // every opening counted as a lantern
    expect(atk.key).toBe("lanterns.atk");
    expect(atk.text).toMatch(/A lantern is added only when visitors reaches/);
    const none = firstMiss(lan, 0); // the if never ran
    expect(none.key).toBe("lanterns.noreset");
    expect(none.text).toMatch(/lanterns goes up by 1/);
    const vis = ofForm("reset").find((e) => counterSpecOf(e).ask === "visitors" && counterSpecOf(e).opens % counterSpecOf(e).k !== 0)!;
    expect(firstMiss(vis, counterSpecOf(vis).opens).text).toMatch(/sets visitors back to 0/);
    const fv = ofForm("formula").find((e) => counterSpecOf(e).ask === "visitors")!;
    expect(firstMiss(fv, counterSpecOf(fv).opens).key).toBe("start");
  });
  it("shared hats are really practised: from level 3 at least a third of listen items light two fireflies", () => {
    const later = ofForm("listen").filter((e) => e.params!.lv! >= 3);
    const two = later.filter((e) => e.answer.kind === "set" && e.answer.correct.length === 2);
    expect(two.length / later.length).toBeGreaterThan(1 / 3);
  });
  it("every wrong answer of every item gets a line written for its own form (fuzz over typical and random misses)", () => {
    const rng = createRng(7);
    for (const ex of ALL) {
      const f = formOf(ex);
      const a = ex.answer;
      const tries: AnswerValue[] = [];
      if (a.kind === "choice") tries.push(...a.options.filter((o) => o.id !== a.correct).map((o) => o.id));
      if (a.kind === "set") tries.push(a.options.map((o) => o.id), [a.options[rng.int(0, a.options.length - 1)]!.id]);
      if (a.kind === "number") tries.push(a.value + 1, Math.max(0, a.value - 1), rng.int(0, 99));
      if (a.kind === "match" && (f === "count" || f === "build" || f === "fix")) {
        const sol = solutionDance(ex);
        const rnd: Dance = { count: rng.int(1, 9), body: sol.body.map(() => (["Y", "G", "D", null] as const)[rng.int(0, 3)]!) };
        tries.push(danceValue(targetOf(ex), rnd), danceValue(targetOf(ex), { ...sol, count: sol.count + 1 }));
      }
      if (f === "wire") {
        const events: Ev[] = Array.from({ length: ex.params!.ne! }, (_, i) => evOf(ex.params?.[`e${i}`]));
        tries.push(wireValue(scriptsOf(ex).map((s) => ({ ...s, hat: (["start", "drum", "moon", "tap", null] as const)[rng.int(0, 4)]! })), events));
      }
      if (f === "rules") {
        const g = ruleOf(ex);
        tries.push(rulesValue({ ...g, c1: paletteOf(ex)[rng.int(0, paletteOf(ex).length - 1)]!, els: g.b1 }, testsOf(ex)));
      }
      for (const v of tries) {
        if (validateAnswer(a, v).correct) continue;
        const key = diagnose(ex, v);
        expect(HINT_KEYS[f], `${ex.id}: ${key}`).toContain(key);
        expect(lines[hintLine(f, key)], hintLine(f, key)).toBeDefined();
      }
    }
  });
  it("hint lines never name a control the item doesn't have (count items have no body blocks to change)", () => {
    for (const key of HINT_KEYS.count) expect(lines[hintLine("count", key)]!.text).not.toMatch(/block|order/i);
    for (const key of HINT_KEYS.predict) expect(lines[hintLine("predict", key)]!.text).not.toMatch(/press|set the count/i);
    // a hint is written for its own inner game: no Sorter line is used for an Events item and so on
    for (const f of FORMS) for (const k of HINT_KEYS[f]) expect(hintLine(f, k).split(".")[2], `${f}.${k}`).toSatisfy((g: string) => GAME_OF[g as Form] === GAME_OF[f]);
  });
});

describe("praise, models and idle help", () => {
  it("praise names the step actually taken; after a miss it is about using the hint", () => {
    for (const f of FORMS) {
      const ex = ofForm(f)[0]!;
      for (const id of praiseFor(ex)) expect(lines[id], id).toBeDefined();
      expect(praiseFor(ex, { attempts: 2 })).toEqual([["count", "build", "fix", "wire", "rules"].includes(f) ? "ff.praise.again" : "ff.praise.checked"]);
      expect(praiseFor(ex, { attempts: 3, hintStage: 2 })).toEqual(["ff.praise.model"]);
      expect(lines[modelTapFor(ex)]).toBeDefined();
      expect(lines[idleFor(ex)]).toBeDefined();
      expect(alongStepsFor(ex)).toBeGreaterThan(0);
    }
    expect(modelTapFor(ofForm("build")[0]!)).toBe("ff.model.run");
    expect(modelTapFor(ofForm("tally")[0]!)).toBe("ff.model.check");
    expect(modelTapFor(ofForm("route")[0]!)).toBe("ff.model.pick");
  });
  it("the second miss models a value the engine accepts (errorless), for every form", () => {
    for (const f of FORMS) {
      const ex = ofForm(f)[0]!;
      let s = initExercise(ex);
      const wrong: AnswerValue =
        ex.answer.kind === "choice" ? ex.answer.options.find((o) => o.id !== (ex.answer.kind === "choice" && ex.answer.correct))!.id
        : ex.answer.kind === "set" ? [ex.answer.options.find((o) => !(ex.answer.kind === "set" && ex.answer.correct.includes(o.id)))!.id]
        : ex.answer.kind === "number" ? ex.answer.value + 1
        : f === "wire" ? wireValue(scriptsOf(ex).map((x) => ({ ...x, hat: "start" })), Array.from({ length: ex.params!.ne! }, (_, i) => evOf(ex.params?.[`e${i}`])))
        : f === "rules" ? rulesValue({ ...ruleOf(ex), els: ruleOf(ex).b1 }, testsOf(ex))
        : danceValue(targetOf(ex), { ...solutionDance(ex), count: solutionDance(ex).count + 1 });
      s = exerciseReducer(s, { type: "SUBMIT", value: wrong });
      s = exerciseReducer(s, { type: "FEEDBACK_DONE" });
      const a = ex.answer;
      const second: AnswerValue =
        a.kind === "choice" ? (a.options.find((o) => !s.eliminated.includes(o.id) && o.id !== a.correct)?.id ?? wrong)
        : a.kind === "set" ? [a.options.find((o) => !s.eliminated.includes(o.id) && !a.correct.includes(o.id))!.id]
        : wrong;
      s = exerciseReducer(s, { type: "SUBMIT", value: second });
      s = exerciseReducer(s, { type: "FEEDBACK_DONE" });
      if (s.phase === "solved") continue; // a two-option item: the first miss left only the right one
      expect(s.hintStage, f).toBe(2);
      expect(s.model, f).not.toBeNull();
      expect(validateAnswer(ex.answer, s.model!).correct, f).toBe(true);
    }
  });
  it("diagnosis helpers agree with their pure building blocks", () => {
    const sol: Dance = { count: 3, body: ["Y", "D"] };
    expect(diagnoseDance(sol, { count: 4, body: ["Y", "D"] })).toBe("extra");
    expect(diagnoseDance(sol, { count: 6, body: ["Y", "D"] })).toBe("beats");
    expect(diagnoseListen([{ fly: "a", hat: "moon" }, { fly: "b", hat: "drum" }], "drum", ["a"])).toBe("top");
    expect(diagnoseRoute({ c1: { k: "col", c: "red" }, b1: "L", els: "R" }, "lime", "L")).toBe("iffalse");
    expect(diagnoseRules({ c1: { k: "col", c: "red" }, b1: "L", els: "R" }, { c1: { k: "col", c: "red" }, b1: "R", els: "L" })).toBe("swap");
    expect(diagnoseWire([{ fly: "a", hat: "drum" }, { fly: "b", hat: "moon" }], ["drum", "moon"], [{ fly: "a", hat: "moon" }, { fly: "b", hat: "drum" }])).toBe("swap");
    expect(diagnoseLantern(["10", "01"], ["c01", "c10"])).toBe("inverted");
    expect(encodeOptions("11001").map((o) => o.kind)).toEqual(["right", "noZero", "count", "swapped"]);
    expect(FRUIT_IDS).toHaveLength(10);
  });
});
