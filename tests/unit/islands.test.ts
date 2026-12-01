import { describe, expect, it } from "vitest";
import { ISLAND_ASPECT, OCEAN, plaqueAtFor, alongRoute, artIdOf, nameWidth, phoneWindow, trailKindFor, boatWidth, cameraOn, cameraPath, dockOf, journeyProgress, nearestInDirection, oceanLayout, plaqueHeight, plaqueTextWidth, roundRoute, routeLength, sailMs, sailPath, sailPoints, seaDecor, seaRoute, spotsOf, stopWindow, stopsForAge, trailPoints, unionBox, type Box } from "../../src/paths/islands/data";
import islands from "../../src/paths/islands/islands.json";

// maxLevel = the highest 0-based level; handoff = the level where the path moves on to the next world
const world = (id: string, maxLevel: number, handoff?: number) => ({ id, maxLevel, handoff }) as never;
const path = { worlds: [world("a", 4, 2), world("b", 3), world("c", 1)] }; // stops: a0 a1 a2 | b0 b1 b2 b3 | c0 c1
const overlap = (p: Box, q: Box, pad = 0) => p.x < q.x + q.w + pad && q.x < p.x + p.w + pad && p.y < q.y + q.h + pad && q.y < p.y + p.h + pad;

describe("island data (D-041)", () => {
  it("every island art has a stop band and two character spots inside the art", () => {
    for (const [id, d] of Object.entries(islands)) {
      expect(d.line.length, id).toBeGreaterThanOrEqual(2);
      expect(d.spots.length, id).toBe(2);
      for (const [x, y] of [...d.line, ...d.spots]) {
        expect(x).toBeGreaterThan(0.05);
        expect(x).toBeLessThan(0.95);
        expect(y).toBeGreaterThan(0.05);
        expect(y).toBeLessThan(0.95);
      }
    }
  });

  it("the wide trails of 5+ stops wind: the stops span at least 0.2 of the island's height", () => {
    for (const id of Object.keys(islands)) {
      for (const n of [5, 6, 7, 8]) {
        const ys = trailPoints(id, n).map((p) => p.y);
        expect(Math.max(...ys) - Math.min(...ys), `${id} ${n}`).toBeGreaterThanOrEqual(0.2);
      }
    }
  });

  it("every journey island has a portrait and a short-landscape trail (Calm Cove: no portrait one), whole inside what that phone shows", () => {
    // scripts/gen_islands.py PHONE: portrait 352 × 430 px (below the plaque), landscape 650 × 150 px
    const view = { tall: [352, 430], short: [650, 150] } as const;
    for (const id of Object.keys(islands)) {
      for (const kind of ["tall", "short"] as const) {
        const ph = phoneWindow(id, kind);
        if (kind === "tall" && id === "calm-cove") continue; // its ring round the lagoon has no room: phones scroll the wide trail
        expect(ph, `${id} ${kind}`).not.toBeNull();
        const { win, stage } = ph!;
        expect(stage, `${id} ${kind}`).toBeGreaterThanOrEqual(960);
        expect((win[1] - win[0]) * stage, `${id} ${kind} width`).toBeLessThanOrEqual(view[kind][0] + 1);
        expect((win[3] - win[2]) * (stage / ISLAND_ASPECT), `${id} ${kind} height`).toBeLessThanOrEqual(view[kind][1] + 1);
        const half = 32 / stage; // a 64 px stop, as a share of the stage width
        for (const n of [5, 6, 7, 8]) for (const p of trailPoints(id, n, kind)) {
          expect(p.x - half, `${id} ${kind} ${n}`).toBeGreaterThanOrEqual(win[0] - 0.003);
          expect(p.x + half, `${id} ${kind} ${n}`).toBeLessThanOrEqual(win[1] + 0.003);
          expect(p.y - half * ISLAND_ASPECT, `${id} ${kind} ${n}`).toBeGreaterThanOrEqual(win[2] - 0.005);
          expect(p.y + half * ISLAND_ASPECT, `${id} ${kind} ${n}`).toBeLessThanOrEqual(win[3] + 0.005);
        }
      }
    }
  });

  it("phones get their own trail: portrait phones the tall one, short landscape screens the single row", () => {
    expect(trailKindFor("fizz-lab", 390, 606)).toBe("tall");
    expect(trailKindFor("fizz-lab", 412, 601)).toBe("tall");
    expect(trailKindFor("fizz-lab", 915, 258)).toBe("short");
    expect(trailKindFor("fizz-lab", 863, 206)).toBe("short");
    expect(trailKindFor("fizz-lab", 1280, 554)).toBe("wide");
    expect(trailKindFor("fizz-lab", 1022, 971)).toBe("wide");
    expect(trailKindFor("fizz-lab", 0, 0)).toBe("wide");
  });

  it("2 to 4 stops sit on the wide trail; the stops of every trail are its two ends", () => {
    const d = islands as Record<string, { line: number[][] }>;
    for (const id of Object.keys(d)) {
      const line = d[id]!.line;
      for (const n of [3, 7]) {
        const pts = trailPoints(id, n, "tall");
        if (n === 3) expect(pts[0]!.x).toBeCloseTo(line[0]![0]!, 4); // a short journey: the wide trail even on a phone
        if (n === 3) expect(trailKindFor(id, 390, 606, 3)).toBe("wide");
      }
      const pts = trailPoints(id, 7);
      expect(pts[0]!.x).toBeCloseTo(line[0]![0]!, 4);
      expect(pts[6]!.x).toBeCloseTo(line[line.length - 1]![0]!, 4);
    }
  });

  it("libraries map to their island, unknown ones to the generic island", () => {
    expect(artIdOf("english")).toBe("word-woods");
    expect(artIdOf("pilot")).toBe("sky-school");
    expect(artIdOf("geo")).toBe("postcard-port");
    expect(spotsOf("nope")).toEqual(spotsOf("generic"));
  });

  it("trail points: n evenly spread stops from the band's start to its end", () => {
    for (const n of [5, 6, 7, 8]) {
      const pts = trailPoints("word-woods", n);
      expect(pts).toHaveLength(n);
      expect(pts[0]!.x).toBeCloseTo(islands["word-woods"].line[0]![0]!, 3);
      const gaps = pts.slice(1).map((p, i) => Math.hypot((p.x - pts[i]!.x) * 480, (p.y - pts[i]!.y) * 300));
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(mean * 0.6); // equal spacing along the trail (a chord across a U-bend is shorter)
      expect(Math.min(...gaps)).toBeGreaterThan(32); // stops never touch (the generator checks 36+ along the band)
    }
  });

  it("more stops for older children, never more than the band was checked for", () => {
    expect(stopsForAge([3, 5])).toBe(5);
    expect(stopsForAge([6, 8])).toBe(7);
    expect(stopsForAge([9, 11])).toBe(8);
    expect(stopsForAge([12, 14])).toBe(8);
  });

  it("stop window: two done stops behind, the current one, today's next ones, then later", () => {
    // the child is at b1 (index 4)
    const w = stopWindow(path, { index: 1, level: 1 }, 7, 3);
    expect(w.map((s) => `${(s.world as { id: string }).id}${s.level}:${s.state}`)).toEqual(["a2:done", "b0:done", "b1:here", "b2:today", "b3:today", "c0:later", "c1:later"]);
    expect(w.at(-1)!.last).toBe(true);
  });

  it("stop window shows only as many stops behind as were really played", () => {
    expect(stopWindow(path, { index: 1, level: 1 }, 5, 3, 0)[0]!.state).toBe("here");
    expect(stopWindow(path, { index: 1, level: 1 }, 5, 3, 1).map((s) => s.state).slice(0, 2)).toEqual(["done", "here"]);
  });

  it("stop window at the very start and at the end of a path", () => {
    const start = stopWindow(path, { index: 0, level: 0 }, 5, 5);
    expect(start.map((s) => s.state)).toEqual(["here", "today", "today", "today", "today"]);
    const end = stopWindow(path, { index: 2, level: 1 }, 5, 1);
    expect(end.map((s) => s.state)).toEqual(["done", "done", "done", "done", "here"]);
    expect(end.at(-1)!.last).toBe(true);
    // a stored level beyond the hand-off level counts as the world's last stop on the path
    expect(stopWindow(path, { index: 0, level: 4 }, 5, 2).find((s) => s.state === "here")!.level).toBe(2);
    // the last world runs to its top level
    expect(stopWindow({ worlds: [world("z", 5, 2)] }, { index: 0, level: 0 }, 8, 1)).toHaveLength(6);
    // no rounds left today: only the current stop glows
    expect(stopWindow(path, { index: 0, level: 0 }, 5, 0).filter((s) => s.state !== "later").length).toBe(1);
  });

  it("journey progress: where the child is on the whole journey; null before they start", () => {
    // stops: a0 a1 a2 | b0 b1 b2 b3 | c0 c1 (9)
    expect(journeyProgress(path, undefined, {})).toBeNull();
    expect(journeyProgress(path, "nope", {})).toBeNull();
    expect(journeyProgress(path, "a", {})).toEqual({ at: 1, total: 9 });
    expect(journeyProgress(path, "b", { b: 1 })).toEqual({ at: 5, total: 9 });
    expect(journeyProgress(path, "a", { a: 4 })).toEqual({ at: 3, total: 9 }); // beyond the hand-off level = the world's last stop
    expect(journeyProgress(path, "c", { c: 9 })).toEqual({ at: 9, total: 9 });
  });
});

