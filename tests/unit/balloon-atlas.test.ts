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
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import cast from "../../src/audio/cast.json";
import { registry } from "../../src/content/registry";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { balloonAtlas, yaTutorial } from "../../src/games/balloon-atlas/definition";
import { BAND, CONTINENT_CLUE_OBJECTIVE, IDEAS, LEVELS, MODE_SKILL, OBJECTIVE, SKILL, YA_MAX_LEVEL, atlasItem, generateBalloonAtlas, ideaOf, landformItem } from "../../src/games/balloon-atlas/generator";
import { HELP_KEYS, HINT_KEYS, diagnose, explainFor, explainKey, hintFor, ideasOfItem, methodFor, modelSteps, praiseFor } from "../../src/games/balloon-atlas/hints";
import {
  ATLAS_PLACES, COLD_GEAR, FIT_CLUES, FIT_NEVER, GEAR, HOME_FAMILY, LANDMARKS, LAYOUTS, PENPALS, RAINFOREST_YES, REAL_COURSES, RIVERS, TRIPS, clashes, countryContinent, hemiOf, packOf,
  seasonOf, spotAt, type LandformId,
} from "../../src/games/balloon-atlas/data";
import { GAME_OF, MODES, type Mode, atlasPlaceOf, gameOf, layoutOf, modeOf, monthOf, riverOf, spotLandform, tripOf } from "../../src/games/balloon-atlas/logic";
import { yaBetween, yaIntro, yaOutro } from "../../src/games/balloon-atlas/story";
import { CONTINENTS, type ContinentId, PLACES, continentAt } from "../../src/games/postcard-trip/geo";
import voice from "../../src/games/balloon-atlas/voice.json";

const lines = voice.lines as Record<string, { text: string; vary?: Record<string, string[]>; speaker?: string }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 11);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= YA_MAX_LEVEL; level++) ALL.push(...generateBand(balloonAtlas, level, seed, BAND));
const ofMode = (mode: Mode) => ALL.filter((e) => modeOf(e) === mode);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const CHOICE: Mode[] = ["leave", "riverdir", "home", "food", "fit", "fair"];
const MATCH: Mode[] = ["landform", "continent", "country", "atlas"];
const SET: Mode[] = ["pack", "rainforest"];
/** On the continent at the coarse map scale: the point, or one within 2.5° of it (coastal landmarks, small islands). */
const nearContinent = ([lon, lat]: readonly [number, number]): Set<ContinentId> => {
  const out = new Set<ContinentId>();
  for (const dx of [0, -2.5, 2.5]) for (const dy of [0, -2.5, 2.5]) { const c = continentAt([lon + dx, lat + dy]); if (c) out.add(c); }
  return out;
};
const firstMissKey = (ex: Exercise, value: unknown) => diagnose(ex, value);
const skillFor = (ex: Exercise) => (modeOf(ex) === "continent" && P(ex, "clue") === 1 ? SKILL.continents : MODE_SKILL[modeOf(ex)]);

