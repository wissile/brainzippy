import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateBand } from "../../src/engine/round";
import type { Exercise } from "../../src/engine/types";
import { arcadeWorkshop } from "../../src/games/arcade-workshop/definition";
import { AW_MAX_LEVEL, BAND } from "../../src/games/arcade-workshop/generator";
import { dkindOf, predictKindOf, programOf } from "../../src/games/arcade-workshop/hints";
import { distractor, modeOf, predictOptions, predictSnippet, program } from "../../src/games/arcade-workshop/logic";

/**
 * Python goldens for Toggle's Arcade Workshop (TEEN_TRACK §3.7). Three layers:
 *  1. hand-checked golden outputs for representative programs (always runs);
 *  2. the fixture tests/unit/arcade-workshop.python.json lists EVERY program the world can show (all levels × 50 seeds),
 *     and must equal what the generator produces now (regenerate with AW_WRITE_FIXTURE=1 npx vitest run <this file>);
 *  3. when python3 is on PATH, scripts/verify_arcade_python.py runs every fixture program in real CPython: right programs
 *     must print exactly the answer key, distractor versions must fail or print something else.
 * To check by hand: python3 -I scripts/verify_arcade_python.py
 */
const FIXTURE = "tests/unit/arcade-workshop.python.json";
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 11);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
type Entry = { id: string; code: string; out: string; expect: "same" | "differ" };

function collect(): Entry[] {
  const out = new Map<string, Entry>();
  for (const seed of SEEDS)
    for (let level = 0; level <= AW_MAX_LEVEL; level++)
      for (const ex of generateBand(arcadeWorkshop, level, seed, BAND)) {
        if (modeOf(ex) === "predict") {
          const k = predictKindOf(ex);
          const sn = predictSnippet(k, P(ex, "a"), P(ex, "b"), P(ex, "q"));
          const id = `predict:${k}:${P(ex, "a")}:${P(ex, "b")}:${P(ex, "q")}`;
          out.set(id, { id, code: sn.code.join("\n"), out: sn.out, expect: "same" });
        }
        if (modeOf(ex) === "parsons") {
          const prog = programOf(ex), dk = dkindOf(ex), x = P(ex, "x"), y = P(ex, "y");
          const pr = program(prog, x, y);
          const d = distractor(prog, dk, x, y);
          const right = `parsons:${prog}:${x}:${y}`;
          out.set(right, { id: right, code: pr.lines.join("\n"), out: pr.out, expect: "same" });
          const wrong = `parsons:${prog}:${x}:${y}:${dk}`;
          out.set(wrong, { id: wrong, code: pr.lines.map((l, i) => (i === d.at ? d.text : l)).join("\n"), out: pr.out, expect: "differ" });
        }
      }
  return [...out.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

describe("Python goldens (hand-checked)", () => {
  it("predict snippets print what Python 3 prints", () => {
    expect(predictSnippet("loop", 3, 2, 0)).toEqual({ code: ["total = 0", "for i in range(3):", "    total = total + 2", "print(total)"], out: "6" });
    expect(predictSnippet("eq", 4, 5, 0)).toEqual({ code: ["lives = 4", "lives == 5", "print(lives)"], out: "4" });
    expect(predictSnippet("eq", 4, 5, 1)).toEqual({ code: ["lives = 4", "print(lives == 5)"], out: "False" });
    expect(predictSnippet("indent", 3, 2, 0).out).toBe("2\n4\n6");
    expect(predictSnippet("indent", 3, 2, 1).out).toBe("6");
    expect(predictSnippet("bool", 7, 0, 0)).toEqual({ code: ["score = 7", "lives = 0", "print(score >= 5 and lives > 0)", "print(score >= 5 or lives > 0)"], out: "False\nTrue" });
    expect(predictSnippet("bool", 8, 1, 1)).toEqual({ code: ["coins = 8", "has_key = True", "print(coins > 10 and has_key)", "print(coins > 10 or has_key)"], out: "False\nTrue" });
    expect(predictSnippet("bool", 3, 0, 2).out).toBe("False\nTrue");
    expect(predictSnippet("nested", 2, 3, 0).out).toBe("6");
  });
  it("Parsons programs print what Python 3 prints", () => {
    expect(program("loop", 3, 2).out).toBe("6");
    expect(program("if", 5, 5)).toMatchObject({ lines: ["score = 5", "if score == 5:", '    print("You win")'], out: "You win" });
    expect(program("if", 4, 5).out).toBe("");
    expect(program("ifelse", 0, 0).out).toBe("Game over");
    expect(program("ifelse", 2, 0).out).toBe("Keep going");
    expect(program("nested", 2, 3)).toMatchObject({ lines: ["for row in range(2):", "    for col in range(3):", '        print("#", end="")', "    print()"], out: "###\n###" });
  });
  it("misconception outputs are what the misconception predicts (and never the real output)", () => {
    const outs = (k: Parameters<typeof predictOptions>[0], a: number, b: number, q: number) => Object.fromEntries(predictOptions(k, a, b, q).map((o) => [o.why ?? "right", o.out]));
    expect(outs("loop", 3, 2, 0)).toEqual({ right: "6", range: "8", once: "2" });
    expect(outs("eq", 4, 5, 0)).toEqual({ right: "4", eqAssigns: "5", printsCompare: "False" });
    expect(outs("eq", 4, 5, 1)).toEqual({ right: "False", eqAssigns: "True", valueNotBool: "4" });
    expect(outs("indent", 3, 2, 0)).toEqual({ right: "2\n4\n6", indentInside: "6", printFirst: "0\n2\n4" });
    expect(outs("indent", 3, 2, 1)).toEqual({ right: "6", indentOutside: "2\n4\n6", range: "8" });
    expect(outs("nested", 2, 3, 0)).toEqual({ right: "6", add: "5", inner: "3" });
  });
});

describe("every program the world can show", () => {
  const entries = collect();
  it("the committed fixture matches the generator (no stale goldens)", () => {
    if (process.env.AW_WRITE_FIXTURE) writeFileSync(FIXTURE, `${JSON.stringify({ programs: entries }, null, 1)}\n`);
    const fixture = JSON.parse(readFileSync(FIXTURE, "utf8")) as { programs: Entry[] };
    expect(fixture.programs).toEqual(entries);
    expect(entries.filter((e) => e.expect === "same").length).toBeGreaterThan(40);
    expect(entries.some((e) => e.id.startsWith("parsons:nested"))).toBe(true);
    expect(entries.some((e) => e.id.startsWith("predict:bool"))).toBe(true);
  });
  const hasPython = spawnSync("python3", ["--version"]).status === 0;
  it.skipIf(!hasPython)("real CPython: right programs print the answer key; every distractor line really breaks the program", () => {
    const r = spawnSync("python3", ["-I", "scripts/verify_arcade_python.py", FIXTURE], { encoding: "utf8" });
    expect(r.stdout + r.stderr).toMatch(/0 mismatches/);
    expect(r.status).toBe(0);
  });
});
