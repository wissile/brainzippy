import { mkdirSync, readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { sandcastleDay } from "../src/games/sandcastle-day/definition";
import { BAND, formOf, nOf, type Form } from "../src/games/sandcastle-day/generator";
import { hintFor } from "../src/games/sandcastle-day/logic";
import { exerciseReducer, initExercise } from "../src/engine/session";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Snug's Sandcastle Day: nine inner games on the beach at Calm Cove — Feeling Faces (feel, who), Whose Turn?, Can I
 * Play? (join, no thanks), Share the Snack, one special thing, Wave Breaths — and the Castle Photo finale (smiles, then
 * a friend on their own). Whole rounds by tap and by keyboard (nothing needs a drag); the castle grows a tower per solved
 * item; first miss → Rumble's diagnosed clue (captioned while muted), second miss → the worked model finished by the
 * child; pre-readers hear the options (read-out, press-and-hold and Space-hold); every control on screen and uncovered at
 * six viewports in every inner game and state, with the app's fonts and with the fallback font CI measures with; text ≥
 * 12 px; reduced motion. Synthetic state only.
 */
const REVIEW = reviewDir("sandcastle-day");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/sandcastle-day/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
type Way = "tap" | "keyboard";
const SEED = 4711;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const accepted = (ex: Exercise) => (ex.answer.kind === "choice" ? [ex.answer.correct, ...(ex.answer.also ?? [])] : []);
const wrongs = (ex: Exercise) => (ex.answer.kind === "choice" ? ex.answer.options.map((o) => o.id).filter((i) => !accepted(ex).includes(i)) : []);

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "sandcastle-day": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `form` (resume snapshot, fixed seed). */
async function startAt(page: Page, level: number, form: Form, pick: (e: Exercise) => boolean = () => true, seed = SEED) {
  let ex: Exercise | undefined;
  let s = seed;
  for (; s < seed + 80 && !ex; s++) ex = buildRound(sandcastleDay, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${form} item at level ${level}`);
  const round = buildRound(sandcastleDay, { level, seed: s });
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "sandcastle-day", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/sandcastle-day");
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
  const ex = buildRound(sandcastleDay, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
const plateCount = async (page: Page) => Number(await page.getByTestId("sd-board").getAttribute("data-count"));
/** Share the Snack: put slices on plates (or take them back) until `target` are out. */
async function setPlates(page: Page, target: number, way: Way = "tap") {
  for (let guard = 0; guard < 14; guard++) {
    const c = await plateCount(page);
    if (c === target) return;
    await activate(page, c < target ? '[data-testid="slice"]' : '[data-testid="undo"]', way);
    await expect.poll(() => plateCount(page)).toBe(c < target ? c + 1 : c - 1);
  }
}
async function solve(page: Page, way: Way, ex: Exercise) {
  if (formOf(ex) === "share") {
    await setPlates(page, nOf(ex), way);
    return activate(page, '[data-testid="done"]', way);
  }
  if (ex.answer.kind !== "choice") throw new Error("choice");
  return activate(page, sel("choice", ex.answer.correct), way);
}
/** A typical wrong answer (first or second miss). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  if (formOf(ex) === "share") {
    const want = nOf(ex);
    await setPlates(page, n === 1 ? want + 1 : want - 1);
    return press(page, '[data-testid="done"]');
  }
  const w = wrongs(ex);
  await press(page, sel("choice", w[(n - 1) % w.length]!));
}
async function finishModel(page: Page, ex: Exercise) {
  if (formOf(ex) === "share") {
    await expect(page.getByTestId("done")).toHaveClass(/is-model/, { timeout: 20_000 });
    return press(page, '[data-testid="done"]');
  }
  return press(page, '[data-testid="choice"].is-model');
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="slice"]', '[data-testid="undo"]', '[data-testid="breath"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
const FALLBACK_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const SMALL_OK = ["replay", "music-toggle", "sound-toggle"]; // top-bar controls: 44 px; play controls: 64 px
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
/** Visible text on the board: every piece ≥ 12 px; card words never overflow their card; no ✓/✗ badge covers a word. */
async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const walk = document.createTreeWalker(document.querySelector(".sd-wrap") ?? document.body, NodeFilter.SHOW_TEXT);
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
    for (const w of Array.from(document.querySelectorAll<HTMLElement>(".sd-card-word"))) {
      const card = w.closest(".sd-pick")!.getBoundingClientRect();
      const wr = w.getBoundingClientRect();
      if (wr.width && (wr.bottom > card.bottom - 2 || wr.right > card.right - 2 || wr.left < card.left + 2 || w.scrollWidth > w.clientWidth + 1)) bad.push(`word "${w.textContent}" overflows its card`);
      const pic = w.parentElement?.querySelector<HTMLElement>(".sd-card-pic")?.getBoundingClientRect();
      if (pic && Math.min(pic.width, pic.height) < 24) bad.push(`picture of "${w.textContent}" only ${Math.round(Math.min(pic.width, pic.height))} px`);
      for (const b of Array.from(w.closest(".sd-pick")!.querySelectorAll<HTMLElement>(".sd-result"))) {
        const br = b.getBoundingClientRect();
        if (br.left < wr.right - 1 && wr.left < br.right - 1 && br.top < wr.bottom - 1 && wr.top < br.bottom - 1) bad.push(`badge covers "${w.textContent}"`);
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
}
const focusedTestid = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid ?? document.activeElement?.tagName ?? "");

async function playRound(page: Page, ways: Way[], shotPrefix?: string, checkFocus = false) {
  const forms: Form[] = [];
  for (let i = 0; i < BAND; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page);
    const ex = await current(page);
    forms.push(formOf(ex));
    if (checkFocus) await expect.poll(() => focusedTestid(page), { timeout: 5_000, message: `${ex.id} focus` }).toMatch(/^(choice|slice)$/);
    if (shotPrefix) await page.screenshot({ path: `${REVIEW}/${shotPrefix}-${i}-${formOf(ex)}.png` });
    const before = Number(await page.getByTestId("castle").getAttribute("data-done"));
    await solve(page, ways[i % ways.length]!, ex);
    if (i < BAND - 1) await expect(page.getByTestId("castle")).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
    await nextExercise(page, ex.id);
  }
  return forms;
}

test("a whole round from the tutorial by tap: pointing hand, a tower per item, the photo last, outro, sticker and level up", async ({ page }, info) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  await setState(page, 0);
  await page.goto("/play/sandcastle-day");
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
  await expect(page.getByTestId("castle")).toHaveAttribute("data-done", "0");
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  const forms = await playRound(page, ["tap"], desk ? "round" : undefined);
  expect(forms[0]).toBe("feel");
  expect(forms.at(-1)).toBe("photo");
  expect(new Set(forms.slice(0, -1))).toEqual(new Set(forms.slice(0, -1).filter((f) => f === "feel" || f === "who" || f === "turn")));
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
  await expect(page.getByRole("heading", { name: "Sandcastle Friend" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("sandcastle-friend");
  expect(stored.progress.levels["sandcastle-day"]).toBe(1);
  if (desk) await page.screenshot({ path: `${REVIEW}/reward.png` });
  expect(errors).toEqual([]);
});

test("a whole round by tap only, no drag anywhere (level 8 start: special, no thanks, calm, the snack and the include finale)", async ({ page }) => {
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  await setState(page, 7);
  await page.goto("/play/sandcastle-day");
  await enter(page);
  const forms = await playRound(page, ["tap"]);
  expect(forms.at(-1)).toBe("include");
  expect(new Set(forms).size).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 9 start: every form at its hardest); every new board puts focus on its first control", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(360_000);
  const errors = collectErrors(page);
  await setState(page, 8);
  await page.goto("/play/sandcastle-day");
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
  const forms = await playRound(page, ["keyboard"], undefined, true);
  expect(forms.at(-1)).toBe("include");
  expect(new Set(forms).size).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});

// Every inner game and form (level, form, which item)
const CASES: [number, Form, ((e: Exercise) => boolean)?][] = [
  [0, "feel"], [0, "who"], [0, "photo"], [1, "turn"], [2, "join"], [3, "share"], [4, "feel", (e) => /angry|scared/.test(e.answer.kind === "choice" ? e.answer.correct : "")],
  [4, "who"], [5, "calm"], [6, "include"], [7, "no"], [8, "special"], [9, "turn", (e) => (e.params?.k ?? 0) === 4], [9, "share", (e) => nOf(e) === 5],
];
test("first miss: Rumble's diagnosed clue and the ✗; second miss: the worked model, every fitting card glows, finished by the child", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  for (const [level, form, pick] of CASES) {
    const ex = await startAt(page, level, form, pick);
    const tag = `L${level}-${form}${pick ? "-b" : ""}`;
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${tag}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") await expect(page.locator(sel("choice", wrongs(ex)[0]!))).toHaveClass(/is-out/);
    if (form === "share") await expect(page.locator('[data-testid="extra"] [data-testid="result"]')).toHaveCount(1);
    if (desk) await page.screenshot({ path: `${REVIEW}/after-hint-${tag}.png` });
    if (form !== "share" && wrongs(ex).length < 2) {
      // one card doesn't fit: the child's next pick is right (nothing left to model)
      await press(page, sel("choice", accepted(ex)[0]!));
      await nextExercise(page, ex.id);
      continue;
    }
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator('.is-model:visible, [data-testid="done"].is-model').first()).toBeVisible({ timeout: 20_000 });
    if (ex.answer.kind === "choice") await expect(page.locator('[data-testid="choice"].is-model')).toHaveCount(accepted(ex).length);
    if (desk) await page.screenshot({ path: `${REVIEW}/model-${tag}.png` });
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("muted: the diagnosed first-miss line is captioned (feel: happy picked for a tear → 'All feelings are OK'; snack: one too many)", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 1, "feel", (e) => e.answer.kind === "choice" && e.answer.correct === "sad");
  await press(page, sel("choice", "happy"));
  const line = hintFor({ ...exerciseReducer(initExercise(ex), { type: "SUBMIT", value: "happy" }) });
  await expect(page.getByTestId("live-caption")).toHaveText(LINES[line]!.text, { timeout: 20_000 });
  expect(line).toMatch(/^sd\.hint\.okay\./);
  await ready(page);
  await press(page, sel("choice", "sad"));
  await nextExercise(page, ex.id);
  const sh = await startAt(page, 3, "share");
  await setPlates(page, nOf(sh) + 1);
  await press(page, '[data-testid="done"]');
  await expect(page.getByTestId("live-caption")).toHaveText(LINES["sd.hint.more"]!.text, { timeout: 20_000 });
  await ready(page);
  await expect(page.locator('[data-testid="extra"]')).toHaveCount(1);
  await setPlates(page, nOf(sh));
  await press(page, '[data-testid="done"]');
  await nextExercise(page, sh.id);
});

test("pre-readers hear every option: the read-out names the cards after the prompt; press-and-hold and Space-hold name one without choosing", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "pointer and keyboard hold");
  test.setTimeout(240_000);
  const ex = await startAt(page, 2, "join");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const names = ex.answer.options.map((o) => LINES[o.say!]!.text);
  await expect(page.getByTestId("live-caption")).toHaveText(names[0]!, { timeout: 25_000 });
  await expect(page.locator(".sd-pick.is-reading")).toHaveCount(1);
  await expect(page.getByTestId("live-caption")).toHaveText(names[2]!, { timeout: 20_000 });
  await page.waitForTimeout(1500);
  const box = (await page.locator(sel("choice", ex.answer.options[1]!.id)).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(850);
  await page.mouse.up();
  await expect(page.getByTestId("live-caption")).toHaveText(names[1]!, { timeout: 10_000 });
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
  await expect(page.locator(sel("choice", ex.answer.options[1]!.id))).not.toHaveClass(/is-out/);
  // the keyboard equivalent: hold Space on a focused card
  await page.waitForTimeout(1500);
  await page.locator(sel("choice", ex.answer.options[0]!.id)).focus();
  await page.keyboard.down(" ");
  await page.waitForTimeout(850);
  await page.keyboard.up(" ");
  await expect(page.getByTestId("live-caption")).toHaveText(names[0]!, { timeout: 10_000 });
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
});

test("keyboard: Enter on a slice gives one slice (never submits), Backspace takes it back; after a miss focus leaves the greyed card; Enter works on the model", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(240_000);
  const ex = await startAt(page, 3, "share");
  await page.locator('[data-testid="slice"]').first().focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => plateCount(page)).toBe(1);
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
  await page.keyboard.press("Enter");
  await expect.poll(() => plateCount(page)).toBe(2);
  await page.keyboard.press("Backspace");
  await expect.poll(() => plateCount(page)).toBe(1);
  expect(await focusedTestid(page)).toBe("slice");
  await setPlates(page, nOf(ex), "keyboard");
  await activate(page, '[data-testid="done"]', "keyboard");
  await nextExercise(page, ex.id);

  const t = await startAt(page, 1, "turn");
  const [w1, w2] = wrongs(t);
  await activate(page, sel("choice", w1!), "keyboard");
  await ready(page);
  const focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.value ?? "");
  expect(focused).not.toBe(w1);
  expect(await focusedTestid(page)).toBe("choice");
  await activate(page, sel("choice", w2!), "keyboard");
  await ready(page);
  await expect(page.locator(sel("choice", accepted(t)[0]!))).toBeFocused();
  await expect(page.locator('[data-testid="choice"][tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press("Enter");
  await nextExercise(page, t.id);
});

test("a mouse miss doesn't move focus (only keyboard users get focus moves)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "pointer");
  test.setTimeout(240_000);
  const ex = await startAt(page, 0, "who");
  await press(page, sel("choice", wrongs(ex)[0]!));
  await ready(page);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BUTTON");
});

test("Wave Breaths: the breathing shell is optional — tap in, tap out, nothing is chosen or scored", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 5, "calm");
  await press(page, '[data-testid="breath"]');
  await expect(page.getByTestId("breath")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("live-caption")).toHaveText(LINES["sd.breathe.in"]!.text, { timeout: 15_000 });
  await press(page, '[data-testid="breath"]');
  await expect(page.getByTestId("breath")).toHaveAttribute("aria-pressed", "false");
  await expect(screen(page)).toHaveAttribute("data-phase", "answering");
  await expect(page.locator('[data-testid="choice"].is-out')).toHaveCount(0);
  await solve(page, "tap", ex);
  await nextExercise(page, ex.id);
});

test("reduced motion: nothing loops on the board, the model is a dashed ring and still shows the focus ring", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project is enough for a CSS media path");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ex = await startAt(page, 1, "turn");
  const [w1, w2] = wrongs(ex);
  await press(page, sel("choice", w1!));
  await ready(page);
  await press(page, sel("choice", w2!));
  await answering(page);
  await page.waitForTimeout(600);
  const glow = page.locator('[data-testid="choice"].is-model');
  const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { ring: getComputedStyle(e, "::after").borderTopStyle, anim: c.animationName }; });
  expect(st.ring).toBe("dashed");
  expect(st.anim).toBe("none");
  for (let i = 0; i < 40 && !(await glow.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  expect(await glow.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  const loops = await page.evaluate(() => document.getAnimations().filter((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity && !!t?.closest(".sd-wrap, .sd-tray, .sd-bg");
  }).length);
  expect(loops).toBe(0);
  await page.screenshot({ path: `${REVIEW}/reduced-motion-model.png` });
  await press(page, '[data-testid="choice"].is-model');
  await nextExercise(page, ex.id);
});

for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered (5 points) and text ≥ 12 px, at the start, with the helper, after a miss and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_800_000);
    await page.setViewportSize(vp);
    const shoot = vp.name === "390x844" || vp.name === "863x360" || vp.name === "1280x800" || vp.name === "360x780";
    const all: string[] = [];
    for (const [level, form, pick] of CASES) {
      const tag = `${vp.name} L${level} ${form}`;
      const name = `${form}-L${level}${pick ? "-b" : ""}`;
      const ex = await startAt(page, level, form, pick);
      await page.waitForTimeout(500);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} start text: ${p}`));
      await noOverflow(page, `${tag} start`).catch((e) => all.push(`${tag} start: ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-start.png` });
      await page.addStyleTag({ content: FALLBACK_FONT });
      await page.waitForTimeout(300);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} start (fallback font): ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} start text (fallback font): ${p}`));
      await noOverflow(page, `${tag} start (fallback font)`).catch((e) => all.push(`${tag} start (fallback font): ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-start-dejavu.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} helper: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-helper.png` });
      await ready(page);
      await page.waitForTimeout(1200);
      all.push(...(await unreachableControls(page)).map((p) => `${tag} after hint: ${p}`));
      all.push(...(await smallText(page)).map((p) => `${tag} after hint text: ${p}`));
      await noOverflow(page, `${tag} after hint`).catch((e) => all.push(`${tag} after hint: ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-after.png` });
      if (form !== "share" && wrongs(ex).length < 2) continue;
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
