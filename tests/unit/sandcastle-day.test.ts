import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import { VOICE_LINES, renderLine } from "../../src/audio/voiceLines";
import { getSkill, getWorld } from "../../src/content";
import { checkRegistry, registry } from "../../src/content/registry";
import { masteryLevel } from "../../src/daily/memory";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { createRng } from "../../src/engine/rng";
import { buildRound, generateBand } from "../../src/engine/round";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import { IDEA_PICS, OBJECT_KINDS } from "../../src/games/sandcastle-day/art";
import {
  CALM_SCENARIOS, EARLY, FEELS, FEEL_SCENARIOS, FRIENDS, FRIEND_NAME, IDEAS, IDEA_IDS, JOIN_SCENARIOS, NO_SCENARIOS, PROPS, SPECIAL_SCENARIOS, isIdea,
  type Feel, type FriendId,
} from "../../src/games/sandcastle-day/bank";
import { sandcastleDay, sandcastleTutorial } from "../../src/games/sandcastle-day/definition";
import {
  ANGRY_LEVEL, BAND, FORMS, HARDEST_LEVEL, INCLUDE_LEVEL, INTRO, SD_LEVELS, SD_MAX_LEVEL, SKILL_OF, askedOf, calmOf, candidatesAt, feelScenarioOf, formOf, formsOfLevel,
  generateSandcastleDay, joinOf, newFormsOf, noOf, nOf, aloneOf, roundPlan, specialOf, turnOf, whoOf, type Form,
} from "../../src/games/sandcastle-day/generator";
import { buildLines } from "../../src/games/sandcastle-day/lines";
import { EXPLAIN_LINES, explainFor, hintFor, idleFor, innerGameKey, modelLineFor, outroLine, praiseFor, rightAnswers } from "../../src/games/sandcastle-day/logic";
import { cardsFor, gridFor } from "../../src/games/sandcastle-day/layout";

/**
 * Snug's Sandcastle Day (docs/curriculum/social-emotional.md J1; world doc docs/worlds/sandcastle-day.md). Every rule the
 * plan states is checked here over levels 0–9 × 50 seeds: one defensible answer (or the authored accepted set) read
 * back from the scenario tags, excluded feelings never offered, pair-diagnosed hints, no repeats in a round, one new
 * idea per level, the deny-list of words, and every spoken line in voice.json.
 */
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= SD_MAX_LEVEL; level++) all.push(...generateBand(sandcastleDay, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)?.[1] ?? 0);
const byForm = (f: Form) => all.filter((e) => formOf(e) === f);
const ch = (ex: Exercise) => { if (ex.answer.kind !== "choice") throw new Error(`${ex.id}: choice`); return ex.answer; };
const lines = buildLines();
const voiceFile = "src/games/sandcastle-day/voice.json";
const text = (id: string) => VOICE_LINES[id]?.text ?? `(missing ${id})`;
const accepted = (ex: Exercise): (string | number)[] => (ex.answer.kind === "choice" ? [ex.answer.correct, ...(ex.answer.also ?? [])] : ex.answer.kind === "number" ? [ex.answer.value] : []);
const wrongs = (ex: Exercise): string[] => (ex.answer.kind === "choice" ? ex.answer.options.map((o) => o.id).filter((id) => !accepted(ex).includes(id)) : []);
const after = (ex: Exercise, value: AnswerValue): ExerciseState => exerciseReducer(initExercise(ex), { type: "SUBMIT", value });
/** The (prompt, shown) key of an item without its slot suffix: the same key twice in a round is a repeat. */
const itemKey = (ex: Exercise) => ex.id.replace(/-(l\d+n\d+|tutorial)$/, "");

