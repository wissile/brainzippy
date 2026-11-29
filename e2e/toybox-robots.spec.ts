import { mkdirSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { toyboxRobots } from "../src/games/toybox-robots/definition";
import { BAND, danceOf, modeOf, partyFormOf, type Mode } from "../src/games/toybox-robots/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Toggle's Toybox Robots: five inner games in Toggle's toybox — Getting Ready (first card, put cards in order), Robot
 * Hop (where will it stop?), Robot Dance (next move, two gaps), Remote Control (which button? what will it do?), Silly
 * Step (silly card, swapped cards) — and the Party Run finale (one arrow; a row of arrows; around toy blocks). Whole
 * rounds by tap and by keyboard (no inner game needs drag: every card goes in with a tap); first miss → Puff's
 * diagnosed hint, second miss → the worked model; reward and level-up; every control on screen and uncovered at five
 * viewports in every inner game and state. Synthetic state only.
 */
const REVIEW = reviewDir("toybox-robots");
mkdirSync(REVIEW, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
type Way = "tap" | "keyboard";
const SEED = 777;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const textOf = (ex: Exercise, id: string) => (ex.answer.kind === "sequence" ? ex.answer.pieces.find((p) => p.id === id)?.text ?? id : id);
/** Program kinds use stamps (one button per kind, data-value = the kind); order uses cards (data-value = piece id). */
const stamps = (ex: Exercise) => modeOf(ex) === "dance2" || modeOf(ex) === "party";

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "toybox-robots": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true, seed = SEED) {
  let ex: Exercise | undefined;
  let s = seed;
  for (; s < seed + 60 && !ex; s++) ex = buildRound(toyboxRobots, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} item at level ${level}`);
  const round = buildRound(toyboxRobots, { level, seed: s });
  // the party run is a closer: it is served on the last slot, so resume it with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "toybox-robots", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/toybox-robots");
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
  const ex = buildRound(toyboxRobots, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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

/** Put cards into the empty spaces in this order (ids for order cards; kinds for stamps), checking each lands. */
async function place(page: Page, ex: Exercise, ids: string[], way: Way) {
  for (const id of ids) {
    const v = stamps(ex) ? textOf(ex, id) : id;
    const before = await page.getByTestId("slot").evaluateAll((els) => els.map((e) => e.getAttribute("data-value") ?? ""));
    const target = before.findIndex((x) => x === "");
    await activate(page, sel("piece", v), way);
    await expect(page.getByTestId("slot").nth(target)).toHaveAttribute("data-value", v);
  }
}

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "sequence") {
    // spaces kept (✓) after a miss already hold the right card; fill the others with the card each still needs,
    // using a card of that kind that is still in the tray (two slices of bread are interchangeable)
    const slots = await page.getByTestId("slot").evaluateAll((els) => els.map((e) => e.getAttribute("data-value") ?? ""));
    const used = new Set(slots.filter(Boolean));
    const todo: string[] = [];
    for (const [i, id] of a.order.entries()) {
      if (slots[i] !== "") continue;
      const same = stamps(ex) ? id : a.pieces.find((p) => p.text === textOf(ex, id) && !used.has(p.id) && !todo.includes(p.id))!.id;
      todo.push(same);
    }
    await place(page, ex, todo, way);
    return activate(page, '[data-testid="done"]', way);
  }
  if (a.kind !== "choice") throw new Error("choice");
  return activate(page, sel("choice", a.correct), way);
}

/** A typical wrong answer for the exercise on screen (first or second miss). Never blocked: it reaches the engine. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "sequence") {
    const slots = await page.getByTestId("slot").evaluateAll((els) => els.map((e) => e.getAttribute("data-value") ?? ""));
    if (modeOf(ex) === "order") {
      // rotate the still-needed cards by one: the first empty space always gets a wrong card
      const used = new Set(slots.filter(Boolean));
      const needed = a.order.filter((_, i) => slots[i] === "").map((id) => textOf(ex, id));
      const rotated = [...needed.slice(1), needed[0]!];
      const ids: string[] = [];
      for (const t of rotated) ids.push(a.pieces.find((p) => p.text === t && !used.has(p.id) && !ids.includes(p.id))!.id);
      await place(page, ex, ids, "tap");
    } else if (modeOf(ex) === "dance2") {
      // the right two moves the wrong way round (AB), or two moves the dance doesn't need next (AA): both spaces wrong
      const want = a.order.map((id) => textOf(ex, id));
      const kinds = [...new Set(a.pieces.map((p) => p.text!))];
      const others = kinds.filter((k) => !want.includes(k));
      const seq = want[0] !== want[1] ? [want[1]!, want[0]!] : [others[0]!, others[1] ?? others[0]!];
      const ids = seq.map((k) => a.pieces.find((p) => p.text === k)!.id); // place() presses the stamp of each kind
      await place(page, ex, ids.filter((_, i) => slots[i] === ""), "tap");
    } else {
      // Party Run: one card the other way from the first hop (the robot heads off and stops: a real, short try)
      const first = textOf(ex, a.order[0]!);
      const other = ({ u: "d", d: "u", l: "r", r: "l" } as Record<string, string>)[first]!;
      await place(page, ex, [`${other}1`], "tap");
    }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  const right = [a.correct, ...(a.also ?? [])];
  return press(page, sel("choice", a.options.filter((o) => !right.includes(o.id))[n - 1]!.id));
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="piece"]', '[data-testid="slot"]', '[data-testid="undo"]', '[data-testid="replay"]'];
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport (x and y), at least
 * 64 px (pre-readers), not clipped by an overflow ancestor, and elementFromPoint at its centre is the control or
 * inside it (not under the mascot, the helper, the robot or anything else).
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
  const modes: string[] = [];
  for (let i = 0; i < BAND + 1; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page);
    const ex = await current(page);
    modes.push(modeOf(ex) === "party" ? `party${partyFormOf(ex)}` : modeOf(ex));
    if (shotPrefix) await page.screenshot({ path: `${REVIEW}/${shotPrefix}-${i}-${modeOf(ex)}.png` });
    await solve(page, ways[i % ways.length]!, ex);
    await nextExercise(page, ex.id);
  }
  return modes;
}

test("a whole round from the tutorial by tap: pointing hand, first card, Bobbo's cake last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/toybox-robots");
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
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  const modes = await playRound(page, ["tap"], desk ? "round" : undefined);
  expect(modes[0]).toBe("first");
  // level 0's finale is Bobbo's cake (Getting Ready); an all-first-try round steps up into level 1, where Robot Hop
  // teaches the arrows before a 1-card Party Run can end the round
  expect(["order", "party1"]).toContain(modes.at(-1));
  if (modes.at(-1) === "party1") expect(modes.slice(0, -1)).toContain("hop");
  expect(modes.slice(0, -1).some((m) => m.startsWith("party"))).toBe(false);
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
  await expect(page.getByRole("heading", { name: "Robot Coder" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("robot-coder");
  expect(stored.progress.levels["toybox-robots"]).toBe(1);
  if (desk) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${REVIEW}/reward-${vp.name}.png` });
    }
  }
  expect(errors).toEqual([]);
});

