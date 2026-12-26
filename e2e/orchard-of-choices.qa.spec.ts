import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { orchardOfChoices } from "../src/games/orchard-of-choices/definition";
import { BAND, ROW_OPTS, ROWS, type Row, rowsOf } from "../src/games/orchard-of-choices/generator";
import { type Mode, gameOf, modeOf } from "../src/games/orchard-of-choices/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Budge's Orchard of Choices (ages 12–14). It shares no code with
 * orchard-of-choices.spec.ts. The layout sweep plays by tap only (never drag); the keyboard sweep uses REAL Tab /
 * Shift+Tab / Enter / Space and physical digit keys (no programmatic focus). For every inner game form (all five inner
 * games and the Ten-Year Plan with one and five rows, each of the five row cards opened), at the start, while the
 * helper gives the first-miss hint, after it, with the worked model and in the reward state, it audits: no page
 * overflow; every control ≥ 44 px, on screen, unclipped and uncovered (centre + four inner points); no two controls
 * overlapping; text ≥ 12 px, unclipped (tables, chart labels, plan rows), not overlapping other text; boxes whose text
 * must fit; the live caption also shown on screen; every interactive element a <button> with an aria-label and a
 * data-testid; enabled controls in the Tab order; on the scam boards, "trusted adult" readable on screen. Each state is
 * measured with the app's fonts and again with CI's fallback (DejaVu Sans) forced. Misses must never cost the learner
 * anything (stars, checks and level unchanged). Also: focus-ring and text contrast from pixels, reduced motion
 * (getAnimations over the whole document), captions while muted over whole rounds, double announcements across live
 * regions, the accessibility tree of every board (tables and the bar chart's text alternative), and the story /
 * tutorial / outro by keyboard. Synthetic profile only. Desktop project only (viewports set explicitly). Findings are
 * written as JSON under reviewDir("orchard-of-choices-qa") and soft-asserted, so one run reports every defect.
 */
const QA = reviewDir("orchard-of-choices-qa");
mkdirSync(QA, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const VP = Object.fromEntries(VIEWPORTS.map((v) => [v.name, v])) as Record<string, (typeof VIEWPORTS)[number]>;
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Qaqa", kidName: "Qatest", step: "done", parentSignup: "skipped" };
const LINES = (JSON.parse(readFileSync(new URL("../src/games/orchard-of-choices/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
const SEED = 5309;
/** CI renders with the fallback font (the self-hosted web fonts load late there); FONTCONFIG_FILE alone changes nothing. */
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const P = (ex: Exercise, k: string) => (ex.params?.[k] as number | undefined) ?? 0;

test.describe.configure({ mode: "parallel" });

/* ------------------------------------------------------------------------------------------------ state + navigation */
async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/robots.txt");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "orchard-of-choices": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 40_000 }).catch(() => undefined);
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
/** Resume a round at `level` whose current item is the first of `mode` (matching `want`), with `done` items solved. */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 2, viaKeyboard = false) {
  let s = SEED;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(orchardOfChoices, { level, seed: s });
  for (let guard = 0; guard < 400 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(orchardOfChoices, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "orchard-of-choices", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/orchard-of-choices");
  await page.getByTestId("start-game").waitFor({ timeout: 30_000 });
  if (viaKeyboard) {
    await tabTo(page, '[data-testid="start-game"]');
    await page.keyboard.press("Enter");
  } else await press(page, '[data-testid="start-game"]');
  await ready(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  return buildRound(orchardOfChoices, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}
/** What a miss must never take away: the stars, the plan's checks, the level. */
const keep = (page: Page) => page.evaluate(() => ({
  stars: document.querySelector('[data-testid="stars"]')?.getAttribute("data-done") ?? "",
  checks: document.querySelector('[data-testid="oc-status"]')?.getAttribute("aria-label") ?? "",
  level: document.querySelector('[data-testid="level"]')?.textContent ?? "",
}));

/* ------------------------------------------------------------------------------------------------ cases */
type Case = { tag: string; level: number; mode: Mode; want?: (e: Exercise) => boolean };
const ALL_CASES: Case[] = [
  { tag: "interest-L0", level: 0, mode: "interest", want: (e) => P(e, "t") === 2 },
  { tag: "year-L1-t3", level: 1, mode: "year" },
  { tag: "compare-L1", level: 1, mode: "compare" },
  { tag: "early-L1", level: 1, mode: "early" },
  { tag: "earlyMore-L1", level: 1, mode: "earlyMore" },
  { tag: "cost-L2", level: 2, mode: "cost" },
  { tag: "month-L3", level: 3, mode: "month" },
  { tag: "plans-L4", level: 4, mode: "plans" },
  { tag: "plansMore-L4", level: 4, mode: "plansMore" },
  { tag: "grows-L11", level: 11, mode: "grows" },
  { tag: "record-L5", level: 5, mode: "record" },
  { tag: "bumpy-worst-L6", level: 6, mode: "bumpy", want: (e) => P(e, "v") === 0 },
  { tag: "bumpy-total-L6", level: 6, mode: "bumpy", want: (e) => P(e, "v") === 1 },
  { tag: "bumpy-gap-L6", level: 6, mode: "bumpy", want: (e) => P(e, "v") === 2 },
  { tag: "future-L6", level: 6, mode: "future" },
  { tag: "frost-L7", level: 7, mode: "frost" },
  { tag: "why-L7", level: 7, mode: "why" },
  { tag: "premium-L8", level: 8, mode: "premium" },
  { tag: "wasted-L8", level: 8, mode: "wasted" },
  { tag: "claim-L9", level: 9, mode: "claim" },
  { tag: "claim-under-L11", level: 11, mode: "claim", want: (e) => P(e, "under") === 1 },
  { tag: "flags-L10", level: 10, mode: "flags" },
  { tag: "act-L10", level: 10, mode: "act" },
  { tag: "plan1-L0", level: 0, mode: "plan" },
  { tag: "plan5-L10", level: 10, mode: "plan" },
];
/** OCQA_ONLY=tag,tag runs a subset (a quick smoke run of the probe itself); unset, every case runs. */
const ONLY = process.env.OCQA_ONLY?.split(",").filter(Boolean);
const CASES = ONLY?.length ? ALL_CASES.filter((c) => ONLY.includes(c.tag)) : ALL_CASES;
const chunks = <T,>(xs: readonly T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const caseOf = (tag: string) => ALL_CASES.find((c) => c.tag === tag)!;
const start = (page: Page, c: Case, viaKeyboard = false) => startAt(page, c.level, c.mode, c.want, 2, viaKeyboard);
const isScam = (ex: Exercise) => gameOf(ex) === "offer";

/* ------------------------------------------------------------------------------------------------ answers by tap (never drag) */
const valueText = (v: number) => String(Math.round(v * 100) / 100);
async function typeTap(page: Page, v: number) {
  for (const d of valueText(v)) await press(page, sel("key", d));
  await expect(page.getByTestId("oc-display")).toContainText(valueText(v));
  return press(page, '[data-testid="done"]');
}
const freeIds = (page: Page, testid: string) => page.locator(`[data-testid="${testid}"]:not([aria-disabled="true"])`).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
async function openRow(page: Page, row: string) {
  if ((await page.getByTestId("oc-board").getAttribute("data-open")) === row) return;
  await press(page, sel("oc-row", row));
  await expect(page.getByTestId("oc-board")).toHaveAttribute("data-open", row);
}
async function missTap(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeTap(page, a.value + (n === 1 ? 7 : 9));
  if (a.kind === "choice") {
    const free = await freeIds(page, "choice");
    return press(page, sel("choice", a.options.find((o) => o.id !== a.correct && free.includes(o.id))!.id));
  }
  if (a.kind === "set") {
    const free = await freeIds(page, "oc-phrase");
    await press(page, sel("oc-phrase", a.options.map((o) => o.id).find((id) => !a.correct.includes(id) && free.includes(id))!));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    const rows = rowsOf(ex);
    for (const [i, row] of rows.entries()) {
      await openRow(page, row);
      const free = await freeIds(page, "oc-rowopt");
      const want = i === 0 ? ROW_OPTS[row as Row].map((o) => `${row}.${o}`).find((id) => id !== a.pairs[row] && free.includes(id))! : a.pairs[row]!;
      if ((await page.locator(sel("oc-rowopt", want)).getAttribute("aria-pressed")) === "true") continue;
      await press(page, sel("oc-rowopt", want));
    }
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
async function finishModel(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "choice") {
    await expect(page.locator('[data-testid="choice"].is-model')).toHaveCount(1, { timeout: 25_000 });
    return press(page, '[data-testid="choice"].is-model');
  }
  if (a.kind === "set") {
    await expect(page.locator(".oc-phrase.is-model").first()).toBeVisible({ timeout: 25_000 });
    for (const id of a.correct) if ((await page.locator(sel("oc-phrase", id)).getAttribute("aria-pressed")) !== "true") await press(page, sel("oc-phrase", id));
  }
  await expect(page.getByTestId("done")).toHaveClass(/is-model/, { timeout: 25_000 });
  return press(page, '[data-testid="done"]');
}
async function solveTap(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeTap(page, a.value);
  if (a.kind === "choice") return press(page, sel("choice", a.correct));
  if (a.kind === "set") {
    for (const id of a.correct) if ((await page.locator(sel("oc-phrase", id)).getAttribute("aria-pressed")) !== "true") await press(page, sel("oc-phrase", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    for (const row of rowsOf(ex)) {
      await openRow(page, row);
      if ((await page.locator(sel("oc-rowopt", a.pairs[row]!)).getAttribute("aria-pressed")) !== "true") await press(page, sel("oc-rowopt", a.pairs[row]!));
    }
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

/* ------------------------------------------------------------------------------------------------ layout / a11y audit (in page) */
const auditPage = (page: Page, state: string) =>
  page.evaluate((state) => {
    const bad: string[] = [];
    const info: string[] = [];
    const vw = innerWidth, vh = innerHeight;
    const de = document.documentElement;
    if (de.scrollWidth > vw + 1) bad.push(`page scrolls in x: ${de.scrollWidth} > ${vw}`);
    if (de.scrollHeight > vh + 1) bad.push(`page scrolls in y: ${de.scrollHeight} > ${vh}`);
    const desc = (e: Element) => {
      const h = e as HTMLElement;
      return `${e.tagName.toLowerCase()}${h.dataset?.testid ? `[${h.dataset.testid}${h.dataset.value ? `=${h.dataset.value}` : ""}]` : `.${String(e.getAttribute("class") ?? "").split(" ")[0]}`}`;
    };
    // visually hidden: .sr-only, or the 1 px clip pattern (the method card and the plan's model steps on small boards)
    const vhidden = (e: Element) => {
      for (let a: Element | null = e; a; a = a.parentElement) {
        if (a.classList?.contains("sr-only")) return true;
        const cs = getComputedStyle(a);
        if (cs.clip === "rect(0px, 0px, 0px, 0px)" || (cs.position === "absolute" && cs.overflow === "hidden" && (a as HTMLElement).offsetWidth <= 1)) return true;
      }
      return false;
    };
    const shownEl = (e: Element) => {
      if (vhidden(e)) return false;
      for (let a: Element | null = e; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      }
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const clipOf = (e: Element, r: DOMRect) => {
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        if (r.top < ar.top - 1 || r.bottom > ar.bottom + 1 || r.left < ar.left - 1 || r.right > ar.right + 1) return desc(a);
      }
      return null;
    };
    const main = document.querySelector('[data-testid="game-screen"]') ?? document.querySelector("main") ?? document.body;
    // 1. every interactive element: a <button> with an aria-label and a data-testid (house rule)
    const interactive = Array.from(main.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex], [role="button"], [onclick]'));
    for (const e of interactive) {
      if (e.tagName === "BUTTON") {
        if (!e.getAttribute("aria-label")?.trim()) bad.push(`${desc(e)}: button without aria-label`);
        if (!e.dataset.testid) bad.push(`${desc(e)}: button without data-testid`);
      } else if (e.getAttribute("tabindex") !== "-1") bad.push(`${desc(e)}: interactive element is not a <button>`);
      if (Number(e.getAttribute("tabindex") ?? 0) > 0) bad.push(`${desc(e)}: positive tabindex`);
      if (e.closest('[aria-hidden="true"]') && e.tabIndex >= 0) bad.push(`${desc(e)}: focusable inside aria-hidden`);
    }
    // 2. controls: size, on screen, unclipped, uncovered, in the Tab order when enabled
    const controls = Array.from(document.querySelectorAll<HTMLElement>("button, a[href]")).filter(shownEl);
    for (const e of controls) {
      const r = e.getBoundingClientRect();
      const n = desc(e);
      if (Math.min(r.width, r.height) < 43.5) bad.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< 44)`);
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) { bad.push(`${n}: off screen x ${Math.round(r.left)}–${Math.round(r.right)}/${vw}, y ${Math.round(r.top)}–${Math.round(r.bottom)}/${vh}`); continue; }
      const clip = clipOf(e, r);
      if (clip) { bad.push(`${n}: clipped by ${clip}`); continue; }
      for (const [fx, fy] of [[0.5, 0.5], [0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]] as const) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !(hit === e || e.contains(hit))) {
          const helperCover = !!hit?.closest('[data-testid="helper"]');
          (helperCover && state === "helper" ? info : bad).push(`${n}: covered at (${fx.toFixed(2)},${fy.toFixed(2)}) by ${hit ? desc(hit) : "nothing"}${helperCover ? " [helper]" : ""}`);
          break;
        }
      }
      const enabled = e.getAttribute("aria-disabled") !== "true" && !(e as HTMLButtonElement).disabled;
      if (enabled && e.tabIndex < 0) bad.push(`${n}: enabled but out of the Tab order`);
    }
    // 3. no two controls overlapping
    for (let i = 0; i < controls.length; i++)
      for (let j = i + 1; j < controls.length; j++) {
        const A = controls[i]!, B = controls[j]!;
        if (A.contains(B) || B.contains(A)) continue;
        const a = A.getBoundingClientRect(), b = B.getBoundingClientRect();
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 2 && oy > 2) bad.push(`${desc(A)} overlaps ${desc(B)} by ${Math.round(ox)}x${Math.round(oy)} px`);
      }
    // 4. text: ≥ 12 px, on screen, unclipped, not overlapping other text
    type Lab = { t: string; r: DOMRect; el: Element };
    const labels: Lab[] = [];
    let minPx = 99, minTxt = "";
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const txt = n.textContent?.trim();
      if (!el || !txt || !shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
      let px = parseFloat(cs.fontSize);
      if (el instanceof SVGElement) { const m = (el as unknown as SVGGraphicsElement).getScreenCTM?.(); px *= m ? Math.hypot(m.a, m.b) : 1; }
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
      if (px < minPx) { minPx = px; minTxt = txt.slice(0, 24); }
      if (px < 11.95) bad.push(`text "${txt.slice(0, 30)}" at ${px.toFixed(1)} px (< 12) in ${desc(el)}`);
      if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1 || r.left < -1) bad.push(`text "${txt.slice(0, 30)}" off screen`);
      const clip = el instanceof SVGElement ? null : clipOf(el, r);
      if (clip) bad.push(`text "${txt.slice(0, 30)}" clipped by ${clip}`);
      labels.push({ t: txt, r, el });
    }
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const A = labels[i]!, B = labels[j]!;
        if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
        const ox = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left), oy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
        if (ox > 3 && oy > 3) {
          const top = document.elementFromPoint(Math.max(A.r.left, B.r.left) + ox / 2, Math.max(A.r.top, B.r.top) + oy / 2);
          const bubble = !!(A.el.closest(".helper, .speech-bubble") || B.el.closest(".helper, .speech-bubble"));
          (bubble ? info : bad).push(`text "${A.t.slice(0, 20)}" (${desc(A.el)}) overlaps "${B.t.slice(0, 20)}" (${desc(B.el)}) by ${Math.round(ox)}x${Math.round(oy)} px; on top: ${top ? desc(top) : "?"}`);
        }
      }
    // the dashed goal line never runs through a bar's label or value
    const goal = document.querySelector<HTMLElement>(".oc-goal");
    if (goal && shownEl(goal)) {
      const g = goal.getBoundingClientRect();
      for (const l of Array.from(document.querySelectorAll<HTMLElement>(".oc-barlab, .oc-barval"))) {
        const r = l.getBoundingClientRect();
        if (r.top < g.top && r.bottom > g.top + 1) bad.push(`bar label "${l.textContent?.trim()}" crosses the goal line`);
      }
    }
    // the year-10 chart agrees with its numbers: a bar that reaches the goal tops out at or above the dashed line, one that
    // falls short tops out below it (the line and the bars must share one scale)
    if (goal && shownEl(goal)) {
      const money = (t: string) => Number((t.match(/\$([\d,]+(?:\.\d+)?)/)?.[1] ?? "NaN").replace(/,/g, ""));
      const g = goal.getBoundingClientRect();
      const G = money(goal.textContent ?? "");
      for (const col of Array.from(document.querySelectorAll<HTMLElement>(".oc-barcol"))) {
        const fill = col.querySelector<HTMLElement>(".oc-barfill"), val = col.querySelector<HTMLElement>(".oc-barval");
        if (!fill || !val) continue;
        const v = money(val.textContent ?? ""), top = fill.getBoundingClientRect().top;
        const reaches = v >= G, drawnAbove = top <= g.top + 1.5;
        if (Number.isFinite(v) && Number.isFinite(G) && reaches !== drawnAbove) bad.push(`bar chart: "${col.textContent?.trim()}" (${v}) is drawn ${drawnAbove ? "above" : "below"} the goal line (${G}) by ${Math.abs(Math.round(g.top - top))} px`);
      }
    }
    // 5. boxes whose text must fit
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".prompt-text, .prompt-caption, .speech-bubble, .level-chip, .oc-tab, .oc-tab-sub, .oc-simple, .oc-badge, .oc-opt, .oc-check, .oc-phrase, .oc-rowtab, .oc-model, .oc-card, .oc-qcard, .oc-method, .oc-sheet, .oc-panel, .oc-scene, .oc-rowcard, .oc-rowresult, .oc-claimpart, .oc-display"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      const t = el.textContent?.trim().slice(0, 30);
      // the caption is laid over the prompt (position: absolute; inset: 0): spilling out of that box is a defect even when unclipped
      // (not .prompt-text: its line box overruns its own height by 3–4 px at every size with no visible clipping)
      const mustFit = el.matches(".prompt-caption");
      if (el.scrollHeight > el.clientHeight + 2 && (cs.overflowY !== "visible" || mustFit)) bad.push(`${desc(el)} "${t}": content taller than its box (${el.scrollHeight} > ${el.clientHeight})`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${t}": content wider than its box (${el.scrollWidth} > ${el.clientWidth})`);
      if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) bad.push(`${desc(el)} "${t}" truncated with an ellipsis`);
      const r = el.getBoundingClientRect();
      const c = clipOf(el, r);
      if (c) bad.push(`${desc(el)} "${t}" clipped by ${c}`);
    }
    // 6. the live caption is also on screen (deaf / muted players): some visible element shows the same words
    const cap = document.querySelector('[data-testid="live-caption"]')?.textContent?.trim() ?? "";
    let capShown = "";
    if (cap) {
      const vis = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="speech-bubble"], .subtitle p, .helper-bubble, .prompt-caption, .speech-bubble, [data-testid="reward-caption"]')).filter((e) => shownEl(e) && e.textContent?.trim() === cap);
      if (!vis.length) bad.push(`caption "${cap.slice(0, 50)}" is only in the live region (not on screen)`);
      else {
        const r = vis[0]!.getBoundingClientRect();
        capShown = desc(vis[0]!);
        if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) bad.push(`caption "${cap.slice(0, 30)}" off screen`);
        const pe = vis[0]!.style.pointerEvents;
        vis[0]!.style.pointerEvents = "auto";
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        vis[0]!.style.pointerEvents = pe;
        if (hit && !vis[0]!.contains(hit) && !hit.contains(vis[0]!)) bad.push(`caption "${cap.slice(0, 30)}" covered by ${desc(hit)}`);
      }
    }
    // 7. model state: something glows
    const model = Array.from(document.querySelectorAll<HTMLElement>(".is-model")).filter(shownEl).map(desc);
    if (state === "model" && !model.length) bad.push("model state: nothing glows");
    // 8. "tell a trusted adult" on screen (scam boards)
    const adult = Array.from(main.querySelectorAll<HTMLElement>("p, button, span")).some((e) => /trusted adult/i.test(e.textContent ?? "") && shownEl(e) && (() => { const r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= vh + 1 && !clipOf(e, r); })());
    return { bad, info, cap, capShown, model, minPx, minTxt, adult };
  }, state);

/* ------------------------------------------------------------------------------------------------ the layout sweep */
type Out = Record<string, { bad: string[]; info: string[] }>;
const isHintCaption = (cap: string) => Object.entries(LINES).some(([k, l]) => /^oc\.(hint|help|retry)/.test(k) && l.text.split(/\{[a-zA-Z]+\}/).every((p) => cap.includes(p.trim())));
const layoutChunks = chunks(CASES, 13);
for (const vp of VIEWPORTS) {
  layoutChunks.forEach((list, ci) => {
    test(`OCQA layout ${vp.name} c${ci + 1}: ${list.map((c) => c.tag).join(", ")} (start, helper, after miss, model, reward; app fonts and DejaVu; tap only)`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(1_500_000);
      const errors = collectErrors(page);
      await page.setViewportSize(vp);
      const out: Out = {};
      const misc: string[] = [];
      const sizes: Record<string, string> = {};
      const scam: Record<string, boolean> = {};
      const check = async (key: string, shot: string, state: string, ex: Exercise) => {
        const a = await auditPage(page, state);
        if (a.bad.length || a.info.length) out[key] = { bad: a.bad, info: a.info };
        sizes[key] = `${a.minPx.toFixed(1)} "${a.minTxt}"`;
        if (isScam(ex)) scam[key] = a.adult;
        await page.screenshot({ path: `${QA}/layout-${vp.name}-${shot}.png` });
        const tag = await page.addStyleTag({ content: CI_FONT });
        await page.waitForTimeout(250);
        const b = await auditPage(page, state);
        if (b.bad.length || b.info.length) out[`${key} [DejaVu]`] = { bad: b.bad, info: b.info };
        sizes[`${key} [DejaVu]`] = `${b.minPx.toFixed(1)} "${b.minTxt}"`;
        if (isScam(ex)) scam[`${key} [DejaVu]`] = b.adult;
        await page.screenshot({ path: `${QA}/layout-${vp.name}-${shot}-dejavu.png` });
        await tag.evaluate((e) => (e as Element).remove());
      };
      for (const c of list) {
        const ex = await start(page, c);
        await page.waitForTimeout(600);
        await check(`${c.tag} start`, `${c.tag}-start`, "start", ex);
        // the five-row plan: every row card, opened in turn
        if (ex.answer.kind === "match") {
          for (const row of rowsOf(ex).slice(1)) {
            await openRow(page, row);
            await page.waitForTimeout(250);
            await check(`${c.tag} row ${row}`, `${c.tag}-row-${row}`, "start", ex);
          }
          await openRow(page, rowsOf(ex)[0]!);
        }
        const before = await keep(page);
        // first miss: the helper's diagnosed hint
        await missTap(page, ex, 1);
        const helper = await page.getByTestId("helper").waitFor({ timeout: 20_000 }).then(() => true, () => false);
        if (!helper) misc.push(`${c.tag}: no helper after the first miss`);
        await page.waitForTimeout(800);
        const capNow = (await page.getByTestId("live-caption").textContent())?.trim() ?? "";
        if (!isHintCaption(capNow)) misc.push(`${c.tag}: first-miss caption is not an oc.hint / oc.help / oc.retry line: "${capNow}"`);
        await check(`${c.tag} helper`, `${c.tag}-helper`, "helper", ex);
        await ready(page);
        await page.waitForTimeout(1000);
        await check(`${c.tag} after`, `${c.tag}-after`, "after", ex);
        const after1 = await keep(page);
        if (JSON.stringify(after1) !== JSON.stringify(before)) misc.push(`${c.tag}: first miss changed stars/checks/level ${JSON.stringify(before)} → ${JSON.stringify(after1)}`);
        // what the first miss must show on the board
        if ((await page.getByTestId("oc-method").count()) === 0) misc.push(`${c.tag}: no method card after the first miss`);
        const a = ex.answer;
        if (a.kind === "choice") {
          const outs = await page.locator('[data-testid="choice"].is-out').count();
          const outTab = await page.locator('[data-testid="choice"].is-out:not([tabindex="-1"])').count();
          if (outs !== 1 || outTab) misc.push(`${c.tag}: after the first miss ${outs} ruled-out option(s), ${outTab} still in the Tab order`);
          if (c.mode === "plan" && !(await page.getByTestId("oc-rowresult").isVisible())) misc.push(`${c.tag}: no row result (✗ and what the choice does) after the miss`);
        }
        if (a.kind === "set" && (await page.locator(".oc-phrase.is-out").count()) !== 1) misc.push(`${c.tag}: the phrase marked by mistake is not shown ✗ ordinary`);
        if (a.kind === "match") {
          if (!(await page.getByTestId("oc-rowresult").isVisible())) misc.push(`${c.tag}: no row result after the miss`);
          const okRows = await page.locator('[data-testid="oc-row"][aria-label*="checks out"]').count();
          if (okRows !== rowsOf(ex).length - 1) misc.push(`${c.tag}: ${okRows} rows marked "checks out" after a one-row miss (want ${rowsOf(ex).length - 1})`);
        }
        if (a.kind === "numeric" && (await page.getByTestId("oc-display").textContent())?.replace(/[^0-9.]/g, "")) misc.push(`${c.tag}: the keypad display was not cleared after the first miss`);
        // second miss: the worked model
        await missTap(page, ex, 2);
        await answering(page);
        await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 25_000 });
        await page.waitForTimeout(900);
        if ((await page.getByTestId("model-steps").count()) === 0) misc.push(`${c.tag}: no worked steps (model-steps) with the model`);
        await check(`${c.tag} model`, `${c.tag}-model`, "model", ex);
        const after2 = await keep(page);
        if (JSON.stringify(after2) !== JSON.stringify(before)) misc.push(`${c.tag}: second miss changed stars/checks/level ${JSON.stringify(before)} → ${JSON.stringify(after2)}`);
        // finishing the model: the reward state
        await finishModel(page, ex);
        await page.waitForTimeout(350);
        if ((await screen(page).count()) && (await screen(page).getAttribute("data-exercise")) === ex.id) await check(`${c.tag} reward`, `${c.tag}-reward`, "reward", ex);
        const won = await keep(page);
        if (won.stars !== "" && Number(won.stars) < Number(before.stars)) misc.push(`${c.tag}: stars went down after the model (${before.stars} → ${won.stars})`);
        await nextExercise(page, ex.id);
      }
      if (errors.length) misc.push(...errors.map((e) => `console: ${e}`));
      const noAdult = Object.entries(scam).filter(([, v]) => !v).map(([k]) => k);
      writeFileSync(`${QA}/layout-${vp.name}-c${ci + 1}.json`, JSON.stringify({ out, misc, sizes, scam, noAdult }, null, 1));
      const bad = Object.entries(out).flatMap(([k, v]) => v.bad.map((b) => `${k}: ${b}`));
      expect.soft(misc, "board behaviour").toEqual([]);
      expect.soft(noAdult, '"trusted adult" not readable on the scam board').toEqual([]);
      expect.soft(bad, "layout").toEqual([]);
    });
  });
}

/* ------------------------------------------------------------------------------------------------ keyboard only (real Tab) */
const focusDesc = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  if (!a || a === document.body) return "body";
  return `${a.tagName.toLowerCase()}${a.dataset.testid ? `[${a.dataset.testid}${a.dataset.value ? `=${a.dataset.value}` : ""}]` : `.${String(a.className).split(" ")[0]}`}`;
});
/** Press Tab (Shift+Tab with `back`) until the focused element matches; returns the stops passed. Throws when unreachable. */
async function tabTo(page: Page, selector: string, max = 90, back = false): Promise<string[]> {
  const stops: string[] = [];
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return stops;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    stops.push(await focusDesc(page));
  }
  throw new Error(`Tab never reached ${selector}; stops: ${stops.join(" → ")}`);
}
const focusStyle = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  if (!a || a === document.body) return { ok: false, why: "nothing focused" };
  const cs = getComputedStyle(a);
  const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2;
  const ring = cs.boxShadow !== "none";
  const hidden = !!a.closest('[aria-hidden="true"]');
  const r = a.getBoundingClientRect();
  const off = r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight || r.width === 0;
  return { ok: (outline || ring) && !hidden && !off, why: `${outline ? `outline ${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}` : "no outline"}; ${ring ? "box-shadow" : "no box-shadow"}${hidden ? "; inside aria-hidden" : ""}${off ? "; off screen" : ""}` };
});
async function key(page: Page, selector: string, notes: string[], tag: string, k: "Enter" | " " = "Enter") {
  const stops = await tabTo(page, selector);
  const fs = await focusStyle(page);
  if (!fs.ok) notes.push(`${tag}: focus on ${await focusDesc(page)} not visible (${fs.why})`);
  for (let i = 1; i < stops.length; i++) if (stops[i] === "body" && stops[i - 1] === "body") notes.push(`${tag}: Tab stuck on <body> on the way to ${selector}`);
  await page.keyboard.press(k);
  await page.waitForTimeout(160);
}
/** Type a value the keyboard way: Tab to each keypad key and press it (viaKeys), or the physical digit keys; then Done. */
async function typeKeys(page: Page, v: number, notes: string[], tag: string, viaKeys: boolean, k: "Enter" | " " = "Enter") {
  if (viaKeys) for (const d of valueText(v)) await key(page, sel("key", d), notes, tag, k);
  else await page.keyboard.type(valueText(v), { delay: 40 });
  await expect(page.getByTestId("oc-display")).toContainText(valueText(v));
  return key(page, '[data-testid="done"]', notes, tag, k);
}
async function rowKeys(page: Page, row: string, notes: string[], tag: string, k: "Enter" | " ") {
  if ((await page.getByTestId("oc-board").getAttribute("data-open")) === row) return;
  await key(page, sel("oc-row", row), notes, tag, k);
  await expect(page.getByTestId("oc-board")).toHaveAttribute("data-open", row);
}
async function solveKeys(page: Page, ex: Exercise, notes: string[], tag: string, k: "Enter" | " " = "Enter", viaKeys = false) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeKeys(page, a.value, notes, tag, viaKeys, k);
  if (a.kind === "choice") return key(page, sel("choice", a.correct), notes, tag, k);
  if (a.kind === "set") {
    for (const id of a.correct) if ((await page.locator(sel("oc-phrase", id)).getAttribute("aria-pressed")) !== "true") await key(page, sel("oc-phrase", id), notes, tag, k);
    return key(page, '[data-testid="done"]', notes, tag, k);
  }
  if (a.kind === "match") {
    for (const row of rowsOf(ex)) {
      await rowKeys(page, row, notes, tag, k);
      if ((await page.locator(sel("oc-rowopt", a.pairs[row]!)).getAttribute("aria-pressed")) !== "true") await key(page, sel("oc-rowopt", a.pairs[row]!), notes, tag, k);
    }
    return key(page, '[data-testid="done"]', notes, tag, k);
  }
}
async function missKeys(page: Page, ex: Exercise, n: 1 | 2, notes: string[], tag: string) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeKeys(page, a.value + (n === 1 ? 7 : 9), notes, tag, false);
  if (a.kind === "choice") {
    const free = await freeIds(page, "choice");
    return key(page, sel("choice", a.options.find((o) => o.id !== a.correct && free.includes(o.id))!.id), notes, tag);
  }
  if (a.kind === "set") {
    const free = await freeIds(page, "oc-phrase");
    await key(page, sel("oc-phrase", a.options.map((o) => o.id).find((id) => !a.correct.includes(id) && free.includes(id))!), notes, tag);
    return key(page, '[data-testid="done"]', notes, tag);
  }
  if (a.kind === "match") {
    for (const [i, row] of rowsOf(ex).entries()) {
      await rowKeys(page, row, notes, tag, "Enter");
      const free = await freeIds(page, "oc-rowopt");
      const want = i === 0 ? ROW_OPTS[row as Row].map((o) => `${row}.${o}`).find((id) => id !== a.pairs[row] && free.includes(id))! : a.pairs[row]!;
      if ((await page.locator(sel("oc-rowopt", want)).getAttribute("aria-pressed")) === "true") continue;
      await key(page, sel("oc-rowopt", want), notes, tag);
    }
    return key(page, '[data-testid="done"]', notes, tag);
  }
}
/** Tab all the way round: every stop visibly focused, no stop inert or hidden, and focus comes back (no trap). */
async function tabCycle(page: Page, notes: string[], tag: string) {
  const first = await focusDesc(page);
  const seq: string[] = [first];
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    const d = await focusDesc(page);
    const fs = await focusStyle(page);
    const inert = await page.evaluate(() => document.activeElement?.getAttribute("aria-disabled") === "true");
    if (d !== "body" && !fs.ok) notes.push(`${tag}: Tab stop ${d} has no visible focus (${fs.why})`);
    if (inert && !/done/.test(d)) notes.push(`${tag}: Tab stop ${d} is aria-disabled (a dead stop)`);
    seq.push(d);
    if (d === first) break;
  }
  if (seq.at(-1) !== first) notes.push(`${tag}: Tab never came back to ${first} (trap?): ${seq.join(" → ")}`);
  return seq;
}
const KB_CASES = ["interest-L0", "early-L1", "plans-L4", "bumpy-gap-L6", "frost-L7", "claim-L9", "flags-L10", "act-L10", "record-L5", "plan1-L0", "plan5-L10"].map(caseOf);
for (const [ci, list] of chunks(KB_CASES, 6).entries()) {
  test(`OCQA keyboard k${ci + 1}: ${list.map((c) => c.tag).join(", ")} (Tab/Enter only: start, tab cycle, first miss, model, right; Space on one)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(VP["1280x800"]!);
    const notes: string[] = [];
    const orders: Record<string, string[]> = {};
    for (const c of list) {
      const ex = await start(page, c, true);
      await page.waitForTimeout(600);
      // the board puts a keyboard user's focus on its first usable control
      const f0 = await focusDesc(page);
      if (!(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="oc-board"]')))) notes.push(`${c.tag}: on load focus is on ${f0}, not on the board`);
      orders[c.tag] = await tabCycle(page, notes, c.tag);
      await page.screenshot({ path: `${QA}/kbd-${c.tag}-start.png` });
      await missKeys(page, ex, 1, notes, `${c.tag} miss1`);
      await ready(page);
      await page.waitForTimeout(500);
      const f1 = await focusDesc(page);
      const f1bad = await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body || a.getAttribute("aria-disabled") === "true" || !!a.closest('[aria-hidden="true"]'); });
      if (f1bad) notes.push(`${c.tag}: after the first miss focus is on ${f1} (lost or disabled)`);
      await page.screenshot({ path: `${QA}/kbd-${c.tag}-after.png` });
      await missKeys(page, ex, 2, notes, `${c.tag} miss2`);
      await answering(page);
      await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 25_000 });
      await page.waitForTimeout(500);
      const fm = await focusDesc(page);
      await page.screenshot({ path: `${QA}/kbd-${c.tag}-model.png` });
      // the model is reachable and pressable by keyboard
      try {
        if (ex.answer.kind === "choice") await key(page, '[data-testid="choice"].is-model', notes, `${c.tag} model (focus was ${fm})`);
        else {
          if (ex.answer.kind === "set") for (const id of ex.answer.correct) if ((await page.locator(sel("oc-phrase", id)).getAttribute("aria-pressed")) !== "true") await key(page, sel("oc-phrase", id), notes, `${c.tag} model`);
          await key(page, '[data-testid="done"].is-model', notes, `${c.tag} model (focus was ${fm})`);
        }
      } catch (e) { notes.push(`${c.tag}: model unreachable by Tab: ${String(e).slice(0, 300)}`); }
      await nextExercise(page, ex.id);
      // the next item, solved right by keyboard (Space for the last case of the chunk; keypad keys by Tab on the first)
      if ((await screen(page).count()) && (await screen(page).getAttribute("data-phase")) !== null) {
        await ready(page);
        const nx = await current(page);
        try { await solveKeys(page, nx, notes, `${c.tag} next ${modeOf(nx)}`, c === list.at(-1) ? " " : "Enter", c === list[0]); await nextExercise(page, nx.id); } catch (e) { notes.push(`${c.tag} next ${modeOf(nx)}: not solvable by keyboard: ${String(e).slice(0, 300)}`); }
      }
    }
    if (errors.length) notes.push(...errors.map((e) => `console: ${e}`));
    writeFileSync(`${QA}/keyboard-k${ci + 1}.json`, JSON.stringify({ notes, orders }, null, 1));
    expect.soft(notes).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ live regions and the a11y tree */
const watchLive = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __live: { t: number; who: string; text: string }[] };
  w.__live = [];
  const seen = new WeakMap<Element, string>();
  const t0 = performance.now();
  const scan = () => {
    for (const r of Array.from(document.querySelectorAll<HTMLElement>('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"]'))) {
      const text = r.textContent?.trim() ?? "";
      if (seen.get(r) === text) continue;
      const had = seen.has(r);
      seen.set(r, text);
      if (!had && !text) continue;
      if (text) w.__live.push({ t: Math.round(performance.now() - t0), who: r.dataset.testid ?? `${r.parentElement?.className.split(" ")[0] ?? ""}>${r.className}`, text });
    }
  };
  scan();
  window.setInterval(scan, 40);
});
test("OCQA screen reader: every board's accessibility tree, and what the live regions announce (twice? empty?) for each action", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const notes: string[] = [];
  const logs: Record<string, unknown> = {};
  const trees: Record<string, string> = {};
  for (const c of CASES) {
    const ex = await start(page, c);
    trees[c.tag] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
    if (ex.answer.kind === "match") for (const row of rowsOf(ex).slice(1)) { await openRow(page, row); trees[`${c.tag} row ${row}`] = await page.getByTestId("oc-board").ariaSnapshot(); }
    if (!["interest-L0", "bumpy-gap-L6", "flags-L10", "act-L10", "plan5-L10", "plans-L4", "claim-L9"].includes(c.tag)) { await solveTap(page, ex); await nextExercise(page, ex.id); continue; }
    await watchLive(page);
    await missTap(page, ex, 1);
    await ready(page);
    trees[`${c.tag} after`] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
    await missTap(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    trees[`${c.tag} model`] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
    await finishModel(page, ex);
    await page.waitForTimeout(2500);
    const live = await page.evaluate(() => (window as unknown as { __live: { t: number; who: string; text: string }[] }).__live);
    logs[c.tag] = live;
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length && live[j]!.t - live[i]!.t < 1500; j++)
        if (live[i]!.who !== live[j]!.who && (live[i]!.text.includes(live[j]!.text) || live[j]!.text.includes(live[i]!.text))) notes.push(`${c.tag}: "${live[j]!.text.slice(0, 60)}" announced by ${live[i]!.who} and ${live[j]!.who}`);
    if (!live.some((x) => x.who === "live-caption" && isHintCaption(x.text))) notes.push(`${c.tag}: the first-miss hint never reached the caption live region`);
    await nextExercise(page, ex.id);
  }
  // tables and charts: real text alternatives in the tree
  const need: [string, RegExp][] = [["earlyMore-L1", /table/], ["bumpy-total-L6", /table/], ["frost-L7", /table/], ["plan1-L0", /Year-10 balances/], ["plan5-L10 row mix", /table/]];
  for (const [k, re] of need) if (trees[k] && !re.test(trees[k]!)) notes.push(`${k}: no ${re.source} in the accessibility tree`);
  writeFileSync(`${QA}/sr-live.json`, JSON.stringify({ notes, logs }, null, 1));
  writeFileSync(`${QA}/sr-trees.txt`, Object.entries(trees).map(([k, v]) => `### ${k}\n${v}`).join("\n\n"));
  expect.soft(notes).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ muted rounds: every caption on screen */
const watchCaptions = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __caps: { t: number; text: string; shown: string }[] };
  w.__caps = [];
  let last = "";
  const t0 = Date.now();
  window.setInterval(() => {
    const el = document.querySelector('[data-testid="live-caption"]');
    const text = el?.textContent?.trim() ?? "";
    if (text === last) return;
    last = text;
    if (!text) return;
    window.setTimeout(() => {
      const vis = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="speech-bubble"], .subtitle p, .helper-bubble, .prompt-caption, .speech-bubble, [data-testid="reward-caption"]')).find((e) => {
        if (e.closest(".sr-only") || e.textContent?.trim() !== text) return false;
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && r.bottom > 0 && r.top < innerHeight;
      });
      w.__caps.push({ t: Date.now() - t0, text, shown: vis ? `${vis.className.split(" ")[0]}` : el?.textContent?.trim() === text ? "NOT SHOWN" : "gone before 250 ms" });
    }, 250);
  }, 50);
});
async function playRoundTap(page: Page, shots: string) {
  for (let i = 0; i < BAND + 1; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page).catch(() => undefined);
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    await page.screenshot({ path: `${QA}/${shots}-${i}-${modeOf(ex)}.png` });
    await solveTap(page, ex);
    await nextExercise(page, ex.id);
  }
}
test("OCQA muted: a whole round from the story (level 0, tutorial) and a level-10 round; every caption is also on screen; nothing waits for sound", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  await watchCaptions(page);
  const notes: string[] = [];
  const all: Record<string, unknown> = {};
  for (const [lv, vp] of [[0, VP["390x844"]!], [10, VP["915x412"]!]] as const) {
    await page.setViewportSize(vp);
    await setState(page, lv);
    await page.goto("/play/orchard-of-choices");
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
    if (lv === 0) {
      // the story plays muted (every beat has a reading-time cap)
      await page.waitForTimeout(7000);
      await page.screenshot({ path: `${QA}/muted-L0-story.png` });
    }
    await press(page, '[data-testid="story-skip"]');
    await ready(page);
    if (lv === 0) {
      await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
      await page.screenshot({ path: `${QA}/muted-L0-tutorial.png` });
    }
    await playRoundTap(page, `muted-L${lv}`);
    await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `${QA}/muted-L${lv}-outro.png` });
    await press(page, '[data-testid="outro-skip"]').catch(() => undefined);
    await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${QA}/muted-L${lv}-reward.png` });
    const a = await auditPage(page, "reward-screen");
    if (a.bad.length) notes.push(...a.bad.map((b) => `L${lv} reward screen: ${b}`));
    const caps = await page.evaluate(() => (window as unknown as { __caps: { t: number; text: string; shown: string }[] }).__caps.splice(0));
    all[`L${lv}`] = caps;
    for (const c of caps) if (c.shown === "NOT SHOWN") notes.push(`L${lv}: caption only in the live region: "${c.text.slice(0, 70)}"`);
    if (await page.evaluate(() => !JSON.parse(localStorage.getItem("bz.v1")!).muted)) notes.push(`L${lv}: the round unmuted itself`);
  }
  if (errors.length) notes.push(...errors.map((e) => `console: ${e}`));
  writeFileSync(`${QA}/muted-captions.json`, JSON.stringify({ notes, captions: all }, null, 1));
  expect.soft(notes).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ reduced motion */
const motionAudit = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
  const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
  const kf = (a.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
  const moves = kf.some((k) => ["transform", "translate", "scale", "rotate", "left", "top", "offsetDistance", "boxShadow"].some((p) => p in k));
  const it = a.effect?.getComputedTiming().iterations;
  const name = (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "js";
  const who = t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}${t.closest(".oc-stage") ? " (board)" : t.closest('[data-testid="helper"]') ? " (helper)" : t.closest(".mascot-slot") ? " (mascot)" : t.closest(".story") ? " (story)" : ""}` : "?";
  return { who, name, infinite: it === Infinity, moves };
}).filter((x) => x.infinite || x.moves));
test("OCQA reduced motion: no looping or moving animation anywhere (board, Budge, helpers, background, story, outro, reward) in any state", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(VP["1280x800"]!);
  const found: Record<string, unknown[]> = {};
  for (const c of ["interest-L0", "early-L1", "bumpy-total-L6", "flags-L10", "act-L10", "plan5-L10", "claim-L9"].map(caseOf)) {
    const ex = await start(page, c);
    await page.waitForTimeout(400);
    found[`${c.tag} start`] = await motionAudit(page);
    await missTap(page, ex, 1);
    await page.getByTestId("helper").waitFor({ timeout: 20_000 }).catch(() => undefined);
    await page.waitForTimeout(500);
    found[`${c.tag} helper`] = await motionAudit(page);
    await ready(page);
    await page.waitForTimeout(300);
    found[`${c.tag} after`] = await motionAudit(page);
    await missTap(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(500);
    found[`${c.tag} model`] = await motionAudit(page);
    await page.screenshot({ path: `${QA}/rm-${c.tag}-model.png` });
    await finishModel(page, ex);
    await page.waitForTimeout(200);
    found[`${c.tag} reward`] = await motionAudit(page);
    await nextExercise(page, ex.id);
    if (c.mode === "plan") {
      await page.getByTestId("outro").waitFor({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(1500);
      found["outro"] = await motionAudit(page);
      await press(page, '[data-testid="outro-skip"]').catch(() => undefined);
      await page.getByTestId("achievement").waitFor({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
      found["achievement"] = await motionAudit(page);
      await page.screenshot({ path: `${QA}/rm-achievement.png` });
    }
  }
  await setState(page, 0);
  await page.goto("/play/orchard-of-choices");
  const begin = page.getByTestId("story-begin");
  await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
  if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(2500);
  found["story"] = await motionAudit(page);
  await page.screenshot({ path: `${QA}/rm-story.png` });
  writeFileSync(`${QA}/reduced-motion.json`, JSON.stringify(found, null, 1));
  const bad = Object.entries(found).flatMap(([k, v]) => (v as { who: string; name: string }[]).map((x) => `${k}: ${x.name} on ${x.who}`));
  expect.soft(bad).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ contrast from pixels */
const lum = ([r, g, b]: readonly number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
const ratio = (a: readonly number[], b: readonly number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
async function grab(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const buf = await page.screenshot({ clip, animations: "disabled" });
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  return { buf, px: (x: number, y: number) => { const i = (Math.min(info.height - 1, Math.max(0, Math.round(y))) * info.width + Math.min(info.width - 1, Math.max(0, Math.round(x)))) * info.channels; return [data[i]!, data[i + 1]!, data[i + 2]!] as const; }, w: info.width, h: info.height };
}
/** Text contrast: the text's own colour against the pixels under it with the text hidden (25th-percentile worst). */
/* builder fix (measurement artefacts, CI 61b2aae; ported from month-planner c0282c5; thresholds unchanged):
   - the idle hand (GameRunner, after 9 s without input) is decoration that can land over the board part-way through a
     long pass; it is hidden while a pass measures;
   - each reading is taken between two opaque grabs; if they differ (a model step lit, the next item arrived, a caption
     moved) the scene changed under the reading, so it is retried after 300 ms, up to 3 times; a reading that never holds
     still is reported, not dropped; text whose element left the page is not measured;
   - text that is visually hidden (clip rect(0 0 0 0) / a 1 px overflow-hidden box, the same as .sr-only) is skipped. */
const QA_SETTLE = '[data-testid="hand-pointer"] { visibility: hidden !important; }';
async function settleHand(page: Page, on: boolean) {
  await page.evaluate(([css, v]) => {
    let st = document.getElementById("qa-settle");
    if (v && !st) { st = document.createElement("style"); st.id = "qa-settle"; st.textContent = css as string; document.head.appendChild(st); }
    if (!v && st) st.remove();
  }, [QA_SETTLE, on] as const);
}
const sameShot = (a: { px: (x: number, y: number) => readonly number[]; w: number; h: number }, b: typeof a) => {
  if (a.w !== b.w || a.h !== b.h) return false;
  let diff = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (ratio(a.px(x, y), b.px(x, y)) > 1.2) diff++;
  return diff <= Math.max(2, a.w * a.h * 0.005);
};
async function textContrast(page: Page, tag: string, out: string[]) {
  await settleHand(page, true);
  await page.waitForTimeout(50);
  const items = await page.evaluate(() => {
    const clipped = (el: HTMLElement) => {
      for (let e: HTMLElement | null = el; e && !e.classList.contains("board") && !e.classList.contains("prompt-row"); e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.clip === "rect(0px, 0px, 0px, 0px)") return true;
        const b = e.getBoundingClientRect();
        if ((b.width <= 1 || b.height <= 1) && cs.overflow !== "visible") return true;
      }
      return false;
    };
    // builder fix (false positive): labels left by an earlier pass on this page (start, after) are cleared first, so a
    // stale data-qa-text on another element never takes the place of the text being measured (it was hiding the wrong
    // element and measuring the visible text against itself)
    for (const e of Array.from(document.querySelectorAll<HTMLElement>("[data-qa-text]"))) e.removeAttribute("data-qa-text");
    const res: { id: number; text: string; color: string; stroke: string; opacity: number; px: number; weight: number; r: { x: number; y: number; width: number; height: number } }[] = [];
    let k = 0;
    for (const root of Array.from(document.querySelectorAll(".board, .prompt-row"))) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement as HTMLElement | null;
        if (!el || !n.textContent?.trim() || el.closest(".sr-only") || el instanceof SVGElement || clipped(el)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const g = range.getBoundingClientRect();
        const r = new DOMRect(g.left + g.width * 0.12, g.top + g.height * 0.2, g.width * 0.76, g.height * 0.6);
        if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || Number(cs.opacity) === 0 || cs.clip === "rect(0px, 0px, 0px, 0px)" || el.closest('[style*="clip"]')) continue;
        let op = 1;
        for (let a: Element | null = el; a; a = a.parentElement) op *= Number(getComputedStyle(a).opacity);
        el.dataset.qaText = String(++k);
        const inactive = !!el.closest('[aria-disabled="true"]:not(.is-model):not(.is-right):not(.oc-key):not(.oc-check)') || !!el.closest(".oc-key[aria-disabled='true']");
        // builder fix (as the three-jars probe measures it): text drawn with a dark stroke (paint-order stroke, the shared
        // prompt) is separated from its background by the stroke, so the stroke colour is measured, and hidden with the fill
        const sw = (cs as unknown as { webkitTextStrokeWidth: string }).webkitTextStrokeWidth;
        const stroke = parseFloat(sw) >= 1 ? (cs as unknown as { webkitTextStrokeColor: string }).webkitTextStrokeColor : "";
        if (!inactive) res.push({ id: k, text: n.textContent.trim().slice(0, 30), color: cs.color, stroke, opacity: op, px: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), r: { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, innerWidth - Math.max(0, r.left)), height: Math.min(r.height, innerHeight - Math.max(0, r.top)) } });
      }
    }
    return res;
  });
  const setClear = (id: number, clear: boolean) => page.evaluate(([i, c]) => {
    const e = document.querySelector<HTMLElement>(`[data-qa-text="${i}"]`);
    if (!e) return false;
    for (const p of ["color", "-webkit-text-stroke-color", "text-shadow", "text-decoration-color"]) {
      if (c) e.style.setProperty(p, p === "text-shadow" ? "none" : "transparent", "important");
      else e.style.removeProperty(p);
    }
    return true;
  }, [id, clear] as const);
  for (const it of items) {
    if (it.r.width < 2 || it.r.height < 2) continue;
    const fg0 = (it.stroke || it.color).match(/\d+(\.\d+)?/g)!.map(Number);
    const alpha = (fg0[3] ?? 1) * it.opacity;
    const large = it.px >= 24 || (it.px >= 18.66 && it.weight >= 700);
    const need = large ? 3 : 4.5;
    let reading: number | null = null;
    let gone = false;
    for (let tryN = 0; tryN < 3; tryN++) {
      if (tryN > 0) await page.waitForTimeout(300);
      const before = await grab(page, it.r);
      if (!(await setClear(it.id, true))) { gone = true; break; } // the element left the page: its state has ended
      const g = await grab(page, it.r);
      await setClear(it.id, false);
      const after = await grab(page, it.r);
      if (!sameShot(before, after)) continue; // the scene changed during the reading
      const rs: number[] = [];
      for (let y = 1; y < g.h - 1; y += 2) for (let x = 1; x < g.w - 1; x += 2) {
        const bg = g.px(x, y);
        const fg = fg0.slice(0, 3).map((c, k) => c * alpha + bg[k]! * (1 - alpha));
        rs.push(ratio(fg, bg));
      }
      rs.sort((p, q) => p - q);
      reading = rs[Math.floor(rs.length * 0.25)] ?? 21;
      if (reading >= need) break;
    }
    if (reading === null && !gone) out.push(`${tag}: text "${it.text}" never held still for a reading (3 tries)`);
    else if (reading !== null && reading < need) out.push(`${tag}: text "${it.text}" ${reading.toFixed(2)}:1 (${it.px}px/${it.weight}${it.stroke ? ", stroke colour measured" : ""}, needs ${need})`);
  }
  await settleHand(page, false);
}
/** Focus ring: pixels that change between focused and not focused must reach 3:1 against the unfocused pixels. */
async function ringContrast(page: Page, selector: string, tag: string, out: string[]) {
  const stops = await tabTo(page, selector, 90);
  // builder fix (false positive, as pretend-shop 2cb065b / three-jars 0c0dedd): if focus was already on the target (left
  // there by the probe's own mouse press), no Tab was pressed and the browser shows no keyboard focus ring by design
  // (:focus-visible after pointer input). Arrive by keyboard instead: Shift+Tab, then Tab. The 3:1 threshold is unchanged.
  if (stops.length === 0) {
    await page.keyboard.press("Shift+Tab");
    await tabTo(page, selector, 90);
  }
  await settleHand(page, true);
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => { const b = document.activeElement!.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; });
  const pad = 10;
  const vs = page.viewportSize()!;
  const clip = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(r.width + pad * 2, vs.width - Math.max(0, r.x - pad)), height: Math.min(r.height + pad * 2, vs.height - Math.max(0, r.y - pad)) };
  const on = await grab(page, clip);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.waitForTimeout(150);
  const off = await grab(page, clip);
  let changed = 0, strong = 0;
  for (let y = 0; y < on.h; y++) for (let x = 0; x < on.w; x++) {
    const c = ratio(on.px(x, y), off.px(x, y));
    if (c > 1.2) { changed++; if (c >= 3) strong++; }
  }
  await settleHand(page, false);
  const perim = 2 * (r.width + r.height);
  await sharp(on.buf).toFile(`${QA}/focus-${tag}.png`);
  if (strong < perim * 2) out.push(`${tag}: focus ring on ${selector}: ${strong} px reach 3:1 (needs ≥ ${Math.round(perim * 2)}, 2 px × perimeter); ${changed} px change at all`);
  return { strong, changed, perim };
}
test("OCQA contrast: board and prompt text ≥ 4.5:1 (3:1 large) from pixels, and the focus ring ≥ 3:1 on every kind of control", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  await page.emulateMedia({ reducedMotion: "reduce" }); // still pixels
  const out: string[] = [];
  const rings: Record<string, unknown> = {};
  for (const vpn of ["1280x800", "390x844"]) {
    await page.setViewportSize(VP[vpn]!);
    for (const c of ["interest-L0", "early-L1", "plans-L4", "bumpy-total-L6", "frost-L7", "claim-L9", "flags-L10", "act-L10", "plan1-L0", "plan5-L10"].map(caseOf)) {
      const ex = await start(page, c, true);
      await page.waitForTimeout(400);
      await textContrast(page, `${vpn} ${c.tag} start`, out);
      const a = ex.answer;
      const sels = a.kind === "numeric" ? ['[data-testid="key"]', '[data-testid="replay"]'] : a.kind === "set" ? ['[data-testid="oc-phrase"]'] : a.kind === "match" ? ['[data-testid="oc-row"]', '[data-testid="oc-rowopt"]'] : ['[data-testid="choice"]'];
      for (const s of sels) rings[`${vpn} ${c.tag} ${s}`] = await ringContrast(page, s, `${vpn}-${c.tag}-${s.replace(/\W+/g, "")}`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      await missTap(page, ex, 1);
      await ready(page);
      await page.waitForTimeout(400);
      await textContrast(page, `${vpn} ${c.tag} after`, out);
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(500);
      await textContrast(page, `${vpn} ${c.tag} model`, out);
      const target = a.kind === "choice" ? '[data-testid="choice"].is-model' : a.kind === "set" ? ".oc-phrase.is-model" : '[data-testid="done"].is-model';
      rings[`${vpn} ${c.tag} model`] = await ringContrast(page, target, `${vpn}-${c.tag}-model`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      await finishModel(page, ex);
      await nextExercise(page, ex.id);
    }
  }
  writeFileSync(`${QA}/contrast.json`, JSON.stringify({ out, rings }, null, 1));
  expect.soft(out).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ story, tutorial, outro by keyboard */
test("OCQA story by keyboard: Start and Skip reachable by Tab, the tutorial playable by keyboard, the outro skip and the reward buttons reachable", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const notes: string[] = [];
  for (const vp of [VP["1280x800"]!, VP["863x360"]!, VP["360x780"]!]) {
    await page.setViewportSize(vp);
    await setState(page, 0);
    await page.goto("/play/orchard-of-choices");
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) {
      await page.keyboard.press("Tab");
      if (!(await begin.waitFor({ state: "detached", timeout: 5_000 }).then(() => true, () => false))) {
        await tabTo(page, '[data-testid="story-begin"]', 20).catch((e) => notes.push(`${vp.name}: story Start not reachable by Tab: ${String(e).slice(0, 200)}`));
        await page.keyboard.press("Enter");
      }
    }
    await page.getByTestId("story-skip").waitFor({ timeout: 10_000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${QA}/story-kbd-${vp.name}.png` });
    const a = await auditPage(page, "story");
    notes.push(...a.bad.map((b) => `${vp.name} story: ${b}`));
    try {
      await tabTo(page, '[data-testid="story-skip"]', 20);
      const fs = await focusStyle(page);
      if (!fs.ok) notes.push(`${vp.name}: story Skip focus not visible (${fs.why})`);
      await page.screenshot({ path: `${QA}/story-skip-focus-${vp.name}.png` });
      await page.keyboard.press("Enter");
    } catch (e) { notes.push(`${vp.name}: story Skip not reachable by Tab: ${String(e).slice(0, 200)}`); await press(page, '[data-testid="story-skip"]'); }
    await ready(page);
    const ex = await current(page);
    if (!ex.tutorial) notes.push(`${vp.name}: first item is not the tutorial`);
    if (!(await page.getByTestId("hand-pointer").waitFor({ timeout: 25_000 }).then(() => true, () => false))) notes.push(`${vp.name}: no tutorial hand`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${QA}/tutorial-${vp.name}.png` });
    const t = await auditPage(page, "tutorial");
    notes.push(...t.bad.map((b) => `${vp.name} tutorial: ${b}`));
    await solveKeys(page, ex, notes, `${vp.name} tutorial`, "Enter", true).catch((e) => notes.push(`${vp.name}: tutorial not playable by keyboard: ${String(e).slice(0, 200)}`));
    await nextExercise(page, ex.id);
    if (vp.name !== "1280x800") continue;
    for (let i = 1; i < BAND + 1; i++) {
      if ((await screen(page).count()) === 0) break;
      await ready(page).catch(() => undefined);
      if ((await screen(page).count()) === 0) break;
      const e2 = await current(page);
      await solveKeys(page, e2, notes, `round ${i} ${modeOf(e2)}`).catch((e) => notes.push(`round ${i}: ${String(e).slice(0, 200)}`));
      await nextExercise(page, e2.id);
    }
    await page.getByTestId("outro").waitFor({ timeout: 40_000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${QA}/outro-kbd.png` });
    try { await tabTo(page, '[data-testid="outro-skip"]', 20); await page.keyboard.press("Enter"); } catch (e) { notes.push(`outro Skip not reachable by Tab: ${String(e).slice(0, 200)}`); await press(page, '[data-testid="outro-skip"]').catch(() => undefined); }
    await page.getByTestId("achievement").waitFor({ timeout: 40_000 });
    await page.waitForTimeout(800);
    for (const s of ['[data-testid="play-again"]', '[data-testid="more-games"]']) {
      if (!(await page.locator(s).count())) continue;
      await tabTo(page, s, 30).catch((e) => notes.push(`reward: ${s} not reachable by Tab: ${String(e).slice(0, 160)}`));
      const fs = await focusStyle(page);
      if (!fs.ok) notes.push(`reward: ${s} focus not visible (${fs.why})`);
    }
    await page.screenshot({ path: `${QA}/reward-kbd.png` });
  }
  writeFileSync(`${QA}/story-keyboard.json`, JSON.stringify({ notes }, null, 1));
  expect.soft(notes).toEqual([]);
});

/* the row ids are checked against the generator once, so a renamed row fails loudly rather than skipping its card */
test("OCQA rows: the five-row plan has every row of the generator", () => {
  expect([...ROWS]).toEqual(["save", "bike", "mix", "storm", "offer"]);
});