describe("Sandcastle Day: voice lines", () => {
  it("voice.json is exactly the lines built by lines.ts (run with SD_WRITE_VOICE=1 to rewrite it)", () => {
    const want = `${JSON.stringify({ lines }, null, 1)}\n`;
    if (process.env.SD_WRITE_VOICE) writeFileSync(voiceFile, want);
    expect(readFileSync(voiceFile, "utf8")).toBe(want);
  });
  it("every line is at most 14 words, captioned (non-empty) and in Snug's, Rumble's or the narrator's voice", () => {
    for (const [id, l] of Object.entries(lines)) {
      expect(l.text.trim().length, id).toBeGreaterThan(0);
      expect(l.text.split(/\s+/).length, `${id}: ${l.text}`).toBeLessThanOrEqual(14);
      expect([undefined, "snug", "rumble"], id).toContain(l.speaker);
      expect(VOICE_LINES[id], id).toBeDefined();
    }
  });
  it("J6.1 rule 7: no blocked word in any line or sr-only description (whole words)", () => {
    const BLOCKED = ["wrong", "incorrect", "bad", "naughty", "mean", "bully", "fail", "stupid", "dumb", "smart", "clever", "genius", "gifted", "talented", "good boy", "good girl", "therapy", "anxiety", "depressed", "disorder", "diagnosis", "symptom", "trauma", "normal", "abnormal"];
    const re = new RegExp(`\\b(${BLOCKED.join("|")})\\b`, "i");
    const texts = [...Object.values(lines).map((l) => l.text), ...all.map((e) => e.a11yDescription), ...all.flatMap((e) => (e.answer.kind === "choice" ? e.answer.options.map((o) => o.text ?? "") : []))];
    for (const t of texts) expect(t, t).not.toMatch(re);
  });
  it("J6.1 rule 2: no line asks the child about their own feelings, family, home or life", () => {
    for (const [id, l] of Object.entries(lines)) {
      expect(l.text, id).not.toMatch(/how (do|would|did) you feel|do you feel|has this happened|your (family|home|mum|mom|dad|friends?|school|feelings?)|who do you trust|your (own|life|body)/i);
    }
  });
  it("praise names the process, never ability", () => {
    for (const [id, l] of Object.entries(lines)) if (id.startsWith("sd.praise.")) expect(l.text, id).not.toMatch(/smart|clever|genius|brilliant|good at|so good|proud of you/i);
  });
  it("every prompt pill is exactly its spoken line (the caption is the pill)", () => {
    for (const ex of [...all, sandcastleTutorial]) {
      const vars = { ...(ex.prompt!.vars ?? {}), ...(ex.answer.kind === "number" ? { n: ex.answer.value } : {}) };
      expect(renderLine(ex.prompt!.line, vars), ex.id).toBe(ex.prompt!.text);
    }
  });
  it("every line the world can say exists: prompts, names, explanations, hints for every wrong pick, praise, models, idle", () => {
    const missing = new Set<string>();
    const need = (id: string | undefined) => { if (!id || !VOICE_LINES[id]) missing.add(String(id)); };
    for (const ex of [...all, sandcastleTutorial]) {
      need(ex.prompt?.line);
      need(explainFor(ex));
      need(idleFor(ex));
      need(modelLineFor(ex));
      for (const p of praiseFor(ex, { hintStage: 0, lastAnswer: accepted(ex)[0] ?? null })) need(p);
      for (const a of accepted(ex)) for (const p of praiseFor(ex, { hintStage: 0, lastAnswer: a })) need(p);
      if (ex.answer.kind === "choice") for (const o of ex.answer.options) need(o.say);
      for (const w of wrongs(ex)) need(hintFor(after(ex, w)));
      if (ex.answer.kind === "number") { need(hintFor(after(ex, ex.answer.value - 1))); need(hintFor(after(ex, ex.answer.value + 1))); }
    }
    for (const id of ["sd.ready", "sd.back", "sd.retry", "sd.praise.model", "sd.check", "sd.breathe.in", "sd.breathe.out", "sd.idle", "sd.idle.share"]) need(id);
    for (const g of ["faces", "turns", "play", "calm"]) need(`sd.story.outro2.${g}`);
    expect([...missing]).toEqual([]);
  });
});

