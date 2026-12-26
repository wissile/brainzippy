import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { summitCamp } from "../src/games/summit-camp/definition";
import { MATES } from "../src/games/summit-camp/data";
import { BAND, type Form, cardsOf, formOf } from "../src/games/summit-camp/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Snug's Summit Camp: story → a whole round by tap (tutorial hand, the route fills, the finale last) → outro → sticker
 * and level up; a keyboard-only round; a drag round (teammates onto tasks, steps onto rungs, cards onto bins); first
 * miss → the diagnosed hint card (it stays on screen) and the glowing clue, second miss → the worked model; every inner
 * game by tap and keyboard; every control (and Back, Music, Sound, replay) on screen, ≥ 44 px, unclipped and uncovered
 * at its centre and four inner points at six viewports, at the start, with the helper, after the first miss and with
 * the model, in the app fonts and in forced DejaVu Sans; the trusted-adult bin, the "tell another" line and the hint
 * must be visible; board text ≥ 12 px; mouse misses never move focus; reduced motion; captions while muted.
 * Screenshots in reviewDir("summit-camp").
 */
const REVIEW = reviewDir("summit-camp");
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
const lines = JSON.parse(readFileSync("src/games/summit-camp/voice.json", "utf8")).lines as Record<string, { text: string }>;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("sc-board");
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const FALLBACK = '*{font-family:"DejaVu Sans",sans-serif !important}';
const forceFallback = async (page: Page) => {
  await page.addStyleTag({ content: FALLBACK });
  await page.waitForTimeout(150);
};
const modelShown = (page: Page) => expect(page.getByTestId("sc-model")).toBeVisible({ timeout: 20_000 });

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "summit-camp": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `form` (optionally matching `want`). */
async function startAt(page: Page, level: number, form: Form, want: (e: Exercise) => boolean = () => true, done = 0) {
  let s = SEED;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && want(e);
  let round = buildRound(summitCamp, { level, seed: s });
  for (let guard = 0; guard < 200 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(summitCamp, { level, seed: ++s });
  if (!ex) throw new Error(`no ${form} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "summit-camp", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/summit-camp");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  if (id === "sc-tutorial-choose") return summitCamp.exercises[0]!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(summitCamp, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`exercise ${id} not in the rebuilt round`);
  return ex;
}
async function nextExercise(page: Page, id: string) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 45_000 }).not.toBe(id);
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
const isOn = async (page: Page, s: string) => (await page.locator(s).count()) > 0 && (await page.locator(s).first().getAttribute("aria-disabled")) === "true";

/** Give each task its teammate (skipping tasks already locked as fitting). */
async function matchTasks(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [t, m] of Object.entries(pairs)) {
    if (await isOn(page, sel("sc-task", t))) continue;
    await activate(page, sel("sc-task", t), way);
    await expect(board(page)).toHaveAttribute("data-open", t);
    await activate(page, sel("sc-mate", m), way);
  }
}
async function placeSteps(page: Page, order: readonly string[], way: Way) {
  for (const id of order) if ((await page.locator(sel("sc-step", id)).count()) > 0) await activate(page, sel("sc-step", id), way);
}
async function sortCards(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [c, b] of Object.entries(pairs)) {
    const cell = page.locator(sel("sc-cell", `${c}:${b}`));
    if ((await cell.getAttribute("aria-disabled")) === "true") continue;
    await activate(page, sel("sc-cell", `${c}:${b}`), way);
  }
}
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), way);
  if (a.kind === "sequence") {
    await placeSteps(page, a.order, way);
    return activate(page, '[data-testid="done"]', way);
  }
  if (a.kind === "match") {
    if (formOf(e) === "match") await matchTasks(page, a.pairs, way);
    else await sortCards(page, a.pairs, way);
    return activate(page, '[data-testid="done"]', way);
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
/** A wrong answer of the right kind (first or second miss). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "choice") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const right = [a.correct, ...(a.also ?? [])];
    return press(page, sel("choice", a.options.find((o) => !right.includes(o.id) && free.includes(o.id))!.id));
  }
  if (a.kind === "sequence") {
    await placeSteps(page, [...a.order].reverse(), "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match" && formOf(ex) === "match") {
    const used = new Set([...Object.values(a.pairs), ...Object.values(a.accept ?? {}).flat()]);
    const spare = MATES.find((m) => !used.has(m))!;
    const [first, ...rest] = Object.keys(a.pairs);
    await press(page, sel("sc-task", first!));
    await press(page, sel("sc-mate", spare));
    if (n === 1) await matchTasks(page, Object.fromEntries(rest.map((t) => [t, a.pairs[t]!])), "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    const unsafe = a.items.find((it) => a.pairs[it.id] === "adult")!.id;
    await sortCards(page, { ...a.pairs, [unsafe]: "alone" }, "tap");
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="sc-mate"]', '[data-testid="sc-task"]', '[data-testid="sc-step"]', '[data-testid="sc-rung"]', '[data-testid="sc-cell"]', '[data-testid="nav-back"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '[data-testid="replay"]'];
/** Must be fully on screen whenever rendered: the trusted-adult bin, the model's "tell another" line, the hint, the safety card. */
const MUST_SEE = ['[data-testid="sc-bin-adult"]', '[data-testid="sc-tell-another"]', '[data-testid="sc-hint"]', '[data-testid="sc-safety"]', '[data-testid="sc-model"]'];
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate(([sels, must]) => {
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
    for (const s of must)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) { bad.push(`${s}: hidden`); continue; }
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad.push(`${s}: off screen`);
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
          const pr = p.getBoundingClientRect();
          if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1 || r.left < pr.left - 1 || r.right > pr.right + 1) { bad.push(`${s}: clipped by ${p.className.toString().split(" ")[0]}`); break; }
        }
      }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".sc-card, .sc-matecard, .sc-target, .sc-task, .sc-step, .sc-rung, .sc-cell, .sc-check, .sc-model, .sc-hint, .sc-safe, .sc-sheet, .sc-panel, .sc-scene"))) {
      if (el.getBoundingClientRect().width > 1.5 && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)) bad.push(`${el.className.split(" ")[0]} "${el.textContent?.trim().slice(0, 30)}": content larger than its box`);
    }
    return bad;
  }, [CONTROLS, MUST_SEE] as const);
}
async function noOverflow(page: Page, tag = "") {
  const vp = page.viewportSize()!;
  const over = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  expect(over.w, `${tag} page width`).toBeLessThanOrEqual(vp.width + 1);
  expect(over.h, `${tag} page height`).toBeLessThanOrEqual(vp.height + 1);
  expect(await unreachableControls(page), `${tag} controls on screen and pressable`).toEqual([]);
}

async function playRound(page: Page, way: Way, shot: (name: string) => Promise<unknown>) {
  const forms: string[] = [];
  const stages: number[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    forms.push(formOf(ex));
    stages.push(Number(await board(page).getAttribute("data-stage")));
    if (i === 3 || i === 7) await shot(`03-${i}-${formOf(ex)}`);
    if (way === "keyboard") await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="sc-board"]') && document.activeElement?.getAttribute("aria-disabled") !== "true"), { timeout: 15_000 }).toBe(true);
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  return { forms, stages };
}

test("a whole round by tap: story, tutorial hand, the route fills, Route Briefing last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-tap-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/summit-camp");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');
  expect(await screen(page).getAttribute("data-exercise")).toBe("sc-tutorial-choose");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");
  const { forms, stages } = await playRound(page, "tap", shot);
  expect(forms.at(-1)).toBe("route");
  expect(forms.slice(0, -1)).not.toContain("route");
  expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Summit Team" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("summit-camp");
  expect(stored.progress.levels["summit-camp"]).toBe(1);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 9: five inner games and the Debrief)", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-kb-${name}.png` });
  await setState(page, 9);
  await page.goto("/play/summit-camp");
  await page.getByTestId("story-begin").focus();
  await page.keyboard.press("Enter");
  await page.getByTestId("story-skip").focus();
  await page.keyboard.press("Enter");
  const { forms } = await playRound(page, "keyboard", shot);
  expect(forms.at(-1)).toBe("debrief");
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("outro-skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

async function dragTo(page: Page, from: string, to: string) {
  const a = (await page.locator(from).first().boundingBox())!, b = (await page.locator(to).first().boundingBox())!;
  const sx = a.x + a.width / 2, sy = a.y + a.height / 2, tx = b.x + b.width / 2, ty = b.y + b.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(sx + ((tx - sx) * i) / 12, sy + ((ty - sy) * i) / 12);
  await page.mouse.up();
  await page.waitForTimeout(150);
}
test("a drag round (desktop): teammates dragged onto tasks, steps onto rungs, Debrief cards onto their bins", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mouse drag");
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const m = await startAt(page, 1, "match");
  if (m.answer.kind !== "match") throw new Error("match");
  for (const [t, mate] of Object.entries(m.answer.pairs)) await dragTo(page, sel("sc-mate", mate), sel("sc-task", t));
  await expect(page.locator(`${sel("sc-task", Object.keys(m.answer.pairs)[0]!)}`)).toHaveAttribute("aria-label", /has it/);
  await press(page, '[data-testid="done"]');
  await nextExercise(page, m.id);
  const o = await startAt(page, 4, "order");
  if (o.answer.kind !== "sequence") throw new Error("sequence");
  for (const [i, id] of o.answer.order.entries()) await dragTo(page, sel("sc-step", id), sel("sc-rung", String(i)));
  await press(page, '[data-testid="done"]');
  await nextExercise(page, o.id);
  const d = await startAt(page, 7, "debrief");
  if (d.answer.kind !== "match") throw new Error("match");
  for (const [c, b] of Object.entries(d.answer.pairs)) await dragTo(page, `[data-testid="sc-problem"][data-value="${c}"] .sc-problem`, `[data-testid="sc-bin-${b}"]`);
  await expect(page.locator(sel("sc-cell", `${Object.keys(d.answer.pairs)[0]}:${Object.values(d.answer.pairs)[0]}`))).toHaveAttribute("aria-pressed", "true");
  await press(page, '[data-testid="done"]');
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

const hintText = (id: string) => lines[id]!.text.slice(0, 28);
test("misses: the diagnosed hint stays on screen with the glowing clue on the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // Team Roles · choose: the picked teammate's strength → "Look at X's card"; ✗ on the card; then the model
  const ch = await startAt(page, 0, "choose");
  if (ch.answer.kind !== "choice") throw new Error("choice");
  const wrongMate = ch.answer.options.find((o) => o.id !== (ch.answer.kind === "choice" ? ch.answer.correct : ""))!.id;
  await press(page, sel("choice", wrongMate));
  await answering(page);
  await expect(page.getByTestId("sc-hint")).toContainText(`Look at ${wrongMate.charAt(0).toUpperCase()}`);
  await expect(page.locator(sel("choice", wrongMate))).toHaveClass(/is-out/);
  await expect(page.locator(sel("choice", wrongMate))).toHaveAttribute("tabindex", "-1");
  // a mouse miss never moves focus to another control
  expect(await page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "body")).not.toBe("choice");
  await missOnce(page, ch, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.locator(".sc-matecard.is-model")).toHaveCount(1);
  await shot("07-model-choose");
  await solve(page, "tap", ch);
  await nextExercise(page, ch.id);

  // Read the Message: a certainty card → "Can anyone be sure"; the reply glows
  const rd = await startAt(page, 1, "read");
  await missOnce(page, rd, 1);
  await answering(page);
  await expect(page.getByTestId("sc-hint")).toBeVisible();
  await expect(page.locator(".sc-msg.is-clue")).toHaveCount(1);
  await shot("08-miss-read");
  await solve(page, "tap", rd);
  await nextExercise(page, rd.id);

  // Pressure Point · say no: the safety card appears with the hint; the model ends with a trusted adult
  const sn = await startAt(page, 5, "sayno", single);
  await missOnce(page, sn, 1);
  await answering(page);
  await expect(page.getByTestId("sc-safety")).toContainText("trusted adult");
  await missOnce(page, sn, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("sc-model")).toContainText("trusted adult");
  await shot("09-model-sayno");
  await solve(page, "tap", sn);
  await nextExercise(page, sn.id);

  // Team Roles · match: a spare teammate on a task → that teammate's strength line glows; the other tasks lock ✓
  const mt = await startAt(page, 2, "match");
  await missOnce(page, mt, 1);
  await answering(page);
  await expect(page.getByTestId("sc-hint")).toContainText("Look at");
  await expect(page.locator(".sc-target .sc-strength.is-clue")).toHaveCount(1);
  await expect(page.locator(".sc-task.is-right")).toHaveCount(Object.keys(mt.answer.kind === "match" ? mt.answer.pairs : {}).length - 1);
  await missOnce(page, mt, 2);
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("done")).toHaveAttribute("aria-label", /worked answer/);
  await shot("10-model-match");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, mt.id);

  // Goal Ladder · order: reversed → "the first step marked with a cross" and a ✗ step in the pool
  const od = await startAt(page, 4, "order");
  await missOnce(page, od, 1);
  await answering(page);
  await expect(page.getByTestId("sc-hint")).toContainText("marked with a cross");
  await expect(page.locator(".sc-step.is-early")).toHaveCount(1);
  await missOnce(page, od, 2);
  await modelShown(page);
  await answering(page);
  await shot("11-model-order");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, od.id);

  // Photo: the "didn't say it was OK" line glows; safety card; model
  const ph = await startAt(page, 9, "photo");
  await missOnce(page, ph, 1);
  await answering(page);
  await expect(page.getByTestId("sc-hint")).toContainText("didn't say it was OK");
  await expect(page.locator(".sc-consent.is-clue")).toHaveCount(1);
  await expect(page.getByTestId("sc-safety")).toContainText("trusted adult");
  await shot("12-miss-photo");
  await solve(page, "tap", ph);
  await nextExercise(page, ph.id);

  // Summit Debrief (level 11): the unsafe secret placed "alone" → the secret hint; the model says "tell another"
  const db = await startAt(page, 11, "debrief");
  expect(cardsOf(db).some((c) => c.kind === "secret")).toBe(true);
  if (db.answer.kind !== "match") throw new Error("match");
  const secret = db.answer.items.find((it) => it.id.startsWith("secret-"))!.id;
  await sortCards(page, { ...db.answer.pairs, [secret]: "friend" }, "tap");
  await press(page, '[data-testid="done"]');
  await answering(page);
  await expect(page.getByTestId("sc-hint")).toContainText(hintText("sc.hint.secret"));
  await shot("13-miss-secret");
  await sortCards(page, { [secret]: "alone" }, "tap");
  await press(page, '[data-testid="done"]');
  await modelShown(page);
  await answering(page);
  await expect(page.getByTestId("sc-tell-another")).toContainText("If the first adult can't help, tell another");
  await expect(page.getByTestId("sc-model")).toContainText("won't be in trouble for telling");
  await shot("14-model-debrief");
  await press(page, '[data-testid="done"]');
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("a keyboard miss puts focus on the first control still worth pressing (never a ruled-out one)", async ({ page }) => {
  test.setTimeout(200_000);
  const ex = await startAt(page, 3, "step");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const right = [ex.answer.correct, ...(ex.answer.also ?? [])];
  const wrong = ex.answer.options.find((o) => !right.includes(o.id))!.id;
  await page.locator(sel("choice", wrong)).focus();
  await page.keyboard.press("Enter");
  await answering(page);
  await expect.poll(() => page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    return !!a && a.dataset.testid === "choice" && a.getAttribute("aria-disabled") !== "true";
  }), { timeout: 15_000 }).toBe(true);
});

