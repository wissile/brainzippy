import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyResult, initialProgression, isRoundComplete, markPlayed, selectNextExercise, startDifficultyFor } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise } from "../../src/engine/session";
import type { Exercise } from "../../src/engine/types";
import { correctValue, lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { getLibrary, getSkill, getWorld } from "../../src/content";
import { registry } from "../../src/content/registry";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import cast from "../../src/audio/cast.json";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { globeWorkshop, gwTutorial } from "../../src/games/globe-workshop/definition";
import {
  AREA, CITIES, COORD_CITIES, GREENLANDS_IN_AFRICA, HISTORY, LETTERS, NAMES, RATIO_PAIRS, STORIES, WHOLE_HOUR, city, cityAt, millions, moveCard, shownLat, shownLon,
} from "../../src/games/globe-workshop/data";
import {
  BAND, EXCEPTION_TEXT, GW_MAX_LEVEL, HISTORY_SLOTS, IDEAS, LEVELS, MOVE_SLOTS, RATIO_SLOTS, MAPJOB_TEXT, MERIDIAN_TEXT, MODE_SKILL, OBJECTIVE, PEEL_TEXT, TRUESIZE_TEXT, MADEWHERE_TEXT, awake, callTimes, generateGlobeWorkshop, ideaOf,
} from "../../src/games/globe-workshop/generator";
import {
  FIXED_PRAISE, HINT_KEYS, clockMistakes, diagnose, explainFor, explainKey, hintFor, ideasOfItem, lateParts, methodFor, modelLineFor, modelSteps, praiseFor, ratioMistakes, spanMistakes,
} from "../../src/games/globe-workshop/hints";
import {
  GAME_OF, type Mode, bearing, convert, eastDeg, fmtTime, gameOf, mercArea, modeOf, moveOnSphere, routesOf, spanDeg, trueArea, wrap24,
} from "../../src/games/globe-workshop/logic";
import { AFRICA, AUSTRALIA, GREENLAND } from "../../src/games/globe-workshop/art";
import { gwBetween, gwIntro, gwOutro } from "../../src/games/globe-workshop/story";
import voice from "../../src/games/globe-workshop/voice.json";

const lines = voice.lines as Record<string, { text: string; speaker?: string }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= GW_MAX_LEVEL; level++) ALL.push(...generateBand(globeWorkshop, level, seed, BAND));
const ofMode = (mode: Mode) => ALL.filter((e) => modeOf(e) === mode);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const num = (ex: Exercise) => (ex.answer.kind === "numeric" ? ex.answer.value : NaN);
const CHOICE: Mode[] = ["pair", "meridian", "call", "exception", "peel", "truesize", "mapjob", "history", "madewhere"];
const result = (ex: Exercise, attempts = 1) => ({ exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 });

