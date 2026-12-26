import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { treehouseTalks } from "../src/games/treehouse-talks/definition";
import { BAND } from "../src/games/treehouse-talks/generator";
import { type Mode, gameOf, modeOf } from "../src/games/treehouse-talks/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Snug's Treehouse Talks: story → a whole round by tap (tutorial hand, the council's progress fills, the finale last) →
 * outro → sticker + level up; a keyboard-only round (focus always on a usable board control, never the body);
 * a drag-free world (every control is a button), so the third round is a mouse round with no drag; first miss → the
 * diagnosed hint (Rumble) that stays on the board, second miss → the worked model; every form by tap and keyboard; the
 * six-viewport sweep (every control on screen, ≥ 44 px, unclipped and uncovered at its centre and four inner points) at
 * the start, with the helper, after the first miss and with the model, in the app fonts and in DejaVu Sans; text ≥ 12 px;
 * reduced motion; captions while muted. Screenshots in reviewDir("treehouse-talks").
 */
const REVIEW = reviewDir("treehouse-talks");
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
const lines = JSON.parse(readFileSync("src/games/treehouse-talks/voice.json", "utf8")).lines as Record<string, { text: string }>;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("tt-board");
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const binSel = (card: string, bin: string) => `[data-testid="bin"][data-card="${card}"][data-value="${bin}"]`;
const hintShown = (page: Page, re: RegExp) => expect(page.locator(".helper-bubble, .prompt-pill, [data-testid='live-caption'], [data-testid='tt-hint']:visible").filter({ hasText: re }).first()).toBeAttached({ timeout: 20_000 });
const FALLBACK = '*{font-family:"DejaVu Sans",sans-serif !important}';
const forceFallback = async (page: Page) => {
  await page.addStyleTag({ content: FALLBACK });
  await page.waitForTimeout(150);
};
const modelShown = (page: Page) => expect(page.locator('.is-model:visible, [data-testid="tt-model"]:visible').first()).toBeVisible({ timeout: 20_000 });

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-9-11", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "treehouse-talks": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 0) {
  let s = SEED;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(treehouseTalks, { level, seed: s });
  for (let guard = 0; guard < 150 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(treehouseTalks, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "treehouse-talks", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/treehouse-talks");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(treehouseTalks, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), way);
  if (a.kind === "sequence") {
    for (const id of a.order) if ((await page.locator(sel("tile", id)).count()) > 0) await activate(page, sel("tile", id), way);
    return activate(page, '[data-testid="done"]', way);
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      const b = page.locator(binSel(it.id, a.pairs[it.id]!));
      if ((await b.getAttribute("aria-pressed")) !== "true" && (await b.getAttribute("aria-disabled")) !== "true") await activate(page, binSel(it.id, a.pairs[it.id]!), way);
    }
    return activate(page, '[data-testid="done"]', way);
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
/** A wrong answer of the right kind (first or second miss). */
async function missOnce(page: Page, ex: Exercise, want?: string) {
  const a = ex.answer;
  if (a.kind === "choice") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const right = [a.correct, ...(a.also ?? [])];
    const pick = want && free.includes(want) ? want : a.options.map((o) => o.id).find((id) => !right.includes(id) && free.includes(id))!;
    return press(page, sel("choice", pick));
  }
  if (a.kind === "sequence") {
    const empties = await page.locator('[data-testid="slot"]:not(.is-filled)').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.index)));
    const free = await page.locator('[data-testid="tile"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    // place free tiles so that no empty slot gets its own right tile
    const plan: string[] = [];
    const pool = [...free];
    for (const i of empties) {
      const k = pool.findIndex((t) => t !== a.order[i]);
      plan.push(pool.splice(k >= 0 ? k : 0, 1)[0]!);
    }
    for (const t of plan) await press(page, sel("tile", t));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      const other = a.targets.find((t) => t.id !== a.pairs[it.id])!.id;
      const b = page.locator(binSel(it.id, other));
      if ((await b.getAttribute("aria-disabled")) !== "true") await press(page, binSel(it.id, other));
    }
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="slot"]', '[data-testid="tile"]', '[data-testid="bin"]', '[data-testid="nav-back"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '[data-testid="replay"]'];
/** Every rendered control is fully on screen, ≥ 44 px, unclipped and what elementFromPoint finds at its centre and four inner points. */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate((sels) => {
    const bad: string[] = [];
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const name = `${s}${e.dataset.value ? `[${e.dataset.value}]` : e.dataset.index ? `[${e.dataset.index}]` : ""}`;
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
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".tt-card, .tt-check, .tt-slot, .tt-tile, .tt-bin, .tt-sort-row, .tt-scene, .tt-panel, .tt-poster, .tt-needs, .tt-note, .tt-quote"))) {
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
const focusOnBoard = (page: Page) => expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="tt-board"]') && document.activeElement?.getAttribute("aria-disabled") !== "true"), { timeout: 15_000 }).toBe(true);