describe("registry and definition", () => {
  it("is registered in the geo library, ages 9–12, host Yonder, with Ripple, Zephy and Hoot, its skills and the ya prefix", () => {
    const w = getWorld("balloon-atlas")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("geo");
    expect([...w.ages]).toEqual([9, 12]);
    expect(w.characters[0]).toBe("yonder");
    expect(w.characters).toEqual(expect.arrayContaining(["ripple", "zephy", "hoot"]));
    expect(w.maxLevel).toBe(YA_MAX_LEVEL);
    for (const s of balloonAtlas.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["balloon-atlas"]).toBe("ya");
  });
  it("geo.world.equator is reused, not redeclared; the geo path is live since the Geography integration (D-056)", () => {
    expect(registry.skills.filter((s) => s.id === "geo.world.equator")).toHaveLength(1);
    expect(balloonAtlas.skillIds).toContain("geo.world.equator");
    expect(getLibrary("geo")!.path?.live).toBe(true);
  });
  it("prerequisites point only at skills Postcard Trip teaches, assumed by age for a 12-year-old; biomes needs the equator", () => {
    const taught = new Set(registry.worlds.flatMap((w) => w.skills));
    for (const s of balloonAtlas.skillIds)
      for (const q of getSkill(s)!.prerequisites) {
        expect(taught.has(q), `${q} is taught by some world`).toBe(true);
        if (!balloonAtlas.skillIds.includes(q)) expect(getSkill(q)!.ages[1], q).toBeLessThanOrEqual(12);
      }
    expect(getSkill("geo.physical.biomes")!.prerequisites).toEqual(["geo.world.equator"]);
    expect(getSkill("geo.physical.landforms")!.prerequisites).toEqual(["geo.map.key"]);
  });
  it("a new 12-year-old (band 12–14) can open Balloon Atlas on day one, as new learning (not 'familiar'; review M11)", () => {
    for (const day of ["2026-12-07", "2026-12-08"]) {
      const input: PlanInput = { day, limit: 6, band: [12, 14], worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      const d = dayWorlds(input);
      expect(d.open).toContain("balloon-atlas");
      expect(d.familiar).not.toContain("balloon-atlas");
    }
    expect(getSkill("geo.physical.landforms")!.ages).toEqual([7, 12]);
    expect(getSkill("geo.place.landmarks")!.ages).toEqual([7, 12]);
    expect(getSkill("geo.physical.biomes")!.ages).toEqual([8, 13]);
    expect(getSkill("geo.culture.daily-life")!.ages).toEqual([7, 13]);
  });
  it("has 6–10 levels and exactly one tutorial (difficulty 1: packing for the Sahara)", () => {
    expect(YA_MAX_LEVEL + 1).toBeGreaterThanOrEqual(6);
    expect(YA_MAX_LEVEL + 1).toBeLessThanOrEqual(10);
    expect(balloonAtlas.exercises.filter((e) => e.tutorial)).toEqual([yaTutorial]);
    expect(yaTutorial.difficulty).toBe(1);
    expect(tripOf(yaTutorial).id).toBe("sahara");
    expect(lintExercise(yaTutorial)).toEqual([]);
    // the pointing hand rests on the first option, which is a right one
    expect(yaTutorial.answer.kind === "set" && yaTutorial.answer.correct.includes(yaTutorial.answer.options[0]!.id)).toBe(true);
  });
});

describe("level table: inner games, variety, new ideas and pacing", () => {
  it("every level has 8 slots and closes with the Atlas Page", () => {
    for (const l of LEVELS) {
      expect(l.slots).toHaveLength(BAND);
      expect(l.slots[BAND - 1]!.mode).toBe("atlas");
      expect(l.slots.slice(0, -1).some((s) => s.mode === "atlas")).toBe(false);
    }
  });
  it("level 0 is one inner game; ≤ 4 of a mode at level 0 and ≤ 3 after; ≥ 2 games from level 1 and ≥ 3 from level 2", () => {
    expect(new Set(LEVELS[0]!.slots.slice(0, -1).map((s) => GAME_OF[s.mode]))).toEqual(new Set(["pack"]));
    LEVELS.forEach((l, lv) => {
      const counts = new Map<string, number>();
      for (const s of l.slots.slice(0, -1)) counts.set(s.mode, (counts.get(s.mode) ?? 0) + 1);
      for (const [mode, c] of counts) expect(c, `L${lv} ${mode}`).toBeLessThanOrEqual(lv === 0 ? 4 : 3);
      const games = new Set(l.slots.slice(0, -1).map((s) => GAME_OF[s.mode]));
      if (lv >= 1) expect(games.size, `L${lv}`).toBeGreaterThanOrEqual(2);
      if (lv >= 2) expect(games.size, `L${lv}`).toBeGreaterThanOrEqual(3);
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
  it("inner games unlock one per level: pack (+ Atlas Page) → landforms → rivers → stickers → pen pals", () => {
    const first = (g: string) => LEVELS.findIndex((l) => l.slots.some((s) => GAME_OF[s.mode] === g));
    expect([first("pack"), first("atlas"), first("landform"), first("river"), first("sticker"), first("penpal")]).toEqual([0, 0, 1, 2, 3, 4]);
  });
  it("the items' own idea tags match the level table (explainKey sees the same ideas)", () => {
    for (const seed of SEEDS.slice(0, 5))
      for (let level = 0; level <= YA_MAX_LEVEL; level++)
        generateBand(balloonAtlas, level, seed, BAND).forEach((ex, i) => expect(ideasOfItem(ex).sort(), ex.id).toEqual(ideaOf(LEVELS[level]!.slots[i]!).sort()));
  });
  it("an all-first-try round meets at most two inner games beyond its level's games, and reaches level + 3 (or the top)", () => {
    const cfg = balloonAtlas.progression;
    expect(cfg.stepUpAfter).toBe(3);
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= YA_MAX_LEVEL; level++) {
        const round = buildRound(balloonAtlas, { level, seed });
        const own = new Set(LEVELS[level]!.slots.map((s) => GAME_OF[s.mode]));
        let st = initialProgression(cfg, startDifficultyFor(level, cfg));
        const extra = new Set<string>();
        let top = 0;
        while (!isRoundComplete(st, cfg)) {
          const ex = selectNextExercise(round, st, cfg)!;
          if (!own.has(gameOf(ex))) extra.add(gameOf(ex));
          top = Math.max(top, ex.difficulty);
          st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }, cfg);
        }
        expect(extra.size, `seed ${seed} L${level}`).toBeLessThanOrEqual(2);
        expect(top, `seed ${seed} L${level}`).toBe(Math.min(YA_MAX_LEVEL + 1, level + 3));
      }
  });
  it("a round mixes item types: at most 4 of one kind, and from level 1 at least two inner games before the finale", () => {
    const cfg = balloonAtlas.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= YA_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(balloonAtlas, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const kinds = new Map<string, number>();
          const games = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            kinds.set(modeOf(ex), (kinds.get(modeOf(ex)) ?? 0) + 1);
            if (!ex.closer) games.add(gameOf(ex));
            st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, cfg);
          }
          for (const [k, c] of kinds) expect(c, `seed ${seed} L${level} a${attempts} ${k}`).toBeLessThanOrEqual(4);
          if (level >= 1 && attempts === 1) expect(games.size, `seed ${seed} L${level}`).toBeGreaterThanOrEqual(2);
        }
  });
  it("Ripple explains every inner game the first time it appears in a round, and every new idea", () => {
    const cfg = balloonAtlas.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= YA_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const round = buildRound(balloonAtlas, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const games = new Set<string>();
          const fresh = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            const played = [...st.played, ex.id];
            const explains = shouldExplain(ex, played, round.exercises, st.results.length, explainKey);
            const newIdeas = ideasOfItem(ex).filter((i) => (IDEAS[P(ex, "lv")] ?? []).includes(i)).join("+");
            if (!games.has(gameOf(ex))) expect(explains, `${ex.id}: new game unexplained`).toBe(true);
            if (newIdeas && !fresh.has(`${modeOf(ex)}:${newIdeas}`)) expect(explains, `${ex.id}: new idea unexplained`).toBe(true);
            games.add(gameOf(ex));
            if (newIdeas) fresh.add(`${modeOf(ex)}:${newIdeas}`);
            st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, cfg);
          }
        }
  });
});