describe("registry and definition", () => {
  it("is registered in the geo library, ages 12–14, host Yonder with Gloop, Zephy and Budge, its skills and the gw prefix", () => {
    const w = getWorld("globe-workshop")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("geo");
    expect([...w.ages]).toEqual([12, 14]);
    expect(w.characters[0]).toBe("yonder");
    expect(w.characters).toEqual(expect.arrayContaining(["gloop", "zephy", "budge"]));
    expect(w.maxLevel).toBe(GW_MAX_LEVEL);
    for (const s of globeWorkshop.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["globe-workshop"]).toBe("gw");
  });
  it("the geo library stays as it was: this world doesn't mark the path live", () => {
    expect(getLibrary("geo")!.path?.live).toBe(false);
  });
  it("prerequisites point only at taught skills: inside this world, or Postcard Trip's (assumed by age at 12)", () => {
    const taught = new Set(registry.worlds.flatMap((w) => w.skills));
    for (const s of globeWorkshop.skillIds)
      for (const q of getSkill(s)!.prerequisites) {
        expect(taught.has(q), `${q} is taught by some world`).toBe(true);
        if (!globeWorkshop.skillIds.includes(q)) {
          expect(["geo.world.equator", "geo.world.continents"]).toContain(q);
          expect(getSkill(q)!.ages[1]).toBeLessThanOrEqual(12);
        }
      }
    expect(getSkill("geo.coord.latlong")!.prerequisites).toEqual(["geo.world.equator"]);
    expect(getSkill("geo.world.equator")!.title).toBe("The equator and hemispheres"); // reused, not redeclared
  });
  it("a new 12-, 13- or 14-year-old's daily plan can open the Globe Workshop on day one", () => {
    for (const band of [[12, 14], [12, 12], [14, 14]] as const) {
      const input: PlanInput = { day: "2026-12-07", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("globe-workshop");
    }
  });
  it("review M9: a new 12-year-old can play every skill on day one; no prerequisite ends above age 12, and migration doesn't wait for daily life", () => {
    expect(getSkill("geo.human.migration")!.prerequisites).not.toContain("geo.culture.daily-life");
    for (const s of globeWorkshop.skillIds)
      for (const q of getSkill(s)!.prerequisites) if (!globeWorkshop.skillIds.includes(q)) expect(getSkill(q)!.ages[1], `${s} → ${q}`).toBeLessThanOrEqual(12);
    const input: PlanInput = { day: "2026-12-13", limit: 6, band: [12, 12], worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
    expect(dayWorlds(input).open).toContain("globe-workshop");
    // why the rule matters: the same plan with migration needing a 7–13 skill (as Balloon Atlas registers daily life) is locked
    const gated = { ...getSkill("geo.world.continents")!, id: "test.daily-life", ages: [7, 13] as const };
    const skills = [...registry.skills.map((s) => (s.id === "geo.human.migration" ? { ...s, prerequisites: [...s.prerequisites, gated.id] } : s)), gated];
    expect(dayWorlds({ ...input, skills }).open).not.toContain("globe-workshop");
  });
  it("has 6–10 levels and exactly one tutorial (difficulty 1: plot 30°N, 60°E)", () => {
    expect(GW_MAX_LEVEL + 1).toBeGreaterThanOrEqual(6);
    expect(GW_MAX_LEVEL + 1).toBeLessThanOrEqual(10);
    expect(globeWorkshop.exercises.filter((e) => e.tutorial)).toEqual([gwTutorial]);
    expect(gwTutorial.answer).toMatchObject({ kind: "match", pairs: { lat: "la:30", lon: "lo:60" } });
    expect(lintExercise(gwTutorial)).toEqual([]);
  });
});

describe("level table: inner games, variety, new ideas and pacing", () => {
  it("every level has 8 slots and closes with the World Desk", () => {
    for (const l of LEVELS) {
      expect(l.slots).toHaveLength(BAND);
      expect(l.slots[BAND - 1]!.mode).toBe("desk");
      expect(l.slots.slice(0, -1).some((s) => s.mode === "desk")).toBe(false);
    }
  });
  it("level 0 is one inner game; ≤ 4 of a mode at level 0 and ≤ 3 after; ≥ 2 games from level 1 and ≥ 3 from level 3", () => {
    expect(new Set(LEVELS[0]!.slots.slice(0, -1).map((s) => GAME_OF[s.mode]))).toEqual(new Set(["dive"]));
    LEVELS.forEach((l, lv) => {
      const counts = new Map<string, number>();
      for (const s of l.slots.slice(0, -1)) counts.set(s.mode, (counts.get(s.mode) ?? 0) + 1);
      for (const [mode, c] of counts) expect(c, `L${lv} ${mode}`).toBeLessThanOrEqual(lv === 0 ? 4 : 3);
      const games = new Set(l.slots.slice(0, -1).map((s) => GAME_OF[s.mode]));
      if (lv >= 1) expect(games.size, `L${lv}`).toBeGreaterThanOrEqual(2);
      if (lv >= 3) expect(games.size, `L${lv}`).toBeGreaterThanOrEqual(3);
    });
  });
  it("each level adds at most three new ideas, uses each of them, and only practises ideas already introduced", () => {
    const seen = new Set<string>();
    LEVELS.forEach((l, lv) => {
      const fresh = IDEAS[lv]!;
      expect(fresh.length, `L${lv}`).toBeLessThanOrEqual(3);
      for (const i of fresh) seen.add(i);
      const used = new Set(l.slots.flatMap(ideaOf));
      for (const i of fresh) expect(used.has(i), `L${lv} uses ${i}`).toBe(true);
      for (const i of used) expect(seen.has(i), `L${lv}: ${i} introduced`).toBe(true);
    });
  });
  it("inner games unlock one per level: dive (+ desk) → zone → peel → move → trade", () => {
    const first = (g: string) => LEVELS.findIndex((l) => l.slots.some((s) => GAME_OF[s.mode] === g));
    expect([first("dive"), first("desk"), first("zone"), first("peel"), first("move"), first("trade")]).toEqual([0, 0, 1, 2, 3, 4]);
  });
  it("the desk's map row comes after a Map Peel 'pick a map' item in the same level table (no unexplained idea)", () => {
    LEVELS.forEach((l, lv) => {
      const d = l.slots[BAND - 1]!;
      if (d.mode === "desk" && d.rows.includes("map")) expect(LEVELS.slice(0, lv + 1).some((x) => x.slots.some((s) => s.mode === "mapjob")), `L${lv}`).toBe(true);
    });
  });
  it("the items' own idea tags match the level table (explainKey sees the same ideas)", () => {
    for (const seed of SEEDS.slice(0, 5))
      for (let level = 0; level <= GW_MAX_LEVEL; level++)
        generateBand(globeWorkshop, level, seed, BAND).forEach((ex, i) => expect(ideasOfItem(ex).sort(), ex.id).toEqual(ideaOf(LEVELS[level]!.slots[i]!).sort()));
  });
  it("an all-first-try round meets at most two inner games beyond its level's games, and reaches level + 3 (or the top)", () => {
    const cfg = globeWorkshop.progression;
    expect(cfg.stepUpAfter).toBe(3);
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= GW_MAX_LEVEL; level++) {
        const round = buildRound(globeWorkshop, { level, seed });
        const own = new Set(LEVELS[level]!.slots.map((s) => GAME_OF[s.mode]));
        let st = initialProgression(cfg, startDifficultyFor(level, cfg));
        const extra = new Set<string>();
        let top = 0;
        while (!isRoundComplete(st, cfg)) {
          const ex = selectNextExercise(round, st, cfg)!;
          if (!own.has(gameOf(ex))) extra.add(gameOf(ex));
          top = Math.max(top, ex.difficulty);
          st = applyResult(markPlayed(st, ex.id), result(ex), cfg);
        }
        expect(extra.size, `seed ${seed} L${level}`).toBeLessThanOrEqual(2);
        expect(top, `seed ${seed} L${level}`).toBe(Math.min(GW_MAX_LEVEL + 1, level + 3));
      }
  });
  it("a round mixes item types: at most 4 of one kind, and from level 1 at least two inner games before the finale", () => {
    const cfg = globeWorkshop.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= GW_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(globeWorkshop, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const kinds = new Map<string, number>();
          const games = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            kinds.set(modeOf(ex), (kinds.get(modeOf(ex)) ?? 0) + 1);
            if (!ex.closer) games.add(gameOf(ex));
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
          for (const [k, c] of kinds) expect(c, `seed ${seed} L${level} a${attempts} ${k}`).toBeLessThanOrEqual(4);
          if (level >= 1 && attempts === 1) expect(games.size, `seed ${seed} L${level}`).toBeGreaterThanOrEqual(2);
        }
  });
  it("Gloop explains every inner game the first time it appears in a round, and every new idea", () => {
    const cfg = globeWorkshop.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= GW_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const round = buildRound(globeWorkshop, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const games = new Set<string>();
          const fresh = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            const explains = shouldExplain(ex, [...st.played, ex.id], round.exercises, st.results.length, explainKey);
            const newIdeas = ideasOfItem(ex).filter((i) => (IDEAS[P(ex, "lv")] ?? []).includes(i)).join("+");
            if (!games.has(gameOf(ex))) expect(explains, `${ex.id}: new game unexplained`).toBe(true);
            if (newIdeas && !fresh.has(`${modeOf(ex)}:${newIdeas}`)) expect(explains, `${ex.id}: new idea unexplained`).toBe(true);
            games.add(gameOf(ex));
            if (newIdeas) fresh.add(`${modeOf(ex)}:${newIdeas}`);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
        }
  });
});

describe("generator: determinism and lint over every level × 50 seeds", () => {
  it("every item lints, has its mode's skill, the right difficulty, a gw- id, its constant objective and its game as the variety key", () => {
    const problems: string[] = [];
    for (const seed of SEEDS)
      for (let level = 0; level <= GW_MAX_LEVEL; level++)
        for (const ex of generateBand(globeWorkshop, level, seed, BAND)) {
          problems.push(...lintExercise(ex));
          if (ex.difficulty !== level + 1) problems.push(`${ex.id}: difficulty`);
          if (ex.skillId !== MODE_SKILL[modeOf(ex)]) problems.push(`${ex.id}: skill`);
          if (!/^gw-[a-z]+-l\d+n\d+$/.test(ex.id)) problems.push(`${ex.id}: id`);
          if (ex.objective !== OBJECTIVE[modeOf(ex)]) problems.push(`${ex.id}: objective`);
          if (ex.variety !== gameOf(ex)) problems.push(`${ex.id}: variety`);
        }
    expect(problems).toEqual([]);
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    for (let level = 0; level <= GW_MAX_LEVEL; level++) {
      expect(buildRound(globeWorkshop, { level, seed: 5 })).toEqual(buildRound(globeWorkshop, { level, seed: 5 }));
      expect(buildRound(globeWorkshop, { level, seed: 5 }).exercises).not.toEqual(buildRound(globeWorkshop, { level, seed: 6 }).exercises);
    }
    expect(generateGlobeWorkshop(4, createRng(9), 2)).toEqual(generateGlobeWorkshop(4, createRng(9), 2));
  });
  it("each item is solvable: its correct value validates and the reducer accepts it", () => {
    for (const ex of ALL) {
      const v = correctValue(ex.answer);
      expect(validateAnswer(ex.answer, v).correct, ex.id).toBe(true);
      expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v }).feedback?.correct, ex.id).toBe(true);
    }
  });
  it("only the World Desk is a closer, once per band; at every level and pace it ends the round", () => {
    for (const seed of SEEDS.slice(0, 10))
      for (let level = 0; level <= GW_MAX_LEVEL; level++) expect(generateBand(globeWorkshop, level, seed, BAND).filter((e) => e.closer).map(modeOf)).toEqual(["desk"]);
    const cfg = globeWorkshop.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= GW_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(globeWorkshop, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const seq: Exercise[] = [];
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            seq.push(ex);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
          expect(modeOf(seq.at(-1)!), `seed ${seed} L${level} a${attempts}`).toBe("desk");
        }
  });
  it("level 0 starts with the tutorial", () => {
    expect(buildRound(globeWorkshop, { level: 0, seed: 3 }).exercises[0]!.id).toBe("gw-tutorial-plot");
  });
  it("answer position: the right option appears in every position of every choice mode", () => {
    for (const mode of CHOICE) {
      const pos = new Set<number>();
      let n = 0;
      for (const ex of ofMode(mode)) if (ex.answer.kind === "choice") { const a = ex.answer; n = a.options.length; pos.add(a.options.findIndex((o) => o.id === a.correct)); }
      expect(pos.size, mode).toBe(n);
    }
  });
});