// ------------------------------------------------------------------------------------------- the zoomed-out ocean (D-049)

const LIBS = ["english", "pilot", "math", "sci", "cs", "nature", "geo", "money", "sel", "engr", "cyber"];
const IDS = ["home", ...LIBS];
const FOGS = ["nature", "geo", "money", "sel", "engr", "cyber"]; // production: journeys still being built (smaller islands)
/** The ocean's box at a viewport: below the top bar and tabs, above the caption band (src/paths/islands/islands.css, src/daily/daily.css). */
const area = (vw: number, vh: number) => (vh <= 520 ? { w: vw, h: vh - 86 - 68 } : { w: vw, h: vh - 146 - 92 });
const VIEWPORTS: [number, number][] = [[390, 844], [412, 839], [915, 412], [863, 360], [1024, 1366], [1280, 800], [360, 640], [667, 375], [844, 390], [768, 1024], [1440, 900], [600, 960]];
const union = (s: { box: Box; plaque: Box }): Box => {
  const x = Math.min(s.box.x, s.plaque.x), y = Math.min(s.box.y, s.plaque.y);
  return { x, y, w: Math.max(s.box.x + s.box.w, s.plaque.x + s.plaque.w) - x, h: Math.max(s.box.y + s.box.h, s.plaque.y + s.plaque.h) - y };
};