describe("Sandcastle Day: registry, skills and pack (J5)", () => {
  it("is registered in sel, ages 3–5, host Snug (helper Rumble, the Crew as friends), maxLevel 9, the sd prefix", () => {
    const w = getWorld("sandcastle-day")!;
    expect(w.subject).toBe("sel");
    expect([...w.ages]).toEqual([3, 5]);
    expect(w.maxLevel).toBe(SD_MAX_LEVEL);
    expect(w.characters[0]).toBe("snug");
    expect([...w.skills].sort()).toEqual([...sandcastleDay.skillIds].sort());
    expect(EXERCISE_PREFIX["sandcastle-day"]).toBe("sd");
    expect(Object.entries(EXERCISE_PREFIX).filter(([, p]) => p === "sd").map(([g]) => g)).toEqual(["sandcastle-day"]);
    for (const ex of all) expect(ex.id.startsWith("sd-"), ex.id).toBe(true);
    expect(w.parentDescription).toMatch(/not therapy or assessment/);
  });
  it("declares topic sel.friend and sel.friend.share / sel.friend.join (3–7, no prerequisites); reuses feel.basic and calm.strategy", () => {
    expect(registry.topics.filter((t) => t.id === "sel.friend")).toHaveLength(1);
    for (const id of ["sel.friend.share", "sel.friend.join"]) {
      const s = getSkill(id)!;
      expect([...s.ages], id).toEqual([3, 7]);
      expect(s.prerequisites, id).toEqual([]);
      expect(s.topic).toBe("sel.friend");
    }
    expect(getSkill("sel.feel.basic")).toBeDefined();
    expect(getSkill("sel.calm.strategy")!.prerequisites).toEqual(["sel.feel.basic"]);
  });
  it("checkRegistry only reports the expected library-age gap (sel is 4–12 until the main agent widens it to 3–14, J5)", () => {
    const problems = checkRegistry().filter((p) => p.includes("sandcastle-day") || p.includes("sel.friend"));
    for (const p of problems) expect(p).toMatch(/world sandcastle-day: ages 3–5 must sit inside library sel ages 4–12/);
  });
  it("every skill has items at or above the mastery level (Lm = 4)", () => {
    const lm = masteryLevel(SD_MAX_LEVEL);
    expect(lm).toBe(4);
    const seen = new Set(all.filter((e) => levelOf(e) >= lm).map((e) => e.skillId));
    for (const s of sandcastleDay.skillIds) expect(seen.has(s), s).toBe(true);
  });
});