describe("fair options (review M2)", () => {
  const strictlyLongest = (ex: Exercise) => {
    if (ex.answer.kind !== "choice") return false;
    const a = ex.answer;
    const len = (id: string) => a.options.find((o) => o.id === id)!.text!.length;
    return a.options.every((o) => o.id === a.correct || len(o.id) < len(a.correct));
  };
  const FIXED: Mode[] = ["meridian", "exception", "peel", "truesize", "mapjob", "history", "madewhere"];
  it("text banks: the right option is strictly the longest in at most a third of each bank's variants (chance for 3 options)", () => {
    for (const bank of [MERIDIAN_TEXT, EXCEPTION_TEXT, PEEL_TEXT, TRUESIZE_TEXT, MADEWHERE_TEXT]) {
      const hits = bank.filter((t) => Object.entries(t.opts).every(([k, v]) => k === "right" || v.length < t.opts.right!.length)).length;
      expect(hits, bank[0]!.q).toBeLessThanOrEqual(Math.floor(bank.length / 3));
    }
  });
  it("across seeds, picking the longest option is right no more often than chance (and isn't a 'never the longest' cue either)", () => {
    let all = 0, hits = 0;
    for (const mode of FIXED) {
      const items = ofMode(mode).filter((e) => e.answer.kind === "choice");
      const h = items.filter(strictlyLongest).length;
      expect(h / items.length, mode).toBeLessThanOrEqual(0.45);
      all += items.length;
      hits += h;
    }
    expect(hits / all).toBeLessThanOrEqual(1 / 3);
    expect(hits / all).toBeGreaterThan(0.05);
  });
  it("no throwaway distractors: the old joke options are gone and every distractor is a diagnosed misconception", () => {
    const texts = [MERIDIAN_TEXT, EXCEPTION_TEXT, PEEL_TEXT, TRUESIZE_TEXT, MADEWHERE_TEXT].flatMap((b) => b.flatMap((t) => Object.values(t.opts)));
    for (const joke of ["In the shop itself", "more bikes than before", "be a Mercator map", "except out at sea"]) expect(texts.join("|")).not.toContain(joke);
    // exception v3 is not "two Yes and one No": the odd one out isn't the answer
    const v3 = EXCEPTION_TEXT[3]!.opts;
    expect(Object.values(v3).filter((t) => t.startsWith("No")).length).toBe(2);
  });
});

