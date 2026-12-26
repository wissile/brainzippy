import { mkdirSync, readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { AnswerValue, Exercise } from "../src/engine/types";
import { threeJars } from "../src/games/three-jars/definition";
import { BAND, GAME_OF, formOf, goalKindOf, splitOf, type Form } from "../src/games/three-jars/generator";
import { hintFor } from "../src/games/three-jars/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Budge's Three Jars: Coin Detective (value, most, match), Count the Jar (same, mixed), Toy Fair (buy, enough, more),
 * Camping Trip (sort), Split the Jars (halves, plan) and the Goal Chart finale (coins, 10¢, $1, head start, two savers).
 * Whole rounds by tap, by keyboard only and with drag; first miss → the diagnosed hint (captioned while muted), second
 * miss → the worked model; reduced motion; text ≥ 12 px; every control on screen, ≥ 64 px (44 px for the top bar) and
 * uncovered at its centre and four inner points at six viewports, at the start, with the helper, after the first miss
 * and with the model. Synthetic state only.
 */
const REVIEW = reviewDir("three-jars");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/three-jars/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
type Way = "tap" | "drag" | "keyboard";
const SEED = 1225;
const ID = "three-jars";
const DRAGGABLE: readonly Form[] = ["match", "sort", "halves", "plan"];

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
const ANY = () => true;
/** Start a round at `level` whose current exercise is the band's first item of `form` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, form: Form, pick: (e: Exercise) => boolean = ANY, seed = SEED): Promise<Exercise> {
  let ex: Exercise | undefined;
  let s = seed;
  let round = buildRound(threeJars, { level, seed: s });
  for (; s < seed + 80; s++) {
    round = buildRound(threeJars, { level, seed: s });
    ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
    if (ex) break;
  }
  if (!ex) throw new Error(`no ${form} item at level ${level}`);
  // the Goal Chart is a closer: it is served on the last slot, so resume it with seven results already in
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
  const ex = buildRound(threeJars, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
  const [ax, ay, bx, by] = [a.x + a.width / 2, a.y + a.height / 2, b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(ax + ((bx - ax) * i) / 12, ay + ((by - ay) * i) / 12);
  await page.mouse.up();
  await page.waitForTimeout(80);
}
/** Coins the split puts in the asked jar for `cents`. */
const coinsFor = (ex: Exercise, cents: number) => cents / splitOf(ex).coin;

/** Put things on targets (match, sort) the given way, then press Ready. */
async function placeAll(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [item, target] of Object.entries(pairs)) {
    // things checked right after a miss stay locked in place (no longer in the pool)
    if ((await page.locator(sel("item", item)).count()) === 0) continue;
    if (way === "drag") await dragTo(page, sel("item", item), sel("target", target));
    else {
      await activate(page, sel("item", item), way);
      await activate(page, sel("target", target), way);
    }
  }
  await activate(page, '[data-testid="done"]', way === "drag" ? "tap" : way);
}
/** Move n coins into the asked jar, then press Ready. */
async function fillJar(page: Page, n: number, way: Way) {
  for (let i = 0; i < n; i++) {
    const coin = '[data-testid="item"]:not([aria-disabled="true"])';
    if (way === "drag") await dragTo(page, coin, '[data-testid="target"]');
    else await activate(page, coin, way);
  }
  await activate(page, '[data-testid="done"]', way === "drag" ? "tap" : way);
}

/** Solve the exercise on screen the given way (drag on the boards that place things; tap on touch screens). */
async function solve(page: Page, way: Way, ex: Exercise) {
  if (way === "drag" && (await isTouch(page))) way = "tap";
  const a = ex.answer;
  if (way === "drag" && !DRAGGABLE.includes(formOf(ex))) way = "tap";
  if (a.kind === "match") return placeAll(page, a.pairs as Record<string, string>, way);
  if (a.kind === "number" && !a.choices) return fillJar(page, coinsFor(ex, a.value), way);
  if (a.kind === "number") return activate(page, sel("choice", a.value), way);
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), way);
  throw new Error(`kind ${a.kind}`);
}

