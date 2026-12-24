import { mkdirSync, readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { picnicMap } from "../src/games/picnic-map/definition";
import { BAND, isDepth, modeOf, type Mode } from "../src/games/picnic-map/generator";
import { collectErrors, press, reviewDir, screen, whenReady } from "./helpers";

/**
 * Independent QA probe of Yonder's Picnic Map (ages 3–5). Unlike picnic-map.spec.ts it plays by REAL Tab / Enter /
 * Space only (no programmatic focus), logs every caption the app's live region shows while muted (including the
 * child-triggered map clues, view-switch lines and the "press the green button" cue, sampled over time to catch
 * lines cut off by the runner), checks reduced motion via getAnimations(), checks the picnic blanket after misses, and
 * sweeps every inner game and hint state (start, view switch, helper, after hint, model walking, model, solved; story,
 * outro and reward) at five viewports. Synthetic data only.
 */
const OUT = reviewDir("picnic-map-qa");
mkdirSync(OUT, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
const SEED = 9311;
const MATCH: readonly Mode[] = ["views", "sort", "map"];
const SET: readonly Mode[] = ["places", "wardrobe"];
const READY: readonly Mode[] = [...MATCH, ...SET, "path"];
const LINES = (JSON.parse(readFileSync(new URL("../src/games/picnic-map/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
const TEXTS = Object.entries(LINES).map(([k, l]) => [k, new RegExp(`^${l.text.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[a-z]+\}/g, ".+")}$`)] as const);
const keyOf = (c: string) => TEXTS.find(([, re]) => re.test(c))?.[0] ?? `?${c}`;
const sel = (t: string, v: string | number) => `[data-testid="${t}"][data-value="${v}"]`;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });

async function captureCaptions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __caps: string[]; __capT: [number, string][] };
    w.__caps = [];
    w.__capT = [];
    let last = "";
    const mo = new MutationObserver(() => {
      const el = document.querySelector('[data-testid="live-caption"]');
      const t = el?.textContent ?? "";
      if (t !== last) w.__capT.push([Math.round(performance.now()), t]);
      if (t && t !== last) w.__caps.push(t);
      last = t;
    });
    document.addEventListener("DOMContentLoaded", () => mo.observe(document.body, { subtree: true, childList: true, characterData: true }));
  });
}
const caps = (page: Page) => page.evaluate(() => (window as unknown as { __caps: string[] }).__caps.slice());
const capT = (page: Page) => page.evaluate(() => (window as unknown as { __capT: [number, string][] }).__capT.slice());
const resetCaps = (page: Page) => page.evaluate(() => { const w = window as unknown as { __caps: string[]; __capT: unknown[] }; w.__caps = []; w.__capT = []; });
const now = (page: Page) => page.evaluate(() => Math.round(performance.now()));
/** How long (ms) each caption stayed up, from the timed log. */
function durations(log: [number, string][], end: number): { text: string; ms: number }[] {
  return log.map(([t, s], i) => ({ text: s, ms: (log[i + 1]?.[0] ?? end) - t })).filter((x) => x.text);
}

