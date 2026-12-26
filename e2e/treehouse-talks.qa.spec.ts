import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { treehouseTalks } from "../src/games/treehouse-talks/definition";
import { BAND } from "../src/games/treehouse-talks/generator";
import { type Mode, modeOf } from "../src/games/treehouse-talks/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Snug's Treehouse Talks (ages 9–12). Modelled on the Month Planner probe
 * (c0282c5); it shares no code with treehouse-talks.spec.ts. The layout sweep plays by mouse only (never drag); the
 * keyboard sweep uses REAL Tab / Shift+Tab / Enter / Space only (no programmatic focus). For every inner game form, at
 * the start, while the helper gives the first-miss hint, after it, with the worked model and in the reward state, it
 * audits: no page overflow; every control ≥ 44 px, on screen, unclipped and uncovered (centre + four inner points); no
 * two controls overlapping; text ≥ 12 px, unclipped, not overlapping other text, never truncated; the live caption also
 * on screen; every interactive element a <button> with an aria-label (containing its visible words) and a data-testid;
 * enabled controls in the Tab order; the hint note on screen after a miss; a mouse miss never moves focus; a miss never
 * costs the council's progress, the stars or the level. Each state is measured in the app fonts and with DejaVu Sans
 * forced. Also: text and focus-ring contrast from pixels (reduced motion: the worked model keeps its ring), reduced
 * motion (getAnimations), captions while muted over whole rounds (reward screen included), double announcements across
 * live regions, and the story / tutorial / outro by keyboard. Synthetic profile only. Desktop project only (viewports
 * set explicitly). Findings are written as JSON under reviewDir("treehouse-talks-qa") and soft-asserted.
 */
const QA = reviewDir("treehouse-talks-qa");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/treehouse-talks/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
const SEED = 4421;
/** CI renders with the fallback font; FONTCONFIG_FILE alone changes nothing for the web fonts. */
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
/** Every element that shows a spoken line on screen (the reward screen's sub line included). */
const CAPTION_SEL = '[data-testid="speech-bubble"], .subtitle p, .helper-bubble, .prompt-caption, .speech-bubble, [data-testid="reward-caption"]';
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const binSel = (card: string, bin: string) => `[data-testid="bin"][data-card="${card}"][data-value="${bin}"]`;
const P = (ex: Exercise, k: string) => (ex.params?.[k] as number | undefined) ?? 0;
const rightIds = (ex: Exercise) => (ex.answer.kind === "choice" ? [ex.answer.correct, ...(ex.answer.also ?? [])] : []);

test.describe.configure({ mode: "parallel" });

