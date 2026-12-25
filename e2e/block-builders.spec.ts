import { mkdirSync, readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { blockBuilders } from "../src/games/block-builders/definition";
import { BAND, modeOf, trainRowsOf, type Mode } from "../src/games/block-builders/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Brix's Block Builders: four inner games in Brix's yard — Tower Stack (pick, bottom, stack, steady), Roll or Stack
 * (rolls, slide, sort), Right Stuff (job, every), Fix-It Friends (problem, fix, both) — and the Train Day finale.
 * Whole rounds by tap, drag and keyboard; Block Town builds one building per solved item; first miss → the test plays
 * and Gloop's diagnosed hint, second miss → the worked model; reward and level-up; every control (including the top
 * bar's Music and Sound) on screen and uncovered at six viewports in every inner game and state, checked at its centre
 * and four inner points, with the app's fonts and with the fallback font CI measures with; text ≥ 12 px; reduced motion;
 * captions while muted. Synthetic state only.
 */
const REVIEW = reviewDir("block-builders");
mkdirSync(REVIEW, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
const LINES = (JSON.parse(readFileSync(new URL("../src/games/block-builders/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
type Way = "tap" | "drag" | "keyboard";
const SEED = 4711;
const READY_SET: readonly Mode[] = ["sort", "every", "stack"];

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const isTouch = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);
const isSetTrain = (ex: Exercise) => modeOf(ex) === "train" && ex.answer.kind === "set";
const usesReady = (ex: Exercise) => READY_SET.includes(modeOf(ex)) || isSetTrain(ex);

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "block-builders": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true, seed = SEED) {
  let ex: Exercise | undefined;
  let s = seed;
  for (; s < seed + 60 && !ex; s++) ex = buildRound(blockBuilders, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} item at level ${level}`);
  const round = buildRound(blockBuilders, { level, seed: s });
  // Train Day is a closer: it is served on the last slot, so resume it with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "block-builders", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/block-builders");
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
  const ex = buildRound(blockBuilders, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
  if (m === "sort") {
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
  if (m === "stack") {
    if (a.kind !== "sequence") throw new Error("sequence");
    for (const id of a.order) {
      await activate(page, sel("block", id), one);
      await expect(page.locator(sel("block", id))).toHaveCount(0);
    }
    return activate(page, '[data-testid="done"]', one);
  }
  if (m === "every") {
    if (a.kind !== "set") throw new Error("set");
    for (const id of a.correct) {
      await activate(page, sel("choice", id), one);
      await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
    }
    return activate(page, '[data-testid="done"]', one);
  }
  if (m === "both") {
    if (a.kind !== "sequence") throw new Error("sequence");
    await activate(page, sel("choice", a.order[0]!), one);
    await expect(page.getByTestId("bl-board")).toHaveAttribute("data-step", "2");
    return activate(page, sel("choice", a.order[1]!), one);
  }
  if (isSetTrain(ex)) {
    if (a.kind !== "set") throw new Error("set");
    for (const id of a.correct) {
      await activate(page, sel("choice", id), one);
      await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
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
  if (m === "sort") {
    if (a.kind !== "match") throw new Error("match");
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; // a right one kept from the first miss
      await press(page, sel("toy", it.id));
      await press(page, sel("place", a.pairs[it.id] === "rollers" ? "stackers" : "rollers"));
    }
    return press(page, '[data-testid="done"]');
  }
  if (m === "stack") {
    if (a.kind !== "sequence") throw new Error("sequence");
    // the smallest first (the order turned round), minus any right blocks kept at the bottom
    for (const id of [...a.order].reverse()) if ((await page.locator(sel("block", id)).count()) > 0) await press(page, sel("block", id));
    return press(page, '[data-testid="done"]');
  }
  if (m === "every") {
    if (a.kind !== "set") throw new Error("set");
    const wrong = a.options.filter((o) => !a.correct.includes(o.id));
    if (n === 1) await press(page, sel("choice", wrong[0]!.id));
    else await press(page, sel("choice", wrong[1]!.id));
    return press(page, '[data-testid="done"]');
  }
  if (m === "both") {
    if (a.kind !== "sequence") throw new Error("sequence");
    if (n === 1) return press(page, sel("choice", a.pieces.find((p) => p.id.startsWith("c") && p.id !== a.order[0])!.id));
    await press(page, sel("choice", a.order[0]!));
    await expect(page.getByTestId("bl-board")).toHaveAttribute("data-step", "2");
    return press(page, sel("choice", a.pieces.find((p) => p.id.startsWith("x") && p.id !== a.order[1])!.id));
  }
  if (isSetTrain(ex)) {
    if (a.kind !== "set") throw new Error("set");
    const rows = trainRowsOf(ex);
    for (const row of rows) {
      const right = a.correct.find((c) => c.startsWith(`${row}-`))!;
      const wrongs = a.options.filter((o) => o.id.startsWith(`${row}-`) && o.id !== right).map((o) => o.id);
      const loc = page.locator(sel("choice", row === "wheels" ? wrongs[n - 1]! : right));
      if ((await loc.getAttribute("aria-disabled")) !== "true") await press(page, row === "wheels" ? sel("choice", wrongs[n - 1]!) : sel("choice", right));
    }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  const wrong = a.options.filter((o) => o.id !== a.correct)[n - 1]!.id;
  await press(page, sel("choice", wrong));
}

/** Press the glowing model (or work it through) to finish errorlessly. */
async function finishModel(page: Page, ex: Exercise) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "stack" && a.kind === "sequence") {
    for (const id of a.order) if ((await page.locator(sel("block", id)).count()) > 0) await press(page, sel("block", id));
    return press(page, '[data-testid="done"]');
  }
  if (m === "both" && a.kind === "sequence") {
    if ((await page.getByTestId("bl-board").getAttribute("data-step")) === "1") await press(page, sel("choice", a.order[0]!));
    return press(page, sel("choice", a.order[1]!));
  }
  if (usesReady(ex)) return press(page, '[data-testid="done"]');
  return press(page, '[data-testid="choice"].is-model');
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="toy"]', '[data-testid="place"]', '[data-testid="block"]', '[data-testid="undo"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
/** The font CI measures with (DejaVu Sans, wider than Baloo 2 / Nunito): layouts must fit both, with slack. */
const FALLBACK_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const SMALL_OK = ["replay", "music-toggle", "sound-toggle"]; // grown-up / top-bar controls: 44 px; play controls: 64 px
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport, at least 64 px
 * (pre-readers; 44 px for the top bar), not clipped by an overflow ancestor, and elementFromPoint at its centre AND four
 * inner points (25 % / 75 % across and down) is the control or inside it (not under the mascot, the helper, Block Town or
 * anything else).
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
/** Visible text on the board (labels, words, result badges, Block Town is pictures only): every piece ≥ 12 px. */
async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const walk = document.createTreeWalker(document.querySelector(".bl-wrap") ?? document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim() || el.closest(".sr-only")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      let px = parseFloat(getComputedStyle(el).fontSize);
      const svg = el.closest("svg");
      if (svg && svg.viewBox.baseVal.width) px *= svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      if (px < 11.9) bad.push(`"${n.textContent.trim()}" ${px.toFixed(1)} px`);
    }
    return bad;
  });
}
async function noOverflow(page: Page, tag = "") {
  const vp = page.viewportSize()!;
  const over = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  expect(over.w, `${tag} page width`).toBeLessThanOrEqual(vp.width + 1);
  expect(over.h, `${tag} page height`).toBeLessThanOrEqual(vp.height + 1);
  expect(await page.locator('[data-testid="music-toggle"]').count(), `${tag} Music button`).toBe(1);
  expect(await page.locator('[data-testid="sound-toggle"]').count(), `${tag} Sound button`).toBe(1);
}

async function playRound(page: Page, ways: Way[], shotPrefix?: string) {
  const modes: Mode[] = [];
  for (let i = 0; i < BAND; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page);
    const ex = await current(page);
    modes.push(modeOf(ex));
    if (shotPrefix) await page.screenshot({ path: `${REVIEW}/${shotPrefix}-${i}-${modeOf(ex)}.png` });
    const before = Number(await page.getByTestId("block-town").getAttribute("data-done"));
    await solve(page, ways[i % ways.length]!, ex);
    // one more building in Block Town for the solved item
    if (i < BAND - 1) await expect(page.getByTestId("block-town")).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
    await nextExercise(page, ex.id);
  }
  return modes;
}

test("a whole round from the tutorial by tap: pointing hand, Block Town builds a building per item, Train Day last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/block-builders");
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
  await expect(page.getByTestId("block-town")).toHaveAttribute("data-done", "0");
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  const modes = await playRound(page, ["tap"], desk ? "round" : undefined);
  expect(modes[0]).toBe("pick");
  expect(modes.at(-1)).toBe("train");
  expect(modes.slice(0, -1)).not.toContain("train");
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
  await expect(page.getByRole("heading", { name: "Block Builder" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("block-builder");
  expect(stored.progress.levels["block-builders"]).toBe(1);
  if (desk) await page.screenshot({ path: `${REVIEW}/reward.png` });
  expect(errors).toEqual([]);
});

test("a whole round with drag where there is something to carry (level 6 start: sort by drag, the rest by tap)", async ({ page }) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  await setState(page, 5);
  await page.goto("/play/block-builders");
  await enter(page);
  const modes = await playRound(page, ["drag"]);
  expect(modes[0]).toBe("sort");
  expect(modes.at(-1)).toBe("train");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(6);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 8 start: both, sort of five, every, pick of four, stack of four, a three-row train car)", async ({ page }) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  await setState(page, 7);
  await page.goto("/play/block-builders");
  await enter(page);
  const modes = await playRound(page, ["keyboard"]);
  expect(modes.at(-1)).toBe("train");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(6);
  expect(errors).toEqual([]);
});

// Every inner game (and every Train Day form): level, kind, which item.
const CASES: [number, Mode, ((e: Exercise) => boolean)?][] = [
  [1, "pick"], [1, "bottom"], [4, "stack"], [5, "steady"], [4, "rolls"], [4, "slide"], [5, "sort"], [3, "job"], [6, "every"],
  [3, "problem"], [4, "fix"], [7, "both"], [1, "train"], [3, "train"], [6, "train"],
  // "Too high" (the toy bunny below the play-house porch; safety review 2026-12-25)
  [3, "problem", (e) => e.id.includes("-high-")], [4, "fix", (e) => e.id.includes("-high-")],
];
test("first miss: the test plays and Gloop's diagnosed hint; second miss models the answer, in every inner game", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  for (const [level, mode, pick] of CASES) {
    const ex = await startAt(page, level, mode, pick);
    const tag = `L${level}-${mode}`;
    await missOnce(page, ex, 1);
    // the wrong answer is tested on screen (✗ and a word) before the clue
    if (!["sort", "problem", "both"].includes(mode)) await expect(page.locator('[data-testid="stage"][data-result="bad"]')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${tag}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") {
      const a = ex.answer;
      await expect(page.locator(sel("choice", a.options.filter((o) => o.id !== a.correct)[0]!.id))).toHaveClass(/is-out/);
    }
    if (mode === "sort") await expect(page.getByTestId("toy").first()).toBeVisible(); // wrong ones came back
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator('.is-model:visible, [data-testid="done"].is-model, .bl-pick.is-lit').first()).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/model-${tag}.png` });
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("the first-miss line is the diagnosed one, captioned while muted (a ball at the bottom → round things roll away)", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 1, "bottom");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const round = ex.answer.options.find((o) => o.art === "p~B" || o.art === "p~CL")!;
  await press(page, sel("choice", round.id));
  await expect(page.getByTestId("live-caption")).toHaveText(LINES["bl.hint.bottom.round"]!.text, { timeout: 20_000 });
  await ready(page);
  await expect(page.locator(sel("choice", round.id))).toHaveAttribute("tabindex", "-1");
});

test("stack: tap blocks onto the tower, Undo takes the top one back; a wrong tower tumbles and only the right bottom blocks stay", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 2, "stack");
  if (ex.answer.kind !== "sequence") throw new Error("sequence");
  const o = ex.answer.order;
  await press(page, sel("block", o[0]!));
  await expect(page.getByTestId("stage")).toHaveAttribute("data-count", "1");
  await press(page, sel("block", o[2]!));
  await press(page, '[data-testid="undo"]');
  await expect(page.getByTestId("stage")).toHaveAttribute("data-count", "1");
  await expect(page.locator(sel("block", o[2]!))).toBeVisible();
  await press(page, sel("block", o[2]!));
  await press(page, sel("block", o[1]!));
  await press(page, '[data-testid="done"]');
  await expect(page.locator('[data-testid="stage"][data-result="bad"]')).toBeVisible({ timeout: 10_000 });
  await ready(page);
  await expect(page.getByTestId("stage")).toHaveAttribute("data-count", "1"); // the biggest block stays at the bottom (✓)
  await press(page, sel("block", o[1]!));
  await press(page, sel("block", o[2]!));
  await press(page, '[data-testid="done"]');
  await expect(page.locator('[data-testid="stage"][data-result="ok"]')).toBeVisible({ timeout: 10_000 });
  await nextExercise(page, ex.id);
});

