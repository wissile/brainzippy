import { mkdirSync, readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { picnicMap } from "../src/games/picnic-map/definition";
import { BAND, isDepth, modeOf, type Mode } from "../src/games/picnic-map/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Yonder's Picnic Map: five inner games in one made-up park — Where's the Basket? (put, which), Bird's-Eye Match
 * (view, views), Picture Path (path), Land Water Sky (go, sort, places), Weather Wardrobe (dress, wardrobe) — and the
 * Picnic Map finale. Whole rounds by tap, drag and keyboard; the blanket fills one place per solved item; first miss →
 * Zephy's diagnosed hint, second miss → the worked model; the view switch; spoken clues; reward and level-up; every
 * control (including the top bar's Music and Sound) on screen and uncovered at five viewports, in every inner game and
 * state, checked at its centre and four inner points. Synthetic state only.
 */
const REVIEW = reviewDir("picnic-map");
mkdirSync(REVIEW, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
const LINES = (JSON.parse(readFileSync(new URL("../src/games/picnic-map/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
type Way = "tap" | "drag" | "keyboard";
const SEED = 4711;
const MATCH: readonly Mode[] = ["views", "sort", "map"];
const SET: readonly Mode[] = ["places", "wardrobe"];
const READY: readonly Mode[] = [...MATCH, ...SET, "path"];

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const isTouch = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "picnic-map": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true, seed = SEED) {
  let ex: Exercise | undefined;
  let s = seed;
  for (; s < seed + 80 && !ex; s++) ex = buildRound(picnicMap, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} item at level ${level}`);
  const round = buildRound(picnicMap, { level, seed: s });
  // the map is a closer: it is served on the last slot, so resume it with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "picnic-map", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/picnic-map");
  await press(page, '[data-testid="start-game"]');
  await ready(page);
  return ex;
}
async function enter(page: Page) {
  await press(page, '[data-testid="story-begin"]');
  const skip = page.getByTestId("story-skip");
  await skip.or(screen(page)).first().waitFor({ timeout: 30_000 });
  if (await skip.isVisible()) await skip.click({ force: true }).catch(() => undefined);
}
async function helperGone(page: Page) {
  await page.getByTestId("helper").waitFor({ state: "detached", timeout: 25_000 }).catch(() => undefined);
}
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(picnicMap, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id) ?? picnicMap.exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`exercise ${id} not in the rebuilt round`);
  return ex;
}
async function nextExercise(page: Page, id: string) {
  await expect
    .poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 45_000 })
    .not.toBe(id);
}
async function activate(page: Page, selector: string, way: Way) {
  if (way === "keyboard") {
    const loc = page.locator(selector).first();
    await expect(loc).not.toHaveAttribute("aria-disabled", "true");
    await loc.focus();
    await page.keyboard.press("Enter");
    return page.waitForTimeout(120);
  }
  return press(page, selector);
}
async function dragTo(page: Page, from: string, to: string) {
  const src = page.locator(from).first();
  await expect(src).not.toHaveAttribute("aria-disabled", "true");
  const a = (await src.boundingBox())!;
  const b = (await page.locator(to).first().boundingBox())!;
  const [ax, ay, bx, by] = [a.x + a.width / 2, a.y + a.height / 2, b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(ax + ((bx - ax) * i) / 12, ay + ((by - ay) * i) / 12);
  await page.mouse.up();
}

/** Solve the exercise on screen the given way (drag where there is something to carry; tap on touch screens). */
async function solve(page: Page, way: Way, ex: Exercise) {
  if (way === "drag" && (await isTouch(page))) way = "tap";
  const one = way === "drag" ? "tap" : way;
  const a = ex.answer;
  const m = modeOf(ex);
  if (MATCH.includes(m)) {
    if (a.kind !== "match") throw new Error("match");
    for (const it of a.items) {
      const place = sel("place", a.pairs[it.id]!);
      if (way === "drag") await dragTo(page, sel("toy", it.id), place);
      else if (way === "tap") {
        await press(page, sel("toy", it.id));
        await expect(page.locator(sel("toy", it.id))).toHaveAttribute("aria-pressed", "true");
        await press(page, place);
      } else {
        await activate(page, sel("toy", it.id), "keyboard");
        await expect(page.getByTestId("place").first()).toBeFocused();
        await activate(page, place, "keyboard");
      }
      await expect(page.locator(sel("posted", it.id))).toBeVisible();
    }
    return activate(page, '[data-testid="done"]', one);
  }
  if (SET.includes(m)) {
    if (a.kind !== "set") throw new Error("set");
    for (const id of a.correct) {
      await activate(page, sel("choice", id), one);
      await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
    }
    return activate(page, '[data-testid="done"]', one);
  }
  if (m === "path") {
    if (a.kind !== "sequence") throw new Error("sequence");
    for (const [i, id] of a.order.entries()) {
      await activate(page, sel("card", id), one);
      await expect(page.locator(sel("slot", i))).toHaveAttribute("aria-label", /Step \d+: the /);
      // a used card leaves the bench (and the Tab order)
      await expect(page.locator(sel("card", id))).toHaveCount(0);
    }
    return activate(page, '[data-testid="done"]', one);
  }
  if (a.kind !== "choice") throw new Error("choice");
  return activate(page, sel("choice", a.correct), one);
}

/** A typical wrong answer for the exercise on screen (first or second miss). Never blocked: it reaches the engine. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (MATCH.includes(m)) {
    if (a.kind !== "match") throw new Error("match");
    const ts = a.targets.map((t) => t.id);
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; // a right one kept from the first miss
      await press(page, sel("toy", it.id));
      await press(page, sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!));
    }
    return press(page, '[data-testid="done"]');
  }
  if (SET.includes(m)) {
    if (a.kind !== "set") throw new Error("set");
    const wrong = a.options.filter((o) => !a.correct.includes(o.id));
    if (n === 1 && wrong.length) await press(page, sel("choice", wrong[0]!.id));
    else if (wrong.length > 1) await press(page, sel("choice", wrong[1]!.id));
    else await press(page, sel("choice", a.correct[0]!)); // a right one only: "one more" (kept and checked after a first miss)
    return press(page, '[data-testid="done"]');
  }
  if (m === "path") {
    if (a.kind !== "sequence") throw new Error("sequence");
    // the order turned round (cards left on the bench only; right slots stay after a first miss)
    for (const id of [...a.order].reverse()) if ((await page.locator(sel("card", id)).count()) > 0) await press(page, sel("card", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  const wrong = a.options.filter((o) => o.id !== a.correct)[n - 1]!.id;
  await press(page, sel("choice", wrong));
}

/** Press the glowing model to finish errorlessly. */
async function finishModel(page: Page, ex: Exercise) {
  if (READY.includes(modeOf(ex))) return press(page, '[data-testid="done"]');
  return press(page, '[data-testid="choice"].is-model');
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="toy"]', '[data-testid="place"]', '[data-testid="card"]', '[data-testid="slot"]', '[data-testid="view-switch"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
const SMALL_OK = ["replay", "music-toggle", "sound-toggle"]; // grown-up / top-bar controls: 44 px; play controls: 64 px
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport (x and y), at least
 * 64 px (pre-readers; 44 px for the top bar), not clipped by an overflow ancestor, and elementFromPoint at its centre
 * AND four inner points (25 % / 75 % across and down, inside even a round button) is the control or inside it (not
 * under the mascot, the helper, the blanket or anything else).
 */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate(({ sels, small }) => {
    const bad: string[] = [];
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const name = `${s}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
        const min = small.some((k: string) => s.includes(k)) ? 43.5 : 63.5;
        if (Math.min(r.width, r.height) < min) bad.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)} px`);
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { bad.push(`${name}: off screen (x ${Math.round(r.left)}–${Math.round(r.right)} of ${innerWidth}, y ${Math.round(r.top)}–${Math.round(r.bottom)} of ${innerHeight})`); continue; }
        let clip: string | null = null;
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
          const pr = p.getBoundingClientRect();
          if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1 || r.left < pr.left - 1 || r.right > pr.right + 1) { clip = `${p.tagName.toLowerCase()}.${String(p.className).split(" ")[0]}`; break; }
        }
        if (clip) { bad.push(`${name}: clipped by ${clip}`); continue; }
        const qx = [r.left + r.width * 0.25, r.left + r.width * 0.75];
        const qy = [r.top + r.height * 0.25, r.top + r.height * 0.75];
        const pts = [[r.left + r.width / 2, r.top + r.height / 2], [qx[0]!, qy[0]!], [qx[1]!, qy[0]!], [qx[0]!, qy[1]!], [qx[1]!, qy[1]!]];
        const covered = pts.map(([x, y]) => document.elementFromPoint(x!, y!)).filter((h) => !h || !(h === e || e.contains(h)));
        if (covered.length) bad.push(`${name}: ${covered.length}/5 points covered by ${[...new Set(covered.map((h) => (h ? `${h.tagName.toLowerCase()}.${String(h.getAttribute("class") ?? "").split(" ")[0]}` : "nothing")))].join(",")}`);
      }
    return bad;
  }, { sels: CONTROLS, small: SMALL_OK });
}
async function noOverflow(page: Page, tag = "") {
  const vp = page.viewportSize()!;
  const over = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  expect(over.w, `${tag} page width`).toBeLessThanOrEqual(vp.width + 1);
  expect(over.h, `${tag} page height`).toBeLessThanOrEqual(vp.height + 1);
  expect(await page.locator('[data-testid="music-toggle"]').count(), `${tag} Music button`).toBe(1);
  expect(await page.locator('[data-testid="sound-toggle"]').count(), `${tag} Sound button`).toBe(1);
  expect(await unreachableControls(page), `${tag} controls on screen and pressable`).toEqual([]);
}

async function playRound(page: Page, ways: Way[], shotPrefix?: string) {
  const modes: Mode[] = [];
  for (let i = 0; i < BAND; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page);
    const ex = await current(page);
    modes.push(modeOf(ex));
    if (shotPrefix) await page.screenshot({ path: `${REVIEW}/${shotPrefix}-${i}-${modeOf(ex)}.png` });
    const before = Number(await page.getByTestId("blanket").getAttribute("data-done"));
    await solve(page, ways[i % ways.length]!, ex);
    // one more picnic thing goes back on the blanket for the solved item
    if (i < BAND - 1) await expect(page.getByTestId("blanket")).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
    await nextExercise(page, ex.id);
  }
  return modes;
}

test("a whole round from the tutorial by tap: pointing hand, the blanket fills a place per item, the map last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/picnic-map");
  await press(page, '[data-testid="story-begin"]');
  if (desk) {
    for (let b = 0; b < 4; b++) {
      await page.locator(`[data-testid="story"][data-beat="${b}"]`).waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(1000);
      await page.screenshot({ path: `${REVIEW}/story-${b}.png` });
    }
  }
  await press(page, '[data-testid="story-skip"]').catch(() => undefined);
  await ready(page);
  const first = await current(page);
  expect(first.tutorial).toBe(true);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId("blanket")).toHaveAttribute("data-done", "0");
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  const modes = await playRound(page, ["tap"], desk ? "round" : undefined);
  expect(modes.slice(0, 3)).toEqual(["put", "put", "which"]);
  expect(modes.at(-1)).toBe("map");
  expect(modes.slice(0, -1)).not.toContain("map");
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  if (desk) {
    for (let b = 0; b < 3; b++) {
      await page.locator(`[data-testid="outro"][data-beat="${b}"]`).waitFor({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${REVIEW}/outro-${b}.png` });
    }
  }
  await press(page, '[data-testid="outro-skip"]').catch(() => undefined);
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Picnic Map Maker" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("picnic-map-maker");
  expect(stored.progress.levels["picnic-map"]).toBe(1);
  if (desk) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(400);
      await noOverflow(page, `reward ${vp.name}`);
      await page.screenshot({ path: `${REVIEW}/reward-${vp.name}.png` });
    }
  }
  expect(errors).toEqual([]);
});

