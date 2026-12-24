import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { globeWorkshop } from "../src/games/globe-workshop/definition";
import { CITIES } from "../src/games/globe-workshop/data";
import { BAND } from "../src/games/globe-workshop/generator";
import { type Mode, fmtUtc, modeOf, wrap24 } from "../src/games/globe-workshop/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Yonder's Globe Workshop (ages 12–14). Unlike globe-workshop.spec.ts it plays
 * by REAL Tab / Enter / Space only (no programmatic focus), audits every text node (not only diagram text) for size and
 * for labels overlapping other labels, checks that the worked model is fully visible, adds 360×780, reads the
 * accessibility tree for each map/scene, logs every caption the live region shows while muted, measures contrast of
 * active text and control borders, checks that state is not shown by colour alone, checks reduced motion with
 * getAnimations(), and checks that misses never cost the child anything. Synthetic profile only. Desktop project only
 * (viewports set explicitly). The layout sweep audits each state twice: as rendered and with CI's fallback font (DejaVu Sans)
 * forced. Findings are collected into JSON under reviewDir("globe-workshop-qa") and soft-asserted,
 * so one run reports every defect.
 */
const QA = reviewDir("globe-workshop-qa");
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
const SEED = 7319;
const P = (ex: Exercise, k: string) => (ex.params?.[k] as number | undefined) ?? 0;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");
/** CI renders with the fallback font (the self-hosted web fonts load late there); FONTCONFIG_FILE alone changes nothing. */
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const MODEL_SHOWN = '[data-testid="model-steps"]:visible, .is-model:visible';

test.describe.configure({ mode: "parallel" });

/* ------------------------------------------------------------------------------------------------ state + navigation */
async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  // a static file on the app's origin: storage is reachable without booting the whole app first
  await page.goto("/robots.txt");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "globe-workshop": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current item is the first of `mode` (matching `want`), with `done` items already solved. */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 3, seed = SEED, viaKeyboard = false) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(globeWorkshop, { level, seed: s });
  for (let guard = 0; guard < 300 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(globeWorkshop, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "globe-workshop", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/globe-workshop");
  if (viaKeyboard) {
    await page.getByTestId("start-game").waitFor();
    await tabTo(page, '[data-testid="start-game"]');
    await page.keyboard.press("Enter");
  } else await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  return buildRound(globeWorkshop, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);

/* ------------------------------------------------------------------------------------------------ tap play (copied from globe-workshop.spec.ts) */
const valueText = (v: number) => String(Math.round(v * 100) / 100);
async function typeTap(page: Page, v: number) {
  for (const d of valueText(v)) await press(page, sel("key", d));
  await expect(page.getByTestId("gw-display")).toContainText(valueText(v));
  return press(page, '[data-testid="done"]');
}
async function flagAt(page: Page) {
  const t = (await page.getByTestId("gw-flag").getAttribute("aria-label"))!;
  const lat = /equator/.test(t) ? 0 : Number(t.match(/(\d+) degrees (north|south)/)![1]) * (/south/.test(t) ? -1 : 1);
  const lon = /prime meridian/.test(t) ? 0 : Number(t.match(/(\d+) degrees (east|west)/)![1]) * (/west/.test(t) ? -1 : 1);
  return { lat, lon };
}
async function plotTap(page: Page, la: number, lo: number) {
  for (let guard = 0; guard < 40; guard++) {
    const c = await flagAt(page);
    if (c.lat === la && c.lon === lo) return;
    await press(page, sel("gw-dir", c.lat < la ? "n" : c.lat > la ? "s" : c.lon < lo ? "e" : "w"));
  }
}
async function clockTap(page: Page, v: number) {
  const cur = Number(await page.getByTestId("gw-dial").getAttribute("aria-valuenow"));
  let delta = wrap24(v - cur);
  if (delta > 12) delta -= 24;
  const hours = Math.trunc(delta), quarters = Math.round((delta - hours) * 4);
  for (let i = 0; i < Math.abs(hours); i++) await press(page, sel("gw-step", hours > 0 ? "+1 h" : "−1 h"));
  for (let i = 0; i < Math.abs(quarters); i++) await press(page, sel("gw-step", quarters > 0 ? "+15 min" : "−15 min"));
}
async function placeTap(page: Page, pairs: Record<string, string>, target: (v: string) => string) {
  for (const [item, to] of Object.entries(pairs)) {
    const card = page.locator(sel("gw-card", item));
    if ((await card.getAttribute("data-placed")) === to || (await card.getAttribute("aria-disabled")) === "true") continue;
    await press(page, sel("gw-card", item));
    await press(page, target(to));
  }
}
async function ticksTap(page: Page, want: readonly string[]) {
  const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  for (const id of on) if (!want.includes(id)) await press(page, sel("choice", id));
  for (const id of want) if (!on.includes(id)) await press(page, sel("choice", id));
}
async function deskTap(page: Page, pairs: Record<string, string>) {
  for (const k of Object.keys(pairs).filter((x) => x.startsWith("pin"))) {
    const card = page.locator(sel("gw-card", k));
    if ((await card.getAttribute("data-placed")) === pairs[k] || (await card.getAttribute("aria-disabled")) === "true") continue;
    await press(page, sel("gw-card", k));
    await press(page, sel("gw-pin", pairs[k]!));
  }
  for (const [k, v] of Object.entries(pairs)) {
    if (k.startsWith("pin")) continue;
    const b = page.locator(sel("gw-deskopt", v));
    if ((await b.getAttribute("aria-pressed")) !== "true" && (await b.getAttribute("aria-disabled")) !== "true") await press(page, sel("gw-deskopt", v));
  }
}
const matchTarget = (ex: Exercise) => (v: string) => (modeOf(ex) === "source" ? sel("gw-pin", v) : sel("gw-bin", v));

/** What a plausible wrong answer is, for the first or second miss (shared by tap and keyboard play). */
type Plan =
  | { kind: "choice"; id: string }
  | { kind: "plot" }
  | { kind: "clock"; value: number }
  | { kind: "numeric"; value: number }
  | { kind: "set"; want: string[] }
  | { kind: "match"; pairs: Record<string, string> }
  | { kind: "desk"; pairs: Record<string, string> };
async function wrongPlan(page: Page, ex: Exercise, n: 1 | 2): Promise<Plan> {
  const a = ex.answer;
  const mode = modeOf(ex);
  if (mode === "plot") return { kind: "plot" };
  if (mode === "clock" && a.kind === "numeric") {
    const cur = Number(await page.getByTestId("gw-dial").getAttribute("aria-valuenow"));
    let v = wrap24(cur + 1);
    if (Math.abs(v - a.value) < 0.01) v = wrap24(cur + 2);
    return { kind: "clock", value: v };
  }
  if (a.kind === "numeric") return { kind: "numeric", value: a.value + (n === 1 ? 7 : 9) * (mode === "span" && P(ex, "km") ? 111 : 1) };
  if (a.kind === "choice") return { kind: "choice", id: a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id))[n - 1]!.id };
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]?.id;
    return { kind: "set", want: wrong ? [...a.correct, wrong] : a.correct.slice(1) };
  }
  if (a.kind === "match") {
    const it0 = a.items[0]!.id;
    const right = a.pairs[it0]!;
    if (mode === "desk") {
      const groupOf = (t: string) => t.split(/-/)[0];
      const opts = a.targets.filter((t) => groupOf(t.id) === groupOf(right) && t.id !== right && !Object.values(a.pairs).includes(t.id));
      return { kind: "desk", pairs: { ...a.pairs, [it0]: opts[(n - 1) % opts.length]!.id } };
    }
    const opts = a.targets.filter((t) => t.id !== right && (mode !== "source" || !Object.values(a.pairs).includes(t.id)));
    return { kind: "match", pairs: { ...a.pairs, [it0]: opts[(n - 1) % opts.length]!.id } };
  }
  throw new Error(`unexpected ${a.kind}`);
}
async function missTap(page: Page, ex: Exercise, n: 1 | 2) {
  const w = await wrongPlan(page, ex, n);
  if (w.kind === "plot") return press(page, '[data-testid="done"]');
  if (w.kind === "clock") { await clockTap(page, w.value); return press(page, '[data-testid="done"]'); }
  if (w.kind === "numeric") return typeTap(page, w.value);
  if (w.kind === "choice") return press(page, sel("choice", w.id));
  if (w.kind === "set") { await ticksTap(page, w.want); return press(page, '[data-testid="done"]'); }
  if (w.kind === "desk") { await deskTap(page, w.pairs); return press(page, '[data-testid="done"]'); }
  await placeTap(page, w.pairs, matchTarget(ex));
  return press(page, '[data-testid="done"]');
}
async function solveTap(page: Page, ex: Exercise) {
  const a = ex.answer;
  const mode = modeOf(ex);
  if (mode === "plot") { await plotTap(page, P(ex, "la"), P(ex, "lo")); return press(page, '[data-testid="done"]'); }
  if (mode === "clock" && a.kind === "numeric") { await clockTap(page, a.value); return press(page, '[data-testid="done"]'); }
  if (a.kind === "numeric") return typeTap(page, a.value);
  if (a.kind === "choice") return press(page, sel("choice", a.correct));
  if (a.kind === "set") { await ticksTap(page, a.correct); return press(page, '[data-testid="done"]'); }
  if (a.kind === "match") {
    if (mode === "desk") await deskTap(page, a.pairs);
    else await placeTap(page, a.pairs, matchTarget(ex));
    return press(page, '[data-testid="done"]');
  }
}
/** Confirm the worked model (the glowing option for choices, else Done/Check/Send). */
async function confirmModel(page: Page) {
  if (await page.locator('.gw-opt.is-model:visible').count()) return press(page, ".gw-opt.is-model");
  return press(page, '[data-testid="done"]');
}

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean; tag?: string }[] = [
  { level: 0, mode: "pair" }, { level: 0, mode: "plot" }, { level: 3, mode: "span" }, { level: 7, mode: "span", want: (e) => P(e, "km") === 1, tag: "span-km" }, { level: 2, mode: "meridian" },
  { level: 1, mode: "clock" }, { level: 6, mode: "clock", want: (e) => P(e, "half") === 1, tag: "clock-half" }, { level: 1, mode: "call" }, { level: 5, mode: "exception" },
  { level: 2, mode: "peel", want: (e) => P(e, "v") === 0, tag: "peel-strips" }, { level: 4, mode: "peel", want: (e) => P(e, "v") === 1, tag: "peel-mercator" }, { level: 2, mode: "truesize" }, { level: 6, mode: "ratio" }, { level: 5, mode: "mapjob" },
  { level: 4, mode: "pushpull" }, { level: 3, mode: "reasons" }, { level: 5, mode: "history" },
  { level: 6, mode: "source" }, { level: 4, mode: "closure" }, { level: 6, mode: "madewhere" },
  { level: 0, mode: "desk", tag: "desk-two" }, { level: 7, mode: "desk", tag: "desk-full" },
];
const tagOf = (c: (typeof CASES)[number]) => c.tag ?? c.mode;

