import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { type Browser, type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { blockBuilders } from "../src/games/block-builders/definition";
import { BAND, isBigArt, modeOf, rollQ, trainRowsOf, type Mode } from "../src/games/block-builders/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Brix's Block Builders (ages 3–5). Unlike block-builders.spec.ts it:
 * plays by REAL Tab / Enter / Space only (no programmatic focus); audits every control on the page (not a list of test
 * ids) at the 3–5 bar (64 px aim, 44 px floor) with elementFromPoint at the centre and four inner points; audits every
 * text node (HTML and SVG) for size, clipping and overlap; checks the worked model is fully visible; repeats every
 * state with CI's fallback font (DejaVu Sans) forced; reads the accessibility tree; logs every caption the app's live
 * region shows while muted; measures contrast; compares state styles to find colour-only states; samples
 * getAnimations() under reduced motion; checks tap-tap with a real touchscreen; checks misses cost nothing.
 * Findings are soft-asserted and written as JSON to reviewDir("block-builders-qa"). Synthetic profile only; desktop
 * project only (viewports set explicitly). Each test is a few cases so it stays under ~5 minutes.
 */
const QA = reviewDir("block-builders-qa");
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
const SEED = 8123;
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const PLAY = ["choice", "done", "toy", "place", "block", "undo"];
const LINES = (JSON.parse(readFileSync(new URL("../src/games/block-builders/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
const asPattern = (t: string) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[^}]+\}/g, ".+?")}$`);
const PATTERNS = Object.entries(LINES).map(([k, l]) => [k, asPattern(l.text)] as const);
const keyOf = (c: string) => PATTERNS.find(([, re]) => re.test(c))?.[0] ?? `?${c.slice(0, 60)}`;

test.describe.configure({ mode: "parallel" });
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");

type Case = { level: number; mode: Mode; want?: (e: Exercise) => boolean; tag: string };
const C = (level: number, mode: Mode, tag?: string, want?: (e: Exercise) => boolean): Case => ({ level, mode, want, tag: tag ?? `L${level}-${mode}` });
const choiceN = (n: number) => (e: Exercise) => e.answer.kind === "choice" && e.answer.options.length === n;
const CASES: Case[] = [
  C(0, "pick"), C(0, "bottom"), C(1, "bottom"), C(6, "pick", "L6-pick4", choiceN(4)),
  C(2, "stack", "L2-stack3"), C(5, "stack", "L5-stack4", (e) => e.answer.kind === "sequence" && e.answer.order.length === 4), C(5, "steady"),
  C(1, "rolls"), C(3, "rolls", "L3-stacks", (e) => rollQ(e) === "stacks"), C(4, "slide"),
  C(5, "sort", "L5-sort4"), C(7, "sort", "L7-sort5", (e) => e.answer.kind === "match" && e.answer.items.length === 5),
  C(3, "job"), C(7, "job", "L7-job-bigpillow", (e) => e.answer.kind === "choice" && e.answer.options.some((o) => isBigArt(o.art))), C(6, "every"),
  C(3, "problem"), C(4, "fix"), C(7, "both"),
  C(1, "train", "L1-train-tower"), C(3, "train", "L3-train-wheels", (e) => trainRowsOf(e).length === 1 && trainRowsOf(e)[0] === "wheels"), C(4, "train", "L4-train-2rows", (e) => trainRowsOf(e).length === 2), C(6, "train", "L6-train-3rows", (e) => trainRowsOf(e).length === 3),
];
const chunks = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/* ---------------------------------------------------------------------------------------------- state + navigation */
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (t: string, v: string | number) => `[data-testid="${t}"][data-value="${v}"]`;
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/robots.txt");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "block-builders": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
function findCase(c: Case, seed = SEED) {
  for (let s = seed; s < seed + 120; s++) {
    const round = buildRound(blockBuilders, { level: c.level, seed: s });
    const ex = round.exercises.find((e) => e.difficulty === c.level + 1 && modeOf(e) === c.mode && !e.tutorial && (c.want ?? (() => true))(e));
    if (ex) return { ex, round, seed: s };
  }
  throw new Error(`no ${c.tag}`);
}
/** Resume a round on the case's item. `done` earlier items count as solved (closers always get BAND - 1). */
async function startAt(page: Page, c: Case, opts: { done?: number; seed?: number; keyboard?: boolean; wait?: boolean } = {}) {
  const { ex, round, seed } = findCase(c, opts.seed ?? SEED);
  const n = ex.closer ? BAND - 1 : opts.done ?? 0;
  const results = round.exercises.filter((e) => e.difficulty === c.level + 1 && !e.closer && e.id !== ex.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, c.level, { v: 1, gameId: "block-builders", progression: { difficulty: c.level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level: c.level, seed });
  await page.goto("/play/block-builders");
  if (opts.keyboard) {
    await page.getByTestId("start-game").waitFor();
    await tabTo(page, [], (s) => s.testid === "start-game");
    await page.keyboard.press("Enter");
  } else await press(page, '[data-testid="start-game"]');
  if (opts.wait === false) await answering(page);
  else await ready(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}

/* ---------------------------------------------------------------------------------------------- tap play */
async function tapMiss(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "sort" && a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
      await press(page, sel("toy", it.id));
      await press(page, sel("place", a.pairs[it.id] === "rollers" ? "stackers" : "rollers"));
    }
    return press(page, '[data-testid="done"]');
  }
  if (m === "stack" && a.kind === "sequence") {
    for (const id of [...a.order].reverse()) if ((await page.locator(sel("block", id)).count()) > 0) await press(page, sel("block", id));
    return press(page, '[data-testid="done"]');
  }
  if (m === "every" && a.kind === "set") {
    const wrong = a.options.filter((o) => !a.correct.includes(o.id));
    await press(page, sel("choice", wrong[n - 1]!.id));
    return press(page, '[data-testid="done"]');
  }
  if (m === "both" && a.kind === "sequence") {
    if (n === 1) return press(page, sel("choice", a.pieces.find((p) => p.id.startsWith("c") && p.id !== a.order[0])!.id));
    await press(page, sel("choice", a.order[0]!));
    await expect(page.getByTestId("bl-board")).toHaveAttribute("data-step", "2");
    return press(page, sel("choice", a.pieces.find((p) => p.id.startsWith("x") && p.id !== a.order[1])!.id));
  }
  if (m === "train" && a.kind === "set") {
    for (const row of trainRowsOf(ex)) {
      const right = a.correct.find((c) => c.startsWith(`${row}-`))!;
      const wrongs = a.options.filter((o) => o.id.startsWith(`${row}-`) && o.id !== right).map((o) => o.id);
      const id = row === "wheels" ? wrongs[n - 1]! : right;
      if ((await page.locator(sel("choice", id)).getAttribute("aria-disabled")) !== "true") await press(page, sel("choice", id));
    }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  await press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}
async function tapModel(page: Page, ex: Exercise) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "stack" && a.kind === "sequence") {
    for (const id of a.order) if ((await page.locator(sel("block", id)).count()) > 0) await press(page, sel("block", id));
    return press(page, '[data-testid="done"]');
  }
  if (m === "both" && a.kind === "sequence") {
    if ((await page.getByTestId("bl-board").getAttribute("data-step")) === "1") await press(page, sel("choice", a.order[0]!));
    return press(page, sel("choice", a.order[1]!));
  }
  if (["sort", "every"].includes(m) || (m === "train" && a.kind === "set")) return press(page, '[data-testid="done"]');
  return press(page, '[data-testid="choice"].is-model');
}
async function tapSolve(page: Page, ex: Exercise) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (m === "sort" && a.kind === "match") {
    for (const it of a.items) { if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; await press(page, sel("toy", it.id)); await press(page, sel("place", a.pairs[it.id]!)); }
    return press(page, '[data-testid="done"]');
  }
  if (m === "stack" && a.kind === "sequence") return tapModel(page, ex);
  if (m === "both" && a.kind === "sequence") return tapModel(page, ex);
  if (a.kind === "set") {
    for (const id of a.correct) if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) !== "true") await press(page, sel("choice", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  return press(page, sel("choice", a.correct));
}

/* ---------------------------------------------------------------------------------------------- layout audit */
const auditPage = (page: Page, state: string) =>
  page.evaluate(({ state, PLAY }) => {
    const bad: string[] = [];
    const warn: string[] = [];
    const vw = innerWidth, vh = innerHeight;
    const de = document.documentElement;
    if (de.scrollWidth > vw + 1) bad.push(`page scrolls in x: ${de.scrollWidth} > ${vw}`);
    if (de.scrollHeight > vh + 1) bad.push(`page scrolls in y: ${de.scrollHeight} > ${vh}`);
    const desc = (e: Element) => {
      const h = e as HTMLElement;
      return `${e.tagName.toLowerCase()}${h.dataset?.testid ? `[${h.dataset.testid}${h.dataset.value ? `=${h.dataset.value}` : ""}]` : `.${String(e.getAttribute("class") ?? "").split(" ")[0]}`}`;
    };
    const shownEl = (e: Element) => {
      if (e.closest(".sr-only")) return false;
      for (let a: Element | null = e; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      }
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const clipOf = (e: Element, r: DOMRect, pad = 0) => {
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        if (r.top - pad < ar.top - 1 || r.bottom + pad > ar.bottom + 1 || r.left - pad < ar.left - 1 || r.right + pad > ar.right + 1) return desc(a);
      }
      return null;
    };
    const inHelper = (e: Element) => !!e.closest('[data-testid="helper"]');
    // 1. controls
    const controls = Array.from(document.querySelectorAll<HTMLElement>('button, [role="button"], [tabindex="0"], a[href]')).filter(shownEl);
    const play: { e: HTMLElement; r: DOMRect }[] = [];
    for (const e of controls) {
      const r = e.getBoundingClientRect();
      const n = desc(e);
      const isPlay = PLAY.includes(e.dataset.testid ?? "");
      const m = Math.min(r.width, r.height);
      if (m < 43.5) bad.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< 44 hard floor)`);
      else if (isPlay && m < 63.5) bad.push(`${n}: play target ${Math.round(r.width)}x${Math.round(r.height)} px (< 64 for 3–5)`);
      else if (!isPlay && m < 63.5 && !inHelper(e)) warn.push(`${n}: ${Math.round(m)} px (non-play, ≥ 44)`);
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) { bad.push(`${n}: off screen x ${Math.round(r.left)}–${Math.round(r.right)}/${vw}, y ${Math.round(r.top)}–${Math.round(r.bottom)}/${vh}`); continue; }
      const clip = clipOf(e, r);
      if (clip) { bad.push(`${n}: clipped by ${clip}`); continue; }
      for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !(hit === e || e.contains(hit))) { bad.push(`${n}: covered at (${fx},${fy}) by ${hit ? desc(hit) : "nothing"}${hit && inHelper(hit) ? " [helper]" : ""}`); break; }
      }
      if (isPlay) play.push({ e, r });
    }
    // 1b. play controls never overlap each other
    for (let i = 0; i < play.length; i++)
      for (let j = i + 1; j < play.length; j++) {
        const a = play[i]!.r, b = play[j]!.r;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        // sort toys wiggle (rotate) while waiting: their rotated boxes touch mid-wiggle, the laid-out ones don't
        if (play[i]!.e.dataset.testid === "toy" && play[j]!.e.dataset.testid === "toy") continue;
        if (ox > 2 && oy > 2) bad.push(`${desc(play[i]!.e)} overlaps ${desc(play[j]!.e)} by ${Math.round(ox)}x${Math.round(oy)} px`);
      }
    // 2. text: size, off screen, clipped, overlap
    const minPx: Record<string, number> = {};
    type Lab = { t: string; r: DOMRect; el: Element; helper: boolean };
    const labels: Lab[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const txt = n.textContent?.trim();
      if (!el || !txt || !shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
      if (!(el instanceof SVGElement) && el.getBoundingClientRect().width <= 1.5) continue; // visually hidden (sr-only pattern)
      let px = parseFloat(cs.fontSize);
      let r: DOMRect;
      if (el instanceof SVGElement) {
        const m = (el as unknown as SVGGraphicsElement).getScreenCTM?.();
        px *= m ? Math.hypot(m.a, m.b) : 1;
        const b = el.getBoundingClientRect();
        r = new DOMRect(b.left, b.top + b.height * 0.22, b.width, b.height * 0.56);
      } else {
        const range = document.createRange();
        range.selectNodeContents(n);
        r = range.getBoundingClientRect();
      }
      if (r.width === 0) continue;
      const key = desc(el);
      minPx[key] = Math.min(minPx[key] ?? 99, Math.round(px * 10) / 10);
      if (px < 11.95) bad.push(`text "${txt.slice(0, 40)}" at ${px.toFixed(1)} px (< 12) in ${key}`);
      if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1 || r.left < -1) bad.push(`text "${txt.slice(0, 30)}" off screen`);
      const clip = el instanceof SVGElement ? null : clipOf(el, r);
      if (clip && !el.closest(".bl-bg")) bad.push(`text "${txt.slice(0, 30)}" clipped by ${clip}`);
      // text wider than its own box with overflow hidden (e.g. a bin word cut off)
      const own = el as HTMLElement;
      if (!(el instanceof SVGElement) && own.scrollWidth > own.clientWidth + 1 && getComputedStyle(own).overflowX !== "visible") bad.push(`text "${txt.slice(0, 30)}" cut off inside ${key} (${own.scrollWidth} > ${own.clientWidth})`);
      const box = el.closest("button");
      if (box && !(el instanceof SVGElement)) {
        const br = box.getBoundingClientRect();
        if (r.left < br.left + 2 || r.right > br.right - 2 || r.bottom > br.bottom - 2) bad.push(`text "${txt.slice(0, 30)}" spills out of its button ${desc(box)} (text ${Math.round(r.width)} px wide in a ${Math.round(br.width)} px button)`);
      }
      labels.push({ t: txt, r, el, helper: inHelper(el) });
    }
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const A = labels[i]!, B = labels[j]!;
        if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
        const a = A.r, b = B.r;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox <= 3 || oy <= 3) continue;
        if (A.t === B.t && Math.abs(a.left - b.left) < 3 && Math.abs(a.top - b.top) < 3) continue;
        bad.push(`label "${A.t.slice(0, 28)}" (${desc(A.el)}) overlaps "${B.t.slice(0, 28)}" (${desc(B.el)}) by ${Math.round(ox)}x${Math.round(oy)} px${A.helper || B.helper ? " [helper]" : ""}`);
      }
    // 3. the scene's picture, result badge and chosen card are whole inside the scene panel
    const scene = document.querySelector<HTMLElement>(".bl-scene");
    if (scene && shownEl(scene)) {
      const sr = scene.getBoundingClientRect();
      if (sr.width < 120 || sr.height < 90) bad.push(`scene panel tiny: ${Math.round(sr.width)}x${Math.round(sr.height)}`);
      for (const s of ['[data-testid="result"]', '[data-testid="chosen-card"]', ".bl-friend"]) {
        const e = scene.querySelector<HTMLElement>(s);
        if (!e || !shownEl(e)) continue;
        const r = e.getBoundingClientRect();
        if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) bad.push(`${s} sticks out of the scene panel (clipped)`);
        if (s !== ".bl-friend") {
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (hit && !e.contains(hit)) bad.push(`${s} covered by ${desc(hit)}${inHelper(hit) ? " [helper]" : ""}`);
        }
      }
      const stage = scene.querySelector<HTMLElement>('[data-testid="stage"]');
      const tw = scene.querySelector<SVGGElement>(".bl-tw");
      if (tw && stage?.dataset.result !== "bad") {
        const r = tw.getBoundingClientRect();
        if (r.width > 0 && (r.top < sr.top - 1 || r.left < sr.left - 1 || r.right > sr.right + 1)) bad.push(`tower drawing runs out of the scene (y ${Math.round(r.top)} < ${Math.round(sr.top)})`);
      }
    }
    // 4. helper never off screen
    const helper = document.querySelector<HTMLElement>('[data-testid="helper"]');
    if (helper && shownEl(helper)) {
      const h = helper.getBoundingClientRect();
      if (h.bottom > vh + 1 || h.right > vw + 1 || h.left < -1 || h.top < -1) bad.push("helper off screen");
    }
    // 5. the worked model is fully visible
    const model: Record<string, unknown> = {};
    if (state === "model") {
      const glow = Array.from(document.querySelectorAll<HTMLElement>(".is-model, .is-lit")).filter(shownEl);
      model.glowing = glow.map(desc);
      for (const g of glow) {
        const r = g.getBoundingClientRect();
        if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) bad.push(`model ${desc(g)} off screen`);
        else if (clipOf(g, r)) bad.push(`model ${desc(g)} clipped by ${clipOf(g, r)}`);
        // the halo (9 px ring) must not be cut off by a clipping ancestor either
        else if (g.matches("button") && clipOf(g, r, 9)) warn.push(`model ${desc(g)} halo clipped by ${clipOf(g, r, 9)}`);
      }
      const ghosts = Array.from(document.querySelectorAll<SVGElement>('.bl-stage [stroke="#9a6e00"][stroke-dasharray]')).filter((e) => e.getBoundingClientRect().width > 0);
      model.ghosts = ghosts.length;
      if (scene) {
        const sr = scene.getBoundingClientRect();
        for (const gh of ghosts) {
          const r = gh.getBoundingClientRect();
          if (r.top < sr.top - 1 || r.bottom > sr.bottom + 1 || r.left < sr.left - 1 || r.right > sr.right + 1) { bad.push("model ghost block runs out of the scene"); break; }
        }
      }
      if (!glow.length) bad.push("worked model not visible: nothing glowing");
    }
    return { bad, warn, minPx, model };
  }, { state, PLAY });

