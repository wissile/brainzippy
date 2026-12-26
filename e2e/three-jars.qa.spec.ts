import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { buildRound } from "../src/engine/round";
import type { AnswerValue, Exercise } from "../src/engine/types";
import { threeJars } from "../src/games/three-jars/definition";
import { BAND, coinOf, formOf, goalKindOf, splitOf, type Form } from "../src/games/three-jars/generator";
import { coinList, jarFromParams } from "../src/games/three-jars/model";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Budge's Three Jars (ages 5–8). It shares no code with three-jars.spec.ts.
 * The layout sweep plays by tap only (never drag); the keyboard sweep by REAL Tab / Shift+Tab / Enter / Space only (no
 * programmatic focus). In every inner game (Coin Detective value / most / match, Count the Jar one kind / mixed, Toy
 * Fair buy / enough / more, Packing Time, Split the Jars halves / equal / unequal, Goal Chart coins / 10¢ / $1 / head
 * start / two savers), including the biggest jars, at the start, with the first-miss helper, after it, with the worked
 * model and in the reward state, it audits: no page overflow and no scrolled container; every control ≥ 64 px (44 px
 * for the top bar), on screen, unclipped and uncovered (centre + four inner points); no two controls overlapping
 * (circle-aware for coins); text ≥ 12 px, unclipped, not overlapping other text; the live caption also shown on
 * screen; every interactive element a <button> with an aria-label and a data-testid; enabled controls in the Tab
 * order. Each state is measured with the app's fonts and again with CI's fallback (DejaVu Sans) forced. Misses must
 * never cost the child anything (Save jar, stars and level unchanged). Also: focus-ring and text contrast from pixels
 * (normal and reduced motion, on the glowing model too), reduced motion (getAnimations over the whole document),
 * captions while muted over whole rounds, double announcements across live regions, chart text alternatives, and the
 * story / tutorial / outro skip by keyboard. Synthetic profile only. Desktop project only (viewports set explicitly).
 * Findings are written as JSON under reviewDir("three-jars-qa") and soft-asserted, so one run reports every defect.
 */
const QA = reviewDir("three-jars-qa");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/three-jars/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
const ID = "three-jars";
const SEED = 7311;
/** CI renders with the fallback font (the self-hosted web fonts load late there); FONTCONFIG_FILE alone changes nothing. */
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;

test.describe.configure({ mode: "parallel" });