/** A typical wrong answer (first or second miss) and the value it submits. Never blocked: it reaches the engine. */
function wrongValue(ex: Exercise, n: 1 | 2): AnswerValue {
  const a = ex.answer;
  if (a.kind === "choice") return a.options.filter((o) => o.id !== a.correct)[n - 1]!.id;
  if (a.kind === "number" && a.choices) return a.choices.filter((c) => c !== a.value)[n - 1]!;
  if (a.kind === "number") {
    const s = splitOf(ex);
    // first miss: one coin too few (or too many when the part is one coin); second: one coin more
    const few = a.value - s.coin;
    return n === 1 ? (few > 0 ? few : a.value + s.coin) : a.value + s.coin;
  }
  if (a.kind === "match") {
    const first = a.items[n - 1]!.id;
    const other = a.targets.find((t) => t.id !== a.pairs[first] && !Object.values(a.pairs).includes(t.id))?.id ?? a.targets.find((t) => t.id !== a.pairs[first])!.id;
    return { ...a.pairs, [first]: other };
  }
  throw new Error("kind");
}
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const v = wrongValue(ex, n);
  if (a.kind === "match" && n === 2) {
    // the second miss: the first thing still in the pool goes on another wrong target, the rest on their own
    const free: string[] = [];
    for (const it of a.items) if ((await page.locator(sel("item", it.id)).count()) > 0) free.push(it.id);
    const first = free[0]!;
    const wrong = a.targets.map((t) => t.id).filter((t) => t !== a.pairs[first]);
    const used = (wrongValue(ex, 1) as Record<string, string>)[first];
    const pairs = { ...a.pairs, [first]: wrong.find((t) => t !== used) ?? wrong[0]! };
    return placeAll(page, Object.fromEntries(free.map((id) => [id, pairs[id]!])), "tap");
  }
  if (a.kind === "match") return placeAll(page, v as Record<string, string>, "tap");
  if (a.kind === "number" && !a.choices) return fillJar(page, coinsFor(ex, v as number), "tap");
  return press(page, sel("choice", v as string | number));
}
async function finishModel(page: Page, ex: Exercise) {
  if (ex.answer.kind === "match") return press(page, '[data-testid="done"]');
  return press(page, ".is-model");
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="item"]', '[data-testid="target"]', '[data-testid="touch"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
const SMALL_OK = ["replay", "music-toggle", "sound-toggle"];
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport, at least 64 px
 * (under-7s; 44 px for the top bar), not clipped by an overflow ancestor, and elementFromPoint at its centre AND four
 * inner points (25 % / 75 % across and down) is the control or inside it.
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
/** Visible text on the board, the strip and the tray: never under 12 px (SVG text measured by its rendered size). */
async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".tj-wrap *, .tj-numbers *, .tj-ready *"))) {
      if (el.closest(".sr-only") || el.closest("[class*='critter']") || el.closest(".tj-saved")) continue;
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!own) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (el instanceof SVGGraphicsElement) {
        const px = parseFloat(getComputedStyle(el).fontSize) * Math.abs(el.getScreenCTM()?.a ?? 1);
        if (px < 11.95) bad.push(`${el.tagName}.${el.getAttribute("class")} "${el.textContent}": ${px.toFixed(1)} px`);
      } else {
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 12) bad.push(`${el.tagName}.${el.className} "${el.textContent?.slice(0, 20)}": ${fs} px`);
      }
    }
    return bad;
  });
}
/** Words never spill out of their box or get cut off, and a result mark never covers words or a picture. */
async function clippedText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".tj-card-text, .tj-mark, .tj-slot-word, .tj-bag-word, .tj-thing-word, .tj-tag-chip, .tj-sign, .tj-plan-parts, .tj-jar-label, .tj-jar-sum, .tj-goal-tag, .tj-trip-word, .tj-num-n, .tj-val, .tj-fair-name, .tj-bar-row b"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const name = `${el.className.split(" ")[0]} "${(el.textContent ?? "").slice(0, 24)}"`;
      const em = parseFloat(getComputedStyle(el).fontSize);
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + em * 0.5) { bad.push(`${name}: cut off`); continue; }
      const host = el.closest("button, .tj-scene, .tj-strip, .tj-plan, .tj-trip-pic, .tj-chart") as HTMLElement | null;
      if (!host) continue;
      const b = host.getBoundingClientRect();
      if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) bad.push(`${name}: spills out of its box`);
    }
    for (const card of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="choice"], [data-testid="target"]'))) {
      const marks = Array.from(card.querySelectorAll<HTMLElement>(".tj-mark")).map((m) => m.getBoundingClientRect()).filter((m) => m.width > 0);
      if (!marks.length) continue;
      const others = Array.from(card.querySelectorAll<HTMLElement>(".tj-card-text, .tj-card-pic svg, .tj-val, .tj-tag-chip, .tj-slot-word, .tj-flip")).map((x) => ({ x, r: x.getBoundingClientRect() })).filter((o) => o.r.width > 0);
      const hit = (a: DOMRect, c: DOMRect) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2;
      for (const m of marks) for (const o of others) if (hit(m, o.r)) bad.push(`mark on ${card.dataset.value}: covers ${o.x.getAttribute("class") ?? o.x.tagName}`);
    }
    return bad;
  });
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
    const before = Number(await page.getByTestId("save-progress").getAttribute("data-done"));
    await solve(page, ways[i % ways.length]!, ex);
    // one more coin in Bobbo's Save jar for the solved item
    if (i < BAND - 1) await expect(page.getByTestId("save-progress")).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
    await nextExercise(page, ex.id);
  }
  return forms;
}

