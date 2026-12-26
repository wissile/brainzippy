import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { pretendShop } from "../src/games/pretend-shop/definition";
import { BAND, jarOf, modeOf, nOf, packSceneOf, targetCoin, type Mode } from "../src/games/pretend-shop/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Budge's Pretend Shop (ages 3–5). It does not share code with
 * pretend-shop.spec.ts. It plays by tap only (never drag) in the layout sweep, and by REAL Tab / Shift+Tab / Enter /
 * Space only (no programmatic focus) in the keyboard sweep. In every inner game form, at the start, while Puff gives the
 * first-miss clue, after it, with the worked model and in the reward state, it audits: no page overflow; every control
 * ≥ 64 px (44 px for the top bar), on screen, unclipped and uncovered (centre + four inner points); no two controls
 * overlapping (circle-aware for coins); text ≥ 12 px, unclipped, not overlapping other text; the live caption also shown
 * on screen; every interactive element a <button> with an aria-label and a data-testid; enabled controls in the Tab
 * order. Each state is measured with the app's fonts and again with CI's fallback (DejaVu Sans) forced. Misses must
 * never cost the child anything (shelf, stars and level unchanged). Also: focus-ring and text contrast from pixels,
 * reduced motion (getAnimations over the whole document), captions while muted over whole rounds, a keyboard
 * equivalent for press-and-hold, double announcements across live regions, and the story / tutorial / outro skip by
 * keyboard. Synthetic profile only. Desktop project only (viewports set explicitly). Findings are written as JSON under
 * reviewDir("pretend-shop-qa") and soft-asserted, so one run reports every defect.
 */
const QA = reviewDir("pretend-shop-qa");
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
const LINES = (JSON.parse(readFileSync(new URL("../src/games/pretend-shop/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
const SEED = 9137;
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
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "pretend-shop": lv } }, round }));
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
  let round = buildRound(pretendShop, { level, seed: s });
  for (let guard = 0; guard < 400 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(pretendShop, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "pretend-shop", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/pretend-shop");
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
  return buildRound(pretendShop, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}
/** What a miss must never take away: the shelf, the stars, the level. */
const keep = (page: Page) => page.evaluate(() => ({
  shelf: document.querySelector('[data-testid="shelf"]')?.getAttribute("data-done") ?? "",
  stars: document.querySelector('[data-testid="stars"]')?.getAttribute("data-done") ?? "",
  level: document.querySelector('[data-testid="level"]')?.textContent ?? "",
}));

/* ------------------------------------------------------------------------------------------------ cases */
const P = (ex: Exercise, k: string) => (ex.params?.[k] as number | undefined) ?? 0;
type Case = { tag: string; level: number; mode: Mode; want?: (e: Exercise) => boolean };
const CASES: Case[] = [
  { tag: "pay-L0", level: 0, mode: "pay" },
  { tag: "pay-L7-n8", level: 7, mode: "pay", want: (e) => nOf(e) >= 7 },
  { tag: "purse-L0", level: 0, mode: "purse" },
  { tag: "count-L0-row", level: 0, mode: "count" },
  { tag: "count-L5-rows10", level: 5, mode: "count", want: (e) => nOf(e) === 10 },
  { tag: "count-L7-scatter10", level: 7, mode: "count", want: (e) => nOf(e) === 10 },
  { tag: "sort-L1-2kinds", level: 1, mode: "sort" },
  { tag: "sort-L6-4kinds", level: 6, mode: "sort" },
  { tag: "sort-L7-6coins", level: 7, mode: "sort" },
  { tag: "name-L4", level: 4, mode: "name" },
  { tag: "name-L6-quarter", level: 6, mode: "name", want: (e) => targetCoin(e) === "quarter" },
  { tag: "buy-L2-k5", level: 2, mode: "buy", want: (e) => P(e, "k") === 5 },
  { tag: "jar-L3-m5", level: 3, mode: "jar", want: (e) => jarOf(e).m === 5 },
  { tag: "jar-L4-m6", level: 4, mode: "jar", want: (e) => jarOf(e).m === 6 },
  { tag: "need-L5", level: 5, mode: "need" },
  { tag: "pack-L7", level: 7, mode: "pack", want: (e) => packSceneOf(e) !== "rainmud" },
  { tag: "pack-L7-rainmud", level: 7, mode: "pack", want: (e) => packSceneOf(e) === "rainmud" },
];
const chunks = <T,>(xs: readonly T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const caseOf = (tag: string) => CASES.find((c) => c.tag === tag)!;
const start = (page: Page, c: Case, viaKeyboard = false) => startAt(page, c.level, c.mode, c.want, 2, viaKeyboard);

/* ------------------------------------------------------------------------------------------------ answers by tap (never drag) */
const counterCount = async (page: Page) => Number(await page.getByTestId("ps-board").getAttribute("data-count"));
async function setCounterTap(page: Page, target: number) {
  for (let guard = 0; guard < 16; guard++) {
    const c = await counterCount(page);
    if (c === target) return;
    await press(page, c < target ? '[data-testid="penny"]' : '[data-testid="undo"]');
    await expect.poll(() => counterCount(page)).toBe(c < target ? c + 1 : c - 1);
  }
}
async function missTap(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "pay") {
    const want = nOf(ex);
    await setCounterTap(page, n === 1 ? want + 1 : want >= 2 ? want - 1 : want + 2);
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    const ts = a.targets.map((t) => t.id);
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; // kept (✓) from the first miss
      await press(page, sel("toy", it.id));
      await expect(page.locator(sel("toy", it.id))).toHaveAttribute("aria-pressed", "true");
      await press(page, sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!));
    }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "number") return press(page, sel("choice", a.choices!.filter((c) => c !== a.value)[n - 1]!));
  if (a.kind === "choice") return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}
