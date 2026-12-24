import { type Page, expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { balloonAtlas } from "../src/games/balloon-atlas/definition";
import { BAND } from "../src/games/balloon-atlas/generator";
import { type Mode, gameOf, landformSetOf, modeOf, riverOf, tripOf } from "../src/games/balloon-atlas/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Yonder's Balloon Atlas: story → a whole round by tap and by keyboard → outro (the atlas spread) → badge + level up;
 * first miss shows Ripple with a diagnosed hint and the method card, second miss the worked model, in every inner game
 * (gear ticks, leave-one-out, rainforest map, landform spots, river steps and direction, sticker pages, pen-pal letters,
 * Atlas Page rows); every inner game by tap, keyboard and drag; the atlas fills one page per landing; every control (and
 * the top-bar Back, Music, Sound and replay buttons) on screen and uncovered at five viewports, at the start, with the
 * helper and with the model (screenshots in reviewDir("balloon-atlas")).
 */
const REVIEW = reviewDir("balloon-atlas");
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
const SEED = 5151;
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("ya-board");
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const hintShown = (page: Page, re: RegExp) => expect(page.locator(".helper-bubble, .prompt-pill").filter({ hasText: re }).first()).toBeVisible({ timeout: 20_000 });

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  // any same-origin page will do for writing storage; the JSON health route skips booting the whole app first
  await page.goto("/api/health");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-9-11", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "balloon-atlas": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, seed = SEED, done = 0) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(balloonAtlas, { level, seed: s });
  for (let guard = 0; guard < 200 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(balloonAtlas, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "balloon-atlas", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/balloon-atlas");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(balloonAtlas, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
const targetTestid = (ex: Exercise) => (modeOf(ex) === "landform" ? "ya-spot" : "ya-page");
async function placeCards(page: Page, ex: Exercise, pairs: Record<string, string>, way: Way) {
  const tid = targetTestid(ex);
  for (const [item, target] of Object.entries(pairs)) {
    if ((await page.locator(sel("ya-card", item)).getAttribute("data-placed")) === target) continue; // already there (right after a miss)
    if (way === "drag") await dragTo(page, sel("ya-card", item), sel(tid, target));
    else {
      await activate(page, sel("ya-card", item), way);
      await activate(page, sel(tid, target), way);
    }
  }
}
async function setTicks(page: Page, want: readonly string[], way: Way) {
  const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  for (const id of on) if (!want.includes(id)) await activate(page, sel("choice", id), way);
  for (const id of want) if (!on.includes(id)) await activate(page, sel("choice", id), way);
}
/** Fill the river's empty steps with `order` (cards go to the next empty step; drag drops onto a given step). */
async function fillSteps(page: Page, order: readonly string[], way: Way) {
  // take back anything not locked, so the order below is exact
  for (let i = 0; i < 4; i++) {
    const step = page.locator(sel("ya-step", String(i)));
    if ((await step.getAttribute("aria-disabled")) !== "true") await activate(page, sel("ya-step", String(i)), way === "drag" ? "tap" : way);
  }
  for (const [i, id] of order.entries()) {
    if ((await page.locator(sel("ya-card", id)).getAttribute("data-placed")) === String(i)) continue;
    if (way === "drag") await dragTo(page, sel("ya-card", id), sel("ya-step", String(i)));
    else await activate(page, sel("ya-card", id), way);
  }
}

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  const flat: Way = way === "drag" ? "tap" : way;
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), flat);
  if (a.kind === "set") {
    await setTicks(page, a.correct, flat);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "sequence") {
    await fillSteps(page, a.order, way);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "match") {
    if (modeOf(e) === "atlas") {
      for (const [slot, t] of Object.entries(a.pairs)) {
        const b = page.locator(sel("choice", t));
        if ((await b.getAttribute("aria-pressed")) !== "true") await activate(page, sel("choice", t), flat);
        void slot;
      }
    } else await placeCards(page, e, a.pairs as Record<string, string>, way);
    return activate(page, '[data-testid="done"]', flat);
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
/** A wrong answer of the right kind (first or second miss). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "choice") return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]?.id;
    await setTicks(page, wrong ? [...a.correct, wrong] : a.correct.slice(1), "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "sequence") {
    const wrongOrder = a.pieces.some((x) => x.id === "uphill") && n === 1 ? [a.order[1]!, a.order[0]!, a.order[2]!, "uphill"] : [a.order[1]!, a.order[0]!, a.order[2]!, a.order[3]!];
    await fillSteps(page, wrongOrder, "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    if (modeOf(ex) === "atlas") {
      const wrongHemi = n === 1 ? (a.pairs.hemi === "h-north" ? "h-south" : "h-north") : "h-equator";
      const want = { ...a.pairs, hemi: wrongHemi } as Record<string, string>;
      for (const t of Object.values(want)) {
        const b = page.locator(sel("choice", t));
        if ((await b.getAttribute("aria-pressed")) !== "true" && (await b.getAttribute("aria-disabled")) !== "true") await press(page, sel("choice", t));
      }
      return press(page, '[data-testid="done"]');
    }
    const used = new Set(Object.values(a.pairs));
    const spare = a.targets.find((t) => !used.has(t.id))!.id;
    const it0 = a.items[0]!.id;
    await placeCards(page, ex, { ...a.pairs, [it0]: spare }, "tap");
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="ya-card"]', '[data-testid="ya-spot"]', '[data-testid="ya-step"]', '[data-testid="ya-page"]', '[data-testid="nav-back"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '[data-testid="replay"]'];
/**
 * Every rendered control is fully on screen (x and y), ≥ 44 px, not clipped, and is what elementFromPoint finds at its
 * centre and at four inner points (15 %/85 % across, 20 %/80 % down), so a partly covered control is caught too. No
 * card, tick, option, page or spot may hold more text than its box shows.
 */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate((sels) => {
    const bad: string[] = [];
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (getComputedStyle(e).visibility === "hidden") continue;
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
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".ya-card, .ya-tick, .ya-opt, .ya-spot, .ya-page-btn, .ya-rowopt, .ya-check, .ya-model, .ya-letter"))) {
      if (el.getBoundingClientRect().width && el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== "visible") bad.push(`"${el.textContent?.trim().slice(0, 30)}": content taller than its box`);
    }
    return bad;
  }, CONTROLS);
}
/** CI lays the page out in the fallback font (DejaVu Sans, much wider) when the self-hosted fonts don't load: check both. */
const FALLBACK_CSS = '*, *::before, *::after { font-family: "DejaVu Sans", sans-serif !important; }';
async function unreachableBothFonts(page: Page): Promise<string[]> {
  const app = await unreachableControls(page);
  const tag = await page.addStyleTag({ content: FALLBACK_CSS });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
  const fb = await unreachableControls(page);
  await tag.evaluate((e) => (e as Element).remove());
  return [...app, ...fb.map((b) => `[fallback font] ${b}`)];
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
  const pages: number[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    games.push(gameOf(ex));
    pages.push(Number(await page.getByTestId("ya-atlas").getAttribute("data-pages")));
    if (i === 3 || i === 7) await shot(`03-${i}-${modeOf(ex)}`);
    await solve(page, ways[i % ways.length]!, ex);
    await nextExercise(page, ex.id);
  }
  return { games, pages };
}