/* ------------------------------------------------------------------------------------------------ state + navigation */
async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/robots.txt");
  await page.evaluate(({ lv, profile, round, id }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-6-8", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { [id]: lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round, id: ID });
}
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
const nCoins = (e: Exercise) => coinList(jarFromParams(e.params)).length;
type Case = { tag: string; level: number; form: Form; want?: (e: Exercise) => boolean; score?: (e: Exercise) => number };
/** Resume a round at `level` whose current item is the best `form` item (matching `want`, highest `score`) of 120 seeds. */
async function startAt(page: Page, c: Case, viaKeyboard = false) {
  const ok = (e: Exercise) => e.difficulty === c.level + 1 && formOf(e) === c.form && !e.tutorial && (c.want ?? (() => true))(e);
  let best: { ex: Exercise; s: number; sc: number } | null = null;
  for (let s = SEED; s < SEED + (c.score ? 120 : 400) && !(best && !c.score); s++) {
    const round = buildRound(threeJars, { level: c.level, seed: s });
    for (const e of round.exercises.filter(ok)) {
      const sc = c.score?.(e) ?? 0;
      if (!best || sc > best.sc) best = { ex: e, s, sc };
    }
  }
  if (!best) throw new Error(`no ${c.tag}`);
  const { ex, s } = best;
  const round = buildRound(threeJars, { level: c.level, seed: s });
  // the Goal Chart is a closer (the last slot): resume it with seven results in
  const results = ex.closer ? round.exercises.filter((e) => e.difficulty === c.level + 1 && !e.closer && e.id !== ex.id).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 })) : [];
  await setState(page, c.level, { v: 1, gameId: ID, progression: { difficulty: c.level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level: c.level, seed: s });
  await page.goto(`/play/${ID}`);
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
  return buildRound(threeJars, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}
/** What a miss must never take away: Bobbo's Save jar, the stars, the level. */
const keep = (page: Page) => page.evaluate(() => ({
  saved: document.querySelector('[data-testid="save-progress"]')?.getAttribute("data-done") ?? "",
  stars: document.querySelector('[data-testid="stars"]')?.getAttribute("data-done") ?? "",
  level: document.querySelector('[data-testid="level"]')?.textContent ?? "",
}));

/* ------------------------------------------------------------------------------------------------ cases */
const isSplit = (f: Form) => f === "halves" || f === "plan";
const isCount = (f: Form) => f === "same" || f === "mixed";
const isPlace = (f: Form) => f === "match" || f === "sort";
const CASES: Case[] = [
  { tag: "value-L0", level: 0, form: "value" },
  { tag: "value-L8-quarter", level: 8, form: "value", want: (e) => coinOf(e) === 25 },
  { tag: "most-L1", level: 1, form: "most" },
  { tag: "most-L14-quarter", level: 14, form: "most", want: (e) => e.answer.kind === "choice" && e.answer.options.some((o) => o.id === "c25") },
  { tag: "match-L8", level: 8, form: "match" },
  { tag: "same-L2", level: 2, form: "same" },
  { tag: "same-L9-most-coins", level: 9, form: "same", score: nCoins },
  { tag: "mixed-L11", level: 11, form: "mixed" },
  { tag: "mixed-L16-most-coins", level: 16, form: "mixed", score: (e) => nCoins(e) * 10 + (jarFromParams(e.params)[25] > 0 ? 5 : 0) },
  { tag: "buy-L3", level: 3, form: "buy" },
  { tag: "buy-L16-most-coins", level: 16, form: "buy", score: nCoins },
  { tag: "enough-L12-most-coins", level: 12, form: "enough", score: nCoins },
  { tag: "more-L13-most-coins", level: 13, form: "more", score: nCoins },
  { tag: "sort-L5", level: 5, form: "sort" },
  { tag: "halves-L6-10coins", level: 6, form: "halves", score: (e) => splitOf(e).n },
  { tag: "plan-L7-equal", level: 7, form: "plan", want: (e) => splitOf(e).plan.save === 1 && splitOf(e).plan.share === 1, score: (e) => splitOf(e).n },
  { tag: "plan-L14-unequal-most", level: 14, form: "plan", want: (e) => splitOf(e).plan.save > 1, score: (e) => splitOf(e).n },
  { tag: "goal-coins-L0", level: 0, form: "goal", want: (e) => goalKindOf(e) === "coins" },
  { tag: "goal-dimes-L4", level: 4, form: "goal", want: (e) => goalKindOf(e) === "dimes", score: (e) => e.params?.g ?? 0 },
  { tag: "goal-dollars-L14-big", level: 14, form: "goal", want: (e) => goalKindOf(e) === "dollars", score: (e) => e.params?.g ?? 0 },
  { tag: "goal-start-L15", level: 15, form: "goal", want: (e) => goalKindOf(e) === "start", score: (e) => e.params?.g ?? 0 },
  { tag: "goal-race-L16", level: 16, form: "goal", want: (e) => goalKindOf(e) === "race", score: (e) => e.params?.g ?? 0 },
];
const chunks = <T,>(xs: readonly T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const caseOf = (tag: string) => CASES.find((c) => c.tag === tag)!;
const pick = (...tags: string[]) => tags.map(caseOf);

/* ------------------------------------------------------------------------------------------------ answers by tap (never drag) */
/** A typical wrong answer (first or second miss). */
function wrongValue(ex: Exercise, n: 1 | 2): AnswerValue {
  const a = ex.answer;
  if (a.kind === "choice") return a.options.filter((o) => o.id !== a.correct)[n - 1]!.id;
  if (a.kind === "number" && a.choices) return a.choices.filter((c) => c !== a.value)[n - 1]!;
  if (a.kind === "number") {
    const s = splitOf(ex);
    const few = a.value - s.coin;
    return n === 1 ? (few > 0 ? few : a.value + s.coin) : a.value + s.coin;
  }
  throw new Error("kind");
}
type Presser = (page: Page, selector: string) => Promise<unknown>;
async function placeAll(page: Page, pairs: Record<string, string>, p: Presser) {
  for (const [item, target] of Object.entries(pairs)) {
    if ((await page.locator(sel("item", item)).count()) === 0) continue; // kept (✓) from the first miss
    await p(page, sel("item", item));
    await expect(page.locator(sel("item", item))).toHaveAttribute("aria-pressed", "true");
    await p(page, sel("target", target));
    await expect(page.locator(sel("item", item))).toHaveCount(0);
  }
  await p(page, '[data-testid="done"]');
}
async function fillJar(page: Page, coins: number, p: Presser) {
  for (let i = 0; i < coins; i++) await p(page, '[data-testid="item"][data-value="pile"]');
  await p(page, '[data-testid="done"]');
}
/** Wrong placements for match / sort: the first free item on a wrong target (match: the spare card first), the rest right. */
async function wrongPairs(page: Page, ex: Exercise, n: 1 | 2): Promise<Record<string, string>> {
  const a = ex.answer;
  if (a.kind !== "match") throw new Error("match");
  const free: string[] = [];
  for (const it of a.items) if ((await page.locator(sel("item", it.id)).count()) > 0) free.push(it.id);
  const first = free[0]!;
  const wrong = a.targets.map((t) => t.id).filter((t) => t !== a.pairs[first] && (formOf(ex) === "sort" || !Object.values(a.pairs).includes(t)));
  const alt = a.targets.map((t) => t.id).filter((t) => t !== a.pairs[first]);
  const target = (n === 1 ? wrong[0] : wrong[1] ?? alt.find((t) => t !== wrong[0])) ?? alt[0]!;
  return Object.fromEntries(free.map((id) => [id, id === first ? target : a.pairs[id]!]));
}
async function miss(page: Page, ex: Exercise, n: 1 | 2, p: Presser = press) {
  const f = formOf(ex);
  if (isPlace(f)) return placeAll(page, await wrongPairs(page, ex, n), p);
  const v = wrongValue(ex, n);
  if (isSplit(f)) return fillJar(page, (v as number) / splitOf(ex).coin, p);
  return p(page, sel("choice", v as string | number));
}
async function solveWith(page: Page, ex: Exercise, p: Presser) {
  const a = ex.answer;
  const f = formOf(ex);
  if (a.kind === "match") return placeAll(page, a.pairs as Record<string, string>, p);
  if (isSplit(f) && a.kind === "number") return fillJar(page, a.value / splitOf(ex).coin, p);
  if (a.kind === "number") return p(page, sel("choice", a.value));
  if (a.kind === "choice") return p(page, sel("choice", a.correct));
}
const modelSel = (ex: Exercise) => (isPlace(formOf(ex)) ? '[data-testid="done"].is-model' : isSplit(formOf(ex)) ? '[data-testid="item"].is-model' : '[data-testid="choice"].is-model');
async function finishModel(page: Page, ex: Exercise, p: Presser = press) {
  await expect(page.locator(modelSel(ex))).toHaveCount(1, { timeout: 40_000 });
  await expect(page.locator(modelSel(ex))).not.toHaveAttribute("aria-disabled", "true", { timeout: 40_000 });
  return p(page, modelSel(ex));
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
    if (scrollX || scrollY) bad.push(`window scrolled to ${scrollX},${scrollY}`);
    const desc = (e: Element) => {
      const h = e as HTMLElement;
      return `${e.tagName.toLowerCase()}${h.dataset?.testid ? `[${h.dataset.testid}${h.dataset.value ? `=${h.dataset.value}` : ""}]` : `.${String(e.getAttribute("class") ?? "").split(" ")[0]}`}`;
    };
    // a tapped control must never scroll the game screen (no container scrolled away from 0)
    for (const e of Array.from(document.querySelectorAll<HTMLElement>("body *"))) if (e.scrollTop > 0 || e.scrollLeft > 0) bad.push(`${desc(e)} is scrolled (${e.scrollLeft},${e.scrollTop})`);
    const srOnly = (e: Element) => !!e.closest(".sr-only");
    const shownEl = (e: Element) => {
      if (srOnly(e)) return false;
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
    const lifted = !!document.querySelector('[data-testid="item"][aria-pressed="true"]');
    const round = (e: Element) => getComputedStyle(e).borderRadius === "50%";
    for (const e of controls) {
      const r = e.getBoundingClientRect();
      const n = desc(e);
      const onBoard = !!e.closest(".board, .tray");
      const min = onBoard ? 63.5 : 43.5;
      if (Math.min(r.width, r.height) < min) bad.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< ${Math.round(min)})`);
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) { bad.push(`${n}: off screen x ${Math.round(r.left)}–${Math.round(r.right)}/${vw}, y ${Math.round(r.top)}–${Math.round(r.bottom)}/${vh}`); continue; }
      const clip = clipOf(e, r);
      if (clip) { bad.push(`${n}: clipped by ${clip}`); continue; }
      const f = round(e) ? 0.32 : 0.18;
      for (const [fx, fy] of [[0.5, 0.5], [f, f], [1 - f, f], [f, 1 - f], [1 - f, 1 - f]] as const) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !(hit === e || e.contains(hit))) {
          const helperCover = !!hit?.closest('[data-testid="helper"]');
          (helperCover && state === "helper" ? info : bad).push(`${n}: covered at (${fx.toFixed(2)},${fy.toFixed(2)}) by ${hit ? desc(hit) : "nothing"}${helperCover ? " [helper]" : ""}`);
          break;
        }
      }
      const enabled = e.getAttribute("aria-disabled") !== "true" && !(e as HTMLButtonElement).disabled;
      if (enabled && e.tabIndex < 0 && !(e.dataset.testid === "target" && !lifted)) bad.push(`${n}: enabled but out of the Tab order`);
    }
    // 3. no two controls overlapping (round coins as circles)
    for (let i = 0; i < controls.length; i++)
      for (let j = i + 1; j < controls.length; j++) {
        const A = controls[i]!, B = controls[j]!;
        if (A.contains(B) || B.contains(A)) continue;
        const a = A.getBoundingClientRect(), b = B.getBoundingClientRect();
        if (round(A) && round(B)) {
          const d = Math.hypot(a.left + a.width / 2 - (b.left + b.width / 2), a.top + a.height / 2 - (b.top + b.height / 2));
          if (d < a.width / 2 + b.width / 2 - 2) bad.push(`${desc(A)} overlaps ${desc(B)} (coins ${Math.round(a.width / 2 + b.width / 2 - d)} px)`);
          continue;
        }
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 2 && oy > 2) bad.push(`${desc(A)} overlaps ${desc(B)} by ${Math.round(ox)}x${Math.round(oy)} px`);
      }
    // 4. text: ≥ 12 px, on screen, unclipped, not overlapping other text
    type Lab = { t: string; r: DOMRect; el: Element };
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
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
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
    // 5. boxes whose text must fit
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".prompt-text, .prompt-caption, .speech-bubble, .level-chip, .tj-card-text, .tj-mark, .tj-slot-word, .tj-bag-word, .tj-thing-word, .tj-tag-chip, .tj-sign, .tj-plan-parts, .tj-plan-name, .tj-jar-label, .tj-jar-sum, .tj-jar-tag, .tj-goal-tag, .tj-trip-word, .tj-num-n, .tj-num-u, .tj-val, .tj-fair-name, .tj-bar-row b, .tj-bar-word, .tj-compare-word, .tj-pile-n, .tj-kind-n, .tj-track-n, .tj-track-word, .tj-jc-n, .tj-ready-word, .tj-state, .tj-chart-name, .tj-week"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": content taller than its box`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": content wider than its box`);
      if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) bad.push(`${desc(el)} truncated with an ellipsis`);
      const r = el.getBoundingClientRect();
      const c = clipOf(el, r);
      if (c) bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}" clipped by ${c}`);
      // the text spills out of the control / panel it belongs to
      const host = el.closest("button, .tj-scene, .tj-strip, .tj-plan, .tj-trip-pic, .tj-chart, .tj-jar") as HTMLElement | null;
      if (host && host !== el) {
        const b = host.getBoundingClientRect();
        if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}" spills out of ${desc(host)}`);
      }
    }
    // 5b. coins in a jar / stack: the drawn coins stay inside the jar (none cut off by the jar)
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".tj-jc, .tj-kind, .tj-jar-coin, .tj-pile-coin, .tj-stack-item"))) {
      if (!shownEl(el)) continue;
      const r = el.getBoundingClientRect();
      const c = clipOf(el, r);
      if (c) bad.push(`${desc(el)} drawn coin/note cut off by ${c} (${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)})`);
    }
    // 5c. a thing card must show its picture (pre-readers can't use the word alone)
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".tj-thing-card"))) {
      if (!shownEl(el)) continue;
      const pic = el.querySelector(".tj-thing-pic svg")?.getBoundingClientRect();
      if (!pic || pic.height < 0.3 * el.getBoundingClientRect().height) bad.push(`${desc(el)}: picture ${pic ? Math.round(pic.width) + "x" + Math.round(pic.height) : "missing"} px in a ${Math.round(el.getBoundingClientRect().height)} px card (words only)`);
    }
    // 5d. two-saver charts: the same week stands in the same column in both charts
    const charts = Array.from(document.querySelectorAll<HTMLElement>(".tj-race .tj-chart"));
    if (charts.length === 2) {
      const cols = charts.map((c) => Object.fromEntries(Array.from(c.querySelectorAll<HTMLElement>(".tj-col")).map((k) => [k.dataset.week, Math.round(k.getBoundingClientRect().left + k.getBoundingClientRect().width / 2)])));
      const off = Object.keys(cols[0]!).filter((w) => w in cols[1]! && Math.abs(cols[0]![w]! - cols[1]![w]!) > 4);
      if (Object.keys(cols[0]!).length !== Object.keys(cols[1]!).length || off.length) bad.push(`race charts: columns not aligned by week (${Object.keys(cols[0]!).length} vs ${Object.keys(cols[1]!).length} columns; weeks ${off.join(",")} at different x)`);
    }
    // 6. the live caption is also on screen (deaf / muted players): some visible element shows the same words
    const cap = document.querySelector('[data-testid="live-caption"]')?.textContent?.trim() ?? "";
    let capShown = "";
    if (cap) {
      const vis = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="speech-bubble"], .subtitle p, .helper-bubble, .prompt-caption, [data-testid="reward-caption"]')).filter((e) => shownEl(e) && e.textContent?.trim() === cap);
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
    // 7. model state: the glowing control can be pressed
    const model = Array.from(document.querySelectorAll<HTMLElement>(".is-model")).filter(shownEl).map(desc);
    if (state === "model") {
      if (!model.length) bad.push("model state: nothing glows");
      const live = Array.from(document.querySelectorAll<HTMLElement>(".board button, .tray button")).filter((e) => shownEl(e) && e.tabIndex >= 0 && e.getAttribute("aria-disabled") !== "true");
      const notModel = live.filter((e) => !e.classList.contains("is-model"));
      if (notModel.length) info.push(`model state: other pressable controls: ${notModel.map(desc).join(", ")}`);
    }
    return { bad, info, cap, capShown, model };
  }, state);