describe("Sandcastle Day: generator", () => {
  it("is deterministic: the same (level, seed, index, band) gives the same exercise", () => {
    for (const level of [0, 4, 9]) {
      const a = generateBand(sandcastleDay, level, 99, BAND);
      const b = generateBand(sandcastleDay, level, 99, BAND);
      expect(a).toEqual(b);
      expect(generateSandcastleDay(level, createRng(5), 2, { seed: 1, round: 1 })).toEqual(generateSandcastleDay(level, createRng(5), 2, { seed: 1, round: 1 }));
    }
  });
  it("every item lints, carries its form's skill, ages 3–5, difficulty = level + 1, and the finale is the last slot", () => {
    for (const ex of [...all, sandcastleTutorial]) {
      expect(lintExercise(ex), ex.id).toEqual([]);
      expect(ex.skillId, ex.id).toBe(SKILL_OF[formOf(ex)]);
      expect([...ex.ages]).toEqual([3, 5]);
    }
    for (const ex of all) {
      expect(ex.difficulty, ex.id).toBe(levelOf(ex) + 1);
      const i = Number(/n(\d+)$/.exec(ex.id)![1]);
      expect(!!ex.closer, ex.id).toBe(i === BAND - 1);
      if (ex.closer) expect(formOf(ex), ex.id).toBe(levelOf(ex) >= INCLUDE_LEVEL ? "include" : "photo");
    }
  });
  it("level table: forms per level as planned, at most 4 of one form in a band, and one new idea per level", () => {
    expect(SD_LEVELS).toHaveLength(10);
    for (let lv = 0; lv <= SD_MAX_LEVEL; lv++) {
      for (const seed of SEEDS.slice(0, 10)) {
        const band = generateBand(sandcastleDay, lv, seed, BAND);
        const counts = new Map<Form, number>();
        for (const e of band) counts.set(formOf(e), (counts.get(formOf(e)) ?? 0) + 1);
        for (const [f, c] of counts) expect(c, `L${lv} ${f}`).toBeLessThanOrEqual(4);
      }
      // the forms of a level: those of the level before, plus that level's one new idea
      if (lv > 0) {
        const before = new Set(Array.from({ length: lv }, (_, l) => formsOfLevel(l)).flat());
        const extra = formsOfLevel(lv).filter((f) => !before.has(f));
        const newOnes = newFormsOf(lv);
        expect(extra.every((f) => newOnes.includes(f) || (lv === INCLUDE_LEVEL && f === "include")), `L${lv}: ${extra}`).toBe(true);
        expect(extra.length, `L${lv}`).toBeLessThanOrEqual(1);
      }
    }
    // level 0: two forms of one idea (faces), happy and sad as answers
    expect(formsOfLevel(0).sort()).toEqual(["feel", "photo", "who"]);
    expect(INTRO.turn).toBe(1); expect(INTRO.join).toBe(2); expect(INTRO.share).toBe(3); expect(INTRO.calm).toBe(5);
    expect(INTRO.include).toBe(6); expect(INTRO.no).toBe(7); expect(INTRO.special).toBe(8);
    expect(candidatesAt(9, 1)).toEqual(["feel", "who"]);
  });
  it("level 0 asks only happy or sad; angry and scared are answers only from level 4", () => {
    for (const ex of all) {
      const f = formOf(ex);
      if (f !== "feel" && f !== "who") continue;
      const ans = f === "feel" ? feelScenarioOf(ex).face : askedOf(ex);
      if (levelOf(ex) < ANGRY_LEVEL) expect(EARLY, ex.id).toContain(ans);
    }
    const l4 = all.filter((e) => levelOf(e) === ANGRY_LEVEL && (formOf(e) === "feel" || formOf(e) === "who"));
    const strong = l4.filter((e) => !EARLY.includes(formOf(e) === "feel" ? feelScenarioOf(e).face : askedOf(e)));
    expect(strong.length / l4.length).toBeGreaterThan(0.4);
  });
  it("whose turn: lines of 2–3 up to level 8, 3–4 at level 9; snacks for 2–4 friends, up to 5 at level 9", () => {
    for (const ex of byForm("turn")) {
      const k = turnOf(ex).line.length;
      if (levelOf(ex) < HARDEST_LEVEL) expect([2, 3], ex.id).toContain(k);
      else expect([3, 4], ex.id).toContain(k);
    }
    for (const ex of byForm("share")) {
      const n = nOf(ex);
      if (levelOf(ex) < HARDEST_LEVEL) expect([2, 3, 4], ex.id).toContain(n);
      else expect([2, 3, 4, 5], ex.id).toContain(n);
      expect(ex.params?.pile, ex.id).toBe(n + 2);
      expect(n + 2).toBeLessThanOrEqual(7);
    }
  });
  it("every level yields at least 16 distinct items, and banks are big enough (≥ 12 scenarios per authored form)", () => {
    for (let lv = 0; lv <= SD_MAX_LEVEL; lv++) expect(new Set(all.filter((e) => levelOf(e) === lv).map(itemKey)).size, `L${lv}`).toBeGreaterThanOrEqual(16);
    expect(FEEL_SCENARIOS.filter((s) => EARLY.includes(s.face)).length).toBeGreaterThanOrEqual(16);
    expect(FEEL_SCENARIOS.filter((s) => !EARLY.includes(s.face)).length).toBeGreaterThanOrEqual(12);
    for (const bank of [JOIN_SCENARIOS, NO_SCENARIOS, SPECIAL_SCENARIOS, CALM_SCENARIOS]) expect(bank.length).toBeGreaterThanOrEqual(12);
    const authored = FEEL_SCENARIOS.length + JOIN_SCENARIOS.length + NO_SCENARIOS.length + SPECIAL_SCENARIOS.length + CALM_SCENARIOS.length;
    expect(authored).toBeGreaterThanOrEqual(80);
  });
  it("no item repeats within a round (every band a round builds), and no friend is on their own twice in a row of finales", () => {
    for (const seed of SEEDS) for (const level of [0, 3, 5, 8, 9]) {
      const round = buildRound(sandcastleDay, { level, seed });
      const keys = round.exercises.filter((e) => !e.closer).map(itemKey);
      expect(keys.length - new Set(keys).size, `seed ${seed} L${level}`).toBe(0);
    }
    for (const seed of SEEDS) {
      const plan = roundPlan(seed);
      const alone = plan.slice(INCLUDE_LEVEL).map((row) => row[BAND - 1]!.alone);
      for (let i = 1; i < alone.length; i++) expect(alone[i], `seed ${seed}`).not.toBe(alone[i - 1]);
    }
  });
  it("simulated rounds (fast, struggling, mixed) never serve the same item twice and end with the finale", () => {
    const patterns: ((k: number) => number)[] = [() => 1, () => 3, (k) => [1, 1, 2, 1, 3, 1, 1, 2][k]!];
    for (const seed of SEEDS.slice(0, 30)) for (const level of [0, 2, 5, 8]) for (const att of patterns) {
      const round = buildRound(sandcastleDay, { level, seed });
      let p = initialProgression(sandcastleDay.progression, level + 1);
      const items: Exercise[] = [];
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, sandcastleDay.progression)!;
        items.push(ex);
        const a = att(k);
        p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: a, firstTry: a === 1, hintsShown: 0 }, sandcastleDay.progression);
      }
      const keys = items.map(itemKey);
      expect(new Set(keys).size, `seed ${seed} L${level}`).toBe(keys.length);
      expect(items.at(-1)!.closer, `seed ${seed} L${level}`).toBe(true);
      // no more than 2 snacks with the same number of friends in a round
      const ns = items.filter((e) => formOf(e) === "share").map(nOf);
      for (const n of new Set(ns)) expect(ns.filter((x) => x === n).length).toBeLessThanOrEqual(2);
    }
  });
});

