import { mkdirSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { riverbankHomes } from "../src/games/riverbank-homes/definition";
import { BAND, isChanger, modeOf, type Mode } from "../src/games/riverbank-homes/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Ripple's Riverbank Homes: five inner games along one riverbank — Home Sweet Home (home, homes), Who's My Grown-Up?
 * (grown, families), Snack Time (snack, plant), Day or Night (awake, sort), Gentle Explorer (kind) — and the Family
 * Roll Call finale. Whole rounds by tap, drag and keyboard; the raft moves a bend per solved item; first miss → Hoot's
 * diagnosed hint, second miss → the worked model; reward and level-up; every control (including the top bar's Music
 * and Sound) on screen and uncovered at five viewports in every inner game and state. Synthetic state only.
 */
const REVIEW = reviewDir("riverbank-homes");
mkdirSync(REVIEW, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
type Way = "tap" | "drag" | "keyboard";
const SEED = 4711;
const MATCH: readonly Mode[] = ["homes", "families", "sort"];

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const isTouch = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "riverbank-homes": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true, seed = SEED) {
  let ex: Exercise | undefined;
  let s = seed;
  for (; s < seed + 60 && !ex; s++) ex = buildRound(riverbankHomes, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} item at level ${level}`);
  const round = buildRound(riverbankHomes, { level, seed: s });
  // the roll call is a closer: it is served on the last slot, so resume it with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "riverbank-homes", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/riverbank-homes");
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
  const ex = buildRound(riverbankHomes, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
  if (m === "plant") {
    if (a.kind !== "set") throw new Error("set");
    for (const id of a.correct) {
      await activate(page, sel("choice", id), one);
      await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
    }
    return activate(page, '[data-testid="done"]', one);
  }
  if (m === "kind") {
    if (a.kind !== "choice") throw new Error("choice");
    await activate(page, sel("choice", a.correct), one);
    await expect(page.locator(sel("choice", a.correct))).toHaveAttribute("aria-pressed", "true");
    return activate(page, '[data-testid="done"]', one);
  }
  if (m === "roll") {
    if (a.kind !== "number") throw new Error("number");
    // count each baby (the board shows and says 1, 2, 3 ...), then choose how many
    for (let i = 0; i < a.value; i++) await activate(page, '[data-testid="baby"][data-counted="false"]', one);
    await expect(page.locator('[data-testid="baby"][data-counted="true"]')).toHaveCount(a.value);
    return activate(page, sel("choice", a.value), one);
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
  if (m === "plant") {
    if (a.kind !== "set") throw new Error("set");
    if (n === 1) await press(page, sel("choice", a.options.find((o) => !a.correct.includes(o.id))!.id));
    else await press(page, sel("choice", a.correct[0]!)); // one need only: "one more"
    return press(page, '[data-testid="done"]');
  }
  if (m === "roll") {
    if (a.kind !== "number") throw new Error("number");
    const wrong = a.choices!.filter((c) => c !== a.value);
    return press(page, sel("choice", wrong[n - 1] ?? wrong[0]!));
  }
  if (a.kind !== "choice") throw new Error("choice");
  const wrong = a.options.filter((o) => o.id !== a.correct)[n - 1]!.id;
  await press(page, sel("choice", wrong));
  if (m === "kind") return press(page, '[data-testid="done"]');
}

/** Press the glowing model to finish errorlessly. */
async function finishModel(page: Page, ex: Exercise) {
  const m = modeOf(ex);
  if (MATCH.includes(m) || m === "plant" || m === "kind") return press(page, '[data-testid="done"]');
  return press(page, '[data-testid="choice"].is-model');
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="toy"]', '[data-testid="place"]', '[data-testid="baby"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
const SMALL_OK = ["replay", "music-toggle", "sound-toggle"]; // grown-up / top-bar controls: 44 px; play controls: 64 px
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport (x and y), at least
 * 64 px (pre-readers; 44 px for the top bar), not clipped by an overflow ancestor, and elementFromPoint at its centre
 * is the control or inside it (not under the mascot, the helper, the river trail or anything else).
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
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!hit || !(hit === e || e.contains(hit))) bad.push(`${name}: covered by ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.getAttribute("class") ?? "").split(" ")[0]}` : "nothing"}`);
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
    const before = Number(await page.getByTestId("river-trail").getAttribute("data-done"));
    await solve(page, ways[i % ways.length]!, ex);
    // the raft floats one bend downstream for the solved item
    if (i < BAND - 1) await expect(page.getByTestId("river-trail")).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
    await nextExercise(page, ex.id);
  }
  return modes;
}