describe("generator: determinism and lint over every level × 50 seeds", () => {
  it("every item lints, has the declared skill for its mode, the right difficulty, a ya- id and its game as the variety key", () => {
    const problems: string[] = [];
    for (const seed of SEEDS)
      for (let level = 0; level <= YA_MAX_LEVEL; level++)
        for (const ex of generateBand(balloonAtlas, level, seed, BAND)) {
          const lint = lintExercise(ex);
          if (lint.length) problems.push(`${ex.id}: ${lint.join("; ")}`);
          if (ex.skillId !== skillFor(ex)) problems.push(`${ex.id}: skill`);
          if (ex.difficulty !== level + 1) problems.push(`${ex.id}: difficulty`);
          if (!/^ya-[a-z]+-l\d+n\d+$/.test(ex.id)) problems.push(`${ex.id}: id`);
          if (ex.variety !== gameOf(ex)) problems.push(`${ex.id}: variety`);
          if (!balloonAtlas.skillIds.includes(ex.skillId)) problems.push(`${ex.id}: undeclared skill`);
        }
    expect(problems).toEqual([]);
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    for (let level = 0; level <= YA_MAX_LEVEL; level++) {
      expect(buildRound(balloonAtlas, { level, seed: 99 })).toEqual(buildRound(balloonAtlas, { level, seed: 99 }));
      expect(JSON.stringify(buildRound(balloonAtlas, { level, seed: 99 }).exercises.map((e) => e.answer))).not.toBe(JSON.stringify(buildRound(balloonAtlas, { level, seed: 100 }).exercises.map((e) => e.answer)));
    }
  });
  it("each item is solvable: its correct value validates and the reducer accepts it", () => {
    for (const ex of [...ALL, yaTutorial]) {
      const v = correctValue(ex.answer);
      expect(validateAnswer(ex.answer, v).correct, ex.id).toBe(true);
      const st = exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v });
      expect(st.phase === "feedback" || st.phase === "solved", ex.id).toBe(true);
      expect(st.feedback?.correct, ex.id).toBe(true);
    }
  });
  it("only the finale is a closer, once per band; at every level and pace it ends the round", () => {
    const cfg = balloonAtlas.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= YA_MAX_LEVEL; level++) {
        const band = generateBand(balloonAtlas, level, seed, BAND);
        expect(band.filter((e) => e.closer).map(modeOf)).toEqual(["atlas"]);
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(balloonAtlas, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          let last: Exercise | undefined;
          while (!isRoundComplete(st, cfg)) {
            last = selectNextExercise(round, st, cfg)!;
            st = applyResult(markPlayed(st, last.id), { exerciseId: last.id, skillId: last.skillId, difficulty: last.difficulty, attempts, firstTry: attempts === 1, hintsShown: 0 }, cfg);
          }
          expect(modeOf(last!), `seed ${seed} L${level} a${attempts}`).toBe("atlas");
        }
      }
  });
  it("level 0 starts with the tutorial", () => {
    const cfg = balloonAtlas.progression;
    const round = buildRound(balloonAtlas, { level: 0, seed: 5 });
    expect(selectNextExercise(round, initialProgression(cfg, startDifficultyFor(0, cfg)), cfg)!.id).toBe("ya-tutorial-pack");
  });
  it("answer position: the right option appears in every position of every choice mode; match targets are shuffled", () => {
    for (const mode of CHOICE) {
      const pos = new Set<number>();
      let n = 0;
      for (const ex of ofMode(mode)) if (ex.answer.kind === "choice") { const a = ex.answer; pos.add(a.options.findIndex((o) => o.id === a.correct)); n = Math.max(n, a.options.length); }
      expect([...pos].sort(), mode).toEqual(Array.from({ length: n }, (_, i) => i));
    }
    for (const mode of ["continent", "country"] as Mode[]) {
      const pos = new Set<number>();
      for (const ex of ofMode(mode)) if (ex.answer.kind === "match") { const a = ex.answer; pos.add(a.targets.findIndex((t) => t.id === a.pairs[a.items[0]!.id])); }
      expect(pos.size, mode).toBeGreaterThanOrEqual(4);
    }
    const setPos = new Set<number>();
    for (const ex of ofMode("pack")) if (ex.answer.kind === "set") { const a = ex.answer; a.options.forEach((o, i) => a.correct.includes(o.id) && setPos.add(i)); }
    expect(setPos.size).toBeGreaterThanOrEqual(6);
  });
  it("no two-option items: every choice has ≥ 3 options; every match has a spare target (or rows of ≥ 3)", () => {
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind === "choice") expect(a.options.length, ex.id).toBeGreaterThanOrEqual(3);
      if (a.kind === "match" && modeOf(ex) !== "atlas") expect(a.targets.length, ex.id).toBe(a.items.length + 1);
      if (a.kind === "match" && modeOf(ex) === "atlas") for (const pre of ["h-", "s-", "p-"]) expect(a.targets.filter((t) => t.id.startsWith(pre)).length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("facts: unambiguous answers from the authored tables", () => {
  it("trips: nothing is both needed and useless; cold trips never need hot gear; the useless items are clearly useless for the letter", () => {
    for (const t of TRIPS) {
      expect(t.needed.filter((g) => t.useless.includes(g)), t.id).toEqual([]);
      if (["tundrawinter", "colddesert", "mountaintop"].includes(t.biome)) {
        expect(t.needed.some((g) => COLD_GEAR.includes(g)), t.id).toBe(true);
        expect(t.useless, t.id).toContain("shorts");
      }
      if (t.biome === "hotdesert") expect(t.useless.filter((g) => COLD_GEAR.includes(g)).length).toBeGreaterThanOrEqual(3);
      if (t.biome === "tundrasummer") expect(t.useless).toEqual(expect.arrayContaining(["snowshoes", "goggles"]));
    }
    // deserts can be cold; rainforests are on several continents
    expect(TRIPS.find((t) => t.biome === "colddesert")!.needed).toContain("parka");
    expect(new Set(TRIPS.filter((t) => t.biome === "rainforest").map((t) => t.continent)).size).toBeGreaterThanOrEqual(4);
    // the winter tundra gets little snow: snowshoes are never offered there; the summer tundra's useless items are clearly useless
    expect([...TRIPS.find((t) => t.id === "arcticwinter")!.needed, ...TRIPS.find((t) => t.id === "arcticwinter")!.useless]).not.toContain("snowshoes");
    expect(TRIPS.find((t) => t.id === "arcticsummer")!.useless).not.toContain("shorts");
    // H2: Central America makes North America a rainforest continent
    expect(RAINFOREST_YES).toContain("na");
  });
  it("level 0 never visits the same trip twice in a round (the Sahara tutorial included)", () => {
    const cfg = balloonAtlas.progression;
    for (const seed of SEEDS)
      for (const attempts of [1, 3]) {
        const round = buildRound(balloonAtlas, { level: 0, seed });
        let st = initialProgression(cfg, startDifficultyFor(0, cfg));
        const trips: string[] = [];
        while (!isRoundComplete(st, cfg)) {
          const ex = selectNextExercise(round, st, cfg)!;
          if (ex.difficulty === 1 && (modeOf(ex) === "pack" || modeOf(ex) === "leave")) trips.push(tripOf(ex).id);
          st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: 0 }, cfg);
        }
        expect(new Set(trips).size, `seed ${seed} a${attempts}: ${trips.join(",")}`).toBe(trips.length);
      }
  });
  it("pack items only show needed or useless gear for their trip; leave-one-out has exactly one useless item", () => {
    for (const ex of ofMode("pack")) {
      if (ex.answer.kind !== "set") continue;
      const t = tripOf(ex);
      for (const o of ex.answer.options) expect(t.needed.includes(o.id as never) || t.useless.includes(o.id as never), `${ex.id} ${o.id}`).toBe(true);
      expect(ex.answer.correct.every((c) => t.needed.includes(c as never))).toBe(true);
      expect(ex.answer.options.filter((o) => t.useless.includes(o.id as never)).length).toBe(ex.answer.options.length - ex.answer.correct.length);
    }
    for (const ex of ofMode("leave")) {
      if (ex.answer.kind !== "choice") continue;
      const t = tripOf(ex);
      expect(ex.answer.options.filter((o) => t.useless.includes(o.id as never)).map((o) => o.id)).toEqual([ex.answer.correct]);
    }
  });
  it("landforms: on every layout spots are ≥ 58 units apart; no two shown landforms clash; the spare isn't named; letters run left to right", () => {
    const ids: LandformId[] = ["island", "peninsula", "bay", "delta", "valley", "plateau", "mountain", "plain"];
    for (let lay = 0; lay < LAYOUTS; lay++)
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        const [ax, ay] = spotAt(lay, ids[i]!), [bx, by] = spotAt(lay, ids[j]!);
        expect(Math.hypot(ax - bx, ay - by), `layout ${lay}: ${ids[i]} ${ids[j]}`).toBeGreaterThanOrEqual(58);
      }
    const layouts = new Set<number>();
    for (const ex of ofMode("landform")) {
      if (ex.answer.kind !== "match") continue;
      layouts.add(layoutOf(ex));
      const shown = ex.answer.targets.map((t) => spotLandform(ex, t.id));
      for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) expect(clashes(shown[i]!, shown[j]!), ex.id).toBe(false);
      expect(new Set(shown).size).toBe(shown.length);
      for (const it of ex.answer.items) expect(spotLandform(ex, ex.answer.pairs[it.id]!), ex.id).toBe(it.id);
      const xs = ex.answer.targets.map((t) => spotAt(layoutOf(ex), spotLandform(ex, t.id))[0]);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
    }
    // M9: two panoramas, each mirrored, so position never gives the answer
    expect([...layouts].sort()).toEqual([0, 1, 2, 3]);
    const islandSpots = new Set(ofMode("landform").filter((e) => e.answer.kind === "match" && e.answer.items.some((i) => i.id === "island")).map((e) => (e.answer.kind === "match" ? e.answer.pairs.island : "")));
    expect(islandSpots.size).toBeGreaterThanOrEqual(3);
    expect(ofMode("landform").some((ex) => ex.answer.kind === "match" && ex.answer.items.some((i) => i.id === "island") && ex.answer.targets.some((t) => spotLandform(ex, t.id) === "peninsula"))).toBe(true);
  });
  it("rivers: the named direction is at least twice the sideways one (from source and mouth); the Nile and the Lena flow north", () => {
    for (const r of RIVERS) {
      const midLat = ((r.source[1] + r.mouth[1]) / 2) * (Math.PI / 180);
      const dx = (r.mouth[0] - r.source[0]) * Math.cos(midLat), dy = r.mouth[1] - r.source[1];
      const along = r.flows === "n" ? dy : r.flows === "s" ? -dy : r.flows === "e" ? dx : -dx;
      const side = r.flows === "n" || r.flows === "s" ? Math.abs(dx) : Math.abs(dy);
      expect(along, r.id).toBeGreaterThan(0);
      expect(along, r.id).toBeGreaterThanOrEqual(2 * side);
      expect([r.flows, { n: "s", s: "n", e: "w", w: "e" }[r.flows]]).not.toContain(r.side);
      expect(nearContinent(r.source).has(r.continent), `${r.id} source`).toBe(true);
    }
    expect(RIVERS.find((r) => r.id === "nile")!.flows).toBe("n");
    expect(RIVERS.find((r) => r.id === "lena")!.flows).toBe("n");
    // M12: a pool of at least ten real rivers, several flowing north
    expect(RIVERS.length).toBeGreaterThanOrEqual(10);
    expect(RIVERS.filter((r) => r.flows === "n").length).toBeGreaterThanOrEqual(4);
    for (const c of REAL_COURSES) expect(RIVERS.some((r) => r.id === c.river), c.river).toBe(true);
  });
  it("river cards describe what the river looks like, never its speed, and never say source or mouth (H4, M8)", () => {
    for (const ex of ofMode("riverseq")) {
      if (ex.answer.kind !== "sequence") continue;
      for (const pc of ex.answer.pieces) {
        expect(pc.text, ex.id).not.toMatch(/\b(slow|slowly|fast|quick)\b/i);
        expect(pc.text, ex.id).not.toMatch(/\b(source|mouth)\b/i);
      }
    }
    expect(ofMode("riverseq").some((e) => P(e, "rc") >= 0)).toBe(true);
    for (const k of ["ya.hint.riverseq.middle"]) expect(lines[k]!.text).not.toMatch(/\bslow/);
  });
  it("landmarks: three per continent (balanced), a natural and a human-made one where people live, none from Postcard Trip", () => {
    for (const c of CONTINENTS) {
      const here = LANDMARKS.filter((l) => l.continent === c);
      expect(here.length, c).toBe(3);
      if (c !== "antarctica") expect(new Set(here.map((l) => l.kind)), c).toEqual(new Set(["natural", "human-made"]));
      else expect(here.every((l) => l.country === null && l.unesco === null)).toBe(true);
    }
    const pcNames = PLACES.map((p) => p.shows.toLowerCase());
    for (const l of LANDMARKS) {
      expect(pcNames.some((s) => s.includes(l.name.toLowerCase().replace(/^the /, ""))), l.id).toBe(false);
      expect(nearContinent(l.at).has(l.continent), `${l.id} on ${l.continent}`).toBe(true);
      if (l.country) expect(countryContinent(l.country)).toBe(l.continent);
      for (const w of [l.name.replace(/^The /, ""), l.country?.replace(/^the /, "") ?? "#", ...CONTINENTS.map((c) => (c === "na" ? "North America" : c === "sa" ? "South America" : c[0]!.toUpperCase() + c.slice(1)))])
        expect(l.feature.includes(w), `${l.id} feature names "${w}"`).toBe(false);
    }
  });
  it("H1: from level 5 no sticker names its country or continent before a try; levels 3–4 stickers name the country and practise continents", () => {
    for (const ex of [...ofMode("country"), ...ofMode("continent")]) {
      if (ex.answer.kind !== "match") continue;
      const lv = ex.difficulty - 1;
      if (lv >= 5) {
        expect(P(ex, "clue"), ex.id).toBe(0);
        expect(ex.skillId).toBe(SKILL.landmarks);
        for (const it of ex.answer.items) {
          const lm = LANDMARKS.find((l) => l.id === it.id)!;
          if (lm.country) expect(ex.a11yDescription.includes(`in ${lm.country}`), ex.id).toBe(false);
          expect(new RegExp(`\\bin (Africa|Asia|Europe|North America|South America|Australia|Antarctica)\\b`).test(ex.a11yDescription.split("Country pages")[0]!), ex.id).toBe(false);
        }
      } else {
        expect(P(ex, "clue"), ex.id).toBe(1);
        expect(ex.skillId, ex.id).toBe(SKILL.continents);
        expect(ex.objective).toBe(CONTINENT_CLUE_OBJECTIVE);
      }
    }
    expect(ofMode("country").every((e) => e.difficulty >= 6)).toBe(true);
  });
  it("landmark stickers are balanced across continents in play (every continent 9–20 % of continent stickers)", () => {
    const count = new Map<string, number>();
    let n = 0;
    for (const ex of ofMode("continent")) if (ex.answer.kind === "match") for (const it of ex.answer.items) { const c = ex.answer.pairs[it.id]!; count.set(c, (count.get(c) ?? 0) + 1); n++; }
    for (const c of CONTINENTS) {
      const share = (count.get(c) ?? 0) / n;
      expect(share, c).toBeGreaterThanOrEqual(0.09);
      expect(share, c).toBeLessThanOrEqual(0.2);
    }
  });
  it("country pages are on different continents (so the sticker's continent points to one page); no Antarctica", () => {
    for (const ex of ofMode("country")) {
      if (ex.answer.kind !== "match") continue;
      const conts = ex.answer.targets.map((t) => countryContinent((t.text ?? "").replace(/^The /, "the ")));
      expect(conts.every(Boolean), ex.id).toBe(true);
      expect(new Set(conts).size, ex.id).toBe(conts.length);
      expect(conts).not.toContain("antarctica");
    }
  });
  it("Atlas Page places: outside the tropics, pins on their continents; July is winter in Buenos Aires; polar places only in winter; four months", () => {
    for (const p of ATLAS_PLACES) {
      expect(Math.abs(p.at[1]), p.id).toBeGreaterThan(23.5);
      expect(nearContinent(p.at).has(p.continent), p.id).toBe(true);
      expect(p.polar, p.id).toBe(Math.abs(p.at[1]) > 66.5);
    }
    expect(ATLAS_PLACES.map((p) => p.id)).not.toContain("losangeles");
    const ba = ATLAS_PLACES.find((p) => p.id === "buenosaires")!;
    const rome = ATLAS_PLACES.find((p) => p.id === "rome")!;
    expect([hemiOf(ba), seasonOf(ba, "july"), packOf(ba, "july")]).toEqual(["south", "winter", "coat"]);
    expect([seasonOf(ba, "april"), seasonOf(ba, "october"), packOf(ba, "april")]).toEqual(["autumn", "spring", "between"]);
    expect([seasonOf(rome, "july"), seasonOf(rome, "january"), seasonOf(rome, "april"), seasonOf(rome, "october")]).toEqual(["summer", "winter", "spring", "autumn"]);
    for (const ex of ofMode("atlas")) {
      const pl = atlasPlaceOf(ex);
      if (pl.polar) expect(seasonOf(pl, monthOf(ex)), ex.id).toBe("winter");
      if (P(ex, "ps") === 0) expect(pl.polar).toBe(false);
      if (P(ex, "mn") === 2) expect(["january", "july"]).toContain(monthOf(ex));
    }
    // M10: from level 4 every season (and so every pack) can be right
    const right = new Set(ofMode("atlas").filter((e) => e.difficulty >= 5).flatMap((e) => (e.answer.kind === "match" ? [e.answer.pairs.season, e.answer.pairs.pack] : [])));
    for (const k of ["s-spring", "s-summer", "s-autumn", "s-winter", "p-coat", "p-summer", "p-between", "p-polar"]) expect(right.has(k), k).toBe(true);
  });
  it("Pen-Pal Table: culture lines say “many”; three reasons of similar length (the right one not a give-away); fair sentences; pools of ten", () => {
    let longest = 0;
    for (const x of PENPALS) {
      expect(x.letter, x.id).toMatch(/^Many /);
      const ls = [x.right, x.wrong, x.notWhy].map((t) => t.length);
      expect(Math.max(...ls) / Math.min(...ls), x.id).toBeLessThanOrEqual(1.35);
      if (x.right.length === Math.max(...ls)) longest++;
      for (const t of [x.right, x.wrong, x.notWhy]) expect(t, x.id).not.toMatch(/\b(everyone|every|all|only|nothing but|never|always)\b/i);
      if (x.fair) {
        expect(x.fair.right, x.id).toMatch(/^Many /);
        expect(x.fair.most, x.id).toMatch(/^Most /);
        expect(x.fair.everyone, x.id).toMatch(/\b(Everyone|Every)\b/);
      }
    }
    expect(longest / PENPALS.length).toBeLessThan(0.6);
    expect(PENPALS.filter((x) => x.kind === "home").length).toBeGreaterThanOrEqual(10);
    expect(PENPALS.filter((x) => x.kind === "food").length).toBeGreaterThanOrEqual(10);
    expect(FIT_CLUES.length).toBeGreaterThanOrEqual(10);
    for (const ex of ofMode("fit")) {
      if (ex.answer.kind !== "choice") continue;
      const fams = ex.answer.options.map((o) => HOME_FAMILY[o.id as keyof typeof HOME_FAMILY]);
      expect(new Set(fams).size, ex.id).toBe(3);
      // M2: no option that would also be defensible for this clue
      const clueFam = HOME_FAMILY[ex.answer.correct as keyof typeof HOME_FAMILY];
      for (const o of ex.answer.options) expect(FIT_NEVER[clueFam], ex.id).not.toContain(o.id);
    }
    for (const c of FIT_CLUES) expect(HOME_FAMILY[c.home]).toBeDefined();
  });
});

