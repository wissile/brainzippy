import { type Page, expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { rewildValley } from "../src/games/rewild-valley/definition";
import { BAND } from "../src/games/rewild-valley/generator";
import { type Mode, type OrgId, gameOf, modeOf, org } from "../src/games/rewild-valley/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Ripple's Rewild Valley: story → a whole round by tap and by keyboard → outro → badge + level up; first miss shows
 * Dabble with a diagnosed hint and the method card, second miss the worked model (keypad, choice, sort, arrows, ticks,
 * planner); every inner game by tap, keyboard and drag; the valley rewilds across the round; every control (and the
 * top-bar Back, Music, Sound and replay buttons) on screen and uncovered at five viewports, before a miss, with the helper
 * and with the model (screenshots in reviewDir("rewild-valley")).
 */
const REVIEW = reviewDir("rewild-valley");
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
const SEED = 4242;
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("rv-board");
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const hintShown = (page: Page, re: RegExp) => expect(page.locator(".helper-bubble, .prompt-pill").filter({ hasText: re }).first()).toBeVisible({ timeout: 20_000 });

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "rewild-valley": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, seed = SEED, done = 0) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(rewildValley, { level, seed: s });
  for (let guard = 0; guard < 120 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(rewildValley, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "rewild-valley", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/rewild-valley");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(rewildValley, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
  const a = (await page.locator(from).first().boundingBox())!;
  const b = (await page.locator(to).first().boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + a.width / 2 + ((b.x + b.width / 2 - a.x - a.width / 2) * i) / 10, a.y + a.height / 2 + ((b.y + b.height / 2 - a.y - a.height / 2) * i) / 10);
  await page.mouse.up();
  await page.waitForTimeout(120);
}

const valueText = (v: number) => String(Math.round(v * 100) / 100);
async function typeValue(page: Page, v: number, way: Way) {
  if (way === "keyboard") {
    await page.getByTestId("done").focus();
    await page.keyboard.type(valueText(v));
    await expect(page.getByTestId("rv-display")).toContainText(valueText(v));
    return page.keyboard.press("Enter");
  }
  for (const d of valueText(v)) await press(page, sel("key", d));
  await expect(page.getByTestId("rv-display")).toContainText(valueText(v));
  return press(page, '[data-testid="done"]');
}
async function sortCards(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [item, bin] of Object.entries(pairs)) {
    if ((await page.locator(sel("rv-card", item)).getAttribute("data-placed")) === bin) continue; // already there (right after a miss)
    if (way === "drag") await dragTo(page, sel("rv-card", item), sel("rv-bin", bin));
    else {
      await activate(page, sel("rv-card", item), way);
      await activate(page, sel("rv-bin", bin), way);
    }
  }
}
async function setTicks(page: Page, want: readonly string[], way: Way) {
  const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  for (const id of on) if (!want.includes(id)) await activate(page, sel("choice", id), way);
  for (const id of want) if (!on.includes(id)) await activate(page, sel("choice", id), way);
}

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  const flat: Way = way === "drag" ? "tap" : way;
  if (a.kind === "numeric") return typeValue(page, a.value, flat);
  if (a.kind === "choice") {
    if (way === "drag" && (modeOf(e) === "first" || modeOf(e) === "second")) return dragTo(page, sel("choice", a.correct), sel("rv-slot", "target"));
    return activate(page, sel("choice", a.correct), flat);
  }
  if (a.kind === "match") {
    await sortCards(page, a.pairs, way);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "set") {
    await setTicks(page, a.correct, flat);
    return activate(page, '[data-testid="done"]', flat);
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
/** A wrong answer of the right kind (first or second miss). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeValue(page, a.value + (n === 1 ? 7 : 9), "tap");
  if (a.kind === "choice") return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
  if (a.kind === "match") {
    const it0 = a.items[0]!.id;
    const right = [a.pairs[it0], ...(a.accept?.[it0] ?? [])];
    const wrongT = a.targets.filter((t) => !right.includes(t.id))[(n - 1) % (a.targets.length - right.length)]!.id;
    await sortCards(page, { ...a.pairs, [it0]: wrongT }, "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]?.id;
    await setTicks(page, wrong ? [...a.correct, wrong] : a.correct.slice(1), "tap");
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="key"]', '[data-testid="rv-card"]', '[data-testid="rv-bin"]', '[data-testid="rv-slot"]', '[data-testid="nav-back"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '[data-testid="replay"]'];
/**
 * Every rendered control is fully on screen (x and y), ≥ 44 px, not clipped, and is what elementFromPoint finds at its
 * centre and at four inner points (15 %/85 % across, 20 %/80 % down), so a partly covered control is caught too. Bin
 * labels must sit inside their bin, and no card, tick, option or bin may hold more text than its box shows.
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
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { bad.push(`${name}: off screen (x ${Math.round(r.left)}–${Math.round(r.right)} of ${innerWidth}, y ${Math.round(r.top)}–${Math.round(r.bottom)} of ${innerHeight})`); continue; }
        let clip: string | null = null;
        for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
          const ar = a.getBoundingClientRect();
          if (r.top < ar.top - 1 || r.bottom > ar.bottom + 1 || r.left < ar.left - 1 || r.right > ar.right + 1) { clip = `${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}`; break; }
        }
        if (clip) { bad.push(`${name}: clipped by ${clip}`); continue; }
        for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]] as const) {
          const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
          if (!hit || !(hit === e || e.contains(hit))) { bad.push(`${name}: covered at (${fx}, ${fy}) by ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.getAttribute("class") ?? "").split(" ")[0]}` : "nothing"}`); break; }
        }
      }
    for (const tag of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="rv-tag"]'))) {
      const box = tag.closest(".rv-bin-btn")!.getBoundingClientRect(), r = tag.getBoundingClientRect();
      if (r.width && (r.bottom > box.bottom - 2.5 || r.right > box.right - 2.5)) bad.push(`bin label "${tag.textContent}" cut off by its bin`);
    }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".rv-mcard, .rv-tick, .rv-opt, .rv-slot, .rv-check, .rv-bin-btn, .rv-checklist, .rv-model"))) {
      if (el.getBoundingClientRect().width && el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== "visible") bad.push(`"${el.textContent?.trim().slice(0, 30)}": content taller than its box`);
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

async function playRound(page: Page, ways: readonly Way[], shot: (name: string) => Promise<unknown>) {
  const games: string[] = [];
  const stages: number[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    games.push(gameOf(ex));
    stages.push(Number(await board(page).getAttribute("data-stage")));
    if (i === 3 || i === 7) await shot(`03-${i}-${modeOf(ex)}`);
    await solve(page, ways[i % ways.length]!, ex);
    await nextExercise(page, ex.id);
  }
  return { games, stages };
}

test("a whole round by tap: tutorial hand, the valley rewilds, planner last, outro, badge and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-tap-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/rewild-valley");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');

  expect(await screen(page).getAttribute("data-exercise")).toBe("rv-tutorial-roles");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");

  const { games, stages } = await playRound(page, ["tap"], shot);
  expect(games.at(-1)).toBe("plan");
  expect(games.slice(0, -1)).not.toContain("plan");
  expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]); // the valley map greens one step per solved item
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Valley Rewilder" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("valley-rewilder");
  expect(stored.progress.levels["rewild-valley"]).toBe(1);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 3: four inner games and the planner)", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-kb-${name}.png` });
  await setState(page, 3);
  await page.goto("/play/rewild-valley");
  await press(page, '[data-testid="story-begin"]');
  await press(page, '[data-testid="story-skip"]');
  const { games } = await playRound(page, ["keyboard"], shot);
  expect(games.at(-1)).toBe("plan");
  expect(new Set(games).size).toBeGreaterThanOrEqual(3);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("outro-skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("misses: a diagnosed hint with the method card on the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(500_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // keypad (10%): passing all the energy on is diagnosed; the model fills in the answer to confirm
  const tenth = await startAt(page, 6, "tenth", (e) => P(e, "steps") === 2);
  await typeValue(page, P(tenth, "e"), "tap");
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await hintShown(page, /Not all the energy passes on/i);
  await answering(page);
  await expect(page.getByTestId("rv-method")).toContainText("divide by 10");
  await typeValue(page, 99_999, "keyboard");
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  if (tenth.answer.kind !== "numeric") throw new Error("numeric");
  await expect(page.getByTestId("rv-display")).toContainText(String(tenth.answer.value));
  await shot("07-model-tenth");
  await page.keyboard.press("Enter");
  await nextExercise(page, tenth.id);

  // choice (ripple, one arrow away): "only the eaten animal changes" for a predator
  const first = await startAt(page, 1, "first", (e) => e.answer.kind === "choice" && e.answer.correct === "up");
  await press(page, sel("choice", "same"));
  await hintShown(page, /isn't only the eaten animal|Its food is one arrow away/i);
  await answering(page);
  await expect(page.locator(sel("choice", "same"))).toHaveClass(/is-out/);
  await press(page, sel("choice", "down"));
  await expect(page.locator(sel("choice", "up"))).toHaveClass(/is-model/, { timeout: 20_000 });
  await answering(page);
  await shot("08-model-first");
  await press(page, sel("choice", "up"));
  await nextExercise(page, first.id);

  // energy arrows: an arrow drawn backwards is diagnosed; right placements stay; the model fills the bins
  const feeds = await startAt(page, 1, "feeds");
  if (feeds.answer.kind !== "match") throw new Error("match");
  const fa = feeds.answer;
  const back = fa.items.flatMap((it) => fa.targets.filter((t) => org(t.id.slice(2))?.eats.includes(it.id as OrgId)).map((t) => ({ it: it.id, t: t.id })))[0]!;
  await sortCards(page, { ...fa.pairs, [back.it]: back.t }, "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /points from the eater to its food/i);
  await answering(page);
  await expect(page.locator(sel("rv-card", back.it))).not.toHaveAttribute("data-placed", /.+/);
  await missOnce(page, feeds, 2);
  await expect(page.locator('[data-testid="model-steps"]:visible, .rv-tag.is-model:visible').first()).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("09-model-feeds");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, feeds.id);

  // ticks (direct links): missing the predator is diagnosed
  const direct = await startAt(page, 2, "direct");
  if (direct.answer.kind !== "set") throw new Error("set");
  const prey = direct.answer.correct[0]!;
  await setTicks(page, [prey], "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /Don't forget what (eats|it eats)/i);
  await answering(page);
  await missOnce(page, direct, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await press(page, '[data-testid="done"]');
  await nextExercise(page, direct.id);

  // one cold day: "the climate is cooling" is diagnosed
  const cold = await startAt(page, 5, "cold", (e) => P(e, "hot") === 0);
  await press(page, sel("choice", "cooling"));
  await hintShown(page, /One cold day is weather/i);
  await answering(page);
  await missOnce(page, cold, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("10-model-cold");
  await press(page, sel("choice", "weather"));
  await nextExercise(page, cold.id);

  // planner: the invasive shrub is diagnosed and greyed out; the checklist shows the broken rule; the model passes every rule
  const plan = await startAt(page, 0, "plan", (e) => e.answer.kind === "set" && e.answer.options.some((o) => o.id === "native-bad"));
  if (plan.answer.kind !== "set") throw new Error("set");
  await setTicks(page, [...plan.answer.correct, "native-bad"], "tap");
  await expect(page.getByTestId("rv-budget")).toContainText("over budget");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /invasive/i);
  await answering(page);
  await expect(page.locator(sel("choice", "native-bad"))).toHaveClass(/is-out/);
  await expect(page.getByTestId("rv-checklist")).toContainText("Native plants, left to flower");
  await missOnce(page, plan, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await expect(page.locator('[data-testid="rv-checklist"] .is-bad')).toHaveCount(0);
  await expect(page.getByTestId("rv-checklist")).toContainText(/All \d rules pass/);
  await shot("11-model-plan");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, plan.id);
  expect(errors).toEqual([]);
});

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 5, mode: "roles" }, { level: 7, mode: "feeds", want: (e) => P(e, "n") === 4 }, { level: 2, mode: "arrow" }, { level: 0, mode: "decay" },
  { level: 1, mode: "first" }, { level: 6, mode: "direct" }, { level: 7, mode: "second" },
  { level: 6, mode: "sortcf", want: (e) => P(e, "n") === 5 }, { level: 5, mode: "heat" }, { level: 6, mode: "missing" }, { level: 7, mode: "tenth", want: (e) => P(e, "steps") === 2 },
  { level: 5, mode: "wvc", want: (e) => P(e, "n") === 5 }, { level: 7, mode: "normal" }, { level: 5, mode: "mean" }, { level: 6, mode: "cold" }, { level: 7, mode: "rise" },
  { level: 7, mode: "plan" }, { level: 4, mode: "plan", want: (e) => e.answer.kind === "set" && e.answer.options.some((o) => o.id === "native-mow") },
];

test("every inner game plays by tap and keyboard (and drag on desktop)", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const desktop = info.project.name === "desktop";
  for (const [i, c] of CASES.entries()) {
    const way: Way = DRAGGABLE.includes(c.mode) && desktop && i % 2 === 0 ? "drag" : i % 2 ? "keyboard" : "tap";
    const ex = await startAt(page, c.level, c.mode, c.want);
    await expect(board(page)).toHaveAttribute("data-mode", c.mode);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${REVIEW}/${info.project.name}-20-${c.mode}-${way}.png` });
    await noOverflow(page, `L${c.level} ${c.mode}`);
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});
const DRAGGABLE: Mode[] = ["roles", "feeds", "sortcf", "wvc", "first", "second"];

// Every board at every viewport: on screen and pressable at the start (with the round-start helper), while the helper
// explains a first miss, and with the worked model after a second miss. Top-bar Back, Music, Sound and replay included.
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    if (vp.name === "390x844") {
      await setState(page, 0);
      await page.goto("/play/rewild-valley");
      await press(page, '[data-testid="story-begin"]');
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-story.png` });
    }
    for (const c of CASES) {
      const tag = `${vp.name} L${c.level} ${c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want, SEED, 3);
      await page.waitForTimeout(400);
      expect.soft(await unreachableControls(page), `${tag} start`).toEqual([]);
      const over = await page.evaluate(() => ({ h: document.documentElement.scrollHeight - innerHeight, w: document.documentElement.scrollWidth - innerWidth }));
      expect.soft(over.h, `${tag} no page scroll (y)`).toBeLessThanOrEqual(1);
      expect.soft(over.w, `${tag} no page scroll (x)`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-helper.png` });
      await answering(page);
      expect.soft(await unreachableControls(page), `${tag} after the first miss`).toEqual([]);
      await missOnce(page, ex, 2);
      await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-model.png` });
    }
  });
}

/** Diagram text: rendered size, and labels neither overlap nor run past the picture. */
const diagramAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "", clashes: [] as string[] };
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('[data-testid="rv-board"] svg.rv-diagram'))) {
      const sr = svg.getBoundingClientRect();
      const k = sr.width / svg.viewBox.baseVal.width;
      const ts = Array.from(svg.querySelectorAll<SVGTextElement>("text")).filter((t) => t.textContent?.trim()).map((t) => ({ t: t.textContent!.trim(), r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
      for (const a of ts) {
        if (a.px < out.minPx) { out.minPx = a.px; out.minText = a.t; }
        if (a.r.left < sr.left - 1 || a.r.right > sr.right + 1 || a.r.top < sr.top - 1 || a.r.bottom > sr.bottom + 1) out.clashes.push(`"${a.t}" runs past the diagram edge`);
      }
      for (let i = 0; i < ts.length; i++)
        for (let j = i + 1; j < ts.length; j++) {
          const a = ts[i]!.r, b = ts[j]!.r;
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > 3 && oy > 3) out.clashes.push(`"${ts[i]!.t}" overlaps "${ts[j]!.t}"`);
        }
    }
    return out;
  });