/* ------------------------------------------------------------------------------------------------ the layout sweep */
type Out = Record<string, { bad: string[]; info: string[] }>;
const LAYOUT_CHUNK = Number(process.env.TJQA_CHUNK ?? 6);
const layoutChunks = chunks(CASES, LAYOUT_CHUNK);
for (const vp of VIEWPORTS) {
  layoutChunks.forEach((list, ci) => {
    test(`TJQA layout ${vp.name} c${ci + 1}: ${list.map((c) => c.tag).join(", ")} (start, helper, after miss, model, reward; app fonts and DejaVu; tap only)`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(1_500_000);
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
      };
      for (const c of list) {
        try {
          const ex = await startAt(page, c);
          const f = formOf(ex);
          await page.waitForTimeout(600);
          await helperGone(page);
          await check(`${c.tag} start`, `${c.tag}-start`, "start");
          const before = await keep(page);
          // first miss: the diagnosed clue
          await miss(page, ex, 1);
          const helper = await page.getByTestId("helper").waitFor({ timeout: 20_000 }).then(() => true, () => false);
          if (!helper) misc.push(`${c.tag}: no helper after the first miss`);
          await page.waitForTimeout(700);
          const capNow = (await page.getByTestId("live-caption").textContent())?.trim() ?? "";
          const isHint = Object.entries(LINES).some(([k, l]) => /^tj\.(hint|retry)/.test(k) && l.text.split(/\{[a-z]+\}/).every((p) => capNow.includes(p.trim())));
          if (!isHint) misc.push(`${c.tag}: first-miss caption is not a tj.hint line: "${capNow}"`);
          await check(`${c.tag} helper`, `${c.tag}-helper`, "helper");
          await ready(page);
          await page.waitForTimeout(1200);
          await check(`${c.tag} after`, `${c.tag}-after`, "after");
          const after1 = await keep(page);
          if (JSON.stringify(after1) !== JSON.stringify(before)) misc.push(`${c.tag}: first miss changed Save jar/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after1)}`);
          // what the first miss must show on the board
          if (ex.answer.kind === "choice" || (ex.answer.kind === "number" && ex.answer.choices)) {
            const outs = await page.locator('[data-testid="choice"].is-out').count();
            const xs = await page.locator('[data-testid="choice"].is-out :is(.tj-mark.no, .tj-num-x)').count();
            const outTab = await page.locator('[data-testid="choice"].is-out[tabindex="0"]').count();
            if (outs !== 1 || xs !== 1 || outTab) misc.push(`${c.tag}: after the first miss ${outs} greyed card(s), ${xs} ✗ mark(s), ${outTab} greyed card(s) still in the Tab order`);
          }
          if (f === "value" && !(await page.getByTestId("compare").isVisible())) misc.push(`${c.tag}: no side-by-side coin comparison after the miss`);
          if (isCount(f)) {
            const touch = await page.getByTestId("touch").count();
            if (touch !== nCoins(ex)) misc.push(`${c.tag}: ${touch} touch-to-count coins after the miss (jar has ${nCoins(ex)})`);
            if (!(await page.getByTestId("skip-track").isVisible())) misc.push(`${c.tag}: no skip-count track after the miss`);
            // touch every coin (tap): the track ticks each one
            for (let i = 0; i < touch; i++) await press(page, sel("touch", i));
            await page.waitForTimeout(300);
            const ticks = await page.locator(".tj-track-n").count();
            if (ticks !== touch) misc.push(`${c.tag}: skip-count track shows ${ticks} totals after ${touch} touches`);
            await check(`${c.tag} touched`, `${c.tag}-touched`, "after");
          }
          if ((f === "buy" || f === "enough" || f === "more") && !(await page.getByTestId("bars").isVisible())) misc.push(`${c.tag}: no jar/price bars after the miss`);
          if (f === "goal" && (await page.locator(".tj-week.on").count()) === 0) misc.push(`${c.tag}: no week numbers after the miss`);
          if (isPlace(f) && !(await page.locator('[data-testid="item"]').count())) misc.push(`${c.tag}: nothing came back to the pool after the miss`);
          // second miss: the worked model
          await miss(page, ex, 2);
          await answering(page);
          await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 40_000 });
          await page.waitForTimeout(700);
          await check(`${c.tag} model`, `${c.tag}-model`, "model");
          const after2 = await keep(page);
          if (JSON.stringify(after2) !== JSON.stringify(before)) misc.push(`${c.tag}: second miss changed Save jar/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after2)}`);
          // finishing the model: the reward state (a coin drops into Bobbo's Save jar)
          await finishModel(page, ex);
          await page.waitForTimeout(350);
          if ((await screen(page).count()) > 0) {
            await check(`${c.tag} reward`, `${c.tag}-reward`, "reward");
            const won = await keep(page);
            if (!ex.closer && won.saved !== "" && Number(won.saved) !== Number(before.saved) + 1) misc.push(`${c.tag}: finishing the model did not add a coin to the Save jar (${before.saved} → ${won.saved})`);
            // stars "" = the stars element was absent at that instant (the closer ends the round), as for saved above
            if (won.stars !== "" && Number(won.stars) < Number(before.stars)) misc.push(`${c.tag}: stars went down after the model (${before.stars} → ${won.stars})`);
          }
          await nextExercise(page, ex.id);
        } catch (e) {
          misc.push(`${c.tag}: FLOW BROKE: ${String(e).slice(0, 400)}`);
          await page.screenshot({ path: `${QA}/layout-${vp.name}-${c.tag}-BROKE.png` }).catch(() => undefined);
        }
      }
      if (errors.length) misc.push(...errors.map((e) => `console: ${e}`));
      writeFileSync(`${QA}/layout-${vp.name}-c${ci + 1}.json`, JSON.stringify({ out, misc }, null, 1));
      const bad = Object.entries(out).flatMap(([k, v]) => v.bad.map((b) => `${k}: ${b}`));
      expect.soft(misc, "board behaviour").toEqual([]);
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
async function tabTo(page: Page, selector: string, max = 80, back = false): Promise<string[]> {
  const stops: string[] = [];
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return stops;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    stops.push(await focusDesc(page));
  }
  throw new Error(`Tab never reached ${selector}; stops: ${stops.join(" → ")}`);
}
/** Is the focused element's focus indicator present (outline or ring)? */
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
  const sy = await page.evaluate(() => [scrollX, scrollY, ...Array.from(document.querySelectorAll<HTMLElement>("body *")).filter((e) => e.scrollTop || e.scrollLeft).map((e) => e.className)]);
  if (sy[0] || sy[1] || sy.length > 2) notes.push(`${tag}: page/container scrolled when Tab reached ${selector}: ${JSON.stringify(sy)}`);
  await page.keyboard.press(k);
  await page.waitForTimeout(160);
}
const keyPresser = (notes: string[], tag: string, k: "Enter" | " " = "Enter"): Presser => async (page, s) => {
  // the pile / Ready may be briefly busy after a press: wait like a child would
  await expect(page.locator(s).first()).not.toHaveAttribute("aria-disabled", "true", { timeout: 6_000 }).catch(() => undefined);
  return key(page, s, notes, tag, k);
};
/** Tab all the way round: every stop visible-focused, no stop inert or hidden, and focus comes back (no trap). */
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
const firstControl = (f: Form) => (isPlace(f) || isSplit(f) ? /\[item=/ : /\[choice=/).source;
const KEY_CASES = pick("value-L0", "most-L14-quarter", "match-L8", "same-L2", "mixed-L16-most-coins", "buy-L3", "enough-L12-most-coins", "more-L13-most-coins", "sort-L5", "halves-L6-10coins", "plan-L14-unequal-most", "goal-dollars-L14-big", "goal-race-L16");
for (const [ci, list] of chunks(KEY_CASES, 5).entries()) {
  test(`TJQA keyboard k${ci + 1}: ${list.map((c) => c.tag).join(", ")} (Tab/Enter only: start, tab cycle, first miss, touch-to-count, model, right; Space on one)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(VP["1280x800"]!);
    const notes: string[] = [];
    const orders: Record<string, string[]> = {};
    for (const c of list) {
      try {
        const ex = await startAt(page, c, true);
        const f = formOf(ex);
        await page.waitForTimeout(500);
        const f0 = await focusDesc(page);
        if (!new RegExp(firstControl(f)).test(f0)) notes.push(`${c.tag}: on load focus is on ${f0}, not the board's first control`);
        orders[c.tag] = await tabCycle(page, notes, c.tag);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-start.png` });
        await miss(page, ex, 1, keyPresser(notes, `${c.tag} miss1`));
        await ready(page);
        await page.waitForTimeout(500);
        const f1 = await focusDesc(page);
        const f1cls = await page.evaluate(() => `${document.activeElement?.className ?? ""} ${document.activeElement?.getAttribute("aria-disabled") ?? ""}`);
        if (f1 === "body" || /is-out|true/.test(f1cls)) notes.push(`${c.tag}: after the first miss focus is on ${f1} (${f1cls})`);
        // counting: after a miss the coins become touch buttons; keyboard focus should go to them, not the answer cards
        if (isCount(f)) {
          if (!/\[touch=/.test(f1)) notes.push(`${c.tag}: after the first miss focus is on ${f1}, not the first touch-to-count coin`);
          orders[`${c.tag} after`] = await tabCycle(page, notes, `${c.tag} after`);
          const n = await page.getByTestId("touch").count();
          for (let i = 0; i < n; i++) await key(page, `[data-testid="touch"]:not([aria-disabled="true"])`, notes, `${c.tag} touch`);
          const ticks = await page.locator(".tj-track-n").count();
          if (ticks !== n) notes.push(`${c.tag}: touch-to-count by keyboard: ${ticks} of ${n} coins counted`);
        }
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-after.png` });
        await miss(page, ex, 2, keyPresser(notes, `${c.tag} miss2`));
        await answering(page);
        await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 40_000 });
        await page.waitForTimeout(500);
        const fm = await focusDesc(page);
        const onModel = await page.evaluate(() => !!document.activeElement?.classList.contains("is-model"));
        if (!onModel) notes.push(`${c.tag}: with the model showing, focus is on ${fm}, not the glowing control`);
        const fsm = await focusStyle(page);
        if (onModel && !fsm.ok) notes.push(`${c.tag}: the focused glowing control shows no focus indicator (${fsm.why})`);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-model.png` });
        try { await finishModel(page, ex, keyPresser(notes, `${c.tag} model (focus was ${fm})`)); } catch (e) { notes.push(`${c.tag}: model unreachable by Tab: ${String(e).slice(0, 300)}`); }
        await nextExercise(page, ex.id);
        // the next item, solved right by keyboard (Space for the last case of the chunk: Space must work like Enter)
        if ((await screen(page).count()) && (await screen(page).getAttribute("data-phase")) !== null) {
          await ready(page);
          const nx = await current(page);
          try { await solveWith(page, nx, keyPresser(notes, `${c.tag} next ${formOf(nx)}`, c === list.at(-1) ? " " : "Enter")); await nextExercise(page, nx.id); } catch (e) { notes.push(`${c.tag} next ${formOf(nx)}: not solvable by keyboard: ${String(e).slice(0, 300)}`); }
        }
      } catch (e) {
        notes.push(`${c.tag}: FLOW BROKE: ${String(e).slice(0, 400)}`);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-BROKE.png` }).catch(() => undefined);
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
      if (!had) continue; // initial content is not announced
      if (text) w.__live.push({ t: Math.round(performance.now() - t0), who: r.dataset.testid ?? `${r.parentElement?.className.split(" ")[0] ?? ""}>${r.className}`, text });
    }
  };
  scan();
  window.setInterval(scan, 40);
});
/** Controls whose accessible description (own or a group's aria-describedby) does not reach the scene text. */
const undescribed = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".board button, .tray button")).filter((b) => b.tabIndex >= 0 && !b.closest("[aria-describedby]")).map((b) => `${b.dataset.testid}=${b.dataset.value ?? ""}`));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9¢$ ]/g, "").replace(/\s+/g, " ").trim();
test("TJQA screen reader: every board's accessibility tree, chart text alternatives, and what the live regions announce (twice?) for each action", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  await page.setViewportSize(VP["1280x800"]!);
  const notes: string[] = [];
  const logs: Record<string, unknown> = {};
  const trees: Record<string, string> = {};
  const undesc: Record<string, string[]> = {};
  for (const c of pick("value-L0", "most-L1", "match-L8", "same-L2", "mixed-L11", "buy-L3", "enough-L12-most-coins", "more-L13-most-coins", "sort-L5", "halves-L6-10coins", "plan-L7-equal", "goal-coins-L0", "goal-start-L15", "goal-race-L16")) {
    try {
      const ex = await startAt(page, c);
      const f = formOf(ex);
      trees[c.tag] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
      undesc[c.tag] = await undescribed(page);
      await watchLive(page);
      // one partial action, then a miss (touch-to-count after it), then the model
      if (isSplit(f)) { await press(page, '[data-testid="item"][data-value="pile"]'); await page.waitForTimeout(600); await page.keyboard.press("Backspace").catch(() => undefined); }
      if (isPlace(f)) { const it = (ex.answer as unknown as { items: { id: string }[] }).items[0]!; await press(page, sel("item", it.id)); await page.waitForTimeout(400); await press(page, sel("item", it.id)); }
      await page.waitForTimeout(600);
      await miss(page, ex, 1);
      await ready(page);
      if (isCount(f)) { await press(page, sel("touch", 0)); await page.waitForTimeout(900); await press(page, sel("touch", 1)); await page.waitForTimeout(900); }
      trees[`${c.tag} after`] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
      await miss(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(500);
      trees[`${c.tag} model`] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
      await finishModel(page, ex);
      await page.waitForTimeout(2500);
      const live = await page.evaluate(() => (window as unknown as { __live: { t: number; who: string; text: string }[] }).__live);
      logs[c.tag] = live;
      // the same words (ignoring punctuation) from two regions within 1.5 s = announced twice
      for (let i = 0; i < live.length; i++)
        for (let j = i + 1; j < live.length && live[j]!.t - live[i]!.t < 1500; j++) {
          const A = norm(live[i]!.text), B = norm(live[j]!.text);
          if (live[i]!.who !== live[j]!.who && A && B && (A.includes(B) || B.includes(A))) notes.push(`${c.tag}: "${live[j]!.text.slice(0, 60)}" announced by ${live[i]!.who} and ${live[j]!.who} ("${live[i]!.text.slice(0, 60)}")`);
        }
      for (const l of live) if (l.text.length > 140) notes.push(`${c.tag}: long live announcement (${l.text.length} chars) from ${l.who}: "${l.text.slice(0, 80)}…"`);
      // charts: the text alternative names the goal and the weekly amount, and is reachable from the controls
      if (f === "goal") {
        const t = trees[c.tag]!;
        if (!/goal/i.test(t) || !/each week/i.test(t)) notes.push(`${c.tag}: the accessibility tree has no text alternative for the chart (goal and weekly amount)`);
      }
      if (undesc[c.tag]!.length) notes.push(`${c.tag}: answer controls not linked (aria-describedby) to the scene description: ${undesc[c.tag]!.join(", ")}`);
      await nextExercise(page, ex.id);
    } catch (e) {
      notes.push(`${c.tag}: FLOW BROKE: ${String(e).slice(0, 400)}`);
    }
  }
  writeFileSync(`${QA}/sr-live.json`, JSON.stringify({ notes, logs, undesc }, null, 1));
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
async function playRoundTap(page: Page, shots: string, notes: string[]) {
  for (let i = 0; i < BAND + 1; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page).catch(() => undefined);
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    await page.screenshot({ path: `${QA}/${shots}-${i}-${formOf(ex)}.png` });
    const a = await auditPage(page, "start");
    if (a.bad.length) notes.push(...a.bad.map((b) => `${shots} item ${i} ${formOf(ex)}: ${b}`));
    await solveWith(page, ex, press);
    await nextExercise(page, ex.id);
  }
}
test("TJQA muted: a whole round from the story (level 0, tutorial, 390x844) and a level-14 round (915x412 side tray); every caption is also on screen; nothing waits for sound", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  await watchCaptions(page);
  const notes: string[] = [];
  const all: Record<string, unknown> = {};
  for (const [lv, vp] of [[0, VP["390x844"]!], [14, VP["915x412"]!]] as const) {
    await page.setViewportSize(vp);
    await setState(page, lv);
    await page.goto(`/play/${ID}`);
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
    if (lv === 0) {
      // let the story play muted: nothing waits on audio; every beat has a time cap
      const t0 = Date.now();
      await page.getByTestId("story").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
      await page.waitForTimeout(6000);
      await page.screenshot({ path: `${QA}/muted-L0-story.png` });
      const beat = await page.locator('[data-testid="story"]').first().getAttribute("data-beat").catch(() => null);
      all["L0 story beat after 6 s"] = { beat, ms: Date.now() - t0 };
    }
    await press(page, '[data-testid="story-skip"]');
    await ready(page);
    if (lv === 0) {
      await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
      await page.screenshot({ path: `${QA}/muted-L0-tutorial.png` });
    }
    await playRoundTap(page, `muted-L${lv}`, notes);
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
  const who = t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}${t.closest(".tj-wrap") ? " (board)" : t.closest('[data-testid="helper"]') ? " (helper)" : t.closest(".mascot-slot") ? " (mascot)" : t.closest(".story") ? " (story)" : t.closest(".tray") ? " (tray)" : ""}` : "?";
  return { who, name, infinite: it === Infinity, moves };
}).filter((x) => x.infinite || x.moves));
test("TJQA reduced motion: no looping or moving animation anywhere (board, tray, helpers, background, story, reward) in any inner game state", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(VP["1280x800"]!);
  const found: Record<string, unknown[]> = {};
  for (const c of pick("value-L0", "most-L1", "match-L8", "same-L2", "buy-L3", "enough-L12-most-coins", "more-L13-most-coins", "sort-L5", "halves-L6-10coins", "plan-L7-equal", "goal-dimes-L4", "goal-race-L16")) {
    try {
      const ex = await startAt(page, c);
      await page.waitForTimeout(400);
      found[`${c.tag} start`] = await motionAudit(page);
      await miss(page, ex, 1);
      await page.getByTestId("helper").waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(500);
      found[`${c.tag} helper`] = await motionAudit(page);
      await ready(page);
      await page.waitForTimeout(300);
      found[`${c.tag} after`] = await motionAudit(page);
      await miss(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(500);
      found[`${c.tag} model`] = await motionAudit(page);
      await page.screenshot({ path: `${QA}/rm-${c.tag}-model.png` });
      await finishModel(page, ex);
      await page.waitForTimeout(200);
      found[`${c.tag} reward`] = await motionAudit(page);
      await nextExercise(page, ex.id);
    } catch (e) {
      found[`${c.tag} FLOW BROKE`] = [{ who: String(e).slice(0, 300), name: "error" }];
    }
  }
  await setState(page, 0);
  await page.goto(`/play/${ID}`);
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
async function textContrast(page: Page, tag: string, out: string[]) {
  const items = await page.evaluate(() => {
    const res: { id: number; text: string; color: string; px: number; weight: number; stroke: string; r: { x: number; y: number; width: number; height: number } }[] = [];
    let k = 0;
    for (const root of Array.from(document.querySelectorAll(".board, .tray"))) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement as HTMLElement | null;
        if (!el || !n.textContent?.trim() || el.closest(".sr-only") || el instanceof SVGElement) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const g = range.getBoundingClientRect();
        const r = new DOMRect(g.left + g.width * 0.12, g.top + g.height * 0.2, g.width * 0.76, g.height * 0.6);
        if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
        el.dataset.qaText = String(++k);
        // builder fix: WCAG 1.4.3 exempts text in inactive (disabled) controls, e.g. the disabled Ready, so text inside a
        // [disabled] / aria-disabled control is skipped (the glowing model and the right card are never skipped)
        const inactive = (!!el.closest('[aria-disabled="true"]:not(.is-model):not(.is-right)') && !!el.closest(".is-out")) || !!el.closest('[disabled], [data-testid="done"][aria-disabled="true"]:not(.is-model)');
        // text drawn with a dark stroke (paint-order stroke): measure the stroke colour, which is what separates it
        const stroke = (cs as unknown as { webkitTextStrokeWidth: string; webkitTextStrokeColor: string }).webkitTextStrokeWidth;
        const sc = parseFloat(stroke) >= 1 ? (cs as unknown as { webkitTextStrokeColor: string }).webkitTextStrokeColor : "";
        if (!inactive) res.push({ id: k, text: n.textContent.trim().slice(0, 30), color: cs.color, stroke: sc, px: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), r: { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, innerWidth - Math.max(0, r.left)), height: Math.min(r.height, innerHeight - Math.max(0, r.top)) } });
      }
    }
    return res;
  });
  for (const it of items) {
    if (it.r.width < 2 || it.r.height < 2) continue;
    const fg = (it.stroke || it.color).match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
    await page.evaluate((id) => { const e = document.querySelector<HTMLElement>(`[data-qa-text="${id}"]`); if (e) { e.style.setProperty("color", "transparent", "important"); e.style.setProperty("-webkit-text-stroke-color", "transparent", "important"); e.style.setProperty("text-shadow", "none", "important"); } }, it.id);
    const g = await grab(page, it.r);
    await page.evaluate((id) => { const e = document.querySelector<HTMLElement>(`[data-qa-text="${id}"]`); if (e) { e.style.removeProperty("color"); e.style.removeProperty("-webkit-text-stroke-color"); e.style.removeProperty("text-shadow"); } }, it.id);
    const rs: number[] = [];
    for (let y = 1; y < g.h - 1; y += 2) for (let x = 1; x < g.w - 1; x += 2) rs.push(ratio(fg, g.px(x, y)));
    rs.sort((a, b) => a - b);
    const worst = rs[Math.floor(rs.length * 0.25)] ?? 21;
    const large = it.px >= 24 || (it.px >= 18.66 && it.weight >= 700);
    if (worst < (large ? 3 : 4.5)) out.push(`${tag}: text "${it.text}" ${worst.toFixed(2)}:1 (${it.px}px/${it.weight}${it.stroke ? ", stroke colour measured" : ""}, needs ${large ? 3 : 4.5})`);
  }
}
/** Focus ring: pixels that change between focused and not focused must reach 3:1 against the unfocused pixels (1.4.11 / 2.4.13). */
async function ringContrast(page: Page, selector: string, tag: string, out: string[]) {
  const stops = await tabTo(page, selector, 80);
  // builder fix (false positive, as pretend-shop 2cb065b): if focus was already on the target (left there by the probe's
  // own press or moved there by the board), no Tab was pressed and the browser shows no keyboard focus ring by design
  // (:focus-visible after pointer input). Arrive by keyboard instead: Shift+Tab, then Tab. The 3:1 threshold is unchanged.
  if (stops.length === 0) {
    await page.keyboard.press("Shift+Tab");
    await tabTo(page, selector, 80);
  }
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => { const b = document.activeElement!.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; });
  const pad = 16;
  const vw = page.viewportSize()!.width, vh = page.viewportSize()!.height;
  const clip = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(r.width + pad * 2, vw - Math.max(0, r.x - pad)), height: Math.min(r.height + pad * 2, vh - Math.max(0, r.y - pad)) };
  const on = await grab(page, clip);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.waitForTimeout(150);
  const off = await grab(page, clip);
  let changed = 0, strong = 0;
  for (let y = 0; y < on.h; y++) for (let x = 0; x < on.w; x++) {
    const c = ratio(on.px(x, y), off.px(x, y));
    if (c > 1.2) { changed++; if (c >= 3) strong++; }
  }
  const perim = 2 * (r.width + r.height);
  await sharp(on.buf).toFile(`${QA}/focus-${tag}.png`);
  if (strong < perim * 2) out.push(`${tag}: focus ring on ${selector}: ${strong} px reach 3:1 (needs ≥ ${Math.round(perim * 2)}, 2 px × perimeter); ${changed} px change at all`);
  return { strong, changed, perim };
}
const ringSels = (f: Form): string[] => (isPlace(f) ? ['[data-testid="item"]'] : isSplit(f) ? ['[data-testid="item"]'] : ['[data-testid="choice"]']);
for (const motion of ["normal", "reduce"] as const) {
  test(`TJQA contrast (${motion} motion): board text ≥ 4.5:1 (3:1 large) from pixels, the focus ring ≥ 3:1 on every kind of control, also on the glowing model; greyscale shots for colour-only cues`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_500_000);
    await page.emulateMedia({ reducedMotion: motion === "reduce" ? "reduce" : "no-preference" });
    const out: string[] = [];
    const rings: Record<string, unknown> = {};
    const vps = motion === "reduce" ? ["1280x800"] : ["1280x800", "390x844"];
    for (const vpn of vps) {
      await page.setViewportSize(VP[vpn]!);
      for (const c of pick("value-L0", "most-L1", "match-L8", "same-L2", "buy-L3", "enough-L12-most-coins", "sort-L5", "halves-L6-10coins", "plan-L7-equal", "goal-dimes-L4", "goal-race-L16")) {
        try {
          const ex = await startAt(page, c, true);
          const f = formOf(ex);
          await page.waitForTimeout(400);
          if (motion === "normal") {
            await textContrast(page, `${vpn} ${c.tag} start`, out);
            if (vpn === "1280x800") { const b = await page.screenshot(); await sharp(b).greyscale().toFile(`${QA}/grey-${c.tag}-start.png`); }
          }
          for (const s of ringSels(f)) rings[`${vpn} ${c.tag} ${s}`] = await ringContrast(page, s, `${motion}-${vpn}-${c.tag}-${s.replace(/\W+/g, "")}`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
          if (isPlace(f)) {
            await tabTo(page, '[data-testid="item"]');
            await page.keyboard.press("Enter");
            await page.waitForTimeout(200);
            rings[`${vpn} ${c.tag} target`] = await ringContrast(page, '[data-testid="target"]', `${motion}-${vpn}-${c.tag}-target`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
            await press(page, '[data-testid="item"][aria-pressed="true"]');
            await expect(page.locator('[data-testid="item"][aria-pressed="true"]')).toHaveCount(0);
          }
          await miss(page, ex, 1);
          await ready(page);
          await page.waitForTimeout(400);
          if (motion === "normal") {
            await textContrast(page, `${vpn} ${c.tag} after`, out);
            if (vpn === "1280x800") { const b = await page.screenshot(); await sharp(b).greyscale().toFile(`${QA}/grey-${c.tag}-after.png`); }
            if (isCount(f)) rings[`${vpn} ${c.tag} touch`] = await ringContrast(page, '[data-testid="touch"]', `${motion}-${vpn}-${c.tag}-touch`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
          }
          await miss(page, ex, 2);
          await answering(page);
          await expect(page.locator(modelSel(ex))).toHaveCount(1, { timeout: 40_000 });
          await page.waitForTimeout(500);
          if (motion === "normal") await textContrast(page, `${vpn} ${c.tag} model`, out);
          // the model and the focus ring together: is the focused glowing control still visibly focused?
          rings[`${vpn} ${c.tag} model`] = await ringContrast(page, modelSel(ex), `${motion}-${vpn}-${c.tag}-model`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
          await finishModel(page, ex);
          await nextExercise(page, ex.id);
        } catch (e) {
          out.push(`${vpn} ${c.tag}: FLOW BROKE: ${String(e).slice(0, 300)}`);
        }
      }
    }
    writeFileSync(`${QA}/contrast-${motion}.json`, JSON.stringify({ out, rings }, null, 1));
    expect.soft(out).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ story, tutorial, outro by keyboard */
test("TJQA story by keyboard: Start and Skip reachable by Tab, the tutorial playable by keyboard, the outro skip and the reward buttons reachable", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const notes: string[] = [];
  for (const vp of [VP["1280x800"]!, VP["863x360"]!, VP["360x780"]!]) {
    try {
      await page.setViewportSize(vp);
      await setState(page, 0);
      await page.goto(`/play/${ID}`);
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
      await page.screenshot({ path: `${QA}/tutorial-${vp.name}.png` });
      const t = await auditPage(page, "tutorial");
      notes.push(...t.bad.map((b) => `${vp.name} tutorial: ${b}`));
      await solveWith(page, ex, keyPresser(notes, `${vp.name} tutorial`)).catch((e) => notes.push(`${vp.name}: tutorial not playable by keyboard: ${String(e).slice(0, 200)}`));
      await nextExercise(page, ex.id);
      if (vp.name !== "1280x800") continue;
      for (let i = 1; i < BAND; i++) {
        if ((await screen(page).count()) === 0) break;
        await ready(page).catch(() => undefined);
        if ((await screen(page).count()) === 0) break;
        const e2 = await current(page);
        await solveWith(page, e2, keyPresser(notes, `round ${i} ${formOf(e2)}`)).catch((e) => notes.push(`round ${i}: ${String(e).slice(0, 200)}`));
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
    } catch (e) {
      notes.push(`${vp.name}: FLOW BROKE: ${String(e).slice(0, 400)}`);
    }
  }
  writeFileSync(`${QA}/story-keyboard.json`, JSON.stringify({ notes }, null, 1));
  expect.soft(notes).toEqual([]);
});