async function finishModel(page: Page, ex: Exercise) {
  const m = modeOf(ex);
  if (m === "pay" || m === "sort" || m === "pack") {
    await expect(page.getByTestId("done")).toHaveClass(/is-model/, { timeout: 25_000 });
    return press(page, '[data-testid="done"]');
  }
  await expect(page.locator('[data-testid="choice"].is-model')).toHaveCount(1, { timeout: 25_000 });
  return press(page, '[data-testid="choice"].is-model');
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
    const lifted = !!document.querySelector('[data-testid="toy"][aria-pressed="true"]');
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
      if (enabled && e.tabIndex < 0 && !(e.dataset.testid === "place" && !lifted)) bad.push(`${n}: enabled but out of the Tab order`);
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
          // only when really painted on top of each other (one may hide the other)
          const top = document.elementFromPoint(Math.max(A.r.left, B.r.left) + ox / 2, Math.max(A.r.top, B.r.top) + oy / 2);
          const bubble = !!(A.el.closest(".helper, .speech-bubble") || B.el.closest(".helper, .speech-bubble"));
          (bubble ? info : bad).push(`text "${A.t.slice(0, 20)}" (${desc(A.el)}) overlaps "${B.t.slice(0, 20)}" (${desc(B.el)}) by ${Math.round(ox)}x${Math.round(oy)} px; on top: ${top ? desc(top) : "?"}`);
        }
      }
    // 5. boxes whose text must fit
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".prompt-text, .prompt-caption, .speech-bubble, .ps-bag-word, .ps-compare-word, .ps-ready-word, .ps-tag, .ps-numface, .level-chip"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": content taller than its box`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}": content wider than its box`);
      if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) bad.push(`${desc(el)} truncated with an ellipsis`);
      const r = el.getBoundingClientRect();
      const c = clipOf(el, r);
      if (c) bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}" clipped by ${c}`);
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
        // speech bubbles are pointer-events: none, which elementFromPoint skips: force them on while testing
        const pe = vis[0]!.style.pointerEvents;
        vis[0]!.style.pointerEvents = "auto";
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        vis[0]!.style.pointerEvents = pe;
        if (hit && !vis[0]!.contains(hit) && !hit.contains(vis[0]!)) bad.push(`caption "${cap.slice(0, 30)}" covered by ${desc(hit)}`);
      }
    }
    // 7. model state: exactly the glowing control can be pressed
    const model = Array.from(document.querySelectorAll<HTMLElement>(".is-model")).filter(shownEl).map(desc);
    if (state === "model") {
      if (!model.length) bad.push("model state: nothing glows");
      const live = Array.from(document.querySelectorAll<HTMLElement>('.board button, .tray button')).filter((e) => shownEl(e) && e.tabIndex >= 0 && e.getAttribute("aria-disabled") !== "true" && !["tag", "replay"].includes(e.dataset.testid ?? ""));
      const notModel = live.filter((e) => !e.classList.contains("is-model"));
      if (notModel.length) info.push(`model state: other pressable controls: ${notModel.map(desc).join(", ")}`);
    }
    return { bad, info, cap, capShown, model };
  }, state);