test("a whole round from the tutorial by tap: pointing hand, the Save jar fills a coin per item, the Goal Chart last, outro, sticker, level up", async ({ page }, info) => {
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
  expect(formOf(first)).toBe("value");
  await expect(page.getByTestId("choice")).toHaveCount(3);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  await expect(page.getByTestId("save-progress")).toHaveAttribute("data-done", "0");
  const forms = await playRound(page, ["tap"], desk ? "round" : undefined);
  expect(forms.at(-1)).toBe("goal");
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  if (desk) {
    for (let b = 0; b < 3; b++) {
      await page.locator(`[data-testid="outro"][data-beat="${b}"]`).waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${REVIEW}/outro-${b}.png` });
    }
  }
  await page.getByTestId("outro-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Jar Planner" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("jar-planner");
  expect(stored.progress.levels[ID]).toBe(1);
  if (desk) await page.screenshot({ path: `${REVIEW}/reward.png` });
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 6 start: sort, buy, count, halves, three equal jars, Goal Chart)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 5);
  await page.goto(`/play/${ID}`);
  await enter(page);
  const forms = await playRound(page, ["keyboard"]);
  expect(forms.at(-1)).toBe("goal");
  expect(new Set(forms.map((f) => GAME_OF[f])).size).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test("a whole round with drag (level 7 start: coins into the jars, things into bags); tap on touch screens", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 6);
  await page.goto(`/play/${ID}`);
  await enter(page);
  const forms = await playRound(page, ["drag"]);
  expect(forms.at(-1)).toBe("goal");
  expect(forms.some((f) => DRAGGABLE.includes(f))).toBe(true);
  // and every draggable form on its own
  for (const [level, form] of [[8, "match"], [5, "sort"], [6, "halves"], [7, "plan"]] as const) {
    const ex = await startAt(page, level, form);
    await solve(page, "drag", ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

const ALL_FORMS: [number, Form, string?][] = [
  [0, "value"], [1, "most"], [8, "match"], [2, "same"], [11, "mixed"], [3, "buy"], [12, "enough"], [13, "more"], [5, "sort"], [6, "halves"], [7, "plan", "equal"], [14, "plan", "unequal"],
  [0, "goal", "coins"], [4, "goal", "dimes"], [10, "goal", "dollars"], [15, "goal", "start"], [16, "goal", "race"],
];
const pickKind = (tag?: string) => (e: Exercise) => !tag || (formOf(e) === "plan" ? (tag === "unequal") === splitOf(e).plan.save > 1 : goalKindOf(e) === tag);

test("first miss brings the diagnosed hint (captioned while muted), second miss shows the worked model, in every inner game", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  for (const [level, form, gk] of ALL_FORMS) {
    const ex = await startAt(page, level, form, pickKind(gk));
    const tag = `${form}${gk ? `-${gk}` : ""}`;
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    const line = hintFor({ exercise: ex, lastAnswer: wrongValue(ex, 1) });
    await expect(page.getByTestId("live-caption")).toHaveText(LINES[line]!.text, { timeout: 15_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${tag}.png` });
    await ready(page);
    if (ex.answer.kind === "choice" || (ex.answer.kind === "number" && ex.answer.choices)) await expect(page.locator(sel("choice", wrongValue(ex, 1) as string))).toHaveClass(/is-out/);
    if (desk) await page.screenshot({ path: `${REVIEW}/after1-${tag}.png` });
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 30_000 });
    if (desk) { await page.waitForTimeout(800); await page.screenshot({ path: `${REVIEW}/model-${tag}.png` }); }
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("keyboard: a new board focuses its first usable control; after a miss focus leaves the greyed-out card; Enter works in the model", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 1, "most");
  await page.keyboard.press("Tab");
  await page.locator(sel("choice", wrongValue(ex, 1) as string)).focus();
  await page.keyboard.press("Enter");
  await ready(page);
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-disabled"))).toBe("false");
  await page.locator(sel("choice", wrongValue(ex, 2) as string)).focus();
  await page.keyboard.press("Enter");
  await answering(page);
  await expect(page.locator(".is-model").first()).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains("is-model"))).toBe(true);
  await page.keyboard.press("Enter");
  await nextExercise(page, ex.id);
  // the next board (a fresh exercise) has focus on a live control, never on the body
  await ready(page);
  await expect.poll(() => page.evaluate(() => { const a = document.activeElement; return !!a && a !== document.body && a.getAttribute("aria-disabled") !== "true"; }), { timeout: 10_000 }).toBe(true);
  // a placing board: Tab lands on the coins, Enter picks one up, Enter on a card places it, Backspace takes it back
  const m = await startAt(page, 8, "match");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  if (m.answer.kind !== "match") throw new Error("match");
  const first = m.answer.items[0]!.id;
  await page.locator(sel("item", first)).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toBe("target");
  await page.keyboard.press("Enter");
  await expect(page.locator(sel("item", first))).toHaveCount(0);
  await page.keyboard.press("Backspace");
  await expect(page.locator(sel("item", first))).toHaveCount(1);
});

