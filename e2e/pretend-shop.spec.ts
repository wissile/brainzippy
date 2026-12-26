import { mkdirSync, readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { pretendShop } from "../src/games/pretend-shop/definition";
import { BAND, modeOf, nOf, type Mode } from "../src/games/pretend-shop/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Budge's Pretend Shop: six inner games in Budge's pretend toy shop — Penny Pay (pay, a friend's purse), Coin Sort
 * (sort, name), What Can We Buy?, Saving Jar, Picnic Packing (need, pack) — and the Closing Time finale. Whole rounds
 * by tap, drag and keyboard; the shelf empties one toy per solved item; first miss → Puff's diagnosed clue (captioned
 * while muted), second miss → the worked model, finished by the child; pre-readers hear the options (read-out and
 * press-and-hold); every control (and the top bar's Music and Sound) on screen and uncovered at six viewports in every
 * inner game and state, checked at its centre and four inner points, with the app's fonts and with the fallback font CI
 * measures with; text ≥ 12 px; reduced motion. Synthetic state only.
 */
const REVIEW = reviewDir("pretend-shop");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/pretend-shop/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
type Way = "tap" | "drag" | "keyboard";
const SEED = 4711;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const isTouch = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);
const usesReady = (ex: Exercise) => modeOf(ex) === "sort" || modeOf(ex) === "pack";

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "pretend-shop": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true, seed = SEED) {
  let ex: Exercise | undefined;
  let s = seed;
  for (; s < seed + 80 && !ex; s++) ex = buildRound(pretendShop, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} item at level ${level}`);
  const round = buildRound(pretendShop, { level, seed: s });
  // Closing Time is a closer: it is served on the last slot, so resume it with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "pretend-shop", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/pretend-shop");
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
  const ex = buildRound(pretendShop, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
const counterCount = async (page: Page) => Number(await page.getByTestId("ps-board").getAttribute("data-count"));
/** Penny Pay: put pennies on the counter (or take them back) until `target` are there. */
async function setCounter(page: Page, target: number, way: Way = "tap") {
  for (let guard = 0; guard < 14; guard++) {
    const c = await counterCount(page);
    if (c === target) return;
    await activate(page, c < target ? '[data-testid="penny"]' : '[data-testid="undo"]', way);
    await expect.poll(() => counterCount(page)).toBe(c < target ? c + 1 : c - 1);
  }
}

/** Solve the exercise on screen the given way (drag where there is something to carry; tap on touch screens). */
async function solve(page: Page, way: Way, ex: Exercise) {
  if (way === "drag" && (await isTouch(page))) way = "tap";
  const one = way === "drag" ? "tap" : way;
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "pay") {
    await setCounter(page, nOf(ex), one);
    return activate(page, '[data-testid="done"]', one);
  }
  if (m === "purse" || m === "count") {
    if (a.kind !== "number") throw new Error("number");
    for (let i = 0; i < nOf(ex); i++) {
      await activate(page, sel("count", i), one);
      await expect(page.locator(sel("count", i))).toHaveAttribute("data-touched", "true");
    }
    return activate(page, sel("choice", a.value), one);
  }
  if (m === "sort" || m === "pack") {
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
  if (a.kind === "number") return activate(page, sel("choice", a.value), one);
  if (a.kind !== "choice") throw new Error("choice");
  return activate(page, sel("choice", a.correct), one);
}

/** A typical wrong answer for the exercise on screen (first or second miss). Never blocked: it reaches the engine. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "pay") {
    const want = nOf(ex);
    await setCounter(page, n === 1 ? want + 1 : want >= 2 ? want - 1 : want + 2);
    return press(page, '[data-testid="done"]');
  }
  if (m === "sort" || m === "pack") {
    if (a.kind !== "match") throw new Error("match");
    const ts = a.targets.map((t) => t.id);
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; // a right one kept from the first miss
      await press(page, sel("toy", it.id));
      await press(page, sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!));
    }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "number") return press(page, sel("choice", a.choices!.filter((c) => c !== a.value)[n - 1]!));
  if (a.kind !== "choice") throw new Error("choice");
  await press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}

/** Press the glowing model (or Pay / Ready, which glow) to finish errorlessly. */
async function finishModel(page: Page, ex: Exercise) {
  if (modeOf(ex) === "pay" || usesReady(ex)) {
    await expect(page.getByTestId("done")).toHaveClass(/is-model/, { timeout: 20_000 });
    return press(page, '[data-testid="done"]');
  }
  return press(page, '[data-testid="choice"].is-model');
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="toy"]', '[data-testid="place"]', '[data-testid="penny"]', '[data-testid="count"]', '[data-testid="undo"]', '[data-testid="tag"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
/** The font CI measures with (DejaVu Sans, wider than Baloo 2 / Nunito): layouts must fit both, with slack. */
const FALLBACK_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const SMALL_OK = ["replay", "music-toggle", "sound-toggle"]; // grown-up / top-bar controls: 44 px; play controls: 64 px
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport, at least 64 px
 * (pre-readers; 44 px for the top bar), not clipped by an overflow ancestor, and elementFromPoint at its centre AND four
 * inner points (25 % / 75 % across and down; a round coin's corners are outside it, so coins use points inside the
 * circle) is the control or inside it.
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
        const round = getComputedStyle(e).borderRadius === "50%";
        const f = round ? 0.32 : 0.25;
        const qx = [r.left + r.width * f, r.left + r.width * (1 - f)];
        const qy = [r.top + r.height * f, r.top + r.height * (1 - f)];
        const pts = [[r.left + r.width / 2, r.top + r.height / 2], [qx[0]!, qy[0]!], [qx[1]!, qy[0]!], [qx[0]!, qy[1]!], [qx[1]!, qy[1]!]];
        const covered = pts.map(([x, y]) => document.elementFromPoint(x!, y!)).filter((h) => !h || !(h === e || e.contains(h)));
        if (covered.length) bad.push(`${name}: ${covered.length}/5 points covered by ${[...new Set(covered.map((h) => (h ? `${h.tagName.toLowerCase()}.${String(h.getAttribute("class") ?? "").split(" ")[0]}` : "nothing")))].join(",")}`);
      }
    return bad;
  }, { sels: CONTROLS, small: SMALL_OK });
}
/** Visible text on the board (tags, number cards, bag words, badges): every piece ≥ 12 px; no badge covers a card's words. */
async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const walk = document.createTreeWalker(document.querySelector(".ps-wrap") ?? document.body, NodeFilter.SHOW_TEXT);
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
    // a ✓ / ✗ badge never sits on a card's words or tag
    for (const b of Array.from(document.querySelectorAll<HTMLElement>(".ps-result"))) {
      const br = b.getBoundingClientRect();
      const card = b.closest(".ps-pick");
      for (const w of Array.from(card?.querySelectorAll<HTMLElement>(".ps-tag, .ps-num, .ps-bag-word") ?? [])) {
        const wr = w.getBoundingClientRect();
        if (br.left < wr.right - 1 && wr.left < br.right - 1 && br.top < wr.bottom - 1 && wr.top < br.bottom - 1) bad.push(`badge covers "${w.textContent?.trim()}"`);
      }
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
const focusedTestid = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid ?? document.activeElement?.tagName ?? "");

async function playRound(page: Page, ways: Way[], shotPrefix?: string, checkFocus = false) {
  const modes: Mode[] = [];
  for (let i = 0; i < BAND; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page);
    const ex = await current(page);
    modes.push(modeOf(ex));
    if (checkFocus) {
      // a new board puts keyboard focus on its first usable control (never body, never an inert control)
      await expect.poll(() => focusedTestid(page), { timeout: 5_000, message: `${ex.id} focus` }).toMatch(/^(penny|count|toy|choice)$/);
    }
    if (shotPrefix) await page.screenshot({ path: `${REVIEW}/${shotPrefix}-${i}-${modeOf(ex)}.png` });
    const before = Number(await page.getByTestId("shelf").getAttribute("data-done"));
    await solve(page, ways[i % ways.length]!, ex);
    // a friend takes one more toy home for the solved item
    if (i < BAND - 1) await expect(page.getByTestId("shelf")).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
    await nextExercise(page, ex.id);
  }
  return modes;
}

test("a whole round from the tutorial by tap: pointing hand, the shelf empties a toy per item, Closing Time last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/pretend-shop");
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
  await expect(page.getByTestId("shelf")).toHaveAttribute("data-done", "0");
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  const modes = await playRound(page, ["tap"], desk ? "round" : undefined);
  expect(modes[0]).toBe("pay");
  expect(modes.at(-1)).toBe("count");
  expect(modes.slice(0, -1)).not.toContain("count");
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
  await expect(page.getByRole("heading", { name: "Shop Helper" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("shop-helper");
  expect(stored.progress.levels["pretend-shop"]).toBe(1);
  if (desk) await page.screenshot({ path: `${REVIEW}/reward.png` });
  expect(errors).toEqual([]);
});

test("a whole round with drag where there is something to carry (level 7 start: pack and coin sort by drag, the rest by tap)", async ({ page }) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  await setState(page, 6);
  await page.goto("/play/pretend-shop");
  await enter(page);
  const modes = await playRound(page, ["drag"]);
  expect(modes.at(-1)).toBe("count");
  expect(modes).toContain("sort");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(6);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 8 start: every form at its hardest); every new board puts focus on its first control", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  await setState(page, 7);
  await page.goto("/play/pretend-shop");
  // a keyboard user from the first key: start and skip the story by keyboard (the runner and the boards only move focus
  // for keyboard users)
  const begin = page.getByTestId("story-begin");
  await begin.waitFor({ timeout: 30_000 });
  await begin.focus();
  await page.keyboard.press("Enter");
  const skip = page.getByTestId("story-skip");
  await skip.or(screen(page)).first().waitFor({ timeout: 30_000 });
  if (await skip.isVisible()) {
    await skip.focus();
    await page.keyboard.press("Enter");
  }
  const modes = await playRound(page, ["keyboard"], undefined, true);
  expect(modes.at(-1)).toBe("count");
  expect(new Set(modes).size).toBeGreaterThanOrEqual(7);
  expect(errors).toEqual([]);
});

// Every inner game and form: level, kind, which item.
const CASES: [number, Mode, ((e: Exercise) => boolean)?][] = [
  [0, "pay"], [0, "purse"], [0, "count"], [1, "sort"], [2, "buy"], [3, "jar"], [4, "name"], [5, "need"], [5, "count"],
  [6, "sort"], [6, "name"], [7, "pack"], [7, "pack", (e) => e.id.includes("-rainmud-")], [7, "pay", (e) => nOf(e) >= 6], [7, "count"],
];
test("first miss: Puff's diagnosed hint and the board's own nudge; second miss models the answer, in every inner game", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  for (const [level, mode, pick] of CASES) {
    const ex = await startAt(page, level, mode, pick);
    const tag = `L${level}-${mode}${pick ? "-b" : ""}`;
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${tag}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") {
      const a = ex.answer;
      await expect(page.locator(sel("choice", a.options.filter((o) => o.id !== a.correct)[0]!.id))).toHaveClass(/is-out/);
    }
    if (ex.answer.kind === "number" && ex.answer.choices) await expect(page.locator(sel("choice", ex.answer.choices.filter((c) => c !== (ex.answer as { value: number }).value)[0]!))).toHaveClass(/is-out/);
    if (mode === "buy") await expect(page.getByTestId("compare")).toContainText("not enough");
    if (mode === "pay") await expect(page.locator('[data-testid="extra"] [data-testid="result"]')).toHaveCount(1);
    if (mode === "sort" || mode === "pack") await expect(page.getByTestId("toy").first()).toBeVisible(); // the misplaced ones came back
    if (desk) await page.screenshot({ path: `${REVIEW}/after-hint-${tag}.png` });
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator('.is-model:visible, [data-testid="done"].is-model').first()).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/model-${tag}.png` });
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("the first-miss line is the diagnosed one, captioned while muted (Penny Pay: one penny too many → 'more pennies than dots'); no stale green-button cue after a miss", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 1, "pay");
  await setCounter(page, nOf(ex) + 1);
  await press(page, '[data-testid="done"]');
  await expect(page.getByTestId("live-caption")).toHaveText(LINES["ps.hint.more"]!.text, { timeout: 20_000 });
  await ready(page);
  // the child takes the extra penny back and pays: right
  await expect(page.locator('[data-testid="extra"]')).toHaveCount(1);
  await setCounter(page, nOf(ex));
  await press(page, '[data-testid="done"]');
  await nextExercise(page, ex.id);
  // a coin sort: a miss sends the wrong coins back; the green-button cue never speaks for the pruned board
  const sort = await startAt(page, 1, "sort");
  await missOnce(page, sort, 1);
  await expect(page.getByTestId("live-caption")).toHaveText(/The (penny|quarter)/, { timeout: 20_000 });
  await ready(page);
  await page.waitForTimeout(2500);
  await expect(page.getByTestId("live-caption")).not.toHaveText(LINES["ps.check"]!.text);
  await expect(page.getByTestId("done")).toHaveAttribute("aria-disabled", "true");
});