const LAYOUT_CHUNKS = chunks(CASES, 3);
for (const vp of VIEWPORTS)
  LAYOUT_CHUNKS.forEach((group, gi) => {
    test(`QA layout ${vp.name} part ${gi + 1}/${LAYOUT_CHUNKS.length} [${group.map((c) => c.tag).join(", ")}]: start, helper, after first miss, model; app font and DejaVu`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(420_000);
      const errors = collectErrors(page);
      await page.setViewportSize(vp);
      const out: Record<string, string[]> = {};
      const warns: Record<string, string[]> = {};
      const models: Record<string, unknown> = {};
      const audit = async (key: string, state: string) => {
        const a = await auditPage(page, state);
        if (a.bad.length) out[key] = a.bad;
        if (a.warn.length) warns[key] = a.warn;
        if (state === "model") models[key] = a.model;
      };
      const check = async (key: string, shot: string, state = "") => {
        await audit(key, state);
        await page.screenshot({ path: `${QA}/layout-${vp.name}-${shot}.png` });
        const tag = await page.addStyleTag({ content: CI_FONT });
        await page.waitForTimeout(250);
        await audit(`${key} [DejaVu]`, state);
        await page.screenshot({ path: `${QA}/layout-${vp.name}-${shot}-dejavu.png` });
        await tag.evaluate((e) => (e as Element).remove());
        await page.waitForTimeout(80);
      };
      for (const c of group) {
        const ex = await startAt(page, c, { done: 2 });
        await page.waitForTimeout(500);
        await check(`${c.tag} start`, `${c.tag}-1start`);
        await tapMiss(page, ex, 1);
        await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => (out[`${c.tag} helper`] = ["helper never appeared after the first miss"]));
        await page.waitForTimeout(600);
        await check(`${c.tag} helper`, `${c.tag}-2helper`);
        await ready(page);
        await page.waitForTimeout(400);
        await check(`${c.tag} after-first-miss`, `${c.tag}-3after`);
        await tapMiss(page, ex, 2);
        await expect(page.locator(".is-model:visible, .is-lit:visible").first()).toBeVisible({ timeout: 25_000 }).catch(() => undefined);
        await ready(page);
        await page.waitForTimeout(700);
        await check(`${c.tag} model`, `${c.tag}-4model`, "model");
      }
      writeFileSync(`${QA}/layout-${vp.name}-part${gi + 1}.json`, JSON.stringify({ issues: out, warnings: warns, model: models }, null, 1));
      expect.soft(out, `${vp.name} layout issues`).toEqual({});
      expect.soft(errors).toEqual([]);
    });
  });