test("a whole round by tap: tutorial hand, the atlas fills page by page, Atlas Page last, outro spread, badge and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-tap-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/balloon-atlas");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');

  expect(await screen(page).getAttribute("data-exercise")).toBe("ya-tutorial-pack");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");

  const { games, pages } = await playRound(page, ["tap"], shot);
  expect(games.at(-1)).toBe("atlas");
  expect(games.slice(0, -1)).not.toContain("atlas");
  expect(pages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]); // one atlas page per solved landing
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("ya-spread")).toHaveAttribute("aria-label", /8 new pages/, { timeout: 10_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Atlas Maker" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("atlas-maker");
  expect(stored.progress.levels["balloon-atlas"]).toBe(1);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 4: Pen-Pal Table, stickers, rivers, landforms, packing and the Atlas Page)", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-kb-${name}.png` });
  await setState(page, 4);
  await page.goto("/play/balloon-atlas");
  await press(page, '[data-testid="story-begin"]');
  await press(page, '[data-testid="story-skip"]');
  const { games } = await playRound(page, ["keyboard"], shot);
  expect(games.at(-1)).toBe("atlas");
  expect(new Set(games).size).toBeGreaterThanOrEqual(4);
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

  // which way: the Nile "down the map" is diagnosed; the model draws the flow and pulses North
  const nile = await startAt(page, 2, "riverdir", (e) => riverOf(e).id === "nile");
  await press(page, sel("choice", "s"));
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await hintShown(page, /don't flow down the map/i);
  await answering(page);
  await expect(page.getByTestId("ya-method")).toContainText("downhill");
  await expect(page.locator(sel("choice", "s"))).toHaveClass(/is-out/);
  await expect(page.locator(sel("choice", "s"))).toContainText("tried");
  await press(page, sel("choice", "w"));
  await expect(page.locator(sel("choice", "n"))).toHaveClass(/is-model/, { timeout: 20_000 });
  await answering(page);
  await expect(page.locator(".ya-flow-arrows")).toHaveCount(1);
  await shot("07-model-nile");
  await page.locator(sel("choice", "n")).focus();
  await page.keyboard.press("Enter");
  await nextExercise(page, nile.id);

  // pack: shorts for the Gobi in January → "not every desert is hot"; right ticks stay; the model ticks the gear
  const gobi = await startAt(page, 1, "pack", (e) => tripOf(e).id === "gobi" && e.answer.kind === "set" && e.answer.options.some((o) => o.id === "shorts"));
  if (gobi.answer.kind !== "set") throw new Error("set");
  await setTicks(page, [...gobi.answer.correct, "shorts"], "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /Not every desert is hot/i);
  await answering(page);
  await expect(page.locator(sel("choice", "shorts"))).toHaveClass(/is-out/);
  for (const id of gobi.answer.correct) await expect(page.locator(sel("choice", id))).toContainText("✓ right");
  await missOnce(page, gobi, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("08-model-pack");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, gobi.id);

  // landforms: a name on the spare spot; right names stay (✓); the model names every spot
  const lf = await startAt(page, 1, "landform");
  await missOnce(page, lf, 1);
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await expect(page.locator('[data-testid="ya-card"].is-ok')).toHaveCount(lf.answer.kind === "match" ? lf.answer.items.length - 1 : 0);
  await missOnce(page, lf, 2);
  await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 }); // phones show the model on the board itself
  await answering(page);
  await shot("09-model-landform");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, lf.id);

  // river steps with the impossible card: the uphill card is diagnosed and greyed out
  const up = await startAt(page, 6, "riverseq", (e) => P(e, "up") === 1);
  await missOnce(page, up, 1);
  await hintShown(page, /can't flow uphill/i);
  await answering(page);
  await expect(page.locator(sel("ya-card", "uphill"))).toHaveClass(/is-out/);
  await missOnce(page, up, 2);
  await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 }); // phones show the model on the board itself
  await answering(page);
  await press(page, '[data-testid="done"]');
  await nextExercise(page, up.id);

  // Pen-Pal Table: a true reason that doesn't explain why is diagnosed, then the plausible wrong one → the model
  const home = await startAt(page, 4, "home");
  await press(page, sel("choice", "notwhy"));
  await hintShown(page, /doesn't explain why/i);
  await answering(page);
  await press(page, sel("choice", "wrong"));
  await expect(page.locator(sel("choice", "right"))).toHaveClass(/is-model/, { timeout: 20_000 });
  await answering(page);
  await press(page, sel("choice", "right"));
  await nextExercise(page, home.id);

  // which sentence is fair: "Everyone in [country]…" is the named overgeneralisation
  const fair = await startAt(page, 7, "fair");
  await press(page, sel("choice", "everyone"));
  await hintShown(page, /Not everyone in a country/i);
  await answering(page);
  await press(page, sel("choice", "fair"));
  await nextExercise(page, fair.id);

  // landmark to country (level 5 on): no continent clue on the first try; a first miss shows it on every sticker
  const country = await startAt(page, 5, "country");
  await expect(page.getByTestId("ya-clue")).toHaveCount(0);
  await missOnce(page, country, 1);
  await hintShown(page, /shows its continent/i);
  await answering(page);
  await expect(page.getByTestId("ya-clue").first()).toBeVisible();
  await solve(page, "tap", country);
  await nextExercise(page, country.id);

  // Atlas Page: July in Buenos Aires as summer → "seasons are opposite"; the hemisphere row stays right
  const atlas = await startAt(page, 0, "atlas", (e) => e.answer.kind === "match" && e.answer.pairs.hemi === "h-south" && e.answer.pairs.season === "s-winter");
  if (atlas.answer.kind !== "match") throw new Error("match");
  await press(page, sel("choice", "h-south"));
  await press(page, sel("choice", "s-summer"));
  await press(page, sel("choice", "p-summer"));
  await press(page, '[data-testid="done"]');
  await hintShown(page, /Seasons are opposite/i);
  await answering(page);
  await expect(page.locator(".ya-row.row-hemi")).toHaveClass(/is-locked/);
  await expect(page.locator(sel("choice", "s-summer"))).toContainText("tried");
  await press(page, sel("choice", "s-spring"));
  await press(page, sel("choice", "p-polar"));
  await press(page, '[data-testid="done"]');
  await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 }); // phones show the model on the board itself
  await answering(page);
  await expect(page.locator(sel("choice", "s-winter"))).toHaveClass(/is-model/);
  await shot("10-model-atlas");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, atlas.id);
  expect(errors).toEqual([]);
});

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "pack" }, { level: 1, mode: "leave" }, { level: 3, mode: "rainforest" },
  { level: 1, mode: "landform", want: (e) => landformSetOf(e) === "coast" }, { level: 6, mode: "landform", want: (e) => P(e, "n") === 4 },
  { level: 2, mode: "riverseq" }, { level: 6, mode: "riverseq", want: (e) => P(e, "up") === 1 }, { level: 2, mode: "riverdir" },
  { level: 3, mode: "continent" }, { level: 7, mode: "country", want: (e) => P(e, "n") === 4 },
  { level: 4, mode: "home" }, { level: 5, mode: "food" }, { level: 5, mode: "fit" },
  { level: 0, mode: "atlas" }, { level: 4, mode: "atlas" },
  { level: 7, mode: "fair" }, { level: 7, mode: "riverseq", want: (e) => P(e, "rc") >= 0 },
];
const DRAGGABLE: Mode[] = ["landform", "riverseq", "continent", "country"];