describe("accuracy: sourced data and the maths behind every answer", () => {
  it("time zones: standard offsets from the IANA tz database, half- and quarter-hour exceptions, China one zone", () => {
    expect(city("delhi").utc).toBe(5.5);
    expect(city("kathmandu").utc).toBe(5.75);
    expect(city("beijing").utc).toBe(8);
    expect(city("chengdu").utc).toBe(8);
    expect(city("chengdu").lon).toBeGreaterThan(97.5); // inside the ideal UTC+7 strip…
    expect(city("chengdu").lon).toBeLessThan(112.5); // …yet on China's one official time
    expect(city("mexico").utc).toBe(-6); // Mexico abolished DST in 2022 (tzdb)
    expect(city("canberra").utc).toBe(10); // standard time; DST left out
    for (const c of CITIES) expect([0, 0.25, 0.5, 0.75].some((f) => Math.abs(Math.abs(c.utc % 1) - f) < 1e-9)).toBe(true);
  });
  it("coordinates (GeoNames) are within the map and the shown whole degrees are their rounding", () => {
    for (const c of CITIES) {
      expect(Math.abs(c.lat)).toBeLessThanOrEqual(80);
      expect(shownLat(c)).toBe(Math.round(c.lat));
      expect(Math.abs(shownLon(c) - c.lon)).toBeLessThanOrEqual(0.5);
    }
    for (const id of COORD_CITIES) {
      const c = city(id);
      expect(Math.abs(shownLat(c)), id).toBeGreaterThanOrEqual(10);
      expect(Math.abs(shownLon(c)), id).toBeGreaterThanOrEqual(10);
      expect(Math.abs(Math.abs(shownLat(c)) - Math.abs(shownLon(c))), id).toBeGreaterThanOrEqual(5);
    }
  });
  it("areas (Britannica, IBGE, Geoscience Australia): about 14 Greenlands in Africa, 4 in Brazil, 3½ in Australia; each answer fits shown and exact areas", () => {
    expect(AREA.africa).toBe(30_365_000);
    expect(AREA.greenland).toBe(2_166_086);
    expect(AREA.brazil).toBe(8_510_418);
    expect(AREA.australia).toBe(7_688_287);
    expect(GREENLANDS_IN_AFRICA).toBe(14);
    expect(RATIO_PAIRS.length).toBeGreaterThanOrEqual(3);
    for (const r of RATIO_PAIRS) {
      for (const x of [r.area / AREA.greenland, millions(r.area) / millions(AREA.greenland)]) expect(Math.abs(x - r.value), r.id).toBeLessThanOrEqual(r.tol);
      // every typical slip is outside the accepted range, so it reaches the diagnosis
      const ex = ofMode("ratio").find((e) => RATIO_PAIRS[P(e, "q")]!.id === r.id)!;
      expect(ex, r.id).toBeDefined();
      for (const m of ratioMistakes(ex)) expect(Math.abs(m.value - r.value), `${r.id} ${m.why}`).toBeGreaterThan(r.tol + m.tol);
    }
  });
  it("our Mercator map makes Greenland look at least as big as each comparison continent drawn on it", () => {
    expect(mercArea(GREENLAND) / mercArea(AUSTRALIA)).toBeGreaterThan(1);
    expect(trueArea(GREENLAND) / trueArea(AUSTRALIA)).toBeLessThan(0.35);
  });
  it("our Mercator map really makes Greenland look about as big as Africa, while its true area is under a tenth", () => {
    const merc = mercArea(GREENLAND) / mercArea(AFRICA);
    expect(merc).toBeGreaterThan(0.8);
    expect(merc).toBeLessThan(1.4);
    expect(trueArea(GREENLAND) / trueArea(AFRICA)).toBeLessThan(0.1);
  });
  it("the true-size outline keeps its real area wherever it is moved (rigid rotation on the sphere)", () => {
    const a0 = trueArea(GREENLAND);
    for (const to of [[20, 4], [-60, -10], [100, 40]] as const) {
      const moved = moveOnSphere(GREENLAND, [-41, 72], to);
      expect(Math.abs(trueArea(moved) / a0 - 1), `${to}`).toBeLessThan(0.02);
    }
    expect(mercArea(moveOnSphere(GREENLAND, [-41, 72], [20, 4])) / mercArea(AFRICA)).toBeLessThan(0.15); // on Africa it looks small
  });
  it("pair: the distractors are the swap and the two hemisphere slips, each a different place", () => {
    for (const ex of ofMode("pair")) {
      if (ex.answer.kind !== "choice") continue;
      const texts = ex.answer.options.map((o) => o.text);
      expect(new Set(texts).size, ex.id).toBe(4);
      expect(new Set(ex.answer.options.map((o) => o.id))).toEqual(new Set(["right", "swap", "ns", "ew"]));
    }
  });
  it("plot: targets are 10° grid points off both zero lines, latitude and longitude ≥ 20° apart in size", () => {
    for (const ex of ofMode("plot")) {
      const la = P(ex, "la"), lo = P(ex, "lo");
      expect(la % 10 === 0 && lo % 10 === 0 && la !== 0 && lo !== 0, ex.id).toBe(true);
      expect(Math.abs(Math.abs(la) - Math.abs(lo))).toBeGreaterThanOrEqual(20);
    }
  });
  it("span: degrees apart = add across the equator, subtract on one side; every typical slip is outside the ±2° tolerance", () => {
    for (const ex of ofMode("span")) {
      const a = cityAt(P(ex, "a")), b = cityAt(P(ex, "b"));
      const deg = spanDeg(a, b);
      expect(num(ex)).toBe(P(ex, "km") ? deg * 111 : deg);
      expect(deg).toBeGreaterThanOrEqual(10);
      if (ex.answer.kind !== "numeric") continue;
      const tol = ex.answer.tolerance;
      for (const m of spanMistakes(ex)) if (m.why !== "km.hundred") expect(Math.abs(m.value - num(ex)), `${ex.id} ${m.why}`).toBeGreaterThan(tol);
    }
    expect(ofMode("span").some((e) => Math.sign(shownLat(cityAt(P(e, "a")))) !== Math.sign(shownLat(cityAt(P(e, "b")))))).toBe(true);
    expect(ofMode("span").some((e) => Math.sign(shownLat(cityAt(P(e, "a")))) === Math.sign(shownLat(cityAt(P(e, "b")))))).toBe(true);
  });
  it("clock: the answer is the time in the second zone; differences of 2–10 h, never 0 or 12 (so the wrong way is a different time)", () => {
    for (const ex of ofMode("clock")) {
      const f = cityAt(P(ex, "f")), t = cityAt(P(ex, "t"));
      const d = Math.abs(t.utc - f.utc);
      expect(d).toBeGreaterThanOrEqual(2);
      expect(d).toBeLessThanOrEqual(10);
      expect(num(ex)).toBeCloseTo(wrap24(P(ex, "h") + t.utc - f.utc), 6);
      expect(num(ex)).toBeGreaterThanOrEqual(0);
      expect(num(ex)).toBeLessThan(24);
      if (P(ex, "half")) expect([f.id, t.id].some((id) => id === "delhi" || id === "kathmandu")).toBe(true);
      else expect(WHOLE_HOUR.includes(f.id) && WHOLE_HOUR.includes(t.id)).toBe(true);
    }
  });
  it("call: only the right option starts inside the converted window; Yonder is awake for it", () => {
    for (const ex of ofMode("call")) {
      if (ex.answer.kind !== "choice") continue;
      const f = cityAt(P(ex, "f")), t = cityAt(P(ex, "t")), s = P(ex, "s");
      const right = convert(s, t, f);
      expect(callTimes(s, f, t).right).toBeCloseTo(right, 6);
      expect(awake(right)).toBe(true);
      const inWindow = (txt: string) => {
        const [hh, mm] = txt.split(":").map(Number);
        const dlt = wrap24(hh! + mm! / 60 - right);
        return dlt <= 2 + 1e-9;
      };
      expect(ex.answer.options.filter((o) => inWindow(o.text!)).map((o) => o.id), ex.id).toEqual(["right"]);
    }
  });
  it("trade web: a part is late exactly when its route (or its spokes' route) uses the closed one; never all, never none", () => {
    for (const ex of ofMode("closure")) {
      if (ex.answer.kind !== "set") continue;
      expect([...ex.answer.correct].sort()).toEqual(lateParts(ex).sort());
      expect(ex.answer.correct.length).toBeGreaterThan(0);
      expect(ex.answer.correct.length).toBeLessThan(ex.answer.options.length);
    }
    expect(routesOf("wheels", undefined)).toEqual(["pacific", "atlantic"]);
    expect(routesOf("gears", "asia")).toEqual(["pacific", "rail"]);
    expect(ofMode("closure").some((e) => e.answer.kind === "set" && e.answer.correct.includes("wheels") && P(e, "r") === 1)).toBe(true);
  });
  it("Africa in the coordinate pool (review M7): at least four African reading cities, each sourced (GeoNames or a PCGN factfile)", () => {
    const AFRICA_IDS = ["capetown", "harare", "lilongwe", "maputo", "antananarivo"];
    expect(COORD_CITIES.filter((id) => AFRICA_IDS.includes(id)).length).toBeGreaterThanOrEqual(4);
    for (const c of CITIES) expect(c.geonames !== undefined || !!c.pcgn, c.id).toBe(true);
    // the PCGN degrees-minutes-seconds convert to the stored decimals (to 0.01°)
    const dms = (t: string) => [...t.matchAll(/(\d+)°(\d+)′(\d+)″([NSEW])/g)].map(([, d, mi, se, h]) => (Number(d) + Number(mi) / 60 + Number(se) / 3600) * (h === "S" || h === "W" ? -1 : 1));
    for (const c of CITIES.filter((x) => x.pcgn)) {
      const [la, lo] = dms(c.pcgn!);
      expect(Math.abs(la! - c.lat), c.id).toBeLessThanOrEqual(0.006);
      expect(Math.abs(lo! - c.lon), c.id).toBeLessThanOrEqual(0.006);
    }
    // they are used: across seeds an African city is read, plotted as a crate or posted to
    const used = new Set<string>();
    for (const ex of [...ofMode("pair"), ...ofMode("source"), ...ofMode("desk"), ...ofMode("span")]) for (const k of ["c", "a", "b"]) if (ex.params?.[k] !== undefined) used.add(cityAt(P(ex, k)).id);
    for (const id of ["harare", "lilongwe", "maputo", "antananarivo"]) expect(used.has(id), id).toBe(true);
  });
  it("the trade web's factory isn't always in Canada (review M7): three sites, each named on the board and in the prompt", () => {
    const hubs = new Set<number>();
    for (const ex of [...ofMode("closure"), ...ofMode("madewhere")]) hubs.add(P(ex, "hb"));
    expect(hubs).toEqual(new Set([0, 1, 2]));
    for (const ex of ofMode("closure")) if (P(ex, "r") === 2) expect(ex.prompt!.text, ex.id).toMatch(/Cross-(Canada|Mexico|Panama) rail line/);
    for (const ex of ofMode("madewhere")) expect(ex.prompt!.text, ex.id).toMatch(/Canada|Mexico|Panama/);
  });
  it("source and desk: pins are at least 48° apart, so no two pin buttons overlap; each crate's coordinates are its pin's", () => {
    const sep = (a: string, b: string) => Math.hypot(shownLon(city(a.slice(4))) - shownLon(city(b.slice(4))), shownLat(city(a.slice(4))) - shownLat(city(b.slice(4))));
    for (const ex of [...ofMode("source"), ...ofMode("desk")]) {
      if (ex.answer.kind !== "match") continue;
      const pins = ex.answer.targets.filter((t) => t.id.startsWith("pin-")).map((t) => t.id);
      expect(pins.length).toBeGreaterThan(Object.keys(ex.answer.pairs).filter((k) => k.startsWith("pin") || modeOf(ex) === "source").length); // a spare pin
      for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) expect(sep(pins[i]!, pins[j]!), ex.id).toBeGreaterThanOrEqual(48);
    }
    for (const ex of ofMode("source")) {
      if (ex.answer.kind !== "match") continue;
      for (const it of ex.answer.items) {
        const c = city(ex.answer.pairs[it.id]!.slice(4));
        expect(it.text).toContain(`${Math.abs(shownLat(c))}°${shownLat(c) > 0 ? "N" : "S"}, ${Math.abs(shownLon(c))}°${shownLon(c) > 0 ? "E" : "W"}`);
      }
    }
  });
  it("desk: the shorter way round is clear (never near 180°), labelled as a longitude count, and agrees with the real great-circle start; the call time is unambiguous and awake", () => {
    let routes = 0;
    for (const ex of ofMode("desk")) {
      if (ex.answer.kind !== "match") continue;
      const a = cityAt(P(ex, "a")), b = cityAt(P(ex, "b"));
      if (ex.answer.pairs.route) {
        routes++;
        const e = eastDeg(a, b);
        expect(e < 150 || e > 210, ex.id).toBe(true);
        expect(ex.answer.pairs.route).toBe(e <= 180 ? "r-east" : "r-west");
        // the string-on-a-globe route sets off clearly east or west, the same way (review M4: no Tokyo → Wellington)
        const brg = bearing(a, b);
        expect((brg >= 30 && brg <= 150) || (brg >= 210 && brg <= 330), `${ex.id} ${a.id}→${b.id} ${brg.toFixed(0)}°`).toBe(true);
        expect(brg < 180 ? "r-east" : "r-west", ex.id).toBe(ex.answer.pairs.route);
        expect(ex.answer.items.find((i) => i.id === "route")!.text, ex.id).toMatch(/counting degrees of longitude/);
        expect(modelSteps(ex).join(" "), ex.id).toMatch(/A string on the globe sets off (east|west)ward too/);
      }
      if (ex.answer.pairs.time) {
        expect(awake(callTimes(P(ex, "s"), a, b).right)).toBe(true);
        const d = Math.abs(b.utc - a.utc);
        expect(d >= 3 && d <= 10, ex.id).toBe(true);
      }
    }
    expect(routes).toBeGreaterThan(50);
    // the known contradictions from the review never come up
    expect(bearing(city("tokyo"), city("wellington"))).toBeGreaterThan(150);
    expect(bearing(city("mexico"), city("reykjavik"))).toBeLessThan(30);
  });
  it("migration: every card names its place or the move, so it fits one bin; letters say 'because' for each reason", () => {
    for (const s of STORIES)
      for (const c of s.cards) {
        if (c.factor === "push") expect(c.text.startsWith(`In ${s.from.replace(/^the /, "the ")}`) || c.text.startsWith(`On ${s.from}`) || c.text.toLowerCase().includes(s.from.replace(/^the /, "")), c.id).toBe(true);
        if (c.factor === "pull") expect(c.text.toLowerCase().includes(s.to.replace(/^the /, "")), c.id).toBe(true);
      }
    for (const L of LETTERS) expect(L.letter.match(/because/g)?.length).toBe(L.reasons.length);
    for (const s of STORIES) for (const f of ["push", "pull", "obstacle"]) expect(s.cards.some((c) => c.factor === f), `${s.id} ${f}`).toBe(true);
    expect(new Set(HISTORY.map((h) => h.factor))).toEqual(new Set(["push", "pull", "obstacle"]));
  });
  it("pools (review M8): at least 6 stories, 6 letters and 6 history facts; history reaches beyond the Global North; no Gold Rush", () => {
    expect(STORIES.length).toBeGreaterThanOrEqual(6);
    expect(LETTERS.length).toBeGreaterThanOrEqual(6);
    expect(LETTERS.map((l) => l.id)).toEqual(STORIES.map((s) => s.id)); // one letter per story family
    expect(HISTORY.length).toBeGreaterThanOrEqual(6);
    expect(HISTORY.some((h) => /Brazil|Caribbean/.test(h.place))).toBe(true);
    expect(JSON.stringify(HISTORY)).not.toMatch(/gold|Sutter/i);
    // the banks a round deals from are big enough for every slot that can reach one round
    expect(MOVE_SLOTS.length).toBeLessThanOrEqual(STORIES.length);
    expect(MOVE_SLOTS.length).toBeLessThanOrEqual(NAMES.length);
    expect(HISTORY_SLOTS.length).toBeLessThanOrEqual(HISTORY.length);
  });
  it("no repeated story, letter family, name, history fact or ratio pair within one round, in any band the round can reach", () => {
    for (let seed = 1; seed <= 400; seed++)
      for (const level of [3, 4, 5, 6, 7]) {
        const pool = buildRound(globeWorkshop, { level, seed }).exercises;
        const fam = pool.filter((e) => modeOf(e) === "pushpull" || modeOf(e) === "reasons").map((e) => (modeOf(e) === "pushpull" ? P(e, "s") : P(e, "l")));
        expect(new Set(fam).size, `seed ${seed} L${level} families`).toBe(fam.length);
        const nm = pool.filter((e) => modeOf(e) === "pushpull" || modeOf(e) === "reasons").map((e) => P(e, "nm"));
        expect(new Set(nm).size, `seed ${seed} L${level} names`).toBe(nm.length);
        const hist = pool.filter((e) => modeOf(e) === "history").map((e) => P(e, "h"));
        expect(new Set(hist).size, `seed ${seed} L${level} history`).toBe(hist.length);
        const ratio = pool.filter((e) => modeOf(e) === "ratio").map((e) => P(e, "q"));
        expect(new Set(ratio).size, `seed ${seed} L${level} ratio`).toBe(ratio.length);
      }
    expect(RATIO_SLOTS.length).toBe(2);
  });
  it("names rotate across stories (review M6): every story is told with many names, and every name meets many stories, the cross-border one included", () => {
    const byStory = new Map<number, Set<number>>();
    const byName = new Map<number, Set<number>>();
    for (let seed = 1; seed <= 600; seed++)
      for (const ex of buildRound(globeWorkshop, { level: 4, seed }).exercises) {
        if (modeOf(ex) !== "pushpull" && modeOf(ex) !== "reasons") continue;
        const st = modeOf(ex) === "pushpull" ? P(ex, "s") : P(ex, "l");
        byStory.set(st, (byStory.get(st) ?? new Set()).add(P(ex, "nm")));
        byName.set(P(ex, "nm"), (byName.get(P(ex, "nm")) ?? new Set()).add(st));
      }
    const study = STORIES.findIndex((s) => s.id === "study");
    for (const [st, names] of byStory) expect(names.size, STORIES[st]!.id).toBeGreaterThanOrEqual(NAMES.length - 1);
    for (const [nm, stories] of byName) {
      expect(stories.size, NAMES[nm]).toBeGreaterThanOrEqual(STORIES.length - 1);
      expect(stories.has(study), `${NAMES[nm]} also gets the cross-border story`).toBe(true);
    }
    // the story text has no gendered pronouns, so any name fits
    for (const s of STORIES) for (const c of s.cards) expect(c.text, c.id).not.toMatch(/\b(he|she|him|her|his|hers)\b/i);
    for (const L of LETTERS) for (const r of [...L.reasons, ...L.facts]) expect(r.text).not.toMatch(/\b(he|she|him|her|his|hers)\b/i);
  });
});