/* ---------------------------------------------------------------------------------------------- real keyboard */
type Stop = { testid: string; value: string; tag: string; label: string; disabled: boolean; ring: string; inHidden: boolean; visible: boolean; tabIndex: number; cls: string };
const active = (page: Page): Promise<Stop> =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    if (!e || e === document.body) return { testid: "", value: "", tag: "body", label: "", disabled: false, ring: "none", inHidden: false, visible: false, tabIndex: 0, cls: "" };
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    const ow = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 ? parseFloat(cs.outlineWidth) + Math.max(0, parseFloat(cs.outlineOffset)) : 0;
    const shadowPx = Math.max(0, ...Array.from(cs.boxShadow.matchAll(/(-?\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px/g)).map((m) => (Number(m[1]) === 0 && Number(m[2]) === 0 ? Number(m[4]) : 0)));
    const ringW = Math.max(ow, shadowPx);
    let ring = ringW >= 2 ? "visible" : "NONE";
    if (ring === "visible" && !e.matches(":focus-visible")) ring = "no :focus-visible";
    if (ring === "visible")
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX === "visible" && acs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        if (r.top - ringW < ar.top - 1 || r.bottom + ringW > ar.bottom + 1 || r.left - ringW < ar.left - 1 || r.right + ringW > ar.right + 1) { ring = `clipped by ${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}`; break; }
      }
    if (ring === "visible" && (r.top - ringW < -1 || r.bottom + ringW > innerHeight + 1 || r.left - ringW < -1 || r.right + ringW > innerWidth + 1)) ring = "cut by the viewport edge";
    return {
      testid: e.dataset.testid ?? "", value: e.dataset.value ?? "", tag: e.tagName.toLowerCase(), label: (e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 90),
      disabled: e.getAttribute("aria-disabled") === "true", ring, inHidden: !!e.closest('[aria-hidden="true"]'),
      visible: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, tabIndex: e.tabIndex, cls: String(e.className),
    };
  });
const name = (s: Stop) => (s.tag === "body" ? "body" : `${s.testid || s.tag}${s.value ? `=${s.value}` : ""}${s.disabled ? "(disabled)" : ""}`);
async function tabTo(page: Page, log: Stop[], ok: (s: Stop) => boolean, max = 40): Promise<number> {
  for (const back of [false, true]) {
    for (let i = 0; i < max; i++) {
      const a = await active(page);
      if (a.tag !== "body") log.push(a);
      if (ok(a) && !a.disabled) return i;
      await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    }
  }
  throw new Error(`never reached by Tab; last stops: ${log.slice(-10).map(name).join(" › ")}`);
}
const is = (t: string, v?: string) => (s: Stop) => s.testid === t && (v === undefined || s.value === v);
let flip = 0;
const key = async (page: Page) => { await page.keyboard.press(flip++ % 2 ? "Space" : "Enter"); await page.waitForTimeout(150); };

/** The same plays as tapMiss / tapSolve, by real Tab and Enter/Space. Returns notes. */
async function kbPlay(page: Page, ex: Exercise, what: "miss1" | "miss2" | "solve" | "model", log: Stop[], notes: string[]) {
  const a = ex.answer;
  const m = modeOf(ex);
  const tab = (t: string, v?: string) => tabTo(page, log, is(t, v));
  if (m === "sort" && a.kind === "match") {
    if (what === "model") { await tab("done"); return key(page); }
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
      const bin = what === "solve" ? a.pairs[it.id]! : a.pairs[it.id] === "rollers" ? "stackers" : "rollers";
      await tab("toy", it.id);
      await key(page);
      const f = await active(page);
      if (f.testid !== "place") notes.push(`sort: after picking up ${it.id} by keyboard focus is ${name(f)}, not a bin`);
      await tab("place", bin);
      await key(page);
      if ((await page.locator(sel("toy", it.id)).count()) !== 0) notes.push(`sort: ${it.id} still on the bench (in the Tab order) after Enter on its bin`);
      const g = await active(page);
      if (g.tag === "body" || g.disabled) notes.push(`sort: after placing ${it.id} focus is ${name(g)}`);
    }
    await tab("done");
    return key(page);
  }
  if (m === "stack" && a.kind === "sequence") {
    if (what !== "model" && what !== "solve") {
      for (const id of [...a.order].reverse()) {
        if ((await page.locator(sel("block", id)).count()) === 0) continue;
        await tab("block", id);
        await key(page);
        const g = await active(page);
        if (g.tag === "body" || g.disabled) notes.push(`stack: after putting ${id} on the tower focus is ${name(g)}`);
      }
    } else {
      for (const id of a.order) {
        if ((await page.locator(sel("block", id)).count()) === 0) continue;
        await tab("block", id);
        await key(page);
        if ((await page.locator(sel("block", id)).count()) !== 0) notes.push(`stack: block ${id} still on the bench after Enter`);
      }
    }
    await tab("done");
    return key(page);
  }
  if (m === "every" && a.kind === "set") {
    if (what === "model") { await tab("done"); return key(page); }
    const wrong = a.options.filter((o) => !a.correct.includes(o.id));
    const ids = what === "solve" ? a.correct : [wrong[what === "miss1" ? 0 : 1]!.id];
    for (const id of ids) {
      if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) === "true") continue;
      await tab("choice", id);
      await key(page);
      if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) !== "true") notes.push(`every: Enter/Space did not choose ${id}`);
    }
    await tab("done");
    return key(page);
  }
  if (m === "both" && a.kind === "sequence") {
    const card = a.pieces.find((p) => p.id.startsWith("c") && p.id !== a.order[0])!.id;
    const fix = a.pieces.find((p) => p.id.startsWith("x") && p.id !== a.order[1])!.id;
    if (what === "miss1") { await tab("choice", card); return key(page); }
    if ((await page.getByTestId("bl-board").getAttribute("data-step")) === "1") {
      await tab("choice", a.order[0]!);
      await key(page);
      await expect(page.getByTestId("bl-board")).toHaveAttribute("data-step", "2");
      await page.waitForTimeout(300);
      const f = await active(page);
      notes.push(`both: focus after the right card → ${name(f)}`);
      if (f.tag === "body" || f.disabled) notes.push(`both: focus lost after step 1 (${name(f)})`);
    }
    await tab("choice", what === "miss2" ? fix : a.order[1]!);
    return key(page);
  }
  if (m === "train" && a.kind === "set") {
    if (what === "model") { await tab("done"); return key(page); }
    for (const row of trainRowsOf(ex)) {
      const right = a.correct.find((c) => c.startsWith(`${row}-`))!;
      const wrongs = a.options.filter((o) => o.id.startsWith(`${row}-`) && o.id !== right).map((o) => o.id);
      const id = what === "solve" || row !== "wheels" ? right : wrongs[what === "miss1" ? 0 : 1]!;
      if ((await page.locator(sel("choice", id)).getAttribute("aria-disabled")) === "true") continue;
      await tab("choice", id);
      await key(page);
    }
    await tab("done");
    return key(page);
  }
  if (a.kind !== "choice") throw new Error("choice");
  const id = what === "solve" || what === "model" ? a.correct : a.options.filter((o) => o.id !== a.correct)[what === "miss1" ? 0 : 1]!.id;
  await tab("choice", id);
  return key(page);
}