test("keyboard after a miss: focus leaves the greyed-out answer and lands on one that still works; Enter works on the model", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(240_000);
  const ex = await startAt(page, 3, "job");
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

test("reduced motion: nothing loops on the board, a falling tower only leans (8°) with ✗ and a word, the model is a dashed outline", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project is enough for a CSS media path");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ex = await startAt(page, 1, "pick");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const [w1, w2] = ex.answer.options.filter((o) => o.id !== (ex.answer as { correct: string }).correct);
  await press(page, sel("choice", w1!.id));
  await expect(page.locator('[data-testid="stage"][data-result="bad"] [data-testid="result"]')).toContainText("✗");
  const lean = await page.locator('[data-testid="stage"] .bl-tw').first().evaluate((e) => getComputedStyle(e).transform);
  expect(lean).not.toBe("none");
  await page.screenshot({ path: `${REVIEW}/reduced-motion-falls.png` });
  await ready(page);
  await press(page, sel("choice", w2!.id));
  await answering(page);
  await page.waitForTimeout(600);
  const glow = page.locator('[data-testid="choice"].is-model');
  const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { outline: c.outlineStyle, anim: c.animationName }; });
  expect(st.outline).toBe("dashed");
  expect(st.anim).toBe("none");
  const loops = await page.evaluate(() => document.getAnimations().filter((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity && !!t?.closest(".bl-wrap, .bl-tray");
  }).length);
  expect(loops).toBe(0);
});