/* ------------------------------------------------------------------------------------------------ layout / legibility audit */
const auditPage = (page: Page, state: string) =>
  page.evaluate((state) => {
    const bad: string[] = [];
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
    // 1. every control: on screen, unclipped, ≥ 44 px, uncovered at its centre and four inner points
    const controls = Array.from(document.querySelectorAll<HTMLElement>('button, [role="slider"], [tabindex="0"], a[href]')).filter(shownEl);
    for (const e of controls) {
      const r = e.getBoundingClientRect();
      const n = desc(e);
      if (Math.min(r.width, r.height) < 43.5) bad.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< 44)`);
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) { bad.push(`${n}: off screen x ${Math.round(r.left)}–${Math.round(r.right)}/${vw}, y ${Math.round(r.top)}–${Math.round(r.bottom)}/${vh}`); continue; }
      const clip = clipOf(e, r);
      if (clip) { bad.push(`${n}: clipped by ${clip}`); continue; }
      for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]] as const) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !(hit === e || e.contains(hit))) { bad.push(`${n}: covered at (${fx},${fy}) by ${hit ? desc(hit) : "nothing"}`); break; }
      }
    }
    // 2. text size (HTML and SVG, rendered px), text off screen
    const root = document.querySelector('[data-testid="game-screen"]') ?? document.querySelector("main") ?? document.body;
    const minPx: Record<string, number> = {};
    type Lab = { t: string; r: DOMRect; el: Element; helper: boolean };
    const labels: Lab[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const txt = n.textContent?.trim();
      if (!el || !txt || !shownEl(el)) continue;
      const cs = getComputedStyle(el);
      // text painted transparent (the prompt text under a caption bubble) is not seen
      if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
      let px = parseFloat(cs.fontSize);
      let r: DOMRect;
      if (el instanceof SVGElement) {
        const m = (el as unknown as SVGGraphicsElement).getScreenCTM?.();
        px *= m ? Math.hypot(m.a, m.b) : 1;
        // an SVG text box spans the font's whole ascent and descent; trim it to the glyphs so stacked lines don't count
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
      // the prompt pill's small decorative icon (aria-hidden; a dial for time-zone items) is reported once, not per numeral
      if (px < 11.95 && el.closest("svg.gw-icon")) { if (!bad.some((b) => b.startsWith("decorative"))) bad.push(`decorative icon text "${txt}" at ${px.toFixed(1)} px (aria-hidden prompt icon)`); }
      else if (px < 11.95) bad.push(`text "${txt.slice(0, 40)}" at ${px.toFixed(1)} px (< 12) in ${key}`);
      if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1 || r.left < -1) bad.push(`text "${txt.slice(0, 30)}" off screen`);
      const svg = el.closest("svg");
      if (svg) {
        const sr = svg.getBoundingClientRect();
        if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) bad.push(`svg text "${txt.slice(0, 30)}" runs outside its picture`);
      }
      const clip = el instanceof SVGElement ? null : clipOf(el, r);
      if (clip && !el.closest(".gw-bg")) bad.push(`text "${txt.slice(0, 30)}" clipped by ${clip}`);
      labels.push({ t: txt, r, el, helper: !!el.closest('[data-testid="helper"]') });
    }
    // 3. no label overlapping another label (any two text runs from different, unrelated elements)
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const A = labels[i]!, B = labels[j]!;
        if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
        const a = A.r, b = B.r;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox <= 3 || oy <= 3) continue;
        if (A.t === B.t && Math.abs(a.left - b.left) < 3 && Math.abs(a.top - b.top) < 3) continue; // a halo copy
        // which one is on top at the overlap centre?
        bad.push(`label "${A.t.slice(0, 28)}" (${desc(A.el)}) overlaps "${B.t.slice(0, 28)}" (${desc(B.el)}) by ${Math.round(ox)}x${Math.round(oy)} px${A.helper || B.helper ? " [helper]" : ""}`);
      }
    // 4. text inside a box must fit it
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".gw-mcard, .gw-tick, .gw-opt, .gw-check, .gw-bin-btn, .gw-model, .gw-deskopt, .gw-letter, .gw-histcard, .gw-method, .gw-card, .gw-deskinfo, .gw-target, .gw-time, .gw-readout, .prompt-pill"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content taller than its box (${el.scrollHeight} > ${el.clientHeight}, overflow ${cs.overflowY})`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content wider than its box`);
    }
    // 5. the helper may not cover the model, the method card, the prompt or the answer panel
    const helper = document.querySelector<HTMLElement>('[data-testid="helper"]');
    if (helper && shownEl(helper)) {
      const h = helper.getBoundingClientRect();
      if (h.bottom > vh + 1 || h.right > vw + 1 || h.left < -1 || h.top < -1) bad.push(`helper off screen`);
      for (const s of ['[data-testid="model-steps"]', '[data-testid="gw-method"]', '[data-testid="prompt"]', ".gw-panel", ".gw-scene"]) {
        const t = document.querySelector(s)?.getBoundingClientRect();
        if (!t || !t.width) continue;
        const ox = Math.min(h.right, t.right) - Math.max(h.left, t.left), oy = Math.min(h.bottom, t.bottom) - Math.max(h.top, t.top);
        if (ox > 4 && oy > 4) {
          const top = document.elementFromPoint(Math.max(h.left, t.left) + ox / 2, Math.max(h.top, t.top) + oy / 2);
          if (top && helper.contains(top)) bad.push(`helper covers ${s} (${Math.round(ox)}x${Math.round(oy)} px)`);
        }
      }
    }
    // 6. the worked model is fully visible: the step list (where shown) and every glowing control
    const model: Record<string, unknown> = {};
    if (state === "model") {
      const ms = document.querySelector<HTMLElement>('[data-testid="model-steps"]');
      model.steps = ms ? (shownEl(ms) ? "shown" : "hidden (display/visibility)") : "absent";
      if (ms && shownEl(ms)) {
        const r = ms.getBoundingClientRect();
        if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) bad.push(`model steps off screen (y ${Math.round(r.top)}–${Math.round(r.bottom)} of ${vh})`);
        const clip = clipOf(ms, r);
        if (clip) bad.push(`model steps clipped by ${clip}`);
        if (ms.scrollHeight > ms.clientHeight + 2) bad.push(`model steps scroll inside their box (${ms.scrollHeight} > ${ms.clientHeight})`);
        for (const li of Array.from(ms.querySelectorAll("li"))) {
          const lr = li.getBoundingClientRect();
          if (lr.height === 0) continue;
          const lc = clipOf(li, lr);
          if (lc) { bad.push(`model step "${li.textContent?.slice(0, 30)}" clipped by ${lc}`); break; }
          const hit = document.elementFromPoint(lr.left + lr.width / 2, lr.top + lr.height / 2);
          if (hit && !li.contains(hit) && !hit.contains(li)) { bad.push(`model step "${li.textContent?.slice(0, 30)}" covered by ${desc(hit)}`); break; }
        }
        model.stepsText = Array.from(ms.querySelectorAll("li.is-on")).map((l) => l.textContent);
      }
      const glow = Array.from(document.querySelectorAll<HTMLElement>(".is-model")).filter(shownEl);
      model.glowing = glow.map(desc);
      for (const g of glow) {
        const r = g.getBoundingClientRect();
        if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) bad.push(`model ${desc(g)} off screen`);
        else if (clipOf(g, r)) bad.push(`model ${desc(g)} clipped by ${clipOf(g, r)}`);
      }
      if (!glow.length && model.steps !== "shown") bad.push("worked model not visible: no step list and nothing glowing");
    }
    return { bad, minPx, model };
  }, state);

// Each viewport runs in two parts (story, tutorial and the first half of the cases; then the rest, the outro and the
// reward), so CI's workers share the work: one part takes about 4–5 minutes.
const HALF = Math.ceil(CASES.length / 2);
for (const vp of VIEWPORTS) for (const part of [1, 2] as const) {
  test(`QA layout ${vp.name}: story, tutorial, every inner game and the World Desk (start, helper, after miss, model), outro, reward (part ${part} of 2)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_500_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const out: Record<string, string[]> = {};
    const models: Record<string, unknown> = {};
    const shot = (n: string) => page.screenshot({ path: `${QA}/layout-${vp.name}-${n}.png` });
    const audit = async (key: string, state = "") => {
      const a = await auditPage(page, state);
      if (a.bad.length) out[key] = a.bad;
      if (state === "model") models[key] = a.model;
    };
    /** Audit and shoot as rendered, then again with CI's fallback font (DejaVu Sans) forced, as CI measures it. */
    const check = async (key: string, shotName: string, state = "") => {
      await audit(key, state);
      await shot(shotName);
      const tag = await page.addStyleTag({ content: CI_FONT });
      await page.waitForTimeout(250);
      await audit(`${key} [DejaVu]`, state);
      await shot(`${shotName}-dejavu`);
      await tag.evaluate((e) => (e as Element).remove());
      await page.waitForTimeout(100);
    };
    if (part === 1) {
      await setState(page, 0);
      await page.goto("/play/globe-workshop");
      await press(page, '[data-testid="story-begin"]');
      await page.waitForTimeout(900);
      await check("story", "00-story");
      await press(page, '[data-testid="story-skip"]');
      await answering(page);
      await page.waitForTimeout(1500);
      await check("tutorial", "01-tutorial");
    }
    for (const c of part === 1 ? CASES.slice(0, HALF) : CASES.slice(HALF)) {
      const name = tagOf(c);
      const ex = await startAt(page, c.level, c.mode, c.want, 3);
      await page.waitForTimeout(600);
      await check(`${name} start`, `${name}-1start`);
      await missTap(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => (out[`${name} helper`] = ["helper never appeared after the first miss"]));
      await page.waitForTimeout(800);
      await check(`${name} helper`, `${name}-2helper`);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(300);
      await check(`${name} after-first-miss`, `${name}-3after`);
      await missTap(page, ex, 2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(900);
      await check(`${name} model`, `${name}-4model`, "model");
      if (c.tag === "desk-full") {
        await confirmModel(page);
        await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
        await page.waitForTimeout(900);
        await check("outro", "90-outro");
        await press(page, '[data-testid="outro-skip"]');
        await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
        await page.waitForTimeout(1500);
        await check("reward", "91-reward");
      }
    }
    writeFileSync(`${QA}/layout-${vp.name}-part${part}.json`, JSON.stringify({ issues: out, model: models }, null, 1));
    expect.soft(out, `${vp.name} layout issues`).toEqual({});
    expect.soft(errors).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ keyboard only */
type Stop = { what: string; disabled: boolean; visible: boolean; ring: string; inHidden: boolean };
const focusInfo = (page: Page): Promise<Stop> =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    if (!e || e === document.body) return { what: "body", disabled: false, visible: false, ring: "none", inHidden: false };
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    const ringW = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0 ? parseFloat(cs.outlineWidth) + Math.max(0, parseFloat(cs.outlineOffset)) : 0;
    let ring = ringW > 0 || (cs.boxShadow !== "none" && cs.boxShadow !== "") ? "visible" : "NONE";
    if (ring === "visible")
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX === "visible" && acs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        const p = ringW || 2;
        if (r.top - p < ar.top - 1 || r.bottom + p > ar.bottom + 1 || r.left - p < ar.left - 1 || r.right + p > ar.right + 1) { ring = `clipped by ${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}`; break; }
      }
    if (ring === "visible" && !e.matches(":focus-visible")) ring = "no :focus-visible";
    if (ring === "visible" && (r.top - ringW < -1 || r.bottom + ringW > innerHeight + 1 || r.left - ringW < -1 || r.right + ringW > innerWidth + 1)) ring = "off the viewport edge";
    return {
      what: `${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}${e.dataset.value ? `=${e.dataset.value}` : ""}]` : `.${String(e.className).split(" ")[0]}`} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 60)}"`,
      disabled: e.getAttribute("aria-disabled") === "true",
      visible: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
      ring,
      inHidden: !!e.closest('[aria-hidden="true"]'),
    };
  });