const KB_CASES = CASES.filter((c) => !["L0-pick", "L0-bottom", "L6-pick4", "L5-stack4", "L3-stacks", "L5-sort4", "L7-job-bigpillow", "L3-train-wheels"].includes(c.tag));
const KB_CHUNKS = chunks(KB_CASES, 3);
for (const vp of [VP["1280x800"]!, VP["390x844"]!, VP["863x360"]!])
  KB_CHUNKS.forEach((group, gi) => {
    test(`QA keyboard ${vp.name} part ${gi + 1}/${KB_CHUNKS.length} [${group.map((c) => c.tag).join(", ")}]: real Tab/Enter/Space, two misses, model; rings, inert stops, used items leave the Tab order`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(420_000);
      const errors = collectErrors(page);
      await page.setViewportSize(vp);
      const issues: string[] = [];
      const report: Record<string, string[]> = {};
      for (const c of group) {
        const log: Stop[] = [];
        const notes: string[] = [];
        const ex = await startAt(page, c, { done: 2, keyboard: true, seed: SEED + 7 });
        notes.push(`focus after Start by Enter: ${name(await active(page))}`);
        // one full Tab cycle at the start
        const cycle = async (label: string) => {
          const seen: string[] = [];
          for (let t = 0; t < 30; t++) {
            await page.keyboard.press("Tab");
            const f = await active(page);
            seen.push(name(f));
            if (f.tag !== "body") log.push(f);
            if (t > 3 && seen.filter((x) => x === name(f)).length > 1) break;
          }
          notes.push(`${label} Tab cycle: ${seen.join(" › ")}`);
          return seen;
        };
        await cycle("start");
        await kbPlay(page, ex, "miss1", log, notes);
        await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${c.tag}: no helper after a keyboard first miss`));
        await ready(page);
        await page.waitForTimeout(400);
        const afterMiss = await active(page);
        notes.push(`focus after the first miss: ${name(afterMiss)} tabIndex ${afterMiss.tabIndex}`);
        if (afterMiss.tag === "body" || afterMiss.disabled || afterMiss.tabIndex < 0) issues.push(`${c.tag}: focus after the first miss is ${name(afterMiss)} (tabIndex ${afterMiss.tabIndex})`);
        // used / ruled-out / locked controls are out of the Tab order
        const used = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="bl-board"] button.is-out, [data-testid="bl-board"] button.is-ok')).map((e) => ({ id: `${e.dataset.testid}=${e.dataset.value}`, ti: e.tabIndex })));
        for (const u of used) if (u.ti >= 0) issues.push(`${c.tag}: used control ${u.id} still in the Tab order after the miss`);
        notes.push(`used after miss: ${used.map((u) => `${u.id}(${u.ti})`).join(", ") || "none"}`);
        await cycle("after miss");
        await kbPlay(page, ex, "miss2", log, notes);
        await expect(page.locator(".is-model:visible, .is-lit:visible").first()).toBeVisible({ timeout: 25_000 }).catch(() => issues.push(`${c.tag}: no worked model after a keyboard second miss`));
        await ready(page);
        await page.waitForTimeout(600);
        const atModel = await active(page);
        notes.push(`focus with the model: ${name(atModel)} model=${/is-model/.test(atModel.cls)}`);
        if (atModel.tag === "body" || atModel.disabled) issues.push(`${c.tag}: focus with the worked model is ${name(atModel)}`);
        await page.screenshot({ path: `${QA}/kb-${vp.name}-${c.tag}-model.png` });
        await cycle("model");
        await kbPlay(page, ex, "model", log, notes);
        const moved = await nextExercise(page, ex.id).then(() => true, () => false);
        if (!moved) { issues.push(`${c.tag}: keyboard could not finish the worked model`); await page.screenshot({ path: `${QA}/kb-${vp.name}-${c.tag}-stuck.png` }); }
        else if (!ex.closer) {
          await answering(page);
          await page.waitForTimeout(600);
          notes.push(`focus when the next item loads: ${name(await active(page))}`);
        }
        const uniq = (xs: Stop[]) => [...new Set(xs.map(name))];
        const inert = uniq(log.filter((s) => s.disabled));
        const noRing = [...new Set(log.filter((s) => s.ring !== "visible").map((s) => `${name(s)}: ${s.ring}`))];
        const hidden = uniq(log.filter((s) => s.inHidden || !s.visible));
        if (inert.length) issues.push(`${c.tag}: Tab stops on inert (aria-disabled) controls: ${inert.join(", ")}`);
        if (noRing.length) issues.push(`${c.tag}: focus ring problems: ${noRing.join("; ")}`);
        if (hidden.length) issues.push(`${c.tag}: Tab stops hidden / off screen: ${hidden.join(", ")}`);
        issues.push(...notes.filter((n) => /still|not a bin|lost|did not|focus is body|\(disabled\)$/.test(n)).map((n) => `${c.tag}: ${n}`));
        report[c.tag] = notes;
      }
      writeFileSync(`${QA}/keyboard-${vp.name}-part${gi + 1}.json`, JSON.stringify({ issues: [...new Set(issues)], report }, null, 1));
      expect.soft([...new Set(issues)]).toEqual([]);
      expect.soft(errors).toEqual([]);
    });
  });

test("QA keyboard: whole Ready-free Tab order from the page start reaches the first answer in few presses; Enter on a disabled Ready does nothing", async ({ page }) => {
  desktopOnly();
  test.setTimeout(300_000);
  const rows: string[] = [];
  for (const c of [C(2, "stack", "L2-stack3"), C(7, "sort", "L7-sort5"), C(6, "every")]) {
    const ex = await startAt(page, c, { keyboard: true });
    await page.locator("body").focus();
    const log: Stop[] = [];
    const n = await tabTo(page, log, (s) => ["choice", "toy", "block"].includes(s.testid));
    rows.push(`${c.tag}: ${n} Tabs from body to the first play control (${log.map(name).join(" › ")})`);
    // Ready is disabled until something is built: it must not be a Tab stop, and pressing it does nothing
    const r = await page.getByTestId("done").evaluate((e) => ({ dis: e.getAttribute("aria-disabled"), ti: (e as HTMLElement).tabIndex }));
    rows.push(`${c.tag}: Ready at start aria-disabled=${r.dis} tabIndex=${r.ti}`);
    expect.soft(r.ti, `${c.tag}: disabled Ready out of the Tab order`).toBe(-1);
    await page.getByTestId("done").evaluate((e) => (e as HTMLElement).click());
    await page.waitForTimeout(500);
    expect.soft(await screen(page).getAttribute("data-exercise"), `${c.tag}: disabled Ready did nothing`).toBe(ex.id);
    expect.soft(await page.getByTestId("helper").count(), `${c.tag}: disabled Ready gave no hint`).toBe(0);
    expect.soft(n, `${c.tag}: Tab presses from the page start to the first play control`).toBeLessThanOrEqual(8);
  }
  writeFileSync(`${QA}/keyboard-taborder.json`, JSON.stringify(rows, null, 1));
});

/* ---------------------------------------------------------------------------------------------- drag alternatives */
async function touchPage(browser: Browser, baseURL: string | undefined, vp: { width: number; height: number }) {
  const ctx = await browser.newContext({ baseURL, viewport: vp, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  return { ctx, page: await ctx.newPage() };
}
test("QA drag alternative: sort by tap-tap on a real touchscreen (390x844), take-back by tapping a bin, re-tap puts a thing down; drag with a mouse still works", async ({ browser, baseURL }) => {
  desktopOnly();
  test.setTimeout(300_000);
  const { ctx, page } = await touchPage(browser, baseURL, VP["390x844"]!);
  const rows: string[] = [];
  const c = C(7, "sort", "L7-sort5", (e) => e.answer.kind === "match" && e.answer.items.length === 5);
  const ex = await startAt(page, c);
  if (ex.answer.kind !== "match") throw new Error("match");
  const a = ex.answer;
  const tap = async (s: string) => { const b = (await page.locator(s).first().boundingBox())!; await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150); };
  const [i0, i1] = a.items;
  // tap, tap again: put down, nothing placed
  await tap(sel("toy", i0!.id));
  expect.soft(await page.locator(sel("toy", i0!.id)).getAttribute("aria-pressed"), "first tap picks it up").toBe("true");
  await tap(sel("toy", i0!.id));
  expect.soft(await page.locator(sel("toy", i0!.id)).getAttribute("aria-pressed"), "second tap puts it down").toBe("false");
  // tap one, then another: the second is the one picked up
  await tap(sel("toy", i0!.id));
  await tap(sel("toy", i1!.id));
  rows.push(`switch pick: ${i0!.id}=${await page.locator(sel("toy", i0!.id)).getAttribute("aria-pressed")} ${i1!.id}=${await page.locator(sel("toy", i1!.id)).getAttribute("aria-pressed")}`);
  await tap(sel("toy", i1!.id));
  // tap-tap places each, then tapping a bin with nothing picked up takes the last one back
  await tap(sel("toy", i0!.id));
  await tap(sel("place", a.pairs[i0!.id]!));
  await expect(page.locator(sel("posted", i0!.id))).toBeVisible();
  await page.screenshot({ path: `${QA}/taptap-placed.png` });
  await tap(sel("place", a.pairs[i0!.id]!));
  expect.soft(await page.locator(sel("posted", i0!.id)).count(), "tapping a bin with nothing picked up takes the last one back").toBe(0);
  for (const it of a.items) { await tap(sel("toy", it.id)); await tap(sel("place", a.pairs[it.id]!)); }
  await expect(page.getByTestId("done")).not.toHaveAttribute("aria-disabled", "true");
  await tap('[data-testid="done"]');
  await expect(page.locator('[data-testid="stage"], [data-testid="bl-board"]').first()).toBeVisible();
  await nextExercise(page, ex.id);
  rows.push("sort solved by touch tap-tap");
  // stack by touch taps (no drag anywhere)
  const s = await startAt(page, C(2, "stack", "L2-stack3"));
  if (s.answer.kind !== "sequence") throw new Error("seq");
  for (const id of s.answer.order) await tap(sel("block", id));
  await tap('[data-testid="done"]');
  await nextExercise(page, s.id);
  rows.push("stack solved by touch taps");
  await ctx.close();
  // mouse drag (the primary gesture) for completeness
  const p2 = await browser.newPage({ baseURL, viewport: VP["1280x800"]! });
  const ex2 = await startAt(p2, c);
  if (ex2.answer.kind !== "match") throw new Error("match");
  const it = ex2.answer.items[0]!;
  const A = (await p2.locator(sel("toy", it.id)).boundingBox())!, B = (await p2.locator(sel("place", ex2.answer.pairs[it.id]!)).boundingBox())!;
  await p2.mouse.move(A.x + A.width / 2, A.y + A.height / 2);
  await p2.mouse.down();
  for (let i = 1; i <= 15; i++) await p2.mouse.move(A.x + A.width / 2 + ((B.x + B.width / 2 - A.x - A.width / 2) * i) / 15, A.y + A.height / 2 + ((B.y + B.height / 2 - A.y - A.height / 2) * i) / 15);
  await p2.mouse.up();
  await expect(p2.locator(sel("posted", it.id))).toBeVisible();
  rows.push("mouse drag places a thing");
  await p2.close();
  writeFileSync(`${QA}/drag-alternative.json`, JSON.stringify(rows, null, 1));
});

/* ---------------------------------------------------------------------------------------------- screen reader */
const SR_CHUNKS = chunks(CASES, 6);
SR_CHUNKS.forEach((group, gi) => {
  test(`QA screen reader part ${gi + 1}/${SR_CHUNKS.length} [${group.map((c) => c.tag).join(", ")}]: each scene and tower has a text equivalent; states are announced; no answer leaks`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(420_000);
    await page.setViewportSize(VP["1280x800"]!);
    const issues: string[] = [];
    const dump: Record<string, unknown> = {};
    for (const c of group) {
      const ex = await startAt(page, c, { seed: SEED + 3 });
      const info = await page.evaluate(() => {
        const board = document.querySelector('[data-testid="bl-board"]')!;
        const btns = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="game-screen"] button')).filter((b) => b.getBoundingClientRect().width > 0);
        const unnamed = btns.filter((b) => !(b.getAttribute("aria-label") ?? b.textContent ?? "").trim()).map((b) => b.dataset.testid ?? b.className);
        const names = Array.from(board.querySelectorAll<HTMLElement>("button")).map((b) => `${b.dataset.testid}=${b.dataset.value}: ${b.getAttribute("aria-label")}`);
        const exposedSvgs = Array.from(board.querySelectorAll("svg")).filter((s) => !s.closest('[aria-hidden="true"]') && !s.closest("[role=img]") && !s.closest("button") && !s.getAttribute("aria-label")).length;
        const srOnly = Array.from(board.querySelectorAll(".sr-only")).map((e) => e.textContent ?? "");
        const imgs = Array.from(board.querySelectorAll("[role=img]")).map((e) => e.getAttribute("aria-label") ?? "");
        const live = Array.from(board.querySelectorAll("[aria-live]")).length;
        // pictures inside answer buttons: a 3–5 choice must be a picture
        const noPic = Array.from(board.querySelectorAll<HTMLElement>('button[data-testid="choice"], button[data-testid="toy"], button[data-testid="block"]')).filter((b) => !b.querySelector("svg")).map((b) => b.dataset.value);
        return { unnamed, names, exposedSvgs, srOnly, imgs, live, noPic, town: document.querySelector('[data-testid="block-town"] .sr-only')?.textContent ?? "" };
      });
      const tree = await screen(page).ariaSnapshot();
      const acc = `${tree}\n${info.srOnly.join("\n")}\n${info.imgs.join("\n")}`;
      if (info.unnamed.length) issues.push(`${c.tag}: unnamed buttons ${info.unnamed.join(", ")}`);
      if (info.exposedSvgs) issues.push(`${c.tag}: ${info.exposedSvgs} exposed svg(s) with no text alternative`);
      if (!info.srOnly[0]?.trim()) issues.push(`${c.tag}: no sr-only scene description`);
      if (!info.live) issues.push(`${c.tag}: no polite live region on the board`);
      if (info.noPic.length) issues.push(`${c.tag}: answers without a picture: ${info.noPic.join(", ")}`);
      if (!/Block Town: \d+ of \d+ buildings built/.test(info.town)) issues.push(`${c.tag}: Block Town has no text equivalent`);
      // what a sighted child needs, per kind
      const m = modeOf(ex);
      const a = ex.answer;
      const needs: [string, RegExp][] = [];
      if (m === "pick" || (m === "train" && trainRowsOf(ex)[0] === "tower")) needs.push(["each tower, bottom to top, in the option names", /Tower 1: the [a-z ]+(, then| block| plank| ball| log| box)/]);
      if (m === "bottom") needs.push(["the stack that waits above the empty bottom", /above an empty bottom place/]);
      if (m === "steady") needs.push(["the wobbling tower on the small block", /wobbles on the small block/]);
      if (m === "stack") needs.push(["the blocks to stack", /foam blocks to stack/], ["what is on the tower now", /Nothing on it yet|The tower, from the bottom/]);
      if (m === "rolls" || m === "slide") needs.push(["the things to test", /(Three things|At the top of a short)/]);
      if (m === "sort") needs.push(["the two bins", /Rollers.*Stackers|Stackers.*Rollers/]);
      if (m === "job" || m === "every") needs.push(["the job", /Block Town needs a/]);
      if (m === "problem" || m === "fix" || m === "both") needs.push(["the friend's situation", /(is|has|built|made) [a-z]/]);
      if (m === "train" && trainRowsOf(ex)[0] !== "tower") needs.push(["the rows of parts", /Wheels: choose one/]);
      for (const [what, re] of needs) if (!re.test(acc)) issues.push(`${c.tag}: the accessibility tree has no text for ${what}`);
      if (a.kind === "choice" && m === "pick") {
        // every tower name lists its pieces (sizes) — the visual cue for the answer
        for (const n of info.names.filter((x) => x.startsWith("choice="))) if (!/the (small|middle|big|long|flat|ball|can|log)/.test(n)) issues.push(`${c.tag}: a tower option name has no piece sizes: ${n}`);
      }
      if (/stays up!|\bcorrect\b|right answer|\(right\)/i.test(info.names.join("\n"))) issues.push(`${c.tag}: an option name leaks the answer before answering`);
      // first miss: the result and states are announced
      await tapMiss(page, ex, 1);
      await page.waitForTimeout(m === "sort" || m === "problem" || m === "both" ? 300 : 1000);
      const liveText = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="bl-board"] [aria-live]')).map((e) => e.textContent ?? "").join(" | "));
      await ready(page);
      const after = await page.evaluate(() => ({
        out: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="bl-board"] button.is-out')).map((e) => e.getAttribute("aria-label") ?? ""),
        ok: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="bl-board"] button.is-ok, [data-testid="place"]')).map((e) => e.getAttribute("aria-label") ?? ""),
        live: Array.from(document.querySelectorAll('[data-testid="bl-board"] [aria-live]')).map((e) => e.textContent ?? "").join(" | "),
      }));
      for (const l of after.out) if (!/tried already/i.test(l)) issues.push(`${c.tag}: a greyed-out option is not announced as tried: "${l}"`);
      if (!["sort", "problem", "both"].includes(m) && !/(Falls|Rolls|Stays|Soaks|Squishes|Flops|Too hard|bend|Breaks|Tears|no\.|Oh no|Slides|Stacks|was tried:|Let's look:)/i.test(`${liveText} ${after.live}`)) issues.push(`${c.tag}: the test result of the miss is not in any board live region (live: "${liveText}" → "${after.live}")`);
      await tapMiss(page, ex, 2);
      await expect(page.locator(".is-model:visible, .is-lit:visible").first()).toBeVisible({ timeout: 25_000 }).catch(() => undefined);
      await ready(page);
      await page.waitForTimeout(500);
      const glow = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".is-model, .is-lit")).filter((e) => e.getBoundingClientRect().width > 0 && e.matches("button")).map((e) => `${e.dataset.testid}=${e.dataset.value ?? ""}: ${e.getAttribute("aria-label")}`));
      if (!glow.some((g) => /glow|Gloop shows/i.test(g))) issues.push(`${c.tag}: the worked model is not announced on any control (${JSON.stringify(glow)})`);
      dump[c.tag] = { srOnly: info.srOnly, imgs: info.imgs, names: info.names, liveAfterMiss: liveText, after, glow, tree };
      await tapModel(page, ex);
      await nextExercise(page, ex.id);
    }
    writeFileSync(`${QA}/screenreader-part${gi + 1}.json`, JSON.stringify({ issues, dump }, null, 1));
    expect.soft(issues).toEqual([]);
  });
});

/* ---------------------------------------------------------------------------------------------- captions while muted */
async function recordCaptions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __caps: string[] };
    w.__caps = [];
    let last = "";
    const mo = new MutationObserver(() => {
      const t = (document.querySelector('[data-testid="live-caption"]')?.textContent ?? "").trim();
      if (t && t !== last) w.__caps.push(t);
      last = t;
    });
    document.addEventListener("DOMContentLoaded", () => mo.observe(document.body, { subtree: true, childList: true, characterData: true }));
  });
}
const caps = (page: Page) => page.evaluate(() => (window as unknown as { __caps: string[] }).__caps.slice());
const resetCaps = (page: Page) => page.evaluate(() => { (window as unknown as { __caps: string[] }).__caps = []; });

const CAP_CHUNKS = chunks(CASES, 4);
CAP_CHUNKS.forEach((group, gi) => {
  test(`QA captions muted part ${gi + 1}/${CAP_CHUNKS.length} [${group.map((c) => c.tag).join(", ")}]: prompt, explanation, first-miss hint, model lines and the green-button cue reach the live region; misses cost nothing`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(420_000);
    await recordCaptions(page);
    await page.setViewportSize(VP["1280x800"]!);
    const issues: string[] = [];
    const rows: string[] = [];
    for (const c of group) {
      const ex = await startAt(page, c, { done: 2, seed: SEED + 11, wait: false });
      await expect.poll(async () => (await caps(page)).some((t) => keyOf(t).startsWith("bl.prompt.")), { timeout: 12_000 }).toBe(true).catch(() => undefined);
      await ready(page);
      const start = await caps(page);
      const town0 = await page.getByTestId("block-town").getAttribute("data-done");
      const stars0 = await page.getByTestId("stars").getAttribute("data-done", { timeout: 1500 }).catch(() => null);
      await resetCaps(page);
      await tapMiss(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${c.tag}: no helper after the first miss`));
      // the shared helper shows the caption on screen; for its first 350 ms (before Gloop speaks) that can still be the
      // lingering prompt caption, so read the bubble once Gloop's own line is in it
      const bubbleNow = async () => (await page.getByTestId("helper").innerText({ timeout: 1000 }).catch(() => "")).replace(/\s+/g, " ").trim();
      let bubble = "";
      await expect.poll(async () => /^bl\.(hint|retry)/.test(keyOf((bubble = await bubbleNow()))), { timeout: 6000 }).toBe(true).catch(() => undefined);
      await ready(page);
      const miss1 = await caps(page);
      const shownNow = (await page.getByTestId("speech-bubble").innerText({ timeout: 1500 }).catch(() => "")).replace(/\s+/g, " ").trim();
      const readyOff = (await page.getByTestId("done").getAttribute("aria-disabled", { timeout: 1500 }).catch(() => null)) === "true";
      if (/^bl\.check/.test(keyOf(shownNow)) && readyOff) issues.push(`${c.tag}: after the first miss the prompt shows "${shownNow}" while Ready is disabled (nothing to check)`);
      if (/^bl\.check/.test(keyOf(miss1.at(-1) ?? ""))) issues.push(`${c.tag}: the last caption after the first miss is the green-button cue (${JSON.stringify(miss1.map(keyOf))})`);
      const town1 = await page.getByTestId("block-town").getAttribute("data-done");
      const stars1 = await page.getByTestId("stars").getAttribute("data-done", { timeout: 1500 }).catch(() => null);
      await resetCaps(page);
      await tapMiss(page, ex, 2);
      await ready(page);
      await page.waitForTimeout(1500);
      const miss2 = await caps(page);
      const town2 = await page.getByTestId("block-town").getAttribute("data-done");
      rows.push(`${c.tag}: start ${JSON.stringify(start.map(keyOf))} | miss1 ${JSON.stringify(miss1.map(keyOf))} bubble "${bubble.slice(0, 100)}" | miss2 ${JSON.stringify(miss2.map(keyOf))}`);
      if (!start.some((t) => keyOf(t).startsWith("bl.prompt."))) issues.push(`${c.tag}: prompt not captioned`);
      if (!miss1.some((t) => /^bl\.(hint|retry)/.test(keyOf(t)))) issues.push(`${c.tag}: no hint caption after the first miss (${JSON.stringify(miss1.map(keyOf))})`);
      if (bubble && !miss1.some((t) => bubble.includes(t) || t.includes(bubble))) issues.push(`${c.tag}: the helper bubble "${bubble.slice(0, 60)}" never reached the live region`);
      if (!miss2.some((t) => keyOf(t) === "bl.hint.show")) issues.push(`${c.tag}: "Watch Gloop show you" not captioned`);
      if (!miss2.some((t) => /^bl\.hint\.(yourTurn|readyTap|stackTap)$/.test(keyOf(t)))) issues.push(`${c.tag}: the "your turn" model line not captioned (${JSON.stringify(miss2.map(keyOf))})`);
      const unknown = [...start, ...miss1, ...miss2].filter((t) => keyOf(t).startsWith("?"));
      if (unknown.length) rows.push(`   ${c.tag}: captions not in voice.json (app lines?): ${JSON.stringify(unknown)}`);
      const harsh = [...start, ...miss1, ...miss2, bubble].filter((t) => /\b(wrong|incorrect|fail(ed)?|bad|careless|lose|lost|silly|no!)\b/i.test(t));
      if (harsh.length) issues.push(`${c.tag}: punishing words in captions: ${JSON.stringify(harsh)}`);
      if (town1 !== town0 || town2 !== town0) issues.push(`${c.tag}: a miss changed Block Town ${town0} → ${town1} → ${town2}`);
      if (stars1 !== stars0) issues.push(`${c.tag}: a miss changed the stars ${stars0} → ${stars1}`);
      // after the model, the item still counts: Block Town builds its building
      await tapModel(page, ex);
      if (!ex.closer) {
        await expect(page.getByTestId("block-town")).toHaveAttribute("data-done", String(Number(town0) + 1), { timeout: 15_000 }).catch(() => issues.push(`${c.tag}: no building for an item finished with the model`));
        await nextExercise(page, ex.id);
      } else {
        await expect(page.getByTestId("outro").or(page.getByTestId("achievement")).first()).toBeVisible({ timeout: 40_000 }).catch(() => issues.push(`${c.tag}: no outro after a modelled Train Day`));
      }
    }
    writeFileSync(`${QA}/captions-part${gi + 1}.json`, JSON.stringify({ issues, rows }, null, 1));
    expect.soft(issues).toEqual([]);
  });
});