test("counting: the clue tells 'touch each penny' from 'the last number tells how many'; touched pennies leave the Tab order", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 0, "count");
  if (ex.answer.kind !== "number") throw new Error("number");
  const wrong = ex.answer.choices!.find((c) => c !== (ex.answer as { value: number }).value)!;
  await press(page, sel("choice", wrong));
  await expect(page.getByTestId("live-caption")).toHaveText(LINES["ps.hint.count.touch"]!.text, { timeout: 20_000 });
  await ready(page);
  for (let i = 0; i < nOf(ex); i++) await press(page, sel("count", i));
  await expect(page.locator(sel("count", 0))).toHaveAttribute("tabindex", "-1");
  await expect(page.getByTestId("ps-board")).toHaveAttribute("data-touched", String(nOf(ex)));
  await press(page, sel("choice", ex.answer.value));
  await nextExercise(page, ex.id);
});

test("pre-readers hear every option: the read-out names the things after the prompt, and press-and-hold names one without choosing it", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "pointer hold");
  test.setTimeout(240_000);
  const ex = await startAt(page, 5, "need");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const names = ex.answer.options.map((o) => LINES[o.say!]!.text);
  // the read-out: each option's name is captioned in turn (the reading option gets a ring)
  await expect(page.getByTestId("live-caption")).toHaveText(names[0]!, { timeout: 20_000 });
  await expect(page.locator(".ps-pick.is-reading")).toHaveCount(1);
  await expect(page.getByTestId("live-caption")).toHaveText(names[2]!, { timeout: 20_000 });
  // press and hold the second option: its name, and nothing is chosen
  await page.waitForTimeout(1500);
  const box = (await page.locator(sel("choice", ex.answer.options[1]!.id)).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await expect(page.getByTestId("live-caption")).toHaveText(names[1]!, { timeout: 10_000 });
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
  await expect(page.locator(sel("choice", ex.answer.options[1]!.id))).not.toHaveClass(/is-out/);
  // a toy's hold says its name, then its tag's dots
  const buy = await startAt(page, 2, "buy");
  if (buy.answer.kind !== "choice") throw new Error("choice");
  await page.waitForTimeout(9000); // let the read-out finish
  const o = buy.answer.options[0]!;
  const b2 = (await page.locator(sel("choice", o.id)).boundingBox())!;
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await expect(page.getByTestId("live-caption")).toHaveText(LINES[o.say!]!.text, { timeout: 10_000 });
  await expect(page.getByTestId("live-caption")).toHaveText(/This tag has \d dots?\./, { timeout: 10_000 });
});

