import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { gearGarage } from "../src/games/gear-garage/definition";
import { BAND, hasConstraints, matrixOf } from "../src/games/gear-garage/generator";
import { type Mode, gameOf, modeOf } from "../src/games/gear-garage/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Brix's Gear Garage: story → a whole round by tap (tutorial hand, checklist fills, Hill Climb Day last) → outro →
 * sticker + level up; a keyboard-only round; drag (a sprocket onto the kart); first miss → Dabble's diagnosed hint and
 * the method card, second miss → the worked model; every inner game and mode by tap and keyboard; every control (and the
 * top-bar Back, Music, Sound and replay) on screen, ≥ 44 px, unclipped and uncovered at its centre and four inner points
 * at six viewports, at the start, with the helper, after the first miss and with the model; diagram text ≥ 12 px with no
 * clashes; reduced motion; captions while muted. Screenshots in reviewDir("gear-garage").
 */
const REVIEW = reviewDir("gear-garage");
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
const lines = JSON.parse(readFileSync("src/games/gear-garage/voice.json", "utf8")).lines as Record<string, { text: string }>;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("gg-board");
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
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "gear-garage": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 0) {
  let s = SEED;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(gearGarage, { level, seed: s });
  for (let guard = 0; guard < 150 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(gearGarage, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "gear-garage", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/gear-garage");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(gearGarage, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
const valueText = (v: number) => String(Math.round(v * 100) / 100);
async function typeValue(page: Page, v: number, way: Way) {
  if (way === "keyboard") {
    await page.getByTestId("done").focus();
    await page.keyboard.type(valueText(v));
    await expect(page.getByTestId("gg-display")).toContainText(valueText(v));
    return page.keyboard.press("Enter");
  }
  for (const d of valueText(v)) await press(page, sel("key", d));
  await expect(page.getByTestId("gg-display")).toContainText(valueText(v));
  return press(page, '[data-testid="done"]');
}
/** Label every member: press each member button until it shows the wanted kind. */
async function labelAll(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [m, k] of Object.entries(pairs))
    for (let i = 0; i < 4 && (await page.locator(sel("gg-member", m)).getAttribute("data-kind")) !== k; i++) await activate(page, sel("gg-member", m), way);
}

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  if (a.kind === "numeric") return typeValue(page, a.value, way);
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), way);
  if (a.kind === "match") {
    await labelAll(page, a.pairs, way);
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
  if (a.kind === "match") {
    const first = Object.keys(a.pairs)[0]!;
    await labelAll(page, { ...a.pairs, [first]: a.pairs[first] === "T" ? "C" : "T" }, "tap");
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="key"]', '[data-testid="gg-member"]', '[data-testid="gg-replaystall"]', '[data-testid="nav-back"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '[data-testid="replay"]'];
/**
 * Every rendered control is fully on screen, ≥ 44 px, not clipped by an ancestor, and is what elementFromPoint finds
 * at its centre and at four inner points. No option, member, card, table sheet or panel holds more than its box shows.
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
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".gg-opt, .gg-check, .gg-member, .gg-model, .gg-card, .gg-sheet, .gg-panel, .gg-scene"))) {
      // (a visually hidden card, kept for screen readers on phones, is a 1 px box: skip it)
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
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  return { games, stages };
}

test("a whole round by tap: story, tutorial hand, the checklist fills, Hill Climb Day last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-tap-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/gear-garage");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');
  expect(await screen(page).getAttribute("data-exercise")).toBe("gg-tutorial-direction");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");
  const { games, stages } = await playRound(page, "tap", shot);
  expect(games.at(-1)).toBe("climb");
  expect(games.slice(0, -1)).not.toContain("climb");
  expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Gear Garage" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("gear-garage");
  expect(stored.progress.levels["gear-garage"]).toBe(1);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 4: all four benches and Hill Climb Day)", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-kb-${name}.png` });
  await setState(page, 4);
  await page.goto("/play/gear-garage");
  await press(page, '[data-testid="story-begin"]');
  await press(page, '[data-testid="story-skip"]');
  const { games } = await playRound(page, "keyboard", shot);
  expect(games.at(-1)).toBe("climb");
  expect(new Set(games).size).toBeGreaterThanOrEqual(4);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("outro-skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("a drag round: every item played, each Hill Climb Day sprocket dragged onto the kart (desktop)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mouse drag");
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  // a whole level-5 round by tap with the finale dragged
  await setState(page, 5);
  await page.goto("/play/gear-garage");
  await press(page, '[data-testid="story-begin"]');
  await press(page, '[data-testid="story-skip"]');
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    if (modeOf(ex) === "climb" && ex.answer.kind === "choice") await dragTo(page, sel("choice", ex.answer.correct), '[data-drop="kart"]');
    else await solve(page, "tap", ex);
    await nextExercise(page, ex.id);
  }
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  // and the other two rule sets, with a wrong sprocket dragged first (diagnosed like a tap)
  for (const level of [0, 7]) {
    const ex = await startAt(page, level, "climb");
    if (ex.answer.kind !== "choice") throw new Error("choice");
    const wrong = ex.answer.options.find((o) => o.id !== (ex.answer.kind === "choice" ? ex.answer.correct : ""))!.id;
    await dragTo(page, sel("choice", wrong), '[data-drop="kart"]');
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await answering(page);
    await dragTo(page, sel("choice", ex.answer.correct), '[data-drop="kart"]');
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("misses: a diagnosed hint with the method card on the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(500_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // direction: the same way for a pair → "each mesh flips"; the option is ruled out; meshes numbered; then the model
  const dir = await startAt(page, 0, "direction");
  if (dir.answer.kind !== "choice") throw new Error("choice");
  const same = dir.answer.correct === "cw" ? "ccw" : "cw";
  await press(page, sel("choice", same));
  await hintShown(page, /Each mesh flips the direction/i);
  await answering(page);
  await expect(page.getByTestId("gg-method")).toContainText("Count the meshes");
  await expect(page.locator(sel("choice", same))).toHaveClass(/is-out/);
  await expect(page.locator(".gg-meshmark").first()).toBeAttached();
  await press(page, sel("choice", "none"));
  await modelShown(page);
  await answering(page);
  await expect(page.locator(sel("choice", dir.answer.correct))).toHaveClass(/is-model/);
  await shot("07-model-direction");
  await press(page, sel("choice", dir.answer.correct));
  await nextExercise(page, dir.id);

  // turns: the inverted ratio → "fewer times"; the model fills the keypad
  const turns = await startAt(page, 1, "turns");
  await typeValue(page, (P(turns, "k") * P(turns, "to")) / P(turns, "ti"), "tap");
  await hintShown(page, /turns fewer times/i);
  await answering(page);
  await missOnce(page, turns, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("gg-display")).toContainText(valueText(turns.answer.kind === "numeric" ? turns.answer.value : 0));
  await shot("08-model-turns");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, turns.id);

  // label all: the first miss says how many are wrong (not which); the model labels every member
  const lab = await startAt(page, 3, "label");
  if (lab.answer.kind !== "match") throw new Error("match");
  await missOnce(page, lab, 1);
  await hintShown(page, /cut test/i);
  await answering(page);
  await expect(page.getByTestId("gg-wrongcount")).toContainText("1 label is wrong");
  await missOnce(page, lab, 2);
  await expect(page.locator(".gg-member.is-model").first()).toBeVisible({ timeout: 20_000 });
  await answering(page);
  for (const [m, k] of Object.entries(lab.answer.pairs)) await expect(page.locator(sel("gg-member", m))).toHaveAttribute("data-kind", k);
  await shot("09-model-label");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, lab.id);

  // fair: a plan that changes two things → "Two things changed"
  const fair = await startAt(page, 2, "fair");
  const two = [0, 1, 2].find((i) => P(fair, `k${i}`) === 1)!;
  await press(page, sel("choice", `plan${two}`));
  await hintShown(page, /Two things changed/i);
  await answering(page);
  await expect(page.locator(".gg-diffmark").first()).toBeAttached();
  await solve(page, "tap", fair);
  await nextExercise(page, fair.id);

  // mean: the sum → "That's the total"
  const mean = await startAt(page, 3, "mean");
  await typeValue(page, P(mean, "t0") + P(mean, "t1") + P(mean, "t2"), "tap");
  await hintShown(page, /That's the total/i);
  await answering(page);
  await solve(page, "tap", mean);
  await nextExercise(page, mean.id);

  // pick with constraints: the top design that breaks a constraint → "must pass every constraint"
  const pick = await startAt(page, 5, "pick", (e) => hasConstraints(matrixOf(e)));
  const mx = matrixOf(pick);
  const top = mx.designs.map((d) => d.scores.reduce((s, x, i) => s + x * mx.weights[i]!, 0));
  await press(page, sel("choice", `d${top.indexOf(Math.max(...top))}`));
  await hintShown(page, /must pass every constraint/i);
  await answering(page);
  await missOnce(page, pick, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.locator(".gg-totalrow")).toBeVisible();
  await shot("10-model-pick");
  await solve(page, "tap", pick);
  await nextExercise(page, pick.id);

  // Hill Climb Day: a sprocket smaller than the stalled one → "hard to push uphill"; the model checks every sprocket
  const climb = await startAt(page, 0, "climb", (e) => [P(e, "o0"), P(e, "o1"), P(e, "o2")].some((o) => o < P(e, "r0")));
  const small = [0, 1, 2].find((i) => P(climb, `o${i}`) < P(climb, "r0"))!;
  await press(page, sel("choice", `o${small}`));
  await hintShown(page, /hard to push uphill/i);
  await answering(page);
  await missOnce(page, climb, 2);
  await modelShown(page);
  await answering(page);
  await shot("11-model-climb");
  await solve(page, "tap", climb);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "direction" }, { level: 0, mode: "crank" }, { level: 3, mode: "direction" }, { level: 1, mode: "turns" }, { level: 2, mode: "tradeoff" },
  { level: 3, mode: "idler", want: (e) => P(e, "v") === 0 }, { level: 3, mode: "idler", want: (e) => P(e, "v") === 1 }, { level: 6, mode: "compound" },
  { level: 4, mode: "chain", want: (e) => P(e, "v") === 0 }, { level: 4, mode: "chain", want: (e) => P(e, "v") === 1 }, { level: 5, mode: "chain", want: (e) => P(e, "v") === 2 },
  { level: 1, mode: "member" }, { level: 4, mode: "member" }, { level: 3, mode: "label" }, { level: 4, mode: "label" }, { level: 5, mode: "label" }, { level: 5, mode: "zero" }, { level: 6, mode: "force" }, { level: 7, mode: "hoist" },
  { level: 2, mode: "fair" }, { level: 2, mode: "trials" }, { level: 3, mode: "mean" }, { level: 5, mode: "rerun", want: (e) => P(e, "v") === 0 }, { level: 5, mode: "rerun", want: (e) => P(e, "v") === 1 }, { level: 7, mode: "drop" }, { level: 6, mode: "combine" },
  { level: 4, mode: "total" }, { level: 4, mode: "pick" }, { level: 5, mode: "pick" }, { level: 7, mode: "weights" },
  { level: 0, mode: "climb" }, { level: 5, mode: "climb" }, { level: 7, mode: "climb" },
];
/** One per board layout for the six-viewport sweep (keeps the CI shard short). */
const LAYOUT_CASES = [0, 3, 4, 7, 9, 10, 14, 15, 17, 19, 20, 22, 25, 28, 31, 32].map((i) => CASES[i]!);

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
      await missOnce(page, ex, 2);
      await modelShown(page);
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-model.png` });
    }
  });
}

/** Diagram and table text: rendered size ≥ 12 px; SVG labels neither overlap nor run past the picture. */
const textAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "", clashes: [] as string[] };
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('[data-testid="gg-board"] svg.gg-diagram'))) {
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
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gg-board"] *'))) {
      if (!el.childNodes.length || !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      if (el.closest("svg, .sr-only") || !el.getBoundingClientRect().width) continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < out.minPx) { out.minPx = px; out.minText = el.textContent!.trim().slice(0, 30); }
    }
    return out;
  });

for (const vp of [VIEWPORTS[1]!, VIEWPORTS[3]!]) {
  test(`QA ${vp.name}: text ≥ 12 px and diagram labels never overlap or leave the picture (start, after a miss, model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const [ci, c] of CASES.entries()) {
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(500);
      // every other case with CI's fallback font (wider), the rest with the app's fonts
      if (ci % 2 === 0) await forceFallback(page);
      const a = await textAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.mode} L${c.level} start: smallest text "${a.minText}"`).toBeGreaterThanOrEqual(12);
      expect.soft(a.clashes, `${vp.name} ${c.mode} L${c.level} start`).toEqual([]);
      await missOnce(page, ex, 1);
      await answering(page);
      // after the first miss (method card shown, caption in the prompt bar): the diagram keeps its room (QA H2)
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

test("QA reduced motion: gears don't turn and nothing on the board loops", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
  }));
  const found: string[] = [];
  for (const [level, mode] of [[0, "direction"], [6, "compound"], [3, "label"], [5, "climb"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
  }
  expect(found.filter((s) => /gg-|board|stage/.test(s))).toEqual([]);
});

test("QA captions while muted: the prompt, Dabble's diagnosed hint and the praise all reach the caption region", async ({ page }, info) => {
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
  const ex = await startAt(page, 1, "member");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const right = ex.answer.correct;
  // the prompt is on screen while muted (it may be spoken before the caption observer attaches)
  await expect(page.locator(".prompt-pill, [data-testid='live-caption']").filter({ hasText: /member is highlighted/i }).first()).toBeAttached();
  await press(page, sel("choice", right === "T" ? "C" : "T"));
  await hintShown(page, /Imagine cutting this member/i);
  await answering(page);
  await press(page, sel("choice", right));
  await nextExercise(page, ex.id);
  const caps = await page.evaluate(() => (window as unknown as { __caps: string[] }).__caps);
  const heard = (id: string) => caps.some((c) => c.includes(lines[id]!.text.slice(0, 30)));
  for (const id of ["gg.hint.cut", "gg.praise.fixed.truss"]) expect(heard(id), id).toBe(true);
  const muted = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).muted);
  expect(muted).toBe(true);
});