test("QA captions muted: story intro, a between line, outro and reward lines; sticker awarded after a modelled finale", async ({ page }) => {
  desktopOnly();
  test.setTimeout(420_000);
  await recordCaptions(page);
  await setState(page, 0);
  await page.goto("/play/block-builders");
  await press(page, '[data-testid="story-begin"]');
  await expect(screen(page)).toHaveAttribute("data-phase", /answering|counting/, { timeout: 120_000 });
  const intro = await caps(page);
  const missing = ["bl.story.intro1", "bl.story.intro2", "bl.story.intro3", "bl.story.intro4"].filter((k) => !intro.some((t) => keyOf(t) === k));
  // a between line: two items solved, the third solved now → between2
  const c = C(1, "rolls");
  await resetCaps(page);
  const ex = await startAt(page, c, { done: 1 });
  await tapSolve(page, ex);
  await nextExercise(page, ex.id);
  await page.waitForTimeout(4000);
  const between = await caps(page);
  // the finale by the model, then the outro and reward
  await resetCaps(page);
  const fin = await startAt(page, C(1, "train", "L1-train-tower"));
  await tapMiss(page, fin, 1);
  await ready(page);
  await tapMiss(page, fin, 2);
  await ready(page);
  await tapModel(page, fin);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(2500);
  const end = await caps(page);
  const stickers = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress.stickers as string[]);
  await page.screenshot({ path: `${QA}/captions-reward.png` });
  const missOut = ["bl.story.outro1", "bl.story.outro2", "bl.story.outro3"].filter((k) => !end.some((t) => keyOf(t) === k));
  writeFileSync(`${QA}/captions-story.json`, JSON.stringify({ missingIntro: missing, intro: intro.map(keyOf), between: between.map(keyOf), end: end.map(keyOf), missingOutro: missOut, stickers }, null, 1));
  expect.soft(missing, "intro lines captioned").toEqual([]);
  expect.soft(between.map(keyOf), "between line after the second solved item").toContain("bl.story.between2");
  expect.soft(missOut, "outro lines captioned").toEqual([]);
  expect.soft(stickers, "sticker after a modelled finale").toContain("block-builder");
});

