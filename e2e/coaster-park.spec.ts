import { type Page, expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { coasterPark } from "../src/games/coaster-park/definition";
import { BAND } from "../src/games/coaster-park/generator";
import { DIAL_MASS, DIAL_SPEED, type Mode, dialId, dialSolutions, gameOf, keFactor, modeOf, parseDial } from "../src/games/coaster-park/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Dabble's Coaster Park: story → a whole round by tap and keyboard → outro → badge + level up; first miss shows Brix
 * with a diagnosed hint and the method card, second miss the worked model (keypad, choice, dial, sort, ticks, hills);
 * every inner game by tap, keyboard and drag; every control on screen and uncovered at five viewports, before a
 * miss, with the helper and with the model (screenshots in reviewDir("coaster-park")).
 */
const REVIEW = reviewDir("coaster-park");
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
const board = (page: Page) => page.getByTestId("cp-board");
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const hintShown = (page: Page, re: RegExp) => expect(page.locator(".helper-bubble, .prompt-pill").filter({ hasText: re }).first()).toBeVisible({ timeout: 20_000 });

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "coaster-park": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, seed = SEED) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(coasterPark, { level, seed: s });
  for (let guard = 0; guard < 80 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(coasterPark, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "coaster-park", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/coaster-park");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(coasterPark, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
    await expect(page.getByTestId("cp-display")).toContainText(valueText(v));
    return page.keyboard.press("Enter");
  }
  for (const d of valueText(v)) await press(page, sel("key", d));
  await expect(page.getByTestId("cp-display")).toContainText(valueText(v));
  return press(page, '[data-testid="done"]');
}
async function setDial(page: Page, id: string, way: Way) {
  const [a, b] = parseDial(id);
  for (let guard = 0; guard < 12; guard++) {
    const [ca, cb] = parseDial((await board(page).getAttribute("data-dial"))!);
    if (ca === a && cb === b) break;
    const key = ca !== a ? (ca < a ? "m+" : "m-") : cb < b ? "s+" : "s-";
    await activate(page, sel("cp-step", key), way === "drag" ? "tap" : way);
  }
  await expect(board(page)).toHaveAttribute("data-dial", id);
}
async function sortStores(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [item, store] of Object.entries(pairs)) {
    if ((await page.locator(sel("cp-card", item)).count()) === 0) continue; // already right after a miss
    if (way === "drag") await dragTo(page, sel("cp-card", item), sel("cp-bin", store));
    else {
      await activate(page, sel("cp-card", item), way);
      await activate(page, sel("cp-bin", store), way);
    }
  }
}
async function clearSlots(page: Page) {
  for (let guard = 0; guard < 6 && (await page.locator('[data-testid="cp-slot"].is-full[aria-disabled="false"]').count()) > 0; guard++) await press(page, '[data-testid="cp-slot"].is-full[aria-disabled="false"]');
}
async function placeHills(page: Page, order: readonly string[], way: Way) {
  await clearSlots(page);
  for (const [i, id] of order.entries()) {
    if (way === "drag") await dragTo(page, sel("cp-card", id), sel("cp-slot", String(i)));
    else await activate(page, sel("cp-card", id), way);
  }
}

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  const flat: Way = way === "drag" ? "tap" : way;
  if (a.kind === "numeric") return typeValue(page, a.value, flat);
  if (a.kind === "choice" && modeOf(e) === "dial") {
    await setDial(page, a.correct, flat);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), flat);
  if (a.kind === "match") {
    await sortStores(page, a.pairs, way);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "set") {
    for (const id of a.correct) await activate(page, sel("choice", id), flat);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "sequence") {
    await placeHills(page, a.order, way);
    return activate(page, '[data-testid="done"]', flat);
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
/** A wrong answer of the right kind (first or second miss). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeValue(page, a.value + (n === 1 ? 7 : 9), "tap");
  if (a.kind === "choice" && modeOf(ex) === "dial") {
    const sols = dialSolutions(P(ex, "target"));
    const wrong = DIAL_MASS.flatMap((m) => DIAL_SPEED.map((s) => dialId(m, s))).filter((id) => !sols.includes(id) && keFactor(...parseDial(id)) !== 1);
    await setDial(page, wrong[n - 1]!, "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "choice") return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
  if (a.kind === "match") {
    const it0 = a.items[0]!.id;
    const wrongT = a.targets.filter((t) => t.id !== a.pairs[it0])[n - 1]!.id;
    await sortStores(page, { ...a.pairs, [it0]: wrongT }, "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const phys = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]!.id;
    for (const id of await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!))) await press(page, sel("choice", id));
    await press(page, sel("choice", phys));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "sequence") {
    const decoy = P(ex, "dec") && n === 1;
    await placeHills(page, decoy ? ["hx", ...a.order.slice(1)] : [...a.order].reverse(), "tap");
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="key"]', '[data-testid="cp-step"]', '[data-testid="cp-card"]', '[data-testid="cp-slot"]', '[data-testid="cp-bin"]', '[data-testid="cp-chip"]'];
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
async function noOverflow(page: Page, tag = "") {
  const vp = page.viewportSize()!;
  const over = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  expect(over.w, `${tag} page width`).toBeLessThanOrEqual(vp.width + 1);
  expect(over.h, `${tag} page height`).toBeLessThanOrEqual(vp.height + 1);
  expect(await unreachableControls(page), `${tag} controls on screen and pressable`).toEqual([]);
}

test("a whole round by tap and keyboard: tutorial hand, sign-off last, outro, badge and level up", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/coaster-park");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');

  expect(await screen(page).getAttribute("data-exercise")).toBe("cp-tutorial-pe");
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
  expect(games.at(-1)).toBe("signoff");
  expect(games.slice(0, -1)).not.toContain("signoff");
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Ride Inspector" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("ride-inspector");
  expect(stored.progress.levels["coaster-park"]).toBe(1);
  expect(errors).toEqual([]);
});

test("misses: a diagnosed hint with the method card on the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // keypad (GPE): an answer worked with g = 9.8 is right, with a note that the cards round g to 10
  const pe98 = await startAt(page, 1, "pe");
  await typeValue(page, Math.round(P(pe98, "mass") * 9.8 * P(pe98, "h")) / 1000, "tap");
  await expect(page.getByTestId("cp-g98")).toContainText("round g to 10");
  await nextExercise(page, pe98.id);

  // keypad (GPE): forgetting g is diagnosed; the model fills in the answer to confirm
  const pe = await startAt(page, 1, "pe");
  await typeValue(page, P(pe, "mass") * P(pe, "h"), "tap");
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await hintShown(page, /Did you use g/);
  await answering(page);
  await expect(page.getByTestId("cp-method")).toContainText("g = 10 N/kg");
  await typeValue(page, 999, "keyboard");
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  if (pe.answer.kind !== "numeric") throw new Error("numeric");
  await expect(page.getByTestId("cp-display")).toContainText(String(pe.answer.value));
  await shot("07-model-pe");
  await page.keyboard.press("Enter");
  await nextExercise(page, pe.id);

  // choice (bumper cars): "the bigger car pushes harder"
  const push = await startAt(page, 2, "push", (e) => P(e, "mr") !== P(e, "mb"));
  const bigger = P(push, "mr") > P(push, "mb") ? "red" : "blue";
  await press(page, sel("choice", bigger));
  await hintShown(page, /Bigger doesn't push harder/i);
  await answering(page);
  await expect(page.locator(sel("choice", bigger))).toHaveClass(/is-out/);
  await press(page, sel("choice", bigger === "red" ? "blue" : "red"));
  await expect(page.locator(sel("choice", "eq"))).toHaveClass(/is-model/, { timeout: 20_000 });
  await answering(page);
  await expect(page.locator(".cp-forces")).toBeVisible();
  await shot("08-model-push");
  await press(page, sel("choice", "eq"));
  await nextExercise(page, push.id);

  // dial: treating speed like mass ("speed ×2 for KE ×2") is diagnosed; the model sets the dials
  const dial = await startAt(page, 1, "dial", (e) => P(e, "target") === 4);
  await setDial(page, dialId(2, 2), "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /too much|Speed counts twice|more than the target/i);
  await answering(page);
  await expect(page.getByTestId("cp-tried")).toContainText("× 8");
  await missOnce(page, dial, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  if (dial.answer.kind !== "choice") throw new Error("choice");
  await expect(board(page)).toHaveAttribute("data-dial", dial.answer.correct);
  await shot("09-model-dial");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, dial.id);

  // sort (energy stores): the wrong pair is diagnosed by the moment's true store
  const stores = await startAt(page, 3, "stores");
  if (stores.answer.kind !== "match") throw new Error("match");
  await missOnce(page, stores, 1);
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await expect(page.locator(sel("cp-card", stores.answer.items[0]!.id))).toBeVisible();
  await missOnce(page, stores, 2);
  // on phones the sorted bins are the worked model (the step list is hidden there)
  await expect(page.locator('[data-testid="model-steps"]:visible, .cp-chip.is-model:visible').first()).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("10-model-stores");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, stores.id);

  // ticks (chemical or physical): ticking the food colouring is diagnosed
  const ch = await startAt(page, 4, "change", (e) => e.answer.kind === "set" && e.answer.options.some((o) => o.id === "colour"));
  if (ch.answer.kind !== "set") throw new Error("set");
  for (const id of [...ch.answer.correct, "colour"]) await press(page, sel("choice", id));
  await press(page, '[data-testid="done"]');
  await hintShown(page, /colour change alone/i);
  await answering(page);
  await expect(page.locator(sel("choice", "colour"))).toHaveClass(/is-out/);
  await missOnce(page, ch, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await press(page, '[data-testid="done"]');
  await nextExercise(page, ch.id);

  // sign-off with a decoy: placing it is diagnosed; it is greyed out; the model places the hills
  const ord = await startAt(page, 6, "order");
  await missOnce(page, ord, 1);
  await hintShown(page, /too tall/i);
  await answering(page);
  await expect(page.locator(sel("cp-card", "hx"))).toHaveClass(/is-out/);
  await missOnce(page, ord, 2);
  await expect(page.getByTestId("model-steps")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("11-model-order");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, ord.id);
  expect(errors).toEqual([]);
});

test("every inner game plays by tap and keyboard (and drag on desktop)", async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  const desktop = info.project.name === "desktop";
  const cases: { level: number; mode: Mode; way: Way; want?: (e: Exercise) => boolean }[] = [
    { level: 0, mode: "clear", way: "keyboard" },
    { level: 3, mode: "clear", way: "tap", want: (e) => P(e, "loss") > 0 },
    { level: 4, mode: "heavy", way: "keyboard" },
    { level: 7, mode: "drop", way: "tap" },
    { level: 1, mode: "ke", way: "keyboard" },
    { level: 1, mode: "dial", way: "tap" },
    { level: 5, mode: "dial", way: "keyboard" },
    { level: 5, mode: "scale", way: "tap" },
    { level: 2, mode: "push", way: "keyboard" },
    { level: 2, mode: "after", way: "tap" },
    { level: 5, mode: "accel", way: "keyboard" },
    { level: 3, mode: "stores", way: desktop ? "drag" : "tap" },
    { level: 8, mode: "stores", way: "keyboard" },
    { level: 3, mode: "budget", way: "tap" },
    { level: 6, mode: "bars", way: "keyboard" },
    { level: 7, mode: "loss", way: "tap" },
    { level: 4, mode: "change", way: "keyboard" },
    { level: 6, mode: "evidence", way: "tap" },
    { level: 4, mode: "jar", way: "keyboard" },
    { level: 5, mode: "particles", way: "tap" },
    { level: 7, mode: "gas", way: "keyboard" },
    { level: 0, mode: "order", way: "keyboard" },
    { level: 2, mode: "order", way: desktop ? "drag" : "tap" },
    { level: 8, mode: "order", way: "keyboard" },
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
  { level: 1, mode: "pe" }, { level: 3, mode: "clear", want: (e) => P(e, "loss") > 0 }, { level: 4, mode: "heavy" }, { level: 7, mode: "drop" },
  { level: 1, mode: "ke" }, { level: 5, mode: "dial" }, { level: 5, mode: "scale" },
  { level: 2, mode: "push" }, { level: 2, mode: "after" }, { level: 5, mode: "accel" },
  { level: 8, mode: "stores" }, { level: 3, mode: "budget" }, { level: 6, mode: "bars" }, { level: 7, mode: "loss" },
  { level: 7, mode: "change", want: (e) => e.answer.kind === "set" && e.answer.options.length === 5 }, { level: 6, mode: "evidence" }, { level: 4, mode: "jar" }, { level: 5, mode: "particles" }, { level: 7, mode: "gas" },
  { level: 8, mode: "order" },
];
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    if (vp.name === "390x844") {
      await setState(page, 0);
      await page.goto("/play/coaster-park");
      await press(page, '[data-testid="story-begin"]');
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-story.png` });
    }
    for (const c of SWEEP) {
      const tag = `${vp.name} L${c.level} ${c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(400);
      expect.soft(await unreachableControls(page), `${tag} start`).toEqual([]);
      const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      expect.soft(over, `${tag} no page scroll`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.mode}-helper.png` });
      await answering(page);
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
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('[data-testid="cp-board"] svg.cp-diagram'))) {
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
  test(`QA ${vp.name}: diagram text ≥ 10 px and labels never overlap or leave the picture (start and model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(900_000);
    await page.setViewportSize(vp);
    for (const c of SWEEP) {
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(500);
      const a = await diagramAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.mode} start: smallest text "${a.minText}"`).toBeGreaterThanOrEqual(10);
      expect.soft(a.clashes, `${vp.name} ${c.mode} start`).toEqual([]);
      await missOnce(page, ex, 1);
      await answering(page);
      await missOnce(page, ex, 2);
      await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
      await answering(page);
      await page.waitForTimeout(1100);
      const b = await diagramAudit(page);
      expect.soft(b.minPx, `${vp.name} ${c.mode} model: smallest text "${b.minText}"`).toBeGreaterThanOrEqual(10);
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
  for (const [level, mode] of [[2, "push"], [8, "order"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
  }
  expect(found.filter((s) => /cp-|board|stage/.test(s))).toEqual([]);
});
