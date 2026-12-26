import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { monthPlanner } from "../src/games/month-planner/definition";
import { BAND, BANK_ITEMS, type BankScene, grossSlips, interestSlips, leftSlips, shortSlips, takehomeSlips, totalSlips } from "../src/games/month-planner/generator";
import { type Mode, fmt, modeOf, toCents } from "../src/games/month-planner/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Budge's Month Planner (ages 9–12). It shares no code with
 * month-planner.spec.ts. The layout sweep plays by tap only (never drag); the keyboard sweep uses REAL Tab / Enter /
 * Space only (no programmatic focus). For every inner game form, at the start, while the helper gives the first-miss
 * hint, after it, with the worked model and in the reward state, it audits: no page overflow; every control ≥ 44 px
 * (48 px noted), on screen, unclipped and uncovered (centre + four inner points); no two controls overlapping; text
 * ≥ 12 px, unclipped (the scene's rounded frame included), not overlapping other text; the live caption also shown on
 * screen; every interactive element a <button> with an aria-label and a data-testid; enabled controls in the Tab
 * order; the rule banner when a rule-breaking change was chosen; a miss never costs the month's ticks, the stars or
 * the level. Each state is measured with the app's fonts and again with CI's fallback (DejaVu Sans) forced. Also:
 * text and focus-ring contrast from pixels, reduced motion (getAnimations over the whole document), captions while
 * muted over whole rounds, double announcements across live regions, the keypad's Enter rule, and the story /
 * tutorial / outro by keyboard. Synthetic profile only. Desktop project only (viewports set explicitly). Findings are
 * written as JSON under reviewDir("month-planner-qa") and soft-asserted, so one run reports every defect.
 */
const QA = reviewDir("month-planner-qa");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/month-planner/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
const SEED = 7719;
/** CI renders with the fallback font (the self-hosted web fonts load late there); FONTCONFIG_FILE alone changes nothing. */
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const RULE_TEXT = "✗ That change breaks Budge's rule: savings stay saved.";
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
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-9-11", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "month-planner": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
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
  let round = buildRound(monthPlanner, { level, seed: s });
  for (let guard = 0; guard < 600 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(monthPlanner, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "month-planner", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/month-planner");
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
  if (id === "bu-tutorial-hours") return monthPlanner.exercises[0]!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(monthPlanner, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`exercise ${id} not in the rebuilt round`);
  return ex;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}
/** What a miss must never take away: the month's ticks, the stars, the level. */
const keep = (page: Page) => page.evaluate(() => ({
  month: document.querySelector('[data-testid="mp-board"]')?.getAttribute("data-stage") ?? "",
  stars: document.querySelector('[data-testid="stars"]')?.getAttribute("data-done") ?? document.querySelector('[data-testid="stars"]')?.textContent ?? "",
  level: document.querySelector('[data-testid="level"]')?.textContent ?? "",
}));

/* ------------------------------------------------------------------------------------------------ cases */
/** The typical keypad slips in dollars (mirrors hints.keypadSlips; hints.ts imports voice.json, which Node's loader refuses). */
function keypadSlips(ex: Exercise): { value: number; why: string }[] {
  const c = (xs: { value: number; why: string }[]) => xs.map((x) => ({ value: x.value / 100, why: x.why }));
  switch (modeOf(ex)) {
    case "gross": case "hours": return grossSlips({ h: P(ex, "h"), r: P(ex, "r") / 100 });
    case "takehome": return c(takehomeSlips({ g: P(ex, "g"), d: P(ex, "d") }));
    case "left": return c(leftSlips({ pay: P(ex, "pay"), s: P(ex, "s"), home: P(ex, "home"), food: P(ex, "food"), boat: P(ex, "boat") }));
    case "short": return c(shortSlips({ repair: P(ex, "rp"), em: P(ex, "em") }));
    case "interest": return c(interestSlips({ P: P(ex, "P"), r: P(ex, "r"), t: P(ex, "t") }));
    case "total": return c(totalSlips({ P: P(ex, "P"), r: P(ex, "r"), t: P(ex, "t") }));
    default: return [];
  }
}
const sceneOf = (e: Exercise): BankScene | "" => (modeOf(e) === "bank" ? BANK_ITEMS[P(e, "q")]?.scene ?? "" : "");
type Case = { tag: string; level: number; mode: Mode; want?: (e: Exercise) => boolean };
const CASES: Case[] = [
  { tag: "hours-L0", level: 0, mode: "hours" },
  { tag: "gross-L0-h10+", level: 0, mode: "gross", want: (e) => P(e, "h") >= 10 },
  { tag: "takehome-L1", level: 1, mode: "takehome" },
  { tag: "enough-L0", level: 0, mode: "enough" },
  { tag: "fits-L2", level: 2, mode: "fits" },
  { tag: "fix-L2-more", level: 2, mode: "fix" },
  { tag: "left-L3", level: 3, mode: "left" },
  { tag: "fits-L3-save", level: 3, mode: "fits" },
  { tag: "leftover-L3", level: 3, mode: "leftover" },
  { tag: "unit2-L4", level: 4, mode: "unit" },
  { tag: "fix-L4-once", level: 4, mode: "fix", want: (e) => P(e, "once") > 0 },
  { tag: "sale-L5", level: 5, mode: "sale" },
  { tag: "fund-L6", level: 6, mode: "fund" },
  { tag: "short-L6", level: 6, mode: "short" },
  { tag: "surprise-L6", level: 6, mode: "surprise" },
  { tag: "oppcost-L7", level: 7, mode: "oppcost" },
  { tag: "unit3-L7", level: 7, mode: "unit" },
  { tag: "interest10-L8", level: 8, mode: "interest", want: (e) => P(e, "r") === 10 },
  { tag: "total-L8", level: 8, mode: "total" },
  { tag: "payer-L8", level: 8, mode: "payer" },
  { tag: "interest-L9-t4", level: 9, mode: "interest", want: (e) => P(e, "t") === 4 },
  { tag: "bank-L9-accounts", level: 9, mode: "bank", want: (e) => sceneOf(e) === "accounts" },
  { tag: "bank-L9-jarbank", level: 9, mode: "bank", want: (e) => sceneOf(e) === "jarbank" },
  { tag: "where-L9", level: 9, mode: "where" },
];
const chunks = <T,>(xs: readonly T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const caseOf = (tag: string) => CASES.find((c) => c.tag === tag)!;
const start = (page: Page, c: Case, viaKeyboard = false) => startAt(page, c.level, c.mode, c.want, 2, viaKeyboard);

/* ------------------------------------------------------------------------------------------------ answers by tap (never drag) */
const typed = (dollars: number) => String(Math.round(dollars * 100) / 100);
async function typeTap(page: Page, dollars: number) {
  for (const d of typed(dollars)) await press(page, sel("key", d));
  await expect(page.getByTestId("mp-display")).toContainText(typed(dollars));
  await press(page, '[data-testid="done"]');
}
/** The wrong answer for miss n: a diagnosed slip first (so the first-miss hint is a named misconception), then an
 *  undiagnosed one; for the calendar finales the rule-breaking change first (so the rule banner shows). */
function wrongFor(ex: Exercise, n: 1 | 2, free: string[]): number | string {
  const a = ex.answer;
  if (a.kind === "numeric") {
    const slips = keypadSlips(ex).filter((s) => toCents(s.value) !== toCents(a.value) && s.value > 0);
    return n === 1 && slips[0] ? slips[0].value : a.value + 7;
  }
  if (a.kind !== "choice") throw new Error(`answer kind ${a.kind}`);
  const m = modeOf(ex);
  const wrongs = a.options.map((o) => o.id).filter((id) => id !== a.correct && free.includes(id));
  const prefer = n === 1 ? (m === "fix" ? "other" : m === "surprise" ? "save" : "") : "";
  return wrongs.includes(prefer) ? prefer : wrongs[0]!;
}
const freeOptions = (page: Page) => page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
async function missTap(page: Page, ex: Exercise, n: 1 | 2) {
  const w = wrongFor(ex, n, ex.answer.kind === "choice" ? await freeOptions(page) : []);
  if (typeof w === "number") return typeTap(page, w);
  return press(page, sel("choice", w));
}
async function finishModel(page: Page, ex: Exercise) {
  if (ex.answer.kind === "numeric") {
    await expect(page.getByTestId("done")).toHaveClass(/is-model/, { timeout: 25_000 });
    return press(page, '[data-testid="done"]');
  }
  await expect(page.locator('[data-testid="choice"].is-model')).toHaveCount(1, { timeout: 25_000 });
  return press(page, '[data-testid="choice"].is-model');
}
async function solveTap(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeTap(page, a.value);
  if (a.kind === "choice") return press(page, sel("choice", a.correct));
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
    // visually hidden (sr-only, or the clip pattern the board uses for its screen-reader-only copies)
    const hiddenCopy = (e: Element) => {
      for (let a: Element | null = e; a; a = a.parentElement) {
        if (a.classList?.contains("sr-only")) return true;
        const cs = getComputedStyle(a);
        if (cs.position === "absolute" && (cs.clip === "rect(0px, 0px, 0px, 0px)" || cs.clipPath === "inset(50%)") && parseFloat(cs.width) <= 1) return true;
      }
      return false;
    };
    const shownEl = (e: Element) => {
      if (hiddenCopy(e)) return false;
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
      else if (Math.min(r.width, r.height) < 47.5 && e.closest(".board")) info.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< 48 aim)`);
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
    type Lab = { t: string; r: DOMRect; el: Element; lines: DOMRect[] };
    const labels: Lab[] = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const txt = n.textContent?.trim();
      if (!el || !txt || !shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
      let px = parseFloat(cs.fontSize);
      if (el instanceof SVGElement) { const m = (el as unknown as SVGGraphicsElement).getScreenCTM?.(); px *= m ? Math.hypot(m.a, m.b) : 1; }
      else { const z = parseFloat(getComputedStyle(el.closest(".mp-sheet") ?? el).zoom || "1"); if (el.closest(".mp-sheet") && z > 1) px *= z; }
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
      if (px < 11.95) bad.push(`text "${txt.slice(0, 30)}" at ${px.toFixed(1)} px (< 12) in ${desc(el)}`);
      if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1 || r.left < -1) bad.push(`text "${txt.slice(0, 30)}" off screen`);
      const clip = el instanceof SVGElement ? null : clipOf(el, r);
      if (clip) bad.push(`text "${txt.slice(0, 30)}" clipped by ${clip}`);
      labels.push({ t: txt, r, el, lines: Array.from(range.getClientRects()).filter((q) => q.width > 0.5) });
    }
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const A = labels[i]!, B = labels[j]!;
        if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
        // line boxes, not the whole range: a phrase wrapping over two lines has a bounding box over its neighbours
        let ox = 0, oy = 0, at: DOMRect | null = null;
        for (const a of A.lines) for (const b of B.lines) {
          const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (x > 3 && y > 3 && x * y > ox * oy) { ox = x; oy = y; at = new DOMRect(Math.max(a.left, b.left), Math.max(a.top, b.top), x, y); }
        }
        if (at) {
          const top = document.elementFromPoint(at.left + ox / 2, at.top + oy / 2);
          const bubble = !!(A.el.closest(".helper, .speech-bubble") || B.el.closest(".helper, .speech-bubble"));
          (bubble ? info : bad).push(`text "${A.t.slice(0, 20)}" (${desc(A.el)}) overlaps "${B.t.slice(0, 20)}" (${desc(B.el)}) by ${Math.round(ox)}x${Math.round(oy)} px; on top: ${top ? desc(top) : "?"}`);
        }
      }
    // 5. boxes whose content must fit (cards, tables, the calendar, options, the prompt)
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".prompt-text, .prompt-caption, .helper-bubble, .level-chip, .mp-opt, .mp-key, .mp-week, .mp-table, .mp-cal, .mp-panel, .mp-scene, .mp-sheet, .mp-model, .mp-rulebanner, .mp-note, .mp-badge, .mp-tab"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": content taller than its box`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": content wider than its box`);
      if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) bad.push(`${desc(el)} truncated with an ellipsis`);
      const r = el.getBoundingClientRect();
      const c = clipOf(el, r);
      if (c && !el.classList.contains("mp-sheet")) bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}" clipped by ${c}`);
    }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".mp-tab-sub"))) if (shownEl(el) && el.scrollWidth > el.clientWidth + 1) bad.push(`tab subtitle "${el.textContent}" truncated with an ellipsis`);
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
    // 7. model state: exactly one glowing control, labelled "(worked answer)"
    const model = Array.from(document.querySelectorAll<HTMLElement>("button.is-model")).filter(shownEl);
    if (state === "model") {
      if (model.length !== 1) bad.push(`model state: ${model.length} glowing controls`);
      for (const m of model) if (!/\(worked answer\)/.test(m.getAttribute("aria-label") ?? "")) bad.push(`model state: ${desc(m)} label lacks "(worked answer)"`);
      const live = Array.from(document.querySelectorAll<HTMLElement>(".board button")).filter((e) => shownEl(e) && e.tabIndex >= 0 && e.getAttribute("aria-disabled") !== "true");
      const notModel = live.filter((e) => !e.classList.contains("is-model"));
      if (notModel.length) info.push(`model state: other pressable controls: ${notModel.map(desc).join(", ")}`);
    }
    // 8. scene parts wholly inside the scene's frame
    for (const sc of Array.from(document.querySelectorAll<HTMLElement>(".mp-scene"))) {
      const sr = sc.getBoundingClientRect();
      for (const t of Array.from(sc.querySelectorAll<HTMLElement>(".mp-table, .mp-cal, .mp-envs, .mp-hours, .mp-things, .mp-note, .mp-bars, .mp-paybar, .mp-rules, .mp-repair, .mp-rulebanner, .mp-endnote, .mp-split, .mp-bill, .mp-bank-row"))) {
        if (!shownEl(t)) continue;
        const r = t.getBoundingClientRect();
        if (r.top < sr.top - 1 || r.bottom > sr.bottom + 1 || r.left < sr.left - 1 || r.right > sr.right + 1) bad.push(`${t.className.split(" ").slice(0, 2).join(".")}: cut off by the scene frame (${Math.round(r.top - sr.top)},${Math.round(sr.bottom - r.bottom)},${Math.round(r.left - sr.left)},${Math.round(sr.right - r.right)})`);
      }
    }
    // 9. the rule banner, when present, reads in full and is on screen
    const rb = document.querySelector<HTMLElement>('[data-testid="mp-rulebanner"]');
    const rule = rb ? { shown: shownEl(rb), text: rb.textContent?.trim() ?? "" } : null;
    return { bad, info, cap, capShown, model: model.map(desc), rule };
  }, state);

