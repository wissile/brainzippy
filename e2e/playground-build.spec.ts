import { mkdirSync, readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { playgroundBuild } from "../src/games/playground-build/definition";
import { BAND, GAME_OF, formOf, type Form } from "../src/games/playground-build/generator";
import { hintFor } from "../src/games/playground-build/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Brix's Playground Build: Wish List (problem, rules, tap every rule), Plan Picker (pick, test, weak point), Seesaw
 * (down, lift, pivot, balance), Machine Yard (ramp, slide, pulley, two ropes, wheels) and Test Day (named fix; fix the
 * part that failed). Whole rounds by tap, by keyboard only and with drag on the seesaw; first miss → Rumble's diagnosed
 * hint (captioned while muted), second miss → the worked model; reduced motion; text ≥ 12 px; every control on screen,
 * ≥ 64 px (44 px for the top bar) and uncovered at its centre and four inner points at six viewports, at the start,
 * with the helper, after the first miss and with the model. Synthetic state only.
 */
const REVIEW = reviewDir("playground-build");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/playground-build/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
type Way = "tap" | "drag" | "keyboard";
const SEED = 1218;
const ID = "playground-build";
const DRAGGABLE: readonly Form[] = ["lift", "pivot", "balance"];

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
  let round = buildRound(playgroundBuild, { level, seed: s });
  for (; s < seed + 80; s++) {
    round = buildRound(playgroundBuild, { level, seed: s });
    ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
    if (ex) break;
  }
  if (!ex) throw new Error(`no ${form} item at level ${level}`);
  // Test Day is a closer: it is served on the last slot, so resume it with seven results already in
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
  const ex = buildRound(playgroundBuild, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
}

/** Solve the exercise on screen the given way (drag the rider, crate or log on the seesaw; tap on touch screens). */
async function solve(page: Page, way: Way, ex: Exercise) {
  if (way === "drag" && (await isTouch(page))) way = "tap";
  const a = ex.answer;
  if (a.kind === "set") {
    const w: Way = way === "drag" ? "tap" : way;
    for (const id of a.correct) {
      await activate(page, sel("choice", id), w);
      await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
    }
    return activate(page, '[data-testid="done"]', w);
  }
  if (a.kind !== "choice") throw new Error("choice");
  if (way === "drag" && DRAGGABLE.includes(formOf(ex))) return dragTo(page, '[data-testid="drag-token"]', sel("choice", a.correct));
  return activate(page, sel("choice", a.correct), way === "drag" ? "tap" : way);
}

/** A typical wrong answer (first or second miss). Never blocked: it reaches the engine. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "set") {
    const wrong = a.options.filter((o) => !a.correct.includes(o.id)).map((o) => o.id)[n - 1]!;
    await press(page, sel("choice", wrong));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}
const wrongId = (ex: Exercise, n: 1 | 2) => (ex.answer.kind === "choice" ? ex.answer.options.filter((o) => o.id !== (ex.answer as { correct: string }).correct)[n - 1]!.id : ex.answer.kind === "set" ? [ex.answer.options.filter((o) => !(ex.answer as { correct: readonly string[] }).correct.includes(o.id))[n - 1]!.id] : "");
async function finishModel(page: Page, ex: Exercise) {
  if (ex.answer.kind === "set") return press(page, '[data-testid="done"]');
  return press(page, '[data-testid="choice"].is-model');
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="drag-token"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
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
/** Visible text on the board and in the strip: never under 12 px (SVG text measured by its rendered height). */
async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".pg-wrap *, .pg-same-tray *, .pg-ready *"))) {
      if (el.closest(".sr-only") || el.closest("[class*='critter']")) continue;
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!own) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (el instanceof SVGGraphicsElement) {
        // the rendered size: the font size times the SVG's scale on screen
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
/** Words never spill out of their card or chip, and never get cut off (scroll size within the box). */
async function clippedText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".pg-card-text, .pg-rule-words, .pg-chip-word, .pg-mark, .pg-named-words, .pg-pile-tag, .pg-sign, .pg-chocks, .pg-panel-tag"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const name = `${el.className.split(" ")[0]} "${(el.textContent ?? "").slice(0, 24)}"`;
      // a word wider than its box, or lines taller than the box by more than a font's own overhang (half an em)
      const em = parseFloat(getComputedStyle(el).fontSize);
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + em * 0.5) { bad.push(`${name}: cut off`); continue; }
      const host = el.closest("button, .pg-rule-row, .pg-scene, .pg-strip") as HTMLElement | null;
      if (!host) continue;
      const b = host.getBoundingClientRect();
      if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) bad.push(`${name}: spills out of its box`);
      // never under the corner tick of a tap-every card
      const tick = host.querySelector(".pg-tick")?.getBoundingClientRect();
      if (tick && tick.width && r.right > tick.left + 1 && r.top < tick.bottom - 1) {
        const range = document.createRange();
        range.selectNodeContents(el);
        if (Array.from(range.getClientRects()).some((q) => q.right > tick.left + 1 && q.top < tick.bottom - 1 && q.width > 0)) bad.push(`${name}: under the tick`);
      }
    }
    // a result badge (and the tap-every box) never covers words, a number in a picture, or the other badge (QA H1, M1)
    for (const card of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="choice"]'))) {
      const badges = Array.from(card.querySelectorAll<HTMLElement>(".pg-mark, .pg-tick")).map((b) => ({ b, r: b.getBoundingClientRect() })).filter((x) => x.r.width > 0);
      if (!badges.length) continue;
      const texts: { t: string; r: DOMRect }[] = [];
      const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || !n.textContent?.trim() || el.closest(".pg-mark, .pg-tick")) continue;
        if (el instanceof SVGElement) {
          // an SVG label: its ink, not its line box (the box includes the font's ascent and descent)
          const b = el.getBoundingClientRect();
          if (b.width > 0) texts.push({ t: n.textContent.trim(), r: new DOMRect(b.left, b.top + b.height * 0.22, b.width, b.height * 0.56) });
          continue;
        }
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const q of Array.from(range.getClientRects())) if (q.width > 0) texts.push({ t: n.textContent.trim(), r: q });
      }
      const hit = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      for (const { b, r } of badges) {
        for (const t of texts) if (hit(r, t.r)) bad.push(`${b.className} on ${card.dataset.value}: covers "${t.t.slice(0, 20)}"`);
        for (const o of badges) if (o.b !== b && hit(r, o.r)) bad.push(`${b.className} on ${card.dataset.value}: overlaps ${o.b.className}`);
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
    const before = Number(await page.getByTestId("build-progress").getAttribute("data-done"));
    await solve(page, ways[i % ways.length]!, ex);
    // one more playground piece for the solved item
    if (i < BAND - 1) await expect(page.getByTestId("build-progress")).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
    await nextExercise(page, ex.id);
  }
  return forms;
}