async function tabTo(page: Page, selector: string, max = 45, back = false): Promise<Stop[]> {
  const stops: Stop[] = [];
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return stops;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    stops.push(await focusInfo(page));
  }
  throw new Error(`Tab never reached ${selector}; stops: ${stops.map((s) => s.what).join(" › ")}`);
}
const tabEither = (page: Page, s: string) => tabTo(page, s, 45).catch(() => tabTo(page, s, 45, true));
const activeIs = (page: Page) => page.evaluate(() => {
  const e = document.activeElement as HTMLElement | null;
  if (!e || e === document.body) return "body";
  return `${e.dataset.testid ?? e.tagName.toLowerCase()}${e.dataset.value ? `=${e.dataset.value}` : ""}${e.classList.contains("is-model") ? " (model)" : ""}${e.getAttribute("aria-disabled") === "true" ? " (disabled)" : ""}`;
});

const KB_CASES = CASES.filter((c) => !["span-km", "peel-mercator"].includes(tagOf(c)));

const KB_HALF = Math.ceil(KB_CASES.length / 2);
for (const vp of [VP["1280x800"]!, VP["390x844"]!, VP["863x360"]!]) for (const part of [1, 2] as const) {
  test(`QA keyboard only ${vp.name}: every inner game and the World Desk by Tab/Enter/Space, a miss, the model; focus order and rings (part ${part} of 2)`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(2_000_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const log: Record<string, string[]> = {};
    const issues: string[] = [];
    let keyFlip = 0;
    const key = () => (keyFlip++ % 2 ? "Space" : "Enter");
    for (const c of part === 1 ? KB_CASES.slice(0, KB_HALF) : KB_CASES.slice(KB_HALF)) {
      const k = tagOf(c);
      const steps: string[] = [];
      const note = (m: string, stops: Stop[], cycle = false) => {
        for (const s of stops) {
          // Tab wraps through the document (body) between the last control and the top bar: not a defect while tabbing
          if (s.what === "body") { void cycle; continue; }
          if (s.disabled) issues.push(`${k} ${m}: Tab stops on an inert (aria-disabled) control ${s.what}`);
          if (!s.visible) issues.push(`${k} ${m}: Tab stops on an invisible/off-screen element ${s.what}`);
          if (s.inHidden) issues.push(`${k} ${m}: Tab stops inside aria-hidden: ${s.what}`);
          if (s.ring !== "visible") issues.push(`${k} ${m}: focus ring ${s.ring} on ${s.what}`);
        }
      };
      const cycle = async (m: string) => {
        const order: string[] = [];
        const first = await focusInfo(page);
        for (let t = 0; t < 45; t++) {
          await page.keyboard.press("Tab");
          const f = await focusInfo(page);
          note(m, [f], true);
          order.push(f.what.replace(/ ".*$/, ""));
          if (t > 2 && f.what === first.what) break;
        }
        steps.push(`${m} tab cycle: ${order.join(" › ")}`);
        return order;
      };
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 11, true);
      const a = ex.answer;
      const mode = modeOf(ex);
      steps.push(`focus after Start (Enter): ${await activeIs(page)}`);
      await helperGone(page);
      await answering(page);
      // a full Tab cycle from the start of the item
      await cycle("start");
      // exploration controls work from the keyboard
      if (mode === "meridian") {
        const before = await page.locator("svg.gw-globe-svg").getAttribute("aria-label");
        note("spin", await tabEither(page, sel("gw-spin", "east")));
        await page.keyboard.press(key());
        await page.waitForTimeout(200);
        if ((await page.locator("svg.gw-globe-svg").getAttribute("aria-label")) === before) issues.push(`${k}: the Spin button did not turn the globe from the keyboard`);
      }
      if (mode === "peel" && (await page.getByTestId("gw-slider").count())) {
        note("slider", await tabEither(page, '[data-testid="gw-slider"]'));
        const v0 = await page.getByTestId("gw-slider").getAttribute("aria-valuenow");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("End");
        await page.waitForTimeout(200);
        const v1 = await page.getByTestId("gw-slider").getAttribute("aria-valuenow");
        steps.push(`flatten slider ${v0} → ${v1} by ArrowRight/End`);
        if (v1 === v0) issues.push(`${k}: the Flatten slider does not move by keyboard`);
      }
      if (mode === "truesize" || mode === "ratio") {
        note("move", await tabEither(page, '[data-testid="gw-move"]'));
        await page.keyboard.press(key());
        await page.waitForTimeout(300);
        const lab = await page.getByTestId("gw-handle").getAttribute("aria-label");
        steps.push(`after Move: ${lab}`);
        if (!/on (Africa|Brazil|Australia)| at \d+ degrees south| at [0-9] degrees/.test(lab ?? "") && mode === "truesize") issues.push(`${k}: Move onto Africa did not move the outline by keyboard ("${lab}")`);
        note("handle", await tabEither(page, '[data-testid="gw-handle"]'));
        const l0 = await page.getByTestId("gw-handle").getAttribute("aria-label");
        await page.keyboard.press("ArrowUp");
        await page.waitForTimeout(150);
        if ((await page.getByTestId("gw-handle").getAttribute("aria-label")) === l0) steps.push(`arrow key on the outline did not change its label (${l0})`);
      }
      // ---- keyboard actions
      const kbType = async (v: number, viaKeys: boolean) => {
        if (viaKeys) {
          for (const d of valueText(v)) {
            note("keypad", await tabEither(page, sel("key", d)));
            await page.keyboard.press("Space");
          }
        } else await page.keyboard.type(valueText(v));
        await page.waitForTimeout(100);
        const shown = (await page.getByTestId("gw-display").innerText()).replace(/\s+/g, " ");
        if (!shown.includes(valueText(v))) issues.push(`${k}: typed ${valueText(v)} by keyboard but the display shows "${shown}"`);
        note("done", await tabEither(page, '[data-testid="done"]'));
        await page.keyboard.press("Enter");
      };
      const kbTicks = async (want: readonly string[]) => {
        const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
        for (const id of [...on.filter((x) => !want.includes(x)), ...want.filter((x) => !on.includes(x))]) {
          note("tick", await tabEither(page, sel("choice", id)));
          const before = await page.locator(sel("choice", id)).getAttribute("aria-pressed");
          await page.keyboard.press(key());
          await page.waitForTimeout(100);
          if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) === before) issues.push(`${k}: Enter/Space did not toggle tick ${id}`);
        }
      };
      const kbPlace = async (pairs: Record<string, string>, targetTid: string) => {
        for (const [item, to] of Object.entries(pairs)) {
          const card = page.locator(sel("gw-card", item));
          if ((await card.getAttribute("data-placed")) === to || (await card.getAttribute("aria-disabled")) === "true") continue;
          note("card", await tabEither(page, sel("gw-card", item)));
          await page.keyboard.press(key());
          await page.waitForTimeout(150);
          const f = await activeIs(page);
          if (!f.startsWith(targetTid)) issues.push(`${k}: after picking ${item} by keyboard, focus is ${f}, not a ${targetTid}`);
          note("target", await tabEither(page, sel(targetTid, to)));
          await page.keyboard.press(key());
          await page.waitForTimeout(150);
          if ((await card.getAttribute("data-placed")) !== to) issues.push(`${k}: keyboard on ${targetTid} ${to} did not place ${item}`);
          const after = await activeIs(page);
          if (after === "body" || after.includes("disabled")) issues.push(`${k}: after placing ${item}, focus is ${after}`);
          steps.push(`placed ${item} → ${to}; focus → ${after}`);
        }
      };
      const kbDesk = async (pairs: Record<string, string>) => {
        await kbPlace(Object.fromEntries(Object.entries(pairs).filter(([x]) => x.startsWith("pin"))), "gw-pin");
        for (const [row, v] of Object.entries(pairs)) {
          if (row.startsWith("pin")) continue;
          const b = page.locator(sel("gw-deskopt", v));
          if ((await b.getAttribute("aria-pressed")) === "true" || (await b.getAttribute("aria-disabled")) === "true") continue;
          note("deskopt", await tabEither(page, sel("gw-deskopt", v)));
          await page.keyboard.press(key());
          await page.waitForTimeout(100);
          if ((await b.getAttribute("aria-pressed")) !== "true") issues.push(`${k}: Enter/Space did not pick desk option ${v}`);
        }
      };
      const kbMiss = async (n: 1 | 2) => {
        const w = await wrongPlan(page, ex, n);
        if (w.kind === "choice") { note("choice", await tabEither(page, sel("choice", w.id))); await page.keyboard.press(key()); return; }
        if (w.kind === "plot") {
          if (n === 1) {
            const c0 = await flagAt(page);
            note("dir", await tabEither(page, sel("gw-dir", "n")));
            await page.keyboard.press(key());
            note("flag", await tabEither(page, '[data-testid="gw-flag"]'));
            await page.keyboard.press("ArrowRight");
            await page.waitForTimeout(120);
            const c1 = await flagAt(page);
            steps.push(`flag ${JSON.stringify(c0)} → ${JSON.stringify(c1)} by the N button and ArrowRight`);
            if (c1.lat !== c0.lat + 10 || c1.lon !== c0.lon + 10) issues.push(`${k}: the N button / ArrowRight on the flag did not move it 10° each`);
          }
          note("done", await tabEither(page, '[data-testid="done"]'));
          await page.keyboard.press(key());
          return;
        }
        if (w.kind === "clock") {
          const v0 = Number(await page.getByTestId("gw-dial").getAttribute("aria-valuenow"));
          if (n === 1) {
            note("dial", await tabEither(page, '[data-testid="gw-dial"]'));
            await page.keyboard.press("PageUp");
            if (Math.abs(wrap24(v0 + 1) - w.value) > 0.01) await page.keyboard.press("PageUp");
          } else {
            note("step", await tabEither(page, sel("gw-step", "+1 h")));
            await page.keyboard.press(key());
            if (Math.abs(wrap24(v0 + 1) - w.value) > 0.01) await page.keyboard.press(key());
          }
          await page.waitForTimeout(100);
          const v1 = Number(await page.getByTestId("gw-dial").getAttribute("aria-valuenow"));
          if (Math.abs(v1 - w.value) > 0.01) issues.push(`${k}: ${n === 1 ? "PageUp on the dial" : "the +1 h button"} left the clock at ${v1}, expected ${w.value}`);
          note("done", await tabEither(page, '[data-testid="done"]'));
          await page.keyboard.press("Enter");
          return;
        }
        if (w.kind === "numeric") return kbType(w.value, n === 1);
        if (w.kind === "set") { await kbTicks(w.want); note("done", await tabEither(page, '[data-testid="done"]')); await page.keyboard.press(key()); return; }
        if (w.kind === "desk") await kbDesk(w.pairs);
        else await kbPlace(w.pairs, mode === "source" ? "gw-pin" : "gw-bin");
        note("done", await tabEither(page, '[data-testid="done"]'));
        await page.keyboard.press(key());
      };
      await kbMiss(1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no helper after a keyboard first miss`));
      await answering(page);
      await page.waitForTimeout(300);
      const after1 = await activeIs(page);
      steps.push(`focus after the first miss: ${after1}`);
      if (/disabled|^body/.test(after1)) issues.push(`${k}: focus after the first miss lands on ${after1}`);
      await helperGone(page);
      // used items leave the Tab order: locked-right and ruled-out controls are never stops
      const locked = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gw-board"] .is-ok, [data-testid="gw-board"] .is-out')).filter((e) => e.matches("button, [role=slider]")).map((e) => ({ id: `${e.dataset.testid}=${e.dataset.value}`, ti: e.tabIndex })));
      for (const l of locked) if (l.ti >= 0) issues.push(`${k}: a used (locked/ruled-out) control ${l.id} is still in the Tab order`);
      steps.push(`used controls after the miss: ${locked.map((l) => `${l.id}(tabIndex ${l.ti})`).join(", ") || "none"}`);
      const order = await cycle("after first miss");
      const placedStops = order.filter((s) => s.includes("gw-card"));
      if (placedStops.length) steps.push(`cards still tabbable after the miss: ${placedStops.join(", ")}`);
      await kbMiss(2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no worked model after a keyboard second miss`));
      await answering(page);
      await page.waitForTimeout(500);
      const after2 = await activeIs(page);
      steps.push(`focus with the model: ${after2}`);
      const confirm = (await page.locator(".gw-opt.is-model:visible").count()) ? ".gw-opt.is-model" : '[data-testid="done"]';
      const onConfirm = await page.evaluate((s) => !!document.activeElement?.matches(s), confirm);
      if (!onConfirm) issues.push(`${k}: with the worked model, focus is ${after2}, not on the control that confirms it (${confirm})`);
      await page.screenshot({ path: `${QA}/kb-${vp.name}-${k}-model.png` });
      await cycle("model");
      // Tab to the confirming control (from wherever the cycle left focus) and press Enter
      note("confirm", await tabEither(page, confirm));
      await page.keyboard.press("Enter");
      const moved = await nextExercise(page, ex.id, 45_000).then(() => true, () => false);
      if (!moved) {
        issues.push(`${k}: Enter on the confirming control with the worked model did not move on (focus ${await activeIs(page)})`);
        await page.screenshot({ path: `${QA}/kb-${vp.name}-${k}-stuck.png` });
      } else {
        await page.waitForTimeout(500);
        const next = await activeIs(page);
        steps.push(`focus once the next item loads: ${next}`);
      }
      log[k] = steps;
    }
    writeFileSync(`${QA}/keyboard-${vp.name}-part${part}.json`, JSON.stringify({ issues: [...new Set(issues)], log }, null, 1));
    expect.soft([...new Set(issues)]).toEqual([]);
    expect.soft(errors).toEqual([]);
  });
}

