import { describe, expect, it } from "vitest";
import { registry } from "../../src/content/registry";
import { masteryLevel } from "../../src/daily/memory";
import { buildRound } from "../../src/engine/round";

/**
 * Every skill a world lists must have items at or above the world's mastery level (Lm = ⌊maxLevel / 2⌋): only
 * first-try results there count as mastery evidence (src/daily/memory.ts), so a skill practised only below Lm can never
 * be mastered in that world. (Found in the Playground Build review, H5.)
 */
/**
 * Known gaps in worlds built before this check (2026-12-22), for the main agent to triage: each is a skill listed by a
 * world but only practised below its Lm. Remove an entry when its world is fixed (the test fails if a listed gap is
 * already gone, so the list stays true). New worlds get no exceptions.
 */
const KNOWN_GAPS = new Set([
  "busy-airport: math.count.one-to-one",
  "counting-adventure: math.count.one-to-one",
  "paper-boat-post: english.phonics.onset-rime",
  "garden-path: cs.seq.build",
  "postcard-trip: geo.map.key",
  "lemonade-stand: money.coins.pay",
  "reef-rescue: nature.habitat.needs",
  "reef-rescue: nature.web.chain",
  "rocket-lab: sci.force.balanced",
  "feelings-garden: sel.feel.basic",
  "sleepy-trail: math.frac.unit-on-line",
  "riverbank-homes: math.count.one-to-one",
]);

describe("skills can be mastered where they are practised", () => {
  it("every skill a world lists has items at or above its mastery level", async () => {
    const missing: string[] = [];
    for (const w of registry.worlds) {
      const game = await w.loadDefinition();
      const lm = masteryLevel(w.maxLevel);
      const seen = new Set<string>();
      for (let level = lm; level <= w.maxLevel; level++)
        for (const seed of [1, 7, 42, 123, 999])
          for (const ex of buildRound(game, { level, seed }).exercises) if (ex.difficulty - 1 >= lm) seen.add(ex.skillId);
      for (const s of w.skills) if (!seen.has(s)) missing.push(`${w.id}: ${s}`);
    }
    expect(missing.filter((m) => !KNOWN_GAPS.has(m)), "skills with no item at or above the world's mastery level").toEqual([]);
    expect([...KNOWN_GAPS].filter((k) => !missing.includes(k)), "known gaps already fixed: remove them from KNOWN_GAPS").toEqual([]);
  }, 120_000);
});