describe("Sandcastle Day: answers (J0 answer rules)", () => {
  it("every item has exactly the accepted set the tags allow; 3 options with at least one that doesn't fit", () => {
    for (const ex of [...all, sandcastleTutorial]) {
      const right = rightAnswers(ex).map(String).sort();
      expect(right, ex.id).toEqual(accepted(ex).map(String).sort());
      if (ex.answer.kind === "choice") {
        expect(ex.answer.options, ex.id).toHaveLength(3);
        expect(new Set(ex.answer.options.map((o) => o.id)).size).toBe(3);
        expect(right.length, ex.id).toBeLessThanOrEqual(2);
        expect(wrongs(ex).length, ex.id).toBeGreaterThanOrEqual(1);
        // the engine agrees: every accepted pick is right, every other pick is not
        for (const o of ex.answer.options) expect(validateAnswer(ex.answer, o.id).correct, `${ex.id} ${o.id}`).toBe(right.includes(o.id));
      }
    }
  });
  it("feelings: one answer (the drawn face); excluded feelings are never offered; before level 4 the other early face plus one later face", () => {
    for (const ex of [...byForm("feel"), sandcastleTutorial]) {
      const s = feelScenarioOf(ex);
      const ids = ch(ex).options.map((o) => o.id as Feel);
      expect(ch(ex).correct).toBe(s.face);
      expect(ch(ex).also).toBeUndefined();
      for (const x of s.excluded) expect(ids, `${ex.id} offers ${x}`).not.toContain(x);
      if (levelOf(ex) < ANGRY_LEVEL) {
        expect(ids.filter((f) => EARLY.includes(f)).sort(), ex.id).toEqual(["happy", "sad"]);
        expect(ids.filter((f) => !EARLY.includes(f)), ex.id).toHaveLength(1);
      }
    }
    // the scenario's excluded list always leaves two feelings to offer
    for (const s of FEEL_SCENARIOS) expect(FEELS.filter((f) => f !== s.face && !s.excluded.includes(f)).length, s.id).toBeGreaterThanOrEqual(2);
    // a sad scene is never offered with angry (a spoiled game can make you cross too)
    for (const s of FEEL_SCENARIOS.filter((x) => x.face === "sad" || x.face === "angry")) expect(s.excluded.length, s.id).toBe(1);
  });
  it("who looks…?: three different friends with three different faces, exactly one with the asked face", () => {
    for (const ex of byForm("who")) {
      const w = whoOf(ex);
      expect(new Set(w.map((x) => x.friend)).size).toBe(3);
      expect(new Set(w.map((x) => x.face)).size).toBe(3);
      expect(w.filter((x) => x.face === askedOf(ex)), ex.id).toHaveLength(1);
    }
  });
  it("whose turn: the right card is the front friend; the others are the friend who just had a go and one still waiting behind", () => {
    for (const ex of byForm("turn")) {
      const t = turnOf(ex);
      const ids = ch(ex).options.map((o) => o.id);
      expect(ch(ex).correct).toBe(t.line[0]);
      expect(ids).toContain(t.done);
      expect(new Set([...t.line, t.done]).size).toBe(t.line.length + 1);
      const back = ids.find((i) => i !== t.line[0] && i !== t.done)!;
      expect(t.line.slice(1)).toContain(back);
    }
  });
  it("idea items: every card is of its own job; one or two fitting cards; never 'watch first' or other debatable ideas", () => {
    for (const f of ["join", "no", "special", "calm", "include"] as Form[]) {
      for (const ex of byForm(f)) {
        for (const o of ch(ex).options) {
          expect(isIdea(o.id), o.id).toBe(true);
          expect(IDEAS[o.id as keyof typeof IDEAS].job, `${ex.id} ${o.id}`).toBe(f);
          expect(o.text ?? "", o.id).not.toMatch(/watch|walk away|excuse/i);
        }
      }
    }
    // every idea and every picture is drawn; every prompt icon is a neutral object
    for (const i of IDEA_IDS) expect(IDEA_PICS, i).toContain(IDEAS[i].pic);
    for (const ex of all) expect(OBJECT_KINDS, ex.id).toContain(ex.objectKind);
    for (const s of FEEL_SCENARIOS) expect(PROPS).toContain(s.prop);
    // labels never give the answer away (rule 4): no card says "kind", "nice", "right" or "best"
    for (const i of IDEA_IDS) expect(IDEAS[i].text, i).not.toMatch(/\b(kind|nice|right|best|good)\b/i);
  });
  it("the right answer is not guessable from position, and the include finale varies who and which idea (≤ 40 %)", () => {
    const pos = [0, 0, 0];
    const choiceItems = all.filter((e) => e.answer.kind === "choice" && formOf(e) !== "photo");
    for (const ex of choiceItems) pos[ch(ex).options.findIndex((o) => o.id === ch(ex).correct)]! += 1;
    for (const p of pos) expect(p / choiceItems.length).toBeLessThan(0.4);
    const fin = byForm("include");
    const alone = new Map<FriendId, number>();
    const idea = new Map<string, number>();
    const fpos = [0, 0, 0];
    for (const ex of fin) {
      alone.set(aloneOf(ex), (alone.get(aloneOf(ex)) ?? 0) + 1);
      for (const a of accepted(ex)) idea.set(String(a), (idea.get(String(a)) ?? 0) + 1);
      fpos[ch(ex).options.findIndex((o) => o.id === ch(ex).correct)]! += 1;
    }
    for (const [k, v] of [...alone, ...idea]) expect(v / fin.length, k).toBeLessThanOrEqual(0.4);
    for (const p of fpos) expect(p / fin.length).toBeLessThanOrEqual(0.4);
  });
  it("answer rule 7: the less kind / on-their-own roles rotate (no friend more than ⌈n / 6⌉ + 1 times per bank; never Snug or Rumble's helper role)", () => {
    const cap = (n: number) => Math.ceil(n / 6) + 1;
    const roles: [string, FriendId[]][] = [
      ["join (joiner)", JOIN_SCENARIOS.map((s) => s.joiner)],
      ["no (asker)", NO_SCENARIOS.map((s) => s.asker)],
      ["no (builder)", NO_SCENARIOS.map((s) => s.builder)],
      ["special (a, b)", SPECIAL_SCENARIOS.flatMap((s) => [s.a, s.b])],
      ["calm (angry friend)", CALM_SCENARIOS.map((s) => s.friend)],
      ["feel (upset friend)", FEEL_SCENARIOS.filter((s) => s.face !== "happy").map((s) => s.friend)],
    ];
    for (const [name, fs] of roles) for (const f of FRIENDS) expect(fs.filter((x) => x === f).length, `${name}: ${f}`).toBeLessThanOrEqual(cap(fs.length));
  });
});

