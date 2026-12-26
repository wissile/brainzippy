import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { twoSidesBridge } from "../src/games/two-sides-bridge/definition";
import { BAND, FORMS, cardsOf, formOf, lampsOf, nameScOf, type Form } from "../src/games/two-sides-bridge/generator";
import { FEEL_WORD } from "../src/games/two-sides-bridge/bank";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Snug's Two-Sides Bridge (ages 6–9, prefix tb). It shares no code with
 * two-sides-bridge.spec.ts. Built on the month-planner probe (c0282c5: stale data-qa-text ids cleared every pass,
 * visually hidden text skipped, a stability retry for every pixel reading, the idle hand hidden while measuring, focus
 * rings reached by Shift+Tab then Tab) and Pretend Shop's keyboard checks.
 * The layout sweep plays by tap only. For every inner game, at the start, with the first-miss helper, after it, with
 * the worked model and in the solved state, it audits: no page or panel scroll; every control a <button> with an
 * aria-label and a data-testid, on screen, unclipped, uncovered (centre + four inner points), ≥ 64 px on the board
 * (44 px elsewhere); no two controls overlapping; text ≥ 12 px, unclipped, not overlapping other text; scene parts
 * inside their frames; the live caption also shown on screen; a miss never takes a plank, a star or the level. Each
 * state is measured in the app fonts and again with DejaVu Sans forced (CI's fallback). Also: real Tab / Enter / Space
 * play (start focus, Tab cycle, no traps, focus moved only for keyboard users), screen-reader trees and live regions,
 * captions over whole muted rounds (the reward caption counts as on screen), reduced motion, text, focus-ring and
 * model-glow contrast from pixels, the Help Signal's reassurance, and the story / tutorial / outro / reward by keyboard.
 * Synthetic profile only. Desktop project only (viewports set explicitly). Findings are written as JSON under
 * reviewDir("two-sides-bridge-qa") and soft-asserted, so one run reports every defect.
 */
const QA = reviewDir("two-sides-bridge-qa");
mkdirSync(QA, { recursive: true });
const ID = "two-sides-bridge";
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
const VOICE = JSON.parse(readFileSync(new URL("../src/games/two-sides-bridge/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> };
const LINES = VOICE.lines;
const SEED = 4186;
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string | number) => `[data-testid="${testid}"][data-value="${v}"]`;
const PAIRS: readonly Form[] = ["sides", "joke", "help"];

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
interface Case { tag: string; level: number; form: Form; want?: (e: Exercise) => boolean }
const CASES: Case[] = [
  { tag: "name-L1", level: 1, form: "name", want: (e) => !e.params?.plank && nameScOf(e).set === "first" },
  { tag: "name4-L4", level: 4, form: "name", want: (e) => !e.params?.plank && nameScOf(e).set !== "first" },
  { tag: "which-L0", level: 0, form: "which" },
  { tag: "sides-L1", level: 1, form: "sides" },
  { tag: "joke-L8", level: 8, form: "joke" },
  { tag: "help-L2", level: 2, form: "help" },
  { tag: "listen-L3", level: 3, form: "listen" },
  { tag: "ask-L6", level: 6, form: "ask" },
  { tag: "sorry-L5", level: 5, form: "sorry" },
  { tag: "missing-L11", level: 11, form: "missing" },
  { tag: "sort2-L7", level: 7, form: "sort", want: (e) => lampsOf(e) === 2 },
  { tag: "sort3-L9", level: 9, form: "sort", want: (e) => lampsOf(e) === 3 && cardsOf(e).some((c) => c.level === "now") },
  { tag: "another-L10", level: 10, form: "another" },
  { tag: "plank-L0", level: 0, form: "name", want: (e) => !!e.params?.plank },
];
const caseOf = (tag: string) => CASES.find((c) => c.tag === tag)!;
const chunks = <T,>(xs: readonly T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** Resume a round at `level` whose current item is the first `form` item matching `want`, with two items solved. */
async function startAt(page: Page, c: Case, viaKeyboard = false): Promise<Exercise> {
  let s = SEED;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === c.level + 1 && formOf(e) === c.form && !e.tutorial && (c.want ?? (() => true))(e);
  let round = buildRound(twoSidesBridge, { level: c.level, seed: s });
  for (let g = 0; g < 400 && !(ex = round.exercises.find(ok)); g++) round = buildRound(twoSidesBridge, { level: c.level, seed: ++s });
  if (!ex) throw new Error(`no ${c.tag}`);
  const n = ex.closer ? BAND - 1 : 2;
  const results = round.exercises.filter((e) => e.difficulty === c.level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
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
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number } | null);
  const all = r ? buildRound(twoSidesBridge, { level: r.level, seed: r.seed }).exercises : [];
  const ex = all.find((e) => e.id === id) ?? twoSidesBridge.exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`exercise ${id} not found`);
  return ex;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}
/** What a miss must never take away: planks, stars, the level. */
const keep = (page: Page) => page.evaluate(() => ({
  planks: document.querySelector('[data-testid="bridge-progress"]')?.getAttribute("data-done") ?? "",
  stars: document.querySelector('[data-testid="stars"]')?.getAttribute("data-done") ?? "",
  level: document.querySelector('[data-testid="level"]')?.textContent ?? "",
}));

/* ------------------------------------------------------------------------------------------------ answers */
type Pairs = Record<string, string>;
const fitsOf = (ex: Exercise) => {
  const a = ex.answer;
  if (a.kind !== "match") throw new Error("match");
  return (item: string, t: string) => a.pairs[item] === t || !!a.accept?.[item]?.includes(t);
};
const freeChoices = (page: Page) => page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
/** A wrong answer for miss n, using only what is still pressable. */
async function wrongFor(page: Page, ex: Exercise, n: 1 | 2): Promise<string | Pairs> {
  const a = ex.answer;
  if (a.kind === "choice") {
    const right = new Set([a.correct, ...(a.also ?? [])]);
    const free = (await freeChoices(page)).filter((v) => !right.has(v));
    if (!free.length) throw new Error("no wrong choice left");
    return free[0]!;
  }
  if (a.kind !== "match") throw new Error(a.kind);
  const fits = fitsOf(ex);
  if (formOf(ex) === "sort") {
    const first = (await page.locator('[data-testid="item"]').first().getAttribute("data-value"))!;
    const bad = a.targets.map((t) => t.id).filter((t) => !fits(first, t));
    const v: Pairs = {};
    for (const it of a.items) if ((await page.locator(sel("item", it.id)).count()) > 0) v[it.id] = a.pairs[it.id]!;
    v[first] = bad[Math.min(n - 1, bad.length - 1)]!;
    return v;
  }
  const [A, B] = [a.items[0]!.id, a.items[1]!.id];
  if (n === 1) return { [A]: a.pairs[B]!, [B]: a.pairs[A]! };
  const ids = a.targets.map((t) => t.id);
  const nfA = ids.filter((t) => !fits(A, t));
  const nfB = ids.filter((t) => !fits(B, t));
  const a2 = nfA.find((t) => t !== a.pairs[B]) ?? nfA[0]!;
  const b2 = nfB.find((t) => t !== a2 && t !== a.pairs[A]) ?? nfB.find((t) => t !== a2)!;
  return { [A]: a2, [B]: b2 };
}
async function giveTap(page: Page, v: Pairs) {
  for (const [friend, card] of Object.entries(v)) {
    if ((await page.locator(`${sel("friend", friend)}.is-ok`).count()) > 0) continue;
    await press(page, sel("choice", card));
    await press(page, sel("friend", friend));
  }
}
async function sortTap(page: Page, v: Pairs) {
  for (const [card, lamp] of Object.entries(v)) {
    if ((await page.locator(sel("item", card)).count()) === 0) continue;
    await press(page, sel("item", card));
    await press(page, sel("target", lamp));
  }
  await press(page, '[data-testid="done"]');
}
async function answerTap(page: Page, ex: Exercise, v: string | Pairs) {
  if (typeof v === "string") return press(page, sel("choice", v));
  if (formOf(ex) === "sort") return sortTap(page, v);
  return giveTap(page, v);
}
const rightOf = (ex: Exercise): string | Pairs => (ex.answer.kind === "choice" ? ex.answer.correct : (ex.answer as { pairs: Pairs }).pairs);
async function missTap(page: Page, ex: Exercise, n: 1 | 2) { await answerTap(page, ex, await wrongFor(page, ex, n)); }
async function finishModel(page: Page, ex: Exercise) {
  if (ex.answer.kind === "choice") return press(page, '[data-testid="choice"].is-model');
  return answerTap(page, ex, rightOf(ex));
}

/* ------------------------------------------------------------------------------------------------ the page audit */
const CAPTION_SHOWN = '[data-testid="speech-bubble"], .subtitle p, .helper-bubble, .prompt-caption, .speech-bubble, [data-testid="reward-caption"]';
const auditPage = (page: Page, state: string) =>
  page.evaluate(({ state, CAPTION_SHOWN }) => {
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
    // 0. nothing inside scrolls (the screen never scrolls)
    for (const el of Array.from(main.querySelectorAll<HTMLElement>("*"))) {
      const cs = getComputedStyle(el);
      if (!/(auto|scroll)/.test(cs.overflowY + cs.overflowX)) continue;
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(`${desc(el)} scrolls (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight})`);
    }
    // 1. every interactive element: a <button> with an aria-label and a data-testid
    for (const e of Array.from(main.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex], [role="button"], [onclick]'))) {
      if (e.tagName === "BUTTON") {
        if (!e.getAttribute("aria-label")?.trim()) bad.push(`${desc(e)}: button without aria-label`);
        if (!e.dataset.testid) bad.push(`${desc(e)}: button without data-testid`);
      } else if (e.getAttribute("tabindex") !== "-1") bad.push(`${desc(e)}: interactive element is not a <button>`);
      if (Number(e.getAttribute("tabindex") ?? 0) > 0) bad.push(`${desc(e)}: positive tabindex`);
      if (e.closest('[aria-hidden="true"]') && e.tabIndex >= 0) bad.push(`${desc(e)}: focusable inside aria-hidden`);
    }
    // 2. controls: size (64 px on the board, 44 px elsewhere), on screen, unclipped, uncovered, Tab order
    const controls = Array.from(document.querySelectorAll<HTMLElement>("button, a[href]")).filter(shownEl);
    for (const e of controls) {
      const r = e.getBoundingClientRect();
      const n = desc(e);
      const onBoard = !!e.closest(".tb-wrap");
      const min = Math.min(r.width, r.height);
      if (onBoard && min < 63.5) bad.push(`${n}: board target ${Math.round(r.width)}x${Math.round(r.height)} px (< 64)`);
      else if (!onBoard && min < 43.5) bad.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< 44)`);
      else if (!onBoard && min < 63.5) info.push(`${n}: chrome target ${Math.round(r.width)}x${Math.round(r.height)} px (< 64 aim)`);
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) { bad.push(`${n}: off screen x ${Math.round(r.left)}–${Math.round(r.right)}/${vw}, y ${Math.round(r.top)}–${Math.round(r.bottom)}/${vh}`); continue; }
      const clip = clipOf(e, r);
      if (clip) { bad.push(`${n}: clipped by ${clip}`); continue; }
      for (const [fx, fy] of [[0.5, 0.5], [0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]] as const) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !(hit === e || e.contains(hit))) {
          const helperCover = !!hit?.closest('[data-testid="helper"]');
          const mark = !!hit?.closest(".tb-mark");
          (helperCover && state === "helper" ? info : mark ? info : bad).push(`${n}: covered at (${fx.toFixed(2)},${fy.toFixed(2)}) by ${hit ? desc(hit) : "nothing"}${helperCover ? " [helper]" : ""}`);
          break;
        }
      }
      const enabled = e.getAttribute("aria-disabled") !== "true" && !(e as HTMLButtonElement).disabled;
      if (enabled && e.tabIndex < 0) bad.push(`${n}: enabled but out of the Tab order`);
      if (!enabled && e.tabIndex >= 0 && onBoard) info.push(`${n}: aria-disabled but still in the Tab order`);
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
    // 5. boxes whose words must fit
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".prompt-text, .prompt-caption, .helper-bubble, .level-chip, .tb-card-text, .tb-item-text, .tb-lamp-word, .tb-name, .tb-sign, .tb-chip-word, .tb-slot-word, .tb-said, .tb-problem-text, .tb-ready-word"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      const em = parseFloat(cs.fontSize);
      if (el.scrollHeight > el.clientHeight + Math.max(2, em * 0.3) && cs.overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": words taller than their box`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": words wider than their box`);
      if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) bad.push(`${desc(el)} truncated with an ellipsis`);
    }
    // 6. the live caption is also on screen (deaf or muted players)
    const cap = document.querySelector('[data-testid="live-caption"]')?.textContent?.trim() ?? "";
    let capShown = "";
    if (cap) {
      const vis = Array.from(document.querySelectorAll<HTMLElement>(CAPTION_SHOWN)).filter((e) => shownEl(e) && e.textContent?.trim() === cap);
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
    // 7. model state: at least one glowing control; every glowing control says so in its name; nothing else pressable
    const model = Array.from(document.querySelectorAll<HTMLElement>(".tb-wrap button.is-model")).filter(shownEl);
    if (state === "model") {
      if (model.length === 0) bad.push("model state: no glowing control");
      for (const m of model) if (!/glowing/i.test(m.getAttribute("aria-label") ?? "")) info.push(`model state: ${desc(m)} glows but its name doesn't say so ("${m.getAttribute("aria-label")}")`);
      const live = Array.from(document.querySelectorAll<HTMLElement>(".tb-wrap button")).filter((e) => shownEl(e) && e.tabIndex >= 0 && e.getAttribute("aria-disabled") !== "true");
      const notModel = live.filter((e) => !e.classList.contains("is-model"));
      if (notModel.length) info.push(`model state: other pressable controls: ${notModel.map(desc).join(", ")}`);
    }
    // 8. parts wholly inside their frames
    const inside = (frameSel: string, partSel: string) => {
      for (const fr of Array.from(document.querySelectorAll<HTMLElement>(frameSel))) {
        if (!shownEl(fr)) continue;
        const fb = fr.getBoundingClientRect();
        for (const t of Array.from(fr.querySelectorAll<HTMLElement>(partSel))) {
          if (!shownEl(t)) continue;
          const r = t.getBoundingClientRect();
          if (r.top < fb.top - 1 || r.bottom > fb.bottom + 1 || r.left < fb.left - 1 || r.right > fb.right + 1) bad.push(`${desc(t)} sticks out of ${desc(fr)} (t ${Math.round(r.top - fb.top)}, b ${Math.round(fb.bottom - r.bottom)}, l ${Math.round(r.left - fb.left)}, r ${Math.round(fb.right - r.right)})`);
        }
      }
    };
    inside(".tb-scene", ".tb-critter, .tb-bubble, .tb-problem, .tb-grownup, .tb-ask-chip, .tb-name, .tb-said, .tb-problem-text");
    inside(".tb-friend", ".tb-thought-pic, .tb-friend-critter, .tb-name, .tb-feel-row, .tb-slot");
    inside(".tb-lamp", ".tb-lamp-art, .tb-lamp-word, .tb-lamp-in");
    inside(".tb-card, .tb-item", ".tb-card-art, .tb-card-text, .tb-item-pic, .tb-item-text");
    inside(".tb-strip", ".tb-sign, .tb-planks");
    inside(".tb-pair", ".tb-event, .tb-friend");
    return { bad, info, cap, capShown, model: model.map(desc) };
  }, { state, CAPTION_SHOWN });

/* ------------------------------------------------------------------------------------------------ the layout sweep */
type Out = Record<string, { bad: string[]; info: string[] }>;
const LAYOUT_CHUNKS = chunks(CASES, 5);
for (const vp of VIEWPORTS) {
  LAYOUT_CHUNKS.forEach((list, ci) => {
    test(`TBQA layout ${vp.name} c${ci + 1}: ${list.map((c) => c.tag).join(", ")} (start, helper, after miss, model, solved; app fonts and DejaVu; tap only)`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(1_200_000);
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
        try { ex = await startAt(page, c); } catch (e) { misc.push(`${c.tag}: could not start: ${String(e).slice(0, 200)}`); continue; }
        try {
          await page.waitForTimeout(600);
          await check(`${c.tag} start`, `${c.tag}-start`, "start");
          const before = await keep(page);
          await missTap(page, ex, 1);
          const helper = await page.getByTestId("helper").waitFor({ timeout: 20_000 }).then(() => true, () => false);
          if (!helper) misc.push(`${c.tag}: no helper after the first miss`);
          await page.waitForTimeout(700);
          const capNow = (await page.getByTestId("live-caption").textContent())?.trim() ?? "";
          if (/wrong|no!|incorrect/i.test(capNow)) misc.push(`${c.tag}: first-miss caption sounds punitive: "${capNow}"`);
          await check(`${c.tag} helper`, `${c.tag}-helper`, "helper");
          await ready(page);
          await page.waitForTimeout(1000);
          await check(`${c.tag} after`, `${c.tag}-after`, "after");
          const after1 = await keep(page);
          if (JSON.stringify(after1) !== JSON.stringify(before)) misc.push(`${c.tag}: the first miss changed planks/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after1)}`);
          if (ex.answer.kind === "choice") {
            const outs = await page.locator('[data-testid="choice"].is-out').count();
            const outTab = await page.locator('[data-testid="choice"].is-out:not([tabindex="-1"])').count();
            if (outs !== 1 || outTab) misc.push(`${c.tag}: after the first miss ${outs} ruled-out card(s), ${outTab} still in the Tab order`);
          }
          await missTap(page, ex, 2);
          await answering(page);
          await expect(page.locator(".tb-wrap button.is-model:visible").first()).toBeVisible({ timeout: 25_000 });
          await page.waitForTimeout(1500);
          await check(`${c.tag} model`, `${c.tag}-model`, "model");
          const after2 = await keep(page);
          if (JSON.stringify(after2) !== JSON.stringify(before)) misc.push(`${c.tag}: the second miss changed planks/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after2)}`);
          await finishModel(page, ex);
          await page.waitForTimeout(350);
          if ((await screen(page).count()) && (await page.getByTestId("tb-board").count())) {
            await check(`${c.tag} solved`, `${c.tag}-solved`, "solved");
            const won = await keep(page);
            if (Number(won.planks) < Number(before.planks)) misc.push(`${c.tag}: planks went down after the model (${before.planks} → ${won.planks})`);
          }
          await nextExercise(page, ex.id);
        } catch (e) { misc.push(`${c.tag}: flow failed: ${String(e).slice(0, 300)}`); }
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
  if (!a || a === document.body) return { ok: false, outline: false, why: "nothing focused" };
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
/** Keyboard answer: a card (pick); card → friend (two friends, checking focus moves to a friend); card → lamp, then Ready. */
async function answerKeys(page: Page, ex: Exercise, v: string | Pairs, notes: string[], tag: string, k: "Enter" | " " = "Enter") {
  if (typeof v === "string") return key(page, sel("choice", v), notes, tag, k);
  if (formOf(ex) === "sort") {
    for (const [card, lamp] of Object.entries(v)) {
      if ((await page.locator(sel("item", card)).count()) === 0) continue;
      await key(page, sel("item", card), notes, tag, k);
      await page.waitForTimeout(120);
      const f = await focusDesc(page);
      if (!/\[target=/.test(f)) notes.push(`${tag}: after picking up a problem card by ${k === " " ? "Space" : "Enter"} focus is on ${f}, not a lamp`);
      await key(page, sel("target", lamp), notes, tag, k);
    }
    return key(page, '[data-testid="done"]', notes, tag, k);
  }
  for (const [friend, card] of Object.entries(v)) {
    if ((await page.locator(`${sel("friend", friend)}.is-ok`).count()) > 0) continue;
    await key(page, sel("choice", card), notes, tag, k);
    await page.waitForTimeout(120);
    const f = await focusDesc(page);
    if (!/\[friend=/.test(f)) notes.push(`${tag}: after picking up a card by ${k === " " ? "Space" : "Enter"} focus is on ${f}, not a friend`);
    await key(page, sel("friend", friend), notes, tag, k);
  }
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
  // visual order: board stops should run top-to-bottom / left-to-right within the board (no jumps backwards by a row)
  return seq;
}
for (const [ci, list] of chunks(CASES, 7).entries()) {
  test(`TBQA keyboard k${ci + 1}: ${list.map((c) => c.tag).join(", ")} (Tab/Enter only: start focus, Tab cycle, first miss, model with ring, next item; Space on one)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(VP["1280x800"]!);
    const notes: string[] = [];
    const orders: Record<string, string[]> = {};
    for (const c of list) {
      let ex: Exercise;
      try { ex = await startAt(page, c, true); } catch (e) { notes.push(`${c.tag}: could not start by keyboard: ${String(e).slice(0, 200)}`); continue; }
      try {
        await page.waitForTimeout(500);
        const f0 = await focusDesc(page);
        const firstCtl = formOf(ex) === "sort" ? /\[item=/ : /\[choice=/;
        if (!firstCtl.test(f0)) notes.push(`${c.tag}: on load focus is on ${f0}, not the board's first control`);
        orders[c.tag] = await tabCycle(page, notes, c.tag);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-start.png` });
        await answerKeys(page, ex, await wrongFor(page, ex, 1), notes, `${c.tag} miss1`);
        await ready(page);
        await page.waitForTimeout(400);
        const f1 = await focusDesc(page);
        const cls1 = await page.evaluate(() => `${document.activeElement?.className ?? ""} ${document.activeElement?.getAttribute("aria-disabled") ?? ""}`);
        if (f1 === "body" || /is-out|true$/.test(cls1)) notes.push(`${c.tag}: after the first miss focus is on ${f1} (${cls1.trim()})`);
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-after.png` });
        await answerKeys(page, ex, await wrongFor(page, ex, 2), notes, `${c.tag} miss2`);
        await answering(page);
        await expect(page.locator(".tb-wrap button.is-model:visible").first()).toBeVisible({ timeout: 25_000 });
        await page.waitForTimeout(500);
        const fm = await focusDesc(page);
        const onModel = await page.evaluate(() => !!document.activeElement?.classList.contains("is-model"));
        if (!onModel) notes.push(`${c.tag}: with the model showing, focus is on ${fm}, not a glowing control`);
        else {
          // normal motion: the glow animates its box-shadow; the focus outline must still be there
          const fs = await focusStyle(page);
          if (!fs.outline) notes.push(`${c.tag}: the focused glowing control has no focus outline under normal motion (${fs.why})`);
        }
        await page.screenshot({ path: `${QA}/kbd-${c.tag}-model.png` });
        await answerKeys(page, ex, rightOf(ex), notes, `${c.tag} model (focus was ${fm})`);
      } catch (e) { notes.push(`${c.tag}: miss/model by keyboard failed: ${String(e).slice(0, 300)}`); }
      await nextExercise(page, ex.id).catch(() => undefined);
      if ((await screen(page).count()) && (await page.getByTestId("tb-board").count())) {
        await ready(page).catch(() => undefined);
        const nx = await current(page).catch(() => null);
        if (nx) try {
          await page.waitForTimeout(300);
          const fn = await focusDesc(page);
          if (fn === "body") notes.push(`${c.tag} next ${formOf(nx)}: focus lost to <body> on the new item`);
          await answerKeys(page, nx, rightOf(nx), notes, `${c.tag} next ${formOf(nx)}`, c === list.at(-1) ? " " : "Enter");
          await nextExercise(page, nx.id);
        } catch (e) { notes.push(`${c.tag} next ${formOf(nx)}: not solvable by keyboard: ${String(e).slice(0, 300)}`); }
      }
    }
    if (errors.length) notes.push(...errors.map((e) => `console: ${e}`));
    writeFileSync(`${QA}/keyboard-k${ci + 1}.json`, JSON.stringify({ notes, orders }, null, 1));
    expect.soft(notes).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ pointer modality */
test("TBQA pointer: a mouse or touch player's focus is never moved by the board (start, after a pick-up, after a miss, in the model) on pick, two-friend and Help Signal boards; Escape drops a picked-up card", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  const notes: string[] = [];
  await page.setViewportSize(VP["1280x800"]!);
  const moved = () => page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    if (!a || a === document.body) return "";
    return `${a.dataset.testid ?? a.tagName}${a.dataset.value ? `=${a.dataset.value}` : ""}${a.matches(":focus-visible") ? " (focus-visible)" : ""}`;
  });
  for (const tag of ["sorry-L5", "sides-L1", "sort3-L9"]) {
    const c = caseOf(tag);
    const ex = await startAt(page, c);
    await page.waitForTimeout(900);
    const f0 = await moved();
    if (/^(choice|item|friend|target)/.test(f0)) notes.push(`${tag}: at the start a pointer player's focus was moved to ${f0}`);
    if (ex.answer.kind === "match") {
      const first = formOf(ex) === "sort" ? sel("item", ex.answer.items[0]!.id) : sel("choice", ex.answer.targets[0]!.id);
      await press(page, first);
      await page.waitForTimeout(300);
      const f1 = await moved();
      if (/^(friend|target)/.test(f1)) notes.push(`${tag}: a tap pick-up moved focus to ${f1}`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(150);
      const still = await page.locator(`${first}[aria-pressed="true"]`).count();
      if (still && formOf(ex) !== "sort") notes.push(`${tag}: Escape did not drop the picked-up card`);
      if (still) await press(page, first);
    }
    await page.mouse.click(4, 4);
    const lastClicked = typeof (await wrongFor(page, ex, 1)) === "string" ? null : "x";
    await missTap(page, ex, 1);
    await ready(page);
    await page.waitForTimeout(500);
    const f2 = await moved();
    if (/focus-visible/.test(f2)) notes.push(`${tag}: after a pointer miss focus shows a ring on ${f2}`);
    if (lastClicked && /^(choice|item)/.test(f2)) notes.push(`INFO ${tag}: after a pointer miss focus sits on ${f2}`);
    await missTap(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(800);
    const f3 = await moved();
    if (/focus-visible/.test(f3) || /is-model/.test(await page.evaluate(() => document.activeElement?.className ?? ""))) notes.push(`${tag}: in the model a pointer player's focus was moved to ${f3}`);
    await finishModel(page, ex);
    await nextExercise(page, ex.id);
  }
  writeFileSync(`${QA}/pointer.json`, JSON.stringify({ notes }, null, 1));
  expect.soft(notes.filter((n) => !n.startsWith("INFO"))).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ screen reader */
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
test("TBQA screen reader: accessibility trees (start, model), names describe actions, scene text never gives the answer, live regions brief and not doubled", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  const notes: string[] = [];
  const logs: Record<string, unknown> = {};
  const trees: Record<string, string> = {};
  for (const c of CASES) {
    let ex: Exercise;
    try { ex = await startAt(page, c); } catch (e) { notes.push(`${c.tag}: could not start: ${String(e).slice(0, 160)}`); continue; }
    try {
      trees[c.tag] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
      const names = await page.locator(".tb-wrap button").evaluateAll((els) => els.map((e) => `${(e as HTMLElement).dataset.testid}|${e.getAttribute("aria-label") ?? ""}`));
      for (const n of names) {
        const [tid, label] = n.split("|") as [string, string];
        if (tid !== "choice" && !/press|choose|check|lamp/i.test(label) && tid !== "friend") notes.push(`INFO ${c.tag}: ${tid} name "${label}" names no action`);
      }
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
      for (const l of live) if (l.text.split(/\s+/).length > 30) notes.push(`${c.tag}: long live announcement by ${l.who} (${l.text.split(/\s+/).length} words): "${l.text.slice(0, 80)}"`);
      for (let i = 0; i < live.length; i++)
        for (let j = i + 1; j < live.length && live[j]!.t - live[i]!.t < 1500; j++) {
          if (live[i]!.who === live[j]!.who) continue;
          if (live[i]!.text.includes(live[j]!.text) || live[j]!.text.includes(live[i]!.text)) notes.push(`${c.tag}: "${live[j]!.text.slice(0, 60)}" announced by ${live[i]!.who} and ${live[j]!.who}`);
          else notes.push(`INFO ${c.tag}: two live regions within ${live[j]!.t - live[i]!.t} ms: ${live[i]!.who} "${live[i]!.text.slice(0, 40)}" / ${live[j]!.who} "${live[j]!.text.slice(0, 40)}"`);
        }
      await nextExercise(page, ex.id);
    } catch (e) { notes.push(`${c.tag}: flow failed: ${String(e).slice(0, 200)}`); }
  }
  writeFileSync(`${QA}/sr-live.json`, JSON.stringify({ notes, logs }, null, 1));
  writeFileSync(`${QA}/sr-trees.txt`, Object.entries(trees).map(([k, v]) => `### ${k}\n${v}`).join("\n\n"));
  expect.soft(notes.filter((n) => !n.startsWith("INFO"))).toEqual([]);
});

/** No browser: the text alternative of a Feeling Words / Two Sides scene names the clue, never the answer. */
test("TBQA text alternatives never give the answer (Feeling Words and Two Sides, 12 levels × 30 seeds)", () => {
  const notes: string[] = [];
  for (let lv = 0; lv <= 11; lv++)
    for (let s = 0; s < 30; s++)
      for (const e of buildRound(twoSidesBridge, { level: lv, seed: 900 + s }).exercises) {
        const f = formOf(e);
        const d = e.a11yDescription ?? "";
        if (f === "name" && e.answer.kind === "choice") {
          const scene = d.split("Feeling cards:")[0]!.toLowerCase();
          for (const id of [e.answer.correct, ...(e.answer.also ?? [])]) {
            const w = String(FEEL_WORD[id as keyof typeof FEEL_WORD] ?? id).toLowerCase();
            if (new RegExp(`\\b${w}\\b`).test(scene)) notes.push(`L${lv} ${e.id}: scene text names the answer "${w}": ${scene}`);
          }
        }
        if (f === "sides" && e.answer.kind === "match") {
          const scene = d.split("Feeling cards:")[0]!.toLowerCase();
          for (const it of e.answer.items) {
            const w = String(FEEL_WORD[e.answer.pairs[it.id] as keyof typeof FEEL_WORD] ?? "").toLowerCase();
            if (w && new RegExp(`might feel ${w}`).test(scene)) notes.push(`L${lv} ${e.id}: scene text says "might feel ${w}"`);
          }
        }
      }
  writeFileSync(`${QA}/a11y-answers.json`, JSON.stringify({ notes: [...new Set(notes)] }, null, 1));
  expect.soft([...new Set(notes)].slice(0, 20)).toEqual([]);
  expect(FORMS.length).toBe(11);
});

/* ------------------------------------------------------------------------------------------------ muted rounds: every caption on screen */
const watchCaptions = (page: Page) => page.addInitScript((shownSel) => {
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
      const vis = Array.from(document.querySelectorAll<HTMLElement>(shownSel)).find((e) => {
        if (e.closest(".sr-only") || e.textContent?.trim() !== text) return false;
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      });
      w.__caps.push({ t: Date.now() - t0, text, shown: vis ? `${vis.className.split(" ")[0]}` : el?.textContent?.trim() === text ? "NOT SHOWN" : "gone before 250 ms" });
    }, 250);
  }, 50);
}, CAPTION_SHOWN);
async function playRoundTap(page: Page, shots: string, missEvery = 0) {
  const forms: string[] = [];
  for (let i = 0; i < BAND + 1; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page).catch(() => undefined);
    if ((await screen(page).count()) === 0 || !(await page.getByTestId("tb-board").count())) break;
    const ex = await current(page);
    forms.push(formOf(ex));
    await page.screenshot({ path: `${QA}/${shots}-${i}-${formOf(ex)}.png` });
    if (missEvery && i % missEvery === 1) { await missTap(page, ex, 1); await ready(page); }
    await answerTap(page, ex, rightOf(ex));
    await nextExercise(page, ex.id);
  }
  return forms;
}
for (const [lv, vpn] of [[0, "390x844"], [9, "863x360"]] as const) {
  test(`TBQA muted L${lv} at ${vpn}: a whole round${lv === 0 ? " from the story (tutorial)" : " with misses"}; every caption (story, hints, praise, between lines, outro, reward) is on screen; nothing waits for sound`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(900_000);
    const errors = collectErrors(page);
    await watchCaptions(page);
    const notes: string[] = [];
    await page.setViewportSize(VP[vpn]!);
    await setState(page, lv);
    await page.goto(`/play/${ID}`);
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
    if (lv === 0) {
      await page.waitForTimeout(9000);
      await page.screenshot({ path: `${QA}/muted-L0-story.png` });
    }
    await press(page, '[data-testid="story-skip"]').catch(() => undefined);
    await ready(page);
    if (lv === 0) {
      if (!(await page.getByTestId("hand-pointer").waitFor({ timeout: 25_000 }).then(() => true, () => false))) notes.push("L0: no tutorial hand");
      await page.screenshot({ path: `${QA}/muted-L0-tutorial.png` });
    }
    const forms = await playRoundTap(page, `muted-L${lv}`, lv === 9 ? 2 : 0);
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
    for (const c of caps) if (c.shown === "NOT SHOWN") notes.push(`L${lv}: caption only in the live region: "${c.text.slice(0, 70)}"`);
    const said = (id: string) => caps.some((c) => c.text.includes(LINES[id]!.text.slice(0, 24)));
    for (const id of ["tb.story.between2", "tb.story.between4", "tb.story.between6"]) if (LINES[id] && !said(id)) notes.push(`L${lv}: between line ${id} never captioned`);
    if (lv === 0) for (const id of ["tb.story.intro1", "tb.story.intro2"]) if (LINES[id] && !said(id)) notes.push(`L0: story line ${id} never captioned`);
    for (const w of [/\bwrong\b/i, /\bbad\b/i, /\bsmart\b/i, /\bclever\b/i, /\bgenius\b/i]) for (const c of caps) if (w.test(c.text)) notes.push(`L${lv}: caption uses "${w.source}": "${c.text}"`);
    if (errors.length) notes.push(...errors.map((e) => `console: ${e}`));
    writeFileSync(`${QA}/muted-L${lv}.json`, JSON.stringify({ notes, forms, captions: caps }, null, 1));
    expect.soft(notes).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ Help Signal reassurance */
test("TBQA Help Signal: calm board; with the model the safety lines (tell right away, keep telling, you won't be in trouble) are captioned on screen; the keep-telling model too", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  const notes: string[] = [];
  await watchCaptions(page);
  for (const vpn of ["863x360", "390x844"]) {
    await page.setViewportSize(VP[vpn]!);
    for (const tag of ["sort3-L9", "another-L10"]) {
      const ex = await startAt(page, caseOf(tag));
      await page.evaluate(() => (window as unknown as { __caps: unknown[] }).__caps.splice(0));
      const anim = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && !!((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest(".tb-board")).map((a) => (a as CSSAnimation).animationName));
      if (anim.length) notes.push(`INFO ${vpn} ${tag}: running on the board at the start: ${anim.join(", ")}`);
      await missTap(page, ex, 1);
      await ready(page);
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(12_000);
      await page.screenshot({ path: `${QA}/signal-${vpn}-${tag}-model.png` });
      const caps = await page.evaluate(() => (window as unknown as { __caps: { text: string; shown: string }[] }).__caps.splice(0));
      for (const id of tag === "sort3-L9" ? ["tb.m.sort.now", "tb.m.keep", "tb.m.trouble"] : ["tb.m.another", "tb.m.trouble"]) {
        const c = caps.find((x) => x.text === LINES[id]!.text);
        if (!c) notes.push(`${vpn} ${tag}: "${LINES[id]!.text}" never captioned within 12 s of the model`);
        else if (c.shown === "NOT SHOWN" || c.shown.startsWith("gone")) notes.push(`${vpn} ${tag}: "${LINES[id]!.text}" captioned but ${c.shown}`);
      }
      await finishModel(page, ex);
      await nextExercise(page, ex.id);
    }
  }
  writeFileSync(`${QA}/signal.json`, JSON.stringify({ notes }, null, 1));
  expect.soft(notes.filter((n) => !n.startsWith("INFO"))).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ reduced motion */
const motionAudit = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
  const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
  const kf = (a.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
  const moves = kf.some((k) => ["transform", "translate", "scale", "rotate", "left", "top", "offsetDistance"].some((p) => p in k));
  const it = a.effect?.getComputedTiming().iterations;
  const name = (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "js";
  const who = t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}${t.closest(".tb-wrap") ? " (board)" : t.closest('[data-testid="helper"]') ? " (helper)" : t.closest(".mascot-slot") ? " (mascot)" : t.closest(".story") ? " (story)" : t.closest(".tb-bg") ? " (background)" : ""}` : "?";
  return { who, name, infinite: it === Infinity, moves };
}).filter((x) => x.infinite || x.moves));
test("TBQA reduced motion: no looping or moving animation (board, Snug, Hoot, background, story) in any state; the model glow is still and keeps the focus outline", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_000_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(VP["1280x800"]!);
  const found: Record<string, unknown[]> = {};
  const notes: string[] = [];
  for (const tag of ["name-L1", "sides-L1", "help-L2", "listen-L3", "sorry-L5", "joke-L8", "sort3-L9", "another-L10"]) {
    const c = caseOf(tag);
    const ex = await startAt(page, c, true);
    await page.waitForTimeout(400);
    found[`${tag} start`] = await motionAudit(page);
    await answerKeys(page, ex, await wrongFor(page, ex, 1), notes, `${tag} miss1`);
    await page.getByTestId("helper").waitFor({ timeout: 20_000 }).catch(() => undefined);
    await page.waitForTimeout(500);
    found[`${tag} helper`] = await motionAudit(page);
    await ready(page);
    await page.waitForTimeout(300);
    found[`${tag} after`] = await motionAudit(page);
    await answerKeys(page, ex, await wrongFor(page, ex, 2), notes, `${tag} miss2`);
    await answering(page);
    await page.waitForTimeout(600);
    found[`${tag} model`] = await motionAudit(page);
    const glow = page.locator(".tb-wrap button.is-model").first();
    const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { shadow: c.boxShadow, anim: c.animationName }; });
    if (st.anim !== "none") notes.push(`${tag}: model glow animates under reduced motion (${st.anim})`);
    if (st.shadow === "none") notes.push(`${tag}: model glow gone under reduced motion`);
    const gsel = await glow.evaluate((e) => `[data-testid="${(e as HTMLElement).dataset.testid}"][data-value="${(e as HTMLElement).dataset.value}"]`);
    if (!(await page.evaluate((s) => !!document.activeElement?.matches(s), gsel))) await tabTo(page, gsel).catch(() => undefined);
    await page.keyboard.press("Shift+Tab");
    await tabTo(page, gsel).catch(() => undefined);
    const fs = await focusStyle(page);
    if (!fs.outline) notes.push(`${tag}: focused glowing control has no outline under reduced motion (${fs.why})`);
    await page.screenshot({ path: `${QA}/rm-${tag}-model.png` });
    const box = (await glow.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const tf = await glow.evaluate((e) => getComputedStyle(e).transform);
    await page.mouse.up().catch(() => undefined);
    if (tf !== "none") found[`${tag} press`] = [{ who: "button.is-model (:active)", name: `transform ${tf}`, infinite: false, moves: true }];
    await page.waitForTimeout(250);
    // the press may have answered (pick boards) or picked up a card (pair, sort): finish by keyboard either way
    if ((await screen(page).getAttribute("data-exercise")) === ex.id && (await screen(page).getAttribute("data-phase")) === "answering") {
      await page.keyboard.press("Escape");
      await answerKeys(page, ex, rightOf(ex), notes, `${tag} model`).catch(() => undefined);
    }
    await page.waitForTimeout(200);
    found[`${tag} solved`] = await motionAudit(page);
    await nextExercise(page, ex.id).catch(() => notes.push(`${tag}: did not move on after the model`));
  }
  await setState(page, 0);
  await page.goto(`/play/${ID}`);
  const begin = page.getByTestId("story-begin");
  await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
  if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
  for (const t of [600, 3000, 6000]) {
    await page.waitForTimeout(t === 600 ? 600 : 2400);
    found[`story +${t}ms`] = await motionAudit(page);
  }
  await page.screenshot({ path: `${QA}/rm-story.png` });
  writeFileSync(`${QA}/reduced-motion.json`, JSON.stringify({ notes, found }, null, 1));
  const bad = Object.entries(found).flatMap(([k, v]) => (v as { who: string; name: string }[]).map((x) => `${k}: ${x.name} on ${x.who}`));
  expect.soft(notes).toEqual([]);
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
    for (const root of Array.from(document.querySelectorAll(".tb-wrap, .prompt-pill"))) {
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
        // disabled controls are exempt (WCAG 1.4.3); the model's glowing control and solved cards are not
        const inactive = !!el.closest('[aria-disabled="true"]:not(.is-model):not(.is-right):not(.is-ok)');
        if (!inactive) res.push({ id: k, text: n.textContent.trim().slice(0, 30), color: cs.color, px: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), r: { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, innerWidth - Math.max(0, r.left)), height: Math.min(r.height, innerHeight - Math.max(0, r.top)) } });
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
/** The model glow: compare the glowing control with its glow switched off; pixels that change must reach 3:1 against what was there. */
async function glowContrast(page: Page, tag: string, out: string[]) {
  const loc = page.locator(".tb-wrap button.is-model").first();
  if (!(await loc.count())) return null;
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await settleHand(page, true);
  await page.waitForTimeout(150);
  const b = (await loc.boundingBox())!;
  const pad = 16;
  const vp = page.viewportSize()!;
  const clip = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: Math.min(b.width + pad * 2, vp.width - Math.max(0, b.x - pad)), height: Math.min(b.height + pad * 2, vp.height - Math.max(0, b.y - pad)) };
  const on = await grab(page, clip);
  await loc.evaluate((e) => (e as HTMLElement).style.setProperty("box-shadow", "none", "important"));
  await page.waitForTimeout(80);
  const off = await grab(page, clip);
  await loc.evaluate((e) => (e as HTMLElement).style.removeProperty("box-shadow"));
  await settleHand(page, false);
  let changed = 0, strong = 0;
  for (let y = 0; y < on.h; y++) for (let x = 0; x < on.w; x++) {
    const c = ratio(on.px(x, y), off.px(x, y));
    if (c > 1.2) { changed++; if (c >= 3) strong++; }
  }
  await sharp(on.buf).toFile(`${QA}/glow-${tag}.png`);
  const perim = 2 * (b.width + b.height);
  if (strong < perim * 2) out.push(`${tag}: model glow: ${strong} px reach 3:1 against the board (needs ≥ ${Math.round(perim * 2)}); ${changed} px change at all`);
  return { strong, changed, perim };
}
for (const vpn of ["1280x800", "390x844"]) {
  test(`TBQA contrast ${vpn}: board text ≥ 4.5:1 (3:1 large) from pixels at start, after a miss and with the model; focus ring ≥ 3:1 on cards, friends, lamps, Ready and the model; the model glow`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_200_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(VP[vpn]!);
    const out: string[] = [];
    const rings: Record<string, unknown> = {};
    for (const tag of ["name-L1", "which-L0", "sides-L1", "help-L2", "listen-L3", "ask-L6", "missing-L11", "sort3-L9", "another-L10"]) {
      const c = caseOf(tag);
      const ex = await startAt(page, c, true);
      await page.waitForTimeout(400);
      await helperGone(page);
      await textContrast(page, `${vpn} ${tag} start`, out);
      const sels = formOf(ex) === "sort" ? ['[data-testid="item"]'] : ['[data-testid="choice"]'];
      for (const s of sels) rings[`${vpn} ${tag} ${s}`] = await ringContrast(page, s, `${vpn}-${tag}-${s.replace(/\W+/g, "")}`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      await missTap(page, ex, 1);
      await ready(page);
      await page.waitForTimeout(400);
      await textContrast(page, `${vpn} ${tag} after`, out);
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(1500);
      await textContrast(page, `${vpn} ${tag} model`, out);
      rings[`${vpn} ${tag} glow`] = await glowContrast(page, `${vpn}-${tag}`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      rings[`${vpn} ${tag} model`] = await ringContrast(page, ".tb-wrap button.is-model", `${vpn}-${tag}-model`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      if (PAIRS.includes(formOf(ex)) || formOf(ex) === "sort") {
        // pick up the glowing card by keyboard, then measure the ring on the friend / lamp it goes to
        await page.keyboard.press("Enter");
        await page.waitForTimeout(250);
        const dest = formOf(ex) === "sort" ? '[data-testid="target"]:not([aria-disabled="true"])' : '[data-testid="friend"]:not([aria-disabled="true"])';
        rings[`${vpn} ${tag} dest`] = await ringContrast(page, dest, `${vpn}-${tag}-dest`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
        await page.keyboard.press("Escape");
      }
      await finishModel(page, ex);
      await page.waitForTimeout(300);
      if (await page.getByTestId("tb-board").count()) await textContrast(page, `${vpn} ${tag} solved`, out);
      if (formOf(ex) === "sort" && (await page.locator('[data-testid="done"]').count())) out.push(...[]);
      await nextExercise(page, ex.id);
    }
    // Ready's ring (Help Signal): place everything by keyboard, then Tab to Ready
    const ex = await startAt(page, caseOf("sort2-L7"), true);
    if (ex.answer.kind === "match") {
      for (const [card, lamp] of Object.entries(ex.answer.pairs)) { await key(page, sel("item", card), [], "ready"); await key(page, sel("target", lamp), [], "ready"); }
      rings[`${vpn} ready`] = await ringContrast(page, '[data-testid="done"]', `${vpn}-ready`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
    }
    writeFileSync(`${QA}/contrast-${vpn}.json`, JSON.stringify({ out, rings }, null, 1));
    expect.soft(out).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ story, tutorial, outro, reward by keyboard */
test("TBQA story by keyboard: Start and Skip reachable by Tab with a visible ring, the tutorial playable by keyboard, a whole round by keyboard, the outro skip and the reward buttons reachable", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  const notes: string[] = [];
  for (const vp of [VP["1280x800"]!, VP["863x360"]!, VP["360x780"]!]) {
    await page.setViewportSize(vp);
    await setState(page, 0);
    await page.goto(`/play/${ID}`);
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) {
      await tabTo(page, '[data-testid="story-begin"]', 20).catch((e) => notes.push(`${vp.name}: story Start not reachable by Tab: ${String(e).slice(0, 200)}`));
      const fs = await focusStyle(page);
      if (!fs.ok) notes.push(`${vp.name}: story Start focus not visible (${fs.why})`);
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
    await answerKeys(page, ex, rightOf(ex), notes, `${vp.name} tutorial`).catch((e) => notes.push(`${vp.name}: tutorial not playable by keyboard: ${String(e).slice(0, 200)}`));
    await nextExercise(page, ex.id);
    if (vp.name !== "1280x800") continue;
    for (let i = 1; i < BAND; i++) {
      if ((await screen(page).count()) === 0) break;
      await ready(page).catch(() => undefined);
      if ((await screen(page).count()) === 0 || !(await page.getByTestId("tb-board").count())) break;
      const e2 = await current(page);
      await answerKeys(page, e2, rightOf(e2), notes, `round ${i} ${formOf(e2)}`).catch((e) => notes.push(`round ${i}: ${String(e).slice(0, 200)}`));
      await nextExercise(page, e2.id);
    }
    await page.getByTestId("outro").waitFor({ timeout: 40_000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${QA}/outro-kbd.png` });
    try { await tabTo(page, '[data-testid="outro-skip"]', 20); await page.keyboard.press("Enter"); } catch (e) { notes.push(`outro Skip not reachable by Tab: ${String(e).slice(0, 200)}`); await press(page, '[data-testid="outro-skip"]').catch(() => undefined); }
    await page.getByTestId("achievement").waitFor({ timeout: 40_000 });
    await page.waitForTimeout(800);
    const cap = ((await page.getByTestId("reward-caption").textContent().catch(() => "")) ?? "").trim();
    if (!cap) notes.push("reward: no reward caption on screen");
    for (const s of ['[data-testid="play-again"]', '[data-testid="more-games"]']) {
      if (!(await page.locator(s).count())) continue;
      await tabTo(page, s, 30).catch((e) => notes.push(`reward: ${s} not reachable by Tab: ${String(e).slice(0, 160)}`));
      const fs = await focusStyle(page);
      if (!fs.ok) notes.push(`reward: ${s} focus not visible (${fs.why})`);
    }
    await page.screenshot({ path: `${QA}/reward-kbd.png` });
    const r = await auditPage(page, "reward");
    notes.push(...r.bad.map((b) => `reward: ${b}`));
  }
  writeFileSync(`${QA}/story-keyboard.json`, JSON.stringify({ notes }, null, 1));
  expect.soft(notes).toEqual([]);
});
