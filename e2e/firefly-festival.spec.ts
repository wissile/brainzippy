import { mkdirSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { fireflyFestival } from "../src/games/firefly-festival/definition";
import { BAND, GAME_OF, type Form, formOf, givenDance, ruleOf, scriptsOf, solutionDance } from "../src/games/firefly-festival/generator";
import { COUNT_MIN, condId } from "../src/games/firefly-festival/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Toggle's Firefly Festival: five coding inner games and a finale — Firefly Dance (count, predict, build, fix), When
 * Tapped (listen, order, wire), Fruit Sorter (route, elif, rules), Pixel Lanterns (decode, rle, encode), Gate Counter
 * (tally, reset, formula), the Opening Show and Bug Patrol (ptest, pfix). Whole rounds by tap, keyboard and drag; first
 * miss → Fenn's diagnosed hint, second miss → the worked model; reward and level-up; every control on screen and
 * uncovered at five viewports in every inner game and state. Synthetic state only, always muted.
 */
const REVIEW = reviewDir("firefly-festival");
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
const SEED = 2026;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const isTouch = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-9-11", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "firefly-festival": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
const ANY = () => true;
/** Start a round at `level` whose current exercise is the band's first item of `form` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, form: Form, pick: (e: Exercise) => boolean = ANY, seed = SEED): Promise<Exercise> {
  let ex: Exercise | undefined;
  let s = seed;
  let round = buildRound(fireflyFestival, { level, seed: s });
  for (; s < seed + 60; s++) {
    round = buildRound(fireflyFestival, { level, seed: s });
    ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
    if (ex) break;
  }
  if (!ex && pick !== ANY) return startAt(page, level, form, ANY, seed);
  if (!ex) throw new Error(`no ${form} item at level ${level}`);
  // finales are closers: served on the last slot, so resume them with seven results already in
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "firefly-festival", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/firefly-festival");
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
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 25_000 }).catch(() => undefined);
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(fireflyFestival, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`exercise ${id} not in the rebuilt round`);
  return ex;
}
async function nextExercise(page: Page, id: string) {
  await expect
    .poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 60_000 })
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
async function setCount(page: Page, from: number, to: number, way: Way) {
  for (let c = from; c < to; c++) await activate(page, '[data-testid="count-up"]', way);
  for (let c = from; c > to; c--) await activate(page, '[data-testid="count-down"]', way);
  await expect(page.getByTestId("count")).toHaveText(String(to));
}
async function typeNumber(page: Page, n: number, way: Way) {
  for (const d of String(n)) await activate(page, sel("key", d), way);
}

/** Solve the exercise on screen the given way (drag where something is carried; tap on touch screens). */
async function solve(page: Page, way: Way, ex: Exercise) {
  if (way === "drag" && (await isTouch(page))) way = "tap";
  const pressWay: Way = way === "drag" ? "tap" : way;
  const f = formOf(ex);
  const a = ex.answer;
  if (f === "count" || f === "build" || f === "fix") {
    const sol = solutionDance(ex);
    const start = f === "fix" ? givenDance(ex)! : { count: COUNT_MIN, body: sol.body.map(() => null) };
    if (f !== "count") {
      for (const [i, b] of sol.body.entries()) {
        if (start.body[i] === b) continue;
        if (f === "fix") await activate(page, `[data-testid="slot"] >> nth=${i}`, pressWay); // empties it and chooses it
        if (way === "drag") await dragTo(page, sel("block", b!), `[data-testid="slot"] >> nth=${i}`);
        else await activate(page, sel("block", b!), pressWay);
        await expect(page.getByTestId("slot").nth(i)).toHaveAttribute("data-value", b!);
      }
    }
    await setCount(page, start.count, sol.count, pressWay);
    return activate(page, '[data-testid="done"]', pressWay);
  }
  if (f === "wire") {
    for (const s of scriptsOf(ex)) {
      if (way === "drag") await dragTo(page, sel("hat", s.hat!), sel("hat-slot", s.fly));
      else {
        await activate(page, sel("hat", s.hat!), pressWay);
        await activate(page, sel("hat-slot", s.fly), pressWay);
      }
      await expect(page.locator(sel("hat-slot", s.fly))).toHaveAttribute("data-hat", s.hat!);
    }
    return activate(page, '[data-testid="done"]', pressWay);
  }
  if (f === "rules") {
    const r = ruleOf(ex);
    await activate(page, sel("rule-slot", "c1"), pressWay);
    await activate(page, sel("cond", condId(r.c1)), pressWay);
    if (r.c2) {
      await activate(page, sel("rule-slot", "c2"), pressWay);
      await activate(page, sel("cond", condId(r.c2)), pressWay);
    }
    for (const [slot, bin] of [["b1", r.b1], ["b2", r.b2], ["els", r.els]] as const) {
      if (!bin) continue;
      for (let i = 0; i < 4 && (await page.locator(sel("crate", slot)).getAttribute("data-bin")) !== bin; i++) await activate(page, sel("crate", slot), pressWay);
      await expect(page.locator(sel("crate", slot))).toHaveAttribute("data-bin", bin);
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
  if (a.kind === "number") {
    await typeNumber(page, a.value, pressWay);
    await expect(page.getByTestId("display")).toContainText(String(a.value));
    return activate(page, '[data-testid="done"]', pressWay);
  }
  if (a.kind !== "choice") throw new Error(`kind ${a.kind}`);
  return activate(page, sel("choice", a.correct), pressWay);
}

/** A typical wrong answer (first or second miss). Never blocked: it reaches the engine and its diagnosis. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const f = formOf(ex);
  const a = ex.answer;
  if (f === "count" || f === "build") {
    const sol = solutionDance(ex);
    if (f === "build" && n === 1) for (const b of sol.body) await press(page, sel("block", b!));
    const now = Number(await page.getByTestId("count").textContent());
    await setCount(page, now, n === 1 ? sol.count + 1 : Math.max(1, sol.count - 1), "tap"); // one repeat too many / too few
    return press(page, '[data-testid="done"]');
  }
  if (f === "fix") return press(page, '[data-testid="done"]'); // run Toggle's buggy program as it is
  if (f === "wire") {
    if (n === 1) for (const s of scriptsOf(ex)) { await press(page, sel("hat", "start")); await press(page, sel("hat-slot", s.fly)); } // "show starts" everywhere
    return press(page, '[data-testid="done"]');
  }
  if (f === "rules") {
    const r = ruleOf(ex);
    if (n === 1) {
      await press(page, sel("rule-slot", "c1"));
      await press(page, sel("cond", condId(r.c1)));
      if (r.c2) { await press(page, sel("rule-slot", "c2")); await press(page, sel("cond", condId(r.c2))); }
      // the right test with the crates swapped
      const swapped = { b1: r.els, b2: r.b2, els: r.b1 };
      for (const [slot, bin] of Object.entries(swapped)) {
        if (!bin || (await page.locator(sel("crate", slot)).count()) === 0) continue;
        for (let i = 0; i < 4 && (await page.locator(sel("crate", slot)).getAttribute("data-bin")) !== bin; i++) await press(page, sel("crate", slot));
      }
    }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"]):not([aria-pressed="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = free.find((id) => !a.correct.includes(id));
    if (wrong) await press(page, sel("choice", wrong));
    else await press(page, sel("choice", a.correct[0]!)); // only right ones left: one of two is too few
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "number") {
    for (let i = 0; i < 3; i++) if ((await page.locator('[data-testid="key-back"][aria-disabled="false"]').count()) > 0) await press(page, '[data-testid="key-back"]');
    await typeNumber(page, a.value + n, "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  const live = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  return press(page, sel("choice", live.find((id) => id !== a.correct)!));
}

const CONTROLS = ["choice", "done", "block", "slot", "count-up", "count-down", "hat", "hat-slot", "cond", "crate", "rule-slot", "key", "key-back", "replay"].map((t) => `button[data-testid="${t}"]`);
/**
 * Every rendered control is fully on screen and pressable where it is drawn: inside the viewport (x and y), at least
 * 44 px (ages 10–12), not clipped by an overflow ancestor, and elementFromPoint at its centre is the control or inside it.
 */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate((sels) => {
    const bad: string[] = [];
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const name = `${e.dataset.testid}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
        if (Math.min(r.width, r.height) < 43.5) bad.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)} px`);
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
  // nothing spills out of its panel (a hidden test fruit or lantern row would change the puzzle)
  const spill = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>(".ff-scene, .ff-code")).flatMap((p) => (p.scrollHeight > p.clientHeight + 2 || p.scrollWidth > p.clientWidth + 2 ? [`${p.className.split(" ").slice(0, 2).join(".")}: ${p.scrollWidth}×${p.scrollHeight} in ${p.clientWidth}×${p.clientHeight}`] : [])),
  );
  expect.soft(spill, `${tag} panel content fits`).toEqual([]);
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

test("a whole round from the tutorial (tap): pointing hand, the run plays, the finale last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(420_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/firefly-festival");
  await press(page, '[data-testid="story-begin"]');
  if (desk) {
    for (let b = 0; b < 5; b++) {
      await page.locator(`[data-testid="story"][data-beat="${b}"]`).waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(1100);
      await page.screenshot({ path: `${REVIEW}/story-${b}.png` });
    }
  }
  await page.getByTestId("story-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await ready(page);
  const first = await current(page);
  expect(first.tutorial).toBe(true);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  await solve(page, "tap", first);
  // the program performed: the run strip shows the beats it played
  await expect(page.locator('[data-testid="run"] .ff-strip-beat svg circle').first()).toBeVisible();
  await nextExercise(page, first.id);
  const forms = await playRound(page, ["tap", "keyboard"], desk ? "round" : undefined);
  expect(["show", "ptest", "pfix"]).toContain(forms.at(-1));
  expect(forms.slice(0, -1).some((f) => f === "show" || f === "ptest" || f === "pfix")).toBe(false);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
  if (desk) {
    for (let b = 0; b < 3; b++) {
      await page.locator(`[data-testid="outro"][data-beat="${b}"]`).waitFor({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${REVIEW}/outro-${b}.png` });
    }
  }
  await page.getByTestId("outro-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Festival Coder" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("festival-coder");
  expect(stored.progress.levels["firefly-festival"]).toBe(1);
  if (desk) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${REVIEW}/reward-${vp.name}.png` });
    }
  }
  expect(errors).toEqual([]);
});

test("a whole round by tap (level 5 start: rules, reset, fix, lanterns, wiring)", async ({ page }) => {
  test.setTimeout(420_000);
  const errors = collectErrors(page);
  await setState(page, 5);
  await page.goto("/play/firefly-festival");
  await enter(page);
  const forms = await playRound(page, ["tap"]);
  expect(["ptest", "pfix"]).toContain(forms.at(-1));
  expect(new Set(forms.map((f) => GAME_OF[f])).size).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 7 start: encode, formula, else-if, event order)", async ({ page }) => {
  test.setTimeout(420_000);
  const errors = collectErrors(page);
  await setState(page, 7);
  await page.goto("/play/firefly-festival");
  await enter(page);
  const forms = await playRound(page, ["keyboard"]);
  expect(new Set(forms.map((f) => GAME_OF[f])).size).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
});

