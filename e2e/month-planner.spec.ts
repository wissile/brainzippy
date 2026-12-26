import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { monthPlanner } from "../src/games/month-planner/definition";
import { BAND, biggest, shelfOf } from "../src/games/month-planner/generator";
import { type Mode, bestPack, gameOf, modeOf, simpleInterest } from "../src/games/month-planner/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Budge's Month Planner: story → a whole round by tap (tutorial hand, the month fills, the Month-End Review last) →
 * outro → sticker + level up; a keyboard-only round (every new board focuses its first usable control; Enter on a
 * focused keypad key types it and never submits); drag (an envelope onto the repair bill, a change onto the calendar);
 * first miss → the diagnosed hint and the board's check, second miss → the worked model; every inner game and mode by
 * tap and keyboard; every control (and the top-bar Back, Music, Sound and replay) on screen, ≥ 44 px, unclipped and
 * uncovered at its centre and four inner points at six viewports, at the start, with the helper, after the first miss
 * and with the model; text ≥ 12 px; reduced motion; captions while muted. Screenshots in reviewDir("month-planner").
 */
const REVIEW = reviewDir("month-planner");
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
const SEED = 1357;
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const lines = JSON.parse(readFileSync("src/games/month-planner/voice.json", "utf8")).lines as Record<string, { text: string }>;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("mp-board");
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
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-9-11", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "month-planner": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 0) {
  let s = SEED;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(monthPlanner, { level, seed: s });
  for (let guard = 0; guard < 150 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(monthPlanner, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "month-planner", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/month-planner");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = id === "bu-tutorial-hours" ? monthPlanner.exercises[0] : buildRound(monthPlanner, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
async function dragTo(page: Page, from: string, to: string) {
  const a = (await page.locator(from).first().boundingBox())!, b = (await page.locator(to).first().boundingBox())!;
  const sx = a.x + a.width / 2, sy = a.y + a.height / 2, tx = b.x + b.width / 2, ty = b.y + b.height / 3;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(sx + ((tx - sx) * i) / 12, sy + ((ty - sy) * i) / 12);
  await page.mouse.up();
  await page.waitForTimeout(120);
}
const valueText = (dollars: number) => String(Math.round(dollars * 100) / 100);
/** Type a dollar amount on the keypad (tap) or with the keyboard (focus Done, type the digits, Enter presses Done). */
async function typeValue(page: Page, dollars: number, way: Way) {
  if (way === "keyboard") {
    await page.getByTestId("done").focus();
    await page.keyboard.type(valueText(dollars));
    await expect(page.getByTestId("mp-display")).toContainText(valueText(dollars));
    return page.keyboard.press("Enter");
  }
  for (const d of valueText(dollars)) await press(page, sel("key", d));
  await expect(page.getByTestId("mp-display")).toContainText(valueText(dollars));
  return press(page, '[data-testid="done"]');
}
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  if (a.kind === "numeric") return typeValue(page, a.value, way);
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), way);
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
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="key"]', '[data-testid="mp-rehint"]', '[data-testid="nav-back"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '[data-testid="replay"]'];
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
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".mp-opt, .mp-model, .mp-sheet, .mp-panel, .mp-scene, .mp-table, .mp-week"))) {
      if (el.getBoundingClientRect().width > 1.5 && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)) bad.push(`${el.className.split(" ")[0]} "${el.textContent?.trim().slice(0, 30)}": content larger than its box`);
    }
    // the scene's tables and lists sit wholly inside the scene (nothing cut off by its rounded frame)
    for (const sc of Array.from(document.querySelectorAll<HTMLElement>(".mp-scene"))) {
      const sr = sc.getBoundingClientRect();
      for (const t of Array.from(sc.querySelectorAll<HTMLElement>(".mp-table, .mp-cal, .mp-envs, .mp-hours, .mp-things, .mp-note, .mp-bars, .mp-paybar, .mp-rules, .mp-repair"))) {
        const r = t.getBoundingClientRect();
        if (r.width === 0 || getComputedStyle(t).display === "none") continue;
        if (r.top < sr.top - 1 || r.bottom > sr.bottom + 1 || r.left < sr.left - 1 || r.right > sr.right + 1) bad.push(`${t.className.split(" ").slice(0, 2).join(".")}: cut off by the scene`);
      }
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
/** For a keyboard user, a new board's first usable control has focus (never body or an inert control). */
async function focusOnBoard(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    return !!a && a.tagName === "BUTTON" && !!a.closest('[data-testid="mp-board"]') && a.getAttribute("aria-disabled") !== "true";
  }), { timeout: 15_000 }).toBe(true);
}