// Every inner game at every viewport: on screen and pressable at the start, while Gloop explains a first miss, after
// it, and with the worked model after a second miss; text ≥ 12 px throughout.
const SWEEP: [number, Mode, ((e: Exercise) => boolean)?][] = [[0, "pick"], [0, "bottom"], ...CASES, [7, "pick"], [7, "sort"], [7, "train"]];
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered (5 points) and text ≥ 12 px, before a miss, with the helper, after it and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_800_000);
    await page.setViewportSize(vp);
    const shoot = vp.name === "390x844" || vp.name === "863x360" || vp.name === "1280x800";
    const all: string[] = [];
    for (const [level, mode, pick] of SWEEP) {
      const tag = `${vp.name} L${level} ${mode}`;
      const name = `${mode}-L${level}`;
      const ex = await startAt(page, level, mode, pick);
      await page.waitForTimeout(500);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} start text: ${p}`));
      await noOverflow(page, `${tag} start`).catch((e) => all.push(`${tag} start: ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-start.png` });
      // CI measures with the fallback font (the web fonts load late there): the rest of the case runs with it forced
      await page.addStyleTag({ content: FALLBACK_FONT });
      await page.waitForTimeout(300);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start (fallback font): ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} start text (fallback font): ${p}`));
      await noOverflow(page, `${tag} start (fallback font)`).catch((e) => all.push(`${tag} start (fallback font): ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-start-fallback.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} helper: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-helper.png` });
      await ready(page);
      await page.waitForTimeout(1200);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} after hint: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} after hint text: ${p}`));
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} model: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-model.png` });
    }
    console.log(`LAYOUT ${vp.name}\n${all.join("\n") || "(no problems)"}`);
    expect(all).toEqual([]);
  });
}
