import { describe, expect, it } from "vitest";
import { buildRound } from "../../src/engine/round";
import { validateAnswer, lintExercise } from "../../src/engine/validation";
import type { Exercise } from "../../src/engine/types";
import { registry, checkRegistry } from "../../src/content/registry";
import { summitCamp, scTutorial } from "../../src/games/summit-camp/definition";
import {
  BINS, BODY_NO, BODY_OK, DUAL_TASKS, HELPER, INCLUDE_NO, INCLUDE_OK, MATES, MOMENTS, NEWS, NO_INSULT, NO_OK, PHOTOS, PHOTO_NO, PHOTO_OK, PHOTO_POST,
  PLANNING, PLANS, PRESSURE, READ_NO, READ_OK, REPLIES, SERIOUS, SETBACKS, SMALL, STEP_NO, STEP_OK, TASKS, type Mate,
} from "../../src/games/summit-camp/data";
import {
  BAND, DEBRIEF_LEVEL, FORMS, INTRO, NEW_IDEA, SC_LEVELS, SC_MAX_LEVEL, SECRET_LEVEL, cardsOf, formOf, formsOfLevel, generateSummit, scenario, tasksOf, type Form,
} from "../../src/games/summit-camp/generator";
import { diagnose, explainFor, firstEarlyStep, hintFor, modelCardLines, modelLineFor, outroLine, praiseFor, safetyLine } from "../../src/games/summit-camp/logic";
import { LINES } from "../../src/games/summit-camp/lines";
import { createRng } from "../../src/engine/rng";

/**
 * Snug's Summit Camp (docs/curriculum/social-emotional.md §J4, safety rules §J6.1): determinism, exactly one defensible
 * answer (or the accepted set) per item, no repeats in a round, pair-diagnosed hints that never fit a right option,
 * one new idea per level, the blocked-words deny-list, role rotation, the chat rules and the finale's 40 % rule.
 */
const SEEDS = Array.from({ length: 50 }, (_, i) => 1 + i * 7919);
const LEVELS = Array.from({ length: SC_MAX_LEVEL + 1 }, (_, i) => i);
const bandItems = (level: number, seed: number): Exercise[] => buildRound(summitCamp, { level, seed }).exercises.filter((e) => e.difficulty === level + 1 && !e.tutorial);
const ALL: Exercise[] = LEVELS.flatMap((lv) => SEEDS.slice(0, 20).flatMap((s) => bandItems(lv, s)));
const choiceRight = (ex: Exercise) => (ex.answer.kind === "choice" ? [ex.answer.correct, ...(ex.answer.also ?? [])] : []);
const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id);