/* ------------------------------------------------------------------------------------------------ the layout sweep */
type Out = Record<string, { bad: string[]; info: string[] }>;
const layoutChunks = chunks(CASES, 6);
for (const vp of VIEWPORTS) {
  layoutChunks.forEach((list, ci) => {
    test(`PSQA layout ${vp.name} c${ci + 1}: ${list.map((c) => c.tag).join(", ")} (start, helper, after miss, model, reward; app fonts and DejaVu; tap only)`, async ({ page }) => {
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
      };
      for (const c of list) {
        const ex = await start(page, c);
        await page.waitForTimeout(600);
        await helperGone(page); // a late explanation slides in from off screen: measure the settled board
        await check(`${c.tag} start`, `${c.tag}-start`, "start");
        const before = await keep(page);
        // first miss: Puff's clue
        await missTap(page, ex, 1);
        const helper = await page.getByTestId("helper").waitFor({ timeout: 20_000 }).then(() => true, () => false);
        if (!helper) misc.push(`${c.tag}: no helper after the first miss`);
        await page.waitForTimeout(700);
        const capNow = (await page.getByTestId("live-caption").textContent())?.trim() ?? "";
        const isHint = Object.entries(LINES).some(([k, l]) => /^ps\.(hint|retry)/.test(k) && l.text.split(/\{[a-z]+\}/).every((p) => capNow.includes(p.trim())));
        if (!isHint) misc.push(`${c.tag}: first-miss caption is not a ps.hint line: "${capNow}"`);
        await check(`${c.tag} helper`, `${c.tag}-helper`, "helper");
        await ready(page);
        await page.waitForTimeout(1200);
        await check(`${c.tag} after`, `${c.tag}-after`, "after");
        const after1 = await keep(page);
        if (JSON.stringify(after1) !== JSON.stringify(before)) misc.push(`${c.tag}: first miss changed shelf/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after1)}`);
        // what the first miss must show on the board
        const m = modeOf(ex);
        if (ex.answer.kind === "choice" || (ex.answer.kind === "number" && ex.answer.choices)) {
          const outs = await page.locator('[data-testid="choice"].is-out').count();
          const xs = await page.locator('[data-testid="choice"].is-out [data-testid="result"][data-ok="false"]').count();
          const outTab = await page.locator('[data-testid="choice"].is-out[tabindex="0"]').count();
          if (outs !== 1 || xs !== 1 || outTab) misc.push(`${c.tag}: after the first miss ${outs} greyed card(s), ${xs} ✗ badge(s), ${outTab} greyed card(s) still in the Tab order`);
        }
        if (m === "pay" && (await page.locator('[data-testid="extra"] [data-testid="result"]').count()) !== 1) misc.push(`${c.tag}: the extra penny has no ✗ after "too many"`);
        if (m === "buy" && !(await page.getByTestId("compare").isVisible())) misc.push(`${c.tag}: no "not enough" comparison after the miss`);
        if ((m === "sort" || m === "pack") && !(await page.locator('[data-testid="toy"]').count())) misc.push(`${c.tag}: no misplaced item came back to the bench`);
        // second miss: the worked model
        await missTap(page, ex, 2);
        await answering(page);
        await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 25_000 });
        await page.waitForTimeout(700);
        await check(`${c.tag} model`, `${c.tag}-model`, "model");
        const after2 = await keep(page);
        if (JSON.stringify(after2) !== JSON.stringify(before)) misc.push(`${c.tag}: second miss changed shelf/stars/level ${JSON.stringify(before)} → ${JSON.stringify(after2)}`);
        // finishing the model: the reward state (a friend takes a toy home)
        await finishModel(page, ex);
        await page.waitForTimeout(350);
        await check(`${c.tag} reward`, `${c.tag}-reward`, "reward");
        const won = await keep(page);
        // Closing Time is the last item: the round may already have moved on to the outro (no shelf any more)
        if (won.shelf !== "" && Number(won.shelf) !== Number(before.shelf) + 1) misc.push(`${c.tag}: finishing the model did not take a toy off the shelf (${before.shelf} → ${won.shelf})`);
        if (Number(won.stars) < Number(before.stars)) misc.push(`${c.tag}: stars went down after the model (${before.stars} → ${won.stars})`);
        await nextExercise(page, ex.id);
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
  // one <body> stop when Tab wraps past the last control is the browser's own chrome stop; two in a row would be a dead stop
  for (let i = 1; i < stops.length; i++) if (stops[i] === "body" && stops[i - 1] === "body") notes.push(`${tag}: Tab stuck on <body> on the way to ${selector}`);
  await page.keyboard.press(k);
  await page.waitForTimeout(140);
}
async function solveKeys(page: Page, ex: Exercise, notes: string[], tag: string, k: "Enter" | " " = "Enter") {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "pay") {
    for (let i = 0; i < nOf(ex); i++) await key(page, '[data-testid="penny"]', notes, tag, k);
    await expect.poll(() => counterCount(page)).toBe(nOf(ex));
    return key(page, '[data-testid="done"]', notes, tag, k);
  }
  if (m === "purse" || m === "count") {
    for (let i = 0; i < nOf(ex); i++) await key(page, '[data-testid="count"]:not([aria-disabled="true"])', notes, tag, k);
    if (a.kind !== "number") throw new Error("number");
    return key(page, sel("choice", a.value), notes, tag, k);
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
      await key(page, sel("toy", it.id), notes, tag, k);
      await expect(page.locator(sel("toy", it.id))).toHaveAttribute("aria-pressed", "true");
      await key(page, sel("place", a.pairs[it.id]!), notes, tag, k);
      await expect(page.locator(sel("posted", it.id))).toHaveCount(1);
    }
    return key(page, '[data-testid="done"]', notes, tag, k);
  }
  if (a.kind === "number") return key(page, sel("choice", a.value), notes, tag, k);
  if (a.kind === "choice") return key(page, sel("choice", a.correct), notes, tag, k);
}
async function missKeys(page: Page, ex: Exercise, n: 1 | 2, notes: string[], tag: string) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "pay") {
    const want = n === 1 ? nOf(ex) + 1 : nOf(ex) >= 2 ? nOf(ex) - 1 : nOf(ex) + 2;
    for (let g = 0; g < 14 && (await counterCount(page)) !== want; g++) {
      if ((await counterCount(page)) < want) await key(page, '[data-testid="penny"]', notes, tag);
      else { await tabTo(page, '[data-testid="penny"], [data-testid="undo"]'); await page.keyboard.press("Backspace"); await page.waitForTimeout(120); }
    }
    return key(page, '[data-testid="done"]', notes, tag);
  }
  if (a.kind === "match") {
    const ts = a.targets.map((t) => t.id);
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
      await key(page, sel("toy", it.id), notes, tag);
      await key(page, sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!), notes, tag);
    }
    return key(page, '[data-testid="done"]', notes, tag);
  }
  if (a.kind === "number") return key(page, sel("choice", a.choices!.filter((c) => c !== a.value)[n - 1]!), notes, tag);
  if (a.kind === "choice") return key(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id), notes, tag);
}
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
    if (inert && !/(undo|done)/.test(d)) notes.push(`${tag}: Tab stop ${d} is aria-disabled (a dead stop)`);
    seq.push(d);
    if (d === first) break;
  }
  if (seq.at(-1) !== first) notes.push(`${tag}: Tab never came back to ${first} (trap?): ${seq.join(" → ")}`);
  return seq;
}
for (const [ci, list] of chunks(CASES, 6).entries()) {
  test(`PSQA keyboard k${ci + 1}: ${list.map((c) => c.tag).join(", ")} (Tab/Enter only: start, tab cycle, first miss, model, right; Space on one)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(900_000);
    const errors = collectErrors(page);
    await page.setViewportSize(VP["1280x800"]!);
    const notes: string[] = [];
    const orders: Record<string, string[]> = {};
    for (const c of list) {
      const ex = await start(page, c, true);
      await page.waitForTimeout(500);
      // the runner / board puts focus on the board's first control for keyboard users
      const f0 = await focusDesc(page);
      const firstCtl = c.mode === "purse" || c.mode === "count" ? /\[count=/ : c.mode === "pay" ? /\[penny=/ : c.mode === "sort" || c.mode === "pack" ? /\[toy=/ : /\[choice=/;
      if (!firstCtl.test(f0)) notes.push(`${c.tag}: on load focus is on ${f0}, not the board's first control (${firstCtl.source})`);
      orders[c.tag] = await tabCycle(page, notes, c.tag);
      await page.screenshot({ path: `${QA}/kbd-${c.tag}-start.png` });
      await missKeys(page, ex, 1, notes, `${c.tag} miss1`);
      await ready(page);
      await page.waitForTimeout(400);
      const f1 = await focusDesc(page);
      if (f1 === "body" || /is-out/.test(await page.evaluate(() => document.activeElement?.className ?? ""))) notes.push(`${c.tag}: after the first miss focus is on ${f1}`);
      await page.screenshot({ path: `${QA}/kbd-${c.tag}-after.png` });
      await missKeys(page, ex, 2, notes, `${c.tag} miss2`);
      await answering(page);
      await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 25_000 });
      await page.waitForTimeout(400);
      const fm = await focusDesc(page);
      await page.screenshot({ path: `${QA}/kbd-${c.tag}-model.png` });
      // the model is reachable and pressable by keyboard
      const m = modeOf(ex);
      const target = m === "pay" || m === "sort" || m === "pack" ? '[data-testid="done"].is-model' : '[data-testid="choice"].is-model';
      try { await key(page, target, notes, `${c.tag} model (focus was ${fm})`); } catch (e) { notes.push(`${c.tag}: model unreachable by Tab: ${String(e).slice(0, 300)}`); }
      await nextExercise(page, ex.id);
      // the next item, solved right by keyboard (Space for the last case of the chunk: Space must work like Enter)
      if ((await screen(page).count()) && (await screen(page).getAttribute("data-phase")) !== null) {
        await ready(page);
        const nx = await current(page);
        try { await solveKeys(page, nx, notes, `${c.tag} next ${modeOf(nx)}`, c === list.at(-1) ? " " : "Enter"); await nextExercise(page, nx.id); } catch (e) { notes.push(`${c.tag} next ${modeOf(nx)}: not solvable by keyboard: ${String(e).slice(0, 300)}`); }
      }
    }
    if (errors.length) notes.push(...errors.map((e) => `console: ${e}`));
    writeFileSync(`${QA}/keyboard-k${ci + 1}.json`, JSON.stringify({ notes, orders }, null, 1));
    expect.soft(notes).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ press-and-hold */
