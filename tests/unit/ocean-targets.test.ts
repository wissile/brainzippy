import { describe, expect, it } from "vitest";
import { OCEAN, oceanLayout } from "../../src/paths/islands/data";

// D-053 QA: every island on the ocean (live or still being built) is a full 3–5 tap target, also on short landscape
// phones, whatever the live/fog split (each new island moves one from the small rows to the big ones)
const area = (vw: number, vh: number) => (vh <= 520 ? { w: vw, h: vh - 86 - 68 } : { w: vw, h: vh - 146 - 92 });
const VIEWPORTS: [number, number][] = [[390, 844], [915, 412], [863, 360], [1024, 1366], [1280, 800], [360, 640], [768, 1024], [1440, 900], [600, 960], [844, 390], [667, 375]]; // e2e/ocean-v2.qa.spec.ts
const ALL = ["english", "pilot", "math", "sci", "cs", "nature", "geo", "money", "sel", "engr", "cyber"]; // in launch order

// the live/fog splits that ship: Geography live (D-056), then Engineering live
const SPLITS: [string, string[]][] = [
  ["Geography live", ["money", "sel", "engr", "cyber"]],
  ["Engineering live", ["money", "sel", "cyber"]],
  ["Money live", ["sel", "cyber"]],
];

describe("ocean islands stay tappable", () => {
  for (const [name, fogs] of SPLITS) {
    it(`${name}: every island button is at least ${OCEAN.minTarget - 2} px tall and 64 px wide at every QA size`, () => {
      const ids = ["home", ...ALL];
      for (const [vw, vh] of VIEWPORTS) {
        const { w, h } = area(vw, vh);
        const L = oceanLayout(ids, w, h, "home", fogs);
        expect(L.slots.length, `${vw}x${vh}`).toBe(ids.length);
        for (const s of L.slots) {
          expect(s.box.h, `${vw}x${vh} ${s.id} height`).toBeGreaterThanOrEqual(OCEAN.minTarget - 2);
          expect(s.box.w, `${vw}x${vh} ${s.id} width`).toBeGreaterThanOrEqual(64);
        }
      }
    });
  }
});