describe("Sandcastle Day: hints, praise and the worked model", () => {
  it("first-miss lines are chosen by the pair (drawn, picked) and never give the answer", () => {
    for (const ex of [...all, sandcastleTutorial]) {
      const f = formOf(ex);
      for (const w of wrongs(ex)) {
        const id = hintFor(after(ex, w));
        const t = text(id);
        expect(t, `${ex.id} ${w}`).not.toMatch(/\bwrong\b/i);
        if (f === "feel") {
          const s = feelScenarioOf(ex);
          expect(id, `${ex.id} ${w}`).toBe(w === "happy" ? `sd.hint.okay.${s.friend}` : `sd.hint.face.${s.face}.${s.friend}`);
          expect(t).not.toMatch(new RegExp(`\\b${s.face}\\b`, "i"));
        }
        if (f === "who") {
          const picked = whoOf(ex).find((x) => x.friend === w)!;
          expect(id).toBe(`sd.hint.who.${w}.${picked.face}.${askedOf(ex)}`);
          expect(t).toContain(FRIEND_NAME[w as FriendId]);
          expect(t).not.toContain(FRIEND_NAME[ch(ex).correct as FriendId]);
        }
        if (f === "turn") {
          const tl = turnOf(ex);
          expect(id).toBe(w === tl.done ? `sd.hint.turn.again.${w}` : `sd.hint.turn.back.${w}`);
          expect(t).not.toContain(FRIEND_NAME[tl.line[0]!]);
        }
        if (f === "join") expect(id).toBe(`sd.hint.join.${joinOf(ex).joiner}`);
        if (f === "no") expect(id).toBe(`sd.hint.no.${noOf(ex).asker}`);
        if (f === "calm") expect(id).toBe(`sd.hint.calm.${calmOf(ex).friend}`);
        if (f === "include") expect(id).toBe(`sd.hint.include.${aloneOf(ex)}`);
        // no hint names an idea card (the hint asks about the other friend, never shows the answer)
        for (const o of ch(ex).options) if (isIdea(o.id)) expect(t.toLowerCase(), `${ex.id}`).not.toContain(IDEAS[o.id as keyof typeof IDEAS].text.toLowerCase());
      }
    }
    const sh = byForm("share")[0]!;
    expect(hintFor(after(sh, nOf(sh) - 1))).toBe("sd.hint.fewer");
    expect(hintFor(after(sh, nOf(sh) + 1))).toBe("sd.hint.more");
  });
  it("nothing taught later is named early: before level 4 no prompt, hint, praise or model says angry or scared", () => {
    for (const ex of all.filter((e) => levelOf(e) < ANGRY_LEVEL)) {
      const said = [ex.prompt!.line, explainFor(ex), modelLineFor(ex), ...praiseFor(ex, { hintStage: 0, lastAnswer: accepted(ex)[0] ?? null }), ...wrongs(ex).map((w) => hintFor(after(ex, w)))];
      for (const id of said) expect(text(id), `${ex.id} ${id}`).not.toMatch(/\b(angry|scared|cross|mad)\b/i);
    }
  });
  it("praise names what happened (the friend and the clue or idea); after the model it says we found it together", () => {
    for (const ex of byForm("feel")) {
      const s = feelScenarioOf(ex);
      expect(praiseFor(ex, { hintStage: 0, lastAnswer: s.face })).toEqual([`sd.praise.face.${s.face}.${s.friend}`]);
      expect(text(praiseFor(ex, { hintStage: 0, lastAnswer: s.face })[0]!)).toContain(FRIEND_NAME[s.friend]);
      expect(praiseFor(ex, { hintStage: 2, lastAnswer: s.face })).toEqual(["sd.praise.model"]);
    }
    for (const ex of byForm("calm")) for (const a of accepted(ex)) expect(praiseFor(ex, { hintStage: 0, lastAnswer: a })).toEqual([`sd.praise.calm.${a}.${calmOf(ex).friend}`]);
    for (const ex of byForm("special")) for (const a of accepted(ex)) expect(praiseFor(ex, { hintStage: 0, lastAnswer: a })).toEqual([`sd.praise.special.${a}`]);
    expect(renderLine("sd.praise.share", { n: 3 })).toBe("3 friends, 3 slices. One each!");
  });
  it("the worked model names the clue and the first fitting choice; every fitting card stays pressable (errorless)", () => {
    for (const ex of all) {
      const m = text(modelLineFor(ex));
      expect(m, ex.id).not.toMatch(/missing/);
      const f = formOf(ex);
      if (f === "turn") expect(m).toContain(FRIEND_NAME[turnOf(ex).line[0]!]);
      if (f === "who") expect(m).toContain(FRIEND_NAME[ch(ex).correct as FriendId]);
      if (ex.answer.kind !== "choice") continue;
      const s1 = exerciseReducer(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: wrongs(ex)[0]! }), { type: "FEEDBACK_DONE" });
      const w2 = wrongs(ex)[1];
      const s2 = w2 ? exerciseReducer(exerciseReducer(s1, { type: "SUBMIT", value: w2 }), { type: "FEEDBACK_DONE" }) : s1;
      if (!w2) continue;
      expect(s2.model, ex.id).toBe(ch(ex).correct);
      for (const a of accepted(ex)) expect(s2.eliminated, `${ex.id} ${a}`).not.toContain(a);
      const done = exerciseReducer(s2, { type: "SUBMIT", value: accepted(ex).at(-1)! });
      expect(done.feedback?.correct, ex.id).toBe(true);
    }
  });
  it("Rumble explains each kind once per round (faces again from level 4); the outro line follows the newest form solved", () => {
    expect(new Set(Object.values(EXPLAIN_LINES)).size).toBe(Object.keys(EXPLAIN_LINES).length);
    for (const ex of all) expect(EXPLAIN_LINES[innerGameKey(ex)], ex.id).toBeDefined();
    expect(innerGameKey(byForm("feel").find((e) => levelOf(e) >= ANGRY_LEVEL)!)).toBe("faces4");
    expect(outroLine(["feel", "who", "photo"])).toBe("sd.story.outro2.faces");
    expect(outroLine(["feel", "turn", "photo"])).toBe("sd.story.outro2.turns");
    expect(outroLine(["calm", "join", "include"])).toBe("sd.story.outro2.play");
    expect(outroLine(["calm", "share"])).toBe("sd.story.outro2.calm");
    expect(outroLine(["no", "special", "include"])).toBe("sd.story.outro2.turns");
  });
  it("the tutorial is Puff on the swing: happy, sad and angry, the hand on happy", () => {
    expect(sandcastleTutorial.tutorial).toBe(true);
    expect(ch(sandcastleTutorial).options.map((o) => o.id)).toEqual(["happy", "sad", "angry"]);
    expect(ch(sandcastleTutorial).correct).toBe("happy");
    expect(FORMS[sandcastleTutorial.params!.mode!]).toBe("feel");
  });
  it("special items name the one thing in the prompt; Feeling Faces prompts always say 'might feel'", () => {
    for (const ex of byForm("special")) expect(ex.prompt!.text).toMatch(/^Only one /);
    for (const ex of byForm("feel")) expect(ex.prompt!.text).toMatch(/How might \w+ feel\?$/);
    for (const ex of byForm("special")) expect(specialOf(ex)).toBeDefined();
  });
});