/** Items where two misses are possible (a pick-one with one fitting card; with two, the first miss leaves only fitting cards). */
const single = (e: Exercise) => e.answer.kind !== "choice" || !e.answer.also?.length;
const CASES: { level: number; form: Form; want?: (e: Exercise) => boolean }[] = [
  { level: 0, form: "choose" }, { level: 0, form: "match" }, { level: 0, form: "route" }, { level: 1, form: "read" }, { level: 2, form: "body" }, { level: 3, form: "step" },
  { level: 4, form: "order" }, { level: 5, form: "sayno" }, { level: 6, form: "debrief" }, { level: 7, form: "rewrite" }, { level: 8, form: "include" },
  { level: 9, form: "photo" }, { level: 10, form: "setback" }, { level: 10, form: "match", want: (e) => (e.params?.n ?? 0) === 4 }, { level: 11, form: "debrief" },
];
test("every inner game and form plays by tap and keyboard (fallback font)", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  for (const [i, c] of CASES.entries()) {
    const way: Way = i % 2 ? "keyboard" : "tap";
    const ex = await startAt(page, c.level, c.form, c.want);
    await expect(board(page)).toHaveAttribute("data-form", c.form);
    await forceFallback(page);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${REVIEW}/${info.project.name}-20-${c.form}-L${c.level}-${i}-${way}.png` });
    await noOverflow(page, `L${c.level} ${c.form}`);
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
    for (const [ci, c] of CASES.entries()) {
      const tag = `${vp.name} L${c.level} ${c.form}`;
      const ex = await startAt(page, c.level, c.form, (e) => single(e) && (c.want?.(e) ?? true), 3);
      await page.waitForTimeout(400);
      expect.soft(await unreachableControls(page), `${tag} start`).toEqual([]);
      await forceFallback(page);
      expect.soft(await unreachableControls(page), `${tag} start (fallback font)`).toEqual([]);
      const over = await page.evaluate(() => ({ h: document.documentElement.scrollHeight - innerHeight, w: document.documentElement.scrollWidth - innerWidth }));
      expect.soft(over.h, `${tag} no page scroll (y)`).toBeLessThanOrEqual(1);
      expect.soft(over.w, `${tag} no page scroll (x)`).toBeLessThanOrEqual(1);
      const name = `${c.form}-L${c.level}-${ci}`;
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-helper.png` });
      await answering(page);
      await page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
      await expect(page.getByTestId("sc-hint")).toBeVisible();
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