test("a whole round from the tutorial by tap: pointing hand, the playground grows a piece per item, Test Day last, outro, sticker, level up", async ({ page }, info) => {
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
  expect(formOf(first)).toBe("problem");
  await expect(page.getByTestId("choice")).toHaveCount(3);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  await expect(page.getByTestId("build-progress")).toHaveAttribute("data-done", "0");
  const forms = await playRound(page, ["tap"], desk ? "round" : undefined);
  // a first-try round climbs to level 3, where Test Day checks the rules (levels 1–2: a named problem's fix)
  expect(["fix", "fixn"]).toContain(forms.at(-1));
  expect(forms.slice(0, -1)).not.toContain("fix");
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("outro-playground")).toHaveAttribute("data-done", "8");
  if (desk) { await page.waitForTimeout(900); await page.screenshot({ path: `${REVIEW}/outro-0.png` }); }
  await page.getByTestId("outro-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Playground Planner" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("playground-planner");
  expect(stored.progress.levels[ID]).toBe(1);
  if (desk) await page.screenshot({ path: `${REVIEW}/reward.png` });
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 6 start: weak point, slide, tap every rule, test, pivot, ramp, wheels, Test Day)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 5);
  await page.goto(`/play/${ID}`);
  await enter(page);
  const forms = await playRound(page, ["keyboard"]);
  expect(forms.at(-1)).toBe("fix");
  expect(new Set(forms.map((f) => GAME_OF[f])).size).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test("a whole round with drag on the seesaw (level 5 start: lift by dragging the rider, pivot by dragging the log); tap on touch screens", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 4);
  await page.goto(`/play/${ID}`);
  await enter(page);
  const forms = await playRound(page, ["drag"]);
  expect(forms.at(-1)).toBe("fix");
  expect(forms.some((f) => DRAGGABLE.includes(f))).toBe(true);
  // and every draggable form on its own: the token drops on a seat / spot card and the test runs
  for (const [level, form] of [[4, "lift"], [5, "pivot"], [7, "balance"]] as const) {
    const ex = await startAt(page, level, form);
    await solve(page, "drag", ex);
    await expect(page.getByTestId("pg-board")).toHaveAttribute("data-tested", "true");
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

const ALL_FORMS: [number, Form][] = [
  [0, "problem"], [0, "fixn"], [2, "rules"], [6, "rulesSet"], [3, "pick"], [5, "test"], [6, "weak"],
  [1, "down"], [4, "lift"], [5, "pivot"], [7, "balance"], [3, "ramp"], [6, "slide"], [4, "pulley"], [7, "ropes"], [5, "wheels"], [2, "fix"],
];

test("first miss brings Rumble's diagnosed hint (captioned while muted), second miss shows the worked model, in every inner game", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  for (const [level, form] of ALL_FORMS) {
    const ex = await startAt(page, level, form);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    // the diagnosed line is the one for that mistake, and it is captioned with sound off
    const line = hintFor({ exercise: ex, lastAnswer: wrongId(ex, 1) });
    await expect(page.getByTestId("live-caption")).toHaveText(LINES[line]!.text, { timeout: 15_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${form}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") await expect(page.locator(sel("choice", wrongId(ex, 1) as string))).toHaveClass(/is-out/);
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
    if (desk) { await page.waitForTimeout(1200); await page.screenshot({ path: `${REVIEW}/model-${form}.png` }); }
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("keyboard after a miss: focus leaves the greyed-out card for a live one; Enter works in the worked model", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 4, "lift");
  await page.locator(sel("choice", wrongId(ex, 1) as string)).focus();
  await page.keyboard.press("Enter");
  await ready(page);
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-disabled"))).toBe("false");
  await page.locator(sel("choice", wrongId(ex, 2) as string)).focus();
  await page.keyboard.press("Enter");
  await answering(page);
  await expect(page.locator(".is-model").first()).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains("is-model"))).toBe(true);
  await page.keyboard.press("Enter");
  await nextExercise(page, ex.id);
});

test("reduced motion: nothing loops on the board, the seesaw jumps to its end position, and the model is a dashed border (the focus ring stays solid)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project is enough for a CSS media path");
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ex = await startAt(page, 4, "lift");
  await missOnce(page, ex, 1);
  await ready(page);
  expect(await page.locator(".pg-scene .pg-tilt").first().evaluate((e) => getComputedStyle(e).transitionDuration)).toMatch(/^0s/);
  await missOnce(page, ex, 2);
  await answering(page);
  await page.waitForTimeout(600);
  const glow = page.locator('[data-testid="choice"].is-model');
  const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { border: c.borderTopStyle, anim: c.animationName }; });
  expect(st.border).toBe("dashed");
  expect(st.anim).toBe("none");
  // the outline stays free for the focus ring: focused, the glowing card shows the solid ink ring (QA L5)
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await glow.focus();
  const ring = await glow.evaluate((e) => { const c = getComputedStyle(e); return `${c.outlineStyle} ${c.outlineWidth}`; });
  expect(ring).toBe("solid 5px");
  const loops = await page.evaluate(() => document.getAnimations().filter((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity && !!t?.closest(".pg-wrap, .pg-same-tray");
  }).length);
  expect(loops).toBe(0);
});

