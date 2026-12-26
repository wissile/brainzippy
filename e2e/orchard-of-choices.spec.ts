import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { orchardOfChoices } from "../src/games/orchard-of-choices/definition";
import { BAND, ROW_OPTS, type Row, bumpyAnswer, rowsOf, storyAt } from "../src/games/orchard-of-choices/generator";
import { type Mode, gameOf, growExact, modeOf, simpleExact } from "../src/games/orchard-of-choices/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Budge's Orchard of Choices: story → a whole round by tap (tutorial hand, the plan's checks fill, the Ten-Year Plan
 * last) → outro → sticker + level up; a keyboard-only round (incl. Enter on a focused key types it and never submits);
 * a drag-free world (every control is a button: no drag needed, so the "drag round" is a pointer round with the mouse);
 * first miss → the diagnosed hint (Rumble or Fenn) and the method card, second miss → the worked model; every inner game
 * and mode by tap and keyboard; every control (and the top-bar Back, Music, Sound and replay) on screen, ≥ 44 px,
 * unclipped and uncovered at its centre and four inner points at six viewports, at the start, with the helper, after the
 * first miss and with the model; board text ≥ 12 px; reduced motion; captions while muted. Screenshots in
 * reviewDir("orchard-of-choices").
 */
const REVIEW = reviewDir("orchard-of-choices");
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
type Way = "tap" | "keyboard";
const SEED = 2468;
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const lines = JSON.parse(readFileSync("src/games/orchard-of-choices/voice.json", "utf8")).lines as Record<string, { text: string }>;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("oc-board");
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const hintShown = (page: Page, re: RegExp) => expect(page.locator(".helper-bubble, .prompt-pill, [data-testid='live-caption']").filter({ hasText: re }).first()).toBeAttached({ timeout: 20_000 });
/** CI measures with the fallback font (DejaVu Sans, wider than the self-hosted fonts): layouts must fit both. */
const FALLBACK = '*{font-family:"DejaVu Sans",sans-serif !important}';
const forceFallback = async (page: Page) => {
  await page.addStyleTag({ content: FALLBACK });
  await page.waitForTimeout(150);
};
const modelShown = (page: Page) => expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "orchard-of-choices": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 0) {
  let s = SEED;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(orchardOfChoices, { level, seed: s });
  for (let guard = 0; guard < 150 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(orchardOfChoices, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "orchard-of-choices", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/orchard-of-choices");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(orchardOfChoices, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
    return page.waitForTimeout(80);
  }
  return press(page, selector);
}
/** "463.05", "49.5", "20": what the learner types for a dollars (or baskets) value. */
const valueText = (v: number) => String(Math.round(v * 100) / 100);
async function typeValue(page: Page, v: number, way: Way) {
  if (way === "keyboard") {
    await page.getByTestId("done").focus();
    await page.keyboard.type(valueText(v));
    await expect(page.getByTestId("oc-display")).toContainText(valueText(v));
    return page.keyboard.press("Enter");
  }
  for (const d of valueText(v)) await press(page, sel("key", d));
  await expect(page.getByTestId("oc-display")).toContainText(valueText(v));
  return press(page, '[data-testid="done"]');
}
async function choosePlan(page: Page, ex: Exercise, pairs: Record<string, string>, way: Way) {
  for (const row of rowsOf(ex)) {
    await activate(page, sel("oc-row", row), way);
    await expect(board(page)).toHaveAttribute("data-open", row);
    // a row already locked as right (after a check) keeps its choice
    if ((await page.locator(sel("oc-rowopt", pairs[row]!)).getAttribute("aria-pressed")) === "true") continue;
    await activate(page, sel("oc-rowopt", pairs[row]!), way);
  }
}

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  if (a.kind === "numeric") return typeValue(page, a.value, way);
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), way);
  if (a.kind === "set") {
    for (const id of a.correct) if ((await page.locator(sel("oc-phrase", id)).getAttribute("aria-pressed")) !== "true") await activate(page, sel("oc-phrase", id), way);
    return activate(page, '[data-testid="done"]', way);
  }
  if (a.kind === "match") {
    await choosePlan(page, e, a.pairs, way);
    return activate(page, '[data-testid="done"]', way);
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
/** A wrong answer of the right kind (first or second miss). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeValue(page, a.value + (n === 1 ? 7 : 9), "tap");
  if (a.kind === "choice") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct && free.includes(o.id))[0]!.id));
  }
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="oc-phrase"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const neutral = a.options.map((o) => o.id).find((id) => !a.correct.includes(id) && free.includes(id))!;
    await press(page, sel("oc-phrase", neutral));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    const row = rowsOf(ex)[0]! as Row;
    await activate(page, sel("oc-row", row), "tap");
    const free = await page.locator('[data-testid="oc-rowopt"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = ROW_OPTS[row].map((o) => `${row}.${o}`).find((id) => id !== a.pairs[row] && free.includes(id));
    if (!wrong) throw new Error("no wrong option left");
    await choosePlan(page, ex, { ...a.pairs, [row]: wrong }, "tap");
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="key"]', '[data-testid="oc-phrase"]', '[data-testid="oc-row"]', '[data-testid="oc-rowopt"]', '[data-testid="nav-back"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '[data-testid="replay"]'];
/**
 * Every rendered control is fully on screen, ≥ 44 px, not clipped by an ancestor, and is what elementFromPoint finds
 * at its centre and at four inner points. No option, card, table sheet or panel holds more than its box shows.
 */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate((sels) => {
    const bad: string[] = [];
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const name = `${s}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
        if (Math.min(r.width, r.height) < 43.5) bad.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)} px`);
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { bad.push(`${name}: off screen`); continue; }
        let clip: string | null = null;
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
          const pr = p.getBoundingClientRect();
          if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1 || r.left < pr.left - 1 || r.right > pr.right + 1) { clip = `${p.tagName.toLowerCase()}.${String(p.className).split(" ")[0]}`; break; }
        }
        if (clip) { bad.push(`${name}: clipped by ${clip}`); continue; }
        for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]] as const) {
          const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
          if (!hit || !(hit === e || e.contains(hit))) { bad.push(`${name}: covered at (${fx}, ${fy}) by ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.getAttribute("class") ?? "").split(" ")[0]}` : "nothing"}`); break; }
        }
      }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".oc-opt, .oc-check, .oc-phrase, .oc-rowtab, .oc-model, .oc-card, .oc-sheet, .oc-panel, .oc-scene"))) {
      if (el.getBoundingClientRect().width > 1.5 && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)) bad.push(`${el.className.split(" ")[0]} "${el.textContent?.trim().slice(0, 30)}": content larger than its box`);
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

async function playRound(page: Page, way: Way, shot: (name: string) => Promise<unknown>) {
  const games: string[] = [];
  const stages: number[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    games.push(gameOf(ex));
    stages.push(Number(await board(page).getAttribute("data-stage")));
    if (i === 3 || i === 7) await shot(`03-${i}-${modeOf(ex)}`);
    // every new board puts a keyboard user's focus on its first usable control (never on the page body)
    if (way === "keyboard") await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="oc-board"]') && document.activeElement?.getAttribute("aria-disabled") !== "true"), { timeout: 15_000 }).toBe(true);
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  return { games, stages };
}

test("a whole round by tap: story, tutorial hand, the plan's checks fill, the Ten-Year Plan last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-tap-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/orchard-of-choices");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');
  expect(await screen(page).getAttribute("data-exercise")).toBe("oc-tutorial-interest");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId("oc-simplified")).toBeVisible();
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");
  const { games, stages } = await playRound(page, "tap", shot);
  expect(games.at(-1)).toBe("plan");
  expect(games.slice(0, -1)).not.toContain("plan");
  expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Orchard Planner" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("orchard-of-choices");
  expect(stored.progress.levels["orchard-of-choices"]).toBe(1);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 10: four inner games and a five-row plan); Enter on a focused key types it", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-kb-${name}.png` });
  // Enter on a focused keypad key types that key and never submits
  const ex0 = await startAt(page, 3, "month");
  await page.locator(sel("key", "4")).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("oc-display")).toContainText("44");
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
  expect(await screen(page).getAttribute("data-exercise")).toBe(ex0.id);
  await setState(page, 10);
  await page.goto("/play/orchard-of-choices");
  await page.getByTestId("story-begin").focus();
  await page.keyboard.press("Enter");
  await page.getByTestId("story-skip").focus();
  await page.keyboard.press("Enter");
  const { games } = await playRound(page, "keyboard", shot);
  expect(games.at(-1)).toBe("plan");
  expect(new Set(games).size).toBeGreaterThanOrEqual(4);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("outro-skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

async function dragTo(page: Page, from: string, to: string) {
  const a = (await page.locator(from).first().boundingBox())!, b = (await page.locator(to).first().boundingBox())!;
  const sx = a.x + a.width / 2, sy = a.y + a.height / 2, tx = b.x + b.width / 2, ty = b.y + b.height / 3;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(sx + ((tx - sx) * i) / 12, sy + ((ty - sy) * i) / 12);
  await page.mouse.up();
  await page.waitForTimeout(150);
}
test("a drag round (desktop): every item played, each Ten-Year Plan option dragged onto its row card", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mouse drag");
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  await setState(page, 8);
  await page.goto("/play/orchard-of-choices");
  await press(page, '[data-testid="story-begin"]');
  await press(page, '[data-testid="story-skip"]');
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    if (modeOf(ex) === "plan" && ex.answer.kind === "match") {
      for (const row of rowsOf(ex)) {
        await press(page, sel("oc-row", row));
        await dragTo(page, sel("oc-rowopt", ex.answer.pairs[row]!), '[data-testid="oc-dropzone"]');
        // the row is chosen (the board then opens the next open row)
        await expect(page.locator(sel("oc-row", row))).not.toHaveAttribute("aria-label", /nothing chosen yet/);
      }
      await press(page, '[data-testid="done"]');
    } else await solve(page, "tap", ex);
    await nextExercise(page, ex.id);
  }
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  // the one-row plan: a wrong option dragged first (diagnosed like a tap), then the right one
  const one = await startAt(page, 0, "plan");
  if (one.answer.kind !== "choice") throw new Error("choice");
  await dragTo(page, sel("choice", "save.jar"), '[data-drop="row"]');
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await dragTo(page, sel("choice", "save.now"), '[data-drop="row"]');
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("misses: a diagnosed hint with the method card on the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // year 2: the simple-interest value → "paid on year 1's interest too"; the interest splits; the model fills the keypad
  const yr = await startAt(page, 0, "year", (e) => P(e, "t") === 2);
  await typeValue(page, simpleExact(P(yr, "P"), P(yr, "r"), 2)! / 100, "tap");
  await hintShown(page, /interest earned before too/i);
  await answering(page);
  await expect(page.getByTestId("oc-method")).toContainText("Year by year");
  await expect(page.getByTestId("oc-split")).toBeVisible();
  await missOnce(page, yr, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("oc-display")).toContainText(valueText(growExact(P(yr, "P"), P(yr, "r"), 2)![2]! / 100));
  await expect(page.getByTestId("done")).toHaveAttribute("aria-label", /worked answer/);
  await shot("07-model-year");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, yr.id);

  // early: the late saver → "five more years to grow"; the option is ruled out with ✗
  const early = await startAt(page, 1, "early");
  const late = P(early, "sw") ? "rumble" : "bobbo";
  await press(page, sel("choice", late));
  await hintShown(page, /five more years to grow/i);
  await answering(page);
  await expect(page.locator(sel("choice", late))).toHaveClass(/is-out/);
  await solve(page, "tap", early);
  await nextExercise(page, early.id);

  // cost: n × M → "everything paid back"
  const cost = await startAt(page, 2, "cost");
  await typeValue(page, (P(cost, "n") * P(cost, "M")) / 100, "tap");
  await hintShown(page, /everything paid back/i);
  await answering(page);
  await solve(page, "tap", cost);
  await nextExercise(page, cost.id);

  // month: the APR used for one month → "a yearly rate"; then the model
  const month = await startAt(page, 3, "month");
  await typeValue(page, (P(month, "B") * P(month, "apr")) / 10_000, "tap");
  await hintShown(page, /APR is a yearly rate/i);
  await answering(page);
  await missOnce(page, month, 2);
  await modelShown(page);
  await answering(page);
  await shot("08-model-month");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, month.id);

  // bumpy total: a tree that isn't highest → "Ups and downs aren't the total"; the totals stay hidden until the model
  const tot = await startAt(page, 6, "bumpy", (e) => P(e, "v") === 1);
  const s = storyAt(P(tot, "s"));
  await press(page, sel("choice", (["pear", "apple", "cherry"] as const).find((k) => k !== bumpyAnswer(s, 1))!));
  await hintShown(page, /aren't the total/i);
  await answering(page);
  await missOnce(page, tot, 2);
  await modelShown(page);
  await answering(page);
  await shot("09-model-total");
  await solve(page, "tap", tot);
  await nextExercise(page, tot.id);

  // flags: an ordinary phrase marked → Fenn: "That part is ordinary"; ✗ on it; then the model: tap each flag, Check
  const fl = await startAt(page, 10, "flags");
  await missOnce(page, fl, 1);
  await hintShown(page, /That part is ordinary/i);
  await answering(page);
  await expect(page.locator(".oc-phrase.is-out")).toHaveCount(1);
  await missOnce(page, fl, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.locator(".oc-phrase.is-model").first()).toBeVisible();
  await shot("10-model-flags");
  await solve(page, "tap", fl);
  await nextExercise(page, fl.id);

  // the five-row plan: a wrong savings row → that row's hint and its own result; then the worked plan
  const plan = await startAt(page, 10, "plan");
  if (plan.answer.kind !== "match") throw new Error("match");
  await missOnce(page, plan, 1);
  await hintShown(page, /doesn't reach the goal/i);
  await answering(page);
  await expect(page.getByTestId("oc-rowresult")).toBeVisible();
  await expect(page.locator(sel("oc-row", "bike"))).toHaveAttribute("aria-label", /checks out/);
  await shot("11-plan-miss");
  await missOnce(page, plan, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("done")).toHaveAttribute("aria-label", /worked answer/);
  await shot("12-model-plan");
  await press(page, '[data-testid="done"]');
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });

  // claim below the deductible: the repair → "Budge pays it all"
  const un = await startAt(page, 11, "claim", (e) => P(e, "under") === 1);
  await typeValue(page, P(un, "R") / 100, "tap");
  await hintShown(page, /no more than the deductible/i);
  await answering(page);
  await solve(page, "tap", un);
  await nextExercise(page, un.id);
  expect(errors).toEqual([]);
});

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "interest" }, { level: 0, mode: "year" }, { level: 1, mode: "year" }, { level: 1, mode: "compare" }, { level: 1, mode: "early" }, { level: 1, mode: "earlyMore" },
  { level: 2, mode: "cost" }, { level: 3, mode: "month" }, { level: 4, mode: "plans" }, { level: 4, mode: "plansMore" }, { level: 5, mode: "record" }, { level: 11, mode: "grows" },
  { level: 6, mode: "bumpy", want: (e) => P(e, "v") === 0 }, { level: 6, mode: "bumpy", want: (e) => P(e, "v") === 1 }, { level: 6, mode: "bumpy", want: (e) => P(e, "v") === 2 },
  { level: 6, mode: "future" }, { level: 7, mode: "frost" }, { level: 7, mode: "why" },
  { level: 8, mode: "premium" }, { level: 8, mode: "wasted" }, { level: 9, mode: "claim" }, { level: 11, mode: "claim", want: (e) => P(e, "under") === 1 },
  { level: 10, mode: "flags" }, { level: 10, mode: "act" },
  { level: 0, mode: "plan" }, { level: 2, mode: "plan" }, { level: 6, mode: "plan" }, { level: 8, mode: "plan" }, { level: 11, mode: "plan" },
];
/** One per board layout for the six-viewport sweep (keeps each run short). */
const LAYOUT_CASES = [0, 1, 3, 5, 6, 8, 10, 13, 14, 16, 18, 20, 22, 23, 24, 28].map((i) => CASES[i]!);