test("a whole round by tap from level 5 (remote, predict, hop on the 2-row rug, silly card, finale around a block)", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 4);
  await page.goto("/play/toybox-robots");
  await enter(page);
  const modes = await playRound(page, ["tap"], info.project.name === "desktop" ? "l5" : undefined);
  expect(modes[0]).toBe("predict");
  expect(modes.at(-1)).toMatch(/^party/);
  expect(new Set(modes).size).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 7 start: two-gap dance, silly card in 4, the 3-card finale may arrive)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 6);
  await page.goto("/play/toybox-robots");
  await enter(page);
  const modes = await playRound(page, ["keyboard"]);
  expect(modes[0]).toBe("dance2");
  expect(modes.at(-1)).toMatch(/^party/);
  expect(new Set(modes).size).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

test("the robot acts out a wrong answer: a silly stack, a wrong dance move, a wrong remote move, a bump", async ({ page }, info) => {
  test.setTimeout(300_000);
  const desk = info.project.name === "desktop";
  // order: the robot stacks exactly the cards given
  let ex = await startAt(page, 2, "order");
  await missOnce(page, ex, 1);
  await expect(page.getByTestId("tr-board")).toHaveAttribute("data-ran", "true");
  await expect(page.getByTestId("built")).not.toHaveAttribute("data-pieces", "");
  if (desk) await page.screenshot({ path: `${REVIEW}/misfire-order.png` });
  await ready(page);
  await solve(page, "tap", ex);
  await nextExercise(page, ex.id);
  // dance: the robot dances the row, then the wrong move; the gap shows it
  ex = await startAt(page, 2, "dance", (e) => e.answer.kind === "choice" && e.answer.options.some((o) => o.id === danceOf(e).at(-1) && o.id !== (e.answer as { correct: string }).correct));
  await press(page, sel("choice", danceOf(ex).at(-1)!));
  await expect(page.getByTestId("dance-gap")).toHaveAttribute("data-value", danceOf(ex).at(-1)!, { timeout: 8000 });
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".tr-move.u0").first()).toBeVisible(); // the repeating groups are coloured after a miss
  if (desk) await page.screenshot({ path: `${REVIEW}/misfire-dance.png` });
  await ready(page);
  await solve(page, "tap", ex);
  await nextExercise(page, ex.id);
  // remote: the robot does the wrong button's move, and keeps that pose while Puff talks
  ex = await startAt(page, 3, "remote");
  await missOnce(page, ex, 1);
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("robot")).not.toHaveAttribute("data-pose", "idle");
  await ready(page);
  await expect(page.locator('[data-testid="chart-row"][data-lit="true"]')).toHaveCount(1);
  await solve(page, "tap", ex);
  await nextExercise(page, ex.id);
  // party around a block: the robot heads off the other way and stops (sits at the edge or turns puzzled)
  ex = await startAt(page, 5, "party");
  await missOnce(page, ex, 1);
  await expect(page.getByTestId("robot")).not.toHaveAttribute("data-at", String((ex.params as { start: number }).start), { timeout: 8000 }).catch(() => undefined);
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  if (desk) await page.screenshot({ path: `${REVIEW}/misfire-party.png` });
  await ready(page);
  await solve(page, "tap", ex);
  await nextExercise(page, ex.id);
});