async function playRound(page: Page, way: Way, shot: (name: string) => Promise<unknown>) {
  const games: string[] = [];
  const stages: number[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    games.push(gameOf(ex));
    stages.push(Number(await board(page).getAttribute("data-stage")));
    if (way === "keyboard") await focusOnBoard(page);
    if (i === 3 || i === 7) await shot(`03-${i}-${modeOf(ex)}`);
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  return { games, stages };
}

test("a whole round by tap: story, tutorial hand, the month fills, the Month-End Review last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-tap-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/month-planner");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');
  expect(await screen(page).getAttribute("data-exercise")).toBe("bu-tutorial-hours");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId("mp-hours")).toHaveAttribute("data-chips", "on");
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");
  const { games, stages } = await playRound(page, "tap", shot);
  expect(games.at(-1)).toBe("review");
  expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Month Planner" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("month-planner");
  expect(stored.progress.levels["month-planner"]).toBe(1);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 6: Storm Surprise, Best Buy, the envelopes and the surprise finale); every new board focuses its first control", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-kb-${name}.png` });
  await setState(page, 6);
  await page.goto("/play/month-planner");
  await page.getByTestId("story-begin").focus();
  await page.keyboard.press("Enter");
  await page.getByTestId("story-skip").focus();
  await page.keyboard.press("Enter");
  const { games } = await playRound(page, "keyboard", shot);
  expect(games.at(-1)).toBe("review");
  expect(new Set(games).size).toBeGreaterThanOrEqual(3);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("outro-skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("keypad: Enter on a focused key types it and never submits; physical digits and Backspace edit; the ¢ helper below $1", async ({ page }) => {
  test.setTimeout(120_000);
  const ex = await startAt(page, 0, "gross");
  await page.locator(sel("key", "4")).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("mp-display")).toContainText("44");
  await page.waitForTimeout(400);
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await page.locator(sel("key", ".")).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type("45");
  await expect(page.getByTestId("mp-cents")).toHaveText("= 45¢");
  for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
  await solve(page, "keyboard", ex);
  await nextExercise(page, ex.id);
});

test("a drag round: envelopes dragged onto the repair bill and changes dragged onto the calendar (desktop)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mouse drag");
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  await setState(page, 6);
  await page.goto("/play/month-planner");
  await press(page, '[data-testid="story-begin"]');
  await press(page, '[data-testid="story-skip"]');
  let dragged = 0;
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    const target = modeOf(ex) === "fund" ? '[data-drop="bill"]' : gameOf(ex) === "review" ? '[data-drop="calendar"]' : null;
    if (target && ex.answer.kind === "choice") { await dragTo(page, sel("choice", ex.answer.correct), target); dragged++; }
    else await solve(page, "tap", ex);
    await nextExercise(page, ex.id);
  }
  expect(dragged).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  // a wrong change dragged first is diagnosed like a tap
  const ex = await startAt(page, 5, "fix");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  await dragTo(page, sel("choice", "small"), '[data-drop="calendar"]');
  await hintShown(page, /still runs out in week/i);
  await answering(page);
  await dragTo(page, sel("choice", "works"), '[data-drop="calendar"]');
  await nextExercise(page, ex.id);
  expect(errors).toEqual([]);
});