/** Board text: rendered size ≥ 12 px everywhere (cards, chat, grid, hint and model). */
const textAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "" };
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="sc-board"] *'))) {
      if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      if (el.closest("svg, .sr-only") || !el.getBoundingClientRect().width) continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < out.minPx) { out.minPx = px; out.minText = el.textContent!.trim().slice(0, 30); }
    }
    return out;
  });
for (const vp of [VIEWPORTS[1]!, VIEWPORTS[3]!]) {
  test(`QA ${vp.name}: text ≥ 12 px (start, after a miss, model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const [ci, c] of CASES.entries()) {
      const ex = await startAt(page, c.level, c.form, (e) => single(e) && (c.want?.(e) ?? true));
      await page.waitForTimeout(400);
      if (ci % 2 === 0) await forceFallback(page);
      const a = await textAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.form} L${c.level} start: "${a.minText}"`).toBeGreaterThanOrEqual(12);
      await missOnce(page, ex, 1);
      await answering(page);
      const m = await textAudit(page);
      expect.soft(m.minPx, `${vp.name} ${c.form} L${c.level} miss: "${m.minText}"`).toBeGreaterThanOrEqual(12);
      await missOnce(page, ex, 2);
      await modelShown(page);
      await answering(page);
      const b = await textAudit(page);
      expect.soft(b.minPx, `${vp.name} ${c.form} L${c.level} model: "${b.minText}"`).toBeGreaterThanOrEqual(12);
    }
  });
}