test("a whole round with drag where there is something to carry (level 7 start: places, path, Bird's-Eye and sort matches, the map by drag)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 6);
  await page.goto("/play/picnic-map");
  await enter(page);
  const modes = await playRound(page, ["drag"]);
  expect(modes[0]).toBe("places");
  expect(modes.at(-1)).toBe("map");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(6);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 8 start: Bird's-Eye match of three, path with a stop off the footprints, the map)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 7);
  await page.goto("/play/picnic-map");
  await enter(page);
  const modes = await playRound(page, ["keyboard"]);
  expect(modes.at(-1)).toBe("map");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(6);
  expect(errors).toEqual([]);
});

// Every inner game (and both forms of Where's the Basket?): level, kind, which item.
const CASES: [number, Mode, ((e: Exercise) => boolean)?][] = [
  [1, "put"], [1, "which"], [3, "which", isDepth], [1, "view"], [7, "views"], [6, "path"], [2, "go"], [5, "sort"], [6, "places"], [6, "dress"], [5, "wardrobe"], [7, "map"],
];

test("first miss brings Zephy's diagnosed hint, second miss models the answer, in every inner game", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  for (const [level, mode, pick] of CASES) {
    const ex = await startAt(page, level, mode, pick);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-testid="speech-bubble"], .helper-bubble').first()).toBeVisible();
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${mode}${pick ? "-depth" : ""}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") {
      const a = ex.answer;
      await expect(page.locator(sel("choice", a.options.filter((o) => o.id !== a.correct)[0]!.id))).toHaveClass(/is-out/);
    }
    if (MATCH.includes(mode)) await expect(page.getByTestId("toy").first()).toBeVisible(); // wrong ones came back
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/model-${mode}${pick ? "-depth" : ""}.png` });
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("the view switch flips the map (and the path cards) between the ground and the sky, says so, and nothing moves; a finished map is Zephy's", async ({ page }) => {
  test.setTimeout(240_000);
  // the Picnic Map at level 1 starts from the ground
  const ex = await startAt(page, 1, "map");
  if (ex.answer.kind !== "match") throw new Error("match");
  const sw = page.getByTestId("view-switch");
  await expect(sw).toHaveAttribute("data-view", "ground");
  await expect(page.getByTestId("picnic-map")).toHaveAttribute("data-view", "ground");
  // where each place sits inside the map, as a fraction of the map (the caption above the board may change the board's
  // height by a few pixels when the switch's line is shown; the places must keep their spot on the map)
  const boxes = async () => {
    const m = (await page.getByTestId("picnic-map").boundingBox())!;
    const out: number[][] = [];
    if (ex.answer.kind === "match") for (const t of ex.answer.targets) {
      const b = (await page.locator(sel("place", t.id)).boundingBox())!;
      out.push([(b.x + b.width / 2 - m.x) / m.width, (b.y + b.height / 2 - m.y) / m.height, b.width]);
    }
    return out;
  };
  const before = await boxes();
  await press(page, '[data-testid="view-switch"]');
  await expect(sw).toHaveAttribute("data-view", "sky");
  await expect(sw).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("picnic-map")).toHaveAttribute("data-view", "sky");
  await expect(page.getByTestId("live-caption")).toHaveText(LINES["pm.view.sky"]!.text, { timeout: 5_000 });
  const after = await boxes();
  for (const [i, b] of before.entries()) {
    expect(Math.abs(after[i]![0]! - b[0]!), `place ${i} across`).toBeLessThan(0.02);
    expect(Math.abs(after[i]![1]! - b[1]!), `place ${i} down`).toBeLessThan(0.02);
    expect(Math.abs(after[i]![2]! - b[2]!), `place ${i} size`).toBeLessThan(3);
  }
  await press(page, '[data-testid="view-switch"]');
  await expect(sw).toHaveAttribute("data-view", "ground");
  await expect(page.getByTestId("live-caption")).toHaveText(LINES["pm.view.ground"]!.text, { timeout: 5_000 });
  // tapping a thing picks it up and says its clue (captioned while muted)
  const it = ex.answer.items[0]!;
  await press(page, sel("toy", it.id));
  const lm = { tree: "tree", pond: "pond", slide: "slide", sandpit: "sandpit", table: "picnic table" }[ex.answer.pairs[it.id] as "tree"]!;
  const thing = it.art!.split("~")[1];
  await expect(page.getByTestId("live-caption")).toHaveText(`The ${thing} goes next to the ${lm}.`, { timeout: 5_000 });
  await press(page, sel("place", ex.answer.pairs[it.id]!));
  for (const x of ex.answer.items.slice(1)) {
    await press(page, sel("toy", x.id));
    await press(page, sel("place", ex.answer.pairs[x.id]!));
  }
  await press(page, '[data-testid="done"]');
  await expect(page.getByTestId("picnic-map")).toHaveAttribute("data-view", "sky", { timeout: 5_000 });
  // Picture Path: the cards follow the switch
  await startAt(page, 6, "path");
  await expect(page.getByTestId("path-map")).toHaveAttribute("data-view", "sky");
  await press(page, '[data-testid="view-switch"]');
  await expect(page.getByTestId("path-map")).toHaveAttribute("data-view", "ground");
  await expect(page.locator('[data-testid="card"] .pm-lm.is-ground').first()).toBeVisible();
});

test("keyboard after a miss: focus leaves the greyed-out answer and lands on one that still works; Enter works on the model", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(180_000);
  const ex = await startAt(page, 1, "view");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const [w1, w2] = ex.answer.options.filter((o) => o.id !== (ex.answer as { correct: string }).correct);
  await activate(page, sel("choice", w1!.id), "keyboard");
  await ready(page);
  const focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.value ?? "");
  expect(focused).not.toBe(w1!.id);
  expect([w2!.id, ex.answer.correct]).toContain(focused);
  await activate(page, sel("choice", w2!.id), "keyboard");
  await ready(page);
  await expect(page.locator(sel("choice", ex.answer.correct))).toBeFocused();
  await page.keyboard.press("Enter");
  await nextExercise(page, ex.id);
});

test("reduced motion: nothing loops on the board, the landmark flip is instant, and the model is a dashed outline", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project is enough for a CSS media path");
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ex = await startAt(page, 1, "view");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const [w1, w2] = ex.answer.options.filter((o) => o.id !== (ex.answer as { correct: string }).correct);
  await press(page, sel("choice", w1!.id));
  await ready(page);
  await press(page, sel("choice", w2!.id));
  await answering(page);
  await page.waitForTimeout(600);
  const glow = page.locator('[data-testid="choice"].is-model');
  const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { outline: c.outlineStyle, anim: c.animationName }; });
  expect(st.outline).toBe("dashed");
  expect(st.anim).toBe("none");
  expect(await page.locator(".pm-flip").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
  const loops = await page.evaluate(() => document.getAnimations().filter((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity && !!t?.closest(".pm-wrap, .pm-tray");
  }).length);
  expect(loops).toBe(0);
});

// Every inner game at every viewport: on screen and pressable at the start, while Zephy explains a first miss, after
// it, and with the worked model after a second miss.
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered (5 points), before a miss, with the helper, after it and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    const shoot = vp.name === "390x844" || vp.name === "1280x800";
    const all: string[] = [];
    for (const [level, mode, pick] of [[0, "put"] as [number, Mode], ...CASES]) {
      const tag = `${vp.name} L${level} ${mode}${pick ? "-depth" : ""}`;
      const name = `${mode}${pick ? "-depth" : ""}-L${level}`;
      const ex = await startAt(page, level, mode, pick);
      await page.waitForTimeout(500);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start: ${p}`));
      await noOverflow(page, `${tag} start`).catch((e) => all.push(`${tag} start: ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-start.png` });
      if (mode === "path" || mode === "map") {
        await press(page, '[data-testid="view-switch"]');
        await page.waitForTimeout(300);
        all.push(...(await unreachableControls(page)).map((p) => `${tag} switched: ${p}`));
        if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-switched.png` });
      }
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} helper: ${p}`));
      if (shoot || vp.name === "863x360") await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-helper.png` });
      await ready(page);
      await page.waitForTimeout(1200); // the came-back wiggle has finished
      all.push(...(await unreachableControls(page)).map((p) => `${tag} after hint: ${p}`));
      if (level === 0) continue; // two choices: no second miss
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} model: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-model.png` });
      await finishModel(page, ex);
      await page.waitForTimeout(300);
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-solved.png` });
    }
    console.log(`LAYOUT ${vp.name}\n${all.join("\n") || "(no problems)"}`);
    expect(all).toEqual([]);
  });
}
