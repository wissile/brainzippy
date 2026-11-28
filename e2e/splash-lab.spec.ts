import { mkdirSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { splashLab } from "../src/games/splash-lab/definition";
import { BAND, THINGS, WATERPROOF, guessThing, hatOf, modeOf, type Mode } from "../src/games/splash-lab/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Dabble's Splash Lab: four inner games around one test tank — Sink or Float (guess, spot, sort into tubs), Push the
 * Boat (race, flag), Rain Hat Shop (one hat, tap all hats), Sunny Ice Pops (sun or shade, melt order) — and the Parade
 * Check finale. Whole rounds by tap, drag and keyboard; first miss → Gloop's diagnosed hint (and the test result stays
 * on screen), second miss → the worked model; reward and level-up; every control on screen and uncovered at five
 * viewports in every inner game and state. Synthetic state only.
 */
const REVIEW = reviewDir("splash-lab");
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
const SEED = 777;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const isTouch = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "splash-lab": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true, seed = SEED) {
  let ex: Exercise | undefined;
  let s = seed;
  for (; s < seed + 40 && !ex; s++) ex = buildRound(splashLab, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} item at level ${level}`);
  const round = buildRound(splashLab, { level, seed: s });
  // the parade is a closer: it is served on the last slot, so resume it with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "splash-lab", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/splash-lab");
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
  const ex = buildRound(splashLab, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
  switch (modeOf(ex)) {
    case "tubs": {
      if (a.kind !== "match") throw new Error("match");
      for (const it of a.items) {
        const tub = sel("tub", a.pairs[it.id]!);
        if (way === "drag") await dragTo(page, sel("toy", it.id), tub);
        else if (way === "tap") {
          await press(page, sel("toy", it.id));
          await expect(page.locator(sel("toy", it.id))).toHaveAttribute("aria-pressed", "true");
          await press(page, tub);
        } else {
          await activate(page, sel("toy", it.id), "keyboard");
          await expect(page.getByTestId("tub").first()).toBeFocused();
          await activate(page, tub, "keyboard");
        }
        await expect(page.locator(sel("posted", it.id))).toBeVisible();
      }
      return activate(page, '[data-testid="done"]', one);
    }
    case "hats": {
      if (a.kind !== "set") throw new Error("set");
      for (const id of a.correct) {
        await activate(page, sel("choice", id), one);
        await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
      }
      return activate(page, '[data-testid="done"]', one);
    }
    case "melt": {
      if (a.kind !== "sequence") throw new Error("sequence");
      for (const [i, id] of a.order.entries()) {
        await activate(page, sel("piece", id), one);
        await expect(page.getByTestId("slot").nth(i)).toHaveAttribute("data-value", id);
      }
      return activate(page, '[data-testid="done"]', one);
    }
    default:
      if (a.kind !== "choice") throw new Error("choice");
      return activate(page, sel("choice", a.correct), one);
  }
}

/** A typical wrong answer for the exercise on screen (first or second miss). Never blocked: it reaches the engine. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "tubs": {
      if (a.kind !== "match") throw new Error("match");
      for (const it of a.items) {
        if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; // a right one kept from the first miss
        await press(page, sel("toy", it.id));
        await press(page, sel("tub", a.pairs[it.id] === "float" ? "sink" : "float"));
      }
      return press(page, '[data-testid="done"]');
    }
    case "hats": {
      if (a.kind !== "set") throw new Error("set");
      const wrong = a.options.filter((o) => !WATERPROOF[hatOf(o.art)]);
      for (const o of wrong) {
        const loc = page.locator(sel("choice", o.id));
        if ((await loc.getAttribute("aria-disabled")) === "true") continue;
        await press(page, sel("choice", o.id));
        break;
      }
      return press(page, '[data-testid="done"]');
    }
    case "melt": {
      if (a.kind !== "sequence") throw new Error("sequence");
      for (const id of [...a.order].reverse()) if ((await page.locator(sel("piece", id)).count()) > 0) await press(page, sel("piece", id));
      return press(page, '[data-testid="done"]');
    }
    default:
      if (a.kind !== "choice") throw new Error("choice");
      return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
  }
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="toy"]', '[data-testid="tub"]', '[data-testid="piece"]', '[data-testid="slot"]', '[data-testid="undo"]', '[data-testid="replay"]'];
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport (x and y), at least
 * 64 px (pre-readers), not clipped by an overflow ancestor, and elementFromPoint at its centre is the control or
 * inside it (not under the mascot, the helper or anything else).
 */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate((sels) => {
    const bad: string[] = [];
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const name = `${s}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
        const min = s.includes("replay") ? 43.5 : 63.5;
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
        if (!hit || !(hit === e || e.contains(hit))) bad.push(`${name}: covered by ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.className).split(" ")[0]}` : "nothing"}`);
      }
    return bad;
  }, CONTROLS);
}
async function noOverflow(page: Page, tag = "") {
  const vp = page.viewportSize()!;
  const over = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  expect(over.w, `${tag} page width`).toBeLessThanOrEqual(vp.width + 1);
  expect(over.h, `${tag} page height`).toBeLessThanOrEqual(vp.height + 1);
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
    await solve(page, ways[i % ways.length]!, ex);
    await nextExercise(page, ex.id);
  }
  return modes;
}

test("a whole round from the tutorial by tap: pointing hand, guess and test, finale last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/splash-lab");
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
  await expect(page.getByTestId("tank-thing")).toHaveAttribute("data-at", "hover");
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  const modes = await playRound(page, ["tap"], desk ? "round" : undefined);
  expect(modes[0]).toBe("guess");
  expect(modes.at(-1)).toBe("parade");
  expect(modes.slice(0, -1)).not.toContain("parade");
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
  await expect(page.getByRole("heading", { name: "Splash Scientist" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("splash-scientist");
  expect(stored.progress.levels["splash-lab"]).toBe(1);
  if (desk) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${REVIEW}/reward-${vp.name}.png` });
    }
  }
  expect(errors).toEqual([]);
});