test("QA reduced motion: nothing on the board loops, and the glowing model keeps a visible focus ring", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
  }));
  const found: string[] = [];
  for (const [level, form] of [[0, "choose"], [4, "order"], [9, "photo"], [8, "debrief"]] as const) {
    const ex = await startAt(page, level, form, single);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${form} model: ${s}`));
    const glow = page.locator(".is-model").first();
    await glow.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const ring = await page.evaluate(() => { const a = document.activeElement as HTMLElement; const cs = getComputedStyle(a); return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) }; });
    expect(ring.style, `${form} focus ring`).toBe("solid");
    expect(ring.width).toBeGreaterThanOrEqual(3);
  }
  expect(found.filter((s) => /sc-|board|stage/.test(s))).toEqual([]);
});

test("QA captions while muted: the prompt, the diagnosed hint and the praise reach the caption region", async ({ page }, info) => {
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
  const ex = await startAt(page, 7, "rewrite");
  await missOnce(page, ex, 1);
  await answering(page);
  await solve(page, "tap", ex);
  await nextExercise(page, ex.id);
  const caps = await page.evaluate(() => (window as unknown as { __caps: string[] }).__caps);
  const heard = (id: string) => caps.some((c) => c.includes(lines[id]!.text.slice(0, 24)));
  expect(heard("sc.prompt.rewrite"), "prompt").toBe(true);
  expect(caps.some((c) => /How might|Would the team know/.test(c)), "hint").toBe(true);
  expect(heard("sc.praise.again"), "praise").toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).muted)).toBe(true);
});