test("PSQA hold: a pointer hold names an option without choosing; a keyboard user has an equivalent (hold Space, or another key)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(300_000);
  const notes: string[] = [];
  for (const c of [caseOf("need-L5"), caseOf("name-L4"), caseOf("jar-L3-m5")]) {
    const ex = await start(page, c, true);
    const a = ex.answer;
    const wrongId = a.kind === "choice" ? a.options.find((o) => o.id !== a.correct)!.id : a.kind === "number" ? String(a.choices!.find((v) => v !== a.value)) : "";
    const nameText = a.kind === "choice" ? LINES[a.options.find((o) => o.id === wrongId)!.say!]!.text : `${wrongId}`;
    await page.waitForTimeout(c.mode === "need" ? 9000 : 2500); // the read-out finishes
    // 1. pointer: hold 800 ms
    const box = (await page.locator(sel("choice", wrongId)).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(800);
    await page.mouse.up();
    await page.waitForTimeout(300);
    const capP = (await page.getByTestId("live-caption").textContent())?.trim() ?? "";
    const phaseP = await screen(page).getAttribute("data-phase");
    if (phaseP !== "answering") notes.push(`${c.tag}: pointer hold chose the option (phase ${phaseP})`);
    if (c.mode !== "jar" && !capP.toLowerCase().includes(nameText.toLowerCase().replace(/[.!]$/, "").slice(0, 8))) notes.push(`${c.tag}: pointer hold caption "${capP}" does not name "${nameText}"`);
    await page.waitForTimeout(2500);
    // 2. keyboard: focus it by Tab, hold Space 800 ms (keyboard equivalent of the hold)
    await tabTo(page, sel("choice", wrongId));
    await page.keyboard.down(" ");
    await page.waitForTimeout(800);
    await page.keyboard.up(" ");
    await page.waitForTimeout(400);
    const phaseK = await screen(page).getAttribute("data-phase");
    const capK = (await page.getByTestId("live-caption").textContent())?.trim() ?? "";
    await page.screenshot({ path: `${QA}/hold-${c.tag}-keyboard.png` });
    if (phaseK !== "answering") notes.push(`${c.tag}: holding Space on a focused option CHOSE it (phase ${phaseK}, caption "${capK.slice(0, 60)}") instead of naming it; no keyboard way to hear an option's name`);
    else if (c.mode !== "jar" && !capK.toLowerCase().includes(nameText.toLowerCase().slice(0, 8))) notes.push(`${c.tag}: holding Space did not name the option (caption "${capK}")`);
    await ready(page).catch(() => undefined);
  }
  writeFileSync(`${QA}/hold.json`, JSON.stringify({ notes }, null, 1));
  expect.soft(notes).toEqual([]);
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
test("PSQA screen reader: every board's accessibility tree, and what the live regions announce (twice? empty?) for each action", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  const notes: string[] = [];
  const logs: Record<string, unknown> = {};
  const trees: Record<string, string> = {};
  for (const c of CASES.filter((x) => ["pay-L0", "purse-L0", "sort-L6-4kinds", "name-L4", "buy-L2-k5", "jar-L3-m5", "need-L5", "pack-L7", "count-L7-scatter10"].includes(x.tag))) {
    const ex = await start(page, c);
    trees[c.tag] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
    await watchLive(page);
    // one partial action, then a miss, then the model
    const m = modeOf(ex);
    if (m === "pay") await press(page, '[data-testid="penny"]');
    if (m === "purse" || m === "count") { await press(page, sel("count", 0)); await press(page, sel("count", 1)); }
    if (m === "sort" || m === "pack") { const it = (ex.answer as unknown as { items: { id: string }[] }).items[0]!; await press(page, sel("toy", it.id)); await press(page, '[data-testid="place"]'); }
    await page.waitForTimeout(600);
    if (m === "pay") await press(page, '[data-testid="undo"]');
    await missTap(page, ex, 1);
    await ready(page);
    await missTap(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(500);
    trees[`${c.tag} model`] = await page.locator('[data-testid="game-screen"]').ariaSnapshot();
    await finishModel(page, ex);
    await page.waitForTimeout(2500);
    const live = await page.evaluate(() => (window as unknown as { __live: { t: number; who: string; text: string }[] }).__live);
    logs[c.tag] = live;
    // the same words from two regions within 1.5 s = announced twice
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length && live[j]!.t - live[i]!.t < 1500; j++)
        if (live[i]!.who !== live[j]!.who && (live[i]!.text.includes(live[j]!.text) || live[j]!.text.includes(live[i]!.text))) notes.push(`${c.tag}: "${live[j]!.text.slice(0, 60)}" announced by ${live[i]!.who} and ${live[j]!.who}`);
    await nextExercise(page, ex.id);
  }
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
    const a = ex.answer;
    const m = modeOf(ex);
    if (m === "pay") { await setCounterTap(page, nOf(ex)); await press(page, '[data-testid="done"]'); }
    else if (m === "purse" || m === "count") { for (let k = 0; k < nOf(ex); k++) await press(page, sel("count", k)); if (a.kind === "number") await press(page, sel("choice", a.value)); }
    else if (a.kind === "match") { for (const it of a.items) { await press(page, sel("toy", it.id)); await press(page, sel("place", a.pairs[it.id]!)); } await press(page, '[data-testid="done"]'); }
    else if (a.kind === "number") await press(page, sel("choice", a.value));
    else if (a.kind === "choice") await press(page, sel("choice", a.correct));
    await nextExercise(page, ex.id);
  }
}
test("PSQA muted: a whole round from the story (level 0, tutorial) and a level-7 round; every caption is also on screen; nothing waits for sound", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  await watchCaptions(page);
  const notes: string[] = [];
  const all: Record<string, unknown> = {};
  for (const [lv, vp] of [[0, VP["390x844"]!], [7, VP["915x412"]!]] as const) {
    await page.setViewportSize(vp);
    await setState(page, lv);
    await page.goto("/play/pretend-shop");
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) await press(page, '[data-testid="story-begin"]');
    if (lv === 0) {
      // let the story play (muted: nothing waits on audio; every beat has a time cap)
      await page.waitForTimeout(6000);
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
  const who = t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}${t.closest(".ps-wrap") ? " (board)" : t.closest('[data-testid="helper"]') ? " (helper)" : t.closest(".mascot-slot") ? " (mascot)" : t.closest(".story") ? " (story)" : ""}` : "?";
  return { who, name, infinite: it === Infinity, moves };
}).filter((x) => x.infinite || x.moves));
test("PSQA reduced motion: no looping or moving animation anywhere (board, Budge, Puff, background, story, reward) in any inner game state", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(VP["1280x800"]!);
  const found: Record<string, unknown[]> = {};
  for (const c of CASES.filter((x) => ["pay-L0", "count-L0-row", "sort-L6-4kinds", "name-L4", "buy-L2-k5", "jar-L3-m5", "need-L5", "pack-L7"].includes(x.tag))) {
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
  }
  // the story intro
  await setState(page, 0);
  await page.goto("/play/pretend-shop");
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
/* builder fix (measurement artefacts, CI integration 179f462; ported from month-planner c0282c5; thresholds unchanged):
   - stale data-qa-text ids from an earlier pass stay on elements a later pass skips, so querySelector found the stale
     element first and made the wrong text transparent (the stable 1.00 readings): each pass clears old ids;
   - visually hidden text (clip rect(0 0 0 0) / a 1 px overflow-hidden box, as .sr-only) is not painted: skipped;
   - each reading sits between two opaque grabs; if they differ the scene changed under it, so it is retried after
     300 ms, up to 3 times (a reading that never holds still is reported, not dropped);
   - the idle hand (GameRunner, after 9 s without input) is hidden while a pass measures. */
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
/** Text contrast: the text's own colour against the pixels under it with the text hidden (10th-percentile worst). */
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
    // board and tray text only (the prompt pill, top bar and bubbles are the shared runner's); the glyph box of the
    // text itself, inset, so a badge's or chip's ink border is never sampled as "background"
    for (const root of Array.from(document.querySelectorAll(".board, .tray"))) {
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
      const inactive = !!el.closest('[aria-disabled="true"]:not(.is-model):not(.is-right)');
      if (!inactive) res.push({ id: k, text: n.textContent.trim().slice(0, 30), color: cs.color, px: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), r: { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, innerWidth - Math.max(0, r.left)), height: Math.min(r.height, innerHeight - Math.max(0, r.top)) } });
    }
    }
    return res;
  });
  const setClear = (id: number, clear: boolean) => page.evaluate(([i, c]) => {
    const e = document.querySelector<HTMLElement>(`[data-qa-text="${i}"]`);
    if (!e) return false;
    for (const p of ["color", "text-shadow"]) {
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
      rs.sort((a, b) => a - b);
      reading = rs[Math.floor(rs.length * 0.25)] ?? 21; // the background under the glyphs (25th percentile)
      if (reading >= need) break;
    }
    if (reading === null && !gone) out.push(`${tag}: text "${it.text}" never held still for a reading (3 tries)`);
    else if (reading !== null && reading < need) out.push(`${tag}: text "${it.text}" ${reading.toFixed(2)}:1 (${it.px}px/${it.weight}, needs ${need})`);
  }
  await settleHand(page, false);
}
/** Focus ring: pixels that change between focused and not focused must reach 3:1 against the unfocused pixels (1.4.11 / 2.4.13). */
async function ringContrast(page: Page, selector: string, tag: string, out: string[]) {
  const stops = await tabTo(page, selector, 80);
  // builder fix (false positive): if focus was already on the target (left there by the probe's own mouse press, e.g. on
  // Ready, or moved there by the board), no Tab was pressed and the browser shows no keyboard focus ring by design
  // (:focus-visible after pointer input). Arrive by keyboard instead: Shift+Tab, then Tab. The 3:1 threshold is unchanged.
  if (stops.length === 0) {
    await page.keyboard.press("Shift+Tab");
    await tabTo(page, selector, 80);
  }
  await settleHand(page, true);
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => { const b = document.activeElement!.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; });
  const pad = 16;
  const clip = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(r.width + pad * 2, (page.viewportSize()!.width) - Math.max(0, r.x - pad)), height: Math.min(r.height + pad * 2, page.viewportSize()!.height - Math.max(0, r.y - pad)) };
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
test("PSQA contrast: board text ≥ 4.5:1 (3:1 large) from pixels, and the focus ring ≥ 3:1 on every kind of control (felt, purse, till, cards)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  await page.emulateMedia({ reducedMotion: "reduce" }); // still pixels
  const out: string[] = [];
  const rings: Record<string, unknown> = {};
  for (const vpn of ["1280x800", "390x844"]) {
    await page.setViewportSize(VP[vpn]!);
    for (const c of CASES.filter((x) => ["pay-L0", "purse-L0", "sort-L6-4kinds", "name-L4", "buy-L2-k5", "jar-L3-m5", "need-L5", "pack-L7"].includes(x.tag))) {
      const ex = await start(page, c, true);
      await page.waitForTimeout(400);
      await textContrast(page, `${vpn} ${c.tag} start`, out);
      const m = modeOf(ex);
      const sels = m === "pay" ? ['[data-testid="penny"]', '[data-testid="tag"]'] : m === "sort" || m === "pack" ? ['[data-testid="toy"]', '[data-testid="replay"]'] : m === "purse" ? ['[data-testid="count"]', '[data-testid="choice"]'] : ['[data-testid="choice"]'];
      for (const s of sels) rings[`${vpn} ${c.tag} ${s}`] = await ringContrast(page, s, `${vpn}-${c.tag}-${s.replace(/\W+/g, "")}`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      if (m === "sort" || m === "pack") {
        await tabTo(page, '[data-testid="toy"]');
        await page.keyboard.press("Enter");
        await page.waitForTimeout(200);
        rings[`${vpn} ${c.tag} place`] = await ringContrast(page, '[data-testid="place"]', `${vpn}-${c.tag}-place`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
        // put the lifted one down again (pressing it again drops it) before the misses
        await press(page, '[data-testid="toy"][aria-pressed="true"]');
        await expect(page.locator('[data-testid="toy"][aria-pressed="true"]')).toHaveCount(0);
      }
      await missTap(page, ex, 1);
      await ready(page);
      await page.waitForTimeout(400);
      await textContrast(page, `${vpn} ${c.tag} after`, out);
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(500);
      await textContrast(page, `${vpn} ${c.tag} model`, out);
      // the model and the focus ring together: is the focused glowing control still visibly focused?
      const target = m === "pay" || m === "sort" || m === "pack" ? '[data-testid="done"].is-model' : '[data-testid="choice"].is-model';
      rings[`${vpn} ${c.tag} model`] = await ringContrast(page, target, `${vpn}-${c.tag}-model`, out).catch((e) => `error ${String(e).slice(0, 120)}`);
      await finishModel(page, ex);
      await nextExercise(page, ex.id);
    }
  }
  writeFileSync(`${QA}/contrast.json`, JSON.stringify({ out, rings }, null, 1));
  expect.soft(out).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ story, tutorial, outro by keyboard */
test("PSQA story by keyboard: Start and Skip reachable by Tab, the tutorial playable by keyboard, the outro skip and the reward buttons reachable", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  const notes: string[] = [];
  for (const vp of [VP["1280x800"]!, VP["863x360"]!]) {
    await page.setViewportSize(vp);
    await setState(page, 0);
    await page.goto("/play/pretend-shop");
    const begin = page.getByTestId("story-begin");
    await begin.or(page.getByTestId("story-skip")).first().waitFor({ timeout: 30_000 });
    if (await begin.isVisible()) {
      // any first key press unlocks sound and starts the story (AppContext): the Start button goes and Skip follows
      await page.keyboard.press("Tab");
      if (!(await begin.waitFor({ state: "detached", timeout: 5_000 }).then(() => true, () => false))) {
        await tabTo(page, '[data-testid="story-begin"]', 20).catch((e) => notes.push(`${vp.name}: story Start not reachable by Tab: ${String(e).slice(0, 200)}`));
        await page.keyboard.press("Enter");
      }
    }
    await page.getByTestId("story-skip").waitFor({ timeout: 10_000 });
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
    // the tutorial by keyboard only
    await solveKeys(page, ex, notes, `${vp.name} tutorial`).catch((e) => notes.push(`${vp.name}: tutorial not playable by keyboard: ${String(e).slice(0, 200)}`));
    await nextExercise(page, ex.id);
    if (vp.name !== "1280x800") continue;
    // the rest of the round by keyboard, then the outro's Skip and the reward buttons
    for (let i = 1; i < BAND; i++) {
      if ((await screen(page).count()) === 0) break;
      await ready(page).catch(() => undefined);
      if ((await screen(page).count()) === 0) break;
      const e2 = await current(page);
      await solveKeys(page, e2, notes, `round ${i} ${modeOf(e2)}`).catch((e) => notes.push(`round ${i}: ${String(e).slice(0, 200)}`));
      await nextExercise(page, e2.id);
    }
    await page.getByTestId("outro").waitFor({ timeout: 40_000 });
    await page.waitForTimeout(1500);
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