function checkFit(vw: number, vh: number) {
  const { w, h } = area(vw, vh);
  const L = oceanLayout(IDS, w, h, "home", FOGS);
  const tag = `${vw}x${vh}`;
  expect(L.slots.map((s) => s.id).sort(), tag).toEqual([...IDS].sort());
  const all = L.slots.map(union);
  all.forEach((b, i) => {
    const s = L.slots[i]!;
    // the button holds the picture and the plaque, and everything stays a focus ring's width inside the box
    const u = union(s);
    for (const k of ["x", "y", "w", "h"] as const) expect(Math.abs(u[k] - s.box[k]), `${tag} ${s.id} box.${k}`).toBeLessThan(0.01);
    expect(b.x, tag).toBeGreaterThanOrEqual(OCEAN.ring - 0.5);
    expect(b.y, tag).toBeGreaterThanOrEqual(OCEAN.ring - 0.5);
    expect(b.x + b.w, tag).toBeLessThanOrEqual(w - OCEAN.ring + 0.5);
    expect(b.y + b.h, tag).toBeLessThanOrEqual(h - OCEAN.ring + 0.5);
    // the plaque sits below the coast (the art's last 5 % is open water): it never hides the island's shape
    expect(s.plaque.y, tag).toBeGreaterThanOrEqual(s.art.y + s.art.h * plaqueAtFor(s.art.w) - 0.01);
    all.slice(i + 1).forEach((c, j) => expect(overlap(b, c, 2), `${tag}: ${L.slots[i]!.id} vs ${L.slots[i + j + 1]!.id}`).toBe(false));
  });
  return L;
}

