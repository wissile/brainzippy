import { mkdirSync, readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { AnswerValue, Exercise } from "../src/engine/types";
import { twoSidesBridge } from "../src/games/two-sides-bridge/definition";
import { BAND, GAME_OF, cardsOf, formOf, lampsOf, nameScOf, type Form } from "../src/games/two-sides-bridge/generator";
import { hintFor } from "../src/games/two-sides-bridge/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Snug's Two-Sides Bridge: Feeling Words (name, which), Two Sides (and the joke), the Bridge Opening finale, Good
 * Listener (picture, ask), A Real Sorry (pick, missing) and Help Signal (sort, keep telling). Whole rounds by tap, by
 * keyboard only and with drag; first miss → the diagnosed hint (captioned while muted), second miss → the worked model
 * the child finishes; reduced motion; text ≥ 12 px; every control on screen, ≥ 64 px (44 px for the top bar) and
 * uncovered at its centre and four inner points at six viewports, at the start, with the helper, after the first miss
 * and with the model, in the app font and in DejaVu Sans. Synthetic state only.
 */
const REVIEW = reviewDir("two-sides-bridge");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/two-sides-bridge/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }>; objects: Record<string, { one: string }> });
const lineText = (id: string, kind: string) => LINES.lines[id]!.text.replace(/\{one\}/g, LINES.objects[kind]?.one ?? "");
type Way = "tap" | "drag" | "keyboard";
const SEED = 1226;
const ID = "two-sides-bridge";
const PAIR: readonly Form[] = ["sides", "joke", "help"];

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
  let round = buildRound(twoSidesBridge, { level, seed: s });
  for (; s < seed + 80; s++) {
    round = buildRound(twoSidesBridge, { level, seed: s });
    ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
    if (ex) break;
  }
  if (!ex) throw new Error(`no ${form} item at level ${level}`);
  // the finale is a closer: it is served on the last slot, so resume it with seven results already in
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
  const ex = buildRound(twoSidesBridge, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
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
  await page.waitForTimeout(80);
}

/** Two friends: card → friend for each friend still open (cards checked right stay put). */
async function giveCards(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [friend, card] of Object.entries(pairs)) {
    const slot = page.locator(`${sel("friend", friend)}.is-ok`);
    if ((await slot.count()) > 0) continue;
    if (way === "drag") await dragTo(page, sel("choice", card), sel("friend", friend));
    else {
      await activate(page, sel("choice", card), way);
      await activate(page, sel("friend", friend), way);
    }
  }
}
/** Help Signal: card → lamp for each card still in the pool, then Ready. */
async function placeCards(page: Page, pairs: Record<string, string>, way: Way) {
  for (const [card, lamp] of Object.entries(pairs)) {
    if ((await page.locator(sel("item", card)).count()) === 0) continue;
    if (way === "drag") await dragTo(page, sel("item", card), sel("target", lamp));
    else {
      await activate(page, sel("item", card), way);
      await activate(page, sel("target", lamp), way);
    }
  }
  await activate(page, '[data-testid="done"]', way === "drag" ? "tap" : way);
}

async function solve(page: Page, way: Way, ex: Exercise) {
  if (way === "drag" && (await isTouch(page))) way = "tap";
  const a = ex.answer;
  if (way === "drag" && a.kind !== "match") way = "tap";
  if (a.kind === "match" && formOf(ex) === "sort") return placeCards(page, a.pairs as Record<string, string>, way);
  if (a.kind === "match") return giveCards(page, a.pairs as Record<string, string>, way);
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), way);
  throw new Error(`kind ${a.kind}`);
}