test("QA keyboard: Enter on a focused keypad digit (span) — does it type, or submit what is already typed?", async ({ page }) => {
  desktopOnly();
  test.setTimeout(240_000);
  const res: Record<string, unknown> = {};
  const ex = await startAt(page, 3, "span", () => true, 3, SEED + 31, true);
  await helperGone(page);
  await answering(page);
  // 1. Enter on a digit with nothing typed
  await tabEither(page, sel("key", "1"));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(250);
  res.emptyEnterOn1 = (await page.getByTestId("gw-display").innerText()).replace(/\s+/g, " ");
  // 2. Space types; then Enter on another digit
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  res.afterSpaceOn1 = (await page.getByTestId("gw-display").innerText()).replace(/\s+/g, " ");
  await tabEither(page, sel("key", "4"));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  res.afterEnterOn4 = (await page.getByTestId("gw-display").innerText()).replace(/\s+/g, " ");
  res.phase = await screen(page).getAttribute("data-phase");
  res.helper = await page.getByTestId("helper").isVisible().catch(() => false);
  res.answer = ex.answer.kind === "numeric" ? ex.answer.value : null;
  const submitted = res.helper === true || res.phase !== "answering";
  res.verdict = submitted ? "Enter on digit 4 SUBMITTED the partial entry (counted as an attempt)" : String(res.afterEnterOn4).includes("14") ? "Enter typed the digit" : "Enter did nothing";
  writeFileSync(`${QA}/keypad-enter.json`, JSON.stringify(res, null, 1));
  console.log(`KEYPAD ENTER ${JSON.stringify(res)}`);
  expect.soft(submitted, "Enter on a focused digit key submitted a partial answer (a miss the child did not mean)").toBe(false);
  expect.soft(String(res.emptyEnterOn1), "Enter on a focused digit key with nothing typed does nothing (the key is a button)").toContain("1");
});