/* ---------------------------------------------------------------------------------------------- pre-readers */
test("QA pre-readers: every choice is a picture; word cards are read aloud after the prompt; press-and-hold says an option's name without choosing it", async ({ page }) => {
  desktopOnly();
  test.setTimeout(420_000);
  await recordCaptions(page);
  await page.setViewportSize(VP["1280x800"]!);
  const rows: string[] = [];
  const issues: string[] = [];
  for (const c of [C(3, "problem"), C(7, "both"), C(4, "fix"), C(3, "job"), C(6, "every"), C(7, "sort", "L7-sort5"), C(2, "stack", "L2-stack3"), C(4, "train", "L4-train-2rows", (e) => trainRowsOf(e).length === 2)]) {
    await resetCaps(page);
    const ex = await startAt(page, c);
    const m = modeOf(ex);
    const words = await page.locator('[data-testid="bl-board"] .bl-card-word, [data-testid="bl-board"] .bl-place-word').allInnerTexts();
    const cards = await page.locator('[data-testid="bl-board"] button[data-testid="choice"].is-card').count();
    // 1. word cards: after the prompt (and any explanation), Brix reads each card's word while it gets a ring
    if (cards) {
      const want = cards;
      await expect.poll(async () => new Set((await caps(page)).map(keyOf).filter((k) => k.startsWith("bl.name.card."))).size, { timeout: 40_000 }).toBe(want).catch(() => undefined);
      const read = [...new Set((await caps(page)).map(keyOf).filter((k) => k.startsWith("bl.name.card.")))];
      if (read.length !== want) issues.push(`${c.tag}: ${want} word cards (${words.join(", ")}) but only ${read.length} read aloud (${JSON.stringify((await caps(page)).map(keyOf))})`);
      rows.push(`${c.tag}: cards read aloud ${JSON.stringify(read)}`);
    }
    await ready(page);
    // 2. press and hold an option: its name is said and nothing is chosen
    const named = ["problem", "both", "fix", "job", "every"].includes(m) || (m === "train" && ex.answer.kind === "set");
    const opts = await page.locator('[data-testid="bl-board"] button[data-testid="choice"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    for (const v of opts.slice(0, 2)) {
      await page.waitForTimeout(1200);
      await resetCaps(page);
      const box = (await page.locator(sel("choice", v)).boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(800);
      await page.mouse.up();
      await page.waitForTimeout(1200);
      const said = (await caps(page)).map(keyOf);
      const phase = await screen(page).getAttribute("data-phase");
      const on = await page.locator(sel("choice", v)).getAttribute("aria-pressed");
      rows.push(`${c.tag}: hold ${v} said ${JSON.stringify(said)}; phase ${phase}`);
      if (named && !said.some((k) => k.startsWith("bl.name."))) issues.push(`${c.tag}: holding ${v} says no name (${JSON.stringify(said)})`);
      if (phase !== "answering" || on === "true") issues.push(`${c.tag}: holding ${v} chose it (phase ${phase}, pressed ${on})`);
    }
    if (!named) rows.push(`   ${c.tag}: picture-only answers (towers, blocks, toys): no names, so the shape is not given away`);
    await page.screenshot({ path: `${QA}/prereader-${c.tag}.png` });
  }
  writeFileSync(`${QA}/prereaders.json`, JSON.stringify({ issues, rows }, null, 1));
  expect.soft(issues).toEqual([]);
});

/* ---------------------------------------------------------------------------------------------- contrast + colour-only */
const contrastAudit = (page: Page) =>
  page.evaluate(() => {
    const parse = (c: string) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = "1"] = m[1]!.split(/[ ,/]+/).filter(Boolean); return [Number(r), Number(g), Number(b), Number(a)] as const; };
    const lum = ([r, g, b]: readonly number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
    const ratio = (a: readonly number[], b: readonly number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
    const blend = (top: readonly number[], under: readonly number[]) => [0, 1, 2].map((i) => top[i]! * top[3]! + under[i]! * (1 - top[3]!));
    const bgOf = (el: Element): number[] => {
      const chain: (readonly number[])[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage.includes("gradient")) { const all = cs.backgroundImage.match(/rgba?\([^)]+\)/g) ?? []; // worst case of the gradient's stops is reported elsewhere; use the lightest-luminance-far stop
          const cols = all.map((x) => parse(x)!).filter(Boolean); if (cols.length) { chain.push(cols[0]!); break; } }
        const c = parse(cs.backgroundColor);
        if (c && c[3] > 0) { chain.push(c); if (c[3] >= 1) break; }
      }
      let col = [255, 255, 255];
      for (const c of chain.reverse()) col = blend(c, col);
      return col;
    };
    const opacityOf = (el: Element) => { let op = 1; for (let e: Element | null = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity); return op; };
    const bad: string[] = [];
    const root = document.querySelector('[data-testid="game-screen"]') ?? document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim() || el.closest(".sr-only")) continue;
      // the shared prompt pill and Ready button sit on gradients this audit can't sample (first stop only): checked in the app-wide audit
      if (el.closest('[data-testid="prompt"], [data-testid="done"]')) continue;
      seen.add(el);
      if (el.getBoundingClientRect().width === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || el instanceof SVGElement) continue;
      if (/rgba\([^)]*,\s*0\)|transparent/.test(cs.color)) continue;
      const op = opacityOf(el);
      if (op === 0) continue;
      // caught mid-fade (a speech bubble leaving): not a resting state
      if (op < 1) { let fading = false; for (let e: Element | null = el; e && !fading; e = e.parentElement) fading = e.getAnimations().some((a) => a.playState === "running"); if (fading) continue; }
      const btn = el.closest("button");
      if (btn?.getAttribute("aria-disabled") === "true" && !/is-ok|is-model|is-out|is-on/.test(String(btn.className))) continue; // inactive control: exempt
      const fg = parse(cs.color)!;
      const bg = bgOf(el);
      const cr = ratio(blend([fg[0], fg[1], fg[2], fg[3] * op], bg), bg);
      const px = parseFloat(cs.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
      if (cr < (large ? 3 : 4.5)) bad.push(`"${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px}px ${cs.fontWeight}) in ${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}${op < 1 ? ` [opacity ${op.toFixed(2)}]` : ""}`);
    }
    // non-text: each enabled play control's border against its surroundings
    for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="bl-board"] button, .bl-tray button'))) {
      if (b.getBoundingClientRect().width === 0 || b.dataset.testid === "done") continue;
      if (b.getAttribute("aria-disabled") === "true" && !/is-ok|is-model|is-out/.test(b.className)) continue;
      const cs = getComputedStyle(b);
      const par = bgOf(b.parentElement!);
      const op = opacityOf(b);
      const bc = parse(cs.borderTopColor);
      const borderCr = bc && parseFloat(cs.borderTopWidth) >= 1 ? ratio(blend([bc[0], bc[1], bc[2], bc[3] * op], par), par) : 0;
      const fillCr = ratio(bgOf(b), par);
      if (Math.max(borderCr, fillCr) < 3) bad.push(`control ${b.dataset.testid}=${b.dataset.value ?? ""} (${b.className.split(" ").filter((x) => x.startsWith("is-")).join(" ")}): border ${borderCr.toFixed(2)}:1, fill ${fillCr.toFixed(2)}:1 (< 3:1)`);
    }
    return bad;
  });