describe("zoomed-out ocean layout (D-049)", () => {
  it("every journey has its own island art", () => {
    const arts = LIBS.map(artIdOf);
    expect(new Set(arts).size).toBe(LIBS.length);
    for (const a of arts) expect(islands, a).toHaveProperty(a);
    expect(artIdOf("someday")).toBe("generic");
  });

  it("all 12 islands fit at the review viewports: no scroll, no overlap, islands ≥ 64 px, names ≥ 13 px and never cut", () => {
    for (const [vw, vh] of VIEWPORTS) {
      const L = checkFit(vw, vh);
      expect(L.font, `${vw}x${vh}`).toBeGreaterThanOrEqual(13);
      for (const s of L.slots) {
        expect(Math.min(s.box.w, s.box.h), `${vw}x${vh} ${s.id}`).toBeGreaterThanOrEqual(64);
        // the longest name on one line, or its longest word on each of two lines
        expect(s.plaque.w, `${vw}x${vh} ${s.id}`).toBeGreaterThanOrEqual(plaqueTextWidth(s.lines === 1 ? OCEAN.longestName : OCEAN.longestWord, L.font) - 0.01);
        expect(s.plaque.h).toBeGreaterThanOrEqual(plaqueHeight(L.font, s.lines));
      }
    }
  });

  it("phones: measured names get one-line pills where they fit, and the pictures grow (compact plaques, D-053)", () => {
    const names: Record<string, string> = { home: "Monster Island", english: "Word Woods", pilot: "Sky School", math: "Number Hill", sci: "Fizz Lab", cs: "Code Garden", nature: "Wild Shore", geo: "Postcard Port", money: "Market Square", sel: "Calm Cove", engr: "Build Yard", cyber: "Safety Lookout" };
    const { w, h } = area(390, 844);
    const plain = oceanLayout(IDS, w, h, "home", FOGS);
    const named = oceanLayout(IDS, w, h, "home", FOGS, names);
    expect(named.island).toBeGreaterThanOrEqual(plain.island);
    for (const s of named.slots) {
      const flag = s.id !== "home" && !FOGS.includes(s.id) ? Math.max(13, named.font * 1.05) + 4 : 0; // room for the "your journey" flag
      expect(s.plaque.w, s.id).toBeGreaterThanOrEqual(s.lines === 1 ? nameWidth(names[s.id]!, named.font) + flag - 0.01 : Math.max(...names[s.id]!.split(" ").map((x) => nameWidth(x, named.font))) - 0.01);
      if (names[s.id]!.length <= 10) expect(s.lines, s.id).toBe(1);
      expect(s.plaque.h, s.id).toBeLessThanOrEqual(plaqueHeight(named.font, s.lines));
    }
  });

  it("every island and journey name fits the layout's name limits", () => {
    const names = ["Monster Island", "Word Woods", "Sky School", "Number Hill", "Fizz Lab", "Code Garden", "Wild Shore", "Postcard Port", "Market Square", "Calm Cove", "Build Yard", "Safety Lookout"];
    for (const n of names) {
      expect(n.length, n).toBeLessThanOrEqual(OCEAN.longestName);
      for (const word of n.split(" ")) expect(word.length, n).toBeLessThanOrEqual(OCEAN.longestWord);
    }
  });

  it("and at every size between them (phones to desktops, both orientations)", () => {
    for (let vw = 360; vw <= 1920; vw += 37) {
      for (let vh = 360; vh <= 1400; vh += 41) {
        if (vw / vh > 2.6 || vh / vw > 2.4) continue; // not a real screen
        if (vw < 560 && vh < 560) continue; // no phone or tablet is this small both ways (the smallest checked: 360×640, 667×375)
        const L = checkFit(vw, vh);
        expect(L.font).toBeGreaterThanOrEqual(13);
        for (const s of L.slots) expect(Math.min(s.box.w, s.box.h), `${vw}x${vh} ${s.id}`).toBeGreaterThanOrEqual(64);
      }
    }
  }, 30_000); // ~1,000 layouts: slow on a busy machine

  it("home sits in the most central cell; reading order is row by row", () => {
    for (const [vw, vh] of VIEWPORTS) {
      const { w, h } = area(vw, vh);
      const L = oceanLayout(IDS, w, h, "home", FOGS);
      const mid = (s: (typeof L.slots)[number]) => Math.hypot((s.box.x + s.box.w / 2 - w / 2) / w, (s.box.y + s.box.h / 2 - h / 2) / h);
      const home = L.slots.find((s) => s.id === "home")!;
      for (const s of L.slots) expect(mid(home), `${vw}x${vh} ${s.id}`).toBeLessThanOrEqual(mid(s) + 0.12);
      for (let i = 1; i < L.slots.length; i++) {
        const a = L.slots[i - 1]!, b = L.slots[i]!;
        expect(a.row < b.row || (a.row === b.row && a.art.x < b.art.x)).toBe(true);
      }
    }
  });

  it("is deterministic and handles an empty box", () => {
    expect(oceanLayout(IDS, 900, 500, "home", FOGS)).toEqual(oceanLayout(IDS, 900, 500, "home", FOGS));
    expect(oceanLayout(IDS, 0, 0, "home", FOGS).slots).toEqual([]);
    expect(oceanLayout([], 900, 500).slots).toEqual([]);
  });

  it("arrow keys move to the nearest island in that direction", () => {
    const L = oceanLayout(IDS, 1280, 562, "home", FOGS);
    for (const s of L.slots) {
      for (const dir of ["left", "right", "up", "down"] as const) {
        const next = nearestInDirection(L.slots, s.id, dir);
        if (!next) continue;
        const a = L.slots.find((x) => x.id === s.id)!.art, b = L.slots.find((x) => x.id === next)!.art;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (dir === "left") expect(dx).toBeLessThan(0);
        if (dir === "right") expect(dx).toBeGreaterThan(0);
        if (dir === "up") expect(dy).toBeLessThan(0);
        if (dir === "down") expect(dy).toBeGreaterThan(0);
      }
    }
    // from the top-left island, right and down exist, left and up do not
    const first = L.slots[0]!.id;
    expect(nearestInDirection(L.slots, first, "left")).toBeNull();
    expect(nearestInDirection(L.slots, first, "up")).toBeNull();
    expect(nearestInDirection(L.slots, first, "right")).not.toBeNull();
    expect(nearestInDirection(L.slots, "nope", "right")).toBeNull();
    // every island is reachable by arrows from home, at every review viewport (grid-aware moves)
    for (const [vw, vh] of VIEWPORTS) {
      const { w, h } = area(vw, vh);
      const G = oceanLayout(IDS, w, h, "home", FOGS);
      const seen = new Set(["home"]), queue = ["home"];
      while (queue.length) {
        const at = queue.shift()!;
        for (const d of ["left", "right", "up", "down"] as const) {
          const to = nearestInDirection(G.slots, at, d);
          if (to && !seen.has(to)) { seen.add(to); queue.push(to); }
        }
      }
      expect(seen.size, `${vw}x${vh}`).toBe(12);
    }
    // the opposite arrow goes straight back where the last move came from (staggered rows), at every review viewport
    for (const [vw, vh] of VIEWPORTS) {
      const { w, h } = area(vw, vh);
      const G = oceanLayout(IDS, w, h, "home", FOGS);
      const back = { left: "right", right: "left", up: "down", down: "up" } as const;
      for (const s of G.slots) {
        for (const d of ["left", "right", "up", "down"] as const) {
          const to = nearestInDirection(G.slots, s.id, d);
          if (to) expect(nearestInDirection(G.slots, to, back[d], { from: s.id, to, dir: d }), `${vw}x${vh} ${s.id} ${d}`).toBe(s.id);
        }
      }
    }
  });

  it("the sail: eased points from dock to dock, a short trip (≤ 2.8 s), and a camera that centres the island", () => {
    const a = { x: 10, y: 20 }, b = { x: 400, y: 300 };
    const pts = sailPoints(a, b, 24);
    expect(pts).toHaveLength(25);
    expect(pts[0]).toEqual(a);
    expect(pts[24]!.x).toBeCloseTo(b.x, 6);
    expect(pts[24]!.y).toBeCloseTo(b.y, 6);
    const step = (i: number) => Math.hypot(pts[i + 1]!.x - pts[i]!.x, pts[i + 1]!.y - pts[i]!.y);
    expect(step(0)).toBeLessThan(step(11)); // eases in
    expect(step(23)).toBeLessThan(step(12)); // and out
    for (const d of [0, 100, 600, 3000]) {
      expect(sailMs(d, true)).toBeLessThanOrEqual(2800);
      expect(sailMs(d, false)).toBeLessThanOrEqual(sailMs(d, true));
    }
    const art = { x: 100, y: 50, w: 160, h: 100 };
    const cam = cameraOn(art, 1000, 600);
    expect((art.x + art.w / 2) * cam.k + cam.x).toBeCloseTo(500, 6);
    expect((art.y + art.h / 2) * cam.k + cam.y).toBeCloseTo(300, 6);
    expect(art.w * cam.k).toBeLessThanOrEqual(1000 * 0.92 + 1e-9);
    expect(cam.k).toBeLessThanOrEqual(4);
  });

  it("the camera follows the boat: starts on the whole ocean, keeps the boat in view, ends centred on the island", () => {
    for (const [vw, vh] of VIEWPORTS) {
      const { w, h } = area(vw, vh);
      const L = oceanLayout(IDS, w, h, "home", FOGS);
      const m = 40;
      const half = boatWidth(L.island) / 2;
      for (const from of L.slots) for (const to of L.slots) {
        if (from.id === to.id) continue;
        const pts = sailPoints(dockOf(from.art, half), dockOf(to.art, half), 24);
        const d = dockOf(to.art, half);
        const frame = unionBox(to.art, { x: d.x - half, y: d.y - half, w: 2 * half, h: 2 * half });
        const cams = cameraPath(pts, frame, w, h, m, half, 0.8);
        expect(cams).toHaveLength(pts.length);
        expect(Math.abs(cams[0]!.x) + Math.abs(cams[0]!.y) + Math.abs(cams[0]!.k - 1)).toBeLessThan(1e-9);
        expect(cams.at(-1)).toEqual(cameraOn(frame, w, h, 4, 0.8));
        cams.forEach((c, i) => {
          // the whole boat (not just its centre) stays in view all the way, including when it lands
          const sx = pts[i]!.x * c.k + c.x, sy = pts[i]!.y * c.k + c.y, r = half * c.k;
          const tag = `${vw}x${vh} ${from.id}→${to.id} #${i}`;
          expect(sx - r, tag).toBeGreaterThanOrEqual(-1);
          expect(sx + r, tag).toBeLessThanOrEqual(w + 1);
          expect(sy - r, tag).toBeGreaterThanOrEqual(-1);
          expect(sy + r, tag).toBeLessThanOrEqual(h + 1);
        });
      }
    }
  });

  it("docks sit off the island's left shore and the sail path joins them", () => {
    const art = { x: 100, y: 100, w: 480, h: 300 };
    expect(dockOf(art)).toEqual({ x: 100 + 480 * 0.18, y: 100 + 300 * 0.62 });
    // a docked boat never hangs off the picture's left edge
    expect(dockOf(art, boatWidth(480) / 2).x - boatWidth(480) / 2).toBeGreaterThanOrEqual(art.x - 0.01);
    expect(sailPath({ x: 0, y: 0 }, { x: 100, y: 0 })).toMatch(/^M0 0 Q50 25 100 0$/);
    expect(boatWidth(122)).toBeGreaterThanOrEqual(40);
    expect(boatWidth(1000)).toBe(120);
  });

  it("sea routes run between the islands: never over another island or plaque, inside the ocean, ending at both docks", () => {
    const bad: string[] = [];
    for (const [vw, vh] of VIEWPORTS) {
      const { w, h } = area(vw, vh);
      const L = oceanLayout(IDS, w, h, "home", FOGS);
      for (const a of L.slots) for (const b of L.slots) {
        if (a.id === b.id) continue;
        const raw = seaRoute(L, a.id, b.id);
        const tag = `${vw}x${vh} ${a.id}→${b.id}`;
        const half = boatWidth(L.island) / 2;
        expect(raw[0], tag).toEqual(dockOf(a.art, half));
        expect(raw.at(-1), tag).toEqual(dockOf(b.art, half));
        const pts = alongRoute(roundRoute(raw, L.gap), 80);
        for (const p of pts) {
          if (p.x < -0.5 || p.y < -0.5 || p.x > w + 0.5 || p.y > h + 0.5) bad.push(`${tag} leaves the ocean at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
          for (const o of L.slots) {
            if (o.id === a.id || o.id === b.id) continue;
            if (p.x > o.box.x + 1 && p.x < o.box.x + o.box.w - 1 && p.y > o.box.y + 1 && p.y < o.box.y + o.box.h - 1) bad.push(`${tag} crosses ${o.id} at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
          }
        }
        // a route is a real trip: never shorter than the straight line, and not absurdly long
        const straight = Math.hypot(raw.at(-1)!.x - raw[0]!.x, raw.at(-1)!.y - raw[0]!.y);
        expect(routeLength(raw) + 0.01, tag).toBeGreaterThanOrEqual(straight);
        expect(routeLength(raw), tag).toBeLessThanOrEqual(2.5 * (w + h));
      }
    }
    expect(bad.slice(0, 5)).toEqual([]);
  }, 30_000);

  it("the boat's keyframes follow the rounded route from dock to dock, eased", () => {
    const L = oceanLayout(IDS, 1280, 562, "home", FOGS);
    const r = roundRoute(seaRoute(L, "home", "cyber"), L.gap);
    const k = alongRoute(r, 32);
    expect(k).toHaveLength(33);
    expect(k[0]).toEqual(r[0]);
    expect(k[32]!.x).toBeCloseTo(r.at(-1)!.x, 6);
    const step = (i: number) => Math.hypot(k[i + 1]!.x - k[i]!.x, k[i + 1]!.y - k[i]!.y);
    expect(step(0)).toBeLessThan(step(15));
    expect(step(31)).toBeLessThan(step(16));
  });

  it("sea life sits in open water only: never on an island, its plaque, its focus ring or a route", () => {
    for (const [vw, vh] of VIEWPORTS) {
      const { w, h } = area(vw, vh);
      const L = oceanLayout(IDS, w, h, "home", FOGS);
      const routes = L.slots.filter((s) => s.id !== "home").map((s) => alongRoute(roundRoute(seaRoute(L, "home", s.id), L.gap), 80));
      const decor = seaDecor(L, routes);
      expect(seaDecor(L, routes), `${vw}x${vh} deterministic`).toEqual(decor);
      for (const d of decor) {
        const b = { x: d.x - d.size / 2, y: d.y - d.size / 2, w: d.size, h: d.size };
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(w + 0.01);
        expect(b.y + b.h).toBeLessThanOrEqual(h + 0.01);
        for (const s of L.slots) expect(overlap(b, s.box, OCEAN.ring - 0.01), `${vw}x${vh} ${d.kind} on ${s.id}`).toBe(false);
        for (const r of routes) for (const p of r) expect(p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h, `${vw}x${vh} ${d.kind} on a route`).toBe(false);
      }
    }
  });
});
