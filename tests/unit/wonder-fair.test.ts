import { describe, expect, it } from "vitest";
import { VOICE_LINES, renderLine, voiceKey } from "../../src/audio/voiceLines";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { fairTutorial, wonderFair } from "../../src/games/wonder-fair/definition";
import {
  BAND, CHANGES, CHIME_NAMES, isTrayOption, rampExercise, CHIME_LENGTHS, LIGHT_CLASSES, MATERIALS, PITCH_THING, REASONS, STALL_OF, THINGS, TICKET, TICKET_STALLS, WF_LEVELS, WF_MAX_LEVEL,
  changeOf, chimeLength, formOf, generateWonderFair, laneRanks, materialOf, parseInstrument, parsePitch, parseShade, pitchPropOf, pitchQOf, thingOf, ticketStallOf,
  type Form, type Stall,
} from "../../src/games/wonder-fair/generator";
import {
  alongStepsFor, diagnoseChimes, diagnoseMagnet, diagnosePitch, diagnoseRefreeze, diagnoseScreens, diagnoseShadow, diagnoseTicket, diagnoseUndo, diagnoseVibrate,
  explainFor, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor, rampLiveText, rollDistance,
} from "../../src/games/wonder-fair/logic";
import { fitGrid } from "../../src/games/wonder-fair/shared";