async function playRound(page: Page, way: Way, shot: (name: string) => Promise<unknown>) {
  const modes: string[] = [];
  const stages: number[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    modes.push(modeOf(ex));
    stages.push(Number(await board(page).getAttribute("data-stage")));
    if (i === 3 || i === 7) await shot(`03-${i}-${modeOf(ex)}`);
    if (way === "keyboard") await focusOnBoard(page);
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  return { modes, stages };
}

test("a whole round by tap: story, tutorial hand, the council fills, Council Opening last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-tap-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/treehouse-talks");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');
  expect(await screen(page).getAttribute("data-exercise")).toBe("tt-tutorial-pick");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 30_000 });
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");
  const { modes, stages } = await playRound(page, "tap", shot);
  expect(modes.at(-1)).toBe("opening");
  expect(modes.slice(0, -1)).not.toContain("opening");
  expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Council Chair" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("treehouse-talks");
  expect(stored.progress.levels["treehouse-talks"]).toBe(1);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 8: four inner games and the Council Decision); focus is always on a usable control", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-kb-${name}.png` });
  await setState(page, 8);
  await page.goto("/play/treehouse-talks");
  await page.getByTestId("story-begin").focus();
  await page.keyboard.press("Enter");
  await page.getByTestId("story-skip").focus();
  await page.keyboard.press("Enter");
  const { modes } = await playRound(page, "keyboard", shot);
  expect(modes.at(-1)).toBe("council");
  expect(new Set(modes.map((m) => gameOf({ params: { m: ["calm", "pick", "build", "back", "next", "order", "fair", "stuck", "plan", "who", "when", "opening", "council"].indexOf(m) } }))).size).toBeGreaterThanOrEqual(4);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("outro-skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("a no-drag mouse round (level 9): every control is a button, nothing needs dragging; Backspace takes a tile back", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mouse");
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  // Backspace takes the last tile back out of its slot (keyboard alternative to pressing the slot)
  const b = await startAt(page, 3, "build");
  await press(page, sel("tile", "feel"));
  await expect(page.locator(sel("tile", "feel"))).toHaveCount(0);
  await page.keyboard.press("Backspace");
  await expect(page.locator(sel("tile", "feel"))).toHaveCount(1);
  await solve(page, "tap", b);
  await nextExercise(page, b.id);
  await setState(page, 9);
  await page.goto("/play/treehouse-talks");
  await press(page, '[data-testid="story-begin"]');
  await press(page, '[data-testid="story-skip"]');
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    await solve(page, "tap", ex);
    await nextExercise(page, ex.id);
  }
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("misses: a diagnosed hint that stays on the board after the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // pick: a name-calling card → "That starts with 'you'"; the card is ruled out (✗) and focus is not stolen
  const pick = await startAt(page, 0, "pick");
  await missOnce(page, pick, "names");
  await hintShown(page, /starts with 'you'/i);
  await answering(page);
  await expect(page.locator(sel("choice", "names"))).toHaveClass(/is-out/);
  await expect(page.locator('[data-testid="tt-hint"]:visible')).toContainText("starts with 'you'");
  // a mouse or touch miss never moves focus onto another control
  expect(await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return !a?.closest('[data-testid="tt-board"]') || a.dataset.value === "names"; })).toBe(true);
  await missOnce(page, pick);
  await modelShown(page);
  await answering(page);
  await expect(page.locator(sel("choice", "istate"))).toHaveClass(/is-model/);
  await shot("07-model-pick");
  await solve(page, "tap", pick);
  await nextExercise(page, pick.id);

  // calm: sarcasm → "Would … know what … is really trying to say?"
  const calm = await startAt(page, 0, "calm");
  await missOnce(page, calm, "sarcasm");
  await hintShown(page, /really trying to say/i);
  await answering(page);
  await missOnce(page, calm, "threat");
  await modelShown(page);
  await answering(page);
  await solve(page, "tap", calm);
  await nextExercise(page, calm.id);

  // back: a change of subject → "That's a new topic"
  const back = await startAt(page, 1, "back");
  await missOnce(page, back, "subject");
  await hintShown(page, /new topic/i);
  await answering(page);
  await solve(page, "tap", back);
  await nextExercise(page, back.id);

  // next: a non-step → "Look at the poster"; the poster's next step glows as the clue; then the model names the step
  const next = await startAt(page, 7, "next", (e) => P(e, "d") >= 2);
  await missOnce(page, next);
  await hintShown(page, /Look at the poster/i);
  await answering(page);
  await expect(page.locator(".tt-step.is-clue")).toHaveCount(1);
  await missOnce(page, next);
  await modelShown(page);
  await answering(page);
  await shot("08-model-next");
  await solve(page, "tap", next);
  await nextExercise(page, next.id);

  // build: the disguised blame in "I feel…" → its own hint; the right tiles stay, locked with ✓; then the model
  const build = await startAt(page, 3, "build");
  await press(page, sel("tile", "dis"));
  await press(page, sel("tile", "when"));
  await press(page, sel("tile", "like"));
  await press(page, '[data-testid="done"]');
  await hintShown(page, /about the other person/i);
  await answering(page);
  await expect(page.locator('[data-testid="slot"].is-right')).toHaveCount(2);
  await expect(page.locator(sel("tile", "dis"))).toHaveClass(/is-out/);
  await shot("09-miss-build");
  await missOnce(page, build);
  await modelShown(page);
  await answering(page);
  await expect(page.locator(".tt-tile.is-model")).toHaveCount(1);
  await shot("10-model-build");
  await solve(page, "tap", build);
  await nextExercise(page, build.id);

  // fair: a one-sided idea → "That works for … Does it work for … too?"; the needs board glows; the model ticks both needs
  const fair = await startAt(page, 6, "fair");
  await missOnce(page, fair, "only-a");
  await hintShown(page, /Does it work for/i);
  await answering(page);
  await expect(page.getByTestId("tt-needs")).toHaveClass(/is-clue/);
  await missOnce(page, fair, "none");
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("tt-needs-met")).toBeVisible();
  await shot("11-model-fair");
  await solve(page, "tap", fair);
  await nextExercise(page, fair.id);

  // stuck: the fixed-ability card → "Hard isn't the same as can't"
  const stuck = await startAt(page, 5, "stuck");
  await missOnce(page, stuck, "fixed");
  await hintShown(page, /Hard isn't the same as can't/i);
  await answering(page);
  await solve(page, "tap", stuck);
  await nextExercise(page, stuck.id);

  // crossroads who: every card in the other bin → "Who does it happen to"; then the model places every card
  const who = await startAt(page, 6, "who");
  await missOnce(page, who);
  await hintShown(page, /Who does it happen to/i);
  await answering(page);
  await expect(page.locator(".tt-sort-row.is-again").first()).toBeVisible();
  await shot("12-miss-who");
  await missOnce(page, who);
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("done")).toHaveAttribute("aria-label", /worked answer/);
  await shot("13-model-who");
  await solve(page, "tap", who);
  await nextExercise(page, who.id);

  // the council (finale): a one-sided idea → the hint names Bobbo's side
  const council = await startAt(page, 4, "council");
  await missOnce(page, council, "only-bobbo");
  await hintShown(page, /works for Bobbo/i);
  await answering(page);
  await solve(page, "tap", council);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "pick" }, { level: 0, mode: "calm" }, { level: 0, mode: "opening" }, { level: 1, mode: "back" }, { level: 2, mode: "next" },
  { level: 3, mode: "build" }, { level: 4, mode: "fair" }, { level: 4, mode: "council" }, { level: 5, mode: "stuck" }, { level: 6, mode: "who" },
  { level: 6, mode: "fair" }, { level: 7, mode: "order" }, { level: 7, mode: "next", want: (e) => P(e, "d") >= 3 }, { level: 7, mode: "stuck" },
  { level: 8, mode: "when" }, { level: 9, mode: "plan", want: (e) => e.answer.kind === "sequence" && e.answer.order.length === 4 }, { level: 9, mode: "council" },
];