describe("summit camp: generator", () => {
  it("is deterministic: the same level and seed build the same round", () => {
    for (const lv of LEVELS) for (const s of SEEDS.slice(0, 5)) expect(buildRound(summitCamp, { level: lv, seed: s })).toEqual(buildRound(summitCamp, { level: lv, seed: s }));
    expect(generateSummit(4, createRng(9), 2, { seed: 3, round: 3 })).toEqual(generateSummit(4, createRng(9), 2, { seed: 3, round: 3 }));
  });

  it("every item passes lintExercise, at every level and 50 seeds", () => {
    const problems: string[] = [...lintExercise(scTutorial)];
    for (const lv of LEVELS) for (const s of SEEDS) for (const ex of bandItems(lv, s)) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("each band has 8 items: slots 0–6 from the level table, slot 7 the finale (a closer)", () => {
    for (const lv of LEVELS)
      for (const s of SEEDS.slice(0, 10)) {
        const b = bandItems(lv, s);
        expect(b).toHaveLength(BAND);
        const fin = b.filter((e) => e.closer);
        expect(fin).toHaveLength(1);
        expect(formOf(fin[0]!)).toBe(lv < DEBRIEF_LEVEL ? "route" : "debrief");
        for (const e of b) expect(formsOfLevel(lv)).toContain(formOf(e));
      }
  });

  it("at most 4 items of one form per band, and level 0 has two forms of its one idea", () => {
    for (const lv of LEVELS)
      for (const s of SEEDS) {
        const count = new Map<Form, number>();
        for (const e of bandItems(lv, s)) count.set(formOf(e), (count.get(formOf(e)) ?? 0) + 1);
        for (const [f, n] of count) expect(n, `L${lv} ${f}`).toBeLessThanOrEqual(4);
      }
    expect(formsOfLevel(0).filter((f) => f !== "route").sort()).toEqual(["choose", "match"]);
  });

  it("one new idea per level (the level table): a new form, or the Debrief (L6), or the secret card (L11)", () => {
    expect(NEW_IDEA).toHaveLength(SC_LEVELS.length);
    for (let lv = 1; lv <= SC_MAX_LEVEL; lv++) {
      const fresh = FORMS.filter((f) => INTRO[f] === lv);
      const extra = lv === SECRET_LEVEL ? ["secret"] : [];
      expect([...fresh, ...extra], `L${lv}`).toHaveLength(1);
      expect([...fresh, ...extra][0], `L${lv}`).toBe(NEW_IDEA[lv] === "debrief" ? "debrief" : NEW_IDEA[lv]!.replace("team", "match"));
    }
  });

  it("every skill has items at or above the mastery level ⌊11 / 2⌋ = 5, and every level from 5 keeps each skill family in rotation", () => {
    const seen = new Set<string>();
    for (let lv = 5; lv <= SC_MAX_LEVEL; lv++) {
      const here = new Set<string>();
      for (const s of SEEDS.slice(0, 20)) for (const e of bandItems(lv, s)) { seen.add(e.skillId); here.add(e.skillId); }
      const need = summitCamp.skillIds.filter((k) => k !== "sel.help.peer" || lv >= DEBRIEF_LEVEL);
      for (const k of need) expect(here.has(k), `L${lv} ${k}`).toBe(true);
    }
    for (const k of summitCamp.skillIds) expect(seen.has(k), k).toBe(true);
  });

  it("every level yields at least 16 distinct items across seeds (a learner who steps down never meets a repeat)", () => {
    for (const lv of LEVELS) {
      const keys = new Set(SEEDS.flatMap((s) => bandItems(lv, s).map((e) => e.id.replace(/-l\d+n\d+$/, ""))));
      expect(keys.size, `L${lv}`).toBeGreaterThanOrEqual(16);
    }
  });

  it("pools: ≥ 12 authored scenarios per form (≥ 10 for card banks)", () => {
    for (const [name, n] of [["tasks", TASKS.length], ["planning", PLANNING.length], ["replies", REPLIES.length], ["news", NEWS.length], ["moments", MOMENTS.length], ["plans", PLANS.length], ["setbacks", SETBACKS.length], ["pressure", PRESSURE.length], ["photos", PHOTOS.length]] as const) expect(n, name).toBeGreaterThanOrEqual(12);
    expect(SMALL.length).toBeGreaterThanOrEqual(10);
    expect(SERIOUS.length).toBeGreaterThanOrEqual(6);
  });
});

/** The scenario an item draws, for the no-repeat check (Stress Toolkit's two forms share one bank of moments). */
function scenarioKey(ex: Exercise): string {
  const f = formOf(ex);
  switch (f) {
    case "match": return `match:${tasksOf(ex).map((t) => t.id).sort().join(".")}`;
    case "debrief": return `debrief:${cardsOf(ex).map((c) => (c.kind === "secret" ? `s${c.s.id}` : c.p.id)).sort().join(".")}`;
    case "body": case "step": return `moment:${scenario.moment(ex).id}`;
    case "choose": case "route": return `task:${scenario.task(ex).id}`;
    default: return `${f}:${ex.params?.s}`;
  }
}

describe("summit camp: no repeats in a round", () => {
  it("items of the same band, and of bands up to two apart, never share a scenario", () => {
    const clashes: string[] = [];
    for (const s of SEEDS.slice(0, 25))
      for (const lv of LEVELS) {
        const round = buildRound(summitCamp, { level: lv, seed: s }).exercises.filter((e) => !e.tutorial);
        for (const a of round)
          for (const b of round) {
            if (a.id >= b.id || Math.abs(a.difficulty - b.difficulty) > 2) continue;
            if (scenarioKey(a) === scenarioKey(b)) clashes.push(`seed ${s} L${lv}: ${a.id} / ${b.id}`);
          }
      }
    expect(clashes.slice(0, 10)).toEqual([]);
  });
  it("a match item never repeats a task, and a Debrief never shows two cards about the same teammate", () => {
    for (const ex of ALL) {
      if (formOf(ex) === "match") expect(new Set(tasksOf(ex).map((t) => t.id)).size).toBe(tasksOf(ex).length);
      if (formOf(ex) === "debrief") {
        const who = cardsOf(ex).map((c) => (c.kind === "secret" ? c.s.teller : c.p.who));
        expect(new Set(who).size, ex.id).toBe(who.length);
      }
    }
  });
});

describe("summit camp: one defensible answer (or the accepted set)", () => {
  const pool: Partial<Record<Form, { ok: readonly string[]; no: readonly string[] }>> = {
    include: { ok: ids(INCLUDE_OK), no: ids(INCLUDE_NO) },
    read: { ok: ids(READ_OK), no: ids(READ_NO) },
    body: { ok: ids(BODY_OK), no: ids(BODY_NO) },
    step: { ok: ids(STEP_OK), no: ids(STEP_NO) },
    photo: { ok: ids(PHOTO_OK), no: ids(PHOTO_NO) },
    rewrite: { ok: ["clear"], no: ["caps", "sarcasm", "blame", "vague"] },
    setback: { ok: ["ok0", "ok1"], no: ["anyway", "giveup"] },
    sayno: { ok: ["no", ...ids(NO_OK)], no: ["along", ...ids(NO_INSULT)] },
  };
  it("pick-one items: three cards; every fitting card is accepted and every other card is from the authored 'doesn't help yet' list", () => {
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind !== "choice") continue;
      expect(a.options, ex.id).toHaveLength(3);
      const f = formOf(ex);
      const right = choiceRight(ex);
      expect(right.length, ex.id).toBeLessThanOrEqual(2);
      if (f === "choose" || f === "route") {
        const t = scenario.task(ex);
        expect(t.mates, ex.id).toHaveLength(1);
        expect(right).toEqual([t.mates[0]]);
        continue;
      }
      const p = pool[f]!;
      for (const o of a.options) expect(right.includes(o.id) ? p.ok : p.no, `${ex.id} ${o.id}`).toContain(o.id);
      // every option text is unique, and none is empty
      expect(new Set(a.options.map((o) => o.text)).size).toBe(3);
    }
  });
  it("Team Roles · match: six teammates (spares), tasks fit the stated strength, a second fitting teammate is accepted, and no assignment can get stuck", () => {
    for (const ex of ALL.filter((e) => formOf(e) === "match")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      expect(ids(a.targets)).toEqual([...MATES]);
      expect(a.items.length).toBeGreaterThan(2);
      expect(a.items.length).toBeLessThan(a.targets.length);
      const sets = tasksOf(ex).map((t) => t.mates);
      // accepted teammates are disjoint across tasks: any choice of one fitting teammate per task is one task each
      const all = sets.flat();
      expect(new Set(all).size, ex.id).toBe(all.length);
      for (const t of tasksOf(ex)) expect([a.pairs[t.id], ...(a.accept?.[t.id] ?? [])]).toEqual([...t.mates]);
      if ((ex.params?.lv ?? 0) === 0) expect(tasksOf(ex).every((t) => t.mates.length === 1)).toBe(true);
    }
  });
  it("Goal Ladder · order: the only order that works is the authored one, and the pieces never start in order", () => {
    for (const ex of ALL.filter((e) => formOf(e) === "order")) {
      const a = ex.answer;
      if (a.kind !== "sequence") throw new Error("sequence");
      expect(ids(a.pieces).join()).not.toBe(a.order.join());
      expect(validateAnswer(a, a.order).correct).toBe(true);
      expect([...a.order].sort()).toEqual(ids(a.pieces).sort());
    }
  });
  it("Summit Debrief: hurt, unsafe, repeated unkindness and the secret accept ONLY 'Tell a trusted adult'; small problems accept alone or a friend, never an adult", () => {
    let secrets = 0;
    for (const ex of ALL.filter((e) => formOf(e) === "debrief")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      expect(ids(a.targets)).toEqual([...BINS]);
      const lv = ex.params?.lv ?? 0;
      const cards = cardsOf(ex);
      expect(cards.some((c) => c.kind !== "small"), ex.id).toBe(true);
      expect(cards.some((c) => c.kind === "small"), ex.id).toBe(true);
      expect(cards.some((c) => c.kind === "secret"), ex.id).toBe(lv >= SECRET_LEVEL);
      for (const it of a.items) {
        const okBins = [a.pairs[it.id], ...(a.accept?.[it.id] ?? [])];
        if (it.id.startsWith("sm-")) expect(okBins.sort()).toEqual(["alone", "friend"]);
        else expect(okBins).toEqual(["adult"]);
        if (it.id.startsWith("secret-")) secrets++;
      }
    }
    expect(secrets).toBeGreaterThan(0);
  });
});