test("keyboard: Enter on a penny moves one penny (never pays), Backspace takes it back; after a miss focus leaves the greyed answer; Enter works on the model", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(240_000);
  const ex = await startAt(page, 1, "pay");
  await page.locator('[data-testid="penny"]').first().focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => counterCount(page)).toBe(1);
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
  await page.keyboard.press("Enter");
  await expect.poll(() => counterCount(page)).toBe(2);
  await page.keyboard.press("Backspace");
  await expect.poll(() => counterCount(page)).toBe(1);
  expect(await focusedTestid(page)).toBe("penny");
  await setCounter(page, nOf(ex), "keyboard");
  await activate(page, '[data-testid="done"]', "keyboard");
  await nextExercise(page, ex.id);

  const j = await startAt(page, 3, "jar");
  if (j.answer.kind !== "number") throw new Error("number");
  const [w1, w2] = j.answer.choices!.filter((c) => c !== (j.answer as { value: number }).value);
  await activate(page, sel("choice", w1!), "keyboard");
  await ready(page);
  const focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.value ?? "");
  expect(focused).not.toBe(String(w1));
  await activate(page, sel("choice", w2!), "keyboard");
  await ready(page);
  await expect(page.locator(sel("choice", j.answer.value))).toBeFocused();
  // only the glowing card can be pressed with the model showing
  await expect(page.locator('[data-testid="choice"][tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press("Enter");
  await nextExercise(page, j.id);
});