/* ------------------------------------------------------------------------------------------------ state + navigation */
async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/robots.txt");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-9-11", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "treehouse-talks": lv } }, round }));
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
  let round = buildRound(treehouseTalks, { level, seed: s });
  for (let guard = 0; guard < 600 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(treehouseTalks, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "treehouse-talks", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/treehouse-talks");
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
  if (id === "tt-tutorial-pick") return treehouseTalks.exercises[0]!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(treehouseTalks, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`exercise ${id} not in the rebuilt round`);
  return ex;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}
/** What a miss must never take away: the council's progress, the stars, the level. */
const keep = (page: Page) => page.evaluate(() => ({
  council: document.querySelector('[data-testid="tt-board"]')?.getAttribute("data-stage") ?? "",
  stars: document.querySelector('[data-testid="stars"]')?.getAttribute("data-done") ?? "",
  level: document.querySelector('[data-testid="level"]')?.textContent ?? "",
}));

/* ------------------------------------------------------------------------------------------------ cases */
type Case = { tag: string; level: number; mode: Mode; want?: (e: Exercise) => boolean };
const CASES: Case[] = [
  // the boards to look at hardest: builder, two-bin sort, needs board, poster
  { tag: "build-L3", level: 3, mode: "build" },
  { tag: "who-L6", level: 6, mode: "who" },
  { tag: "when-L8-untimed", level: 8, mode: "when", want: (e) => e.answer.kind === "match" && !!e.answer.accept },
  { tag: "next-L7-late", level: 7, mode: "next", want: (e) => P(e, "d") >= 3 },
  { tag: "order-L7", level: 7, mode: "order" },
  { tag: "council-L6-4", level: 6, mode: "council" },
  { tag: "fair-L4-3", level: 4, mode: "fair" },
  { tag: "stuck-L7-4", level: 7, mode: "stuck" },
  { tag: "plan-L9-4", level: 9, mode: "plan", want: (e) => e.answer.kind === "sequence" && e.answer.order.length === 4 },
  { tag: "pick-L0", level: 0, mode: "pick" },
  { tag: "calm-L0", level: 0, mode: "calm" },
  { tag: "back-L1", level: 1, mode: "back" },
  { tag: "opening-L0", level: 0, mode: "opening" },
  { tag: "next-L2", level: 2, mode: "next" },
  { tag: "fair-L6-4", level: 6, mode: "fair" },
  { tag: "council-L4-3", level: 4, mode: "council" },
  { tag: "stuck-L5-3", level: 5, mode: "stuck" },
];
const chunks = <T,>(xs: readonly T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const caseOf = (tag: string) => CASES.find((c) => c.tag === tag)!;
const start = (page: Page, c: Case, viaKeyboard = false) => startAt(page, c.level, c.mode, c.want, 2, viaKeyboard);

/* ------------------------------------------------------------------------------------------------ answers by mouse (never drag) */
/** A distractor for miss n, preferring the one whose diagnosed hint is most specific. */
const PREFER: Partial<Record<Mode, [string[], string[]]>> = {
  calm: [["sarcasm"], ["threat"]], pick: [["blame"], ["names"]], opening: [["blame"], ["names"]], back: [["argue"], ["subject"]],
  fair: [["only-a", "only-b"], ["none"]], council: [["only-bobbo", "only-zuzu"], ["near"]], stuck: [["fixed"], ["same"]],
};
const freeOf = (page: Page, testid: string) => page.locator(`[data-testid="${testid}"]:not([aria-disabled="true"])`).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
async function choiceWrong(page: Page, ex: Exercise, n: 1 | 2) {
  const free = await freeOf(page, "choice");
  const right = rightIds(ex);
  const wrongs = free.filter((id) => !right.includes(id));
  const pref = PREFER[modeOf(ex)]?.[n - 1] ?? [];
  return wrongs.find((w) => pref.includes(w)) ?? wrongs[0]!;
}
/** Sequence miss: fill every empty slot with a free tile that isn't its own (the builder's slots prefer their named mix-up). */
async function slotPlan(page: Page, ex: Exercise) {
  if (ex.answer.kind !== "sequence") throw new Error("sequence");
  const order = ex.answer.order;
  const empties = await page.locator('[data-testid="slot"]:not(.is-filled)').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.index)));
  const pool = await freeOf(page, "tile");
  const mix = ["dis", "jud", "dem"];
  const plan: string[] = [];
  for (const i of empties) {
    let k = pool.indexOf(mix[i] ?? "");
    if (k < 0) k = pool.findIndex((t) => t !== order[i]);
    plan.push(pool.splice(k >= 0 ? k : 0, 1)[0]!);
  }
  return plan;
}
async function sortWrongs(page: Page, ex: Exercise) {
  if (ex.answer.kind !== "match") throw new Error("match");
  const a = ex.answer;
  const out: string[] = [];
  for (const it of a.items) {
    const ok = [a.pairs[it.id]!, ...(a.accept?.[it.id] ?? [])];
    const other = a.targets.find((t) => !ok.includes(t.id))?.id ?? a.targets.find((t) => t.id !== a.pairs[it.id])!.id;
    if ((await page.locator(binSel(it.id, other)).getAttribute("aria-disabled")) !== "true") out.push(binSel(it.id, other));
  }
  return out;
}
async function missTap(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "choice") return press(page, sel("choice", await choiceWrong(page, ex, n)));
  if (a.kind === "sequence") {
    for (const t of await slotPlan(page, ex)) await press(page, sel("tile", t));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    for (const b of await sortWrongs(page, ex)) await press(page, b);
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`answer kind ${a.kind}`);
}
async function finishModel(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "choice") {
    await expect(page.locator('[data-testid="choice"].is-model').first()).toBeVisible({ timeout: 25_000 });
    return press(page, '[data-testid="choice"].is-model');
  }
  if (a.kind === "sequence") {
    for (let i = 0; i < 6 && (await page.locator(".tt-tile.is-model").count()); i++) {
      await press(page, ".tt-tile.is-model");
      await page.waitForTimeout(120);
    }
  }
  await expect(page.locator('[data-testid="done"].is-model')).toHaveCount(1, { timeout: 25_000 });
  return press(page, '[data-testid="done"]');
}
async function solveTap(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "choice") return press(page, sel("choice", a.correct));
  if (a.kind === "sequence") {
    for (const id of a.order) if (await page.locator(sel("tile", id)).count()) await press(page, sel("tile", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      const b = page.locator(binSel(it.id, a.pairs[it.id]!));
      if ((await b.getAttribute("aria-pressed")) !== "true" && (await b.getAttribute("aria-disabled")) !== "true") await press(page, binSel(it.id, a.pairs[it.id]!));
    }
    return press(page, '[data-testid="done"]');
  }
}