test("every form plays by tap and keyboard, with no overflow (fallback font)", async ({ page }, info) => {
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

/** One case per board layout for the sweep (keeps each run short). */
const LAYOUT_CASES = [0, 3, 4, 5, 6, 8, 9, 11, 12, 14, 15].map((i) => CASES[i]!);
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
      const name = `${c.mode}-L${c.level}`;
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}.png` });
      await missOnce(page, ex);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-helper.png` });
      await answering(page);
      await page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
      // the hint stays visible on the board after a miss (phones too)
      await expect.soft(page.locator('[data-testid="tt-hint"]:visible'), `${tag} hint visible`).toBeInViewport();
      expect.soft(await unreachableControls(page), `${tag} after the first miss`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-miss.png` });
      await missOnce(page, ex);
      await modelShown(page);
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-model.png` });
    }
  });
}

/** Board text: rendered size ≥ 12 px everywhere (cards, slots, poster, needs, notes). */
const textAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "" };
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tt-board"] *'))) {
      if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      if (el.closest("svg, .sr-only") || !el.getBoundingClientRect().width) continue;
      const cs = getComputedStyle(el);
      if (cs.clip === "rect(0px, 0px, 0px, 0px)" || el.getBoundingClientRect().width <= 1) continue;
      const px = parseFloat(cs.fontSize);
      if (px < out.minPx) { out.minPx = px; out.minText = el.textContent!.trim().slice(0, 30); }
    }
    return out;
  });