describe("diagnosed first-miss hints", () => {
  it("every wrong option of every choice item gets its own diagnosed line", () => {
    const missing: string[] = [];
    for (const mode of CHOICE)
      for (const ex of ofMode(mode).slice(0, 80)) {
        if (ex.answer.kind !== "choice") continue;
        const a = ex.answer;
        for (const o of a.options) if (o.id !== a.correct && !diagnose(ex, o.id)) missing.push(`${ex.id} ${o.id}`);
      }
    expect(missing).toEqual([]);
  });
  it("typical keypad mistakes are wrong, typable and diagnosed (span, km, ratio)", () => {
    for (const ex of [...ofMode("span"), ...ofMode("ratio")].slice(0, 300)) {
      const ms = modeOf(ex) === "ratio" ? ratioMistakes(ex).map((m) => ({ value: Math.round(m.value * 100) / 100, why: m.why })) : spanMistakes(ex);
      for (const m of ms) {
        if (m.why === "km.hundred" && Math.abs(m.value - num(ex)) <= (ex.answer.kind === "numeric" ? ex.answer.tolerance : 0)) continue; // within tolerance: accepted
        expect(validateAnswer(ex.answer, m.value).correct, `${ex.id} ${m.why}`).toBe(false);
        expect(diagnose(ex, m.value), `${ex.id} ${m.why}`).toBe(m.why);
        expect(String(m.value).replace(".", "").length).toBeLessThanOrEqual(6);
      }
    }
  });
  it("clock: the wrong way, the untouched clock, one offset only, dropped minutes and off-by-one are each diagnosed", () => {
    const seen = new Set<string>();
    for (const ex of ofMode("clock"))
      for (const m of clockMistakes(ex)) {
        expect(validateAnswer(ex.answer, m.value).correct, ex.id).toBe(false);
        expect(diagnose(ex, m.value)).toBe(`clock.${m.why}`);
        seen.add(m.why);
      }
    expect(seen).toEqual(new Set(["same", "wrongway", "oneOffset", "dropMinutes", "count"]));
  });
  it("plot: swapped numbers, untouched axes, hemisphere slips and miscounts each get their line", () => {
    const ex = ofMode("plot").find((e) => P(e, "la") === -30 && Math.abs(P(e, "lo")) <= 60) ?? ofMode("plot").find((e) => Math.abs(P(e, "lo")) <= 60)!;
    const la = P(ex, "la"), lo = P(ex, "lo");
    const at = (a: number, b: number) => ({ lat: `la:${a}`, lon: `lo:${b}` });
    expect(diagnose(ex, at(Math.sign(la) * Math.abs(lo), Math.sign(lo) * Math.abs(la)))).toBe("plot.swap");
    expect(diagnose(ex, at(0, lo))).toBe("plot.zeroLat");
    expect(diagnose(ex, at(-la, lo))).toBe("plot.ns");
    expect(diagnose(ex, at(la + (la > 0 ? 10 : -10), lo))).toBe("plot.countLat");
    expect(diagnose(ex, at(la, 0))).toBe("plot.zeroLon");
    expect(diagnose(ex, at(la, -lo))).toBe("plot.ew");
    expect(diagnose(ex, at(la, lo + (lo > 0 ? 10 : -10)))).toBe("plot.countLon");
  });
  it("sorts, ticks, crates and the desk: each typical slip has a line for its own game", () => {
    const pp = ofMode("pushpull")[0]!;
    if (pp.answer.kind !== "match") throw new Error("match");
    for (const it of pp.answer.items) {
      const f = moveCard(it.id)!.factor;
      for (const other of ["push", "pull", "obstacle"].filter((x) => x !== f)) expect(diagnose(pp, { ...pp.answer.pairs, [it.id]: other })).toMatch(/^pp\./);
    }
    const rs = ofMode("reasons")[0]!;
    if (rs.answer.kind !== "set") throw new Error("set");
    expect(diagnose(rs, [rs.answer.correct[0]!])).toBe("reasons.one");
    expect(diagnose(rs, rs.answer.correct.slice(0, 2))).toBe("reasons.missed");
    expect(diagnose(rs, [...rs.answer.correct, rs.answer.options.find((o) => !rs.answer.kind || !(rs.answer as { correct: readonly string[] }).correct.includes(o.id))!.id])).toBe("reasons.fact");
    const cl = ofMode("closure").find((e) => e.answer.kind === "set" && e.answer.correct.includes("wheels") && e.answer.correct.length > 1)!;
    if (cl.answer.kind !== "set") throw new Error("set");
    expect(diagnose(cl, cl.answer.correct.filter((x) => x !== "wheels"))).toMatch(/^closure\.wheels(Direct)?$/);
    const so = ofMode("source")[0]!;
    if (so.answer.kind !== "match") throw new Error("match");
    const spare = so.answer.targets.find((t) => !Object.values((so.answer as { pairs: Record<string, string> }).pairs).includes(t.id))!.id;
    expect(diagnose(so, { ...so.answer.pairs, [so.answer.items[0]!.id]: spare })).toMatch(/^source\.(ns|ew|both|near)$/);
    for (const ex of ofMode("desk").slice(0, 60)) {
      if (ex.answer.kind !== "match") continue;
      const a = ex.answer;
      if (a.pairs.time) expect(diagnose(ex, { ...a.pairs, time: "t-wrongway" })).toBe("desk.time.wrongway");
      if (a.pairs.route) expect(diagnose(ex, { ...a.pairs, route: a.pairs.route === "r-east" ? "r-west" : "r-east" })).toBe("desk.route.long");
      if (a.pairs.map) expect(diagnose(ex, { ...a.pairs, map: "m-globe" })).toMatch(/^desk\.map\.(poster|sail)\.globe$/);
    }
  });
  it("every hint key has a voice line; hint texts name the misconception and never state a clock answer", () => {
    for (const k of HINT_KEYS) expect(lines[`gw.hint.${k}`], k).toBeDefined();
    const t = (k: string) => lines[`gw.hint.${k}`]!.text;
    expect(t("pair.swap")).toMatch(/never more than 90/);
    expect(t("meridian.parallel")).toMatch(/parallel/);
    expect(t("span.subtract")).toMatch(/opposite sides of the equator/);
    expect(t("size.greenland")).toMatch(/look alike/);
    expect(t("made.sold")).toMatch(/all in the factory's country/i);
    expect(t("reasons.one")).toMatch(/more than one reason/);
    expect(t("exc.chinaStrips")).toMatch(/choose/);
    for (const k of HINT_KEYS) expect(t(k), k).not.toMatch(/\b\d{2}:\d{2}\b/);
  });
  it("closure: the 'missed the wheels' hint TEXT fits the closed route and agrees with the worked model", () => {
    const seen = new Set<string>();
    for (const ex of ofMode("closure")) {
      if (ex.answer.kind !== "set" || !ex.answer.correct.includes("wheels")) continue;
      const closed = ["atlantic", "pacific", "rail"][P(ex, "r")]!;
      const sel = ex.answer.correct.filter((x) => x !== "wheels");
      const key = hintFor({ exercise: ex, lastAnswer: sel });
      const text = lines[key]!.text;
      const model = modelSteps(ex).join(" ");
      seen.add(closed);
      expect(closed, ex.id).not.toBe("rail"); // the wheels never ride the rail line
      if (closed === "atlantic") {
        // the wheels themselves sail the Atlantic: the hint must not send the child to the (open) Pacific spokes
        expect(text, ex.id).not.toMatch(/spokes/i);
        expect(text, ex.id).toMatch(/wheels' own/);
        expect(model, ex.id).toMatch(/Wheels come by the Atlantic/);
      } else {
        expect(text, ex.id).toMatch(/spokes/);
        expect(model, ex.id).toMatch(/spokes that cross the Pacific/);
      }
    }
    expect(seen).toEqual(new Set(["atlantic", "pacific"]));
    // ticking the wheels when they aren't late (rail closed) gets its own line
    const rail = ofMode("closure").find((e) => e.answer.kind === "set" && P(e, "r") === 2 && e.answer.options.some((o) => o.id === "wheels"))!;
    if (rail.answer.kind !== "set") throw new Error("set");
    expect(lines[hintFor({ exercise: rail, lastAnswer: [...rail.answer.correct, "wheels"] })]!.text).toMatch(/rail line/);
  });
  it("hintFor falls back to the method line for an untypical miss", () => {
    const ex = ofMode("span")[0]!;
    expect(hintFor({ exercise: ex, lastAnswer: 999 })).toBe(explainFor(ex));
    expect(hintFor({ exercise: ex, lastAnswer: spanMistakes(ex)[0]!.value })).toBe(`gw.hint.${spanMistakes(ex)[0]!.why}`);
  });
});

describe("explanations, praise and worked models", () => {
  it("every item explains, praises, shows a method card and models with lines that exist", () => {
    for (const ex of ALL) {
      expect(lines[explainFor(ex)], `${ex.id} ${explainFor(ex)}`).toBeDefined();
      for (const pr of praiseFor(ex)) expect(lines[pr], pr).toBeDefined();
      expect(methodFor(ex).length).toBeGreaterThan(20);
      expect(modelSteps(ex).length, ex.id).toBeGreaterThan(0);
    }
  });
  it("Gloop's World Desk line names what is new on the card at that level (review M5), with matching text", () => {
    const want = ["gw.help.desk", "gw.help.deskTime", "gw.help.deskAll", "gw.help.deskAll", "gw.help.deskRoute", "gw.help.deskMap", "gw.help.half", "gw.help.deskAll"];
    for (const ex of ofMode("desk")) expect(explainFor(ex), ex.id).toBe(want[P(ex, "lv")]);
    const t = (k: string) => lines[k]!.text;
    expect(t("gw.help.deskTime")).toMatch(/New on the card: a call time/);
    expect(t("gw.help.deskRoute")).toMatch(/New on the card: which way round/);
    expect(t("gw.help.deskMap")).toMatch(/New on the card: pick the map/);
    expect(t("gw.help.deskAll")).not.toMatch(/new/i);
    expect(t("gw.help.deskAll")).not.toMatch(/map|way round|time/i); // fits a card with only a pin and a call time
    // each row's line appears only at the level where that row is new
    for (const ex of ofMode("desk")) {
      const lv = P(ex, "lv");
      if (explainFor(ex) === "gw.help.deskRoute") expect(lv).toBe(4);
      if (explainFor(ex) === "gw.help.deskMap") expect(lv).toBe(5);
      if (explainFor(ex) === "gw.help.deskTime") expect(lv).toBe(1);
    }
  });
  it("praise uses the state: the worked model, a fix after a hint, or the item's method on a first try", () => {
    const ex = ofMode("span")[0]!;
    expect(praiseFor(ex, { hintStage: 2, attempts: 3 })).toEqual(["gw.praise.model"]);
    expect(praiseFor(ex, { hintStage: 1, attempts: 2 })).toEqual(["gw.praise.fixed.span"]);
    expect(praiseFor(ex, { hintStage: 0, attempts: 1 })[0]).toMatch(/^gw\.praise\.(spanAdd|spanSub|km)$/);
    for (const g of new Set(Object.values(FIXED_PRAISE))) expect(lines[`gw.praise.fixed.${g}`], g).toBeDefined();
    const half = ofMode("clock").find((e) => P(e, "half"))!;
    expect(praiseFor(half, { hintStage: 0, attempts: 1 })).toEqual(["gw.praise.half"]);
  });
  it("praise after a fix names what that item's fix was (review LOW 4); first-try plot praise fits a dragged flag too", () => {
    const fixed = (m: Mode) => lines[praiseFor(ofMode(m)[0]!, { hintStage: 1, attempts: 2 })[0]!]!.text;
    expect(fixed("pair")).toMatch(/coordinates/);
    expect(fixed("plot")).toMatch(/coordinates/);
    expect(fixed("span")).toMatch(/latitudes/);
    expect(fixed("meridian")).toMatch(/lines/);
    expect(fixed("meridian")).not.toMatch(/coordinates/);
    expect(fixed("clock")).toMatch(/time/);
    expect(fixed("exception")).toMatch(/real zones/);
    expect(fixed("exception")).not.toMatch(/fixed the time/);
    expect(fixed("source")).toMatch(/coordinates/);
    expect(fixed("closure")).toMatch(/routes/);
    expect(lines["gw.praise.plot"]!.text).not.toMatch(/counted/);
  });
  it("the swap hint's 'never more than 90 degrees' test is only used where it tells the options apart (review LOW 5)", () => {
    for (const ex of ofMode("pair")) {
      const lon = Math.abs(shownLon(cityAt(P(ex, "c"))));
      const key = hintFor({ exercise: ex, lastAnswer: "swap" });
      expect(key, ex.id).toBe(lon > 90 ? "gw.hint.pair.swap" : "gw.hint.pair.swapRead");
      if (lon <= 90) expect(lines[key]!.text).not.toMatch(/90/);
    }
  });
  it("US English throughout (review M10): no British spellings in any line, prompt, option or text alternative", () => {
    const UK = /kilometre|towards|\bmum\b|harbour|travell|recognis|\btick(ed)? every|\bTick\b|wrapped round|labour|colour|centre\b|\bflat (has|got)\b/i;
    for (const [id, l] of Object.entries(lines)) expect(l.text, id).not.toMatch(UK);
    for (const ex of ALL) {
      expect(ex.prompt!.text, ex.id).not.toMatch(UK);
      expect(ex.a11yDescription, ex.id).not.toMatch(UK);
      const a = ex.answer;
      const opts = a.kind === "choice" || a.kind === "set" ? a.options : a.kind === "match" ? [...a.items, ...a.targets] : [];
      for (const o of opts) expect(o.text ?? "", ex.id).not.toMatch(UK);
      for (const st of modelSteps(ex)) expect(st, ex.id).not.toMatch(UK);
      expect(methodFor(ex)).not.toMatch(UK);
    }
    for (const o of Object.values(OBJECTIVE)) expect(o).not.toMatch(UK);
  });
  it("midnight: the method card says so, and the model names the next day or the day before", () => {
    expect(methodFor(ofMode("clock")[0]!)).toMatch(/Past midnight, it's the next day/);
    const cross = ofMode("clock").filter((e) => P(e, "h") + cityAt(P(e, "t")).utc - cityAt(P(e, "f")).utc >= 24);
    expect(cross.length).toBeGreaterThan(0);
    for (const ex of cross) expect(modelSteps(ex).join(" ")).toMatch(/the next day/);
  });
  it("Yonder is visiting a city, not living there, and speaks in the first person on the call line (review LOW 10)", () => {
    expect(lines["gw.prompt.call"]!.text).toMatch(/I call, on my clock/);
    for (const ex of ofMode("call")) expect(ex.prompt!.text).toMatch(/I'm visiting/);
    for (const ex of [...ofMode("call"), ...ofMode("desk")]) expect(`${ex.prompt!.text} ${ex.a11yDescription}`).not.toMatch(/Yonder is in|Yonder calls from/);
  });
  it("the model's spoken line points at the board where the board shows the answer", () => {
    expect(modelLineFor(ofMode("desk")[0]!)).toBe("gw.model.board");
    expect(modelLineFor(ofMode("clock")[0]!)).toBe("gw.model");
    for (const id of ["gw.model", "gw.model.board"]) expect(lines[id]).toBeDefined();
  });
  it("the worked model ends at the answer for numeric items", () => {
    for (const ex of [...ofMode("span"), ...ofMode("clock"), ...ofMode("ratio")]) {
      const last = modelSteps(ex).at(-1)!;
      const ans = modeOf(ex) === "clock" ? fmtTime(num(ex)) : `${num(ex)}`;
      expect(last, ex.id).toContain(ans);
    }
  });
  it("objectives (grown-up text) are constant per mode and carry no numbers", () => {
    for (const o of Object.values(OBJECTIVE)) expect(o).not.toMatch(/\d/);
  });
  it("screen-reader text (rendered as sr-only text in the scene) carries the givens but never the hidden answer", () => {
    for (const ex of ALL) {
      const d = ex.a11yDescription.replace(/every (10|30|15) degrees/g, "");
      const a = ex.answer;
      if (modeOf(ex) === "pair" && a.kind === "choice") expect(d, ex.id).not.toContain(a.options.find((o) => o.id === "right")!.text!);
      if (modeOf(ex) === "clock") expect(d, ex.id).not.toContain(fmtTime(num(ex)));
      if (modeOf(ex) === "call" && a.kind === "choice") expect(d, ex.id).not.toContain(a.options.find((o) => o.id === "right")!.text!);
      if (modeOf(ex) === "span") expect(d, ex.id).not.toMatch(new RegExp(`\\b${num(ex)}\\b (degrees|km|kilometres)`));
      if (modeOf(ex) === "ratio") expect(d).not.toMatch(new RegExp(`\\b${num(ex)}\\b`));
      if (modeOf(ex) === "source" && a.kind === "match") for (const t of a.targets) expect(d).not.toMatch(new RegExp(`${t.text}[^;]*from`));
      if (a.kind === "choice" && CHOICE.includes(modeOf(ex))) expect(d, ex.id).not.toContain(a.options.find((o) => o.id === a.correct)!.text!);
      if (modeOf(ex) === "exception") expect(d, ex.id).not.toMatch(/one zone|UTC\+8|zig-zag|countries choose/i);
      if (modeOf(ex) === "truesize" || modeOf(ex) === "ratio") expect(d, ex.id).not.toMatch(/\b(14|times bigger)\b/);
    }
  });
});

describe("story, voice and labelling", () => {
  it("4 intro beats, 4 outro beats, between lines at 2, 4, 6 — all voiced", () => {
    expect(gwIntro).toHaveLength(4);
    expect(gwOutro).toHaveLength(4);
    expect(Object.keys(gwBetween)).toEqual(["2", "4", "6"]);
    for (const b of [...gwIntro, ...gwOutro, ...Object.values(gwBetween)]) expect(lines[b.line], b.line).toBeDefined();
  });
  it("every prompt line exists; lines are prefixed gw., short, never praise ability or speed; speakers are in the cast", () => {
    for (const ex of ALL) expect(lines[ex.prompt!.line], ex.prompt!.line).toBeDefined();
    const speakers = (cast as { speakers: Record<string, unknown> }).speakers;
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("gw.")).toBe(true);
      expect(l.text.length, id).toBeLessThanOrEqual(170);
      expect(l.text.toLowerCase(), id).not.toMatch(/\b(smart|clever|genius|brilliant|fast|quick|speedy)\b/);
      if (l.speaker) expect(speakers[l.speaker], `${id}: ${l.speaker}`).toBeDefined();
    }
  });
  it("simplifications and fiction are labelled: standard time, made-up bike and stories, Mercator named", () => {
    for (const ex of [...ofMode("clock"), ...ofMode("call"), ...ofMode("exception")]) expect(ex.a11yDescription, ex.id).toMatch(/daylight saving is left out/i);
    for (const ex of ofMode("desk")) if (ex.answer.kind === "match" && ex.answer.pairs.time) expect(ex.a11yDescription).toMatch(/daylight saving is left out/i);
    for (const ex of [...ofMode("source"), ...ofMode("closure"), ...ofMode("madewhere")]) expect(`${ex.prompt!.text} ${ex.a11yDescription}`, ex.id).toMatch(/made up|made-up/);
    for (const ex of [...ofMode("pushpull"), ...ofMode("reasons")]) expect(ex.prompt!.text, ex.id).toMatch(/made-up/);
    for (const ex of ofMode("truesize")) expect(ex.prompt!.text).toMatch(/Mercator/);
    for (const t of [...MERIDIAN_TEXT, ...EXCEPTION_TEXT, ...PEEL_TEXT, ...TRUESIZE_TEXT, ...MADEWHERE_TEXT]) expect(Object.keys(t.opts)).toContain("right");
    expect(MAPJOB_TEXT.map((m) => m.right)).toEqual(["equal", "mercator", "globe", "globe"]);
  });
  it("docs = code: the world doc lists every level's label, every inner game, every skill and a review-flag section with dated sources", () => {
    const doc = readFileSync("docs/worlds/globe-workshop.md", "utf8");
    for (const l of LEVELS) expect(doc, l.label).toContain(l.label);
    for (const g of ["Coordinate Dive", "Time-Zone Call", "Map Peel", "Why People Move", "Trade Web", "World Desk"]) expect(doc).toContain(g);
    for (const s of globeWorkshop.skillIds) expect(doc).toContain(s);
    expect(doc).toMatch(/## Review flags/);
    for (const src of ["GeoNames", "IANA", "Britannica", "2026-12-07"]) expect(doc).toContain(src);
  });
});