/* ------------------------------------------------------------------------------------------------ screen reader */
function voiceTexts(): string[] {
  const out: string[] = [];
  const walk = (v: unknown, k = "") => {
    if (typeof v === "string" && (k === "text" || k === "")) out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, k === "vary" ? "" : k));
    else if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) walk(vv, kk);
  };
  walk(JSON.parse(readFileSync("src/audio/voiceLines.json", "utf8")));
  walk(JSON.parse(readFileSync("src/games/globe-workshop/voice.json", "utf8")));
  return out;
}
const asPattern = (t: string) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[^}]+\}/g, ".+?")}$`);
const GW_LINES = (JSON.parse(readFileSync("src/games/globe-workshop/voice.json", "utf8")) as { lines: Record<string, { text: string; vary?: string[] }> }).lines;
const GW_PATTERNS = Object.entries(GW_LINES).flatMap(([k, l]) => [l.text, ...(l.vary ?? [])].map((t) => [k, asPattern(t)] as const));
const keyOf = (c: string) => GW_PATTERNS.find(([, re]) => re.test(c))?.[0] ?? `?${c.slice(0, 50)}`;

async function recordCaptions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __caps: { t: number; text: string }[] };
    w.__caps = [];
    const hook = () => {
      const el = document.querySelector('[data-testid="live-caption"]');
      if (!el) return void setTimeout(hook, 50);
      new MutationObserver(() => {
        const text = (el.textContent ?? "").trim();
        if (text && w.__caps.at(-1)?.text !== text) w.__caps.push({ t: Date.now(), text });
      }).observe(el, { childList: true, characterData: true, subtree: true });
    };
    hook();
  });
}
const captions = (page: Page) => page.evaluate(() => (window as unknown as { __caps?: { text: string }[] }).__caps?.map((c) => c.text) ?? []);
const resetCaps = (page: Page) => page.evaluate(() => { (window as unknown as { __caps: unknown[] }).__caps = []; });

for (const vp of [VP["1280x800"]!, VP["390x844"]!]) {
  test(`QA screen reader ${vp.name}: scenes and maps have a text equivalent for everything needed to answer; states and the model are announced`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    const issues: string[] = [];
    const dump: Record<string, unknown> = {};
    for (const c of CASES) {
      const k = tagOf(c);
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 23);
      await helperGone(page);
      await page.waitForTimeout(400);
      const mode = modeOf(ex);
      const tree = await screen(page).ariaSnapshot();
      const info = await page.evaluate(() => {
        const board = document.querySelector('[data-testid="gw-board"]')!;
        const unnamed = Array.from(board.querySelectorAll<HTMLElement>("button, [role=slider]")).filter((b) => !(b.getAttribute("aria-label") ?? b.textContent ?? "").trim()).map((b) => b.dataset.testid);
        const exposedSvgs = Array.from(board.querySelectorAll("svg")).filter((s) => !s.closest('[aria-hidden="true"]') && s.getAttribute("aria-hidden") !== "true" && !s.getAttribute("aria-label") && !s.closest("[role=img]")).length;
        const imgs = Array.from(board.querySelectorAll('[role="img"], [role="document"], [role="note"]')).map((s) => s.getAttribute("aria-label") ?? "");
        const a11y = board.querySelector('[data-testid="gw-a11y"]')?.textContent ?? "";
        // visible text a sighted child reads that sits only in aria-hidden places
        const hiddenText = Array.from(board.querySelectorAll('[aria-hidden="true"]')).map((h) => (h as HTMLElement).innerText ?? h.textContent ?? "").map((t) => t.replace(/\s+/g, " ").trim()).filter((t) => t && t.length > 1);
        return { unnamed, exposedSvgs, imgs, a11y, hiddenText };
      });
      const acc = `${tree}\n${info.a11y}\n${info.imgs.join("\n")}`;
      if (info.unnamed.length) issues.push(`${k}: board controls without a name: ${info.unnamed.join(", ")}`);
      if (info.exposedSvgs) issues.push(`${k}: ${info.exposedSvgs} exposed svg(s) without a text alternative`);
      if (!info.a11y.trim()) issues.push(`${k}: no sr-only text alternative (gw-a11y)`);
      if (info.imgs.some((l) => !l.trim())) issues.push(`${k}: a role=img/document/note without a label`);
      // the givens a sighted child uses, mode by mode
      const needs: [string, RegExp | string][] = [];
      if (mode === "pair") needs.push(["the pin's place on the grid", /sits (between|on|just)|degrees|lines/i]);
      if (mode === "plot") needs.push(["the target", /Move it to \d+°/], ["where the flag is now", /flag is at|Survey flag at|flag.*(equator|degrees)/i]);
      if (mode === "span") needs.push(["both latitudes", /latitude \d+°[NS].*latitude \d+°[NS]/]);
      if (mode === "clock") needs.push(["the first clock's time", /\d\d:\d\d/], ["the dial's value as text", /slider ".*clock"|clock/]);
      if (mode === "call") needs.push(["the free window", /free from \d\d:\d\d to \d\d:\d\d/]);
      if (mode === "exception") {
        const zones = ["Dubai", "New Delhi", "Kathmandu", "Chengdu", "Beijing", "Tokyo"].map((n) => CITIES.find((x) => x.name === n)).filter((x): x is NonNullable<typeof x> => !!x);
        for (const z of zones) needs.push([`${z.name}'s real clock (${fmtUtc(z.utc)})`, new RegExp(`${z.name}[^\\n]{0,60}${fmtUtc(z.utc).replace(/[+]/g, "\\+")}`)]);
      }
      if (mode === "truesize" || mode === "ratio") needs.push(["the real areas", /million square kilometers|million km²/]);
      if (mode === "source") needs.push(["each supplier pin's place", /Supplier pins.*[A-E], /], ["each crate's coordinates", /from \d+°[NS], \d+°[EW]/]);
      if (mode === "closure" || mode === "madewhere") needs.push(["the supply web", /supply web/]);
      if (mode === "desk") needs.push(["the pin positions", /Pins: [A-E], /]);
      if (mode === "peel" && P(ex, "v") === 1) needs.push(["the circles' latitudes", /equator.*40.*70/]);
      for (const [what, re] of needs) if (!(typeof re === "string" ? acc.includes(re) : re.test(acc))) issues.push(`${k}: the accessibility tree has no text for ${what}`);
      // answer leak: no option is announced as right before answering
      if (/\(checked: right\)|\(correct\)/.test(tree)) issues.push(`${k}: an option is announced as right before answering`);
      await missTap(page, ex, 1);
      await answering(page);
      await helperGone(page);
      const treeAfter = await screen(page).ariaSnapshot();
      // after the first miss: locked-right / ruled-out states are announced, not only shown
      const vis = await page.evaluate(() => ({
        ok: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gw-board"] button.is-ok, [data-testid="gw-board"] .gw-tick.is-ok')).map((e) => e.getAttribute("aria-label") ?? ""),
        out: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gw-board"] button.is-out')).map((e) => e.getAttribute("aria-label") ?? ""),
        bad: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gw-board"] .gw-tick.is-bad')).map((e) => e.getAttribute("aria-label") ?? ""),
        method: document.querySelector('[data-testid="gw-method"]')?.textContent ?? "",
      }));
      for (const l of vis.ok) if (!/checked: right|locked|already right/i.test(l)) issues.push(`${k}: a locked-right control is not announced as right: "${l.slice(0, 80)}"`);
      for (const l of [...vis.out, ...vis.bad]) if (!/checked|not this one|not a reason|not late/i.test(l)) issues.push(`${k}: a ruled-out control is not announced: "${l.slice(0, 80)}"`);
      if (vis.method && !treeAfter.includes(vis.method.slice(0, 30))) issues.push(`${k}: the method card is not in the accessibility tree`);
      await missTap(page, ex, 2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(700);
      const treeModel = await screen(page).ariaSnapshot();
      const m = await page.evaluate(() => {
        const ms = document.querySelector<HTMLElement>('[data-testid="model-steps"]');
        const shown = !!ms && getComputedStyle(ms).display !== "none" && ms.getBoundingClientRect().height > 0;
        const glowing = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gw-board"] .is-model')).filter((e) => e.getBoundingClientRect().width > 0);
        return { shown, glowingNames: glowing.map((g) => `${g.dataset.testid}=${g.dataset.value ?? ""}: ${g.getAttribute("aria-label") ?? g.getAttribute("aria-valuetext") ?? g.textContent ?? ""}`) };
      });
      const steps = m.shown && /How Gloop works it out/.test(treeModel);
      // on a board-filled model (sort bins, crates on pins, the desk card) each card's name says where the model put it
      const glowAnnounced = m.glowingNames.some((n) => /model|glow|Gloop|answer|filled in|worked|Now in: |Posted to pin|On supplier/i.test(n.replace(/^[^:]*: /, "")));
      const misleading = m.glowingNames.filter((n) => /Pick a (crate|letter|card) first/.test(n));
      if (misleading.length) issues.push(`${k}: with the worked model (nothing can be picked), glowing pins still say "Pick … first": ${JSON.stringify(misleading.map((x) => x.slice(0, 60)))}`);
      if (!steps && !glowAnnounced) issues.push(`${k}: with the worked model, a screen reader user is not told which control is the modelled answer (no step list in the tree; glowing: ${JSON.stringify(m.glowingNames.map((x) => x.slice(0, 70)))})`);
      dump[k] = { a11yDescription: info.a11y, labelled: info.imgs, hiddenText: info.hiddenText.slice(0, 20), start: tree, afterFirst: treeAfter, model: treeModel, modelInfo: m };
      await confirmModel(page);
      await nextExercise(page, ex.id);
    }
    writeFileSync(`${QA}/screenreader-${vp.name}.json`, JSON.stringify({ issues, dump }, null, 1));
    expect.soft(issues).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ captions while muted + never punished */