/* ------------------------------------------------------------------------------------------------ layout / a11y audit (in page) */
const auditPage = (page: Page, state: string) =>
  page.evaluate(([state, CAPTION_SEL]) => {
    const bad: string[] = [];
    const info: string[] = [];
    const vw = innerWidth, vh = innerHeight;
    const de = document.documentElement;
    if (de.scrollWidth > vw + 1) bad.push(`page scrolls in x: ${de.scrollWidth} > ${vw}`);
    if (de.scrollHeight > vh + 1) bad.push(`page scrolls in y: ${de.scrollHeight} > ${vh}`);
    const desc = (e: Element) => {
      const h = e as HTMLElement;
      return `${e.tagName.toLowerCase()}${h.dataset?.testid ? `[${h.dataset.testid}${h.dataset.value ? `=${h.dataset.value}` : h.dataset.index ? `=${h.dataset.index}` : ""}${h.dataset.card ? `@${h.dataset.card}` : ""}]` : `.${String(e.getAttribute("class") ?? "").split(" ")[0]}`}`;
    };
    // visually hidden (sr-only, or the 1 px clip pattern the poster strip uses for its long labels)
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
    const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
    const visibleText = (e: Element): string => {
      let t = "";
      for (const n of Array.from(e.childNodes)) {
        if (n.nodeType === Node.TEXT_NODE) t += n.textContent ?? "";
        else if (n instanceof Element && n.getAttribute("aria-hidden") !== "true" && !(n instanceof SVGElement)) t += ` ${visibleText(n)} `;
      }
      return t;
    };
    const main = document.querySelector('[data-testid="game-screen"]') ?? document.querySelector("main") ?? document.body;
    // 1. every interactive element: a <button> with an aria-label (containing its visible words) and a data-testid
    const interactive = Array.from(main.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex], [role="button"], [onclick]'));
    for (const e of interactive) {
      if (e.tagName === "BUTTON") {
        const lab = e.getAttribute("aria-label")?.trim() ?? "";
        if (!lab) bad.push(`${desc(e)}: button without aria-label`);
        if (!e.dataset.testid) bad.push(`${desc(e)}: button without data-testid`);
        const vis = norm(visibleText(e));
        if (lab && vis && !norm(lab).includes(vis)) bad.push(`${desc(e)}: aria-label "${lab.slice(0, 60)}" does not contain its visible words "${vis.slice(0, 40)}" (WCAG 2.5.3)`);
      } else if (e.getAttribute("tabindex") !== "-1") bad.push(`${desc(e)}: interactive element is not a <button>`);
      if (Number(e.getAttribute("tabindex") ?? 0) > 0) bad.push(`${desc(e)}: positive tabindex`);
      if (e.closest('[aria-hidden="true"]') && e.tabIndex >= 0) bad.push(`${desc(e)}: focusable inside aria-hidden`);
      if (e.getAttribute("draggable") === "true") bad.push(`${desc(e)}: draggable`);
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
    type Lab = { t: string; el: Element; lines: DOMRect[] };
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
      labels.push({ t: txt, el, lines: Array.from(range.getClientRects()).filter((q) => q.width > 0.5) });
    }
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const A = labels[i]!, B = labels[j]!;
        if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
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
    // 5. boxes whose content must fit
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".prompt-text, .prompt-caption, .helper-bubble, .level-chip, .tt-tab, .tt-badge, .tt-scene, .tt-panel, .tt-layout, .tt-case, .tt-quote, .tt-poster, .tt-needs, .tt-note, .tt-card, .tt-tile, .tt-slot, .tt-sort-row, .tt-bin, .tt-check, .reward-sub, .level-up, .reward-title"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": content taller than its box (${el.scrollHeight} > ${el.clientHeight})`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": content wider than its box`);
      const r = el.getBoundingClientRect();
      const c = clipOf(el, r);
      if (c) bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}" clipped by ${c}`);
    }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".tt-tab-sub, .tt-tab-title, .tt-badge-text"))) if (shownEl(el) && el.scrollWidth > el.clientWidth + 1) bad.push(`"${el.textContent}" (${desc(el)}) truncated (${el.scrollWidth} > ${el.clientWidth})`);
    // 6. the live caption is also on screen (deaf / muted players)
    const cap = document.querySelector('[data-testid="live-caption"]')?.textContent?.trim() ?? "";
    let capShown = "";
    if (cap) {
      const vis = Array.from(document.querySelectorAll<HTMLElement>(CAPTION_SEL)).filter((e) => shownEl(e) && e.textContent?.trim() === cap);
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
      if (/\bwrong\b/i.test(cap)) bad.push(`caption says "wrong": "${cap}"`);
    }
    // 7. the hint / model note stays on the board, on screen and readable, after a miss
    const notes = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tt-hint"], [data-testid="tt-model"]'));
    const shownNotes = notes.filter(shownEl);
    if ((state === "after" || state === "helper" || state === "model") && !shownNotes.length) bad.push(`${state}: no hint/model note visible on the board (${notes.length} in the DOM)`);
    if (shownNotes.length > 1) bad.push(`${shownNotes.length} hint notes visible at once (read twice)`);
    for (const nt of shownNotes) if (/\bwrong\b/i.test(nt.textContent ?? "")) bad.push(`hint note says "wrong": "${nt.textContent}"`);
    // 8. model state: the glowing controls; every pressable one labelled "(worked answer)"
    const model = Array.from(document.querySelectorAll<HTMLElement>("button.is-model")).filter(shownEl);
    if (state === "model") {
      const live = model.filter((m) => m.getAttribute("aria-disabled") !== "true");
      if (!live.length) bad.push(`model state: no pressable glowing control (${model.length} glowing)`);
      for (const m of live) if (!/\(worked answer/.test(m.getAttribute("aria-label") ?? "")) bad.push(`model state: ${desc(m)} label lacks "(worked answer)": "${m.getAttribute("aria-label")}"`);
      const others = Array.from(document.querySelectorAll<HTMLElement>(".board button")).filter((e) => shownEl(e) && e.tabIndex >= 0 && e.getAttribute("aria-disabled") !== "true" && !e.classList.contains("is-model"));
      if (others.length) info.push(`model state: other pressable controls: ${others.map(desc).join(", ")}`);
    }
    // 9. scene parts wholly inside the scene's frame
    for (const sc of Array.from(document.querySelectorAll<HTMLElement>(".tt-scene"))) {
      const sr = sc.getBoundingClientRect();
      for (const t of Array.from(sc.querySelectorAll<HTMLElement>(".tt-case, .tt-who, .tt-case-text, .tt-case-tag, .tt-quote, .tt-said-by, .tt-poster, .tt-step, .tt-needs, .tt-need, .tt-need-met, .tt-note"))) {
        if (!shownEl(t)) continue;
        const r = t.getBoundingClientRect();
        if (r.top < sr.top - 1 || r.bottom > sr.bottom + 1 || r.left < sr.left - 1 || r.right > sr.right + 1) bad.push(`${desc(t)} "${t.textContent?.trim().slice(0, 24)}": cut off by the scene frame (top ${Math.round(r.top - sr.top)}, bottom ${Math.round(sr.bottom - r.bottom)}, left ${Math.round(r.left - sr.left)}, right ${Math.round(sr.right - r.right)})`);
      }
    }
    return { bad, info, cap, capShown, model: model.map(desc) };
  }, [state, CAPTION_SEL] as const);