for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!]) {
  test(`QA ${vp.name}: diagram text ≥ 12 px and labels never overlap or leave the picture (start and model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    for (const c of CASES) {
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(500);
      const a = await diagramAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.mode} start: smallest text "${a.minText}"`).toBeGreaterThanOrEqual(12);
      expect.soft(a.clashes, `${vp.name} ${c.mode} start`).toEqual([]);
      await missOnce(page, ex, 1);
      await answering(page);
      await missOnce(page, ex, 2);
      await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
      await answering(page);
      await page.waitForTimeout(1100);
      const b = await diagramAudit(page);
      expect.soft(b.minPx, `${vp.name} ${c.mode} model: smallest text "${b.minText}"`).toBeGreaterThanOrEqual(12);
      expect.soft(b.clashes, `${vp.name} ${c.mode} model`).toEqual([]);
    }
  });
}

test("QA reduced motion: no infinite animation on the board or the model pulse", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
  }));
  const found: string[] = [];
  for (const [level, mode] of [[1, "first"], [7, "plan"], [5, "mean"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
  }
  expect(found.filter((s) => /rv-|board|stage/.test(s))).toEqual([]);
});

test("review fixes: badges on the path, re-judged weather/climate, ticks by shape, pyramid label, level line, chart table and note", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(400_000);
  const errors = collectErrors(page);

  // two arrows away: the middle species takes a working badge by keyboard, then the asked species takes the answer
  const second = await startAt(page, 7, "second");
  if (second.answer.kind !== "choice") throw new Error("choice");
  await expect(page.getByTestId("rv-slot")).toHaveCount(2);
  await page.locator(sel("rv-slot", "mid")).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(sel("rv-slot", "mid"))).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".rv-chip:focus")).toHaveCount(1);
  await page.locator(sel("choice", "same")).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(sel("rv-slot", "mid"))).toHaveAttribute("aria-label", /stay the same/);
  await expect(screen(page)).toHaveAttribute("data-phase", "answering"); // a working badge is not an answer
  await page.locator(sel("choice", second.answer.correct)).focus();
  await page.keyboard.press("Enter");
  await nextExercise(page, second.id);

  // weather or climate: after a miss nothing is locked, the board counts the wrong cards, and Check judges them all
  const wvc = await startAt(page, 5, "wvc", (e) => P(e, "n") === 5);
  if (wvc.answer.kind !== "match") throw new Error("match");
  const [c0, b0] = Object.entries(wvc.answer.pairs)[0]!;
  await sortCards(page, { ...wvc.answer.pairs, [c0]: b0 === "weather" ? "climate" : "weather" }, "tap");
  await press(page, '[data-testid="done"]');
  await answering(page);
  await expect(page.getByTestId("rv-wrongcount")).toContainText("1 card is in the wrong group");
  await expect(page.locator(".rv-mcard.is-ok, .rv-tag.is-checked")).toHaveCount(0);
  await expect(page.locator('[data-testid="rv-card"][data-placed]')).toHaveCount(5);
  await sortCards(page, wvc.answer.pairs, "tap");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, wvc.id);

  // matter, energy or both: three bins
  await startAt(page, 2, "sortcf");
  await expect(page.getByTestId("rv-bin")).toHaveCount(3);
  await expect(page.locator(sel("rv-bin", "both"))).toContainText("Both pass on");

  // direct links with two wrong ticks: right ticks say "✓ right", the wrong one left ticked shows ✗
  const direct = await startAt(page, 6, "direct", (e) => e.answer.kind === "set" && e.answer.options.length - e.answer.correct.length >= 2);
  if (direct.answer.kind !== "set") throw new Error("set");
  const da = direct.answer;
  const wrong = da.options.filter((o) => !da.correct.includes(o.id)).slice(0, 2).map((o) => o.id);
  await setTicks(page, [...da.correct, ...wrong], "tap");
  await press(page, '[data-testid="done"]');
  await answering(page);
  for (const id of da.correct) await expect(page.locator(sel("choice", id))).toContainText("✓ right");
  await expect(page.locator(`${sel("choice", wrong[0]!)}`)).toHaveClass(/is-out/);
  await expect(page.locator(`${sel("choice", wrong[1]!)} .rv-tick-box`)).toHaveText("✗");

  // the pyramid's "passes on" label sits in the gap between levels, clear of every box outline
  await startAt(page, 6, "tenth", (e) => P(e, "steps") === 2);
  await expect(page.getByTestId("rv-pass")).toHaveCount(2);
  const gaps = await page.evaluate(() => {
    const boxes = Array.from(document.querySelectorAll('[data-testid="rv-diagram"] rect')).slice(1).map((r) => r.getBoundingClientRect());
    return Array.from(document.querySelectorAll('[data-testid="rv-pass"]')).map((t) => { const r = t.getBoundingClientRect(); return boxes.some((b) => r.bottom > b.top && r.top < b.bottom && r.right > b.left && r.left < b.right); });
  });
  expect(gaps).toEqual([false, false]);

  // the level line reads the chart by keyboard; the 30 yearly values are in a hidden table
  const mean = await startAt(page, 4, "mean");
  await expect(page.locator('[data-testid="rv-data-table"] tbody tr')).toHaveCount(30);
  await page.getByTestId("rv-level").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("rv-level")).toHaveAttribute("aria-valuetext", `${((P(mean, "d1") + 3) / 10).toFixed(1)} °C`);
  await expect(page.locator('[data-testid="rv-diagram"]')).toContainText(`Level ${((P(mean, "d1") + 3) / 10).toFixed(1)} °C`);
  const box = (await page.getByTestId("rv-level").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + 2);
  await expect(page.getByTestId("rv-level")).toHaveAttribute("aria-valuetext", /^11\.[45] °C$/);

  // one day against the trend: the station note is on the chart itself (it shows on every screen)
  await startAt(page, 5, "cold", (e) => P(e, "hot") === 0);
  await expect(page.getByTestId("rv-station-note")).toContainText("Coldest day in 10 years: −9 °C");
  expect(errors).toEqual([]);
});