test("misses: a diagnosed hint and the board's check on the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(500_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // gross: h + r → "Multiply the hours"; the dollar chips appear; then the model fills the keypad
  const g = await startAt(page, 0, "gross");
  await expect(page.getByTestId("mp-hours")).toHaveAttribute("data-chips", "off");
  await typeValue(page, P(g, "h") + P(g, "r") / 100, "tap");
  await hintShown(page, /Multiply the hours/i);
  await answering(page);
  await expect(page.getByTestId("mp-hours")).toHaveAttribute("data-chips", "on");
  await expect(page.getByTestId("mp-method")).toContainText("Hours worked × pay for one hour");
  await missOnce(page, g, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("mp-display")).toContainText(valueText(g.answer.kind === "numeric" ? g.answer.value : 0));
  await expect(page.getByTestId("done")).toHaveAttribute("aria-label", /\(worked answer\)/);
  await shot("07-model-gross");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, g.id);

  // take-home: typed the gross → "pay before deductions"; the slip splits
  const t = await startAt(page, 1, "takehome");
  await typeValue(page, P(t, "g") / 100, "tap");
  await hintShown(page, /pay before deductions/i);
  await answering(page);
  await expect(page.getByTestId("mp-split")).toBeVisible();
  await solve(page, "tap", t);
  await nextExercise(page, t.id);

  // fits: an over plan → "spends more than Budge earns"; the total bar beside the pay bar; the model totals every plan
  const f = await startAt(page, 2, "fits");
  if (f.answer.kind !== "choice") throw new Error("choice");
  const over = f.answer.options.find((o) => o.id !== (f.answer.kind === "choice" ? f.answer.correct : ""))!.id;
  await press(page, sel("choice", over));
  await hintShown(page, /spends more than Budge earns/i);
  await answering(page);
  await expect(page.getByTestId("mp-totalbar")).toContainText("more than the pay");
  await expect(page.locator(sel("choice", over))).toHaveClass(/is-out/);
  await missOnce(page, f, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.locator(".mp-totalrow")).toBeVisible();
  await expect(page.locator(sel("choice", f.answer.correct))).toHaveAttribute("aria-label", /\(worked answer\)/);
  await shot("08-model-fits");
  await solve(page, "tap", f);
  await nextExercise(page, f.id);

  // left: savings forgotten → "Savings come out first"; the ledger
  const l = await startAt(page, 3, "left");
  await typeValue(page, (l.answer.kind === "numeric" ? l.answer.value : 0) + P(l, "s") / 100, "tap");
  await hintShown(page, /Savings come out first/i);
  await answering(page);
  await expect(page.getByTestId("mp-ledger")).toBeVisible();
  await shot("09-miss-left");
  await solve(page, "tap", l);
  await nextExercise(page, l.id);

  // unit: the biggest pack when it isn't best → "Bigger isn't always better"; the price for one under that pack only
  const u = await startAt(page, 7, "unit", (e) => bestPack(shelfOf(e).packs) >= 0 && biggest(shelfOf(e)) !== bestPack(shelfOf(e).packs));
  const big = biggest(shelfOf(u));
  await press(page, sel("choice", `k${big}`));
  await hintShown(page, /Bigger isn't always better value/i);
  await answering(page);
  await expect(page.locator('[data-testid="mp-onerow"] td[data-shown="on"]')).toHaveCount(1);
  await solve(page, "tap", u);
  await nextExercise(page, u.id);

  // interest: one year's → "That's one year's interest"; the year table shows year 1; the model fills every year
  const i = await startAt(page, 9, "interest", (e) => P(e, "t") >= 2);
  await typeValue(page, simpleInterest(P(i, "P"), P(i, "r"), 1) / 100, "tap");
  await hintShown(page, /one year's interest/i);
  await answering(page);
  await expect(page.locator('[data-testid="mp-years"] tr[data-shown="on"]')).toHaveCount(1);
  await missOnce(page, i, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.locator('[data-testid="mp-years"] tr[data-shown="on"]')).toHaveCount(P(i, "t"));
  await shot("10-model-interest");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, i.id);

  // one year at 10 %: the first miss shows the working, not the value (review M2)
  const ten = await startAt(page, 8, "interest", (e) => P(e, "r") === 10);
  await missOnce(page, ten, 1);
  await answering(page);
  await expect(page.getByTestId("mp-working")).toContainText("× 10 ÷ 100 = ?");
  // the hint stays on the board after the helper leaves, and can be heard again (QA M1)
  await expect(page.getByTestId("mp-method")).toBeVisible();
  await expect(page.getByTestId("mp-rehint")).toBeVisible();
  await expect(page.locator('[data-testid="mp-years"]')).not.toContainText(`$${ten.answer.kind === "numeric" ? ten.answer.value : 0}.00`);
  await solve(page, "tap", ten);
  await nextExercise(page, ten.id);

  // a rule-breaking change is never walked: the rule banner shows, not four ✓ weeks (review H1)
  const rb = await startAt(page, 5, "fix");
  await expect(page.locator(".prompt-pill")).toContainText("keeps savings saved");
  await press(page, sel("choice", "other"));
  await hintShown(page, /savings stay saved/i);
  await answering(page);
  await expect(page.getByTestId("mp-rulebanner")).toBeVisible();
  await expect(page.locator('[data-testid="mp-calendar"] [data-state="ok"]')).toHaveCount(0);
  await expect(page.getByTestId("mp-end")).toHaveCount(0);
  await shot("12-rule-fix");
  await solve(page, "tap", rb);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });

  // the finale: a change that's too small → "still runs out in week"; the calendar walks that change
  const fx = await startAt(page, 4, "fix");
  await press(page, sel("choice", "small"));
  await hintShown(page, /still runs out in week/i);
  await answering(page);
  await expect(board(page)).toHaveAttribute("data-which", "small");
  await expect(page.locator('[data-testid="mp-calendar"] [data-state="out"]')).toHaveCount(1);
  await missOnce(page, fx, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.locator('[data-testid="mp-calendar"] [data-state="ok"]')).toHaveCount(4);
  await shot("11-model-fix");
  await solve(page, "tap", fx);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "hours" }, { level: 0, mode: "gross" }, { level: 0, mode: "enough" }, { level: 1, mode: "takehome" }, { level: 2, mode: "fits" }, { level: 2, mode: "fix" },
  { level: 3, mode: "left" }, { level: 3, mode: "fits" }, { level: 3, mode: "leftover" }, { level: 4, mode: "unit" }, { level: 4, mode: "fix" },
  { level: 5, mode: "sale" }, { level: 7, mode: "unit" }, { level: 6, mode: "fund" }, { level: 6, mode: "short" }, { level: 6, mode: "surprise" },
  { level: 7, mode: "oppcost" }, { level: 8, mode: "interest", want: (e) => P(e, "r") === 10 }, { level: 8, mode: "total" }, { level: 8, mode: "payer" },
  { level: 9, mode: "bank" }, { level: 9, mode: "where" },
];
/** One per board layout for the six-viewport sweep (keeps the shard short). */
const LAYOUT_CASES = [0, 2, 3, 4, 5, 6, 8, 12, 11, 13, 14, 15, 16, 18, 20, 21].map((i) => CASES[i]!);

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
      // the rest of the pass with CI's fallback font (wider), so the layout fits both
      await forceFallback(page);
      expect.soft(await unreachableControls(page), `${tag} start (fallback font)`).toEqual([]);
      const over = await page.evaluate(() => ({ h: document.documentElement.scrollHeight - innerHeight, w: document.documentElement.scrollWidth - innerWidth }));
      expect.soft(over.h, `${tag} no page scroll (y)`).toBeLessThanOrEqual(1);
      expect.soft(over.w, `${tag} no page scroll (x)`).toBeLessThanOrEqual(1);
      const name = `${c.mode}-L${c.level}`;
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