test("every inner game plays by tap and keyboard (and drag on desktop)", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const desktop = info.project.name === "desktop";
  for (const [i, c] of CASES.entries()) {
    const way: Way = DRAGGABLE.includes(c.mode) && desktop ? "drag" : i % 2 ? "keyboard" : "tap";
    const ex = await startAt(page, c.level, c.mode, c.want);
    await expect(board(page)).toHaveAttribute("data-mode", c.mode);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${REVIEW}/${info.project.name}-20-${c.mode}-L${c.level}-${way}.png` });
    await noOverflow(page, `L${c.level} ${c.mode}`);
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

// Every board at every viewport: on screen and pressable at the start (with the round-start helper), while the helper
// explains a first miss, after it, and with the worked model after a second miss. Top-bar Back, Music, Sound and replay included.
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    if (vp.name === "390x844" || vp.name === "1280x800") {
      await setState(page, 0);
      await page.goto("/play/balloon-atlas");
      await press(page, '[data-testid="story-begin"]');
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-story.png` });
    }
    for (const c of CASES) {
      const tag = `${vp.name} L${c.level} ${c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want, SEED, 3);
      await page.waitForTimeout(400);
      expect.soft(await unreachableBothFonts(page), `${tag} start`).toEqual([]);
      const over = await page.evaluate(() => ({ h: document.documentElement.scrollHeight - innerHeight, w: document.documentElement.scrollWidth - innerWidth }));
      expect.soft(over.h, `${tag} no page scroll (y)`).toBeLessThanOrEqual(1);
      expect.soft(over.w, `${tag} no page scroll (x)`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-L${c.level}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableBothFonts(page), `${tag} helper`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-L${c.level}-helper.png` });
      await answering(page);
      expect.soft(await unreachableBothFonts(page), `${tag} after the first miss`).toEqual([]);
      await missOnce(page, ex, 2);
      await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableBothFonts(page), `${tag} model`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-L${c.level}-model.png` });
    }
  });
}

/** Scene text: rendered size, and labels neither overlap nor run past the picture. */
const diagramAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "", clashes: [] as string[] };
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('[data-testid="ya-board"] svg.ya-diagram'))) {
      const sr = svg.getBoundingClientRect();
      const k = Math.min(sr.width / svg.viewBox.baseVal.width, sr.height / svg.viewBox.baseVal.height);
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

test("QA: map and river-map text ≥ 11 px at 390×844 and 863×360, labels never overlap or leave the picture", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "viewport set explicitly");
  test.setTimeout(600_000);
  for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!]) {
    await page.setViewportSize(vp);
    for (const c of [{ level: 2, mode: "riverdir" as Mode, want: (e: Exercise) => riverOf(e).flows === "n" }, { level: 2, mode: "riverdir" as Mode, want: (e: Exercise) => riverOf(e).flows === "e" }, { level: 2, mode: "riverdir" as Mode, want: (e: Exercise) => riverOf(e).flows === "s" }, { level: 3, mode: "rainforest" as Mode }, { level: 0, mode: "atlas" as Mode }]) {
      await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(400);
      const a = await diagramAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.mode} smallest text "${a.minText}"`).toBeGreaterThanOrEqual(11);
      expect.soft(a.clashes, `${vp.name} ${c.mode}`).toEqual([]);
    }
  }
});

test("QA reduced motion: no infinite animation on the board, the sky or the model pulse", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
  }));
  const found: string[] = [];
  for (const [level, mode] of [[2, "riverdir"], [1, "landform"], [0, "atlas"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
  }
  expect(found.filter((s) => /ya-/.test(s))).toEqual([]);
});
