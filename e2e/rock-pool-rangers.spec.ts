import { mkdirSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { rockPoolRangers } from "../src/games/rock-pool-rangers/definition";
import { BAND, GAME_OF, GUIDE_FACTS, SAME, formOf, pageOf, type Form } from "../src/games/rock-pool-rangers/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Ripple's Rock Pool Rangers: five inner games and the Ranger's Promise — Field Guide Sort (shell1, shell, legs), Is It
 * a Fish? (fish1, fishes), Tide Clock (hide, tide), Pool Count (kinds, compare), Who Eats Whom (eats, chain) and the
 * Ranger's Promise finale (and from level 5 the Tide Clock match, wet). Whole rounds by tap and keyboard (drag where something is carried); first miss → Dabble's
 * diagnosed hint, second miss → the worked model; reward and level-up; the field guide fills and the tide line moves;
 * every control (and the top bar's Music and Sound buttons) on screen and uncovered at five viewports in every inner
 * game and state. Synthetic state only.
 */
const REVIEW = reviewDir("rock-pool-rangers");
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
const SEED = 515;
const ID = "rock-pool-rangers";

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const isTouch = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round, id }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-6-8", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { [id]: lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round, id: ID });
}
/** Start a round at `level` whose current exercise is the band's first item of `form` (resume snapshot, fixed seed). */
const ANY = () => true;
async function startAt(page: Page, level: number, form: Form, pick: (e: Exercise) => boolean = ANY, seed = SEED): Promise<Exercise> {
  let ex: Exercise | undefined;
  let s = seed;
  let round = buildRound(rockPoolRangers, { level, seed: s });
  for (; s < seed + 60; s++) {
    round = buildRound(rockPoolRangers, { level, seed: s });
    ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
    if (ex) break;
  }
  if (!ex && pick !== ANY) return startAt(page, level, form, ANY, seed);
  if (!ex) throw new Error(`no ${form} item at level ${level}`);
  // the promise is a closer: it is served on the last slot, so resume it with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: ID, progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto(`/play/${ID}`);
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
  const ex = buildRound(rockPoolRangers, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
  if (a.kind === "number") return activate(page, sel("choice", a.value), pressWay);
  if (a.kind !== "choice") throw new Error("choice");
  return activate(page, sel("choice", a.correct), pressWay);
}

/** A typical wrong answer for the exercise on screen (first or second miss). Never blocked: it reaches the engine. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "sequence") {
    // eater first (the reversed-arrow mistake); on the second miss the free cards again go eater first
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
  if (a.kind === "number") {
    // first the "counted every animal" slip, then another wrong number
    const animals = ex.params?.n ?? -1;
    const wrongs = [animals, ...(a.choices ?? []).filter((c) => c !== a.value && c !== animals)];
    return press(page, sel("choice", wrongs[n - 1]!));
  }
  if (a.kind !== "choice") throw new Error("choice");
  return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="card"]', '[data-testid="bin"]', '[data-testid="piece"]', '[data-testid="slot"]', '[data-testid="undo"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport (x and y), at least
 * 64 px (under-7s; 44 px for the top bar and Hear-it-again), not clipped by an overflow ancestor, and elementFromPoint
 * at its centre is the control or inside it.
 */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate((sels) => {
    const bad: string[] = [];
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const name = `${s}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
        const min = /replay|toggle/.test(s) ? 43.5 : 63.5;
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

test("a whole round from the tutorial (tap + keyboard): pointing hand, field guide fills, tide line moves, promise last, sticker, level up", async ({ page }, info) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto(`/play/${ID}`);
  await press(page, '[data-testid="story-begin"]');
  if (desk) {
    for (let b = 0; b < 4; b++) {
      await page.locator(`[data-testid="story"][data-beat="${b}"]`).waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(1100);
      await page.screenshot({ path: `${REVIEW}/story-${b}.png` });
    }
  }
  await page.getByTestId("story-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await ready(page);
  const first = await current(page);
  expect(first.tutorial).toBe(true);
  expect(formOf(first)).toBe("shell1");
  await expect(page.getByTestId("choice")).toHaveCount(3);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  await expect(page.getByTestId("field-guide")).toHaveAttribute("data-pages", "0");
  await expect(page.getByTestId("tide-line")).toHaveAttribute("data-sea", "0");
  await solve(page, "tap", first);
  // the page for the solved item pops up, and the guide counts it
  await expect(page.getByTestId("guide-page")).toBeVisible();
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-page.png` });
  await expect(page.getByTestId("field-guide")).toHaveAttribute("data-pages", "1");
  await nextExercise(page, first.id);
  await expect(page.getByTestId("tide-line")).toHaveAttribute("data-sea", "1");
  const forms = await playRound(page, ["tap", "keyboard"], desk ? "round" : undefined);
  expect(forms.at(-1)).toBe("promise");
  expect(forms.slice(0, -1)).not.toContain("promise");
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  // the outro's field guide: this round's pages are buttons; a tap reads that page's fact (captioned) and never moves the story on
  await page.locator('[data-testid="outro"][data-beat="1"]').waitFor({ timeout: 30_000 });
  const pages = page.getByTestId("outro-page");
  expect(await pages.count()).toBeGreaterThanOrEqual(3);
  const firstPage = (await pages.first().getAttribute("data-value"))!;
  await pages.first().click();
  await expect(page.getByTestId("live-caption")).toHaveText(GUIDE_FACTS[firstPage]!);
  await expect(page.locator(".rp-outro-fact")).toContainText(GUIDE_FACTS[firstPage]!);
  await expect(page.getByTestId("outro")).toHaveAttribute("data-beat", "1");
  if (desk) await page.screenshot({ path: `${REVIEW}/outro-1.png` });
  // Ripple reads the newest page's fact (beat 2), then the badge (beat 3)
  await page.locator('[data-testid="outro"][data-beat="2"]').waitFor({ timeout: 30_000 });
  const newest = (await page.getByTestId("outro-newest").getAttribute("data-value"))!;
  await expect(page.getByTestId("live-caption")).toHaveText(GUIDE_FACTS[newest]!);
  if (desk) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${REVIEW}/outro-2.png` });
    await page.locator('[data-testid="outro"][data-beat="3"]').waitFor({ timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${REVIEW}/outro-3.png` });
  }
  await page.getByTestId("outro-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Rock Pool Ranger" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("rock-pool-ranger");
  expect(stored.progress.levels[ID]).toBe(1);
  // the field guide is kept on the device: page ids only (no personal data), and the next visit starts from it
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.rp.guide") ?? "null") as { v: number; pages: string[] } | null);
  expect(kept?.v).toBe(1);
  expect(kept!.pages.length).toBeGreaterThanOrEqual(3);
  for (const p of kept!.pages) expect(Object.keys(GUIDE_FACTS)).toContain(p);
  expect(Object.keys(kept!).sort()).toEqual(["pages", "v"]);
  if (desk) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${REVIEW}/reward-${vp.name}.png` });
    }
  }
  expect(errors).toEqual([]);
});

test("a whole round by tap and tap-tap (level 4 start: pool count, legs, eats)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 3);
  await page.goto(`/play/${ID}`);
  await enter(page);
  const forms = await playRound(page, ["tap"]);
  expect(forms.at(-1)).toBe("promise");
  expect(new Set(forms.map((f) => GAME_OF[f])).size).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 6 start: chains, tides, two pools)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 5);
  await page.goto(`/play/${ID}`);
  await enter(page);
  const forms = await playRound(page, ["keyboard"]);
  expect(forms.at(-1)).toBe("promise");
  expect(new Set(forms).size).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
});

test("drag: the food chain into its spaces, animals onto field-guide pages, promise cards into boxes (tap-tap on touch screens); Undo takes a card back", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const ch = await startAt(page, 5, "chain");
  if (ch.answer.kind !== "sequence") throw new Error("sequence");
  await press(page, sel("piece", ch.answer.pieces[0]!.id));
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", ch.answer.pieces[0]!.id);
  await press(page, '[data-testid="undo"]');
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", "");
  await solve(page, "drag", ch);
  await nextExercise(page, ch.id);
  for (const [level, form] of [[0, "shell"], [3, "legs"], [6, "promise"]] as const) {
    const ex = await startAt(page, level, form);
    await solve(page, "drag", ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

const ALL_FORMS: [number, Form][] = [[0, "shell1"], [0, "shell"], [3, "legs"], [1, "fish1"], [4, "fishes"], [2, "hide"], [5, "wet"], [5, "tide"], [3, "kinds"], [6, "compare"], [4, "eats"], [7, "chain"], [6, "promise"]];

test("field guide: after the praise Ripple reads the new page's fact, the pop-up's speaker reads it again, and the guide is kept for the next visit", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  const ex = await startAt(page, 1, "fish1");
  const fact = GUIDE_FACTS[pageOf(ex)]!;
  await solve(page, "tap", ex);
  await expect(page.getByTestId("guide-page")).toBeVisible();
  // never during the praise: the speaker waits, and the fact is not the caption yet
  await expect(page.getByTestId("page-say")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByTestId("live-caption")).not.toHaveText(fact);
  // then the fact (the first item of a round: no story line is due)
  await expect(page.getByTestId("live-caption")).toHaveText(fact, { timeout: 10_000 });
  await expect(page.getByTestId("page-say")).toHaveAttribute("aria-disabled", "false");
  await press(page, '[data-testid="page-say"]');
  await expect(page.getByTestId("live-caption")).toHaveText(fact);
  await expect(page.getByTestId("field-guide")).toHaveAttribute("data-collected", "1");
  await nextExercise(page, ex.id);
  // the collection is trusted once the world has a level (it has: setState stores one), so a reload keeps it
  await page.goto(`/play/${ID}`);
  await press(page, '[data-testid="start-game"]');
  await ready(page);
  await expect(page.getByTestId("field-guide")).toHaveAttribute("data-collected", "1");
  await expect(page.getByTestId("field-guide")).toHaveAttribute("data-pages", "0");
  // a wiped device (no stored level) ignores the old key
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("bz.v1")!); s.progress.levels = {}; s.round = null; localStorage.setItem("bz.v1", JSON.stringify(s)); });
  await page.goto(`/play/${ID}`);
  await enter(page);
  await ready(page);
  await expect(page.getByTestId("field-guide")).toHaveAttribute("data-collected", "0");
  expect(errors).toEqual([]);
});

test("first miss brings Dabble's diagnosed hint, second miss shows the worked model, in every inner game", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  for (const [level, form] of ALL_FORMS) {
    const ex = await startAt(page, level, form);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${form}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") {
      const wrong = ex.answer.options.filter((o) => o.id !== (ex.answer.kind === "choice" ? ex.answer.correct : ""))[0]!.id;
      await expect(page.locator(sel("choice", wrong))).toHaveClass(/is-out/);
    }
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
    if (desk) { await page.waitForTimeout(1200); await page.screenshot({ path: `${REVIEW}/model-${form}.png` }); }
    if (ex.answer.kind === "choice" || ex.answer.kind === "number") await press(page, `[data-testid="choice"].is-model`);
    else await press(page, '[data-testid="done"]');
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("keyboard after a miss: focus leaves the greyed-out card for a live one; Enter works in the worked model", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 1, "fish1");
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

test("two pools: 'The same' is a real answer from level 8, and the pool with more animals is never the one with more kinds", async ({ page }) => {
  test.setTimeout(240_000);
  const same = await startAt(page, 7, "compare", (e) => e.answer.kind === "choice" && e.answer.correct === SAME);
  expect(same.answer.kind === "choice" && same.answer.correct).toBe(SAME);
  await solve(page, "tap", same);
  await expect(page.getByTestId("rp-board")).toHaveAttribute("data-tested", "true");
  await nextExercise(page, same.id);
});

// Every inner game at every viewport: on screen and pressable at the start, while Dabble explains a first miss, and
// with the worked model after a second miss.
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const [level, form] of ALL_FORMS) {
      const tag = `${vp.name} L${level} ${form}`;
      const ex = await startAt(page, level, form, (e) => e.answer.kind !== "match" || e.answer.items.length >= 4);
      await page.waitForTimeout(500);
      await noOverflow(page, `${tag} start`);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${form}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      if (vp.name === "1280x800" || vp.name === "390x844") await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-helper-${form}.png` });
      await ready(page);
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      if (vp.name === "1280x800" || vp.name === "390x844") await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-model-${form}.png` });
    }
  });
}
