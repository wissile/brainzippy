import { mkdirSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { wonderFair } from "../src/games/wonder-fair/definition";
import { BAND, STALL_OF, formOf, type Form } from "../src/games/wonder-fair/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Dabble's Wonder Fair: five stalls and a Golden Ticket — Ramp Racers (push, ramp, mass, needs), Drum & String Stall
 * (vibrate, source, pitch, chimes), Shadow Theatre (shadow, side, screens), Ice-Lolly Freezer (undo, sort, refreeze),
 * Magnet Fishing (magnet, fishing) and the Golden Ticket finale. Whole rounds by tap, keyboard and drag; first miss →
 * Rumble's diagnosed hint, second miss → the worked test; reward and level-up; every control on screen and uncovered
 * at five viewports in every stall and state. Synthetic state only.
 */
const REVIEW = reviewDir("wonder-fair");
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
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-6-8", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "wonder-fair": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `form` (resume snapshot, fixed seed). */
const ANY = () => true;
async function startAt(page: Page, level: number, form: Form, pick: (e: Exercise) => boolean = ANY, seed = SEED): Promise<Exercise> {
  let ex: Exercise | undefined;
  let s = seed;
  let round = buildRound(wonderFair, { level, seed: s });
  for (; s < seed + 40; s++) {
    round = buildRound(wonderFair, { level, seed: s });
    ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
    if (ex) break;
  }
  if (!ex && pick !== ANY) return startAt(page, level, form, ANY, seed); // e.g. two-lane levels have no 3-option item
  if (!ex) throw new Error(`no ${form} item at level ${level}`);
  // the ticket is a closer: it is served on the last slot, so resume it with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "wonder-fair", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/wonder-fair");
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
  const ex = buildRound(wonderFair, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
  const a = ex.answer;
  const pressWay: Way = way === "drag" ? "tap" : way;
  if (a.kind === "sequence") {
    for (const [i, id] of a.order.entries()) {
      if (way === "drag") await dragTo(page, sel("piece", id), `[data-testid="slot"] >> nth=${i}`);
      else await activate(page, sel("piece", id), way);
      await expect(page.getByTestId("slot").nth(i)).toHaveAttribute("data-value", id);
    }
    return activate(page, '[data-testid="done"]', pressWay);
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      const bin = sel("bin", a.pairs[it.id]!);
      if (way === "drag") await dragTo(page, sel("card", it.id), bin);
      else if (way === "tap") {
        await press(page, sel("card", it.id));
        await expect(page.locator(sel("card", it.id))).toHaveAttribute("aria-pressed", "true");
        await press(page, bin);
      } else {
        await activate(page, sel("card", it.id), "keyboard");
        await expect(page.getByTestId("bin").first()).toBeFocused();
        await activate(page, bin, "keyboard");
      }
      await expect(page.locator(sel("placed", it.id))).toBeVisible();
    }
    return activate(page, '[data-testid="done"]', pressWay);
  }
  if (a.kind === "set") {
    for (const id of a.correct) {
      await activate(page, sel("choice", id), pressWay);
      await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
    }
    return activate(page, '[data-testid="done"]', pressWay);
  }
  if (a.kind !== "choice") throw new Error("choice");
  return activate(page, sel("choice", a.correct), pressWay);
}

/** A typical wrong answer for the exercise on screen (first or second miss). Never blocked: it reaches the engine. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "sequence") {
    // shortest first (the reverse-order mistake); on the second miss the free pieces again go shortest first
    for (const id of [...a.order].reverse()) if ((await page.locator(sel("piece", id)).count()) > 0) await press(page, sel("piece", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("card", it.id)).count()) === 0) continue; // a right card kept from the first miss
      await press(page, sel("card", it.id));
      await press(page, sel("bin", a.targets.find((t) => t.id !== a.pairs[it.id])!.id));
    }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    const wrong = a.options.filter((o) => !a.correct.includes(o.id)).map((o) => o.id)[n - 1]!;
    await press(page, sel("choice", wrong));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="card"]', '[data-testid="bin"]', '[data-testid="piece"]', '[data-testid="slot"]', '[data-testid="undo"]', '[data-testid="replay"]'];
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport (x and y), at least
 * 64 px (under-7s), not clipped by an overflow ancestor, and elementFromPoint at its centre is the control or inside it.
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
  const forms: Form[] = [];
  for (let i = 0; i < BAND; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page);
    const ex = await current(page);
    forms.push(formOf(ex));
    if (shotPrefix) await page.screenshot({ path: `${REVIEW}/${shotPrefix}-${i}-${formOf(ex)}.png` });
    await solve(page, ways[i % ways.length]!, ex);
    await nextExercise(page, ex.id);
  }
  return forms;
}

test("a whole round from the tutorial (tap): pointing hand, the test runs, ticket last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/wonder-fair");
  await press(page, '[data-testid="story-begin"]');
  if (desk) {
    for (let b = 0; b < 4; b++) {
      await page.locator(`[data-testid="story"][data-beat="${b}"]`).waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(1100);
      await page.screenshot({ path: `${REVIEW}/story-${b}.png` });
    }
  }
  // the story may end by itself while we press Skip: a short timeout, never a hang on a detached button
  await page.getByTestId("story-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await ready(page);
  const first = await current(page);
  expect(first.tutorial).toBe(true);
  // two lanes on the board, plus "The same" in the tray (a third answer, never right)
  await expect(page.locator(".wf-lane")).toHaveCount(2);
  await expect(page.getByTestId("choice")).toHaveCount(3);
  await expect(page.locator('[data-testid="choice"][data-value="same"]')).toBeVisible();
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  // the test runs after the right answer: the board shows its result
  await solve(page, "tap", first);
  await expect(page.getByTestId("wf-board")).toHaveAttribute("data-tested", "true");
  if (desk) { await page.waitForTimeout(1500); await page.screenshot({ path: `${REVIEW}/tutorial-tested.png` }); }
  await nextExercise(page, first.id);
  const forms = await playRound(page, ["tap", "keyboard"], desk ? "round" : undefined);
  expect(forms.at(-1)).toBe("ticket");
  expect(forms.slice(0, -1)).not.toContain("ticket");
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  if (desk) {
    for (let b = 0; b < 3; b++) {
      await page.locator(`[data-testid="outro"][data-beat="${b}"]`).waitFor({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${REVIEW}/outro-${b}.png` });
    }
  }
  await page.getByTestId("outro-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Golden Ticket" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("golden-ticket");
  expect(stored.progress.levels["wonder-fair"]).toBe(1);
  if (desk) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${REVIEW}/reward-${vp.name}.png` });
    }
  }
  expect(errors).toEqual([]);
});

test("a whole round by tap and tap-tap (level 5 start: freezer sorting, shadow sides, magnets)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 4);
  await page.goto("/play/wonder-fair");
  await enter(page);
  const forms = await playRound(page, ["tap"]);
  expect(forms.at(-1)).toBe("ticket");
  expect(new Set(forms.map((f) => STALL_OF[f])).size).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 7 start: fishing, chimes, needs)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 6);
  await page.goto("/play/wonder-fair");
  await enter(page);
  const forms = await playRound(page, ["keyboard"]);
  expect(forms.at(-1)).toBe("ticket");
  expect(new Set(forms).size).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
});

test("drag: chimes onto the rack, screens and change cards into their boxes (tap-tap on touch screens); Undo takes a chime back", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const ch = await startAt(page, 6, "chimes");
  if (ch.answer.kind !== "sequence") throw new Error("sequence");
  await press(page, sel("piece", ch.answer.pieces[0]!.id));
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", ch.answer.pieces[0]!.id);
  await press(page, '[data-testid="undo"]');
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", "");
  await solve(page, "drag", ch);
  await nextExercise(page, ch.id);
  for (const [level, form] of [[5, "screens"], [4, "sort"]] as const) {
    const ex = await startAt(page, level, form);
    await solve(page, "drag", ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("first miss brings Rumble's diagnosed hint, second miss runs the worked test, in every stall", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  const three = (e: Exercise) => e.answer.kind !== "choice" || e.answer.options.length >= 3;
  const CASES: [number, Form][] = [[3, "push"], [3, "ramp"], [4, "mass"], [6, "needs"], [5, "vibrate"], [3, "pitch"], [6, "chimes"], [2, "shadow"], [4, "side"], [5, "screens"], [7, "undo"], [4, "sort"], [7, "refreeze"], [5, "magnet"], [6, "fishing"], [5, "ticket"], [1, "source"]];
  for (const [level, form] of CASES) {
    const ex = await startAt(page, level, form, three);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-testid="speech-bubble"], .helper-bubble').first()).toBeVisible();
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${form}.png` });
    await ready(page);
    const twoOptions = ex.answer.kind === "choice" && ex.answer.options.length === 2;
    if (ex.answer.kind === "choice") {
      const correct = ex.answer.correct;
      await expect(page.locator(sel("choice", ex.answer.options.find((o) => o.id !== correct)!.id))).toHaveClass(/is-out/);
    }
    if (twoOptions) {
      // errorless: the only one left is right
      await solve(page, "tap", ex);
      await nextExercise(page, ex.id);
      continue;
    }
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
    if (form !== "ticket") await expect(page.getByTestId("wf-board")).not.toHaveAttribute("data-tested", "false");
    if (desk) { await page.waitForTimeout(1500); await page.screenshot({ path: `${REVIEW}/model-${form}.png` }); }
    if (ex.answer.kind === "choice") await press(page, `[data-testid="choice"].is-model`);
    else await press(page, '[data-testid="done"]');
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("keyboard after a miss: focus leaves the greyed-out card for a live one; Enter works in the worked model", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 5, "magnet");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const a = ex.answer;
  const wrong = a.options.filter((o) => o.id !== a.correct);
  await page.locator(sel("choice", wrong[0]!.id)).focus();
  await page.keyboard.press("Enter");
  await ready(page);
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-disabled"))).toBe("false");
  await page.locator(sel("choice", wrong[1]!.id)).focus();
  await page.keyboard.press("Enter");
  await answering(page);
  await expect(page.locator(".is-model").first()).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains("is-model"))).toBe(true);
  await page.keyboard.press("Enter");
  await nextExercise(page, ex.id);
});

// Every stall at every viewport: on screen and pressable at the start, while Rumble explains a first miss, and with the
// worked model after a second miss.
const SWEEP: { level: number; form: Form }[] = [
  { level: 0, form: "push" }, { level: 3, form: "ramp" }, { level: 6, form: "needs" }, { level: 5, form: "vibrate" }, { level: 1, form: "source" }, { level: 7, form: "pitch" },
  { level: 8, form: "chimes" }, { level: 2, form: "shadow" }, { level: 4, form: "side" }, { level: 8, form: "screens" }, { level: 7, form: "undo" }, { level: 8, form: "sort" },
  { level: 7, form: "refreeze" }, { level: 5, form: "magnet" }, { level: 8, form: "fishing" }, { level: 5, form: "ticket" },
];
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    const three = (e: Exercise) => e.answer.kind !== "choice" || e.answer.options.length >= 3;
    for (const c of SWEEP) {
      const tag = `${vp.name} L${c.level} ${c.form}`;
      const ex = await startAt(page, c.level, c.form, three);
      await page.waitForTimeout(500);
      await noOverflow(page, `${tag} start`);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-l${c.level}-${c.form}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      if (["needs", "screens", "ticket"].includes(c.form)) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-helper-${c.form}.png` });
      await ready(page);
      if (ex.answer.kind === "choice" && ex.answer.options.length === 2) continue;
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      if (["needs", "pitch", "fishing", "ticket", "sort"].includes(c.form)) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-model-${c.form}.png` });
    }
  });
}