test("reduced motion: nothing loops on the board, the coin's value face fades in (no flip), and the model is a dashed border", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project is enough for a CSS media path");
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ex = await startAt(page, 0, "value");
  await missOnce(page, ex, 1);
  await ready(page);
  const tf = await page.locator(".tj-flip .back").first().evaluate((e) => getComputedStyle(e).transform);
  expect(tf === "none" || tf === "matrix(1, 0, 0, 1, 0, 0)").toBe(true);
  await missOnce(page, ex, 2);
  await answering(page);
  await page.waitForTimeout(600);
  const glow = page.locator('[data-testid="choice"].is-model');
  const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { border: c.borderTopStyle, anim: c.animationName }; });
  expect(st.border).toBe("dashed");
  expect(st.anim).toBe("none");
  const loops = await page.evaluate(() => document.getAnimations().filter((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity && !!t?.closest(".tj-wrap, .tj-numbers, .tj-ready");
  }).length);
  expect(loops).toBe(0);
});

test("captions while muted: the prompt, then Budge reads the cards (pre-readers); Hear it again reads them again", async ({ page }) => {
  test.setTimeout(120_000);
  await startAt(page, 5, "sort");
  // after the prompt, Budge reads the bags and the things (captioned)
  await expect.poll(async () => (await page.getByTestId("live-caption").textContent()) ?? "", { timeout: 20_000 }).toMatch(/^(Need for the trip|Fun extra)$/);
  await press(page, '[data-testid="replay"]');
  await expect.poll(async () => (await page.getByTestId("live-caption").textContent()) ?? "", { timeout: 20_000 }).toMatch(/Sort: need, or fun extra\?/);
  await expect.poll(async () => (await page.getByTestId("live-caption").textContent()) ?? "", { timeout: 20_000 }).toMatch(/^(Need for the trip|Fun extra)$/);
  // amounts in the tray are read too (Count the Jar)
  await startAt(page, 2, "same");
  await expect.poll(async () => (await page.getByTestId("live-caption").textContent()) ?? "", { timeout: 20_000 }).toMatch(/^\d+ cents?\.$/);
});

// Every inner game at every viewport: on screen and pressable at the start, with the hint, after it and with the
// worked model; text never under 12 px; marks never on words or pictures.
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered (5 points), text ≥ 12 px, before a miss, with the helper, after it and with the model, in the app font and in DejaVu Sans`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_800_000);
    await page.setViewportSize(vp);
    const shoot = vp.name === "390x844" || vp.name === "1280x800" || vp.name === "863x360" || vp.name === "360x780";
    const all: string[] = [];
    for (const [level, form, gk] of ALL_FORMS) {
      const tag = `${vp.name} L${level} ${form}${gk ? `-${gk}` : ""}`;
      const file = `${form}${gk ? `-${gk}` : ""}`;
      const ex = await startAt(page, level, form, pickKind(gk));
      await page.waitForTimeout(500);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} text: ${p}`));
      all.push(...(await clippedText(page)).map((p) => `${tag} words: ${p}`));
      await noOverflow(page, `${tag} start`).catch((e) => all.push(`${tag} start: ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${file}-start.png` });
      // CI measures with the fallback font (DejaVu Sans, wider than the app's fonts): the rest is checked with it
      await page.addStyleTag({ content: '*{font-family:"DejaVu Sans",sans-serif !important}' });
      await page.waitForTimeout(400);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start (DejaVu): ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} text (DejaVu): ${p}`));
      all.push(...(await clippedText(page)).map((p) => `${tag} words (DejaVu): ${p}`));
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} helper: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${file}-helper.png` });
      await ready(page);
      await page.waitForTimeout(900);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} after hint: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} text after: ${p}`));
      all.push(...(await clippedText(page)).map((p) => `${tag} words after (DejaVu): ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${file}-after.png` });
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} model: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} text model: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${file}-model.png` });
    }
    console.log(`LAYOUT ${vp.name}\n${all.join("\n") || "(no problems)"}`);
    expect(all).toEqual([]);
  });
}
