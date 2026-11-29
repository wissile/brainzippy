import { type Page, expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { arcadeWorkshop } from "../src/games/arcade-workshop/definition";
import { BAND } from "../src/games/arcade-workshop/generator";
import { countKindOf, opOf, predictKindOf } from "../src/games/arcade-workshop/hints";
import { type Mode, gameOf, modeOf } from "../src/games/arcade-workshop/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Toggle's Arcade Workshop: story → a whole round by tap and keyboard → outro → badge + level up; first miss shows Hoot
 * with a diagnosed hint and the method card, second miss the worked model (keypad, ticks, door cases, line cards,
 * outputs, prize labels, sorter choices, Playtest Night); every inner game by tap, keyboard and drag; every control on
 * screen and uncovered at five viewports, before a miss, with the helper and with the model (screenshots in
 * reviewDir("arcade-workshop")); keyboard focus after misses; diagram text size; reduced motion.
 */
const REVIEW = reviewDir("arcade-workshop");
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
const SEED = 777;
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("aw-board");
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const hintShown = (page: Page, re: RegExp) => expect(page.locator(".helper-bubble, .prompt-pill").filter({ hasText: re }).first()).toBeVisible({ timeout: 20_000 });

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "arcade-workshop": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, seed = SEED) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(arcadeWorkshop, { level, seed: s });
  for (let guard = 0; guard < 120 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(arcadeWorkshop, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "arcade-workshop", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/arcade-workshop");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(arcadeWorkshop, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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

async function typeValue(page: Page, v: number, way: Way) {
  if (way === "keyboard") {
    await page.getByTestId("done").focus();
    await page.keyboard.type(String(v));
    await expect(page.getByTestId("aw-display")).toContainText(String(v));
    return page.keyboard.press("Enter");
  }
  for (const d of String(v)) await press(page, sel("key", d));
  await expect(page.getByTestId("aw-display")).toContainText(String(v));
  return press(page, '[data-testid="done"]');
}
async function untickAll(page: Page) {
  for (const id of await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!))) await press(page, sel("choice", id));
}
async function setCases(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [item, t] of Object.entries(pairs)) {
    if ((await page.locator(`${sel("aw-case", `${item}:${t}`)}[aria-pressed="true"]`).count()) > 0) continue;
    await activate(page, sel("aw-case", `${item}:${t}`), way === "drag" ? "tap" : way);
  }
}
async function label(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [item, shelf] of Object.entries(pairs)) {
    if ((await page.locator(sel("aw-card", item)).count()) === 0) continue; // already right after a miss
    if (way === "drag") await dragTo(page, sel("aw-card", item), sel("aw-bin", shelf));
    else {
      await activate(page, sel("aw-card", item), way);
      await activate(page, sel("aw-bin", shelf), way);
    }
  }
}
async function clearSlots(page: Page) {
  for (let guard = 0; guard < 8 && (await page.locator('[data-testid="aw-slot"].is-full[aria-disabled="false"]').count()) > 0; guard++) await press(page, '[data-testid="aw-slot"].is-full[aria-disabled="false"]');
}
async function placeLines(page: Page, order: readonly string[], way: Way) {
  await clearSlots(page);
  for (const [i, id] of order.entries()) {
    if (way === "drag") await dragTo(page, sel("aw-card", id), sel("aw-slot", String(i)));
    else await activate(page, sel("aw-card", id), way);
  }
}

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  const flat: Way = way === "drag" ? "tap" : way;
  if (a.kind === "numeric") return typeValue(page, a.value, flat);
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), flat);
  if (a.kind === "set") {
    for (const id of a.correct) await activate(page, sel("choice", id), flat);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "match") {
    if (modeOf(e) === "cases") await setCases(page, a.pairs, way);
    else await label(page, a.pairs, way);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "sequence") {
    await placeLines(page, a.order, way);
    return activate(page, '[data-testid="done"]', flat);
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
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = a.options.find((o) => !a.correct.includes(o.id) && free.includes(o.id));
    await untickAll(page);
    if (wrong) await press(page, sel("choice", wrong.id));
    else for (const id of a.correct.slice(1)) await press(page, sel("choice", id)); // every wrong one is out: leave one right one unticked
    if (wrong) for (const id of a.correct) await press(page, sel("choice", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    const it = a.items[n - 1]!.id;
    const flip = a.targets.find((t) => t.id !== a.pairs[it])!.id;
    if (modeOf(ex) === "cases") await setCases(page, { ...a.pairs, [it]: flip }, "tap");
    else await label(page, { ...a.pairs, [it]: flip }, "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "sequence") {
    const out = await page.locator('[data-testid="aw-card"].is-out').count();
    await placeLines(page, n === 1 && !out ? ["dx", ...a.order.slice(1)] : [...a.order].reverse(), "tap");
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="key"]', '[data-testid="aw-case"]', '[data-testid="aw-card"]', '[data-testid="aw-slot"]', '[data-testid="aw-bin"]', '[data-testid="aw-chip"]'];
/** Every rendered control is fully on screen (x and y), ≥ 44 px, not clipped, and is what elementFromPoint finds at its centre. */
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
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!hit || !(hit === e || e.contains(hit))) bad.push(`${name}: covered by ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.getAttribute("class") ?? "").split(" ")[0]}` : "nothing"}`);
      }
    return bad;
  }, CONTROLS);
}
/** Code cards, tables, the playtest strip and the panel never hide part of their content (they clip with overflow: hidden). */
async function clippedContent(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const e of Array.from(document.querySelectorAll<HTMLElement>(".aw-code, .aw-script, .aw-bridge, .aw-table, .aw-events, .aw-panel, .aw-layout, .aw-scene"))) {
      if (e.getBoundingClientRect().height === 0) continue;
      if (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2) bad.push(`${String(e.className).split(" ")[0]}: ${e.scrollWidth}×${e.scrollHeight} in ${e.clientWidth}×${e.clientHeight}`);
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
  expect(await clippedContent(page), `${tag} content clipped`).toEqual([]);
}

test("a whole round by tap and keyboard: tutorial hand, Playtest Night last, outro, badge and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/arcade-workshop");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');

  expect(await screen(page).getAttribute("data-exercise")).toBe("aw-tutorial-trace");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");

  const ways: Way[] = ["tap", "keyboard", "tap", "keyboard", "tap", "keyboard", "tap", "keyboard"];
  const games: string[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    games.push(gameOf(ex));
    if (i === 2) await shot(`03-${modeOf(ex)}`);
    await solve(page, ways[i]!, ex);
    await nextExercise(page, ex.id);
  }
  expect(games.at(-1)).toBe("playtest");
  expect(games.slice(0, -1)).not.toContain("playtest");
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Arcade Engineer" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("arcade-engineer");
  expect(stored.progress.levels["arcade-workshop"]).toBe(1);
  expect(errors).toEqual([]);
});

test("misses: a diagnosed hint with the method card on the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // keypad (nested loops): adding the loops is diagnosed; the model fills in the answer to confirm
  const cnt = await startAt(page, 1, "count");
  await typeValue(page, P(cnt, "r") + P(cnt, "c"), "tap");
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await hintShown(page, /Nested loops don't add/);
  await answering(page);
  await expect(page.getByTestId("aw-method")).toContainText("multiply");
  await typeValue(page, 999, "keyboard");
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  if (cnt.answer.kind !== "numeric") throw new Error("numeric");
  await expect(page.getByTestId("aw-display")).toContainText(String(cnt.answer.value));
  await expect(page.locator(".aw-preview")).toBeVisible();
  await shot("07-model-count");
  await page.keyboard.press("Enter");
  await nextExercise(page, cnt.id);

  // door cases: treating "and" like "or" is diagnosed; the model sets every case
  const cs = await startAt(page, 2, "cases", (e) => opOf(e) === "and");
  if (cs.answer.kind !== "match") throw new Error("match");
  const asOr = Object.fromEntries(["tt", "tf", "ft", "ff"].map((c) => [`c-${c}`, c === "ff" ? "shut" : "open"]));
  await setCases(page, asOr, "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /And needs both sides true/);
  await answering(page);
  await missOnce(page, cs, 2);
  // on short landscape screens the toggles are the worked model (the step list is hidden there)
  await expect(page.locator('[data-testid="model-steps"]:visible, .aw-case.is-model:visible').first()).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("08-model-cases");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, cs.id);

  // Parsons: the = card is submittable, diagnosed and greyed; the model places every line
  const py = await startAt(page, 3, "parsons", (e) => e.answer.kind === "sequence" && e.answer.pieces.some((x) => x.id === "dx" && /= \d+:$/.test(x.text ?? "") && !/==/.test(x.text ?? "")));
  if (py.answer.kind !== "sequence") throw new Error("sequence");
  await placeLines(page, [py.answer.order[0]!, "dx", ...py.answer.order.slice(2)], "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /two equals signs/);
  await answering(page);
  await expect(page.locator(sel("aw-card", "dx"))).toHaveClass(/is-out/);
  await missOnce(page, py, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("09-model-parsons");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, py.id);

  // predict (indentation): treating the indent as cosmetic is diagnosed
  const pi = await startAt(page, 6, "predict", (e) => predictKindOf(e) === "indent" && P(e, "q") === 0);
  if (pi.answer.kind !== "choice") throw new Error("choice");
  await press(page, sel("choice", pi.answer.options.find((o) => o.text === String(P(pi, "a") * P(pi, "b")))!.id));
  await hintShown(page, /indent/i);
  await answering(page);
  await missOnce(page, pi, 2);
  await expect(page.locator(sel("choice", pi.answer.correct))).toHaveClass(/is-model/, { timeout: 20_000 });
  await answering(page);
  await shot("10-model-predict");
  await press(page, sel("choice", pi.answer.correct));
  await nextExercise(page, pi.id);

  // the sorter: "more data fixes it" and "it learned from data, so it's fair" are diagnosed
  const fx = await startAt(page, 7, "fix");
  await press(page, sel("choice", "more"));
  await hintShown(page, /More of the same examples/);
  await answering(page);
  await expect(page.locator(sel("choice", "more"))).toHaveClass(/is-out/);
  await press(page, sel("choice", "keep"));
  await expect(page.locator(sel("choice", "cover"))).toHaveClass(/is-model/, { timeout: 20_000 });
  await answering(page);
  await shot("11-model-fix");
  await press(page, sel("choice", "cover"));
  await nextExercise(page, fx.id);

  // nearest: "it knows the right shelf" is diagnosed on lopsided examples; the model draws the nearest-example line
  const nr = await startAt(page, 7, "nearest", (e) => P(e, "bias") === 1);
  if (nr.answer.kind !== "choice") throw new Error("choice");
  await press(page, sel("choice", nr.answer.correct === "spiky" ? "round" : "spiky"));
  await hintShown(page, /doesn't know the rule/);
  await answering(page);
  await press(page, sel("choice", "none"));
  await expect(page.locator(".aw-nn-line")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("12-model-nearest");
  await press(page, sel("choice", nr.answer.correct));
  await nextExercise(page, nr.id);

  // Playtest Night: a full rewrite is diagnosed (not the smallest fix)
  const pt = await startAt(page, 0, "playtest");
  if (pt.answer.kind !== "choice") throw new Error("choice");
  await press(page, sel("choice", pt.answer.options.find((o) => /Delete every script/.test(o.text ?? ""))!.id));
  await hintShown(page, /Starting over throws away/);
  await answering(page);
  await missOnce(page, pt, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("13-model-playtest");
  await press(page, sel("choice", pt.answer.correct));
  await nextExercise(page, pt.id);
  expect(errors).toEqual([]);
});

test("every inner game plays by tap and keyboard (and drag on desktop)", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const desktop = info.project.name === "desktop";
  const cases: { level: number; mode: Mode; way: Way; want?: (e: Exercise) => boolean }[] = [
    { level: 0, mode: "trace", way: "keyboard" },
    { level: 2, mode: "trace", way: "tap", want: (e) => P(e, "reset") === 1 },
    { level: 0, mode: "rules", way: "tap" },
    { level: 5, mode: "rules", way: "keyboard" },
    { level: 1, mode: "count", way: "tap" },
    { level: 4, mode: "count", way: "keyboard", want: (e) => countKindOf(e) === "torch" },
    { level: 7, mode: "count", way: "tap", want: (e) => countKindOf(e) === "triple" },
    { level: 1, mode: "grid", way: "keyboard" },
    { level: 2, mode: "cases", way: "tap" },
    { level: 5, mode: "cases", way: "keyboard" },
    { level: 6, mode: "cond", way: "tap" },
    { level: 3, mode: "parsons", way: desktop ? "drag" : "tap" },
    { level: 8, mode: "parsons", way: "keyboard" },
    { level: 3, mode: "predict", way: "tap" },
    { level: 8, mode: "predict", way: "keyboard", want: (e) => predictKindOf(e) === "bool" },
    { level: 4, mode: "label", way: desktop ? "drag" : "tap" },
    { level: 8, mode: "label", way: "keyboard" },
    { level: 4, mode: "nearest", way: "keyboard" },
    { level: 5, mode: "test", way: "tap" },
    { level: 6, mode: "fix", way: "keyboard" },
    { level: 0, mode: "playtest", way: "keyboard" },
    { level: 5, mode: "playtest", way: "tap" },
  ];
  for (const c of cases) {
    const ex = await startAt(page, c.level, c.mode, c.want);
    await expect(board(page)).toHaveAttribute("data-mode", c.mode);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${REVIEW}/${info.project.name}-20-l${c.level}-${c.mode}-${c.way}.png` });
    await noOverflow(page, `L${c.level} ${c.mode}`);
    await solve(page, c.way, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

// Every board at every viewport: on screen and pressable at the start (with the round-start helper), while the helper
// explains a first miss, and with the worked model after a second miss.
const SWEEP: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "trace" }, { level: 5, mode: "rules" },
  { level: 4, mode: "count", want: (e) => countKindOf(e) === "torch" }, { level: 7, mode: "count", want: (e) => countKindOf(e) === "triple" }, { level: 1, mode: "grid" },
  { level: 5, mode: "cases" }, { level: 6, mode: "cond" },
  { level: 8, mode: "parsons", want: (e) => P(e, "prog") === 2 }, { level: 3, mode: "parsons" },
  { level: 6, mode: "predict", want: (e) => predictKindOf(e) === "indent" && P(e, "q") === 0 }, { level: 8, mode: "predict", want: (e) => predictKindOf(e) === "nested" },
  { level: 8, mode: "label" }, { level: 4, mode: "nearest" }, { level: 5, mode: "test" }, { level: 6, mode: "fix" },
  { level: 5, mode: "playtest" },
];
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    if (vp.name === "390x844") {
      await setState(page, 0);
      await page.goto("/play/arcade-workshop");
      await press(page, '[data-testid="story-begin"]');
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-story.png` });
    }
    for (const c of SWEEP) {
      const tag = `${vp.name} L${c.level} ${c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(400);
      expect.soft(await unreachableControls(page), `${tag} start`).toEqual([]);
      expect.soft(await clippedContent(page), `${tag} start: content clipped`).toEqual([]);
      const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      expect.soft(over, `${tag} no page scroll`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-l${c.level}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-l${c.level}-helper.png` });
      await answering(page);
      await missOnce(page, ex, 2);
      await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      expect.soft(await clippedContent(page), `${tag} model: content clipped`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-l${c.level}-model.png` });
    }
  });
}