test("a whole round from the tutorial by tap: pointing hand, the raft moves a bend per item, roll call last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/riverbank-homes");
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
  await expect(page.getByTestId("river-trail")).toHaveAttribute("data-done", "0");
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  const modes = await playRound(page, ["tap"], desk ? "round" : undefined);
  expect(modes[0]).toBe("home");
  expect(modes.at(-1)).toBe("roll");
  expect(modes.slice(0, -1)).not.toContain("roll");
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
  await expect(page.getByRole("heading", { name: "Riverbank Helper" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("riverbank-helper");
  expect(stored.progress.levels["riverbank-homes"]).toBe(1);
  if (desk) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${REVIEW}/reward-${vp.name}.png` });
    }
  }
  expect(errors).toEqual([]);
});

test("a whole round with drag where there is something to carry (level 6 start: sort and families by drag, the rest by tap)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 5);
  await page.goto("/play/riverbank-homes");
  await enter(page);
  const modes = await playRound(page, ["drag"]);
  expect(modes[0]).toBe("sort");
  expect(modes.at(-1)).toBe("roll");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(6);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 8 start: families of three, plant with four, roll call to seven)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 7);
  await page.goto("/play/riverbank-homes");
  await enter(page);
  const modes = await playRound(page, ["keyboard"]);
  expect(modes.at(-1)).toBe("roll");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(6);
  expect(errors).toEqual([]);
});

test("first miss brings Hoot's diagnosed hint, second miss models the answer, in every inner game", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  const cases: [number, Mode][] = [[1, "home"], [6, "homes"], [3, "grown"], [7, "families"], [2, "snack"], [7, "plant"], [6, "awake"], [6, "sort"], [4, "kind"], [7, "roll"]];
  for (const [level, mode] of cases) {
    const ex = await startAt(page, level, mode, mode === "grown" ? isChanger : () => true);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-testid="speech-bubble"], .helper-bubble').first()).toBeVisible();
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${mode}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") {
      const a = ex.answer;
      await expect(page.locator(sel("choice", a.options.filter((o) => o.id !== a.correct)[0]!.id))).toHaveClass(/is-out/);
    }
    if (MATCH.includes(mode)) await expect(page.getByTestId("toy").first()).toBeVisible(); // wrong ones came back
    if (mode === "roll") await expect(page.locator('[data-testid="baby"][data-counted="true"]')).toHaveCount(0); // counting starts again
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/model-${mode}.png` });
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("gentle explorer: tapping a picture picks it (and says it) without checking; Ready checks; a match place gives its last animal back", async ({ page }) => {
  test.setTimeout(180_000);
  const ex = await startAt(page, 4, "kind");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const wrong = ex.answer.options.find((o) => o.id !== (ex.answer as { correct: string }).correct)!.id;
  await press(page, sel("choice", wrong));
  await expect(page.locator(sel("choice", wrong))).toHaveAttribute("aria-pressed", "true");
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
  await press(page, sel("choice", ex.answer.correct));
  await expect(page.locator(sel("choice", wrong))).toHaveAttribute("aria-pressed", "false");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, ex.id);
  const m = await startAt(page, 6, "homes");
  if (m.answer.kind !== "match") throw new Error("match");
  const it = m.answer.items[0]!;
  await press(page, sel("toy", it.id));
  await press(page, sel("place", m.answer.pairs[it.id]!));
  await expect(page.locator(sel("posted", it.id))).toBeVisible();
  await press(page, sel("place", m.answer.pairs[it.id]!));
  await expect(page.locator(sel("toy", it.id))).toBeVisible();
});

test("keyboard after a miss: focus leaves the greyed-out answer and lands on one that still works; Enter works on the model", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(180_000);
  const ex = await startAt(page, 2, "snack");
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

// Every inner game at every viewport: on screen and pressable at the start, while Hoot explains a first miss, after
// it, and with the worked model after a second miss (kinds with three or more answers).
const SWEEP: { level: number; mode: Mode; model: boolean }[] = [
  { level: 0, mode: "home", model: false }, { level: 1, mode: "home", model: true }, { level: 6, mode: "homes", model: true }, { level: 3, mode: "grown", model: true },
  { level: 7, mode: "families", model: true }, { level: 2, mode: "snack", model: true }, { level: 7, mode: "plant", model: true }, { level: 6, mode: "awake", model: true },
  { level: 6, mode: "sort", model: true }, { level: 4, mode: "kind", model: true }, { level: 7, mode: "roll", model: true },
];
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper, after it and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    for (const c of SWEEP) {
      const tag = `${vp.name} L${c.level} ${c.mode}`;
      const ex = await startAt(page, c.level, c.mode);
      await page.waitForTimeout(500);
      await noOverflow(page, `${tag} start`);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-l${c.level}-${c.mode}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      if (vp.name === "863x360" || vp.name === "390x844") await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-helper-${c.mode}.png` });
      await ready(page);
      expect.soft(await unreachableControls(page), `${tag} after the hint`).toEqual([]);
      if (!c.model) continue;
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-model-${c.mode}.png` });
    }
  });
}