/* ------------------------------------------------------------------------------------------------ the layout sweep */
type Out = Record<string, { bad: string[]; info: string[] }>;
const layoutChunks = chunks(CASES, 8);
for (const vp of VIEWPORTS) {
  layoutChunks.forEach((list, ci) => {
    test(`MPQA layout ${vp.name} c${ci + 1}: ${list.map((c) => c.tag).join(", ")} (start, helper, after miss, model, reward; app fonts and DejaVu; tap only)`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(1_800_000);
      const errors = collectErrors(page);
      await page.setViewportSize(vp);
      const out: Out = {};
      const misc: string[] = [];
      const check = async (key: string, shot: string, state: string) => {
        const a = await auditPage(page, state);
        if (a.bad.length || a.info.length) out[key] = { bad: a.bad, info: a.info };
        await page.screenshot({ path: `${QA}/layout-${vp.name}-${shot}.png` });
        const tag = await page.addStyleTag({ content: CI_FONT });
        await page.waitForTimeout(250);
        const b = await auditPage(page, state);
        if (b.bad.length || b.info.length) out[`${key} [DejaVu]`] = { bad: b.bad, info: b.info };
        await page.screenshot({ path: `${QA}/layout-${vp.name}-${shot}-dejavu.png` });
        await tag.evaluate((e) => (e as Element).remove());
        return a;
      };
      for (const c of list) {
        let ex: Exercise;
        try { ex = await start(page, c); } catch (e) { misc.push(`${c.tag}: could not start: ${String(e).slice(0, 200)}`); continue; }
        await page.waitForTimeout(600);
        await helperGone(page);
        await check(`${c.tag} start`, `${c.tag}-start`, "start");
        const before = await keep(page);
        // first miss: the diagnosed hint
        await missTap(page, ex, 1);
        const helper = await page.getByTestId("helper").waitFor({ timeout: 20_000 }).then(() => true, () => false);
        if (!helper) misc.push(`${c.tag}: no helper after the first miss`);
        await page.waitForTimeout(700);
        const capNow = (await page.getByTestId("live-caption").textContent())?.trim() ?? "";
        const isHint = Object.entries(LINES).some(([k, l]) => /^bu\.(hint|retry|help)/.test(k) && l.text.split(/\{[a-z]+\}/).every((p) => capNow.includes(p.trim())));
        if (!isHint) misc.push(`${c.tag}: first-miss caption is not a bu.hint/help line: "${capNow}"`);
        await check(`${c.tag} helper`, `${c.tag}-helper`, "helper");
        await ready(page);
        await page.waitForTimeout(1200);
        const af = await check(`${c.tag} after`, `${c.tag}-after`, "after");
        const after1 = await keep(page);
        if (JSON.stringify(after1) !== JSON.stringify(before)) misc.push(`${c.tag}: first miss changed month/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after1)}`);
        // what the first miss must show on the board
        if (ex.answer.kind === "choice") {
          const outs = await page.locator('[data-testid="choice"].is-out').count();
          const outTab = await page.locator('[data-testid="choice"].is-out:not([tabindex="-1"])').count();
          const outLabel = await page.locator('[data-testid="choice"].is-out').first().getAttribute("aria-label").catch(() => "");
          if (outs !== 1 || outTab || !/not this one/.test(outLabel ?? "")) misc.push(`${c.tag}: after the first miss ${outs} ruled-out option(s), ${outTab} still in the Tab order, label "${outLabel}"`);
        } else {
          const disp = (await page.getByTestId("mp-display").textContent())?.trim() ?? "";
          if (!/–/.test(disp)) misc.push(`${c.tag}: after the first miss the keypad display is "${disp}", not cleared`);
        }
        const methodVisible = await page.getByTestId("mp-method").evaluate((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).display !== "none"; }).catch(() => false);
        const methodText = (await page.getByTestId("mp-method").textContent().catch(() => "")) ?? "";
        if (!methodText) misc.push(`${c.tag}: no method card in the DOM after the first miss`);
        if (!methodVisible) misc.push(`INFO ${c.tag}: method card visually hidden after the first miss (caption now: "${((await page.getByTestId("live-caption").textContent()) ?? "").trim().slice(0, 60)}")`);
        if ((c.mode === "fix" && P(ex, "l2") === 0) || c.mode === "surprise") {
          if (!af.rule) misc.push(`${c.tag}: no rule banner after choosing the rule-breaking change`);
          else {
            if (!af.rule.shown) misc.push(`${c.tag}: rule banner not visible`);
            if (af.rule.text !== RULE_TEXT) misc.push(`${c.tag}: rule banner reads "${af.rule.text}"`);
            const walked = await page.locator('[data-testid="mp-calendar"] [data-state="ok"]').count();
            if (walked) misc.push(`${c.tag}: rule-breaking change walked on the calendar (${walked} ✓ weeks)`);
          }
        }
        // second miss: the worked model
        await missTap(page, ex, 2);
        await answering(page);
        await expect(page.locator("button.is-model:visible").first()).toBeVisible({ timeout: 25_000 });
        await page.waitForTimeout(1500);
        await check(`${c.tag} model`, `${c.tag}-model`, "model");
        const after2 = await keep(page);
        if (JSON.stringify(after2) !== JSON.stringify(before)) misc.push(`${c.tag}: second miss changed month/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after2)}`);
        // finishing the model: the reward state
        await finishModel(page, ex);
        await page.waitForTimeout(350);
        if ((await screen(page).count()) && (await page.getByTestId("mp-board").count())) {
          await check(`${c.tag} reward`, `${c.tag}-reward`, "reward");
          const won = await keep(page);
          if (won.month !== "" && Number(won.month) < Number(before.month)) misc.push(`${c.tag}: the month went down after the model (${before.month} → ${won.month})`);
        }
        await nextExercise(page, ex.id);
      }
      if (errors.length) misc.push(...errors.map((e) => `console: ${e}`));
      writeFileSync(`${QA}/layout-${vp.name}-c${ci + 1}.json`, JSON.stringify({ out, misc }, null, 1));
      const bad = Object.entries(out).flatMap(([k, v]) => v.bad.map((b) => `${k}: ${b}`));
      expect.soft(misc.filter((m) => !m.startsWith("INFO")), "board behaviour").toEqual([]);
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
async function tabTo(page: Page, selector: string, max = 80, back = false): Promise<string[]> {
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
  // the nearer direction (keypad keys sit before Done)
  const back = await page.evaluate((s) => {
    const a = document.activeElement, t = document.querySelector(s);
    return !!a && !!t && a !== document.body && !!(t.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
  }, selector);
  const stops = await tabTo(page, selector, 80, back);
  const fs = await focusStyle(page);
  if (!fs.ok) notes.push(`${tag}: focus on ${await focusDesc(page)} not visible (${fs.why})`);
  for (let i = 1; i < stops.length; i++) if (stops[i] === "body" && stops[i - 1] === "body") notes.push(`${tag}: Tab stuck on <body> on the way to ${selector}`);
  await page.keyboard.press(k);
  await page.waitForTimeout(140);
}
/** Type on the keypad by Tab + Enter (or Space) on each key, checking Enter never submits; then Done. */
async function typeKeys(page: Page, dollars: number, notes: string[], tag: string, k: "Enter" | " " = "Enter") {
  for (const d of typed(dollars)) {
    await key(page, sel("key", d), notes, tag, k);
    const ph = await screen(page).getAttribute("data-phase");
    if (ph !== "answering") notes.push(`${tag}: ${k === " " ? "Space" : "Enter"} on keypad key ${d} left the answering phase (${ph}): it submitted`);
  }
  const disp = (await page.getByTestId("mp-display").textContent())?.trim() ?? "";
  if (!disp.includes(typed(dollars))) notes.push(`${tag}: after typing ${typed(dollars)} by keyboard the display reads "${disp}"`);
  await key(page, '[data-testid="done"]', notes, tag, k);
}
async function solveKeys(page: Page, ex: Exercise, notes: string[], tag: string, k: "Enter" | " " = "Enter") {
  const a = ex.answer;
  if (a.kind === "numeric") return typeKeys(page, a.value, notes, tag, k);
  if (a.kind === "choice") return key(page, sel("choice", a.correct), notes, tag, k);
}
async function missKeys(page: Page, ex: Exercise, n: 1 | 2, notes: string[], tag: string) {
  const w = wrongFor(ex, n, ex.answer.kind === "choice" ? await freeOptions(page) : []);
  if (typeof w === "number") return typeKeys(page, w, notes, tag);
  return key(page, sel("choice", w), notes, tag);
}
async function tabCycle(page: Page, notes: string[], tag: string) {
  const first = await focusDesc(page);
  const seq: string[] = [first];
  for (let i = 0; i < 70; i++) {
    await page.keyboard.press("Tab");
    const d = await focusDesc(page);
    const fs = await focusStyle(page);
    const inert = await page.evaluate(() => document.activeElement?.getAttribute("aria-disabled") === "true");
    if (d !== "body" && !fs.ok) notes.push(`${tag}: Tab stop ${d} has no visible focus (${fs.why})`);
    if (inert) notes.push(`${tag}: Tab stop ${d} is aria-disabled (a dead stop)`);
    seq.push(d);
    if (d === first) break;
  }
  if (seq.at(-1) !== first) notes.push(`${tag}: Tab never came back to ${first} (trap?): ${seq.join(" → ")}`);
  return seq;
}
for (const [ci, list] of chunks(CASES, 8).entries()) {
  test(`MPQA keyboard k${ci + 1}: ${list.map((c) => c.tag).join(", ")} (Tab/Enter only: start focus, tab cycle, first miss, model, next item; Space on one)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_800_000);
    const errors = collectErrors(page);
    await page.setViewportSize(VP["1280x800"]!);
    const notes: string[] = [];
    const orders: Record<string, string[]> = {};
    for (const c of list) {
      let ex: Exercise;
      try { ex = await start(page, c, true); } catch (e) { notes.push(`${c.tag}: could not start by keyboard: ${String(e).slice(0, 200)}`); continue; }
      await page.waitForTimeout(500);
      const f0 = await focusDesc(page);
      const firstCtl = ex.answer.kind === "numeric" ? /\[key=1\]/ : /\[choice=/;
      if (!firstCtl.test(f0)) notes.push(`${c.tag}: on load focus is on ${f0}, not the board's first control (${firstCtl.source})`);
      orders[c.tag] = await tabCycle(page, notes, c.tag);
      await page.screenshot({ path: `${QA}/kbd-${c.tag}-start.png` });
      try {
        await missKeys(page, ex, 1, notes, `${c.tag} miss1`);
        await ready(page);
        await page.waitForTimeout(400);
        const f1 = await focusDesc(page);
        const want1 = ex.answer.kind === "numeric" ? /\[done\]/ : /\[choice=/;
        if (!want1.test(f1) || /is-out/.test(await page.evaluate(() => document.activeElement?.className ?? ""))) notes.push(`${c.tag}: after the first miss focus is on ${f1}`);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-after.png` });
        await missKeys(page, ex, 2, notes, `${c.tag} miss2`);
        await answering(page);
        await expect(page.locator("button.is-model:visible").first()).toBeVisible({ timeout: 25_000 });
        await page.waitForTimeout(500);
        const fm = await focusDesc(page);
        const onModel = await page.evaluate(() => !!document.activeElement?.classList.contains("is-model"));
        if (!onModel) notes.push(`${c.tag}: with the model showing, focus is on ${fm}, not the glowing control`);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-model.png` });
        const target = ex.answer.kind === "numeric" ? '[data-testid="done"].is-model' : '[data-testid="choice"].is-model';
        await key(page, target, notes, `${c.tag} model (focus was ${fm})`);
      } catch (e) { notes.push(`${c.tag}: miss/model by keyboard failed: ${String(e).slice(0, 300)}`); }
      await nextExercise(page, ex.id).catch(() => undefined);
      // the next item, solved right by keyboard (Space for the last case of the chunk: Space must work like Enter)
      if ((await screen(page).count()) && (await screen(page).getAttribute("data-phase")) !== null && (await page.getByTestId("mp-board").count())) {
        await ready(page).catch(() => undefined);
        const nx = await current(page).catch(() => null);
        if (nx) try { await solveKeys(page, nx, notes, `${c.tag} next ${modeOf(nx)}`, c === list.at(-1) ? " " : "Enter"); await nextExercise(page, nx.id); } catch (e) { notes.push(`${c.tag} next ${modeOf(nx)}: not solvable by keyboard: ${String(e).slice(0, 300)}`); }
      }
    }
    if (errors.length) notes.push(...errors.map((e) => `console: ${e}`));
    writeFileSync(`${QA}/keyboard-k${ci + 1}.json`, JSON.stringify({ notes, orders }, null, 1));
    expect.soft(notes).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ the keypad's keyboard rules */
test("MPQA keypad: Enter / Space on a focused key types (never submits); physical digits, '.', ',' and Backspace edit; Enter with nothing focused submits; nothing typed submits nothing", async ({ page }) => {
  desktopOnly();
  test.setTimeout(300_000);
  const notes: string[] = [];
  const ex = await start(page, caseOf("gross-L0-h10+"), true);
  const disp = async () => ((await page.getByTestId("mp-display").textContent()) ?? "").trim();
  // Done with nothing typed: nothing happens (no miss is counted)
  await key(page, '[data-testid="done"]', notes, "empty Done");
  await page.waitForTimeout(400);
  if ((await screen(page).getAttribute("data-phase")) !== "answering") notes.push("Done with nothing typed changed the phase");
  if ((await page.getByTestId("mp-method").count()) > 0) notes.push("Done with nothing typed counted a miss (method card shown)");
  // Enter on a focused key, twice
  await key(page, sel("key", "4"), notes, "enter");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  if ((await screen(page).getAttribute("data-phase")) !== "answering") notes.push("Enter on a focused key submitted");
  if (!(await disp()).includes("44")) notes.push(`Enter twice on key 4: display "${await disp()}"`);
  // Space on a focused key
  await page.keyboard.press(" ");
  await page.waitForTimeout(200);
  if (!(await disp()).includes("444")) notes.push(`Space on key 4: display "${await disp()}"`);
  // physical keys
  for (let i = 0; i < 6; i++) await page.keyboard.press("Backspace");
  await page.keyboard.type("0,5");
  await page.waitForTimeout(200);
  const cents = await page.getByTestId("mp-cents").textContent().catch(() => null);
  if (cents?.trim() !== "= 50¢") notes.push(`typed "0,5": cents helper "${cents}"`);
  for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
  // the display announces what was typed (live region): read its accessible name and text
  const live = await page.getByTestId("mp-display").evaluate((e) => ({ live: e.getAttribute("aria-live"), role: e.getAttribute("role"), label: e.getAttribute("aria-label"), text: e.textContent }));
  if (!live.role) notes.push(`INFO the display is a role-less div with aria-label "${live.label}" (aria-label is not exposed on a generic element; screen readers hear its text "${live.text}")`);
  // Enter with focus on the page (no button) submits the entry
  if (ex.answer.kind !== "numeric") throw new Error("numeric");
  await page.keyboard.type(typed(ex.answer.value));
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Enter");
  await nextExercise(page, ex.id).catch(() => notes.push("Enter with no button focused did not submit the typed answer"));
  writeFileSync(`${QA}/keypad.json`, JSON.stringify({ notes, live }, null, 1));
  expect.soft(notes.filter((n) => !n.startsWith("INFO"))).toEqual([]);
});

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
test("MPQA screen reader: every board's accessibility tree (start and model), the text alternative never gives the answer, and what the live regions announce (twice? empty?)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_500_000);
  const notes: string[] = [];
  const logs: Record<string, unknown> = {};
  const trees: Record<string, string> = {};
  for (const c of CASES) {
    const ex = await start(page, c);
    const a11y = ((await page.getByTestId("mp-a11y").textContent()) ?? "").trim();
    if (!a11y) notes.push(`${c.tag}: empty text alternative`);
    if (ex.answer.kind === "numeric" && a11y.includes(fmt(toCents(ex.answer.value)))) notes.push(`${c.tag}: text alternative contains the answer ${fmt(toCents(ex.answer.value))}: "${a11y}"`);
    trees[c.tag] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
    // tables have header cells; the calendar is a named list
    const t = await page.evaluate(() => ({
      tables: Array.from(document.querySelectorAll('[data-testid="mp-board"] table')).map((x) => ({ th: x.querySelectorAll("th").length, cap: !!x.querySelector("caption")?.textContent?.trim() })),
      cal: (() => { const l = document.querySelector('[data-testid="mp-calendar"]'); return l ? { tag: l.tagName, label: l.getAttribute("aria-label"), items: l.querySelectorAll("li").length } : null; })(),
    }));
    for (const [i, x] of t.tables.entries()) if (!x.th || !x.cap) notes.push(`${c.tag}: table ${i} has ${x.th} header cells, caption ${x.cap}`);
    if (t.cal && (t.cal.tag !== "OL" || !t.cal.label || t.cal.items !== 4)) notes.push(`${c.tag}: calendar ${JSON.stringify(t.cal)}`);
    await watchLive(page);
    if (ex.answer.kind === "numeric") { await press(page, sel("key", "1")); await press(page, sel("key", "back")); }
    await missTap(page, ex, 1);
    await ready(page);
    await missTap(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(800);
    trees[`${c.tag} model`] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
    // the worked steps are reachable by a screen reader (not aria-hidden) once the model is complete
    const steps = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="model-steps"] li')).map((l) => l.closest('[aria-hidden="true"]') ? "hidden" : "ok"));
    if (steps.includes("hidden")) notes.push(`INFO ${c.tag}: worked steps still aria-hidden 800 ms into the model: ${steps.join(",")}`);
    await finishModel(page, ex);
    await page.waitForTimeout(2500);
    const live = await page.evaluate(() => (window as unknown as { __live: { t: number; who: string; text: string }[] }).__live);
    logs[c.tag] = live;
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length && live[j]!.t - live[i]!.t < 1500; j++)
        if (live[i]!.who !== live[j]!.who && (live[i]!.text.includes(live[j]!.text) || live[j]!.text.includes(live[i]!.text))) notes.push(`${c.tag}: "${live[j]!.text.slice(0, 60)}" announced by ${live[i]!.who} and ${live[j]!.who}`);
    await nextExercise(page, ex.id);
  }
  writeFileSync(`${QA}/sr-live.json`, JSON.stringify({ notes, logs }, null, 1));
  writeFileSync(`${QA}/sr-trees.txt`, Object.entries(trees).map(([k, v]) => `### ${k}\n${v}`).join("\n\n"));
  expect.soft(notes.filter((n) => !n.startsWith("INFO"))).toEqual([]);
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
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      });
      w.__caps.push({ t: Date.now() - t0, text, shown: vis ? `${vis.className.split(" ")[0]}` : el?.textContent?.trim() === text ? "NOT SHOWN" : "gone before 250 ms" });
    }, 250);
  }, 50);
});
async function playRoundTap(page: Page, shots: string, missEvery = 0) {
  for (let i = 0; i < BAND + 1; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page).catch(() => undefined);
    if ((await screen(page).count()) === 0 || !(await page.getByTestId("mp-board").count())) break;
    const ex = await current(page);
    await page.screenshot({ path: `${QA}/${shots}-${i}-${modeOf(ex)}.png` });
    if (missEvery && i % missEvery === 1) { await missTap(page, ex, 1); await ready(page); }
    await solveTap(page, ex);
    await nextExercise(page, ex.id);
  }
}
test("MPQA muted: a whole round from the story (level 0, tutorial) and a level-8 round with misses; every caption (story, between lines, hints, praise, outro) is also on screen; nothing waits for sound", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  const errors = collectErrors(page);
  await watchCaptions(page);
  const notes: string[] = [];
  const all: Record<string, unknown> = {};
  for (const [lv, vp] of [[0, VP["390x844"]!], [8, VP["863x360"]!]] as const) {
    await page.setViewportSize(vp);
    await setState(page, lv);
    await page.goto("/play/month-planner");
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
    if (lv === 0) {
      await page.waitForTimeout(9000); // the intro plays through its beats muted (each has a time cap)
      await page.screenshot({ path: `${QA}/muted-L0-story.png` });
    }
    await press(page, '[data-testid="story-skip"]').catch(() => undefined);
    await ready(page);
    if (lv === 0) {
      if (!(await page.getByTestId("hand-pointer").waitFor({ timeout: 25_000 }).then(() => true, () => false))) notes.push("L0: no tutorial hand");
      await page.screenshot({ path: `${QA}/muted-L0-tutorial.png` });
    }
    await playRoundTap(page, `muted-L${lv}`, lv === 8 ? 2 : 0);
    if (!(await page.getByTestId("outro").waitFor({ timeout: 40_000 }).then(() => true, () => false))) notes.push(`L${lv}: no outro`);
    await page.waitForTimeout(5000);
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
    const said = (id: string) => caps.some((c) => c.text.includes(LINES[id]!.text.slice(0, 24)));
    for (const id of ["bu.story.between2", "bu.story.between4", "bu.story.between6"]) if (!said(id)) notes.push(`L${lv}: between line ${id} never captioned`);
  }
  if (errors.length) notes.push(...errors.map((e) => `console: ${e}`));
  writeFileSync(`${QA}/muted-captions.json`, JSON.stringify({ notes, captions: all }, null, 1));
  expect.soft(notes).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ reduced motion */
const motionAudit = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
  const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
  const kf = (a.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
  const moves = kf.some((k) => ["transform", "translate", "scale", "rotate", "left", "top", "offsetDistance"].some((p) => p in k));
  const it = a.effect?.getComputedTiming().iterations;
  const name = (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "js";
  const who = t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}${t.closest(".mp-stage") ? " (board)" : t.closest('[data-testid="helper"]') ? " (helper)" : t.closest(".mascot-slot") ? " (mascot)" : t.closest(".story") ? " (story)" : ""}` : "?";
  return { who, name, infinite: it === Infinity, moves };
}).filter((x) => x.infinite || x.moves));
test("MPQA reduced motion: no looping or moving animation anywhere (board, Budge, helpers, background, story) in any inner game state; the press-down transform", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(VP["1280x800"]!);
  const found: Record<string, unknown[]> = {};
  for (const c of CASES.filter((x) => ["hours-L0", "fits-L2", "left-L3", "unit3-L7", "sale-L5", "fund-L6", "short-L6", "oppcost-L7", "interest-L9-t4", "bank-L9-jarbank", "fix-L4-once", "surprise-L6"].includes(x.tag))) {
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
    // the :active press-down while a pointer is held on a control
    const btn = page.locator("button.is-model").first();
    const box = (await btn.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const tf = await btn.evaluate((e) => getComputedStyle(e).transform);
    await page.mouse.up();
    if (tf !== "none") found[`${c.tag} press`] = [{ who: "button.is-model (:active)", name: `transform ${tf}`, infinite: false, moves: true }];
    await page.waitForTimeout(200);
    found[`${c.tag} reward`] = await motionAudit(page);
    await nextExercise(page, ex.id);
  }
  await setState(page, 0);
  await page.goto("/play/month-planner");
  const begin = page.getByTestId("story-begin");
  await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
  if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
  for (const t of [600, 3000, 6000]) {
    await page.waitForTimeout(t === 600 ? 600 : 2400);
    found[`story +${t}ms`] = await motionAudit(page);
  }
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
/* builder fix (measurement artefacts, CI 61b2aae; thresholds unchanged):
   - the idle hand (GameRunner, after 9 s without input) is decoration that appears part-way through a long pass and lands
     over the options / keypad / display; it is hidden while a pass measures (it is not part of the state being measured);
   - each reading is taken between two opaque grabs; if they differ (a step lit, the board swapped to the next item, a
     caption moved) the scene changed under the reading, so it is retried after a short settle, up to 3 times;
   - text that is visually hidden (clip rect(0 0 0 0) / a 1 px overflow-hidden box, the same as .sr-only) is not painted,
     so it is skipped like .sr-only, and text whose element left the page (the next item arrived) is not measured. */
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
    const res: { id: number; text: string; color: string; px: number; weight: number; r: { x: number; y: number; width: number; height: number } }[] = [];
    let k = 0;
    // builder fix (probe bug): ids from an earlier pass stay on elements this pass skips (the method card and the
    // ruled-out option are display:none once the model shows), and querySelector then finds that stale element first,
    // so the wrong text was made transparent. Each pass starts from a clean slate.
    for (const e of Array.from(document.querySelectorAll<HTMLElement>("[data-qa-text]"))) delete e.dataset.qaText;
    const clipped = (el: HTMLElement) => {
      for (let e: HTMLElement | null = el; e && !e.classList.contains("board"); e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.clip === "rect(0px, 0px, 0px, 0px)") return true;
        const b = e.getBoundingClientRect();
        if ((b.width <= 1 || b.height <= 1) && cs.overflow !== "visible") return true;
      }
      return false;
    };
    for (const root of Array.from(document.querySelectorAll(".board"))) {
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
        if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
        el.dataset.qaText = String(++k);
        const inactive = !!el.closest('[aria-disabled="true"]:not(.is-model):not(.is-right):not(.is-out)');
        const z = parseFloat(getComputedStyle(el.closest(".mp-sheet") ?? el).zoom || "1");
        if (!inactive) res.push({ id: k, text: n.textContent.trim().slice(0, 30), color: cs.color, px: parseFloat(cs.fontSize) * (el.closest(".mp-sheet") && z > 1 ? z : 1), weight: Number(cs.fontWeight), r: { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, innerWidth - Math.max(0, r.left)), height: Math.min(r.height, innerHeight - Math.max(0, r.top)) } });
      }
    }
    return res;
  });
  const setClear = (id: number, clear: boolean) => page.evaluate(([i, c]) => {
    const e = document.querySelector<HTMLElement>(`[data-qa-text="${i}"]`);
    if (!e) return false;
    for (const p of ["color", "text-shadow", "text-decoration-color"]) {
      if (c) e.style.setProperty(p, p === "text-shadow" ? "none" : "transparent", "important");
      else e.style.removeProperty(p);
    }
    return true;
  }, [id, clear] as const);
  for (const it of items) {
    if (it.r.width < 2 || it.r.height < 2) continue;
    const fg = it.color.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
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
      for (let y = 1; y < g.h - 1; y += 2) for (let x = 1; x < g.w - 1; x += 2) rs.push(ratio(fg, g.px(x, y)));
      rs.sort((p, q) => p - q);
      reading = rs[Math.floor(rs.length * 0.25)] ?? 21;
      if (reading >= need) break;
    }
    if (reading === null && !gone) out.push(`${tag}: text "${it.text}" never held still for a reading (3 tries)`);
    else if (reading !== null && reading < need) out.push(`${tag}: text "${it.text}" ${reading.toFixed(2)}:1 (${it.px.toFixed(1)}px/${it.weight}, needs ${need})`);
  }
  await settleHand(page, false);
}
async function ringContrast(page: Page, selector: string, tag: string, out: string[]) {
  const stops = await tabTo(page, selector, 80);
  // builder fix (as pretend-shop 2cb065b / three-jars 0c0dedd): focus already on the target (moved there by the board after
  // a miss) means no Tab was pressed; arrive by keyboard instead (Shift+Tab, then Tab). The idle hand is hidden while the
  // two grabs are taken (see settleHand). The 3:1 threshold is unchanged.
  if (stops.length === 0) {
    await page.keyboard.press("Shift+Tab");
    await tabTo(page, selector, 80);
  }
  await settleHand(page, true);
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => { const b = document.activeElement!.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; });
  const pad = 14;
  const vp = page.viewportSize()!;
  const clip = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(r.width + pad * 2, vp.width - Math.max(0, r.x - pad)), height: Math.min(r.height + pad * 2, vp.height - Math.max(0, r.y - pad)) };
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
test("MPQA contrast: board text ≥ 4.5:1 (3:1 large) from pixels at start, after a miss (rule banner, ruled-out option) and with the model; the focus ring ≥ 3:1 on keys, Done and options", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_800_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const out: string[] = [];
  const rings: Record<string, unknown> = {};
  for (const vpn of ["1280x800", "390x844"]) {
    await page.setViewportSize(VP[vpn]!);
    for (const c of CASES.filter((x) => ["gross-L0-h10+", "fits-L3-save", "left-L3", "sale-L5", "unit3-L7", "fund-L6", "oppcost-L7", "interest-L9-t4", "bank-L9-jarbank", "fix-L4-once", "surprise-L6"].includes(x.tag))) {
      const ex = await start(page, c, true);
      await page.waitForTimeout(400);
      await helperGone(page);
      await textContrast(page, `${vpn} ${c.tag} start`, out);
      const sels = ex.answer.kind === "numeric" ? ['[data-testid="key"]', '[data-testid="done"]'] : ['[data-testid="choice"]'];
      for (const s of sels) rings[`${vpn} ${c.tag} ${s}`] = await ringContrast(page, s, `${vpn}-${c.tag}-${s.replace(/\W+/g, "")}`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      await missTap(page, ex, 1);
      await ready(page);
      await page.waitForTimeout(400);
      await textContrast(page, `${vpn} ${c.tag} after`, out);
      await page.screenshot({ path: `${QA}/contrast-${vpn}-${c.tag}-after.png` });
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(1500);
      await textContrast(page, `${vpn} ${c.tag} model`, out);
      const target = ex.answer.kind === "numeric" ? '[data-testid="done"].is-model' : '[data-testid="choice"].is-model';
      rings[`${vpn} ${c.tag} model`] = await ringContrast(page, target, `${vpn}-${c.tag}-model`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      await finishModel(page, ex);
      await page.waitForTimeout(300);
      if (await page.getByTestId("mp-board").count()) await textContrast(page, `${vpn} ${c.tag} reward`, out);
      await nextExercise(page, ex.id);
    }
  }
  writeFileSync(`${QA}/contrast.json`, JSON.stringify({ out, rings }, null, 1));
  expect.soft(out).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ story, tutorial, outro by keyboard */
test("MPQA story by keyboard: Start and Skip reachable by Tab, the tutorial playable by keyboard, the outro skip and the reward buttons reachable", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  const notes: string[] = [];
  for (const vp of [VP["1280x800"]!, VP["863x360"]!, VP["360x780"]!]) {
    await page.setViewportSize(vp);
    await setState(page, 0);
    await page.goto("/play/month-planner");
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
    await page.waitForTimeout(1200);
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
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${QA}/tutorial-${vp.name}.png` });
    const t = await auditPage(page, "tutorial");
    notes.push(...t.bad.map((b) => `${vp.name} tutorial: ${b}`));
    await solveKeys(page, ex, notes, `${vp.name} tutorial`).catch((e) => notes.push(`${vp.name}: tutorial not playable by keyboard: ${String(e).slice(0, 200)}`));
    await nextExercise(page, ex.id);
    if (vp.name !== "1280x800") continue;
    for (let i = 1; i < BAND; i++) {
      if ((await screen(page).count()) === 0) break;
      await ready(page).catch(() => undefined);
      if ((await screen(page).count()) === 0 || !(await page.getByTestId("mp-board").count())) break;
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