test("reduced motion: nothing loops on the board, the jar is full at once, the model is a dashed ring and still shows the focus ring", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project is enough for a CSS media path");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ex = await startAt(page, 3, "jar");
  if (ex.answer.kind !== "number") throw new Error("number");
  const [w1, w2] = ex.answer.choices!.filter((c) => c !== (ex.answer as { value: number }).value);
  await press(page, sel("choice", w1!));
  await ready(page);
  await press(page, sel("choice", w2!));
  await answering(page);
  await page.waitForTimeout(600);
  const glow = page.locator('[data-testid="choice"].is-model');
  // the model's still cue is a dashed ring (::after), leaving the outline free for the keyboard focus ring (QA M5)
  const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { ring: getComputedStyle(e, "::after").borderTopStyle, anim: c.animationName }; });
  expect(st.ring).toBe("dashed");
  expect(st.anim).toBe("none");
  // a keyboard user reaching the model by Tab sees the solid ink focus ring on top of the still cue
  for (let i = 0; i < 40 && !(await glow.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  expect(await glow.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  const loops = await page.evaluate(() => document.getAnimations().filter((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity && !!t?.closest(".ps-wrap, .ps-tray");
  }).length);
  expect(loops).toBe(0);
  await page.screenshot({ path: `${REVIEW}/reduced-motion-model.png` });
  await press(page, '[data-testid="choice"].is-model');
  // reduced motion: the jar is full at once, every empty space filled
  await expect(page.getByTestId("ps-board")).toHaveAttribute("data-days", String(ex.answer.value), { timeout: 3_000 });
});

// Every inner game at every viewport: on screen and pressable at the start, while Puff explains a first miss, after
// it, and with the worked model after a second miss; text ≥ 12 px throughout.
const SWEEP: [number, Mode, ((e: Exercise) => boolean)?][] = CASES;
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered (5 points) and text ≥ 12 px, before a miss, with the helper, after it and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_800_000);
    await page.setViewportSize(vp);
    const shoot = vp.name === "390x844" || vp.name === "863x360" || vp.name === "1280x800" || vp.name === "360x780";
    const all: string[] = [];
    for (const [level, mode, pick] of SWEEP) {
      const tag = `${vp.name} L${level} ${mode}`;
      const name = `${mode}-L${level}${pick ? "-b" : ""}`;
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
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} helper: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-helper.png` });
      await ready(page);
      await page.waitForTimeout(1200);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} after hint: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} after hint text: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-after.png` });
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} model: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} model text: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-model.png` });
    }
    console.log(`LAYOUT ${vp.name}\n${all.join("\n") || "(no problems)"}`);
    expect(all).toEqual([]);
  });
}