/** Diagram text: rendered size, and labels neither overlap nor run past the picture. */
const diagramAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "", clashes: [] as string[] };
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('[data-testid="aw-board"] svg.aw-diagram, [data-testid="aw-board"] svg.aw-preview'))) {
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
    // HTML text on the board (code, tables, cards) is never below 12 px
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="aw-board"] *'))) {
      if (el.closest("svg") || !el.childNodes.length || !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || getComputedStyle(el).visibility === "hidden" || getComputedStyle(el).opacity === "0") continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < out.minPx) { out.minPx = px; out.minText = el.textContent!.trim().slice(0, 30); }
    }
    return out;
  });

for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!]) {
  test(`QA ${vp.name}: text ≥ 12 px and diagram labels never overlap or leave the picture (start and model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    for (const c of SWEEP) {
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

test("QA keyboard only: focus after a miss lands on a control that answers Enter; Enter confirms the model", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one keyboard project");
  test.setTimeout(400_000);
  const focused = () => page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    return e ? { testid: e.dataset.testid ?? "", disabled: e.getAttribute("aria-disabled") === "true" } : null;
  });
  for (const [level, mode] of [[1, "count"], [5, "rules"], [5, "cases"], [3, "parsons"], [8, "label"], [6, "cond"]] as const) {
    const ex = await startAt(page, level, mode);
    await page.keyboard.press("Tab"); // keyboard user
    await missOnce(page, ex, 1);
    await answering(page);
    await page.keyboard.press("Shift"); // stays a keyboard user without moving focus
    await page.waitForTimeout(200);
    const f1 = await focused();
    if (f1 && f1.testid) {
      expect(f1.disabled, `${mode}: focus after the first miss is enabled`).toBe(false);
      expect(f1.testid, `${mode}: focus is not a digit key`).not.toBe("key");
    }
    await missOnce(page, ex, 2);
    await answering(page);
    // Check / Done / Run when the item has one (the model ticks and slots are not buttons to press), else the model option
    await ((await page.getByTestId("done").count()) ? page.getByTestId("done") : page.locator('[data-testid="choice"].is-model')).first().focus();
    await page.keyboard.press("Enter");
    await nextExercise(page, ex.id);
  }
});

test("QA screen reader: diagrams carry the givens; the live keypad display stays mounted", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "semantics are viewport-independent");
  test.setTimeout(240_000);
  const tr = await startAt(page, 0, "trace");
  await expect(page.locator(".aw-events")).toHaveAttribute("aria-label", /Playtest events in order: star/);
  await expect(page.locator(".aw-events")).not.toHaveAttribute("aria-label", /Score after each/);
  await expect(page.getByTestId("aw-display")).toHaveAttribute("aria-live", "polite");
  await typeValue(page, (tr.answer.kind === "numeric" ? tr.answer.value : 0) + 7, "tap");
  await answering(page);
  await expect(page.getByTestId("aw-display")).toHaveCount(1);
  const nr = await startAt(page, 4, "nearest");
  await expect(page.getByTestId("aw-diagram")).toHaveAttribute("aria-label", /New prize at size \d, \d points/);
  await expect(page.getByTestId("aw-diagram")).not.toHaveAttribute("aria-label", /Closest example/);
  const py = await startAt(page, 6, "predict", (e) => predictKindOf(e) === "indent");
  await expect(page.locator('[data-testid="aw-code"]')).toHaveAttribute("aria-label", /indented once/);
  expect(nr.id && py.id).toBeTruthy();
});

test("QA reduced motion: no infinite animation on the board or the model pulse", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
  }));
  const found: string[] = [];
  for (const [level, mode] of [[5, "cases"], [3, "parsons"], [6, "fix"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
  }
  expect(found.filter((s) => /aw-|board|stage/.test(s))).toEqual([]);
});