for (const part of [1, 2] as const)
test(`QA captions (muted): every prompt, explanation, hint and model line reaches the live region; misses cost nothing; hints escalate to a model (part ${part} of 2)`, async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  await recordCaptions(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  const issues: string[] = [];
  const rows: string[] = [];
  for (const c of part === 1 ? CASES.slice(0, HALF) : CASES.slice(HALF)) {
    const k = tagOf(c);
    const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 41);
    // the prompt starts a moment after the board answers; Gloop may explain the game first
    await expect.poll(async () => (await captions(page)).some((t) => keyOf(t).startsWith("gw.prompt.")), { timeout: 12_000 }).toBe(true).catch(() => undefined);
    await helperGone(page);
    await answering(page);
    const atStart = await captions(page);
    const stage0 = Number(await page.getByTestId("gw-board").getAttribute("data-stage"));
    const stickers0 = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress.stickers.length as number);
    await resetCaps(page);
    await missTap(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no helper after the first miss`));
    // the round-start explanation may still be in the bubble for a moment: wait for the bubble to show the hint
    let bubble = "";
    await expect.poll(async () => {
      bubble = (await page.getByTestId("helper").innerText({ timeout: 500 }).catch(() => bubble)).replace(/\s+/g, " ").trim();
      return (await captions(page)).some((t) => /^gw\.(hint|help|retry)/.test(keyOf(t)) && (bubble.includes(t) || t.includes(bubble)));
    }, { timeout: 10_000 }).toBe(true).catch(() => undefined);
    await answering(page);
    await helperGone(page);
    await page.waitForTimeout(400);
    const afterHint = await captions(page);
    const method = await page.getByTestId("gw-method").isVisible().catch(() => false);
    const stage1 = Number(await page.getByTestId("gw-board").getAttribute("data-stage"));
    if (/\b(wrong|incorrect|fail(ed)?|bad|careless|lost|silly)\b/i.test(bubble)) issues.push(`${k}: the hint uses punishing words: "${bubble}"`);
    if (stage1 !== stage0) issues.push(`${k}: a miss changed the school's map ${stage0} → ${stage1}`);
    await resetCaps(page);
    await missTap(page, ex, 2);
    await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no worked model after the second miss`));
    await answering(page);
    // the model line is captioned as the model appears (waiting for it, not a fixed 2.5 s)
    await expect.poll(async () => (await captions(page)).some((t) => /^gw\.model/.test(keyOf(t))), { timeout: 6_000 }).toBe(true).catch(() => undefined);
    const afterModel = await captions(page);
    const stage2 = Number(await page.getByTestId("gw-board").getAttribute("data-stage"));
    if (stage2 !== stage0) issues.push(`${k}: a second miss changed the school's map ${stage0} → ${stage2}`);
    rows.push(`${k}: start ${JSON.stringify(atStart.map(keyOf))} | miss1 ${JSON.stringify(afterHint.map(keyOf))} bubble "${bubble.slice(0, 90)}" method=${method} | miss2 ${JSON.stringify(afterModel.map(keyOf))}`);
    if (!atStart.some((t) => keyOf(t).startsWith("gw.prompt."))) issues.push(`${k}: the prompt was not captioned`);
    if (!afterHint.some((t) => /^gw\.(hint|help|retry)/.test(keyOf(t)))) issues.push(`${k}: no hint caption after the first miss (${JSON.stringify(afterHint.map(keyOf))})`);
    if (bubble && !afterHint.some((t) => bubble.includes(t) || t.includes(bubble))) issues.push(`${k}: the helper's bubble "${bubble.slice(0, 70)}" never reached the live region`);
    if (!method) issues.push(`${k}: no method card after the first miss`);
    if (!afterModel.some((t) => /^gw\.model/.test(keyOf(t)))) issues.push(`${k}: the model line was not captioned (${JSON.stringify(afterModel.map(keyOf))})`);
    const steps = await page.locator('[data-testid="model-steps"] li').allInnerTexts().catch(() => [] as string[]);
    rows.push(`   model steps on screen (not spoken by design, alongSay → null): ${JSON.stringify(steps)}`);
    await confirmModel(page);
    if (ex.closer) {
      await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
      await press(page, '[data-testid="outro-skip"]');
      await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
      const stickers = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress.stickers as string[]);
      if (!stickers.includes("globe-maker")) issues.push(`${k}: the badge was withheld after a modelled finale (stickers ${JSON.stringify(stickers)}, before ${stickers0})`);
    } else {
      await nextExercise(page, ex.id);
      if (await page.getByTestId("gw-board").count()) {
        await answering(page);
        const stage3 = Number(await page.getByTestId("gw-board").getAttribute("data-stage"));
        if (stage3 !== stage0 + 1) issues.push(`${k}: after the modelled answer the map went ${stage0} → ${stage3} (a strip withheld?)`);
      }
    }
  }
  const all = [...new Set(rows)];
  writeFileSync(`${QA}/captions-items-part${part}.json`, JSON.stringify({ issues, rows: all }, null, 1));
  console.log(`CAPTIONS\n${all.join("\n")}`);
  expect.soft(issues).toEqual([]);
});