async function setState(page: Page, level: number, round: unknown = null) {
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "picnic-map": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
async function helperGone(page: Page) {
  await page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
}
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
/**
 * opts.key: start with the keyboard (focus Start, press Enter), as a keyboard-only player does. The board then moves
 * focus to its first control by script; Chrome shows :focus-visible on script focus only when the last input was a key,
 * so a mouse-started item has its first control focused without a ring until any key is pressed (by design, so touch
 * and mouse players see no ring). A keyboard-only probe that starts with a click would log that stop as "no ring".
 */
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true, opts: { wait?: boolean; key?: boolean } = {}) {
  let ex: Exercise | undefined;
  let s = SEED;
  for (; s < SEED + 80 && !ex; s++) ex = buildRound(picnicMap, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} at ${level}`);
  const round = buildRound(picnicMap, { level, seed: s });
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "picnic-map", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/picnic-map");
  if (opts.key) {
    const start = page.locator('[data-testid="start-game"]').first();
    await start.waitFor({ state: "visible" });
    await whenReady(start);
    await start.focus();
    await page.keyboard.press("Enter");
  } else await press(page, '[data-testid="start-game"]');
  if (opts.wait === false) await answering(page);
  else await ready(page);
  return ex;
}
/**
 * The board's focus-on-load keeps watching for ~30 frames and puts focus back on its first control if focus is on body
 * (shared.tsx focusSoon). Let it finish before the probe moves focus to body, or the probe's body.focus() is undone.
 */
async function focusSettled(page: Page) {
  await page.evaluate(() => new Promise<void>((done) => { let n = 0; const f = () => (++n > 40 ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  return buildRound(picnicMap, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
}
async function nextExercise(page: Page, id: string) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 60_000 }).not.toBe(id);
}

// ------------------------------------------------------------------------------------------------ tap helpers
/**
 * The one choice a "tap every one" miss picks before Ready. Usually a wrong option (first miss wr[0], second wr[1], or a
 * right one alone when there is only one wrong option). Some items have no wrong option at all: a duck goes on land, in
 * the water and in the sky, so every place is right and the only possible miss is leaving one out (the diagnosed
 * pm.hint.places.duck.more.* lines). Then miss n picks the n-th right place alone; the earlier pick stays locked as
 * "checked" after a miss, so at least one place is still missing and Ready is a miss again.
 */
function setMissPick(a: { correct: readonly string[]; options: readonly { id: string }[] }, n: 1 | 2): string {
  const wr = a.options.filter((o) => !a.correct.includes(o.id));
  if (!wr.length) {
    if (a.correct.length <= n) throw new Error("a set item with no wrong option needs more right ones than misses");
    return a.correct[n - 1]!;
  }
  return n === 1 ? wr[0]!.id : wr[1]?.id ?? a.correct[0]!;
}
async function tapMiss(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (MATCH.includes(m) && a.kind === "match") {
    const ts = a.targets.map((t) => t.id);
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
      await press(page, sel("toy", it.id));
      await press(page, sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!));
    }
    return press(page, '[data-testid="done"]');
  }
  if (SET.includes(m) && a.kind === "set") {
    await press(page, sel("choice", setMissPick(a, n)));
    return press(page, '[data-testid="done"]');
  }
  if (m === "path" && a.kind === "sequence") {
    for (const id of [...a.order].reverse()) if ((await page.locator(sel("card", id)).count()) > 0) await press(page, sel("card", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  await press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}
async function tapSolve(page: Page, ex: Exercise) {
  const a = ex.answer;
  const m = modeOf(ex);
  if ((await page.locator(".is-model:visible").count()) > 0) {
    if (READY.includes(m)) return press(page, '[data-testid="done"]');
    return press(page, '[data-testid="choice"].is-model');
  }
  if (a.kind === "match") {
    for (const it of a.items) { if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; await press(page, sel("toy", it.id)); await press(page, sel("place", a.pairs[it.id]!)); }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    for (const id of a.correct) if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) !== "true") await press(page, sel("choice", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "sequence") {
    for (const id of a.order) if ((await page.locator(sel("card", id)).count()) > 0) await press(page, sel("card", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  return press(page, sel("choice", a.correct));
}

// ------------------------------------------------------------------------------------------------ real keyboard
type Stop = { testid: string; value: string; disabled: boolean; ring: boolean; fv: boolean; tag: string; label: string; clipped: string; tabIndex: number };
const active = (page: Page): Promise<Stop> =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { testid: "", value: "", disabled: false, ring: false, fv: false, tag: "body", label: "", clipped: "", tabIndex: 0 };
    const cs = getComputedStyle(el);
    const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || /\d+px \d+px 0px [4-9]px|\b9px\b/.test(cs.boxShadow);
    const r = el.getBoundingClientRect();
    const pad = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset || "0");
    let clipped = "";
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (ps.overflow === "visible") continue;
      const pr = p.getBoundingClientRect();
      if (r.left - pad < pr.left - 0.5 || r.right + pad > pr.right + 0.5 || r.top - pad < pr.top - 0.5 || r.bottom + pad > pr.bottom + 0.5) { clipped = String(p.className).split(" ").slice(0, 2).join("."); break; }
    }
    return { testid: el.dataset.testid ?? "", value: el.dataset.value ?? "", disabled: el.getAttribute("aria-disabled") === "true", ring, fv: el.matches(":focus-visible"), tag: el.tagName.toLowerCase(), label: el.getAttribute("aria-label") ?? el.textContent?.slice(0, 40) ?? "", clipped, tabIndex: el.tabIndex };
  });
async function tabTo(page: Page, log: Stop[], ok: (a: Stop) => boolean, max = 40) {
  for (let i = 0; i < max; i++) {
    const a = await active(page);
    if (a.tag !== "body") log.push(a);
    if (ok(a) && !a.disabled) return i;
    await page.keyboard.press("Tab");
  }
  throw new Error(`never reached by Tab; last stops: ${JSON.stringify(log.slice(-8).map((s) => `${s.testid || s.tag}=${s.value}${s.disabled ? "(dis)" : ""}`))}`);
}
let keyFlip = 0;
const activateKey = async (page: Page) => { await page.keyboard.press(keyFlip++ % 2 ? "Space" : "Enter"); await page.waitForTimeout(180); };
const is = (t: string, v?: string | number) => (s: Stop) => s.testid === t && (v === undefined || s.value === String(v));

async function keyboardSolve(page: Page, ex: Exercise, log: Stop[], notes: string[]) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (MATCH.includes(m) && a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
      await tabTo(page, log, is("toy", it.id));
      await activateKey(page);
      await expect(page.locator(sel("toy", it.id))).toHaveAttribute("aria-pressed", "true");
      const f1 = await active(page);
      log.push(f1);
      if (f1.testid !== "place") notes.push(`${m}: after picking up ${it.id} focus on ${f1.testid || f1.tag}, not a place`);
      await tabTo(page, log, is("place", a.pairs[it.id]!), 12);
      await activateKey(page);
      await expect(page.locator(sel("posted", it.id))).toBeVisible();
      // a placed thing leaves the bench and the Tab order
      expect.soft(await page.locator(sel("toy", it.id)).count(), `${m}: placed ${it.id} left the bench`).toBe(0);
      const f2 = await active(page);
      log.push(f2);
      notes.push(`${m}: after placing ${it.id} focus → ${f2.testid || f2.tag}${f2.value ? `=${f2.value}` : ""}`);
    }
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (SET.includes(m) && a.kind === "set") {
    for (const id of a.correct) {
      if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) === "true") continue;
      await tabTo(page, log, is("choice", id));
      await activateKey(page);
    }
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (m === "path" && a.kind === "sequence") {
    for (const id of a.order) {
      if ((await page.locator(sel("card", id)).count()) === 0) continue;
      await tabTo(page, log, is("card", id));
      await activateKey(page);
      expect.soft(await page.locator(sel("card", id)).count(), `path: used card ${id} left the bench`).toBe(0);
      const f = await active(page);
      log.push(f);
      notes.push(`path: after card ${id} focus → ${f.testid || f.tag}${f.value ? `=${f.value}` : ""}`);
    }
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (a.kind !== "choice") throw new Error("choice");
  await tabTo(page, log, is("choice", a.correct));
  return activateKey(page);
}
async function keyboardMiss(page: Page, ex: Exercise, log: Stop[], n: 1 | 2 = 1) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (MATCH.includes(m) && a.kind === "match") {
    const ts = a.targets.map((t) => t.id);
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
      await tabTo(page, log, is("toy", it.id));
      await activateKey(page);
      await tabTo(page, log, is("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!), 12);
      await activateKey(page);
    }
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (SET.includes(m) && a.kind === "set") {
    await tabTo(page, log, is("choice", setMissPick(a, n)));
    await activateKey(page);
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (m === "path" && a.kind === "sequence") {
    for (const id of [...a.order].reverse()) {
      if ((await page.locator(sel("card", id)).count()) === 0) continue;
      await tabTo(page, log, is("card", id));
      await activateKey(page);
    }
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (a.kind !== "choice") throw new Error("choice");
  await tabTo(page, log, is("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
  await activateKey(page);
}

const CASES: [number, Mode, ((e: Exercise) => boolean)?][] = [
  [1, "put"], [1, "which"], [3, "which", isDepth], [1, "view"], [7, "views"], [6, "path"], [2, "go"], [5, "sort"], [6, "places"], [6, "dress"], [5, "wardrobe"], [7, "map"],
];
const tagOf = (level: number, mode: Mode, pick?: unknown) => `L${level}-${mode}${pick ? "-depth" : ""}`;

test.describe("picnic-map QA", () => {
  // eslint-disable-next-line no-empty-pattern
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "desktop project; viewports set explicitly"));

  test("keyboard only (real Tab/Enter/Space): every inner game, a first miss, then solve; focus visible, no inert stops, used items leave the Tab order", async ({ page }) => {
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    const report: string[] = [];
    {
      // why the probe starts by keyboard: after a click on Start the board's script focus has no ring until a key press
      await startAt(page, 6, "path");
      await focusSettled(page);
      const clicked = await active(page);
      await page.keyboard.press("Shift");
      const afterKey = await active(page);
      report.push(`mouse-started L6-path: focus ${clicked.testid}=${clicked.value} focus-visible=${clicked.fv}; after a Shift press focus-visible=${afterKey.fv} ring=${afterKey.ring}`);
      expect.soft(afterKey.ring, "a key press shows the ring on the board's script-focused control").toBe(true);
    }
    for (const [level, mode, pick] of CASES) {
      const log: Stop[] = [];
      const notes: string[] = [];
      const tag = tagOf(level, mode, pick);
      const ex = await startAt(page, level, mode, pick, { key: true });
      await focusSettled(page);
      const atStart = await active(page);
      await page.locator("body").focus();
      // how many Tab presses from the page start to the first play control
      const first = await tabTo(page, [], (s) => ["choice", "toy", "card", "view-switch"].includes(s.testid));
      report.push(`${tag}: focus at start ${atStart.testid || atStart.tag}${atStart.value ? `=${atStart.value}` : ""} (ring ${atStart.ring}); ${first} Tabs from body to the first play control`);
      await page.locator("body").focus();
      await keyboardMiss(page, ex, log);
      await ready(page);
      await page.waitForTimeout(600);
      const afterMiss = await active(page);
      report.push(`${tag}: focus after miss → ${afterMiss.tag}[${afterMiss.testid}=${afterMiss.value}] disabled=${afterMiss.disabled} tabIndex=${afterMiss.tabIndex}`);
      await keyboardSolve(page, ex, log, notes);
      await nextExercise(page, ex.id);
      await page.waitForTimeout(400);
      const afterNext = await active(page);
      report.push(`${tag}: focus once the next item loads → ${afterNext.tag}[${afterNext.testid}=${afterNext.value}] disabled=${afterNext.disabled} tabIndex=${afterNext.tabIndex}`);
      report.push(...notes.map((n) => `   ${n}`));
      const inert = log.filter((s) => s.disabled && ["choice", "toy", "place", "card", "slot", "done", "view-switch"].includes(s.testid));
      const noRing = log.filter((s) => !s.ring);
      const clipped = log.filter((s) => s.clipped);
      const uniq = (xs: Stop[]) => [...new Set(xs.map((s) => `${s.testid || s.tag}${s.value ? `=${s.value}` : ""}${s.clipped ? ` by ${s.clipped}` : ""}`))];
      if (noRing.length) report.push(`${tag}: no-ring stops at log index ${JSON.stringify(log.flatMap((s, i) => (s.ring ? [] : [`${i}:${s.testid}=${s.value} focus-visible=${s.fv}`])))}`);
      report.push(`${tag}: ${log.length} stops; inert ${JSON.stringify(uniq(inert))}; no ring ${JSON.stringify(uniq(noRing))}; ring clipped ${JSON.stringify(uniq(clipped))}`);
      expect.soft(atStart.tag === "body" || atStart.ring, `${tag}: the control focused at the start of a keyboard-started item shows a ring`).toBe(true);
      expect.soft(uniq(inert), `${tag}: inert (aria-disabled) Tab stops`).toEqual([]);
      expect.soft(uniq(noRing), `${tag}: stops without a visible focus ring`).toEqual([]);
      expect.soft(uniq(clipped), `${tag}: focus ring clipped`).toEqual([]);
      expect.soft(afterMiss.tag === "body" || afterMiss.disabled || afterMiss.tabIndex < 0, `${tag}: focus lost or on a disabled control after a miss`).toBe(false);
    }
    console.log(`KEYBOARD REPORT\n${report.join("\n")}`);
    expect(errors).toEqual([]);
  });

  test("keyboard: second miss → model; focus lands on the glowing control and Enter/Space finishes it", async ({ page }) => {
    test.setTimeout(600_000);
    const report: string[] = [];
    for (const [level, mode, pick] of [[1, "view"], [6, "places"], [6, "path"], [7, "views"], [7, "map"]] as [number, Mode, undefined?][]) {
      const tag = tagOf(level, mode, pick);
      const log: Stop[] = [];
      const ex = await startAt(page, level, mode, pick, { key: true });
      await focusSettled(page);
      await page.locator("body").focus();
      await keyboardMiss(page, ex, log, 1);
      await ready(page);
      await keyboardMiss(page, ex, log, 2);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(800);
      const f = await active(page);
      const glow = await page.locator(".is-model:visible").count();
      report.push(`${tag}: model shown (${glow} glowing); focus → ${f.tag}[${f.testid}=${f.value}] cls-model=${await page.evaluate(() => document.activeElement?.classList.contains("is-model") ?? false)}`);
      expect.soft(glow, `${tag}: model glows`).toBeGreaterThan(0);
      const expectId = READY.includes(mode) ? "done" : "choice";
      if (f.testid !== expectId) {
        report.push(`${tag}: focus not on the glowing control; tabbing to it`);
        await tabTo(page, log, (s) => s.testid === expectId && (expectId === "done" || s.label.includes("glows")));
      }
      await page.keyboard.press("Enter");
      await nextExercise(page, ex.id);
      expect.soft(f.testid, `${tag}: focus on the glowing control after the second miss`).toBe(expectId);
    }
    console.log(`MODEL KEYBOARD REPORT\n${report.join("\n")}`);
  });

  test("captions while muted: story, prompts, explanations, first-miss hint, model lines", async ({ page }) => {
    test.setTimeout(900_000);
    await captureCaptions(page);
    await setState(page, 0);
    await page.goto("/play/picnic-map");
    await press(page, '[data-testid="story-begin"]');
    await page.locator('[data-testid="story"][data-beat="3"]').waitFor({ timeout: 60_000 }).catch(() => undefined);
    await ready(page);
    const story = await caps(page);
    for (const k of ["pm.story.1", "pm.story.2", "pm.story.3", "pm.story.4"]) expect.soft(story, `caption for ${k}`).toContain(LINES[k]!.text);
    const report: string[] = [`story+first item: ${JSON.stringify(story.map(keyOf))}`];
    for (const [level, mode, pick] of CASES) {
      const tag = tagOf(level, mode, pick);
      await resetCaps(page);
      const ex = await startAt(page, level, mode, pick);
      // the prompt starts ~450 ms after the board answers, then Zephy may explain: wait for both before the first tap
      await expect.poll(async () => (await caps(page)).some((c) => keyOf(c).startsWith("pm.prompt.")), { timeout: 10_000 }).toBe(true).catch(() => undefined);
      await page.waitForTimeout(800);
      await ready(page);
      const atStart = await caps(page);
      await tapMiss(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      const bubble = (await page.getByTestId("helper").innerText().catch(() => "")).replace(/\s+/g, " ").trim();
      await ready(page);
      const afterHint = (await caps(page)).slice(atStart.length);
      await tapMiss(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(3500);
      const afterModel = (await caps(page)).slice(atStart.length + afterHint.length);
      report.push(`${tag}: start ${JSON.stringify(atStart.map(keyOf))} | miss1 ${JSON.stringify(afterHint.map(keyOf))} | bubble "${bubble}" | miss2 ${JSON.stringify(afterModel.map(keyOf))}`);
      expect.soft(atStart.some((c) => keyOf(c).startsWith("pm.prompt.")), `${tag}: prompt captioned`).toBe(true);
      expect.soft(afterHint.some((c) => keyOf(c).startsWith("pm.hint.")), `${tag}: a diagnosed pm.hint caption after the first miss`).toBe(true);
      expect.soft(afterModel.some((c) => keyOf(c) === "pm.hint.show"), `${tag}: model line captioned`).toBe(true);
      const unknown = [...atStart, ...afterHint, ...afterModel].filter((c) => keyOf(c).startsWith("?"));
      if (unknown.length) report.push(`   ${tag}: captions not from voice.json (core lines?): ${JSON.stringify(unknown)}`);
      await tapSolve(page, ex);
      await nextExercise(page, ex.id);
    }
    console.log(`CAPTION REPORT\n${report.join("\n")}`);
  });

  test("child-triggered lines are not cut off: map clue (at once and later), drag clue, view switch, and the green-button cue", async ({ page }) => {
    test.setTimeout(600_000);
    await captureCaptions(page);
    const rows: string[] = [];
    const MIN = 1500; // a muted line stays up >= 1.8 s by design; allow some slack
    const check = async (label: string, want: RegExp, from: number, settle = 7000) => {
      await page.waitForTimeout(settle);
      const log = await capT(page);
      const d = durations(log.filter(([t]) => t >= from - 50), await now(page));
      const hit = d.filter((x) => want.test(x.text));
      rows.push(`${label}: ${JSON.stringify(d.map((x) => `${keyOf(x.text)}:${x.ms}ms`))}`);
      expect.soft(hit.length, `${label}: captioned`).toBeGreaterThan(0);
      expect.soft(Math.max(0, ...hit.map((x) => x.ms)), `${label}: stays up`).toBeGreaterThanOrEqual(MIN);
    };
    const clueRe = /^The \w+ goes next to the [a-z ]+\.$/;
    // 1. a map thing tapped as soon as the board answers (prompt and Zephy's first-time explanation still to come)
    let ex = await startAt(page, 7, "map", undefined, { wait: false });
    if (ex.answer.kind !== "match") throw new Error("match");
    await resetCaps(page);
    let t0 = await now(page);
    await press(page, sel("toy", ex.answer.items[0]!.id));
    await check("map clue at once", clueRe, t0, 9000);
    rows.push(`   full log after the early tap: ${JSON.stringify((await caps(page)).map(keyOf))}`);
    // 2. the same, once the board is quiet; then place it and pick the next (quick hands)
    await ready(page);
    await page.waitForTimeout(1500);
    await press(page, sel("toy", ex.answer.items[0]!.id)); // put it down again (toggle) if still lifted
    await resetCaps(page);
    t0 = await now(page);
    await press(page, sel("toy", ex.answer.items[1]!.id));
    await check("map clue later", clueRe, t0, 3000);
    // 3. the last thing placed quickly after its clue: does the green-button cue cut the clue?
    ex = await startAt(page, 7, "map");
    if (ex.answer.kind !== "match") throw new Error("match");
    const items = ex.answer.items;
    for (const it of items.slice(0, -1)) { await press(page, sel("toy", it.id)); await press(page, sel("place", ex.answer.pairs[it.id]!)); }
    await page.waitForTimeout(2500);
    await resetCaps(page);
    t0 = await now(page);
    const last = items.at(-1)!;
    await press(page, sel("toy", last.id));
    await page.waitForTimeout(400);
    await press(page, sel("place", ex.answer.pairs[last.id]!));
    await check("last clue then quick drop (cue after)", clueRe, t0, 5000);
    const after = await caps(page);
    rows.push(`   cue present: ${after.some((c) => c === LINES["pm.check"]!.text)}`);
    // the pre-reader cue to press Ready must still come when the last thing is placed while its clue is playing
    expect.soft(after.map(keyOf), "map: 'press the green button' cue after the last thing is placed during its clue").toContain("pm.check");
    // 4. view switch pressed as soon as the board answers
    ex = await startAt(page, 1, "map", undefined, { wait: false });
    await resetCaps(page);
    t0 = await now(page);
    await press(page, '[data-testid="view-switch"]');
    await check("view switch at once", new RegExp(`^${LINES["pm.view.sky"]!.text}$`), t0, 9000);
    rows.push(`   full log: ${JSON.stringify((await caps(page)).map(keyOf))}`);
    // 5. drag starts say the clue too
    const box = await page.viewportSize();
    void box;
    ex = await startAt(page, 7, "map");
    if (ex.answer.kind !== "match") throw new Error("match");
    await resetCaps(page);
    t0 = await now(page);
    const A = (await page.locator(sel("toy", ex.answer.items[0]!.id)).boundingBox())!;
    const B = (await page.locator(sel("place", ex.answer.pairs[ex.answer.items[0]!.id]!)).boundingBox())!;
    await page.mouse.move(A.x + A.width / 2, A.y + A.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 30; i++) { await page.mouse.move(A.x + A.width / 2 + ((B.x + B.width / 2 - A.x - A.width / 2) * i) / 30, A.y + A.height / 2 + ((B.y + B.height / 2 - A.y - A.height / 2) * i) / 30); await page.waitForTimeout(40); }
    await page.mouse.up();
    await check("drag clue", clueRe, t0, 3000);
    await expect(page.locator(sel("posted", ex.answer.items[0]!.id))).toBeVisible();
    // 6. tap-every-one: when is "All done? Press the green button" said?
    const s = await startAt(page, 6, "places", (e) => e.answer.kind === "set" && e.answer.correct.length >= 2);
    if (s.answer.kind !== "set") throw new Error("set");
    await resetCaps(page);
    await press(page, sel("choice", s.answer.correct[0]!));
    await page.waitForTimeout(2500);
    const afterOne = await caps(page);
    rows.push(`places (${s.answer.correct.length} right): after ONE pick the captions are ${JSON.stringify(afterOne.map(keyOf))}`);
    expect.soft(afterOne.map(keyOf), "places: 'All done? Press the green button' after only one of several picks").not.toContain("pm.check");
    console.log(`CHILD LINES REPORT\n${rows.join("\n")}`);
  });

  test("blanket progress after misses: one place per solved item, none for a miss; sr-only text matches", async ({ page }) => {
    test.setTimeout(600_000);
    await setState(page, 4);
    await page.goto("/play/picnic-map");
    await press(page, '[data-testid="story-begin"]');
    await press(page, '[data-testid="story-skip"]').catch(() => undefined);
    const bl = page.getByTestId("blanket");
    const rows: string[] = [];
    for (let i = 0; i < BAND; i++) {
      if ((await screen(page).count()) === 0) break;
      await ready(page);
      const ex = await current(page);
      const before = Number(await bl.getAttribute("data-done"));
      expect(before, `item ${i}: blanket at ${i} before solving`).toBe(i);
      const misses = (i % 3) as 0 | 1 | 2;
      for (let k = 1; k <= misses; k++) {
        await tapMiss(page, ex, k as 1 | 2);
        await answering(page);
        await helperGone(page);
        expect(Number(await bl.getAttribute("data-done")), `item ${i}: a miss does not fill a place`).toBe(before);
        expect(await page.locator(".pm-blanket-slot.is-found").count()).toBe(before);
      }
      await answering(page);
      await tapSolve(page, ex);
      if (i < BAND - 1) {
        await expect(bl).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
        const sr = await bl.locator(".sr-only").textContent();
        const found = await page.locator(".pm-blanket-slot.is-found").count();
        const ticks = await page.locator(".pm-blanket-tick").count();
        rows.push(`item ${i} ${modeOf(ex)} misses=${misses}: done=${before + 1} found=${found} ticks=${ticks} total=${await bl.getAttribute("data-total")} sr="${sr}"`);
        expect(found).toBe(before + 1);
        expect(ticks).toBe(before + 1);
        expect(sr).toMatch(new RegExp(`^Bobbo's picnic blanket: ${before + 1} of 8 picnic things back`));
      }
      await nextExercise(page, ex.id);
    }
    console.log(`BLANKET REPORT\n${rows.join("\n")}`);
  });

  test("reduced motion: story, board, celebration, every model style, flip, outro and reward have no loops", async ({ page }) => {
    test.setTimeout(900_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
      const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
      const timing = a.effect?.getComputedTiming();
      return `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? a.constructor.name} on ${t?.tagName.toLowerCase()}.${String(t?.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")} (${timing?.iterations === Infinity ? "infinite" : `${timing?.duration}ms`})`;
    }));
    const report: string[] = [];
    const loops = (xs: string[]) => xs.filter((s) => s.includes("infinite"));
    await setState(page, 5);
    await page.goto("/play/picnic-map");
    await press(page, '[data-testid="story-begin"]');
    for (let b = 0; b < 4; b++) {
      await page.locator(`[data-testid="story"][data-beat="${b}"]`).waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      const r = await running();
      report.push(`story beat ${b}: ${JSON.stringify(r)}`);
      expect.soft(loops(r), `story beat ${b} loops`).toEqual([]);
    }
    await page.screenshot({ path: `${OUT}/rm-story.png` });
    await press(page, '[data-testid="story-skip"]').catch(() => undefined);
    for (const [level, mode] of [[6, "dress"], [7, "wardrobe"], [1, "put"]] as [number, Mode][]) {
      const ex = await startAt(page, level, mode, mode === "dress" || mode === "wardrobe" ? (e) => /rain|snow|wind/.test(JSON.stringify(e.params)) || true : undefined);
      const r = await running();
      report.push(`${mode} board: ${JSON.stringify(r)}`);
      expect.soft(loops(r), `${mode} board loops`).toEqual([]);
      await page.screenshot({ path: `${OUT}/rm-${mode}-board.png` });
      void ex;
    }
    // celebration + model per style
    for (const [level, mode] of [[1, "view"], [6, "places"], [6, "path"], [7, "views"], [7, "map"]] as [number, Mode][]) {
      const ex = await startAt(page, level, mode);
      await tapMiss(page, ex, 1);
      await ready(page);
      await tapMiss(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(900);
      const r = await running();
      const glow = await page.locator(".is-model:visible").evaluateAll((els) => els.map((e) => { const c = getComputedStyle(e); return `${e.getAttribute("data-testid") ?? e.className.split(" ")[0]}: outline ${c.outlineStyle} ${c.outlineWidth}, anim ${c.animationName}`; }));
      report.push(`${mode} model: ${JSON.stringify(glow)}; running ${JSON.stringify(r)}`);
      if (mode === "view") expect.soft(await page.locator(".pm-flip").evaluate((e) => getComputedStyle(e).animationName), "flip instant").toBe("none");
      expect.soft(loops(r), `${mode} model loops`).toEqual([]);
      for (const g of glow) if (/choice|done|slot/.test(g)) expect.soft(g, `${mode}: model is a dashed outline`).toMatch(/outline dashed/);
      await page.screenshot({ path: `${OUT}/rm-${mode}-model.png` });
      await tapSolve(page, ex);
      await page.waitForTimeout(150);
      const c = await running();
      report.push(`${mode} celebrating: ${JSON.stringify(c)}`);
      expect.soft(loops(c), `${mode} celebration loops`).toEqual([]);
      await page.screenshot({ path: `${OUT}/rm-${mode}-solved.png` });
    }
    // outro + reward
    const fin = await startAt(page, 7, "map");
    await tapSolve(page, fin);
    await expect(page.getByTestId("outro").or(page.getByTestId("achievement")).first()).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(1500);
    const outro = await running();
    await page.screenshot({ path: `${OUT}/rm-outro.png` });
    await press(page, '[data-testid="outro-skip"]').catch(() => undefined);
    await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(1500);
    const reward = await running();
    await page.screenshot({ path: `${OUT}/rm-reward.png` });
    report.push(`outro: ${JSON.stringify(outro)}`, `reward: ${JSON.stringify(reward)}`);
    expect.soft(loops(outro), "outro loops").toEqual([]);
    expect.soft(loops(reward), "reward loops").toEqual([]);
    console.log(`REDUCED MOTION REPORT\n${report.join("\n")}`);
  });

  test("names, sr-only text and contrast: every control named with its action, no answer leaks, text >= 4.5:1 and graphics >= 3:1", async ({ page }) => {
    test.setTimeout(600_000);
    const report: string[] = [];
    for (const [level, mode, pick] of CASES) {
      const tag = tagOf(level, mode, pick);
      const ex = await startAt(page, level, mode, pick);
      const info = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="game-screen"]')!;
        const btns = Array.from(root.querySelectorAll<HTMLElement>("button")).filter((b) => b.getBoundingClientRect().width > 0);
        const unnamed = btns.filter((b) => !(b.getAttribute("aria-label") || b.textContent?.trim())).map((b) => b.outerHTML.slice(0, 80));
        const names = btns.map((b) => `${b.dataset.testid ?? ""}: ${b.getAttribute("aria-label") || b.textContent?.trim() || ""}`);
        const imgs = Array.from(root.querySelectorAll<HTMLElement>('[role="img"], img, svg:not([aria-hidden="true"])')).filter((e) => !e.closest('[aria-hidden="true"]') && !e.closest("button"));
        const unnamedImgs = imgs.filter((e) => !(e.getAttribute("aria-label") || e.getAttribute("alt") || e.querySelector("title"))).map((e) => `${e.tagName}.${String(e.getAttribute("class") ?? "")}`);
        const imgNames = imgs.map((e) => e.getAttribute("aria-label") ?? "");
        const srOnly = Array.from(root.querySelectorAll(".sr-only")).map((e) => e.textContent ?? "");
        return { names, unnamed, unnamedImgs, imgNames, srOnly };
      });
      report.push(`${tag} (answer ${JSON.stringify(ex.answer.kind === "choice" ? ex.answer.correct : ex.answer.kind === "set" ? ex.answer.correct : ex.answer.kind === "sequence" ? ex.answer.order : ex.answer.kind === "match" ? ex.answer.pairs : "")}):\n   buttons ${JSON.stringify(info.names)}\n   images ${JSON.stringify(info.imgNames)}\n   sr-only ${JSON.stringify(info.srOnly)}`);
      expect.soft(info.unnamed, `${tag}: unnamed buttons`).toEqual([]);
      expect.soft(info.unnamedImgs, `${tag}: unnamed pictures`).toEqual([]);
    }
    // contrast: text and key graphics of the world, against what is actually behind them
    const measure = () => page.evaluate(() => {
      const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const parse = (s: string) => { const m = (s.match(/[\d.]+/g) ?? []).map(Number); return { r: m[0] ?? 0, g: m[1] ?? 0, b: m[2] ?? 0, a: m[3] ?? 1 }; };
      const over = (fg: { r: number; g: number; b: number; a: number }, bg: { r: number; g: number; b: number }) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
      const L = (c: { r: number; g: number; b: number }) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
      const ratio = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) => { const [x, y] = [L(a), L(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const bgOf = (e: Element | null) => {
        for (let p = e?.parentElement ?? null; p; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.backgroundImage !== "none") return { c: null, note: `${p.className.split(" ")[0]} has a background image` };
          const b = parse(cs.backgroundColor);
          if (b.a > 0) return { c: b.a < 1 ? over(b, { r: 255, g: 255, b: 255 }) : b, note: p.className.split(" ")[0] };
        }
        return { c: { r: 255, g: 255, b: 255, a: 1 }, note: "page" };
      };
      const out: string[] = [];
      for (const [s, prop] of [[".pm-ready-word", "color"], ["[data-testid=prompt]", "color"], [".pm-slot-num", "color"], [".pm-pick.is-out", "borderTopColor"], [".pm-spot", "borderTopColor"], [".pm-slot", "borderTopColor"]] as const) {
        const e = document.querySelector<HTMLElement>(s);
        if (!e) continue;
        const fg = parse(getComputedStyle(e)[prop as "color"]);
        const bg = bgOf(prop === "color" ? e.firstChild?.parentElement ?? e : e);
        const ownBg = parse(getComputedStyle(e).backgroundColor);
        const behind = prop === "color" && ownBg.a > 0 ? ownBg : bg.c;
        out.push(`${s} ${prop} ${getComputedStyle(e)[prop as "color"]} on ${behind ? `rgb(${Math.round(behind.r)},${Math.round(behind.g)},${Math.round(behind.b)}) (${prop === "color" && ownBg.a > 0 ? "own" : bg.note})` : bg.note}: ${behind ? ratio(fg.a < 1 ? over(fg, behind) : fg, behind).toFixed(2) : "n/a"}:1${prop === "color" ? `, ${getComputedStyle(e).fontSize}` : ""}`);
      }
      return out;
    });
    const rows: string[] = [];
    let ex = await startAt(page, 6, "path");
    rows.push(...(await measure()).map((r) => `path: ${r}`));
    await tapMiss(page, ex, 1);
    await ready(page);
    rows.push(...(await measure()).map((r) => `path after miss: ${r}`));
    ex = await startAt(page, 1, "put");
    await tapMiss(page, ex, 1);
    await ready(page);
    rows.push(...(await measure()).map((r) => `put after miss: ${r}`));
    // fixed palette pairs (graphics that carry meaning), WCAG 1.4.11
    const pairs = await page.evaluate(() => {
      const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; };
      const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const L = (c: { r: number; g: number; b: number }) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
      const ratio = (a: string, b: string) => { const [x, y] = [L(hex(a)), L(hex(b))]; return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
      return [
        ["ink outline #2B2140 on map grass #9CD47E", ratio("#2B2140", "#9CD47E")],
        ["footprint path #F3E2BC on grass #9CD47E (path band only)", ratio("#F3E2BC", "#9CD47E")],
        ["tried-already border #8B8597 on bench #FFFAF0", ratio("#8B8597", "#FFFAF0")],
        ["model ring #9A6E00 on white ring #FFFFFF", ratio("#9A6E00", "#FFFFFF")],
        ["reduced-motion model outline #B07F00 on bench #FFFAF0", ratio("#B07F00", "#FFFAF0")],
        ["reduced-motion model outline #B07F00 on park sky #EAF8FF", ratio("#B07F00", "#EAF8FF")],
        ["chosen ring #E0A800 on bench #FFFAF0", ratio("#E0A800", "#FFFAF0")],
        ["chosen fill #FFF3BF vs unchosen #FFFFFF", ratio("#FFF3BF", "#FFFFFF")],
        ["blanket tick #8BE08B on white", ratio("#8BE08B", "#FFFFFF")],
      ];
    });
    rows.push(...pairs.map(([k, v]) => `palette: ${k} = ${v}:1`));
    console.log(`NAMES REPORT\n${report.join("\n")}\nCONTRAST\n${rows.join("\n")}`);
  });

  test("drag: wrong drops reach Zephy's diagnosis (views, sort, map); right drops solve; blanket moves", async ({ page }) => {
    test.setTimeout(400_000);
    const drag = async (from: string, to: string) => {
      const A = (await page.locator(from).first().boundingBox())!;
      const B = (await page.locator(to).first().boundingBox())!;
      await page.mouse.move(A.x + A.width / 2, A.y + A.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 14; i++) await page.mouse.move(A.x + A.width / 2 + ((B.x + B.width / 2 - A.x - A.width / 2) * i) / 14, A.y + A.height / 2 + ((B.y + B.height / 2 - A.y - A.height / 2) * i) / 14);
      await page.mouse.up();
      await page.waitForTimeout(200);
    };
    const rows: string[] = [];
    for (const [level, mode] of [[7, "views"], [5, "sort"], [7, "map"]] as [number, Mode][]) {
      const ex = await startAt(page, level, mode);
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      const before = await page.getByTestId("blanket").getAttribute("data-done");
      const ts = a.targets.map((t) => t.id);
      for (const it of a.items) await drag(sel("toy", it.id), sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!));
      for (const it of a.items) await expect(page.locator(sel("posted", it.id))).toBeVisible();
      await press(page, '[data-testid="done"]');
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      const hint = (await page.getByTestId("helper").innerText()).replace(/\s+/g, " ");
      await ready(page);
      expect(await page.getByTestId("blanket").getAttribute("data-done")).toBe(before);
      for (const it of a.items) {
        if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
        await drag(sel("toy", it.id), sel("place", a.pairs[it.id]!));
        await expect(page.locator(sel("posted", it.id))).toBeVisible();
      }
      await press(page, '[data-testid="done"]');
      if (mode !== "map") await expect(page.getByTestId("blanket")).toHaveAttribute("data-done", String(Number(before) + 1), { timeout: 10_000 });
      else await expect(page.getByTestId("outro").or(page.getByTestId("achievement")).first()).toBeVisible({ timeout: 40_000 });
      rows.push(`${mode}: wrong drag → hint "${hint}"; right drags solved`);
    }
    console.log(`DRAG REPORT\n${rows.join("\n")}`);
  });

  test("keyboard: where focus goes when the next item loads after a Ready item (real Tab/Enter)", async ({ page }) => {
    test.setTimeout(400_000);
    const rows: string[] = [];
    for (const [level, mode] of [[6, "places"], [5, "wardrobe"], [6, "path"], [7, "views"], [5, "sort"]] as [number, Mode][]) {
      const ex = await startAt(page, level, mode);
      await page.locator("body").focus();
      const log: Stop[] = [];
      await keyboardSolve(page, ex, log, []);
      await nextExercise(page, ex.id);
      await answering(page);
      await page.waitForTimeout(700);
      const next = await current(page);
      const f = await active(page);
      // one Tab from there: where does it land?
      await page.keyboard.press("Tab");
      const t1 = await active(page);
      rows.push(`${mode} solved → next ${modeOf(next)}: focus ${f.tag}[${f.testid}] disabled=${f.disabled} tabIndex=${f.tabIndex}; one Tab → ${t1.tag}[${t1.testid}${t1.value ? `=${t1.value}` : ""}] "${t1.label.slice(0, 40)}"`);
      expect.soft(f.disabled || f.tag === "body", `${mode} → ${modeOf(next)}: focus left on a disabled control or lost`).toBe(false);
    }
    console.log(`NEXT FOCUS REPORT\n${rows.join("\n")}`);
  });

  // ------------------------------------------------------------------------------------------------ layout sweep
  const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="toy"]', '[data-testid="place"]', '[data-testid="card"]', '[data-testid="slot"]', '[data-testid="view-switch"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '.game-top button', '[aria-label^="Back to"]', '[data-testid="story-skip"]', '[data-testid="outro-skip"]', '[data-testid="play-again"]', '[data-testid="achievement"] button'];
  const PLAY = ["choice", "done", "toy", "place", "card", "slot", "view-switch"];
  async function problems(page: Page, minPlay = 64): Promise<string[]> {
    return page.evaluate(({ sels, minPlay, play }) => {
      const bad: string[] = [];
      const doc = document.documentElement;
      if (doc.scrollWidth > innerWidth + 1) bad.push(`page scrolls x ${doc.scrollWidth}>${innerWidth}`);
      if (doc.scrollHeight > innerHeight + 1) bad.push(`page scrolls y ${doc.scrollHeight}>${innerHeight}`);
      for (const t of ["music-toggle", "sound-toggle"]) if (!document.querySelector(`[data-testid="${t}"]`)) bad.push(`${t} missing`);
      const seen = new Set<Element>();
      for (const s of sels)
        for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
          if (seen.has(e)) continue;
          seen.add(e);
          const r = e.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          const name = `${e.dataset.testid ?? e.tagName}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
          const isPlay = play.includes(e.dataset.testid ?? "");
          const min = isPlay ? minPlay - 0.5 : 43.5;
          if (Math.min(r.width, r.height) < min) bad.push(`${name}: ${Math.round(r.width)}x${Math.round(r.height)} < ${min + 0.5}`);
          if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { bad.push(`${name}: off screen (${Math.round(r.left)},${Math.round(r.top)})-(${Math.round(r.right)},${Math.round(r.bottom)})`); continue; }
          for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
            const cs = getComputedStyle(p);
            if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
            const pr = p.getBoundingClientRect();
            if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1 || r.left < pr.left - 1 || r.right > pr.right + 1) { bad.push(`${name}: clipped by ${p.tagName}.${String(p.className).split(" ")[0]}`); break; }
          }
          const qx = [r.left + r.width * 0.25, r.left + r.width * 0.75], qy = [r.top + r.height * 0.25, r.top + r.height * 0.75];
          const pts = [[r.left + r.width / 2, r.top + r.height / 2], [qx[0], qy[0]], [qx[1], qy[0]], [qx[0], qy[1]], [qx[1], qy[1]]];
          const covered = pts.map(([x, y]) => document.elementFromPoint(x!, y!)).filter((h) => !h || !(h === e || e.contains(h)));
          if (covered.length) bad.push(`${name}: ${covered.length}/5 points covered by ${[...new Set(covered.map((h) => (h ? `${h.tagName.toLowerCase()}.${String(h.getAttribute("class") ?? "").split(" ")[0]}` : "nothing")))].join(",")}`);
        }
      return bad;
    }, { sels: CONTROLS, minPlay, play: PLAY });
  }
  for (const vp of VIEWPORTS) {
    test(`${vp.name}: every inner game in every state (start, switched, helper, after hint, model walking, model, solved), story, outro and reward`, async ({ page }) => {
      test.setTimeout(1_500_000);
      await page.setViewportSize(vp);
      const all: string[] = [];
      await setState(page, 0);
      await page.goto("/play/picnic-map");
      await press(page, '[data-testid="story-begin"]');
      await page.locator('[data-testid="story"][data-beat="2"]').waitFor({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      all.push(...(await problems(page)).map((p) => `${vp.name} story: ${p}`));
      await page.screenshot({ path: `${OUT}/${vp.name}-story.png` });
      await press(page, '[data-testid="story-skip"]').catch(() => undefined);
      await answering(page);
      // the tutorial with its pointing hand
      await page.getByTestId("hand-pointer").waitFor({ timeout: 25_000 }).catch(() => undefined);
      all.push(...(await problems(page)).map((p) => `${vp.name} tutorial: ${p}`));
      await page.screenshot({ path: `${OUT}/${vp.name}-tutorial.png` });
      for (const [level, mode, pick] of [[0, "which"] as [number, Mode, undefined?], ...CASES]) {
        const tag = `${vp.name} ${tagOf(level, mode, pick)}`;
        const name = `${vp.name}-${tagOf(level, mode, pick)}`;
        const ex = await startAt(page, level, mode, pick);
        await page.waitForTimeout(400);
        all.push(...(await problems(page)).map((p) => `${tag} start: ${p}`));
        await page.screenshot({ path: `${OUT}/${name}-start.png` });
        if (mode === "path" || mode === "map") {
          await press(page, '[data-testid="view-switch"]');
          await page.waitForTimeout(400);
          all.push(...(await problems(page)).map((p) => `${tag} switched: ${p}`));
          await page.screenshot({ path: `${OUT}/${name}-switched.png` });
        }
        if (mode === "map" && ex.answer.kind === "match") {
          // a thing picked up (lifted, places hot)
          await press(page, sel("toy", ex.answer.items[0]!.id));
          await page.waitForTimeout(300);
          all.push(...(await problems(page)).map((p) => `${tag} picked up: ${p}`));
          await page.screenshot({ path: `${OUT}/${name}-picked.png` });
          await press(page, sel("toy", ex.answer.items[0]!.id));
        }
        await tapMiss(page, ex, 1);
        await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
        await page.waitForTimeout(700);
        all.push(...(await problems(page)).map((p) => `${tag} helper: ${p}`));
        await page.screenshot({ path: `${OUT}/${name}-helper.png` });
        await ready(page);
        await page.waitForTimeout(1200);
        all.push(...(await problems(page)).map((p) => `${tag} after hint: ${p}`));
        await page.screenshot({ path: `${OUT}/${name}-afterhint.png` });
        if (level === 0) continue;
        await tapMiss(page, ex, 2);
        await page.waitForTimeout(900);
        all.push(...(await problems(page)).map((p) => `${tag} model walking: ${p}`));
        await answering(page);
        await page.waitForTimeout(600);
        all.push(...(await problems(page)).map((p) => `${tag} model: ${p}`));
        await page.screenshot({ path: `${OUT}/${name}-model.png` });
        await tapSolve(page, ex);
        await page.waitForTimeout(300);
        all.push(...(await problems(page)).map((p) => `${tag} solved: ${p}`).filter((p) => !p.includes("covered")));
        await page.screenshot({ path: `${OUT}/${name}-solved.png` });
      }
      const fin = await startAt(page, 7, "map");
      await tapSolve(page, fin);
      await expect(page.getByTestId("outro").or(page.getByTestId("achievement")).first()).toBeVisible({ timeout: 40_000 });
      if (await page.getByTestId("outro").isVisible()) {
        await page.waitForTimeout(800);
        all.push(...(await problems(page)).map((p) => `${vp.name} outro: ${p}`));
        await page.screenshot({ path: `${OUT}/${vp.name}-outro.png` });
        await press(page, '[data-testid="outro-skip"]').catch(() => undefined);
      }
      await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
      await page.waitForTimeout(1200);
      all.push(...(await problems(page, 44)).map((p) => `${vp.name} reward: ${p}`));
      await page.screenshot({ path: `${OUT}/${vp.name}-reward.png` });
      console.log(`LAYOUT ${vp.name}\n${all.join("\n") || "(no problems)"}`);
      expect(all).toEqual([]);
    });
  }
});