/** Look of a state: everything but colour. */
const stateLooks = (page: Page) =>
  page.evaluate(() => {
    const look = (e: HTMLElement) => {
      const cs = getComputedStyle(e);
      const kids = Array.from(e.querySelectorAll("*")).filter((k) => !k.closest("svg") && (k as HTMLElement).getBoundingClientRect().width > 0).map((k) => String(k.getAttribute("class") ?? k.tagName)).join(",");
      return { text: e.innerText.replace(/\s+/g, " ").trim(), kids, bw: cs.borderTopWidth, bs: cs.borderTopStyle, ow: cs.outlineStyle === "none" ? "0" : `${cs.outlineWidth} ${cs.outlineStyle}`, sh: cs.boxShadow.replace(/rgba?\([^)]*\)/g, "c"), op: cs.opacity, after: getComputedStyle(e, "::after").content + getComputedStyle(e, "::after").width, before: getComputedStyle(e, "::before").content, tf: cs.transform, filter: cs.filter.replace(/[\d.]+/g, "#") };
    };
    const groups: Record<string, [string, string]> = {
      "answer tried already": [".bl-pick.is-out", ".bl-pick:not(.is-out):not(.is-model):not(.is-on):not(.is-ok)"],
      "answer chosen (every / train)": [".bl-pick.is-on:not(.is-ok):not(.is-out):not(.is-lit)", ".bl-pick:not(.is-on):not(.is-out):not(.is-model):not(.is-ok)"],
      "answer checked ok": [".bl-pick.is-ok", ".bl-pick:not(.is-ok):not(.is-out):not(.is-on):not(.is-model)"],
      "answer glowing (model)": [".bl-pick.is-model", ".bl-pick:not(.is-model):not(.is-out):not(.is-on)"],
      "train part shown by the model": [".bl-pick.is-lit", ".bl-pick:not(.is-lit):not(.is-out):not(.is-ok)"],
      "toy picked up": [".bl-toy.lifted", ".bl-toy:not(.lifted)"],
      "bin ready for a drop": [".bl-place.hot", ".bl-place:not(.hot)"],
      "Ready enabled vs disabled": ['[data-testid="done"]:not([aria-disabled="true"])', '[data-testid="done"][aria-disabled="true"]'],
      "stack count dot filled": [".bl-count i.is-on", ".bl-count i:not(.is-on)"],
      "step label now": [".bl-step-label .is-now", ".bl-step-label span:not(.is-now):not(.is-done)"],
      // (Block Town is left out: a built slot holds a drawn building, which this look ignores (svg), so it read as colour-only)
    };
    const out: Record<string, { state: Record<string, string>; plain: Record<string, string> | null }> = {};
    for (const [g, [s, p]] of Object.entries(groups)) {
      const e = document.querySelector<HTMLElement>(s);
      if (!e || e.getBoundingClientRect().width === 0) continue;
      const base = document.querySelector<HTMLElement>(p);
      out[g] = { state: look(e), plain: base ? look(base) : null };
    }
    return out;
  });
function colourOnly(a: Record<string, string>, b: Record<string, string> | null): boolean {
  if (!b) return false;
  const strip = (t: string) => t.replace(/\b\d+\b/g, "#");
  return strip(a.text!) === strip(b.text!) && a.kids === b.kids && a.bw === b.bw && a.bs === b.bs && a.ow === b.ow && a.sh === b.sh && a.after === b.after && a.before === b.before && a.tf === b.tf && Math.abs(Number(a.op) - Number(b.op)) < 0.15 && a.filter === b.filter;
}
const CON_CHUNKS = chunks(CASES, 6);
CON_CHUNKS.forEach((group, gi) => {
  test(`QA contrast and colour-only part ${gi + 1}/${CON_CHUNKS.length} [${group.map((c) => c.tag).join(", ")}]: text ≥ 4.5:1 (3:1 large), controls ≥ 3:1, states carry a mark or shape (1280x800)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(420_000);
    await page.setViewportSize(VP["1280x800"]!);
    const out: Record<string, string[]> = {};
    const colour: string[] = [];
    const looks: Record<string, unknown> = {};
    for (const c of group) {
      const ex = await startAt(page, c, { done: 3, seed: SEED + 5 });
      const s = await contrastAudit(page);
      const m = modeOf(ex);
      // partial build-ups to see the in-between states
      if (m === "sort") await press(page, '[data-testid="toy"]');
      if (m === "stack" && ex.answer.kind === "sequence") await press(page, sel("block", ex.answer.order[0]!));
      if ((m === "every" || (m === "train" && ex.answer.kind === "set")) && ex.answer.kind === "set") await press(page, sel("choice", ex.answer.correct[0]!));
      await page.waitForTimeout(250);
      const mid = await stateLooks(page);
      const sm = await contrastAudit(page);
      if (m === "sort") await press(page, '[data-testid="toy"].lifted');
      if (m === "stack") await press(page, '[data-testid="undo"]');
      if (m === "every" && ex.answer.kind === "set") await press(page, sel("choice", ex.answer.correct[0]!));
      await tapMiss(page, ex, 1);
      await ready(page);
      await page.waitForTimeout(300);
      const after = await stateLooks(page);
      const h = await contrastAudit(page);
      await page.screenshot({ path: `${QA}/contrast-${c.tag}-after.png` });
      await tapMiss(page, ex, 2);
      await ready(page);
      await page.waitForTimeout(700);
      const model = await stateLooks(page);
      const mo = await contrastAudit(page);
      await page.screenshot({ path: `${QA}/contrast-${c.tag}-model.png` });
      const all = { ...mid, ...after, ...model };
      looks[c.tag] = all;
      for (const [g, v] of Object.entries(all)) if (colourOnly(v.state, v.plain)) colour.push(`${c.tag}: "${g}" differs from its plain neighbour only by colour`);
      const list = [...new Set([...s.map((x) => `start: ${x}`), ...sm.map((x) => `building: ${x}`), ...h.map((x) => `after miss: ${x}`), ...mo.map((x) => `model: ${x}`)])];
      if (list.length) out[c.tag] = list;
    }
    writeFileSync(`${QA}/contrast-part${gi + 1}.json`, JSON.stringify({ contrast: out, colourOnly: [...new Set(colour)], looks }, null, 1));
    expect.soft(out).toEqual({});
    expect.soft([...new Set(colour)]).toEqual([]);
  });
});

test("QA contrast: fixed palette pairs that carry meaning (WCAG 1.4.11)", async ({ page }) => {
  desktopOnly();
  await page.goto("/robots.txt");
  const rows = await page.evaluate(() => {
    const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = (c: number[]) => 0.2126 * lin(c[0]!) + 0.7152 * lin(c[1]!) + 0.0722 * lin(c[2]!);
    const r = (a: string, b: string) => { const [x, y] = [L(hex(a)), L(hex(b))]; return Number(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2)); };
    return [
      ["tried-already border #8b8597 on bench #fffaf0", r("#8b8597", "#fffaf0"), 3],
      ["model ring #9a6e00 on white halo #ffffff", r("#9a6e00", "#ffffff"), 3],
      ["reduced-motion model outline #b07f00 on bench #fffaf0", r("#b07f00", "#fffaf0"), 3],
      ["reduced-motion model outline #b07f00 on sky panel #eaf8ff", r("#b07f00", "#eaf8ff"), 3],
      ["chosen ring #9a6b00 on bench #fffaf0", r("#9a6b00", "#fffaf0"), 3],
      ["stack count dot filled ink #2b2140 vs empty #ffffff", r("#2b2140", "#ffffff"), 3],
      ["next-block marker #9a6e00 on sky #d4efff", r("#9a6e00", "#d4efff"), 3],
      ["Block Town empty slot dashes rgba(43,33,64,.78) ≈ #514f64 on #d8f2e2", r("#514f64", "#d8f2e2"), 3],
      ["ghost block outline #9a6e00 on sky #d4efff", r("#9a6e00", "#d4efff"), 3],
      ["step label 2 (dashed ring, full ink #2b2140) on white, 15px bold text", r("#2b2140", "#ffffff"), 4.5],
      ["used-slot ring rgba(43,33,64,.25) ≈ #c9c5cc on bench #fffaf0 (decorative)", r("#c9c5cc", "#fffaf0"), 3],
    ] as [string, number, number][];
  });
  writeFileSync(`${QA}/contrast-palette.json`, JSON.stringify(rows.map(([k, v, min]) => `${v < min ? "FAIL" : "ok  "} ${k} = ${v}:1 (needs ${min})`), null, 1));
  for (const [k, v, min] of rows) if (!/decorative/.test(k)) expect.soft(v, k).toBeGreaterThanOrEqual(min);
});

/* ---------------------------------------------------------------------------------------------- reduced motion */
const running = (page: Page) =>
  page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    const nm = (a as CSSAnimation).animationName ?? `transition:${(a as CSSTransition).transitionProperty}`;
    const tm = a.effect?.getComputedTiming();
    const dur = Number(tm?.duration ?? 0);
    const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
    const moves = kf.some((f) => "transform" in f || "translate" in f || "rotate" in f || "scale" in f);
    return `${nm}${tm?.iterations === Infinity ? "(∞)" : ""}${moves && dur > 50 ? "[transform]" : ""}${dur <= 50 ? "(1ms)" : ""}@${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}` : "?"}`;
  }))]);