test("QA captions (muted): a whole round from the story, intro / between / outro lines and no caption outside the voice catalogue", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  await recordCaptions(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await setState(page, 4);
  await page.goto("/play/globe-workshop");
  await press(page, '[data-testid="story-begin"]');
  await expect(screen(page)).toHaveAttribute("data-phase", /answering|counting/, { timeout: 120_000 });
  const intro = await captions(page);
  const textOf = (k: string) => [GW_LINES[k]!.text, ...(GW_LINES[k]!.vary ?? [])];
  const missingIntro = ["gw.story.intro1", "gw.story.intro2", "gw.story.intro3", "gw.story.intro4"].filter((id) => !intro.some((c) => textOf(id).some((t) => asPattern(t).test(c))));
  const ids: string[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    ids.push(`${ex.id}:${modeOf(ex)}`);
    await helperGone(page);
    await answering(page);
    if (i === 1 || i === 5) { await missTap(page, ex, 1); await answering(page); await helperGone(page); await answering(page); }
    await solveTap(page, ex);
    await nextExercise(page, ex.id);
  }
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 150_000 }).catch(async () => press(page, '[data-testid="outro-skip"]'));
  await page.waitForTimeout(1500);
  const all = await captions(page);
  const missingBetween = ["gw.story.between2", "gw.story.between4", "gw.story.between6"].filter((k) => !all.some((c) => textOf(k).some((t) => asPattern(t).test(c))));
  const missingOutro = ["gw.story.outro1", "gw.story.outro2", "gw.story.outro3", "gw.story.outro4"].filter((k) => !all.some((c) => textOf(k).some((t) => asPattern(t).test(c))));
  const patterns = voiceTexts().map(asPattern);
  const unmatched = [...new Set(all)].filter((t) => !patterns.some((p) => p.test(t)));
  writeFileSync(`${QA}/captions-round.json`, JSON.stringify({ ids, missingIntro, missingBetween, missingOutro, unmatched, captions: all.map((c) => `${keyOf(c)} | ${c}`) }, null, 1));
  expect.soft(missingIntro, "intro lines missing from the live region").toEqual([]);
  expect.soft(missingBetween, "between lines missing from the live region").toEqual([]);
  expect.soft(missingOutro, "outro lines missing from the live region").toEqual([]);
  expect.soft(unmatched, "captions not in any voice catalogue").toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ contrast and state-by-colour */
const contrastAudit = (page: Page) =>
  page.evaluate(() => {
    const parse = (c: string) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = "1"] = m[1]!.split(/[ ,/]+/).filter(Boolean); return [Number(r), Number(g), Number(b), Number(a)] as const; };
    const lum = ([r, g, b]: readonly number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
    const ratio = (a: readonly number[], b: readonly number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
    const blend = (top: readonly number[], under: readonly number[]) => [0, 1, 2].map((i) => top[i]! * top[3]! + under[i]! * (1 - top[3]!));
    const bgOf = (el: Element): number[] | "image" => {
      const chain: (readonly number[])[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage !== "none" && !cs.backgroundImage.includes("gradient")) return "image";
        if (cs.backgroundImage.includes("gradient")) { const m = cs.backgroundImage.match(/rgba?\([^)]+\)/); if (m) { chain.push(parse(m[0])!); break; } }
        const c = parse(cs.backgroundColor);
        if (c && c[3] > 0) { chain.push(c); if (c[3] >= 1) break; }
      }
      let col = [255, 255, 255];
      for (const c of chain.reverse()) col = blend(c, col);
      return col;
    };
    const opacityOf = (el: Element) => { let op = 1; for (let e: Element | null = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity); return op; };
    const bad: string[] = [];
    // this world's board (scene, panel, method card, model); the shared top bar, prompt pill and helper bubble are app chrome
    const root = document.querySelector('[data-testid="gw-board"]') ?? document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim() || el.closest(".sr-only")) continue;
      seen.add(el);
      if (el.getBoundingClientRect().width === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
      const op = opacityOf(el);
      if (op === 0) continue;
      const btn = el.closest("button, [role=slider]");
      // WCAG exempts inactive controls; a control that carries a state (✓ locked, model, ruled out) is still read
      const inactive = btn?.getAttribute("aria-disabled") === "true" && !/is-ok|is-model|is-right|is-on|is-out|is-checked|is-placed/.test(String(btn.getAttribute("class")));
      if (el instanceof SVGElement) {
        const fill = parse(cs.fill);
        if (!fill) continue;
        const r = el.getBoundingClientRect();
        const svg = el.closest("svg")!;
        el.style.visibility = "hidden";
        const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        el.style.visibility = "";
        let ub: number[] = [251, 246, 236];
        if (under && svg.contains(under)) { const f = parse(getComputedStyle(under).fill); if (f && f[3] > 0) ub = [f[0], f[1], f[2]]; }
        else if (under) { const b = bgOf(under); if (b !== "image") ub = b; }
        const stroke = parse(cs.stroke);
        if (stroke && stroke[3] > 0 && parseFloat(cs.strokeWidth) >= 2 && cs.paintOrder.startsWith("stroke")) ub = [stroke[0], stroke[1], stroke[2]];
        const cr = ratio(blend([fill[0], fill[1], fill[2], fill[3] * op], ub), ub);
        const m = (el as unknown as SVGGraphicsElement).getScreenCTM();
        const px = parseFloat(cs.fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
        const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
        if (cr < (large ? 3 : 4.5)) bad.push(`svg "${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px.toFixed(1)}px)`);
        continue;
      }
      const fg = parse(cs.color);
      let bg = bgOf(el);
      // an outlined glyph (text-stroke painted under the fill) is read against its own outline
      const ts = parse(cs.getPropertyValue("-webkit-text-stroke-color"));
      if (ts && ts[3] > 0 && parseFloat(cs.getPropertyValue("-webkit-text-stroke-width")) >= 1.5) bg = [ts[0], ts[1], ts[2]];
      if (!fg || bg === "image") continue;
      const eff = blend([fg[0], fg[1], fg[2], fg[3] * op], bg);
      const cr = ratio(eff, bg);
      const px = parseFloat(cs.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
      if (cr < (large ? 3 : 4.5) && !inactive) bad.push(`"${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px}px ${cs.fontWeight}) in ${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}${op < 1 ? ` [opacity ${op.toFixed(2)}]` : ""}`);
    }
    // non-text: a control must be identifiable at ≥ 3:1 by its border or by its fill against what is around it
    for (const b of Array.from(root.querySelectorAll<HTMLElement>("button, [role=slider]"))) {
      if (b.getBoundingClientRect().width === 0 || b.closest(".sr-only")) continue;
      if (b.getAttribute("aria-disabled") === "true" && !/is-ok|is-model|is-out/.test(b.className)) continue;
      const cs = getComputedStyle(b);
      const par = bgOf(b.parentElement!);
      if (par === "image") continue;
      const op = opacityOf(b);
      const bc = parse(cs.borderTopColor);
      const borderCr = bc && parseFloat(cs.borderTopWidth) >= 1 ? ratio(blend([bc[0], bc[1], bc[2], bc[3] * op], par), par) : 0;
      const own = bgOf(b);
      const fillCr = own === "image" ? 99 : ratio(own, par);
      // a transparent, borderless hit area laid over drawn art (the dial face, the flag) is identified by that art
      const ownBg = parse(cs.backgroundColor);
      if ((!ownBg || ownBg[3] === 0) && parseFloat(cs.borderTopWidth) === 0 && b.closest(".gw-mapframe")) continue;
      if (Math.max(borderCr, fillCr) < 3) bad.push(`control ${b.dataset.testid ?? b.className.split(" ")[0]}=${b.dataset.value ?? ""}: border ${borderCr.toFixed(2)}:1, fill ${fillCr.toFixed(2)}:1 against its surroundings (< 3:1)`);
    }
    return bad;
  });