test("the prompt and Brix's card reading are captioned with sound off", async ({ page }) => {
  test.setTimeout(120_000);
  await startAt(page, 2, "rules");
  // after the prompt, Brix reads the rule cards aloud (captioned): the caption becomes one of the rule lines
  await expect.poll(async () => (await page.getByTestId("live-caption").textContent()) ?? "", { timeout: 20_000 }).toMatch(/^(Must|Only)/);
});

// Every inner game at every viewport: on screen and pressable at the start, with Rumble's hint, after it and with the
// worked model; text never under 12 px.
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered (5 points), text ≥ 12 px, before a miss, with the helper, after it and with the model, in the app font and in DejaVu Sans`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_500_000);
    await page.setViewportSize(vp);
    const shoot = vp.name === "390x844" || vp.name === "1280x800" || vp.name === "863x360";
    const all: string[] = [];
    for (const [level, form] of ALL_FORMS) {
      const tag = `${vp.name} L${level} ${form}`;
      const ex = await startAt(page, level, form);
      await page.waitForTimeout(500);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} text: ${p}`));
      all.push(...(await clippedText(page)).map((p) => `${tag} words: ${p}`));
      await noOverflow(page, `${tag} start`).catch((e) => all.push(`${tag} start: ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${form}-start.png` });
      // CI measures with the fallback font (DejaVu Sans, wider than the app's fonts): the rest of this item's states
      // are checked with it forced, so the layout fits both fonts
      await page.addStyleTag({ content: '*{font-family:"DejaVu Sans",sans-serif !important}' });
      await page.waitForTimeout(400);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start (DejaVu): ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} text (DejaVu): ${p}`));
      all.push(...(await clippedText(page)).map((p) => `${tag} words (DejaVu): ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${form}-start-dejavu.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} helper: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${form}-helper.png` });
      await ready(page);
      await page.waitForTimeout(900);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} after hint: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} text after: ${p}`));
      all.push(...(await clippedText(page)).map((p) => `${tag} words after (DejaVu): ${p}`));
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} model: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${form}-model.png` });
    }
    console.log(`LAYOUT ${vp.name}\n${all.join("\n") || "(no problems)"}`);
    expect(all).toEqual([]);
  });
}