test("every inner game and mode plays by tap and keyboard", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  for (const [i, c] of CASES.entries()) {
    const way: Way = i % 2 ? "keyboard" : "tap";
    const ex = await startAt(page, c.level, c.mode, c.want);
    await expect(board(page)).toHaveAttribute("data-mode", c.mode);
    await forceFallback(page);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${REVIEW}/${info.project.name}-20-${c.mode}-L${c.level}-${i}-${way}.png` });
    await noOverflow(page, `L${c.level} ${c.mode}`);
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, at the start, with the helper, after a miss and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_500_000);
    await page.setViewportSize(vp);
    for (const c of LAYOUT_CASES) {
      const tag = `${vp.name} L${c.level} ${c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want, 3);
      await page.waitForTimeout(400);
      expect.soft(await unreachableControls(page), `${tag} start`).toEqual([]);
      await forceFallback(page);
      expect.soft(await unreachableControls(page), `${tag} start (fallback font)`).toEqual([]);
      const over = await page.evaluate(() => ({ h: document.documentElement.scrollHeight - innerHeight, w: document.documentElement.scrollWidth - innerWidth }));
      expect.soft(over.h, `${tag} no page scroll (y)`).toBeLessThanOrEqual(1);
      expect.soft(over.w, `${tag} no page scroll (x)`).toBeLessThanOrEqual(1);
      const name = `${c.mode}-L${c.level}${c.want ? `-v${P(ex, "v") || P(ex, "under")}` : ""}`;
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-helper.png` });
      await answering(page);
      expect.soft(await unreachableControls(page), `${tag} after the first miss`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-miss.png` });
      await missOnce(page, ex, 2);
      await modelShown(page);
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-model.png` });
    }
  });
}

/** Board text: rendered size ≥ 12 px everywhere (tables, chart labels, cards, options), and chart labels don't overlap. */
const textAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "", clashes: [] as string[] };
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="oc-board"] *'))) {
      if (!el.childNodes.length || !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      if (el.closest("svg, .sr-only") || !el.getBoundingClientRect().width) continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < out.minPx) { out.minPx = px; out.minText = el.textContent!.trim().slice(0, 30); }
    }
    const labs = Array.from(document.querySelectorAll<HTMLElement>(".oc-barlab, .oc-goal > span")).map((e) => ({ t: e.textContent ?? "", r: e.getBoundingClientRect() }));
    for (let i = 0; i < labs.length; i++)
      for (let j = i + 1; j < labs.length; j++) {
        const a = labs[i]!.r, b = labs[j]!.r;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 2 && oy > 2) out.clashes.push(`"${labs[i]!.t}" overlaps "${labs[j]!.t}"`);
      }
    // no bar label crosses the dashed goal line
    const goal = document.querySelector<HTMLElement>(".oc-goal")?.getBoundingClientRect();
    const barLabs = Array.from(document.querySelectorAll<HTMLElement>(".oc-barlab")).map((e) => ({ t: e.textContent ?? "", r: e.getBoundingClientRect() }));
    if (goal) for (const l of barLabs) if (l.r.top < goal.top && l.r.bottom > goal.top) out.clashes.push(`"${l.t}" sits on the goal line`);
    // QA B1: the chart agrees with its numbers: a bar whose value reaches the goal reaches the line, one below stays below
    const money = (t: string) => Number((t.match(/\$([\d,]+(?:\.\d+)?)/)?.[1] ?? "NaN").replace(/,/g, ""));
    const goalValue = money(document.querySelector(".oc-goal")?.textContent ?? "");
    if (goal && Number.isFinite(goalValue))
      for (const col of Array.from(document.querySelectorAll<HTMLElement>(".oc-barcol"))) {
        const v = money(col.querySelector(".oc-barval")?.textContent ?? ""), top = col.querySelector(".oc-barfill")!.getBoundingClientRect().top;
        if (v >= goalValue && top > goal.top + 1.5) out.clashes.push(`bar ${v} reaches the goal ${goalValue} but is drawn ${Math.round(top - goal.top)} px below the line`);
        if (v < goalValue && top < goal.top - 1.5) out.clashes.push(`bar ${v} is short of the goal ${goalValue} but is drawn above the line`);
      }
    return out;
  });

for (const vp of [VIEWPORTS[1]!, VIEWPORTS[3]!]) {
  test(`QA ${vp.name}: text ≥ 12 px and chart labels never overlap (start, after a miss, model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const [ci, c] of CASES.entries()) {
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(500);
      if (ci % 2 === 0) await forceFallback(page);
      const a = await textAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.mode} L${c.level} start: smallest text "${a.minText}"`).toBeGreaterThanOrEqual(12);
      expect.soft(a.clashes, `${vp.name} ${c.mode} L${c.level} start`).toEqual([]);
      await missOnce(page, ex, 1);
      await answering(page);
      await page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(300);
      const m = await textAudit(page);
      expect.soft(m.minPx, `${vp.name} ${c.mode} L${c.level} after a miss: smallest text "${m.minText}"`).toBeGreaterThanOrEqual(12);
      expect.soft(m.clashes, `${vp.name} ${c.mode} L${c.level} after a miss`).toEqual([]);
      await missOnce(page, ex, 2);
      await modelShown(page);
      await answering(page);
      await page.waitForTimeout(900);
      const b = await textAudit(page);
      expect.soft(b.minPx, `${vp.name} ${c.mode} L${c.level} model: smallest text "${b.minText}"`).toBeGreaterThanOrEqual(12);
      expect.soft(b.clashes, `${vp.name} ${c.mode} L${c.level} model`).toEqual([]);
    }
  });
}

test("QA reduced motion: nothing on the board loops", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
  }));
  const found: string[] = [];
  for (const [level, mode] of [[0, "year"], [6, "bumpy"], [10, "flags"], [10, "plan"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
  }
  expect(found.filter((s) => /oc-|board|stage/.test(s))).toEqual([]);
});

test("QA captions while muted: the prompt, the diagnosed hint and the praise all reach the caption region", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    const w = window as unknown as { __caps: string[] };
    w.__caps = [];
    const hook = () => {
      const el = document.querySelector('[data-testid="live-caption"]');
      if (!el) return void setTimeout(hook, 50);
      new MutationObserver(() => {
        const text = (el.textContent ?? "").trim();
        if (text && w.__caps.at(-1) !== text) w.__caps.push(text);
      }).observe(el, { childList: true, characterData: true, subtree: true });
    };
    hook();
  });
  const ex = await startAt(page, 2, "cost");
  await expect(page.locator(".prompt-pill, [data-testid='live-caption']").filter({ hasText: /borrowing cost/i }).first()).toBeAttached();
  await typeValue(page, (P(ex, "n") * P(ex, "M")) / 100, "tap");
  await hintShown(page, /everything paid back/i);
  await answering(page);
  await solve(page, "tap", ex);
  await nextExercise(page, ex.id);
  const caps = await page.evaluate(() => (window as unknown as { __caps: string[] }).__caps);
  const heard = (id: string) => caps.some((c) => c.includes(lines[id]!.text.slice(0, 30)));
  for (const id of ["oc.hint.paid", "oc.praise.fixed.bike"]) expect(heard(id), id).toBe(true);
  const muted = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).muted);
  expect(muted).toBe(true);
});