/** What tells a state apart, other than colour: text marks, line-through, border/outline width, shadow size, weight. */
const stateCues = (page: Page) =>
  page.evaluate(() => {
    const look = (e: HTMLElement) => {
      const cs = getComputedStyle(e);
      return { text: e.innerText.replace(/\s+/g, " ").trim(), deco: cs.textDecorationLine, bw: cs.borderTopWidth, bs: cs.borderTopStyle, ow: cs.outlineStyle === "none" ? "0" : cs.outlineWidth, sh: cs.boxShadow.replace(/rgba?\([^)]*\)/g, "c"), op: cs.opacity, fw: cs.fontWeight, before: getComputedStyle(e, "::before").content, after: getComputedStyle(e, "::after").content, tf: cs.transform };
    };
    const groups: Record<string, string> = {
      "option ruled out": ".gw-opt.is-out", "option glowing (model)": ".gw-opt.is-model", "tick locked right": ".gw-tick.is-ok", "tick wrong": ".gw-tick.is-bad",
      "card locked right": ".gw-mcard.is-ok", "card placed (unchecked)": ".gw-mcard.is-placed:not(.is-ok)", "card picked up": ".gw-mcard.is-selected", "card glowing (model)": ".gw-mcard.is-model",
      "pin locked right": ".gw-pin.is-ok, [data-testid=gw-pin].is-ok", "pin filled (unchecked)": "[data-testid=gw-pin].is-filled", "pin glowing (model)": "[data-testid=gw-pin].is-model",
      "desk option chosen": ".gw-deskopt.is-on:not(.is-ok)", "desk option locked right": ".gw-deskopt.is-ok", "desk option glowing (model)": ".gw-deskopt.is-model",
      "compass button locked": ".gw-dir[aria-disabled=true]", "check button glowing (model)": ".gw-check.is-model, .gw-key.is-model", "dial glowing (model)": ".gw-dialctl.is-model", "bin tag checked": ".gw-tag.is-checked",
    };
    const plain: Record<string, string> = { "option ruled out": ".gw-opt:not(.is-out):not(.is-model)", "option glowing (model)": ".gw-opt:not(.is-out):not(.is-model)", "card picked up": ".gw-mcard:not(.is-selected):not(.is-ok)", "card glowing (model)": ".gw-mcard:not(.is-model)", "pin filled (unchecked)": "[data-testid=gw-pin]:not(.is-filled):not(.is-ok):not(.is-model)", "pin locked right": "[data-testid=gw-pin]:not(.is-filled):not(.is-ok):not(.is-model)", "pin glowing (model)": "[data-testid=gw-pin]:not(.is-model)", "desk option chosen": ".gw-deskopt:not(.is-on)", "desk option glowing (model)": ".gw-deskopt:not(.is-on)", "check button glowing (model)": ".gw-check:not(.is-model)", "dial glowing (model)": ".gw-dialctl:not(.is-model)" };
    const out: Record<string, unknown> = {};
    for (const [g, s] of Object.entries(groups)) {
      const e = document.querySelector<HTMLElement>(s);
      if (!e || e.getBoundingClientRect().width === 0) continue;
      const base = plain[g] ? document.querySelector<HTMLElement>(plain[g]!) : null;
      out[g] = { state: look(e), plain: base ? look(base) : null };
    }
    return out;
  });
/** True when two looks differ only in colour (same text, decoration, widths, shadow geometry, weight, pseudo content, transform). */
function colourOnly(a: Record<string, string>, b: Record<string, string> | null): boolean {
  if (!b) return false;
  const strip = (t: string) => t.replace(/\b\d+\b/g, "#");
  return strip(a.text!) === strip(b.text!) && a.deco === b.deco && a.bw === b.bw && a.ow === b.ow && a.sh === b.sh && a.fw === b.fw && a.before === b.before && a.after === b.after && a.tf === b.tf && Math.abs(Number(a.op) - Number(b.op)) < 0.15;
}

test("QA contrast and state-by-colour: active text ≥ 4.5:1 (3:1 large), controls ≥ 3:1, every state carries a mark or shape, at 1280×800 and 390×844", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_500_000);
  const out: Record<string, string[]> = {};
  const colour: string[] = [];
  const cues: Record<string, unknown> = {};
  for (const vp of [VP["1280x800"]!, VP["390x844"]!]) {
    await page.setViewportSize(vp);
    for (const c of CASES) {
      const key = `${vp.name} ${tagOf(c)}`;
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 3);
      await helperGone(page);
      await page.waitForTimeout(500);
      const s = await contrastAudit(page);
      // pick something up (a card) to see the "picked" state
      const free = page.locator('[data-testid="gw-card"]:not([aria-disabled="true"])').first();
      if (await free.count()) { await free.click({ force: true }); await page.waitForTimeout(200); }
      const picked = await stateCues(page);
      if (await free.count()) { await free.click({ force: true }); await page.waitForTimeout(150); }
      await missTap(page, ex, 1);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(400);
      const h = await contrastAudit(page);
      // a placed but unchecked card next to a locked-right one
      const m = modeOf(ex);
      if (m === "pushpull" || m === "source" || m === "desk") {
        const card = page.locator('[data-testid="gw-card"]:not([aria-disabled="true"]):not([data-placed])').first();
        if (await card.count()) {
          await card.click({ force: true });
          const t = page.locator(m === "pushpull" ? '[data-testid="gw-bin"]:not([aria-disabled="true"])' : '[data-testid="gw-pin"]:not([aria-disabled="true"])').first();
          if (await t.count()) await t.click({ force: true });
          await page.waitForTimeout(200);
        }
      }
      const after = await stateCues(page);
      await page.screenshot({ path: `${QA}/contrast-${key.replace(" ", "-")}-after.png` });
      await missTap(page, ex, 2);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(800);
      const mo = await contrastAudit(page);
      const model = await stateCues(page);
      await page.screenshot({ path: `${QA}/contrast-${key.replace(" ", "-")}-model.png` });
      const all = { ...picked, ...after, ...model } as Record<string, { state: Record<string, string>; plain: Record<string, string> | null }>;
      cues[key] = all;
      for (const [g, v] of Object.entries(all)) if (colourOnly(v.state, v.plain)) colour.push(`${key}: "${g}" differs from its plain neighbour only by colour (${JSON.stringify(v.state).slice(0, 160)})`);
      if (s.length || h.length || mo.length) out[key] = [...new Set([...s.map((x) => `start: ${x}`), ...h.map((x) => `after miss: ${x}`), ...mo.map((x) => `model: ${x}`)])];
    }
  }
  writeFileSync(`${QA}/contrast.json`, JSON.stringify({ contrast: out, colourOnly: colour, cues }, null, 1));
  expect.soft(out).toEqual({});
  expect.soft(colour).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ reduced motion */
const running = (page: Page) =>
  page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    const name = (a as CSSAnimation).animationName ?? `transition:${(a as CSSTransition).transitionProperty}`;
    const it = a.effect?.getComputedTiming().iterations;
    const dur = Number(a.effect?.getComputedTiming().duration ?? 0);
    const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
    const moves = kf.some((f) => "transform" in f || "translate" in f || "rotate" in f || "scale" in f || "offsetDistance" in f);
    // the app-wide reduced-motion rule shortens every animation and transition to 1 ms: those are not motion
    return `${name}${it === Infinity ? "(∞)" : ""}${moves && dur > 50 ? "[transform]" : ""}${dur <= 50 ? "(1ms)" : ""}@${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}` : "?"}`;
  }))]);

test("QA reduced motion: story, tutorial hand, board, model glows (every board kind), a strip landing, outro and reward", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const res: Record<string, Record<string, string[]>> = {};
  const sample = async (n: number, gap: number) => { const s: string[] = []; for (let i = 0; i < n; i++) { s.push(...(await running(page))); await page.waitForTimeout(gap); } return [...new Set(s)]; };
  for (const rm of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion: rm });
    await page.setViewportSize({ width: 1280, height: 800 });
    const r: Record<string, string[]> = {};
    await setState(page, 0);
    await page.goto("/play/globe-workshop");
    await press(page, '[data-testid="story-begin"]');
    r.story = await sample(10, 300);
    await page.screenshot({ path: `${QA}/motion-${rm}-story.png` });
    await press(page, '[data-testid="story-skip"]');
    await answering(page);
    await page.getByTestId("hand-pointer").waitFor({ timeout: 25_000 }).catch(() => undefined);
    r.tutorial = await sample(6, 200);
    await page.screenshot({ path: `${QA}/motion-${rm}-tutorial.png` });
    for (const [level, mode] of [[0, "pair"], [0, "plot"], [1, "clock"], [4, "pushpull"], [6, "source"], [3, "reasons"], [6, "ratio"], [7, "desk"]] as const) {
      const ex = await startAt(page, level, mode, () => true, 3, SEED + 5);
      await helperGone(page);
      r[`${mode} start`] = await sample(4, 150);
      await missTap(page, ex, 1);
      r[`${mode} helper`] = await sample(4, 150);
      await answering(page);
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(400);
      r[`${mode} model`] = await sample(6, 150);
      if (mode === "plot") await page.screenshot({ path: `${QA}/motion-${rm}-plot-model.png` });
      await confirmModel(page);
      r[`${mode} landing`] = await sample(10, 120);
      if (mode === "desk") {
        await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
        r.outro = await sample(8, 250);
        await page.screenshot({ path: `${QA}/motion-${rm}-outro.png` });
        await press(page, '[data-testid="outro-skip"]');
        await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
        r.reward = await sample(8, 250);
        await page.screenshot({ path: `${QA}/motion-${rm}-reward.png` });
      }
    }
    res[rm] = r;
  }
  writeFileSync(`${QA}/motion.json`, JSON.stringify(res, null, 1));
  const moving = Object.entries(res.reduce!).flatMap(([k, v]) => v.filter((s) => /\(∞\)|\[transform\]/.test(s)).map((s) => `${k}: ${s}`));
  expect.soft(moving, "loops or transform motion under prefers-reduced-motion").toEqual([]);
  // the probe can see motion at all (sanity: something moves without the preference)
  expect(Object.values(res["no-preference"]!).flat().length, "animations detected without reduced motion").toBeGreaterThan(0);
});