describe("Sandcastle Day: layout maths (targets ≥ 64 px)", () => {
  it("three cards fit in every bench the six viewports give, never under 64 px", () => {
    for (const [w, h] of [[360, 250], [390, 300], [420, 180], [300, 200], [600, 500], [500, 160], [220, 300]]) {
      const c = cardsFor(3, w, h);
      expect(Math.min(c.w, c.h), `${w}×${h}`).toBeGreaterThanOrEqual(64);
      const rows = Math.ceil(3 / c.cols);
      expect(c.cols * c.w + 10 * (c.cols - 1), `${w}×${h} width`).toBeLessThanOrEqual(w + 0.5);
      expect(rows * c.h + 10 * (rows - 1), `${w}×${h} height`).toBeLessThanOrEqual(h + 0.5);
    }
  });
  it("the snack pile (7 slices, take-back and Ready) fits rows of ≤ 4 at 64 px in a short-landscape pile box", () => {
    const g = gridFor(7 + 1 + 2, 330, 220, 96, 8, 64, 4);
    expect(g.cell).toBeGreaterThanOrEqual(64);
    expect(g.cols).toBeLessThanOrEqual(4);
    expect(Math.ceil(10 / g.cols) * g.cell + 8 * (Math.ceil(10 / g.cols) - 1)).toBeLessThanOrEqual(220);
  });
});