/** Board text: rendered size ≥ 12 px (tables, the calendar, cards and buttons). */
const textAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "" };
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="mp-board"] *'))) {
      if (!el.childNodes.length || !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      if (el.closest("svg, .sr-only") || !el.getBoundingClientRect().width) continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < out.minPx) { out.minPx = px; out.minText = el.textContent!.trim().slice(0, 30); }
    }
    return out;
  });

for (const vp of [VIEWPORTS[1]!, VIEWPORTS[3]!]) {
  test(`QA ${vp.name}: text ≥ 12 px at the start, after a miss and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const [ci, c] of CASES.entries()) {
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(500);
      if (ci % 2 === 0) await forceFallback(page);
      const a = await textAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.mode} L${c.level} start: smallest text "${a.minText}"`).toBeGreaterThanOrEqual(12);
      await missOnce(page, ex, 1);
      await answering(page);
      await page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(300);
      const m = await textAudit(page);
      expect.soft(m.minPx, `${vp.name} ${c.mode} L${c.level} after a miss: smallest text "${m.minText}"`).toBeGreaterThanOrEqual(12);
      await missOnce(page, ex, 2);
      await modelShown(page);
      await answering(page);
      await page.waitForTimeout(900);
      const b = await textAudit(page);
      expect.soft(b.minPx, `${vp.name} ${c.mode} L${c.level} model: smallest text "${b.minText}"`).toBeGreaterThanOrEqual(12);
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
  for (const [level, mode] of [[0, "hours"], [2, "fits"], [6, "surprise"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
  }
  expect(found.filter((s) => /mp-|board|stage/.test(s))).toEqual([]);
});

test("QA captions while muted: the prompt, the diagnosed hint (Brix for the storm) and the praise reach the caption region", async ({ page }, info) => {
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
  const ex = await startAt(page, 6, "fund");
  await expect(page.locator(".prompt-pill, [data-testid='live-caption']").filter({ hasText: /Which envelope should pay/i }).first()).toBeAttached();
  await press(page, sel("choice", "food"));
  await hintShown(page, /food money is for food/i);
  await expect(page.getByTestId("helper")).toHaveAttribute("aria-label", "Brix explains");
  await answering(page);
  await press(page, sel("choice", "emergency"));
  await nextExercise(page, ex.id);
  const caps = await page.evaluate(() => (window as unknown as { __caps: string[] }).__caps);
  const heard = (id: string) => caps.some((c) => c.includes(lines[id]!.text.slice(0, 30)));
  for (const id of ["bu.hint.food", "bu.praise.fixed.storm"]) expect(heard(id), id).toBe(true);
  const muted = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).muted);
  expect(muted).toBe(true);
});