/* ------------------------------------------------------------------------------------------------ the layout sweep */
type Out = Record<string, { bad: string[]; info: string[] }>;
const focusDesc = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  if (!a || a === document.body) return "body";
  return `${a.tagName.toLowerCase()}${a.dataset.testid ? `[${a.dataset.testid}${a.dataset.value ? `=${a.dataset.value}` : a.dataset.index ? `=${a.dataset.index}` : ""}${a.dataset.card ? `@${a.dataset.card}` : ""}]` : `.${String(a.className).split(" ")[0]}`}`;
});
const layoutChunks = chunks(CASES, 3);
for (const vp of VIEWPORTS) {
  layoutChunks.forEach((list, ci) => {
    test(`TTQA layout ${vp.name} c${ci + 1}: ${list.map((c) => c.tag).join(", ")} (start, helper, after miss, model, reward; app fonts and DejaVu; mouse only)`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(900_000);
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
        try {
          await page.waitForTimeout(600);
          await helperGone(page);
          await check(`${c.tag} start`, `${c.tag}-start`, "start");
          const before = await keep(page);
          // first miss (mouse): the diagnosed hint
          await missTap(page, ex, 1);
          const pressed = await focusDesc(page);
          const helper = await page.getByTestId("helper").waitFor({ timeout: 20_000 }).then(() => true, () => false);
          if (!helper) misc.push(`${c.tag}: no helper after the first miss`);
          await page.waitForTimeout(700);
          const capNow = (await page.getByTestId("live-caption").textContent())?.trim() ?? "";
          const isHint = Object.entries(LINES).some(([k, l]) => /^tt\.(hint|help)\./.test(k) && l.text.split(/\{[a-z]+\}/).every((p) => capNow.includes(p.trim())));
          if (!isHint) misc.push(`${c.tag}: first-miss caption is not a tt.hint/help line: "${capNow}"`);
          await check(`${c.tag} helper`, `${c.tag}-helper`, "helper");
          await ready(page);
          await page.waitForTimeout(1200);
          await check(`${c.tag} after`, `${c.tag}-after`, "after");
          const f1 = await focusDesc(page);
          if (f1 !== pressed && f1 !== "body") misc.push(`${c.tag}: a mouse miss moved focus from ${pressed} to ${f1}`);
          const after1 = await keep(page);
          if (JSON.stringify(after1) !== JSON.stringify(before)) misc.push(`${c.tag}: first miss changed council/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after1)}`);
          // what the first miss must show on the board
          if (ex.answer.kind === "choice") {
            const outs = await page.locator('[data-testid="choice"].is-out').count();
            const outTab = await page.locator('[data-testid="choice"].is-out:not([tabindex="-1"])').count();
            const outLabel = await page.locator('[data-testid="choice"].is-out').first().getAttribute("aria-label").catch(() => "");
            if (outs !== 1 || outTab || !/not this one/.test(outLabel ?? "")) misc.push(`${c.tag}: after the first miss ${outs} ruled-out card(s), ${outTab} still in the Tab order, label "${outLabel}"`);
          } else if (ex.answer.kind === "sequence") {
            const filled = await page.locator('[data-testid="slot"].is-filled:not(.is-right)').count();
            const outTab = await page.locator('[data-testid="tile"].is-out:not([tabindex="-1"])').count();
            if (filled) misc.push(`${c.tag}: after the first miss ${filled} wrong tile(s) still in the slots`);
            if (outTab) misc.push(`${c.tag}: a ruled-out tile is still in the Tab order`);
          } else {
            const again = await page.locator(".tt-sort-row.is-again").count();
            const againLive = await page.locator('.tt-sort-row.is-again [data-testid="bin"]:not([aria-disabled="true"])').count();
            if (!again || againLive !== again * 2) misc.push(`${c.tag}: after the first miss ${again} "look again" row(s), ${againLive} live bins`);
          }
          // second miss: the worked model
          await missTap(page, ex, 2);
          await answering(page);
          await expect(page.locator("button.is-model:visible").first()).toBeVisible({ timeout: 25_000 });
          await page.waitForTimeout(1500);
          await check(`${c.tag} model`, `${c.tag}-model`, "model");
          if (ex.answer.kind === "choice") {
            const glow = await page.locator('[data-testid="choice"].is-model').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
            if (JSON.stringify([...glow].sort()) !== JSON.stringify(rightIds(ex).sort())) misc.push(`${c.tag}: model glows ${JSON.stringify(glow)}, accepted ${JSON.stringify(rightIds(ex))}`);
          }
          const after2 = await keep(page);
          if (JSON.stringify(after2) !== JSON.stringify(before)) misc.push(`${c.tag}: second miss changed council/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after2)}`);
          // finishing the model: the reward state
          await finishModel(page, ex);
          await page.waitForTimeout(350);
          if ((await screen(page).count()) && (await page.getByTestId("tt-board").count())) {
            await check(`${c.tag} reward`, `${c.tag}-reward`, "reward");
            const won = await keep(page);
            if (won.council !== "" && Number(won.council) < Number(before.council)) misc.push(`${c.tag}: the council went down after the model (${before.council} → ${won.council})`);
          }
          await nextExercise(page, ex.id);
        } catch (e) { misc.push(`${c.tag}: sweep failed: ${String(e).slice(0, 300)}`); await page.screenshot({ path: `${QA}/layout-${vp.name}-${c.tag}-FAIL.png` }).catch(() => undefined); }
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
  return { ok: (outline || ring) && !hidden && !off, outline, why: `${outline ? `outline ${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}` : "no outline"}; ${ring ? "box-shadow" : "no box-shadow"}${hidden ? "; inside aria-hidden" : ""}${off ? "; off screen" : ""}` };
});
async function key(page: Page, selector: string, notes: string[], tag: string, k: "Enter" | " " = "Enter") {
  const back = await page.evaluate((s) => {
    const a = document.activeElement, t = document.querySelector(s);
    return !!a && !!t && a !== document.body && !!(t.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
  }, selector);
  const stops = await tabTo(page, selector, 80, back);
  const fs = await focusStyle(page);
  if (!fs.ok) notes.push(`${tag}: focus on ${await focusDesc(page)} not visible (${fs.why})`);
  for (let i = 1; i < stops.length; i++) if (stops[i] === "body" && stops[i - 1] === "body") notes.push(`${tag}: Tab stuck on <body> on the way to ${selector}`);
  await page.keyboard.press(k);
  await page.waitForTimeout(160);
}
async function solveKeys(page: Page, ex: Exercise, notes: string[], tag: string, k: "Enter" | " " = "Enter") {
  const a = ex.answer;
  if (a.kind === "choice") return key(page, sel("choice", a.correct), notes, tag, k);
  if (a.kind === "sequence") {
    for (const id of a.order) if (await page.locator(sel("tile", id)).count()) await key(page, sel("tile", id), notes, tag, k);
    return key(page, '[data-testid="done"]', notes, tag, k);
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      const s = binSel(it.id, a.pairs[it.id]!);
      if ((await page.locator(s).getAttribute("aria-pressed")) !== "true" && (await page.locator(s).getAttribute("aria-disabled")) !== "true") await key(page, s, notes, tag, k);
    }
    return key(page, '[data-testid="done"]', notes, tag, k);
  }
}
async function missKeys(page: Page, ex: Exercise, n: 1 | 2, notes: string[], tag: string) {
  const a = ex.answer;
  if (a.kind === "choice") return key(page, sel("choice", await choiceWrong(page, ex, n)), notes, tag);
  if (a.kind === "sequence") {
    for (const t of await slotPlan(page, ex)) await key(page, sel("tile", t), notes, tag);
    const f = await focusDesc(page);
    if (!/\[done\]/.test(f)) notes.push(`${tag}: slots full by keyboard, focus is on ${f}, not Check`);
    return key(page, '[data-testid="done"]', notes, tag);
  }
  if (a.kind === "match") {
    for (const b of await sortWrongs(page, ex)) await key(page, b, notes, tag);
    return key(page, '[data-testid="done"]', notes, tag);
  }
}
async function finishModelKeys(page: Page, ex: Exercise, notes: string[], tag: string) {
  if (ex.answer.kind === "choice") return key(page, '[data-testid="choice"].is-model', notes, tag);
  if (ex.answer.kind === "sequence") for (let i = 0; i < 6 && (await page.locator(".tt-tile.is-model").count()); i++) await key(page, ".tt-tile.is-model", notes, tag);
  return key(page, '[data-testid="done"]', notes, tag);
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
  // logical order: the board's controls in DOM order (top bar first, then the board)
  return seq;
}
for (const [ci, list] of chunks(CASES, 6).entries()) {
  test(`TTQA keyboard k${ci + 1}: ${list.map((c) => c.tag).join(", ")} (Tab/Enter only: start focus, tab cycle, first miss, model, next item; Space on one)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(900_000);
    const errors = collectErrors(page);
    await page.setViewportSize(VP["1280x800"]!);
    const notes: string[] = [];
    const orders: Record<string, string[]> = {};
    for (const c of list) {
      let ex: Exercise;
      try { ex = await start(page, c, true); } catch (e) { notes.push(`${c.tag}: could not start by keyboard: ${String(e).slice(0, 200)}`); continue; }
      await page.waitForTimeout(500);
      const f0 = await focusDesc(page);
      const firstCtl = ex.answer.kind === "choice" ? /\[choice=/ : ex.answer.kind === "sequence" ? /\[(tile|slot)=/ : /\[bin=/;
      if (!firstCtl.test(f0)) notes.push(`${c.tag}: on load focus is on ${f0}, not the board's first control (${firstCtl.source})`);
      orders[c.tag] = await tabCycle(page, notes, c.tag);
      await page.screenshot({ path: `${QA}/kbd-${c.tag}-start.png` });
      try {
        await missKeys(page, ex, 1, notes, `${c.tag} miss1`);
        await ready(page);
        await page.waitForTimeout(400);
        const f1 = await focusDesc(page);
        const f1ok = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return !!a && a !== document.body && a.getAttribute("aria-disabled") !== "true" && a.tabIndex >= 0 && !!a.closest('[data-testid="tt-board"]'); });
        if (!f1ok) notes.push(`${c.tag}: after the first miss focus is on ${f1} (not a usable board control)`);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-after.png` });
        await missKeys(page, ex, 2, notes, `${c.tag} miss2`);
        await answering(page);
        await expect(page.locator("button.is-model:visible").first()).toBeVisible({ timeout: 25_000 });
        await page.waitForTimeout(500);
        const fm = await focusDesc(page);
        const onModel = await page.evaluate(() => !!document.activeElement?.classList.contains("is-model"));
        if (!onModel) notes.push(`${c.tag}: with the model showing, focus is on ${fm}, not the glowing control`);
        const fsm = await focusStyle(page);
        if (onModel && !fsm.outline) notes.push(`${c.tag}: the focused glowing model has no outline (${fsm.why})`);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-model.png` });
        await finishModelKeys(page, ex, notes, `${c.tag} model (focus was ${fm})`);
      } catch (e) { notes.push(`${c.tag}: miss/model by keyboard failed: ${String(e).slice(0, 300)}`); }
      await nextExercise(page, ex.id).catch(() => undefined);
      // the next item, solved right by keyboard (Space for the last case of the chunk: Space must work like Enter)
      if ((await screen(page).count()) && (await page.getByTestId("tt-board").count())) {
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

/* ------------------------------------------------------------------------------------------------ slot board keys: Backspace, choosing a slot */
test("TTQA builder keys: Backspace takes the last tile back, a slot can be chosen by keyboard, a placed tile is taken back by Enter", async ({ page }) => {
  desktopOnly();
  test.setTimeout(300_000);
  const notes: string[] = [];
  const ex = await start(page, caseOf("build-L3"), true);
  if (ex.answer.kind !== "sequence") throw new Error("sequence");
  const filled = () => page.locator('[data-testid="slot"].is-filled').count();
  const free = await freeOf(page, "tile");
  await key(page, sel("tile", free[0]!), notes, "place 1");
  if ((await filled()) !== 1) notes.push(`Enter on a tile: ${await filled()} slots filled`);
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(200);
  if ((await filled()) !== 0) notes.push(`Backspace: ${await filled()} slots still filled`);
  // choose slot 3 (index 2) by keyboard, then place a tile: it must land there
  await key(page, '[data-testid="slot"][data-index="2"]', notes, "choose slot 3");
  const t2 = (await freeOf(page, "tile"))[0]!;
  await key(page, sel("tile", t2), notes, "place into slot 3");
  const in2 = await page.locator('[data-testid="slot"][data-index="2"]').getAttribute("class");
  if (!/is-filled/.test(in2 ?? "")) notes.push(`a tile placed after choosing slot 3 did not land in slot 3 (${in2})`);
  // take it back with Enter on the slot
  await key(page, '[data-testid="slot"][data-index="2"]', notes, "take back");
  if ((await filled()) !== 0) notes.push(`Enter on a placed tile's slot: ${await filled()} slots still filled`);
  writeFileSync(`${QA}/builder-keys.json`, JSON.stringify({ notes }, null, 1));
  expect.soft(notes).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ live regions and the a11y tree */
const watchLive = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __live: { t: number; who: string; text: string }[]; __liveTimer?: number };
  w.__live = [];
  if (w.__liveTimer) window.clearInterval(w.__liveTimer);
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
  w.__liveTimer = window.setInterval(scan, 40);
});
test("TTQA screen reader: every board's accessibility tree (start and model), the text alternative never gives the answer, and what the live regions announce (twice? long?)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const notes: string[] = [];
  const logs: Record<string, unknown> = {};
  const trees: Record<string, string> = {};
  for (const c of CASES) {
    let ex: Exercise;
    try { ex = await start(page, c); } catch (e) { notes.push(`${c.tag}: could not start: ${String(e).slice(0, 160)}`); continue; }
    try {
      const a11y = ((await page.getByTestId("tt-a11y").textContent()) ?? "").trim();
      if (!a11y) notes.push(`${c.tag}: empty text alternative`);
      const a = ex.answer;
      const rightText = a.kind === "choice" ? a.options.filter((o) => rightIds(ex).includes(o.id)).map((o) => o.text) : [];
      for (const t of rightText) if (t && a11y.includes(t)) notes.push(`${c.tag}: text alternative contains the right card "${t}"`);
      trees[c.tag] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
      // regions inside the board that announce
      const boardLive = await page.locator('[data-testid="tt-board"] [aria-live], [data-testid="tt-board"] [role="status"], [data-testid="tt-board"] [role="alert"]').count();
      if (boardLive) notes.push(`INFO ${c.tag}: ${boardLive} live region(s) inside the board`);
      await watchLive(page);
      await missTap(page, ex, 1);
      await ready(page);
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(800);
      trees[`${c.tag} model`] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
      await finishModel(page, ex);
      await page.waitForTimeout(2500);
      const live = await page.evaluate(() => (window as unknown as { __live: { t: number; who: string; text: string }[] }).__live);
      logs[c.tag] = live;
      for (let i = 0; i < live.length; i++) {
        if (live[i]!.text.split(/\s+/).length > 40) notes.push(`${c.tag}: long announcement (${live[i]!.text.split(/\s+/).length} words) by ${live[i]!.who}: "${live[i]!.text.slice(0, 60)}…"`);
        for (let j = i + 1; j < live.length && live[j]!.t - live[i]!.t < 1500; j++)
          if (live[i]!.who !== live[j]!.who && (live[i]!.text.includes(live[j]!.text) || live[j]!.text.includes(live[i]!.text))) notes.push(`${c.tag}: "${live[j]!.text.slice(0, 60)}" announced by ${live[i]!.who} and ${live[j]!.who}`);
      }
      await nextExercise(page, ex.id);
    } catch (e) { notes.push(`${c.tag}: failed: ${String(e).slice(0, 240)}`); }
  }
  writeFileSync(`${QA}/sr-live.json`, JSON.stringify({ notes, logs }, null, 1));
  writeFileSync(`${QA}/sr-trees.txt`, Object.entries(trees).map(([k, v]) => `### ${k}\n${v}`).join("\n\n"));
  expect.soft(notes.filter((n) => !n.startsWith("INFO"))).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ muted rounds: every caption on screen */
const watchCaptions = (page: Page) => page.addInitScript((CAP) => {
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
      const vis = Array.from(document.querySelectorAll<HTMLElement>(CAP)).find((e) => {
        if (e.closest(".sr-only") || e.textContent?.trim() !== text) return false;
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      });
      w.__caps.push({ t: Date.now() - t0, text, shown: vis ? `${vis.dataset.testid ?? vis.className.split(" ")[0]}` : el?.textContent?.trim() === text ? "NOT SHOWN" : "gone before 250 ms" });
    }, 250);
  }, 50);
}, CAPTION_SEL);
async function playRoundTap(page: Page, shots: string, missEvery = 0) {
  for (let i = 0; i < BAND + 1; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page).catch(() => undefined);
    if ((await screen(page).count()) === 0 || !(await page.getByTestId("tt-board").count())) break;
    const ex = await current(page);
    await page.screenshot({ path: `${QA}/${shots}-${i}-${modeOf(ex)}.png` });
    if (missEvery && i % missEvery === 1) { await missTap(page, ex, 1); await ready(page); }
    await solveTap(page, ex);
    await nextExercise(page, ex.id);
  }
}
test("TTQA muted: a whole round from the story (level 0, tutorial) and a level-8 round with misses; every caption (story, between lines, hints, praise, outro, reward) is also on screen; nothing waits for sound", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  await watchCaptions(page);
  const notes: string[] = [];
  const all: Record<string, unknown> = {};
  for (const [lv, vp] of [[0, VP["390x844"]!], [8, VP["863x360"]!]] as const) {
    await page.setViewportSize(vp);
    await setState(page, lv);
    await page.goto("/play/treehouse-talks");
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
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${QA}/muted-L${lv}-reward.png` });
    const a = await auditPage(page, "reward-screen");
    if (a.bad.length) notes.push(...a.bad.map((b) => `L${lv} reward screen: ${b}`));
    const caps = await page.evaluate(() => (window as unknown as { __caps: { t: number; text: string; shown: string }[] }).__caps.splice(0));
    all[`L${lv}`] = caps;
    for (const c of caps) {
      if (c.shown === "NOT SHOWN") notes.push(`L${lv}: caption only in the live region: "${c.text.slice(0, 70)}"`);
      if (/\bwrong\b/i.test(c.text)) notes.push(`L${lv}: caption says "wrong": "${c.text}"`);
    }
    const said = (id: string) => caps.some((c) => c.text.includes(LINES[id]!.text.slice(0, 24)));
    for (const id of ["tt.story.between2", "tt.story.between4", "tt.story.between6"]) if (!said(id)) notes.push(`L${lv}: between line ${id} never captioned`);
    if (!caps.some((c) => /^Let's look together|You used the hint|You followed the model/.test(c.text)) && lv === 8) notes.push(`L8: no praise-after-a-miss line captioned`);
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
  const who = t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}${t.closest(".tt-stage") ? " (board)" : t.closest('[data-testid="helper"]') ? " (helper)" : t.closest(".mascot-slot") ? " (mascot)" : t.closest(".story") ? " (story)" : ""}` : "?";
  return { who, name, infinite: it === Infinity, moves };
}).filter((x) => x.infinite || x.moves));
test("TTQA reduced motion: no looping or moving animation anywhere (board, Snug, helper, background, story) in any inner game state; the press-down transform; the focused model keeps an outline", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(VP["1280x800"]!);
  const found: Record<string, unknown[]> = {};
  const notes: string[] = [];
  for (const c of CASES.filter((x) => ["build-L3", "who-L6", "next-L7-late", "council-L6-4", "stuck-L7-4", "plan-L9-4", "back-L1"].includes(x.tag))) {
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
    // the focused model, arrived at by keyboard: outline and a still glow
    const target = ex.answer.kind === "choice" ? '[data-testid="choice"].is-model' : ex.answer.kind === "sequence" ? ".tt-tile.is-model" : '[data-testid="done"].is-model';
    await page.keyboard.press("Shift+Tab");
    await tabTo(page, target, 40).catch((e) => notes.push(`${c.tag}: model not reachable by Tab: ${String(e).slice(0, 120)}`));
    const fs = await focusStyle(page);
    if (!fs.outline) notes.push(`${c.tag}: reduced motion, focused model has no outline (${fs.why})`);
    await page.screenshot({ path: `${QA}/rm-${c.tag}-model-focus.png` });
    // the :active press-down while a pointer is held on a control
    const btn = page.locator(target).first();
    const box = (await btn.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const tf = await btn.evaluate((e) => getComputedStyle(e).transform);
    await page.mouse.up();
    if (tf !== "none") found[`${c.tag} press`] = [{ who: `${target} (:active)`, name: `transform ${tf}`, infinite: false, moves: true }];
    await page.waitForTimeout(300);
    if (await page.locator('[data-testid="done"].is-model, .tt-tile.is-model, [data-testid="choice"].is-model').count()) await finishModel(page, ex).catch(() => undefined);
    await page.waitForTimeout(200);
    found[`${c.tag} reward`] = await motionAudit(page);
    await nextExercise(page, ex.id);
  }
  await setState(page, 0);
  await page.goto("/play/treehouse-talks");
  const begin = page.getByTestId("story-begin");
  await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
  if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
  for (const t of [600, 3000, 6000]) {
    await page.waitForTimeout(t === 600 ? 600 : 2400);
    found[`story +${t}ms`] = await motionAudit(page);
  }
  await page.screenshot({ path: `${QA}/rm-story.png` });
  writeFileSync(`${QA}/reduced-motion.json`, JSON.stringify({ found, notes }, null, 1));
  const bad = Object.entries(found).flatMap(([k, v]) => (v as { who: string; name: string }[]).map((x) => `${k}: ${x.name} on ${x.who}`));
  expect.soft(bad).toEqual([]);
  expect.soft(notes).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ contrast from pixels */
const lum = ([r, g, b]: readonly number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
const ratio = (a: readonly number[], b: readonly number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
async function grab(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const buf = await page.screenshot({ clip, animations: "disabled" });
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  return { buf, px: (x: number, y: number) => { const i = (Math.min(info.height - 1, Math.max(0, Math.round(y))) * info.width + Math.min(info.width - 1, Math.max(0, Math.round(x)))) * info.channels; return [data[i]!, data[i + 1]!, data[i + 2]!] as const; }, w: info.width, h: info.height };
}
/* Measurement rules (as the Month Planner probe c0282c5): the idle hand is hidden while a pass measures; each reading sits
   between two opaque grabs and is retried after 300 ms (up to 3 times) if the scene changed; visually hidden text (clip
   rect(0 0 0 0) / a 1 px overflow-hidden box, as .sr-only) is skipped; text whose element left the page is not measured;
   stale data-qa-text ids are cleared on every pass. Disabled controls are exempt (WCAG 1.4.3), except the model / kept /
   ruled-out states, which carry information. */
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
async function textContrast(page: Page, tag: string, out: string[], root = ".board") {
  await settleHand(page, true);
  await page.waitForTimeout(50);
  const items = await page.evaluate((root) => {
    const res: { id: number; text: string; color: string; px: number; weight: number; r: { x: number; y: number; width: number; height: number } }[] = [];
    let k = 0;
    for (const e of Array.from(document.querySelectorAll<HTMLElement>("[data-qa-text]"))) delete e.dataset.qaText;
    const clipped = (el: HTMLElement) => {
      for (let e: HTMLElement | null = el; e && e !== document.body; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.clip === "rect(0px, 0px, 0px, 0px)") return true;
        const b = e.getBoundingClientRect();
        if ((b.width <= 1 || b.height <= 1) && cs.overflow !== "visible") return true;
      }
      return false;
    };
    const hiddenUp = (el: HTMLElement) => { for (let e: HTMLElement | null = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return true; } return false; };
    for (const r0 of Array.from(document.querySelectorAll(root))) {
      const walker = document.createTreeWalker(r0, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement as HTMLElement | null;
        if (!el || !n.textContent?.trim() || el.closest(".sr-only") || el instanceof SVGElement || clipped(el) || hiddenUp(el)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const g = range.getBoundingClientRect();
        const r = new DOMRect(g.left + g.width * 0.12, g.top + g.height * 0.2, g.width * 0.76, g.height * 0.6);
        if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        const cs = getComputedStyle(el);
        el.dataset.qaText = String(++k);
        const inactive = !!el.closest('[aria-disabled="true"]:not(.is-model):not(.is-right):not(.is-out):not(.is-on)');
        if (!inactive) res.push({ id: k, text: n.textContent.trim().slice(0, 30), color: cs.color, px: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), r: { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, innerWidth - Math.max(0, r.left)), height: Math.min(r.height, innerHeight - Math.max(0, r.top)) } });
      }
    }
    return res;
  }, root);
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
      if (!(await setClear(it.id, true))) { gone = true; break; }
      const g = await grab(page, it.r);
      await setClear(it.id, false);
      const after = await grab(page, it.r);
      if (!sameShot(before, after)) continue;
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
  // focus already on the target (moved there by the board) means no Tab was pressed: arrive by keyboard (Shift+Tab, Tab)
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
const CONTRAST_TAGS = ["build-L3", "who-L6", "next-L7-late", "council-L6-4", "back-L1", "plan-L9-4"];
for (const vpn of ["1280x800", "390x844", "863x360"]) {
  test(`TTQA contrast ${vpn}: board text ≥ 4.5:1 (3:1 large) from pixels at start, after a miss and with the model; the focus ring ≥ 3:1 on cards, tiles, slots, bins, Check and the model (reduced motion)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(900_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const out: string[] = [];
    const rings: Record<string, unknown> = {};
    await page.setViewportSize(VP[vpn]!);
    for (const c of CASES.filter((x) => CONTRAST_TAGS.includes(x.tag))) {
      try {
        const ex = await start(page, c, true);
        await page.waitForTimeout(400);
        await helperGone(page);
        await textContrast(page, `${vpn} ${c.tag} start`, out);
        const sels = ex.answer.kind === "choice" ? ['[data-testid="choice"]'] : ex.answer.kind === "sequence" ? ['[data-testid="tile"]'] : ['[data-testid="bin"]'];
        for (const s of sels) rings[`${vpn} ${c.tag} ${s}`] = await ringContrast(page, s, `${vpn}-${c.tag}-${s.replace(/\W+/g, "")}`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
        await missTap(page, ex, 1);
        await ready(page);
        await page.waitForTimeout(400);
        await textContrast(page, `${vpn} ${c.tag} after`, out);
        await page.screenshot({ path: `${QA}/contrast-${vpn}-${c.tag}-after.png` });
        if (ex.answer.kind === "sequence" && (await page.locator('[data-testid="slot"]:not([aria-disabled="true"])').count())) rings[`${vpn} ${c.tag} slot`] = await ringContrast(page, '[data-testid="slot"]:not([aria-disabled="true"])', `${vpn}-${c.tag}-slot`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
        await missTap(page, ex, 2);
        await answering(page);
        await page.waitForTimeout(1500);
        await textContrast(page, `${vpn} ${c.tag} model`, out);
        const target = ex.answer.kind === "choice" ? '[data-testid="choice"].is-model' : ex.answer.kind === "sequence" ? ".tt-tile.is-model" : '[data-testid="done"].is-model';
        rings[`${vpn} ${c.tag} model`] = await ringContrast(page, target, `${vpn}-${c.tag}-model`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
        await finishModel(page, ex);
        await page.waitForTimeout(300);
        if (await page.getByTestId("tt-board").count()) await textContrast(page, `${vpn} ${c.tag} reward`, out);
        await nextExercise(page, ex.id);
      } catch (e) { out.push(`${vpn} ${c.tag}: failed: ${String(e).slice(0, 200)}`); }
    }
    writeFileSync(`${QA}/contrast-${vpn}.json`, JSON.stringify({ out, rings }, null, 1));
    expect.soft(out).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ story, tutorial, outro by keyboard */
test("TTQA story by keyboard: Start and Skip reachable by Tab, the tutorial playable by keyboard, the outro skip and the reward buttons reachable; the reward screen in DejaVu", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const notes: string[] = [];
  for (const vp of [VP["1280x800"]!, VP["863x360"]!, VP["360x780"]!]) {
    await page.setViewportSize(vp);
    await setState(page, 0);
    await page.goto("/play/treehouse-talks");
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) {
      await tabTo(page, '[data-testid="story-begin"]', 20).catch((e) => notes.push(`${vp.name}: story Start not reachable by Tab: ${String(e).slice(0, 200)}`));
      await page.keyboard.press("Enter");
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
    for (let i = 1; i < BAND + 1; i++) {
      if ((await screen(page).count()) === 0) break;
      await ready(page).catch(() => undefined);
      if ((await screen(page).count()) === 0 || !(await page.getByTestId("tt-board").count())) break;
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
    const out: string[] = [];
    await textContrast(page, "reward", out, ".reward-wrap");
    notes.push(...out);
    for (const v of [VP["390x844"]!, VP["863x360"]!, VP["915x412"]!]) {
      await page.setViewportSize(v);
      await page.waitForTimeout(400);
      const r = await auditPage(page, "reward-screen");
      notes.push(...r.bad.map((b) => `${v.name} reward: ${b}`));
      await page.screenshot({ path: `${QA}/reward-${v.name}.png` });
      const tag = await page.addStyleTag({ content: CI_FONT });
      await page.waitForTimeout(250);
      const d = await auditPage(page, "reward-screen");
      notes.push(...d.bad.map((b) => `${v.name} reward [DejaVu]: ${b}`));
      await page.screenshot({ path: `${QA}/reward-${v.name}-dejavu.png` });
      await tag.evaluate((e) => (e as Element).remove());
    }
    await page.setViewportSize(vp);
  }
  writeFileSync(`${QA}/story-keyboard.json`, JSON.stringify({ notes }, null, 1));
  expect.soft(notes).toEqual([]);
});