for (const vp of [VIEWPORTS[1]!, VIEWPORTS[3]!]) {
  test(`QA ${vp.name}: text ≥ 12 px (start, after a miss, model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const [ci, c] of LAYOUT_CASES.entries()) {
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(500);
      if (ci % 2 === 0) await forceFallback(page);
      const a = await textAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.mode} L${c.level} start: smallest text "${a.minText}"`).toBeGreaterThanOrEqual(12);
      await missOnce(page, ex);
      await answering(page);
      await page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
      const m = await textAudit(page);
      expect.soft(m.minPx, `${vp.name} ${c.mode} L${c.level} after a miss: smallest text "${m.minText}"`).toBeGreaterThanOrEqual(12);
      await missOnce(page, ex);
      await modelShown(page);
      await answering(page);
      await page.waitForTimeout(600);
      const b = await textAudit(page);
      expect.soft(b.minPx, `${vp.name} ${c.mode} L${c.level} model: smallest text "${b.minText}"`).toBeGreaterThanOrEqual(12);
    }
  });
}

test("QA reduced motion: nothing on the board loops, and the glowing model keeps its focus ring", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(300_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
  }));
  const found: string[] = [];
  for (const [level, mode] of [[0, "pick"], [3, "build"], [6, "who"], [4, "council"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex);
    await answering(page);
    await missOnce(page, ex);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
    // the glowing control, focused by keyboard, shows the focus outline (box-shadow carries the glow)
    const glow = page.locator(".tt-stage .is-model").first();
    if (await glow.count()) {
      await page.keyboard.press("Shift");
      await glow.focus();
      const ring = await glow.evaluate((e) => getComputedStyle(e).outlineStyle);
      expect(ring, `${mode} model focus ring`).not.toBe("none");
    }
  }
  expect(found.filter((s) => /tt-|board|stage/.test(s))).toEqual([]);
});

test("QA captions while muted: the scene, the prompt, the diagnosed hint and the praise all reach the caption region", async ({ page }, info) => {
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
  const ex = await startAt(page, 5, "stuck");
  await page.waitForTimeout(5000);
  await missOnce(page, ex, "same");
  await hintShown(page, /tried that way already/i);
  await answering(page);
  await solve(page, "tap", ex);
  await nextExercise(page, ex.id);
  const caps = await page.evaluate(() => (window as unknown as { __caps: string[] }).__caps);
  for (const re of [/^What could \w+ try\?/, /tried that way already/, /You used the hint and looked again/]) expect(caps.some((c) => re.test(c)), `${re} in ${JSON.stringify(caps)}`).toBe(true);
  expect(caps.some((c) => c.includes(lines[`tt.sc.stuck.${["kite", "knot", "song", "tower", "puzzle", "fins", "poem", "juggle", "boat", "map", "bridge", "jump"][P(ex, "s")]}`]!.text.slice(0, 20)))).toBe(true);
  const muted = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).muted);
  expect(muted).toBe(true);
});
