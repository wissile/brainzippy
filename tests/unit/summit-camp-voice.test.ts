import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LINES } from "../../src/games/summit-camp/lines";

/**
 * Snug's Summit Camp: voice.json is generated from src/games/summit-camp/lines.ts (built from the scenario data), so a
 * card's text and its spoken line never drift apart. `SC_WRITE_VOICE=1 npx vitest run tests/unit/summit-camp-voice.test.ts`
 * rewrites voice.json; then render the clips with `nice python3 scripts/gen_voice.py --model-dir <dir> --only sc.`
 * (and `--force --only <key>` for a changed line).
 */
const FILE = "src/games/summit-camp/voice.json";
const sorted = Object.fromEntries(Object.entries(LINES).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const json = `${JSON.stringify({ lines: sorted }, null, 2)}\n`;

describe("summit camp voice catalogue", () => {
  it("voice.json is exactly the lines built from the data", () => {
    if (process.env.SC_WRITE_VOICE) writeFileSync(FILE, json);
    expect(readFileSync(FILE, "utf8")).toBe(json);
  });
  it("every key has the world's prefix and a text", () => {
    for (const [k, l] of Object.entries(LINES)) {
      expect(k.startsWith("sc."), k).toBe(true);
      expect(l.text.trim().length, k).toBeGreaterThan(0);
    }
  });
});