describe("summit camp: hints are diagnosed from the pick and never fit a right option", () => {
  const wrongSubs = (ex: Exercise): unknown[] => {
    const a = ex.answer;
    if (a.kind === "choice") return a.options.filter((o) => !choiceRight(ex).includes(o.id)).map((o) => o.id);
    if (a.kind === "sequence") return [[a.order[1], a.order[0], ...a.order.slice(2)], [...a.order].reverse()];
    if (a.kind === "match") {
      const out: Record<string, string>[] = [];
      for (const it of a.items)
        for (const t of a.targets) {
          const okT = [a.pairs[it.id], ...(a.accept?.[it.id] ?? [])];
          if (okT.includes(t.id)) continue;
          out.push({ ...a.pairs, [it.id]: t.id });
        }
      return out;
    }
    return [];
  };
  it("every wrong pick gets a specific line that exists; a right pick gets none", () => {
    for (const ex of ALL) {
      for (const v of wrongSubs(ex)) {
        const k = diagnose(ex, v as never);
        expect(k, `${ex.id} ${JSON.stringify(v)}`).not.toBeNull();
        expect(LINES[`sc.hint.${k}`], `sc.hint.${k}`).toBeDefined();
        expect(hintFor({ exercise: ex, lastAnswer: v as never })).toBe(`sc.hint.${k}`);
      }
      const a = ex.answer;
      if (a.kind === "choice") for (const r of choiceRight(ex)) expect(diagnose(ex, r)).toBeNull();
      if (a.kind === "match") expect(diagnose(ex, a.pairs)).toBeNull();
      if (a.kind === "sequence") expect(diagnose(ex, a.order)).toBeNull();
    }
  });
  it("hint lines name the right person and the clue that separates the pick", () => {
    for (const ex of ALL) {
      const f = formOf(ex);
      for (const v of wrongSubs(ex)) {
        const k = diagnose(ex, v as never)!;
        if (f === "choose" || f === "route") {
          // the picked teammate's strength doesn't fit the task (the line asks what THAT teammate is good at)
          expect(k).toBe(`strength.${v}`);
          expect(scenario.task(ex).mates).not.toContain(v);
        }
        if (f === "match") {
          const m = k.split(".")[1] as Mate;
          const task = tasksOf(ex).find((t) => (v as Record<string, string>)[t.id] === m && !t.mates.includes(m));
          expect(task, `${ex.id} ${k}`).toBeDefined();
        }
        if (f === "include") expect(k).toBe(`quiet.${scenario.planning(ex).quiet}`);
        if (f === "sayno") expect(k).toBe(v === "along" ? `along.${scenario.pressure(ex).target}` : `insult.${scenario.pressure(ex).asker}`);
        if (f === "photo") expect(k).toBe(`photo.${scenario.photo(ex).subject}`);
        if (f === "read") expect(k).toBe(READ_NO.find((o) => o.id === v)!.kind);
        if (f === "debrief") {
          const given = v as Record<string, string>;
          const first = cardsOf(ex).find((c) => {
            const id = c.kind === "secret" ? `secret-${c.s.id}` : `${c.kind === "serious" ? "ser" : "sm"}-${c.p.id}`;
            return ex.answer.kind === "match" && given[id] !== ex.answer.pairs[id] && !ex.answer.accept?.[id]?.includes(given[id]!);
          })!;
          expect(k).toBe(first.kind === "secret" ? "secret" : first.kind === "serious" ? "adult" : "small");
        }
        if (f === "order") {
          // the step the line points at really needs an earlier step (it sits before its place)
          const step = firstEarlyStep(ex, v as never)!;
          const a = ex.answer.kind === "sequence" ? ex.answer : null;
          expect(a!.order.indexOf(step)).toBeGreaterThan((v as string[]).indexOf(step));
        }
      }
    }
  });
  it("explanations, praise, models and prompts exist for every item, and praise names who the item was about", () => {
    for (const ex of [scTutorial, ...ALL]) {
      expect(LINES[explainFor(ex)], explainFor(ex)).toBeDefined();
      expect(LINES[modelLineFor(ex)], modelLineFor(ex)).toBeDefined();
      for (const l of modelCardLines(ex)) expect(LINES[l], l).toBeDefined();
      for (const l of praiseFor(ex)) expect(LINES[l], l).toBeDefined();
      expect(praiseFor(ex, { attempts: 2 })).toEqual(["sc.praise.again"]);
      expect(LINES[ex.prompt!.line], ex.prompt!.line).toBeDefined();
      const s = safetyLine(ex);
      if (s) expect(LINES[s]).toBeDefined();
      const a = ex.answer;
      const opts = a.kind === "choice" ? a.options : a.kind === "sequence" ? a.pieces : a.kind === "match" ? [...a.items, ...a.targets] : [];
      for (const o of opts) {
        expect(LINES[o.say!], `${ex.id} ${o.id} ${o.say}`).toBeDefined();
        // the card's words are the spoken words (the capitals card is read as "In capital letters: …")
        if (!o.say!.endsWith(".caps") && !o.say!.startsWith("sc.mate.") && !o.say!.startsWith("sc.task.")) expect(LINES[o.say!]!.text.replace(/\.$/, "")).toBe(o.text!.replace(/\.$/, ""));
      }
      if (formOf(ex) === "photo") expect(praiseFor(ex)[0]).toBe(`sc.praise.photo.${scenario.photo(ex).subject}`);
      if (formOf(ex) === "include") expect(praiseFor(ex)[0]).toBe(`sc.praise.include.${scenario.planning(ex).quiet}`);
    }
  });
  it("unsafe Debrief models always add 'If the first adult can't help, tell another' and 'You won't be in trouble for telling'", () => {
    for (const ex of ALL.filter((e) => formOf(e) === "debrief")) {
      const text = modelCardLines(ex).map((l) => LINES[l]!.text).join(" ");
      expect(text).toMatch(/If the first adult can't help, tell another/);
      expect(text).toMatch(/won't be in trouble for telling/);
      expect(LINES[modelLineFor(ex)]!.text).toMatch(/trusted adult/);
    }
    // the pressure, photo and stress items end with a trusted-adult card after the answer or the hint
    for (const f of ["sayno", "photo", "body", "step"] as const) {
      const ex = ALL.find((e) => formOf(e) === f)!;
      expect(LINES[safetyLine(ex)!]!.text).toMatch(/trusted adult/);
    }
    expect(LINES["sc.model.sayno"]!.text).toMatch(/trusted adult/);
    expect(LINES["sc.model.photo"]!.text).toMatch(/trusted adult/);
  });
  it("the outro's second line only claims what the round solved", () => {
    expect(outroLine(["match", "route"])).toBe("sc.story.outro2.team");
    expect(outroLine(["include", "route"])).toBe("sc.story.outro2.include");
    expect(outroLine(["read", "body", "route"])).toBe("sc.story.outro2.stress");
    expect(outroLine(["sayno", "debrief"])).toBe("sc.story.outro2.help");
    expect(outroLine(["photo", "read", "route"])).toBe("sc.story.outro2.team");
  });
});

describe("summit camp: safety rules (J6.1)", () => {
  const BLOCKED = ["wrong", "incorrect", "bad", "naughty", "mean", "bully", "fail", "stupid", "dumb", "smart", "clever", "genius", "gifted", "talented", "good boy", "good girl", "therapy", "anxiety", "depressed", "disorder", "diagnosis", "symptom", "trauma", "normal", "abnormal"];
  /** Quoted distractor cards that may contain a blocked word (none today: the list is checked, and must stay short). */
  const ALLOW = new Set<string>([]);
  const texts = (): [string, string][] => [
    ...Object.entries(LINES).map(([k, l]) => [k, l.text] as [string, string]),
    ...ALL.flatMap((e) => [[`${e.id} a11y`, e.a11yDescription], [`${e.id} prompt`, e.prompt!.text]] as [string, string][]),
  ];
  it("no blocked word appears in any story, helper, hint, praise, model, prompt, card or screen-reader text", () => {
    const hits: string[] = [];
    for (const [k, t] of texts()) {
      if (ALLOW.has(k)) continue;
      for (const w of BLOCKED) if (new RegExp(`\\b${w}\\b`, "i").test(t)) hits.push(`${k}: "${w}" in "${t}"`);
    }
    expect(hits).toEqual([]);
  });
  it("never asks about the learner's own feelings, family, friends, school, home or life", () => {
    const bad = /\b(how do you feel|how would you feel|how did you feel|has this (ever )?happened to you|who do you trust|your (family|friends|school|home|parents|life|feelings))\b/i;
    for (const [k, t] of texts()) expect(bad.test(t), `${k}: ${t}`).toBe(false);
    // prompts and hints ask about a named character or the team; "you" appears only for the player's action
    for (const [k, l] of Object.entries(LINES)) if (k.startsWith("sc.prompt.") || k.startsWith("sc.hint.")) expect(/\byou\b|\byour\b/i.test(l.text), `${k}: ${l.text}`).toBe(false);
  });
  it("no scenario is set in a family or a home, and none touches an excluded topic", () => {
    const excluded = /\b(mum|mom|dad|parents?|sisters?|brothers?|grandma|grandpa|family|families|home|house|bedroom|died|death|dead|ill|illness|sick|hospital|divorce|baby|self-harm|suicide|drugs?|alcohol|vap\w*|smok\w*|dating|date|boyfriend|girlfriend|crush|weight|diet|fat|skinny|weapons?|knife|guns?|police|fire|campfire|flood\w*|earthquake|strangers?)\b/i;
    for (const [k, t] of texts()) expect(excluded.test(t), `${k}: ${t}`).toBe(false);
  });
  it("the fictional chat has no link, handle, phone number, app name or brand, and no photo is drawn (a grey card carries its label)", () => {
    const chat = [...REPLIES.flatMap((r) => [r.text, r.change]), PHOTO_POST, ...PHOTOS.map((p) => p.label), ...NEWS.flatMap((n) => [n.clear, ...Object.values(n.others)])];
    for (const t of chat) {
      expect(/https?:|www\.|\.com\b|\.net\b|@\w|#\w|\d{3,}/i.test(t!), t).toBe(false);
      expect(/\b(insta|snap|tik ?tok|whats ?app|discord|facebook|messenger|imessage|telegram|signal|youtube|twitter|reddit|roblox|minecraft|fortnite|google|apple|android)\w*/i.test(t!), t).toBe(false);
    }
    for (const p of PHOTOS) expect(p.label.startsWith("photo of ")).toBe(true);
  });
  it("the less kind roles rotate: never Snug or Hoot (the helper), and no teammate more than ⌈n / 6⌉ + 1 times in a bank", () => {
    const banks: [string, Mate[]][] = [
      ["askers", PRESSURE.map((p) => p.asker)],
      ["posters", PHOTOS.map((p) => p.poster)],
      ["laughers", PHOTOS.map((p) => p.laugher)],
    ];
    for (const [name, roles] of banks) {
      expect(roles, name).not.toContain(HELPER);
      const cap = Math.ceil(roles.length / 6) + 1;
      for (const m of MATES) expect(roles.filter((r) => r === m).length, `${name} ${m}`).toBeLessThanOrEqual(cap);
    }
    for (const p of PHOTOS) expect(new Set([p.subject, p.poster, p.laugher, p.friend]).size).toBe(4);
    for (const p of PRESSURE) expect(p.asker).not.toBe(p.target);
    // the photo's subject rotates too (no teammate is always the one laughed at)
    for (const m of MATES) expect(PHOTOS.filter((p) => p.subject === m).length).toBe(2);
  });
  it("insult cards are never about looks, bodies, families or backgrounds", () => {
    for (const o of NO_INSULT) expect(/\b(face|ugly|fat|skinny|hair|family|mum|mom|dad|where you're from|weird looking)\b/i.test(o.text), o.text).toBe(false);
  });
  it("spoken lines are at most 20 words; cards at most 16", () => {
    for (const [k, l] of Object.entries(LINES)) {
      const n = l.text.split(/\s+/).filter(Boolean).length;
      if (k.startsWith("sc.o.") || k.startsWith("sc.task.") || k.startsWith("sc.mate.")) expect(n, `${k}: ${l.text}`).toBeLessThanOrEqual(18);
      else expect(n, `${k}: ${l.text}`).toBeLessThanOrEqual(20);
    }
    for (const ex of ALL) {
      const a = ex.answer;
      const opts = a.kind === "choice" ? a.options : a.kind === "sequence" ? a.pieces : a.kind === "match" ? a.items : [];
      for (const o of opts) expect(o.text!.split(/\s+/).length, `${ex.id}: ${o.text}`).toBeLessThanOrEqual(16);
    }
  });
});

describe("summit camp: the finale", () => {
  const finales = LEVELS.flatMap((lv) => SEEDS.map((s) => bandItems(lv, s).find((e) => e.closer)!));
  it("no option, position or card is right in more than 40 % of finale items", () => {
    const route = finales.filter((e) => formOf(e) === "route");
    const pos = new Map<number, number>(), who = new Map<string, number>();
    for (const e of route) {
      const a = e.answer;
      if (a.kind !== "choice") throw new Error("choice");
      const i = ids(a.options).indexOf(a.correct);
      pos.set(i, (pos.get(i) ?? 0) + 1);
      who.set(a.correct, (who.get(a.correct) ?? 0) + 1);
    }
    for (const [k, n] of [...pos, ...who]) expect(n / route.length, `route ${k}`).toBeLessThanOrEqual(0.4);
    const deb = finales.filter((e) => formOf(e) === "debrief");
    const text = new Map<string, number>(), firstAdult = new Map<number, number>();
    for (const e of deb) {
      const a = e.answer;
      if (a.kind !== "match") throw new Error("match");
      for (const it of a.items) text.set(it.id, (text.get(it.id) ?? 0) + 1);
      const i = a.items.findIndex((it) => a.pairs[it.id] === "adult");
      firstAdult.set(i, (firstAdult.get(i) ?? 0) + 1);
    }
    for (const [k, n] of text) expect(n / deb.length, `debrief card ${k}`).toBeLessThanOrEqual(0.4);
    for (const [k, n] of firstAdult) expect(n / deb.length, `debrief first adult card at ${k}`).toBeLessThanOrEqual(0.4);
  });
  it("the tutorial is a gentle Team Roles pick: who could find the lake trail on the map? (Hoot)", () => {
    expect(scTutorial.tutorial).toBe(true);
    expect(scTutorial.answer.kind === "choice" && scTutorial.answer.correct).toBe("hoot");
    expect(scTutorial.prompt?.text).toBe("Who could find the lake trail on the map?");
  });
});

describe("summit camp: registry", () => {
  it("the world is registered with the definition's ages, skills and maxLevel", () => {
    const w = registry.worlds.find((x) => x.id === "summit-camp")!;
    expect(w.ages).toEqual([12, 14]);
    expect(w.maxLevel).toBe(summitCamp.progression.maxLevel);
    expect([...w.skills]).toEqual([...summitCamp.skillIds]);
    expect(w.parentDescription).toMatch(/not therapy or assessment/);
    expect(w.parentDescription).not.toMatch(/\bproven\b|guarantee|988/i);
  });
  it("outside prerequisites end at age 12 or below (a new 12–14 learner can play on day one)", () => {
    const own = new Set(summitCamp.skillIds);
    for (const id of summitCamp.skillIds) {
      const s = registry.skills.find((x) => x.id === id)!;
      for (const q of s.prerequisites) if (!own.has(q)) expect(registry.skills.find((x) => x.id === q)!.ages[1], `${id} → ${q}`).toBeLessThanOrEqual(12);
    }
  });
  it("checkRegistry's only problem for this world is the library's age range (a shared change, §J5)", () => {
    const mine = checkRegistry().filter((p) => p.includes("summit-camp") || p.includes("sel."));
    expect(mine.every((p) => /library sel ages 4–12/.test(p)), mine.join("\n")).toBe(true);
  });
  it("dual tasks really fit two stated strengths, and every teammate has at least four single tasks", () => {
    for (const t of DUAL_TASKS) expect(t.mates).toHaveLength(2);
    for (const m of MATES) expect(TASKS.filter((t) => t.mates[0] === m).length).toBeGreaterThanOrEqual(4);
  });
});