/** A typical wrong answer (first or second miss). */
function wrongValue(ex: Exercise, n: 1 | 2): AnswerValue {
  const a = ex.answer;
  if (a.kind === "choice") {
    const wrong = a.options.filter((o) => o.id !== a.correct && !a.also?.includes(o.id));
    return wrong[Math.min(n - 1, wrong.length - 1)]!.id;
  }
  if (a.kind === "match") {
    const fits = (it: string, t: string) => a.pairs[it] === t || !!a.accept?.[it]?.includes(t);
    const first = a.items[0]!.id;
    if (formOf(ex) === "sort") {
      const bad = a.targets.filter((t) => !fits(first, t.id));
      return { ...a.pairs, [first]: bad[Math.min(n - 1, bad.length - 1)]!.id };
    }
    // two friends: the first miss swaps their cards (both wrong, so neither locks); the second gives each another card
    // that doesn't fit (the stop card, a spare, or the other friend's second feeling)
    const second = a.items[1]!.id;
    const nfA = a.targets.map((t) => t.id).filter((t) => !fits(first, t));
    const nfB = a.targets.map((t) => t.id).filter((t) => !fits(second, t));
    if (n === 1) return { [first]: a.pairs[second]!, [second]: a.pairs[first]! };
    const a2 = nfA.find((t) => t !== a.pairs[second]) ?? a.pairs[second]!;
    const b2 = nfB.find((t) => t !== a.pairs[first] && t !== a2) ?? nfB.find((t) => t !== a2)!;
    return { [first]: a2, [second]: b2 };
  }
  throw new Error("kind");
}
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const v = wrongValue(ex, n);
  if (a.kind === "match" && formOf(ex) === "sort") return placeCards(page, v as Record<string, string>, "tap");
  if (a.kind === "match") return giveCards(page, v as Record<string, string>, "tap");
  return press(page, sel("choice", v as string));
}
async function finishModel(page: Page, ex: Exercise) {
  if (ex.answer.kind !== "match") return press(page, '[data-testid="choice"].is-model');
  const a = ex.answer;
  if (formOf(ex) === "sort") return placeCards(page, a.pairs as Record<string, string>, "tap");
  return giveCards(page, a.pairs as Record<string, string>, "tap");
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="friend"]', '[data-testid="item"]', '[data-testid="target"]', '[data-testid="done"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]'];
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
/** Visible text on the board, the strip and the tray: never under 12 px. */
async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".tb-wrap *, .tb-ready *"))) {
      if (el.closest(".sr-only") || el.closest("svg")) continue;
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!own) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 12) bad.push(`${el.tagName}.${el.className} "${el.textContent?.slice(0, 20)}": ${fs} px`);
    }
    return bad;
  });
}
/** Words never spill out of their box or get cut off, and nothing overlaps a card's words. */
async function clippedText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".tb-card-text, .tb-item-text, .tb-lamp-word, .tb-name, .tb-sign, .tb-chip-word, .tb-slot-word, .tb-said, .tb-problem-text"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const name = `${el.className.split(" ")[0]} "${(el.textContent ?? "").slice(0, 24)}"`;
      const em = parseFloat(getComputedStyle(el).fontSize);
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + em * 0.5) { bad.push(`${name}: cut off`); continue; }
      const host = el.closest("button, .tb-scene, .tb-strip, .tb-pair, .tb-problem, .tb-bubble") as HTMLElement | null;
      if (!host) continue;
      const b = host.getBoundingClientRect();
      if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) bad.push(`${name}: spills out of its box`);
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
    const before = Number(await page.getByTestId("bridge-progress").getAttribute("data-done"));
    await solve(page, ways[i % ways.length]!, ex);
    if (i < BAND - 1) await expect(page.getByTestId("bridge-progress")).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
    await nextExercise(page, ex.id);
  }
  return forms;
}