const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 5);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= WF_MAX_LEVEL; level++) all.push(...generateBand(wonderFair, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byForm = (f: Form) => all.filter((e) => formOf(e) === f);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `(missing ${id})`;
const choiceOf = (ex: Exercise) => { if (ex.answer.kind !== "choice") throw new Error(`${ex.id}: choice`); return ex.answer; };
const stallsAt = (l: number) => new Set(WF_LEVELS[l]!.forms.map((f) => STALL_OF[f]));

describe("Wonder Fair: levels, generator and determinism", () => {
  it("9 levels (maxLevel 8), one authored tutorial at difficulty 1 (soft vs hard push, two lanes) that lints", () => {
    expect(WF_LEVELS).toHaveLength(9);
    expect(wonderFair.progression.maxLevel).toBe(8);
    expect(wonderFair.progression.roundLength).toBe(BAND);
    expect(wonderFair.exercises.filter((e) => e.tutorial)).toEqual([fairTutorial]);
    expect(fairTutorial.difficulty).toBe(1);
    expect(lintExercise(fairTutorial)).toEqual([]);
    expect(formOf(fairTutorial)).toBe("push");
    expect([...laneRanks(fairTutorial)].sort()).toEqual([0, 2]);
  });

  it("the level table is the one the world doc describes (docs = code)", () => {
    expect(WF_LEVELS.map((l) => l.forms.join(" "))).toEqual([
      "push ramp",
      "vibrate source push ramp",
      "shadow mass vibrate push source ramp",
      "undo pitch shadow ramp mass vibrate push",
      "side sort pitch undo shadow mass source",
      "magnet screens side pitch sort push vibrate",
      "fishing chimes needs screens magnet pitch undo",
      "refreeze pitch undo fishing chimes side needs",
      "pitch vibrate chimes fishing screens sort refreeze",
    ]);
    expect(WF_LEVELS.map((l) => l.lanes)).toEqual([2, 2, 2, 3, 3, 3, 3, 3, 3]);
    expect(WF_LEVELS.map((l) => l.vibrate.n)).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 3]);
    expect(WF_LEVELS.map((l) => l.undo.n)).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 3]);
    expect(WF_LEVELS.map((l) => l.vibrate.bigStill)).toEqual([false, false, false, false, false, false, false, false, true]);
    expect(WF_LEVELS.map((l) => l.pitch.props.length)).toEqual([2, 2, 2, 2, 3, 3, 3, 4, 4]);
    expect(WF_LEVELS.map((l) => l.pitch.lower)).toEqual([false, false, false, false, false, false, false, true, true]);
    expect(WF_LEVELS.map((l) => l.pitch.loud)).toEqual([false, false, false, false, false, false, false, false, true]);
    expect(WF_LEVELS.map((l) => l.undo.cant)).toEqual([false, false, false, false, false, false, false, true, true]);
    expect(WF_LEVELS.map((l) => l.ticket.extra)).toEqual([false, false, false, false, false, true, true, true, true]);
    expect(WF_LEVELS.map((l) => l.ticket.stalls.length)).toEqual([2, 2, 2, 2, 5, 5, 6, 6, 6]);
    expect(WF_LEVELS.map((l) => l.ticket.stalls.includes("magnet"))).toEqual([false, false, false, false, false, false, true, true, true]);
    expect(WF_LEVELS.map((l) => l.chimes)).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 4]);
  });

  it("level 0 is Ramp Racers only; each level unlocks at most one new stall (its form first); all five stalls by level 5", () => {
    expect([...stallsAt(0)]).toEqual(["ramp-racers"]);
    for (let l = 1; l <= WF_MAX_LEVEL; l++) {
      const added = [...stallsAt(l)].filter((s) => !stallsAt(l - 1).has(s));
      expect(added.length, `level ${l}`).toBeLessThanOrEqual(1);
      if (added.length) expect(STALL_OF[WF_LEVELS[l]!.forms[0]!], `level ${l} starts with its new stall`).toBe(added[0]);
      // at most three new forms in a level (new ideas are counted in the doc; forms are the visible part)
      const newForms = WF_LEVELS[l]!.forms.filter((f) => !WF_LEVELS.slice(0, l).some((p) => p.forms.includes(f)));
      expect(newForms.length, `level ${l}`).toBeLessThanOrEqual(3);
    }
    const seen = new Set<Stall>();
    for (let l = 0; l <= 5; l++) for (const s of stallsAt(l)) seen.add(s);
    expect(seen.size).toBe(5);
    // every form is used somewhere
    const used = new Set(WF_LEVELS.flatMap((l) => l.forms));
    for (const f of ["push", "ramp", "mass", "needs", "vibrate", "source", "pitch", "chimes", "shadow", "side", "screens", "undo", "sort", "refreeze", "magnet", "fishing"] as Form[]) expect(used.has(f), f).toBe(true);
  });

  it(`every generated exercise (9 levels × 50 seeds × ${BAND}) lints, has a declared skill, ages 5–8, difficulty = level + 1, an unlocked form`, () => {
    const problems: string[] = [];
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!wonderFair.skillIds.includes(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 5 || ex.ages[1] !== 8) problems.push(`${ex.id}: ages`);
      const f = formOf(ex);
      if (f !== "ticket" && !WF_LEVELS[levelOf(ex)]!.forms.includes(f)) problems.push(`${ex.id}: form not unlocked at its level`);
      if ((indexOf(ex) === BAND - 1) !== (f === "ticket") || !!ex.closer !== (f === "ticket")) problems.push(`${ex.id}: closer placement`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= WF_MAX_LEVEL; level++) for (const ex of buildRound(wonderFair, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= WF_MAX_LEVEL; level++) {
      expect(buildRound(wonderFair, { level, seed: 9 })).toEqual(buildRound(wonderFair, { level, seed: 9 }));
      expect(buildRound(wonderFair, { level, seed: 9 }).exercises).not.toEqual(buildRound(wonderFair, { level, seed: 10 }).exercises);
      for (let i = 0; i < BAND; i++) expect(generateWonderFair(level, createRng(42), i)).toEqual(generateWonderFair(level, createRng(42), i));
    }
    expect(generateWonderFair(99, createRng(1), 0).id).toMatch(/-l8n0$/);
    expect(generateWonderFair(-3, createRng(1), 0).id).toMatch(/-l0n0$/);
  });

  it("a played round mixes stalls, never repeats one form more than four times, and always ends with the Golden Ticket", () => {
    for (const seed of SEEDS.slice(0, 20)) for (let level = 0; level <= WF_MAX_LEVEL; level++) for (const firstTry of [true, false]) {
      const round = buildRound(wonderFair, { level, seed });
      let p = initialProgression(wonderFair.progression, level + 1);
      const forms: Form[] = [];
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, wonderFair.progression)!;
        forms.push(formOf(ex));
        p = { ...p, played: [...p.played, ex.id] };
        p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: firstTry ? 1 : 2, firstTry, hintsShown: 0 }, wonderFair.progression);
      }
      expect(forms.at(-1), `L${level} s${seed}`).toBe("ticket");
      expect(forms.slice(0, -1)).not.toContain("ticket");
      const counts = new Map<Form, number>();
      for (const f of forms) counts.set(f, (counts.get(f) ?? 0) + 1);
      expect(Math.max(...counts.values()), `L${level} s${seed}: ${forms.join(",")}`).toBeLessThanOrEqual(4);
      expect(new Set(forms.map((f) => STALL_OF[f])).size).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("Wonder Fair: content is right and unambiguous at every level", () => {
  it("Ramp Racers: the right lane follows the physics; ranks are shuffled; two lanes are always the extremes", () => {
    for (const f of ["push", "ramp", "mass", "needs"] as const) {
      for (const ex of byForm(f)) {
        const a = choiceOf(ex);
        const ranks = laneRanks(ex);
        expect(ranks.length).toBe(WF_LEVELS[levelOf(ex)]!.lanes);
        expect([...ranks].sort()).toEqual(ranks.length === 2 ? [0, 2] : [0, 1, 2]);
        const want = f === "mass" ? 0 : 2;
        expect(ranks[a.options.findIndex((o) => o.id === a.correct)], ex.id).toBe(want);
        // the test run agrees: the right lane rolls farthest (needs: both reach the flag)
        if (f !== "needs") {
          const d = ranks.map((r) => rollDistance(f, r));
          expect(d[a.options.findIndex((o) => o.id === a.correct)]).toBe(Math.max(...d));
          expect(new Set(d).size).toBe(d.length);
        } else expect(new Set(ranks.map((r) => rollDistance(f, r))).size).toBe(1);
      }
    }
  });

  it("Drum Stall: exactly one instrument shakes and it is the answer; the level-8 trap makes the still ones big", () => {
    for (const ex of byForm("vibrate")) {
      const a = choiceOf(ex);
      const shaking = a.options.filter((o) => parseInstrument(o.art).shaking);
      expect(shaking.map((o) => o.id), ex.id).toEqual([a.correct]);
      expect(new Set(a.options.map((o) => parseInstrument(o.art).kind)).size).toBe(a.options.length);
      if (WF_LEVELS[levelOf(ex)]!.vibrate.bigStill) for (const o of a.options) expect(parseInstrument(o.art).big, ex.id).toBe(o.id !== a.correct);
    }
    for (const ex of byForm("source")) expect(choiceOf(ex).correct).toBe("part");
  });

  it("pitch: higher = small / thin / short / tight; the loud trap only on 'higher' band items, on the lower-sounding band", () => {
    let loud = 0;
    for (const ex of byForm("pitch")) {
      const a = choiceOf(ex);
      const prop = pitchPropOf(ex);
      const q = pitchQOf(ex);
      expect(WF_LEVELS[levelOf(ex)]!.pitch.props).toContain(prop);
      if (q === "lower") expect(WF_LEVELS[levelOf(ex)]!.pitch.lower).toBe(true);
      const right = parsePitch(a.options.find((o) => o.id === a.correct)!.art);
      expect(right.rank, ex.id).toBe(q === "higher" ? 0 : 1);
      expect(right.prop).toBe(prop);
      for (const o of a.options) {
        const p = parsePitch(o.art);
        if (p.hard) {
          loud++;
          expect(PITCH_THING[p.prop]).toBe("band");
          expect(q).toBe("higher");
          expect(p.rank).toBe(1);
          expect(WF_LEVELS[levelOf(ex)]!.pitch.loud).toBe(true);
        }
      }
      expect(ex.objective.toLowerCase()).not.toMatch(/\b(small|thin|short|tight|big|thick|long|loose)\b/); // the objective never names the answer
    }
    expect(loud).toBeGreaterThan(10);
  });

  it("chimes: the order runs from the longest (lowest sound) to the shortest; pieces start out of order", () => {
    for (const ex of byForm("chimes")) {
      if (ex.answer.kind !== "sequence") throw new Error("sequence");
      const lens = ex.answer.order.map((id) => chimeLength((ex.answer.kind === "sequence" ? ex.answer.pieces : []).find((p) => p.id === id)!.art));
      expect(lens).toEqual([...CHIME_LENGTHS[WF_LEVELS[levelOf(ex)]!.chimes]]);
      for (let i = 1; i < lens.length; i++) expect(lens[i]!).toBeLessThan(lens[i - 1]!);
      expect(ex.answer.pieces.map((p) => p.id)).not.toEqual(ex.answer.order);
      expect(validateAnswer(ex.answer, ex.answer.order).correct).toBe(true);
    }
  });

  it("Shadow Theatre: the shadow is the same puppet, dark; the mirror is the same puppet in colour; the other is another puppet; shadows fall on the far side", () => {
    for (const ex of byForm("shadow")) {
      const a = choiceOf(ex);
      expect(a.correct).toBe("dark");
      const s = Object.fromEntries(a.options.map((o) => [o.id, parseShade(o.art)]));
      expect(s.dark!.puppet).toBe(s.mirror!.puppet);
      expect(s.mirror!.kind).toBe("mirror");
      expect(s.other!.puppet).not.toBe(s.dark!.puppet);
      expect(s.other!.kind).toBe("dark");
      expect(ex.prompt!.text).toContain(s.dark!.puppet);
    }
    for (const ex of byForm("side")) expect(choiceOf(ex).correct).toBe((ex.params?.torch ?? 0) === 0 ? "r" : "l");
  });

  it("light screens: each material goes in the box of how much light it lets through; all three boxes are used; no repeats", () => {
    for (const ex of byForm("screens")) {
      if (ex.answer.kind !== "match") throw new Error("match");
      const { items, targets, pairs } = ex.answer;
      expect(targets.map((t) => t.id)).toEqual([...LIGHT_CLASSES]);
      expect(items).toHaveLength(WF_LEVELS[levelOf(ex)]!.screens);
      for (const it of items) expect(pairs[it.id], ex.id).toBe(MATERIALS[materialOf(it.art)]!.light);
      expect(new Set(Object.values(pairs)).size).toBe(3);
      expect(new Set(items.map((i) => i.art)).size).toBe(items.length);
    }
  });

  it("freezer: exactly one card is the odd one out; sorting follows the 'can change back' rule; refreeze always sets again", () => {
    for (const ex of byForm("undo")) {
      const a = choiceOf(ex);
      const cant = (ex.params?.q ?? 0) === 1;
      const want = !cant;
      expect(a.options.filter((o) => CHANGES[changeOf(o.art)]!.back === want).map((o) => o.id), ex.id).toEqual([a.correct]);
      expect(a.options).toHaveLength(WF_LEVELS[levelOf(ex)]!.undo.n);
      if (cant) expect(WF_LEVELS[levelOf(ex)]!.undo.cant).toBe(true);
    }
    for (const ex of byForm("sort")) {
      if (ex.answer.kind !== "match") throw new Error("match");
      const { items, pairs } = ex.answer;
      for (const it of items) expect(pairs[it.id]).toBe(CHANGES[changeOf(it.art)]!.back ? "back" : "noBack");
      expect(new Set(Object.values(pairs)).size).toBe(2);
    }
    for (const ex of byForm("refreeze")) expect(choiceOf(ex).correct).toBe("again");
  });

  it("magnets: iron and steel only; one steel thing in the pick-one; fishing = every steel thing, with at least one other metal; no coins anywhere", () => {
    expect(Object.keys(THINGS).some((k) => /coin/i.test(k + THINGS[k]!.name))).toBe(false);
    for (const [k, t] of Object.entries(THINGS)) {
      if (t.cls === "steel") expect(t.name, k).toMatch(/^(steel|iron) /);
      if (t.cls === "metal") expect(t.name, k).toMatch(/^(aluminium|copper) /);
    }
    for (const ex of byForm("magnet")) {
      const a = choiceOf(ex);
      const cls = a.options.map((o) => THINGS[thingOf(o.art)]!.cls).sort();
      expect(cls).toEqual(["metal", "other", "steel"]);
      expect(THINGS[thingOf(a.options.find((o) => o.id === a.correct)!.art)]!.cls).toBe("steel");
    }
    for (const ex of byForm("fishing")) {
      if (ex.answer.kind !== "set") throw new Error("set");
      const { options, correct } = ex.answer;
      expect(options).toHaveLength(WF_LEVELS[levelOf(ex)]!.fishing);
      expect([...correct].sort()).toEqual(options.filter((o) => THINGS[thingOf(o.art)]!.cls === "steel").map((o) => o.id).sort());
      expect(options.some((o) => THINGS[thingOf(o.art)]!.cls === "metal")).toBe(true);
      expect(options.length - correct.length).toBeGreaterThanOrEqual(2);
      expect(new Set(options.map((o) => o.art)).size).toBe(options.length);
    }
  });

  it("Golden Ticket: the answer is the stall's cause; only unlocked stalls; colours differ (and are offered) from level 5", () => {
    for (const ex of byForm("ticket")) {
      const a = choiceOf(ex);
      const stall = ticketStallOf(ex);
      const spec = WF_LEVELS[levelOf(ex)]!.ticket;
      expect(spec.stalls).toContain(stall);
      expect(a.correct).toBe(TICKET[stall].cause);
      expect(a.options.map((o) => o.id).sort()).toEqual([TICKET[stall].cause, ...TICKET[stall].others].sort());
      for (const o of a.options) expect(REASONS[o.id]).toBeDefined();
      expect(ex.skillId).toBe(TICKET[stall].skill);
      expect(ex.params!.extra).toBe(spec.extra || stall === "shadow" ? 1 : 0);
    }
    // every ticket stall appears
    expect(new Set(byForm("ticket").map(ticketStallOf))).toEqual(new Set(TICKET_STALLS));
  });

  it("answer position is never fixed: in every pick-one form, the right answer appears in every position", () => {
    const forms: Form[] = ["push", "ramp", "mass", "needs", "vibrate", "source", "pitch", "shadow", "side", "undo", "refreeze", "magnet", "ticket"];
    for (const f of forms) {
      const byN = new Map<number, Set<number>>();
      for (const ex of byForm(f)) {
        const a = choiceOf(ex);
        // the tray's third answer ("the same", "no shadow") is never right and always last; positions count the board's options
        const opts = a.options.filter((o) => !isTrayOption(o.id));
        const n = opts.length;
        if (!byN.has(n)) byN.set(n, new Set());
        byN.get(n)!.add(opts.findIndex((o) => o.id === a.correct));
      }
      for (const [n, pos] of byN) expect([...pos].sort(), `${f} with ${n} options`).toEqual(Array.from({ length: n }, (_, i) => i));
    }
  });

  it("objectives never contain the answer", () => {
    for (const ex of all) {
      const o = ex.objective.toLowerCase();
      if (ex.answer.kind === "choice") {
        const a = ex.answer;
        const right = a.options.find((x) => x.id === a.correct)!;
        if (right.text && right.text.length > 3) expect(o, ex.id).not.toContain(right.text.toLowerCase());
      }
      expect(o).not.toMatch(/\b(top|middle|bottom) lane\b/);
    }
  });
});