describe("diagnosed first-miss hints", () => {
  /** Typical wrong answers for an item (all submittable). */
  function wrongs(ex: Exercise): unknown[] {
    const a = ex.answer;
    const out: unknown[] = [];
    if (a.kind === "choice") for (const o of a.options) if (o.id !== a.correct) out.push(o.id);
    if (a.kind === "set") {
      for (const o of a.options) if (!a.correct.includes(o.id)) out.push([...a.correct, o.id]);
      out.push(a.correct.slice(1));
      out.push(a.correct.slice(0, 1));
    }
    if (a.kind === "match") for (const it of a.items) for (const t of a.targets) if (t.id !== a.pairs[it.id]) out.push({ ...a.pairs, [it.id]: t.id });
    if (a.kind === "sequence") {
      const o = [...a.order];
      out.push([...o].reverse(), [o[1], o[0], ...o.slice(2)], [o[0], o[2], o[1], o[3]], [...o.slice(0, 3), "mouth" === o[3] ? o[2] : o[3]]);
      if (a.pieces.some((x) => x.id === "uphill")) out.push([...o.slice(0, 3), "uphill"]);
    }
    return out.filter((v) => !validateAnswer(a, v as never).correct);
  }
  it("every typical wrong answer of every generated item gets a diagnosed line, and every hint key is reachable and voiced", () => {
    const seen = new Set<string>();
    const missing: string[] = [];
    for (const ex of ALL) for (const w of wrongs(ex)) {
      const k = firstMissKey(ex, w);
      if (k) seen.add(k);
      else if (modeOf(ex) !== "riverseq" && !(ex.answer.kind === "set")) missing.push(`${ex.id}: ${JSON.stringify(w)}`);
    }
    expect(missing.slice(0, 10)).toEqual([]);
    for (const k of HINT_KEYS) {
      expect(lines[`ya.hint.${k}`], k).toBeDefined();
      expect(seen.has(k), `${k} reachable`).toBe(true);
    }
    for (const k of seen) expect(HINT_KEYS, k).toContain(k);
  });
  it("the brief's named misconceptions are diagnosed", () => {
    const nile = ofMode("riverdir").find((e) => riverOf(e).id === "nile")!;
    expect(diagnose(nile, "s")).toBe("riverdir.downMap");
    expect(lines["ya.hint.riverdir.downMap"]!.text).toMatch(/don't flow down the map/);
    const miss = ofMode("riverdir").find((e) => riverOf(e).id === "mississippi")!;
    expect(diagnose(miss, "n")).toBe("riverdir.uphill");
    const gobi = ofMode("pack").find((e) => tripOf(e).id === "gobi" && e.answer.kind === "set" && e.answer.options.some((o) => o.id === "shorts"))!;
    if (gobi.answer.kind !== "set") throw new Error("set");
    expect(diagnose(gobi, [...gobi.answer.correct, "shorts"])).toBe("pack.colddesert");
    expect(lines["ya.hint.pack.colddesert"]!.text).toMatch(/Not every desert is hot/);
    const lf = landformItem(createRng(3), "coast", 3, "ya-landform-test", 3);
    if (lf.answer.kind !== "match") throw new Error("match");
    const penSpot = lf.answer.targets.find((t) => spotLandform(lf, t.id) === "peninsula")?.id;
    if (lf.answer.items.some((i) => i.id === "island") && penSpot) expect(diagnose(lf, { ...lf.answer.pairs, island: penSpot })).toBe("landform.islandOnPeninsula");
    const rf = ofMode("rainforest")[0]!;
    expect(diagnose(rf, ["sa"])).toBe("rainforest.one");
    const cont = ofMode("continent").find((e) => e.answer.kind === "match" && e.answer.items.some((i) => LANDMARKS.find((l) => l.id === i.id)!.continent === "africa") && e.answer.targets.some((t) => t.id === "europe"))!;
    if (cont.answer.kind !== "match") throw new Error("match");
    const af = cont.answer.items.find((i) => LANDMARKS.find((l) => l.id === i.id)!.continent === "africa")!.id;
    expect(diagnose(cont, { ...cont.answer.pairs, [af]: "europe" })).toBe("continent.westBias");
    const home = ofMode("home")[0]!;
    expect(diagnose(home, "notwhy")).toBe("penpal.notWhy");
    expect(diagnose(home, "wrong")).toBe("penpal.wrong");
    const fair = ofMode("fair")[0]!;
    expect(diagnose(fair, "everyone")).toBe("penpal.everyone");
    expect(diagnose(fair, "most")).toBe("fair.most");
    const ba = atlasItem(createRng(1), "city", "ya-atlas-test", 1, "buenosaires", "july");
    expect(diagnose(ba, { hemi: "h-south", season: "s-summer", pack: "p-summer" })).toBe("atlas.opposite");
    expect(diagnose(ba, { hemi: "h-equator", season: "s-winter", pack: "p-coat" })).toBe("atlas.equator");
    expect(diagnose(ba, { hemi: "h-south", season: "s-winter", pack: "p-polar" })).toBe("atlas.notPolar");
    const rome = atlasItem(createRng(1), "city", "ya-atlas-test2", 1, "rome", "april");
    expect(diagnose(rome, { hemi: "h-north", season: "s-summer", pack: "p-between" })).toBe("atlas.months");
    expect(diagnose(rome, { hemi: "h-north", season: "s-autumn", pack: "p-between" })).toBe("atlas.opposite");
    expect(diagnose(rome, { hemi: "h-north", season: "s-spring", pack: "p-coat" })).toBe("atlas.packSeason");
    // M7: sunglasses left behind on Kilimanjaro get a line about sun and glare
    const kili = ofMode("pack").find((e) => tripOf(e).id === "kilimanjaro" && e.answer.kind === "set" && e.answer.correct.includes("sunglasses"))!;
    if (kili.answer.kind !== "set") throw new Error("set");
    expect(diagnose(kili, kili.answer.correct.filter((g) => g !== "sunglasses"))).toBe("pack.sunglasses");
    // M1: Yellowstone put on Europe is not a "west bias" (it is in North America)
    const ys = ofMode("continent").find((e) => e.answer.kind === "match" && e.answer.items.some((i) => i.id === "yellowstone") && e.answer.targets.some((t) => t.id === "europe"));
    if (ys && ys.answer.kind === "match") expect(diagnose(ys, { ...ys.answer.pairs, yellowstone: "europe" })).toBe("continent.country");
  });
  it("hint texts fit their own inner game (no other game's words) and never name the right answer of a choice", () => {
    const t = (k: string) => lines[`ya.hint.${k}`]!.text;
    for (const k of HINT_KEYS.filter((k) => k.startsWith("pack.") || k.startsWith("leave."))) expect(t(k), k).not.toMatch(/\b(spot|sticker|page|pin|river)\b/i);
    for (const k of HINT_KEYS.filter((k) => k.startsWith("atlas."))) expect(t(k), k).not.toMatch(/\b(spot|sticker|letter)\b/i);
    for (const k of HINT_KEYS.filter((k) => k.startsWith("riverdir."))) expect(t(k), k).not.toMatch(/\b(north|south|east|west)\b/i);
    for (const k of HINT_KEYS.filter((k) => k.startsWith("leave."))) for (const g of Object.values(GEAR)) expect(t(k).toLowerCase(), k).not.toContain(g.toLowerCase());
    for (const k of HINT_KEYS.filter((k) => k.startsWith("fit."))) for (const c of FIT_CLUES) expect(t(k)).not.toContain(c.text);
    // the hint after a miss is the diagnosed line when one fits, else the method explanation
    const ex = ofMode("riverdir")[0]!;
    expect(hintFor({ exercise: ex, lastAnswer: "nonsense" })).toBe(explainFor(ex));
  });
});

describe("explanations, praise, method cards and worked models", () => {
  it("every item explains, praises, shows a method card and models with lines that exist", () => {
    for (const ex of ALL) {
      expect(lines[explainFor(ex)], `${ex.id} ${explainFor(ex)}`).toBeDefined();
      for (const l of praiseFor(ex)) expect(lines[l], l).toBeDefined();
      expect(methodFor(ex).length, ex.id).toBeGreaterThan(10);
      expect(modelSteps(ex).length, ex.id).toBeGreaterThan(0);
    }
    for (const k of HELP_KEYS) expect(lines[k], k).toBeDefined();
  });
  it("praise uses the state: the worked model and a used hint get their own lines; first-try praise names the process", () => {
    const ex = ALL[0]!;
    expect(praiseFor(ex, { hintStage: 2 })).toEqual(["ya.praise.model"]);
    expect(praiseFor(ex, { hintStage: 1 })).toEqual(["ya.praise.retry"]);
    for (const m of MODES) {
      const one = ofMode(m)[0]!;
      const [l] = praiseFor(one, { hintStage: 0 });
      expect(l, m).not.toMatch(/model|retry/);
    }
  });
  it("objectives (grown-up text) are constant per mode (and per clue for stickers) and never carry an answer", () => {
    for (const mode of MODES) {
      const objs = new Set(ofMode(mode).filter((e) => !(mode === "continent" && P(e, "clue") === 1)).map((e) => e.objective));
      if (!objs.size) continue;
      expect(objs.size, mode).toBe(1);
      expect([...objs][0]).toBe(OBJECTIVE[mode]);
      expect(/\d/.test([...objs][0]!), mode).toBe(false);
    }
  });
  it("screen-reader text carries the givens but never the hidden answer", () => {
    for (const ex of ofMode("riverdir")) expect(ex.a11yDescription, ex.id).not.toMatch(/flows (north|south|east|west)/i);
    for (const ex of ofMode("atlas")) expect(ex.a11yDescription, ex.id).not.toMatch(/\bis (summer|winter)\b|pack is/i);
    for (const ex of ofMode("landform")) if (ex.answer.kind === "match") for (const it of ex.answer.items) expect(ex.a11yDescription.includes(`Spot ${ex.answer.pairs[it.id]!.toUpperCase()}, ${it.text}`), ex.id).toBe(false);
  });
});

describe("story, voice and labelling", () => {
  it("4 intro beats, 4 outro beats, between lines at 2, 4, 6 — all voiced", () => {
    expect(yaIntro).toHaveLength(4);
    expect(yaOutro).toHaveLength(4);
    expect(Object.keys(yaBetween).map(Number)).toEqual([2, 4, 6]);
    for (const b of [...yaIntro, ...yaOutro, ...Object.values(yaBetween)]) expect(lines[b.line], b.line).toBeDefined();
  });
  it("every prompt line exists; lines are prefixed ya., short, never praise ability or speed; speakers are in the cast", () => {
    for (const ex of [...ALL, yaTutorial]) expect(lines[ex.prompt!.line], ex.prompt!.line).toBeDefined();
    const speakers = Object.keys(cast.speakers);
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("ya."), id).toBe(true);
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(30);
      expect(/\b(smart|genius|clever|brilliant|fast|quick|speedy)\b/i.test(l.text), id).toBe(false);
      if (l.speaker) expect(speakers, id).toContain(l.speaker);
    }
  });
  it("simplifications are labelled on screen and in prompts: simplified maps, a typical river", () => {
    for (const ex of ofMode("riverseq")) expect(ex.a11yDescription).toMatch(P(ex, "rc") >= 0 ? /\(simplified\)/ : /typical river \(simplified\)/);
    for (const ex of ofMode("riverdir")) expect(ex.a11yDescription).toMatch(/simplified map/);
  });
  it("docs = code: the world doc lists every level's label, every inner game, every skill, the sources and a review-flag section", () => {
    const doc = readFileSync("docs/worlds/balloon-atlas.md", "utf8");
    for (const l of LEVELS) expect(doc, l.label).toContain(l.label);
    for (const g of ["Backpack Packer", "Landform Lookout", "River Run", "Landmark Stickers", "Pen-Pal Table", "Atlas Page"]) expect(doc).toContain(g);
    for (const s of balloonAtlas.skillIds) expect(doc).toContain(s);
    expect(doc).toMatch(/UNESCO World Heritage List/);
    expect(doc).toMatch(/## Review flags/);
    for (const l of LANDMARKS) expect(doc, l.name).toContain(l.name);
  });
});