test("a whole round from the tutorial by tap: pointing hand, a plank per item, the finale last, outro, sticker, level up", async ({ page }, info) => {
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
  await expect(page.getByTestId("choice")).toHaveCount(3);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  if (desk) await page.screenshot({ path: `${REVIEW}/tutorial-hand.png` });
  await noOverflow(page, "tutorial");
  await expect(page.getByTestId("bridge-progress")).toHaveAttribute("data-done", "0");
  const forms = await playRound(page, ["tap"], desk ? "round" : undefined);
  // the finale closes the round: Plank Day at level 1, or a Two Sides item / the Bridge Opening if the round stepped up
  expect(["name", "sides", "help"]).toContain(forms.at(-1));
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  if (desk) {
    for (let b = 0; b < 3; b++) {
      await page.locator(`[data-testid="outro"][data-beat="${b}"]`).waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${REVIEW}/outro-${b}.png` });
    }
  }
  await page.getByTestId("outro-skip").click({ force: true, timeout: 3000 }).catch(() => undefined);
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Bridge Builder" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("bridge-builder");
  expect(stored.progress.levels[ID]).toBe(1);
  if (desk) await page.screenshot({ path: `${REVIEW}/reward.png` });
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 8 start: the joke, Help Signal, words, a question, a sorry, the Bridge Opening)", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 7);
  await page.goto(`/play/${ID}`);
  await enter(page);
  const forms = await playRound(page, ["keyboard"]);
  expect(forms.at(-1)).toBe("help");
  expect(new Set(forms.map((f) => GAME_OF[f])).size).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test("a whole round with drag (level 3 start: feeling cards to friends, ideas to friends); tap on touch screens; and Help Signal by drag", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await setState(page, 2);
  await page.goto(`/play/${ID}`);
  await enter(page);
  const forms = await playRound(page, ["drag"]);
  expect(forms.at(-1)).toBe("help");
  expect(forms.some((f) => PAIR.includes(f))).toBe(true);
  for (const [level, form] of [[9, "sort"], [8, "joke"]] as const) {
    const ex = await startAt(page, level, form);
    await solve(page, "drag", ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

const ALL_FORMS: [number, Form, string?][] = [
  [1, "name", "first"], [4, "name", "more"], [0, "which"], [1, "sides"], [8, "joke"], [2, "help"], [3, "listen"], [6, "ask"], [5, "sorry"], [11, "missing"], [7, "sort", "two"], [9, "sort", "three"], [10, "another"],
];
const pickKind = (form: Form, tag?: string) => (e: Exercise) => {
  if (form === "name" && tag) return !e.params?.plank && nameScOf(e).set === tag;
  if (form === "sort" && tag) return lampsOf(e) === (tag === "three" ? 3 : 2) && (tag === "two" || cardsOf(e).some((c) => c.level === "now"));
  return true;
};

test("first miss brings the diagnosed hint (captioned while muted), second miss shows the worked model, in every inner game", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const desk = info.project.name === "desktop";
  for (const [level, form, tag] of ALL_FORMS) {
    const ex = await startAt(page, level, form, pickKind(form, tag));
    const name = `${form}${tag ? `-${tag}` : ""}`;
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    const line = hintFor({ exercise: ex, lastAnswer: wrongValue(ex, 1) });
    await expect(page.getByTestId("live-caption")).toHaveText(lineText(line, ex.objectKind), { timeout: 15_000 });
    if (desk) await page.screenshot({ path: `${REVIEW}/miss1-${name}.png` });
    await ready(page);
    if (ex.answer.kind === "choice") await expect(page.locator(sel("choice", wrongValue(ex, 1) as string))).toHaveClass(/is-out/);
    if (desk) await page.screenshot({ path: `${REVIEW}/after1-${name}.png` });
    await missOnce(page, ex, 2);
    await answering(page);
    await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 30_000 });
    if (desk) { await page.waitForTimeout(800); await page.screenshot({ path: `${REVIEW}/model-${name}.png` }); }
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("keyboard: a new board focuses its first card; after a miss focus leaves the greyed-out card; Enter works in the model; Enter-Enter gives a card to a friend", async ({ page }) => {
  test.setTimeout(240_000);
  const ex = await startAt(page, 3, "listen");
  await page.keyboard.press("Tab");
  await page.locator(sel("choice", wrongValue(ex, 1) as string)).focus();
  await page.keyboard.press("Enter");
  await ready(page);
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-disabled"))).toBe("false");
  await page.locator(sel("choice", wrongValue(ex, 2) as string)).focus();
  await page.keyboard.press("Enter");
  await answering(page);
  await expect(page.locator(".is-model").first()).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains("is-model"))).toBe(true);
  // the focus ring is a real outline on the glowing card (the glow is a box-shadow)
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(ring).toBe("solid");
  await page.keyboard.press("Enter");
  await nextExercise(page, ex.id);
  await ready(page);
  await expect.poll(() => page.evaluate(() => { const a = document.activeElement; return !!a && a !== document.body && a.getAttribute("aria-disabled") !== "true"; }), { timeout: 10_000 }).toBe(true);
  // two friends: Enter on a card picks it up and focus moves to a friend; Enter there gives it
  const m = await startAt(page, 1, "sides");
  if (m.answer.kind !== "match") throw new Error("match");
  const friend = m.answer.items[0]!.id;
  await page.keyboard.press("Tab");
  await page.locator(sel("choice", m.answer.pairs[friend]!)).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toBe("friend");
  await page.locator(sel("friend", friend)).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(sel("choice", m.answer.pairs[friend]!))).toHaveCount(0);
  // a mouse miss never moves focus (only keyboard users get programmatic focus)
  const p = await startAt(page, 5, "sorry");
  await page.mouse.click(5, 5);
  await press(page, sel("choice", wrongValue(p, 1) as string));
  await ready(page);
  await page.waitForTimeout(400);
  // the browser may leave focus on the card that was clicked; the board never moves it to another card
  const focused = await page.evaluate(() => (document.activeElement?.getAttribute("data-testid") === "choice" ? document.activeElement.getAttribute("data-value") : "none"));
  expect(["none", wrongValue(p, 1)]).toContain(focused);
  expect(await page.evaluate(() => document.activeElement?.matches(":focus-visible") ?? false)).toBe(false);
});

test("reduced motion: nothing loops on the board, the model glow is still and keeps the focus outline", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project is enough for a CSS media path");
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ex = await startAt(page, 5, "sorry");
  await missOnce(page, ex, 1);
  await ready(page);
  await missOnce(page, ex, 2);
  await answering(page);
  await page.waitForTimeout(600);
  const glow = page.locator('[data-testid="choice"].is-model').first();
  const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { shadow: c.boxShadow, anim: c.animationName }; });
  expect(st.anim).toBe("none");
  expect(st.shadow).not.toBe("none");
  await glow.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await glow.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  const loops = await page.evaluate(() => document.getAnimations().filter((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity && !!t?.closest(".tb-wrap, .tb-ready, .tb-bg");
  }).length);
  expect(loops).toBe(0);
});

test("captions while muted: the prompt, then Snug reads the cards; Hear it again reads them again; the helper's hint is captioned", async ({ page }) => {
  test.setTimeout(120_000);
  const ex = await startAt(page, 5, "sorry");
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const cards = ex.answer.options.map((o) => LINES.lines[o.say!]!.text);
  await expect.poll(async () => (await page.getByTestId("live-caption").textContent()) ?? "", { timeout: 20_000 }).toMatch(new RegExp(`^(${cards.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})$`));
  await press(page, '[data-testid="replay"]');
  await expect.poll(async () => (await page.getByTestId("live-caption").textContent()) ?? "", { timeout: 20_000 }).toMatch(/Which is a real sorry\?/);
});

test("safety: the Help Signal's 'Tell a trusted grown-up right away' lamp is on screen at every viewport, before and after a miss", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "viewport set explicitly");
  test.setTimeout(400_000);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    const ex = await startAt(page, 9, "sort", pickKind("sort", "three"));
    const lamp = page.locator(sel("target", "now"));
    await expect(lamp).toBeInViewport({ ratio: 1 });
    await expect(lamp).toContainText("Tell a trusted grown-up right away");
    await missOnce(page, ex, 1);
    await ready(page);
    await expect(lamp, vp.name).toBeInViewport({ ratio: 1 });
  }
});

// Every inner game at every viewport: on screen and pressable at the start, with the hint, after it and with the
// worked model; text never under 12 px; words never cut off; in the app font and in DejaVu Sans.
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control on screen and uncovered (5 points), text ≥ 12 px, before a miss, with the helper, after it and with the model, in the app font and DejaVu Sans`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_800_000);
    await page.setViewportSize(vp);
    const shoot = vp.name === "390x844" || vp.name === "1280x800" || vp.name === "863x360" || vp.name === "360x780";
    const found: string[] = [];
    for (const [level, form, tag] of ALL_FORMS) {
      const t = `${vp.name} L${level} ${form}${tag ? `-${tag}` : ""}`;
      const file = `${form}${tag ? `-${tag}` : ""}`;
      const ex = await startAt(page, level, form, pickKind(form, tag));
      await page.waitForTimeout(500);
      found.push(...(await unreachableControls(page)).map((p) => `${t} start: ${p}`));
      found.push(...(await smallText(page)).map((p) => `${t} text: ${p}`));
      found.push(...(await clippedText(page)).map((p) => `${t} words: ${p}`));
      await noOverflow(page, `${t} start`).catch((e) => found.push(`${t} start: ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${file}-start.png` });
      await page.addStyleTag({ content: '*{font-family:"DejaVu Sans",sans-serif !important}' });
      await page.waitForTimeout(400);
      found.push(...(await unreachableControls(page)).map((p) => `${t} start (DejaVu): ${p}`));
      found.push(...(await smallText(page)).map((p) => `${t} text (DejaVu): ${p}`));
      found.push(...(await clippedText(page)).map((p) => `${t} words (DejaVu): ${p}`));
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      found.push(...(await unreachableControls(page)).map((p) => `${t} helper: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${file}-helper.png` });
      await ready(page);
      await page.waitForTimeout(900);
      found.push(...(await unreachableControls(page)).map((p) => `${t} after hint: ${p}`));
      found.push(...(await smallText(page)).map((p) => `${t} text after: ${p}`));
      found.push(...(await clippedText(page)).map((p) => `${t} words after (DejaVu): ${p}`));
      await noOverflow(page, `${t} after`).catch((e) => found.push(`${t} after: ${String(e).split("\n")[0]}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${file}-after.png` });
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(600);
      found.push(...(await unreachableControls(page)).map((p) => `${t} model: ${p}`));
      found.push(...(await smallText(page)).map((p) => `${t} text model: ${p}`));
      if (shoot) await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${file}-model.png` });
    }
    console.log(`LAYOUT ${vp.name}\n${found.join("\n") || "(no problems)"}`);
    expect(found).toEqual([]);
  });
}