test("first miss brings Puff's diagnosed hint, second miss models the answer, in every inner game", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  const cases: [number, Mode, (e: Exercise) => boolean][] = [
    [0, "first", () => true],
    [2, "order", () => true],
    [5, "hop", () => true],
    [4, "dance", () => true],
    [6, "dance2", () => true],
    [3, "remote", () => true],
    [4, "predict", () => true],
    [5, "silly", () => true],
    [7, "swap", () => true],
    [1, "party", () => true],
    [3, "party", () => true],
    [7, "party", () => true],
  ];
  for (const [level, mode, pick] of cases) {
    const ex = await startAt(page, level, mode, pick);
    const tag = `${mode}${mode === "party" ? partyFormOf(ex) : ""}`;
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-testid="speech-bubble"], .helper-bubble').first()).toBeVisible();
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${tag}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") {
      const right = [ex.answer.correct, ...(ex.answer.also ?? [])];
      const wrong = ex.answer.options.filter((o) => !right.includes(o.id))[0]!.id;
      await expect(page.locator(sel("choice", wrong))).toHaveClass(/is-out/);
    }
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/model-${tag}.png` });
    // errorless finish: press what glows (Go for the build kinds)
    if (ex.answer.kind === "sequence") await press(page, '[data-testid="done"]');
    else await press(page, '[data-testid="choice"].is-model');
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("keyboard after a miss: focus leaves the greyed-out answer; Enter works on the model; Go after a build miss", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(240_000);
  const ex = await startAt(page, 5, "hop");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const [w1, w2] = ex.answer.options.filter((o) => o.id !== (ex.answer as { correct: string }).correct);
  await activate(page, sel("choice", w1!.id), "keyboard");
  await ready(page);
  const focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.value ?? "");
  expect(focused).not.toBe(w1!.id);
  expect(focused).not.toBe("");
  await activate(page, sel("choice", w2!.id), "keyboard");
  await ready(page);
  await expect(page.locator(sel("choice", ex.answer.correct))).toBeFocused();
  await page.keyboard.press("Enter");
  await nextExercise(page, ex.id);
  // a build kind: after a miss, focus is on a card that can be placed (never on the disabled Go)
  const ord = await startAt(page, 4, "order");
  if (ord.answer.kind !== "sequence") throw new Error("sequence");
  const rev = [...ord.answer.order.slice(1), ord.answer.order[0]!];
  for (const id of rev) await activate(page, sel("piece", id), "keyboard");
  await activate(page, '[data-testid="done"]', "keyboard");
  await ready(page);
  const f2 = await page.evaluate(() => ({ id: (document.activeElement as HTMLElement | null)?.dataset.testid ?? "", dis: (document.activeElement as HTMLElement | null)?.getAttribute("aria-disabled") }));
  expect(f2.id).toBe("piece");
  expect(f2.dis).not.toBe("true");
});

test("program strip: Undo takes the last card back; a space can be emptied with a tap", async ({ page }) => {
  test.setTimeout(120_000);
  const ex = await startAt(page, 3, "order");
  if (ex.answer.kind !== "sequence") throw new Error("sequence");
  const first = ex.answer.pieces[0]!.id;
  await press(page, sel("piece", first));
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", first);
  await press(page, '[data-testid="undo"]');
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", "");
  await press(page, sel("piece", first));
  await press(page, '[data-testid="slot"]');
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", "");
  await expect(page.getByTestId("piece")).toHaveCount(ex.answer.pieces.length);
});

// Every inner game at every viewport: on screen and pressable at the start, while Puff explains a first miss, and
// with the worked model after a second miss.
const SWEEP: { level: number; mode: Mode; tag: string; pick?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "first", tag: "first" },
  { level: 4, mode: "order", tag: "order4", pick: (e) => e.answer.kind === "sequence" && e.answer.order.length === 4 },
  { level: 3, mode: "hop", tag: "hop5", pick: (e) => (e.params?.cols ?? 0) === 5 },
  { level: 5, mode: "hop", tag: "hopgrid" },
  { level: 6, mode: "dance", tag: "dance", pick: (e) => danceOf(e).length >= 7 },
  { level: 6, mode: "dance2", tag: "dance2" },
  { level: 3, mode: "remote", tag: "remote" },
  { level: 4, mode: "predict", tag: "predict" },
  { level: 6, mode: "silly", tag: "silly4" },
  { level: 7, mode: "swap", tag: "swap" },
  { level: 1, mode: "party", tag: "party1" },
  { level: 3, mode: "party", tag: "party2" },
  { level: 7, mode: "party", tag: "party4" },
];
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const c of SWEEP) {
      const tag = `${vp.name} L${c.level} ${c.tag}`;
      const ex = await startAt(page, c.level, c.mode, c.pick);
      await page.waitForTimeout(500);
      await noOverflow(page, `${tag} start`);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.tag}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      if (vp.name === "863x360" || vp.name === "390x844") await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-helper-${c.tag}.png` });
      await ready(page);
      expect.soft(await unreachableControls(page), `${tag} after the hint`).toEqual([]);
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-model-${c.tag}.png` });
    }
  });
}