test("drag: blocks into the repeat body and hats onto fireflies (tap-tap on touch screens); a full slot empties when tapped", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const b = await startAt(page, 1, "build");
  const sol = solutionDance(b);
  await press(page, sel("block", sol.body[0]!));
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", sol.body[0]!);
  await press(page, '[data-testid="slot"] >> nth=0');
  await expect(page.getByTestId("slot").first()).toHaveAttribute("data-value", "");
  await solve(page, "drag", b);
  await nextExercise(page, b.id);
  for (const [level, form] of [[4, "wire"], [5, "fix"]] as const) {
    const ex = await startAt(page, level, form);
    await solve(page, "drag", ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("first miss brings Fenn's diagnosed hint, second miss shows the worked model, in every inner game", async ({ page }, info) => {
  // phone and desktop cover touch and mouse; the tablet and short-landscape layouts of every state are in the sweeps below
  test.skip(info.project.name === "tablet" || info.project.name === "phone-landscape", "covered by the viewport sweeps");
  test.setTimeout(1_200_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  const CASES: [number, Form][] = [[0, "count"], [0, "predict"], [1, "build"], [5, "fix"], [0, "show"], [1, "listen"], [6, "order"], [4, "wire"], [2, "route"], [6, "elif"], [5, "rules"], [3, "ptest"], [7, "pfix"], [4, "decode"], [6, "rle"], [7, "encode"], [3, "tally"], [5, "reset"], [7, "formula"]];
  for (const [level, form] of CASES) {
    const ex = await startAt(page, level, form);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 30_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${form}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") await expect(page.locator(".is-out").first()).toBeVisible();
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 30_000 });
    if (desk) { await page.waitForTimeout(800); await page.screenshot({ path: `${REVIEW}/model-${form}.png` }); }
    if (ex.answer.kind === "choice") await press(page, '[data-testid="choice"].is-model');
    else await press(page, '[data-testid="done"]');
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("keyboard after a miss: focus lands on a live control (never a digit key); Enter works in the worked model", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 3, "tally");
  if (ex.answer.kind !== "number") throw new Error("number");
  await typeNumber(page, ex.answer.value + 1, "keyboard");
  await page.locator('[data-testid="done"]').focus();
  await page.keyboard.press("Enter");
  await ready(page);
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toBe("done");
  // the keyboard's Backspace and digits type too
  for (let i = 0; i < 3; i++) await page.keyboard.press("Backspace");
  await expect(page.getByTestId("display")).toContainText("?");
  for (const d of String(ex.answer.value + 2)) await page.keyboard.press(d);
  await expect(page.getByTestId("display")).toContainText(String(ex.answer.value + 2));
  await page.locator('[data-testid="done"]').focus();
  await page.keyboard.press("Enter");
  await answering(page);
  await expect(page.locator(".ff-action.is-model")).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid")), { timeout: 10_000 }).toBe("done");
  await page.keyboard.press("Enter");
  await nextExercise(page, ex.id);
});

// Every inner game at every viewport: on screen and pressable at the start, while Fenn explains a first miss, and in
// the worked model after a second miss.
const SWEEP: { level: number; form: Form }[] = [
  { level: 0, form: "count" }, { level: 0, form: "predict" }, { level: 2, form: "build" }, { level: 8, form: "fix" }, { level: 2, form: "show" },
  { level: 3, form: "listen" }, { level: 8, form: "order" }, { level: 8, form: "wire" }, { level: 2, form: "route" }, { level: 6, form: "elif" },
  { level: 8, form: "rules" }, { level: 5, form: "ptest" }, { level: 8, form: "pfix" }, { level: 8, form: "decode" }, { level: 6, form: "rle" },
  { level: 7, form: "encode" }, { level: 3, form: "tally" }, { level: 5, form: "reset" }, { level: 7, form: "formula" },
];
const elifRules = (e: Exercise) => formOf(e) !== "rules" || (e.params?.elif ?? 0) === 1;
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, before a miss, with the helper and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const c of SWEEP) {
      const tag = `${vp.name} L${c.level} ${c.form}`;
      const ex = await startAt(page, c.level, c.form, elifRules);
      await page.waitForTimeout(400);
      await noOverflow(page, `${tag} start`);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${c.form}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      if (["wire", "rules", "pfix", "decode"].includes(c.form)) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-helper-${c.form}.png` });
      await ready(page);
      await missOnce(page, ex, 2);
      await answering(page);
      await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 30_000 }); // a run plays before the model
      await page.waitForTimeout(500);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      if (["build", "wire", "rules", "tally", "decode", "ptest"].includes(c.form)) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-model-${c.form}.png` });
    }
  });
}