describe("Wonder Fair: diagnosed hints, ladder and voice", () => {
  const find = (f: Form, pred: (e: Exercise) => boolean = () => true) => all.find((e) => formOf(e) === f && pred(e))!;

  it("diagnoses typical wrong answers, and each hint's TEXT fits its misconception and item", () => {
    // ramps
    expect(text(hintFor({ ...initExercise(find("push")), lastAnswer: "x" }))).toMatch(/bigger push/i);
    expect(text(hintFor({ ...initExercise(find("ramp")), lastAnswer: "x" }))).toMatch(/higher ramp/i);
    expect(text(hintFor({ ...initExercise(find("mass")), lastAnswer: "x" }))).toMatch(/heavy wagons don't roll farther/i);
    expect(text(hintFor({ ...initExercise(find("needs")), lastAnswer: "x" }))).toMatch(/heavier wagon .* bigger push/i);
    // vibration and source
    const vib = find("vibrate");
    const still = choiceOf(vib).options.find((o) => o.id !== choiceOf(vib).correct)!.id;
    expect(diagnoseVibrate(vib, still)).toBe("still");
    expect(text(`wf.hint.vibrate.${diagnoseVibrate(vib, still)}`)).toMatch(/still/i);
    const trap = find("vibrate", (e) => (e.params?.big ?? 0) === 1);
    expect(diagnoseVibrate(trap, choiceOf(trap).options.find((o) => o.id !== choiceOf(trap).correct)!.id)).toBe("big");
    expect(text("wf.hint.vibrate.big")).toMatch(/big things/i);
    expect(text(hintFor({ ...initExercise(find("source")), lastAnswer: "ear" }))).toMatch(/ears hear/i);
    // pitch: one rule per property and question; the loud trap
    for (const prop of ["size", "thick", "length", "tight"] as const) for (const q of ["higher", "lower"] as const) {
      const ex = all.find((e) => formOf(e) === "pitch" && pitchPropOf(e) === prop && pitchQOf(e) === q && !(e.params?.loud ?? 0));
      if (!ex) continue;
      const wrong = choiceOf(ex).options.find((o) => o.id !== choiceOf(ex).correct)!.id;
      const line = text(`wf.hint.pitch.${diagnosePitch(ex, wrong)}`);
      expect(diagnosePitch(ex, wrong)).toBe(`${prop}.${q}`);
      expect(line.toLowerCase(), `${prop} ${q}`).toContain(q);
      expect(line.toLowerCase()).toContain({ size: "drum", thick: "band", length: "chime", tight: "band" }[prop]);
    }
    const loud = find("pitch", (e) => (e.params?.loud ?? 0) === 1);
    expect(diagnosePitch(loud, choiceOf(loud).options.find((o) => o.id !== choiceOf(loud).correct)!.id)).toBe("loud");
    expect(text("wf.hint.pitch.loud")).toMatch(/louder, not higher/i);
    // chimes
    expect(diagnoseChimes(["c1", "c2", "c3"], ["c3", "c2", "c1"])).toBe("reverse");
    expect(diagnoseChimes(["c1", "c2", "c3", "c4"], ["c1", "c3", "c2", "c4"])).toBe("middle");
    expect(diagnoseChimes(["c1", "c2", "c3"], ["c2", "c1", "c3"])).toBe("start");
    expect(text("wf.hint.chimes.reverse")).toMatch(/long chimes sound low/i);
    // shadows
    expect(diagnoseShadow("mirror")).toBe("mirror");
    expect(diagnoseShadow("other")).toBe("shape");
    expect(text("wf.hint.shadow.mirror")).toMatch(/isn't a picture/i);
    expect(text("wf.hint.shadow.shape")).toMatch(/same shape/i);
    expect(text(hintFor({ ...initExercise(find("side")), lastAnswer: "l" }))).toMatch(/far side/i);
    // screens: the first misplaced material's true box
    const scr = find("screens");
    if (scr.answer.kind !== "match") throw new Error("match");
    const sa = scr.answer;
    const swapTo = (cls: string) => (cls === "none" ? "through" : "none");
    const firstItem = sa.items[0]!;
    const wrongMap = { ...sa.pairs, [firstItem.id]: swapTo(sa.pairs[firstItem.id]!) };
    expect(diagnoseScreens(scr, wrongMap)).toBe(MATERIALS[materialOf(firstItem.art)]!.light);
    expect(text("wf.hint.light.through")).toMatch(/clear/i);
    expect(text("wf.hint.light.some")).toMatch(/some light/i);
    expect(text("wf.hint.light.none")).toMatch(/block/i);
    // freezer
    const undoCan = find("undo", (e) => (e.params?.q ?? 0) === 0);
    const cooked = choiceOf(undoCan).options.find((o) => !CHANGES[changeOf(o.art)]!.back)!.id;
    expect(diagnoseUndo(undoCan, cooked)).toBe("cooked");
    const undoCant = find("undo", (e) => (e.params?.q ?? 0) === 1);
    const melted = choiceOf(undoCant).options.find((o) => CHANGES[changeOf(o.art)]!.back)!.id;
    expect(diagnoseUndo(undoCant, melted)).toBe("melted");
    expect(hintFor({ ...initExercise(undoCan), lastAnswer: cooked })).toBe("wf.hint.undo.baked");
    expect(text("wf.hint.undo.baked")).toMatch(/toasting, baking and popping/i);
    expect(text("wf.hint.undo.melted")).toMatch(/melting and freezing/i);
    const ref = find("refreeze", (e) => (e.params?.what ?? 0) === 1);
    expect(diagnoseRefreeze(ref, "gone")).toBe("gone.choc");
    expect(text("wf.hint.refreeze.gone.choc")).toMatch(/chocolate isn't gone/i);
    expect(text("wf.hint.refreeze.gone.juice")).toMatch(/juice isn't gone/i);
    expect(text("wf.hint.refreeze.puddle.juice")).toMatch(/freezer/i);
    expect(text("wf.hint.refreeze.puddle.choc")).toMatch(/cools/i);
    // magnets
    const mag = find("magnet");
    const ma = choiceOf(mag);
    const metal = ma.options.find((o) => THINGS[thingOf(o.art)]!.cls === "metal")!.id;
    const other = ma.options.find((o) => THINGS[thingOf(o.art)]!.cls === "other")!.id;
    expect(diagnoseMagnet(mag, metal)).toBe("metal");
    expect(diagnoseMagnet(mag, other)).toBe("other");
    const fish = find("fishing");
    if (fish.answer.kind !== "set") throw new Error("set");
    expect(diagnoseMagnet(fish, fish.answer.correct.slice(0, 1))).toBe("missed");
    expect(text("wf.hint.magnet.metal")).toMatch(/not every metal/i);
    expect(text("wf.hint.magnet.other")).toMatch(/wood, plastic/i);
    // golden ticket
    expect(diagnoseTicket({ params: { extra: 1 } }, "colour")).toBe("colour");
    expect(diagnoseTicket({ params: { extra: 0 } }, "colour")).toBe("same");
    expect(diagnoseTicket({ params: { extra: 1 } }, "wheels")).toBe("same");
    expect(text("wf.hint.ticket.colour")).toMatch(/colour doesn't change/i);
    expect(text("wf.hint.ticket.same")).toMatch(/same in both/i);
  });

  it("first miss → hintStage 1 with a diagnosed helper line; second miss → modelled answer; the model is submittable (every form)", () => {
    for (const f of ["push", "ramp", "mass", "needs", "vibrate", "pitch", "source", "side", "chimes", "shadow", "screens", "undo", "sort", "refreeze", "magnet", "fishing", "ticket"] as Form[]) {
      const ex = find(f, (e) => e.answer.kind !== "choice" || e.answer.options.length >= 3) ?? find(f);
      let s = initExercise(ex);
      const a = ex.answer;
      const wrong: AnswerValue[] =
        a.kind === "choice" ? a.options.filter((o) => o.id !== a.correct).map((o) => o.id).slice(0, 2)
        : a.kind === "sequence" ? [[...a.order].reverse(), [...a.order].reverse()]
        : a.kind === "match" ? [Object.fromEntries(a.items.map((it) => [it.id, a.targets.find((t) => t.id !== a.pairs[it.id])!.id])), Object.fromEntries(a.items.map((it) => [it.id, a.targets.find((t) => t.id !== a.pairs[it.id])!.id]))]
        : a.kind === "set" ? [a.options.filter((o) => !a.correct.includes(o.id)).slice(0, 1).map((o) => o.id), a.correct.slice(0, 1)]
        : [];
      s = submit(s, wrong[0]!);
      expect(s.attempts, `${f}: the first wrong answer is counted (never blocked)`).toBe(1);
      expect(s.hintStage).toBe(1);
      const line = hintFor({ ...s, phase: "feedback" });
      expect(VOICE_LINES[line], `${f}: ${line}`).toBeDefined();
      expect(line, f).toMatch(/^wf\.hint\./);
      if (a.kind === "choice" && a.options.length === 2) {
        // two options: the first miss greys out the only wrong one, so the next press can only be right (errorless)
        expect(s.eliminated).toEqual(wrong.slice(0, 1));
        continue;
      }
      s = submit(s, wrong[1] ?? wrong[0]!);
      expect(s.hintStage, f).toBe(2);
      expect(s.model, f).not.toBeNull();
      s = submit(s, s.model!);
      expect(s.phase, f).toBe("solved");
      expect(alongStepsFor(ex), f).toBeGreaterThan(0);
    }
  });

  it("a hint never asks for a control that is disabled: 'fish again' only when every pick so far was right (they stay picked)", () => {
    for (const ex of byForm("fishing").slice(0, 40)) {
      if (ex.answer.kind !== "set") throw new Error("set");
      const one = ex.answer.correct.slice(0, 1);
      let s = submit(initExercise(ex), one);
      expect(hintFor({ ...s, phase: "feedback", lastAnswer: one })).toBe("wf.hint.magnet.missed");
      expect(Object.entries(s.check?.parts ?? {}).filter(([, v]) => v).map(([k]) => k)).toEqual(one); // kept, so Fish stays live
      const bad = ex.answer.options.find((o) => !(ex.answer.kind === "set" && ex.answer.correct.includes(o.id)))!.id;
      s = submit(initExercise(ex), [bad]);
      expect(hintFor({ ...s, phase: "feedback", lastAnswer: [bad] })).not.toBe("wf.hint.magnet.missed");
    }
  });

  it("every line the world can say exists, its variables are pre-rendered, the pill says what the voice says, and praise is about process", () => {
    const ids = new Set<string>(["wf.ready", "wf.back", "wf.check", "wf.fish", "wf.idle", "wf.retry", "wf.hint.show", "wf.hint.yourTurn"]);
    for (const ex of [fairTutorial, ...all]) {
      const vars = { ...ex.prompt?.vars, kind: ex.objectKind };
      expect(VOICE_LINES[ex.prompt!.line], ex.prompt!.line).toBeDefined();
      for (const [k, vals] of Object.entries(VOICE_LINES[ex.prompt!.line]!.vary ?? {})) expect(vals, `${ex.id} ${k}`).toContain((vars as Record<string, unknown>)[k]);
      expect(renderLine(ex.prompt!.line, vars), ex.id).toBe(ex.prompt!.text);
      ids.add(explainFor(ex));
      for (const p of praiseFor(ex)) {
        ids.add(p);
        expect(voiceKey(p, { ...ex.params })).toBeTruthy();
      }
      const idle = idleFor(ex);
      if (idle) ids.add(idle);
    }
    for (const id of ids) expect(VOICE_LINES[id], id).toBeDefined();
    const mine = Object.entries(VOICE_LINES).filter(([id]) => id.startsWith("wf."));
    expect(mine.length).toBeGreaterThan(90);
    for (const [id, l] of mine) {
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(14);
      if (id.startsWith("wf.praise")) expect(l.text.toLowerCase(), id).not.toMatch(/smart|genius|clever|brilliant|fast|quick/);
    }
  });

  it("each form is explained the first time it appears in a round (runner rule + this world's key)", () => {
    const round = buildRound(wonderFair, { level: 3, seed: 5 });
    const pick = (f: string) => round.exercises.find((e) => innerGameKey(e) === f)!;
    const a = pick("undo");
    const a2 = round.exercises.find((e) => innerGameKey(e) === "undo" && e.id !== a.id)!;
    const b = pick("pitch");
    expect(shouldExplain(a, [a.id], round.exercises, 0, innerGameKey)).toBe(true);
    expect(shouldExplain(b, [a.id, b.id], round.exercises, 1, innerGameKey)).toBe(true);
    expect(shouldExplain(a2, [a.id, b.id, a2.id], round.exercises, 2, innerGameKey)).toBe(false);
    const expected = (ex: Exercise) => {
      const f = formOf(ex);
      if (f === "pitch") return `wf.help.pitch.${pitchPropOf(ex)}`;
      if (f === "needs") return "wf.help.needs.3";
      if (f === "magnet") return "wf.help.magnet.hear";
      if (f === "ticket" && ex.params!.extra === 1) return "wf.help.ticket.two";
      return `wf.help.${f}`;
    };
    for (const ex of all) expect(explainFor(ex)).toBe(expected(ex));
    // the pitch explanation names only the property on screen
    for (const ex of byForm("pitch")) {
      const others = (["size", "thick", "length", "tight"] as const).filter((p) => p !== pitchPropOf(ex)).map((p) => ({ size: "size", thick: "thick", length: "long", tight: "tight" })[p]);
      for (const w of others) expect(text(explainFor(ex)).toLowerCase(), ex.id).not.toContain(w);
    }
  });

  it("stepUpAfter 3: a first-try round meets at most two new stalls (each explained) and still reaches level + 3", () => {
    expect(wonderFair.progression.stepUpAfter).toBe(3);
    for (let level = 0; level <= WF_MAX_LEVEL; level++) for (const seed of [1, 2, 3]) {
      const round = buildRound(wonderFair, { level, seed });
      let p = initialProgression(wonderFair.progression, level + 1);
      const stalls = new Set<Stall>();
      let top = 0;
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, wonderFair.progression)!;
        stalls.add(STALL_OF[formOf(ex)]);
        top = Math.max(top, ex.difficulty);
        p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }, wonderFair.progression);
      }
      const fresh = [...stalls].filter((s) => s !== "golden-ticket" && !stallsAt(level).has(s));
      expect(fresh.length, `L${level}`).toBeLessThanOrEqual(2);
      expect(top).toBe(Math.min(WF_MAX_LEVEL + 1, level + 3));
    }
  });

  it("layout helper: grids never go below 64 px on the short side", () => {
    for (const [n, w, h, asp] of [[4, 600, 80, 1], [3, 300, 500, 3.1], [6, 680, 150, 0.9], [2, 120, 70, 1.9], [4, 594, 77, 2.2]] as const) {
      const g = fitGrid(n, w, h, asp);
      expect(Math.min(g.cw, g.ch), `${n} ${w}×${h}`).toBeGreaterThanOrEqual(64);
    }
  });
});

describe("Wonder Fair: review fixes (content and QA)", () => {
  it("M1: three wagons are never 'both' — prompt, explanation and live text say each / every", () => {
    for (const ex of all.filter((e) => ["mass", "needs", "push", "ramp"].includes(formOf(e)))) {
      const n = laneRanks(ex).length;
      const lines = [ex.prompt!.text, text(explainFor(ex)), rampLiveText(formOf(ex), n, "a")];
      for (const l of lines) if (n === 3) expect(l.toLowerCase(), `${ex.id}: ${l}`).not.toMatch(/\bboth\b/);
    }
    expect(rampLiveText("needs", 3, "a")).toMatch(/every wagon/);
    expect(rampLiveText("needs", 2, "a")).toMatch(/both wagons/);
    // a two-lane mass item may still say "both" (it is true there)
    const two = rampExercise("mass", 2, createRng(3), 0, 2);
    expect(two.prompt!.text).toMatch(/both/i);
    expect(rampExercise("needs", 6, createRng(3), 0, 3).prompt!.text).toBe("Every wagon must reach the flag. Which one needs the biggest push?");
  });

  it("M2: no spoon (stainless cutlery is often not magnetic); the steel nut is in", () => {
    expect(Object.keys(THINGS)).not.toContain("spoon");
    expect(Object.values(THINGS).some((t) => /spoon/i.test(t.name))).toBe(false);
    expect(THINGS.nut).toEqual({ cls: "steel", name: "steel nut" });
  });

  it("S1: no pick-one item has only two answers, so a first miss always leaves a real choice and the model can be reached", () => {
    for (const ex of all) if (ex.answer.kind === "choice") expect(ex.answer.options.length, ex.id).toBeGreaterThanOrEqual(3);
    // the third answers are never right, and each gets its own hint
    for (const ex of all) if (ex.answer.kind === "choice") expect(isTrayOption(ex.answer.correct), ex.id).toBe(false);
    const sameHint = (f: Form) => { const ex = all.find((e) => formOf(e) === f && e.answer.kind === "choice" && e.answer.options.some((o) => o.id === "same"))!; return hintFor({ ...initExercise(ex), lastAnswer: "same" }); };
    expect(text(sameHint("push"))).toMatch(/bigger push .* won't go the same/i);
    expect(text(sameHint("ramp"))).toMatch(/higher ramp .* won't go the same/i);
    expect(text(sameHint("mass"))).toMatch(/heavy wagon less/i);
    for (const prop of ["size", "thick", "length", "tight"] as const) {
      const ex = all.find((e) => formOf(e) === "pitch" && pitchPropOf(e) === prop)!;
      expect(hintFor({ ...initExercise(ex), lastAnswer: "same" })).toBe(`wf.hint.pitch.same.${prop}`);
      expect(text(`wf.hint.pitch.same.${prop}`).toLowerCase()).toContain({ size: "drums", thick: "bands", length: "chimes", tight: "bands" }[prop]);
    }
    const side = all.find((e) => formOf(e) === "side")!;
    expect(text(hintFor({ ...initExercise(side), lastAnswer: "none" }))).toMatch(/always a shadow/i);
    const src = all.find((e) => formOf(e) === "source")!;
    expect(text(hintFor({ ...initExercise(src), lastAnswer: "hand" }))).toMatch(/hand starts it moving/i);
    // a second miss is now possible on a former two-option item: it reaches the worked model
    const push2 = fairTutorial;
    let s = submit(initExercise(push2), "same");
    expect(s.eliminated).toEqual(["same"]);
    const wrongLane = choiceOf(push2).options.find((o) => o.id !== choiceOf(push2).correct && o.id !== "same")!.id;
    s = submit(s, wrongLane);
    expect(s.hintStage).toBe(2);
    expect(s.model).toBe(choiceOf(push2).correct);
  });

  it("S2: when two things differ (from level 5) the ticket never says 'one thing at a time' or 'fair test'", () => {
    for (const ex of byForm("ticket")) {
      const lines = [text(explainFor(ex)), ...praiseFor(ex).map(text)];
      if (ex.params!.extra === 1) for (const l of lines) expect(l.toLowerCase(), ex.id).not.toMatch(/one thing at a time|fair test/);
      else expect(lines.join(" ")).toMatch(/one thing at a time/);
    }
    expect(text("wf.help.ticket.two")).toMatch(/two things are different/i);
  });

  it("S3: the Golden Ticket's stall has been met before the ticket (first-try, second-try and struggling rounds)", () => {
    const TICKET_STALL: Record<string, Stall> = { push: "ramp-racers", ramp: "ramp-racers", drum: "drum-stall", freezer: "freezer", shadow: "shadow-theatre", magnet: "magnet-fishing" };
    const unlockedBelow = (s: Stall, start: number) => WF_LEVELS.slice(0, start).some((l) => l.forms.some((f) => STALL_OF[f] === s));
    const problems: string[] = [];
    for (const pattern of [[1], [2], [3, 1, 2]] as const) for (let start = 0; start <= WF_MAX_LEVEL; start++) for (const seed of SEEDS.slice(0, 30)) {
      const round = buildRound(wonderFair, { level: start, seed });
      let p = initialProgression(wonderFair.progression, start + 1);
      const met = new Set<Stall>();
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, wonderFair.progression)!;
        if (formOf(ex) === "ticket") {
          const s = TICKET_STALL[ticketStallOf(ex)]!;
          if (!met.has(s) && !unlockedBelow(s, start)) problems.push(`L${start} s${seed} ${pattern.join("")}: ${ticketStallOf(ex)} ticket unseen`);
        } else met.add(STALL_OF[formOf(ex)]);
        const attempts = pattern[k % pattern.length]!;
        p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: 0 }, wonderFair.progression);
      }
    }
    expect(problems).toEqual([]);
  });

  it("S4: praise is about what the child did — after a miss it praises using the hint, not 'you compared'", () => {
    for (const ex of all.slice(0, 300)) {
      expect(praiseFor(ex, { attempts: 2 })).toEqual(["wf.praise.again"]);
      expect(praiseFor(ex, { attempts: 1 })).not.toContain("wf.praise.again");
    }
    expect(text("wf.praise.again")).toMatch(/hint/i);
  });

  it("S5 + registry: sound is 5–8; magnets are the narrower new skill sci.elec.magnet-materials (7–9)", async () => {
    const pack = (await import("../../src/content/packs/wonder-fair/index")).default;
    expect(pack.skills!.find((s) => s.id === "sci.wave.sound")!.ages).toEqual([5, 8]);
    expect(pack.skills!.find((s) => s.id === "sci.elec.magnet-materials")!.ages).toEqual([7, 9]);
    expect(pack.skills!.some((s) => s.id === "sci.elec.magnet")).toBe(false);
    for (const ex of [...byForm("magnet"), ...byForm("fishing")]) expect(ex.skillId).toBe("sci.elec.magnet-materials");
  });

  it("QA #4/#5: the worked model names the control to press; every chime has its own name; labels are spoken", () => {
    expect(modelTapFor(byForm("fishing")[0]!)).toBe("wf.hint.yourTurn.fish");
    for (const f of ["chimes", "screens", "sort"] as Form[]) expect(modelTapFor(byForm(f)[0]!)).toBe("wf.hint.yourTurn.ready");
    expect(modelTapFor(byForm("magnet")[0]!)).toBe("wf.hint.yourTurn");
    for (const n of [3, 4] as const) expect(new Set(CHIME_NAMES[n]).size).toBe(n);
    for (const ex of byForm("chimes")) {
      if (ex.answer.kind !== "sequence") throw new Error("sequence");
      expect(new Set(ex.answer.pieces.map((p) => p.text)).size, ex.id).toBe(ex.answer.pieces.length);
    }
    for (const k of Object.keys(THINGS)) expect(text(`wf.name.thing.${k}`).toLowerCase()).toBe(`${THINGS[k]!.name}.`);
    for (const k of Object.keys(MATERIALS)) expect(VOICE_LINES[`wf.name.mat.${k}`], k).toBeDefined();
  });
});