test("a whole round with drag where there is something to carry (level 5 start: tubs by drag, the rest by tap)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 4);
  await page.goto("/play/splash-lab");
  await enter(page);
  const modes = await playRound(page, ["drag"]);
  expect(modes[0]).toBe("tubs");
  expect(modes.at(-1)).toBe("parade");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 7 start: three pushes, frozen longer, four things in the tubs)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 6);
  await page.goto("/play/splash-lab");
  await enter(page);
  const modes = await playRound(page, ["keyboard"]);
  expect(modes.at(-1)).toBe("parade");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

test("a wrong guess is tested anyway: the thing drops in and does what it really does, then Gloop's hint", async ({ page }, info) => {
  test.setTimeout(240_000);
  const desk = info.project.name === "desktop";
  for (const lv of [0, 2]) {
    const ex = await startAt(page, lv, "guess", (e) => lv === 0 || THINGS[guessThing(e)].size !== "medium");
    const truth = THINGS[guessThing(ex)].floats ? "float" : "sink";
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("tank-thing")).toHaveAttribute("data-at", truth);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-guess-l${lv}.png` });
    await ready(page);
    await expect(page.getByTestId("tank-thing")).toHaveAttribute("data-at", truth); // the result stays on screen
    await expect(page.locator(sel("choice", truth === "float" ? "sink" : "float"))).toHaveClass(/is-out/);
    await press(page, sel("choice", truth));
    await nextExercise(page, ex.id);
  }
});

test("first miss brings Gloop's diagnosed hint, second miss models the answer, in every inner game", async ({ page }, info) => {
  test.setTimeout(480_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  const three = (e: Exercise) => e.answer.kind !== "choice" || e.answer.options.length >= 3;
  const cases: [number, Mode][] = [[5, "spot"], [4, "tubs"], [6, "flag"], [3, "hat"], [5, "hats"], [5, "melt"], [7, "parade"]];
  for (const [level, mode] of cases) {
    const ex = await startAt(page, level, mode, three);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-testid="speech-bubble"], .helper-bubble').first()).toBeVisible();
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${mode}.png` });
    await ready(page);
    if (ex.answer.kind === "choice" && mode !== "hats") {
      const wrong = ex.answer.options.filter((o) => o.id !== (ex.answer as { correct: string }).correct)[0]!.id;
      await expect(page.locator(sel("choice", wrong))).toHaveClass(/is-out/);
    }
    if (mode === "tubs") await expect(page.getByTestId("toy").first()).toBeVisible(); // wrong ones came back
    if (mode === "flag") await expect(page.getByTestId("boat")).not.toHaveAttribute("data-x", "22"); // the boat stays where the push sent it
    if (mode === "hat") await expect(page.getByTestId("worn-hat")).toBeVisible();
    if (mode === "parade") await expect(page.getByTestId("launched")).toBeVisible();
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/model-${mode}.png` });
    // errorless finish: press what glows (Ready for the build-up kinds)
    if (mode === "tubs" || mode === "hats" || mode === "melt") await press(page, '[data-testid="done"]');
    else await press(page, '[data-testid="choice"].is-model');
    await nextExercise(page, ex.id);
  }
  // one-pick kinds with two options: the first miss greys the wrong pick and shows the test; the right one is left
  for (const [level, mode] of [[1, "race"], [3, "sun"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    if (mode === "race") await expect(page.getByTestId("sl-board")).toHaveAttribute("data-raced", "true");
    if (mode === "sun") await expect(page.locator('[data-testid="pop"][data-step="puddle"]')).toBeVisible();
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${mode}.png` });
    await ready(page);
    await solve(page, "tap", ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("keyboard after a miss: focus leaves the greyed-out answer and lands on one that still works; Enter works on the model", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(180_000);
  const ex = await startAt(page, 3, "hat", (e) => e.answer.kind === "choice" && e.answer.options.length === 3);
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

test("melt order: Undo takes the last picture back", async ({ page }) => {
  test.setTimeout(120_000);
  const ex = await startAt(page, 5, "melt");
  if (ex.answer.kind !== "sequence") throw new Error("sequence");
  await press(page, sel("piece", ex.answer.pieces[0]!.id));
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", ex.answer.pieces[0]!.id);
  await press(page, '[data-testid="undo"]');
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", "");
  await expect(page.getByTestId("piece")).toHaveCount(3);
});

// Every inner game at every viewport: on screen and pressable at the start, while Gloop explains a first miss, and
// with the worked model after a second miss (kinds with three or more answers).
const SWEEP: { level: number; mode: Mode; model: boolean }[] = [
  { level: 0, mode: "guess", model: false }, { level: 5, mode: "spot", model: true }, { level: 6, mode: "tubs", model: true }, { level: 1, mode: "race", model: false },
  { level: 6, mode: "flag", model: true }, { level: 3, mode: "hat", model: true }, { level: 5, mode: "hats", model: true }, { level: 3, mode: "sun", model: false },
  { level: 5, mode: "melt", model: true }, { level: 7, mode: "parade", model: true },
];
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    const three = (e: Exercise) => e.answer.kind !== "choice" || e.answer.options.length >= 3;
    for (const c of SWEEP) {
      const tag = `${vp.name} L${c.level} ${c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.model ? three : () => true);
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