const tiltState = (page: Page) =>
  page.evaluate(() => Array.from(document.querySelectorAll<SVGGElement>(".bl-wobble .bl-tilt, .bl-wobble .bl-tw, .bl-thing, .bl-topblock, .bl-cargo, .bl-train, .bl-placed")).filter((e) => e.getBoundingClientRect().width > 0).map((e) => `${String(e.getAttribute("class")).split(" ")[0]}: ${getComputedStyle(e).transform} anim=${getComputedStyle(e).animationName}`));
const RM_CASES = [C(1, "bottom"), C(5, "steady"), C(2, "stack", "L2-stack3"), C(1, "rolls"), C(3, "rolls", "L3-stacks", (e) => rollQ(e) === "stacks"), C(4, "slide"), C(3, "job"), C(4, "fix"), C(1, "train", "L1-train-tower"), C(6, "train", "L6-train-3rows", (e) => trainRowsOf(e).length === 3)];
for (const rm of ["reduce", "no-preference"] as const)
  chunks(RM_CASES, 5).forEach((group, gi) => {
    test(`QA reduced motion=${rm} part ${gi + 1}/2 [${group.map((c) => c.tag).join(", ")}]: the tilt, tip, roll and lap are off or instant; no loops; model is a dashed outline`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(420_000);
      await page.emulateMedia({ reducedMotion: rm });
      await page.setViewportSize(VP["1280x800"]!);
      const res: Record<string, unknown> = {};
      const moving: string[] = [];
      const sample = async (n: number, gap: number) => { const s: string[] = []; for (let i = 0; i < n; i++) { s.push(...(await running(page))); await page.waitForTimeout(gap); } return [...new Set(s)]; };
      for (const c of group) {
        const ex = await startAt(page, c, { done: 2 });
        const atStart = await sample(4, 150);
        await tapMiss(page, ex, 1);
        // during the test (the 1.4 s the clue waits for)
        const testing = await sample(6, 120);
        const tilt = await tiltState(page);
        await page.screenshot({ path: `${QA}/motion-${rm}-${c.tag}-test.png` });
        await ready(page);
        await tapMiss(page, ex, 2);
        await ready(page);
        await page.waitForTimeout(500);
        const model = await sample(5, 150);
        const glow = await page.locator(".is-model:visible").evaluateAll((els) => els.map((e) => { const s = getComputedStyle(e); return `${(e as HTMLElement).dataset.testid}: outline ${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}, anim ${s.animationName}`; }));
        await tapModel(page, ex);
        await page.waitForTimeout(150);
        const solved = await sample(8, 120);
        const tiltSolved = await tiltState(page);
        await page.screenshot({ path: `${QA}/motion-${rm}-${c.tag}-solved.png` });
        res[c.tag] = { atStart, testing, tilt, model, glow, solved, tiltSolved };
        if (rm === "reduce") {
          for (const [k, v] of Object.entries({ atStart, testing, model, solved })) for (const s of v) if (/\(∞\)|\[transform\]/.test(s) && !/critter|monster|helper|actor/.test(s)) moving.push(`${c.tag} ${k}: ${s}`);
          for (const g of glow) if (!/outline dashed/.test(g)) moving.push(`${c.tag}: model glow is not a dashed outline under reduced motion (${g})`);
          for (const t of tilt) if (/bl-tilt/.test(t) && !/none|matrix\(1, 0, 0, 1, 0, 0\)/.test(t)) moving.push(`${c.tag}: the Wobble Board is drawn tilted under reduced motion (${t})`);
        }
        if (!ex.closer) await nextExercise(page, ex.id);
      }
      writeFileSync(`${QA}/motion-${rm}-part${gi + 1}.json`, JSON.stringify({ moving, res }, null, 1));
      if (rm === "reduce") expect.soft(moving).toEqual([]);
      else expect(Object.values(res).length).toBeGreaterThan(0);
    });
  });

test("QA reduced motion: the board's own reduced-motion path also covers the tray's Ready, Block Town and the yard (prefers-reduced-motion only)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(300_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const rows: Record<string, unknown> = {};
  const ex = await startAt(page, C(6, "every"), { done: 2 });
  await tapMiss(page, ex, 1);
  await ready(page);
  await tapMiss(page, ex, 2);
  await ready(page);
  await page.waitForTimeout(500);
  rows.ready = await page.getByTestId("done").evaluate((e) => { const s = getComputedStyle(e); return { cls: e.className, outline: `${s.outlineStyle} ${s.outlineWidth}`, anim: s.animationName, dur: s.animationDuration }; });
  rows.running = await running(page);
  await tapModel(page, ex);
  await page.waitForTimeout(200);
  rows.townRunning = await running(page);
  writeFileSync(`${QA}/motion-tray.json`, JSON.stringify(rows, null, 1));
  expect.soft(JSON.stringify(rows.ready)).toMatch(/"outline":"dashed/);
  expect.soft((rows.townRunning as string[]).filter((s) => /\[transform\]|\(∞\)/.test(s) && !/critter|monster|helper|actor/.test(s))).toEqual([]);
});

/* ---------------------------------------------------------------------------------------------- never punished */
test("QA gentle failure: a double tap on a wrong answer counts once; misses never cost stars, buildings or the sticker; nothing harsh in names or live regions", async ({ page }) => {
  desktopOnly();
  test.setTimeout(420_000);
  const issues: string[] = [];
  const rows: string[] = [];
  for (const c of [C(1, "bottom"), C(3, "job"), C(4, "fix")]) {
    const ex = await startAt(page, c, { done: 3 });
    if (ex.answer.kind !== "choice") continue;
    const a = ex.answer;
    const w = a.options.find((o) => o.id !== a.correct)!.id;
    const loc = page.locator(sel("choice", w));
    await loc.dblclick({ force: true });
    await page.waitForTimeout(200);
    await loc.click({ force: true }).catch(() => undefined);
    await ready(page);
    await page.waitForTimeout(400);
    const glowing = await page.locator(".is-model").count();
    const outs = await page.locator('[data-testid="choice"].is-out').count();
    rows.push(`${c.tag}: after a double/triple tap on one wrong answer: ${outs} greyed, ${glowing} glowing (model)`);
    if (glowing > 0) issues.push(`${c.tag}: a double tap on one wrong answer counted as two misses (the model is already showing)`);
    const names = await page.locator('[data-testid="bl-board"] button').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
    const live = await page.locator('[data-testid="bl-board"] [aria-live]').allInnerTexts().catch(() => [] as string[]);
    const harsh = [...names, ...live].filter((t) => /\b(wrong|incorrect|fail|bad|oh no)\b/i.test(t));
    if (harsh.length) issues.push(`${c.tag}: harsh words: ${JSON.stringify(harsh)}`);
    await tapSolve(page, ex);
    await nextExercise(page, ex.id);
  }
  // the train's wrong-row live text
  const t = await startAt(page, C(6, "train", "L6-train-3rows", (e) => trainRowsOf(e).length === 3));
  await tapMiss(page, t, 1);
  await page.waitForTimeout(600);
  const live = (await page.locator('[data-testid="bl-board"] [aria-live]').allInnerTexts()).join(" | ");
  rows.push(`train wrong-row live region: "${live}"`);
  if (/oh no/i.test(live)) issues.push(`L6-train-3rows: the live region opens a miss with "Oh no:" ("${live}")`);
  writeFileSync(`${QA}/gentle.json`, JSON.stringify({ issues, rows }, null, 1));
  expect.soft(issues).toEqual([]);
});
