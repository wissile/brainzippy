import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { gearGarage } from "../src/games/gear-garage/definition";
import { BAND } from "../src/games/gear-garage/generator";
import { type Mode, modeOf } from "../src/games/gear-garage/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Brix's Gear Garage (ages 12–14). Unlike gear-garage.spec.ts it plays by REAL
 * Tab / Enter / Space only (no programmatic focus), audits every text node (HTML and SVG) for size, for labels
 * overlapping other labels and for diagram labels crossing a drawn line, checks that tables and the worked model are
 * fully visible, reads the accessibility tree of every scene (every number and letter a sighted child reads must be in
 * it), logs every caption the live region shows while muted, measures contrast of board text and control borders,
 * checks that state is not shown by colour alone, checks reduced motion with getAnimations(), and checks that misses
 * never cost the child anything. Synthetic profile only. Desktop project only (viewports set explicitly). The layout
 * sweep audits each state twice: as rendered and with CI's fallback font (DejaVu Sans) forced. Findings are collected
 * into JSON under reviewDir("gear-garage-qa") and soft-asserted, so one run reports every defect. Each test is kept
 * short (a handful of items) so CI can spread them over workers.
 */
const QA = reviewDir("gear-garage-qa");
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
const SEED = 5113;
const P = (ex: Exercise, k: string) => (ex.params?.[k] as number | undefined) ?? 0;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");
/** CI renders with the fallback font (the self-hosted web fonts load late there); FONTCONFIG_FILE alone changes nothing. */
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const MODEL_SHOWN = '[data-testid="model-steps"]:visible, .is-model:visible';
const CAP = 330_000; // each test stays well under ~5 minutes

test.describe.configure({ mode: "parallel" });

/* ------------------------------------------------------------------------------------------------ state + navigation */
async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/robots.txt");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "gear-garage": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current item is the first of `mode` (matching `want`), with `done` items already solved. */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 3, seed = SEED, viaKeyboard = false) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(gearGarage, { level, seed: s });
  for (let guard = 0; guard < 300 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(gearGarage, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "gear-garage", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/gear-garage");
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
  return buildRound(gearGarage, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
const stageOf = async (page: Page) => Number(await page.getByTestId("gg-board").getAttribute("data-stage"));

/* ------------------------------------------------------------------------------------------------ cases */
const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean; tag: string }[] = [
  { level: 0, mode: "direction", tag: "direction-2" }, { level: 0, mode: "crank", tag: "crank" }, { level: 3, mode: "direction", tag: "direction-5" }, { level: 1, mode: "turns", tag: "turns" }, { level: 2, mode: "tradeoff", tag: "tradeoff" },
  { level: 3, mode: "idler", want: (e) => P(e, "v") === 0, tag: "idler-turns" }, { level: 3, mode: "idler", want: (e) => P(e, "v") === 1, tag: "idler-what" }, { level: 6, mode: "compound", tag: "compound" },
  { level: 4, mode: "chain", want: (e) => P(e, "v") === 0, tag: "chain-dir" }, { level: 4, mode: "chain", want: (e) => P(e, "v") === 1, tag: "chain-turns" }, { level: 5, mode: "chain", want: (e) => P(e, "v") === 2, tag: "chain-hill" },
  { level: 1, mode: "member", tag: "member-king" }, { level: 4, mode: "member", tag: "member-flat" }, { level: 3, mode: "label", tag: "label-king" }, { level: 4, mode: "label", tag: "label-warren" }, { level: 5, mode: "label", tag: "label-zero" },
  { level: 5, mode: "zero", tag: "zero" }, { level: 6, mode: "force", tag: "force" }, { level: 7, mode: "hoist", tag: "hoist" },
  { level: 2, mode: "fair", tag: "fair" }, { level: 2, mode: "trials", tag: "trials" }, { level: 3, mode: "mean", tag: "mean" }, { level: 5, mode: "rerun", want: (e) => P(e, "v") === 0, tag: "rerun-which" }, { level: 5, mode: "rerun", want: (e) => P(e, "v") === 1, tag: "rerun-mean" },
  { level: 7, mode: "drop", tag: "drop" }, { level: 6, mode: "combine", tag: "combine" },
  { level: 4, mode: "total", tag: "total" }, { level: 4, mode: "pick", tag: "pick" }, { level: 5, mode: "pick", tag: "pick-constraint" }, { level: 7, mode: "weights", tag: "weights" },
  { level: 0, mode: "climb", tag: "climb-1rule" }, { level: 5, mode: "climb", tag: "climb-2rules" }, { level: 7, mode: "climb", tag: "climb-3rules" },
];
type Case = (typeof CASES)[number];
const chunks = <T,>(xs: readonly T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
/** One per board layout (the shorter keyboard sweeps). */
const LAYOUT_TAGS = ["direction-2", "turns", "tradeoff", "compound", "chain-turns", "chain-hill", "label-warren", "label-zero", "zero", "fair", "trials", "mean", "combine", "pick-constraint", "climb-2rules", "climb-3rules"];
const LAYOUT_CASES = CASES.filter((c) => LAYOUT_TAGS.includes(c.tag));

/* ------------------------------------------------------------------------------------------------ answers (tap and keyboard) */
const valueText = (v: number) => String(Math.round(v * 100) / 100);
type Plan = { kind: "choice"; id: string } | { kind: "numeric"; value: number } | { kind: "label"; pairs: Record<string, string> };
async function wrongPlan(page: Page, ex: Exercise, n: 1 | 2): Promise<Plan> {
  const a = ex.answer;
  if (a.kind === "numeric") return { kind: "numeric", value: a.value + (n === 1 ? 7 : 9) };
  if (a.kind === "choice") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    return { kind: "choice", id: a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id) && free.includes(o.id))[0]!.id };
  }
  if (a.kind === "match") {
    const first = Object.keys(a.pairs)[0]!;
    return { kind: "label", pairs: { ...a.pairs, [first]: a.pairs[first] === "T" ? "C" : "T" } };
  }
  throw new Error(`unexpected ${a.kind}`);
}
const rightPlan = (ex: Exercise): Plan => {
  const a = ex.answer;
  if (a.kind === "numeric") return { kind: "numeric", value: a.value };
  if (a.kind === "choice") return { kind: "choice", id: a.correct };
  if (a.kind === "match") return { kind: "label", pairs: a.pairs };
  throw new Error(`unexpected ${a.kind}`);
};
async function doTap(page: Page, w: Plan) {
  if (w.kind === "choice") return press(page, sel("choice", w.id));
  if (w.kind === "numeric") {
    for (const d of valueText(w.value)) await press(page, sel("key", d));
    await expect(page.getByTestId("gg-display")).toContainText(valueText(w.value));
    return press(page, '[data-testid="done"]');
  }
  for (const [m, k] of Object.entries(w.pairs))
    for (let i = 0; i < 4 && (await page.locator(sel("gg-member", m)).getAttribute("data-kind")) !== k; i++) await press(page, sel("gg-member", m));
  return press(page, '[data-testid="done"]');
}
const missTap = async (page: Page, ex: Exercise, n: 1 | 2) => doTap(page, await wrongPlan(page, ex, n));
const solveTap = (page: Page, ex: Exercise) => doTap(page, rightPlan(ex));
/** Confirm the worked model (the glowing option for choices, else Done/Check). */
async function confirmModel(page: Page) {
  if (await page.locator(".gg-opt.is-model:visible").count()) return press(page, ".gg-opt.is-model");
  return press(page, '[data-testid="done"]');
}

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
    const visuallyHidden = (e: Element) => {
      for (let a: Element | null = e; a; a = a.parentElement) {
        if (a.classList?.contains("sr-only")) return true;
        const cs = getComputedStyle(a);
        if (cs.position === "absolute" && cs.clip.startsWith("rect(0") && a.getBoundingClientRect().width <= 1) return true;
      }
      return false;
    };
    const shownEl = (e: Element) => {
      if (visuallyHidden(e)) return false;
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
    // 2. text size (HTML and SVG, rendered px), text off screen / clipped
    const root = document.querySelector('[data-testid="game-screen"]') ?? document.querySelector("main") ?? document.body;
    const minPx: Record<string, number> = {};
    type Lab = { t: string; r: DOMRect; el: Element; helper: boolean; svg: boolean };
    const labels: Lab[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const txt = n.textContent?.trim();
      if (!el || !txt || !shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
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
      const decorative = !!el.closest('[aria-hidden="true"]') && !!el.closest(".gg-badge-dots");
      if (px < 11.95 && decorative) { if (!bad.some((b) => b.startsWith("decorative"))) bad.push(`decorative checklist tick "${txt}" at ${px.toFixed(1)} px (aria-hidden; the chip text says the count)`); }
      else if (px < 11.95) bad.push(`text "${txt.slice(0, 40)}" at ${px.toFixed(1)} px (< 12) in ${key}`);
      if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1 || r.left < -1) bad.push(`text "${txt.slice(0, 30)}" off screen`);
      const svg = el.closest("svg");
      if (svg) {
        const sr = svg.getBoundingClientRect();
        if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) bad.push(`svg text "${txt.slice(0, 30)}" runs outside its picture`);
      }
      const clip = el instanceof SVGElement ? null : clipOf(el, r);
      if (clip && !el.closest(".gg-bg")) bad.push(`text "${txt.slice(0, 30)}" clipped by ${clip}`);
      labels.push({ t: txt, r, el, helper: !!el.closest('[data-testid="helper"]'), svg: el instanceof SVGElement });
    }
    // 3. no label overlapping another label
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
    // 3b. no diagram label crosses a drawn line (members, gear outlines, chains, arrows): sample every stroked shape and
    // keep only the points where the line is really painted on top (labels hidden while sampling, so a hub circle that
    // covers a spoke counts as covering it). Tags and mesh marks sit on their member/mesh by design.
    const svgLabels = labels.filter((l) => l.svg && l.el.closest("svg.gg-diagram") && !l.el.closest(".gg-tag, .gg-meshmark"));
    if (svgLabels.length) {
      const texts = Array.from(document.querySelectorAll<SVGTextElement>("svg.gg-diagram text"));
      texts.forEach((t) => (t.style.visibility = "hidden"));
      const pts: { x: number; y: number; who: string }[] = [];
      for (const g of Array.from(document.querySelectorAll<SVGGeometryElement>("svg.gg-diagram path, svg.gg-diagram line, svg.gg-diagram circle, svg.gg-diagram polyline"))) {
        if (g.closest(".gg-tag, .gg-meshmark, defs, marker")) continue;
        const cs = getComputedStyle(g);
        const sw = parseFloat(cs.strokeWidth);
        if (cs.stroke === "none" || !(sw >= 1.5) || /rgb\(220, 227, 234\)/.test(cs.stroke) || !shownEl(g)) continue;
        let len = 0;
        try { len = g.getTotalLength(); } catch { continue; }
        const m = g.getScreenCTM();
        if (!m || !len) continue;
        const scale = Math.hypot(m.a, m.b);
        const step = Math.max(1.5 / scale, len / 600);
        const who = `${g.tagName}${g.closest("[data-member]") ? `[member ${(g.closest("[data-member]") as HTMLElement).dataset.member}]` : g.closest(".gg-load") ? "[load arrow]" : g.closest(".gg-turnarrow") ? "[turn arrow]" : g.closest(".gg-gear") ? "[gear]" : g.closest(".gg-cut") ? "[cut test]" : ""}`;
        for (let l = 0; l <= len; l += step) {
          const p = g.getPointAtLength(l);
          const x = m.a * p.x + m.c * p.y + m.e, y = m.b * p.x + m.d * p.y + m.f;
          const hit = document.elementFromPoint(x, y);
          if (hit === g || (hit && g.contains(hit))) pts.push({ x, y, who });
        }
      }
      texts.forEach((t) => (t.style.visibility = ""));
      for (const L of svgLabels) {
        const r = L.r;
        const hits = pts.filter((p) => p.x > r.left + 1.5 && p.x < r.right - 1.5 && p.y > r.top + 1 && p.y < r.bottom - 1);
        if (hits.length) bad.push(`svg label "${L.t.slice(0, 24)}" crosses a line: ${[...new Set(hits.map((h) => h.who))].join(", ")} (${hits.length} pts)`);
      }
    }
    // 3c. no drawing cut off at the picture's edge (a crank, a load arrow, a gear outside the viewBox)
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>("svg.gg-diagram"))) {
      if (!shownEl(svg)) continue;
      const sr = svg.getBoundingClientRect();
      const cut = new Set<string>();
      for (const g of Array.from(svg.querySelectorAll<SVGGraphicsElement>("path, circle, rect, ellipse, line, polygon"))) {
        // a turning gear's box is the rotated box of its outline (up to √2 wider), not its drawn extent: skip it
        if (g.closest(".gg-gear.is-spin")) continue;
        const r = g.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        const over = Math.max(sr.left - r.left, r.right - sr.right, sr.top - r.top, r.bottom - sr.bottom);
        if (over > 2) cut.add(`${g.tagName}${g.closest(".gg-crank") ? "[crank]" : g.closest(".gg-load") ? "[load arrow]" : g.closest(".gg-turnarrow") ? "[turn arrow]" : g.closest(".gg-gear") ? "[gear]" : ""} by ${Math.round(over)} px`);
      }
      if (cut.size) bad.push(`drawing cut off at the edge of the picture: ${[...cut].slice(0, 6).join(", ")}`);
    }
    // 4. text inside a box must fit it
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".gg-opt, .gg-check, .gg-member, .gg-model, .gg-card, .gg-sheet, .gg-panel, .gg-scene, .gg-display, .gg-method, .gg-note, .gg-qcard, .gg-foot, .gg-chip, .gg-replay, .gg-tab, .gg-badge, .prompt-pill"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content taller than its box (${el.scrollHeight} > ${el.clientHeight}, overflow ${cs.overflowY})`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content wider than its box`);
      if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) bad.push(`${desc(el)} truncated with an ellipsis`);
    }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".gg-tab-sub"))) if (shownEl(el) && el.scrollWidth > el.clientWidth + 1) bad.push(`tab subtitle "${el.textContent}" truncated with an ellipsis`);
    // 5. tables fully visible: every table and row inside the viewport and every clipping ancestor
    const tables: string[] = [];
    for (const t of Array.from(document.querySelectorAll<HTMLTableElement>('[data-testid="gg-board"] table'))) {
      if (!shownEl(t)) continue;
      const r = t.getBoundingClientRect();
      tables.push(`${desc(t)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) bad.push(`table ${desc(t)} "${t.caption?.textContent?.slice(0, 30)}" off screen`);
      const c = clipOf(t, r);
      if (c) bad.push(`table ${desc(t)} "${t.caption?.textContent?.slice(0, 30)}" clipped by ${c}`);
      for (const tr of Array.from(t.querySelectorAll("tr"))) {
        const rr = tr.getBoundingClientRect();
        if (!rr.height) continue;
        const cc = clipOf(tr, rr);
        if (cc) { bad.push(`table row "${tr.textContent?.trim().slice(0, 30)}" clipped by ${cc}`); break; }
      }
    }
    // 6. the helper may not cover the model, the method card, the prompt or the answer panel
    const helper = document.querySelector<HTMLElement>('[data-testid="helper"]');
    if (helper && shownEl(helper)) {
      const h = helper.getBoundingClientRect();
      if (h.bottom > vh + 1 || h.right > vw + 1 || h.left < -1 || h.top < -1) bad.push(`helper off screen`);
      for (const s of ['[data-testid="model-steps"]', '[data-testid="gg-method"]', '[data-testid="prompt"]', ".gg-panel", ".gg-scene"]) {
        const t = document.querySelector(s)?.getBoundingClientRect();
        if (!t || !t.width) continue;
        const ox = Math.min(h.right, t.right) - Math.max(h.left, t.left), oy = Math.min(h.bottom, t.bottom) - Math.max(h.top, t.top);
        if (ox > 4 && oy > 4) {
          const top = document.elementFromPoint(Math.max(h.left, t.left) + ox / 2, Math.max(h.top, t.top) + oy / 2);
          if (top && helper.contains(top)) bad.push(`helper covers ${s} (${Math.round(ox)}x${Math.round(oy)} px)`);
        }
      }
    }
    // 7. the worked model is fully visible: the step list (where shown), every glowing control, totals / marks
    const model: Record<string, unknown> = { tables };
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
        model.stepsShown = Array.from(ms.querySelectorAll("li.is-on")).filter((l) => shownEl(l)).map((l) => l.textContent);
        model.stepsHidden = Array.from(ms.querySelectorAll("li.is-on")).filter((l) => !shownEl(l)).map((l) => l.textContent);
      }
      const glow = Array.from(document.querySelectorAll<HTMLElement>(".is-model, .gg-totalrow, .gg-meanrow, .gg-bestmark, .gg-plan.is-fair, .is-fail")).filter(shownEl);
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

const layoutChunks = chunks(CASES, 6);
for (const vp of VIEWPORTS) {
  for (const piece of ["story", ...layoutChunks.map((_, i) => `c${i + 1}`)]) {
    const list = piece === "story" ? [] : layoutChunks[Number(piece.slice(1)) - 1]!;
    const what = piece === "story" ? "story beats and the tutorial" : `${list.map((c) => c.tag).join(", ")}${list.some((c) => c.tag === "climb-3rules") ? ", outro, reward" : ""}`;
    test(`GGQA layout ${vp.name} ${piece}: ${what} (start, helper, after miss, model; app fonts and DejaVu)`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(CAP);
      const errors = collectErrors(page);
      await page.setViewportSize(vp);
      const out: Record<string, string[]> = {};
      const models: Record<string, unknown> = {};
      const shot = (n: string) => page.screenshot({ path: `${QA}/layout-${vp.name}-${n}.png` });
      const audit = async (key: string, state = "") => {
        const a = await auditPage(page, state);
        if (a.bad.length) out[key] = a.bad;
        if (state === "model" || key.endsWith("start")) models[key] = a.model;
      };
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
      if (piece === "story") {
        await setState(page, 0);
        await page.goto("/play/gear-garage");
        await press(page, '[data-testid="story-begin"]');
        await page.waitForTimeout(900);
        await check("story beat 1", "00-story1");
        // later beats (Brix, Dabble + Toggle + Pedal-Bot) as they play
        for (const b of [2, 3, 4]) {
          await page.waitForTimeout(3200);
          if (!(await page.locator('[data-testid="story-skip"]').count())) break;
          await check(`story beat ~${b}`, `00-story${b}`);
        }
        if (await page.locator('[data-testid="story-skip"]').count()) await press(page, '[data-testid="story-skip"]');
        await answering(page);
        await page.getByTestId("hand-pointer").waitFor({ timeout: 25_000 }).catch(() => undefined);
        await page.waitForTimeout(600);
        await check("tutorial", "01-tutorial");
        const ex = await current(page);
        await missTap(page, ex, 1);
        await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => (out["tutorial helper"] = ["helper never appeared after the first miss"]));
        await page.waitForTimeout(800);
        await check("tutorial helper", "01-tutorial-helper");
      }
      for (const c of list) {
        const name = c.tag;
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
        if (c.tag === "climb-3rules") {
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
      writeFileSync(`${QA}/layout-${vp.name}-${piece}.json`, JSON.stringify({ issues: out, model: models }, null, 1));
      expect.soft(out, `${vp.name} layout issues`).toEqual({});
      expect.soft(errors).toEqual([]);
    });
  }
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

const kbPlan: { vp: string; parts: Case[][] }[] = [
  { vp: "1280x800", parts: chunks(CASES, 6) },
  { vp: "390x844", parts: chunks(LAYOUT_CASES, 6) },
  { vp: "863x360", parts: chunks(LAYOUT_CASES, 6) },
];
for (const { vp: vpName, parts } of kbPlan) for (const [pi, list] of parts.entries()) {
  const vp = VP[vpName]!;
  test(`GGQA keyboard ${vp.name} k${pi + 1}: ${list.map((c) => c.tag).join(", ")} by Tab/Enter/Space, a miss, the model; focus order and rings`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(CAP);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const log: Record<string, string[]> = {};
    const issues: string[] = [];
    let keyFlip = 0;
    const key = () => (keyFlip++ % 2 ? "Space" : "Enter");
    for (const c of list) {
      const k = c.tag;
      const steps: string[] = [];
      const note = (m: string, stops: Stop[]) => {
        for (const s of stops) {
          if (s.what === "body") continue; // Tab wraps through the document between the last control and the top bar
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
          note(m, [f]);
          order.push(f.what.replace(/ ".*$/, ""));
          if (t > 2 && f.what === first.what) break;
        }
        steps.push(`${m} tab cycle: ${order.join(" › ")}`);
        return order;
      };
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 11, true);
      steps.push(`focus after Start (Enter): ${await activeIs(page)}`);
      await helperGone(page);
      await answering(page);
      await cycle("start");
      // "What happened?" on Hill Climb Day works from the keyboard
      if (c.mode === "climb" && (await page.getByTestId("gg-replaystall").count())) {
        note("replay", await tabEither(page, '[data-testid="gg-replaystall"]'));
        await page.keyboard.press(key());
        await page.waitForTimeout(300);
        steps.push(`after What happened? by key: focus ${await activeIs(page)}, phase ${await screen(page).getAttribute("data-phase")}`);
      }
      const kbDo = async (w: Plan, n: 1 | 2) => {
        if (w.kind === "choice") { note("choice", await tabEither(page, sel("choice", w.id))); await page.keyboard.press(key()); return; }
        if (w.kind === "numeric") {
          if (n === 1) {
            for (const d of valueText(w.value)) { note("keypad", await tabEither(page, sel("key", d))); await page.keyboard.press("Space"); }
          } else await page.keyboard.type(valueText(w.value));
          await page.waitForTimeout(100);
          const shown = (await page.getByTestId("gg-display").innerText()).replace(/\s+/g, " ");
          if (!shown.includes(valueText(w.value))) issues.push(`${k}: typed ${valueText(w.value)} by keyboard but the display shows "${shown}"`);
          note("done", await tabEither(page, '[data-testid="done"]'));
          await page.keyboard.press("Enter");
          return;
        }
        for (const [m, kind] of Object.entries(w.pairs)) {
          const loc = page.locator(sel("gg-member", m));
          if ((await loc.getAttribute("data-kind")) === kind) continue;
          note("member", await tabEither(page, sel("gg-member", m)));
          for (let i = 0; i < 4 && (await loc.getAttribute("data-kind")) !== kind; i++) { await page.keyboard.press(key()); await page.waitForTimeout(60); }
          if ((await loc.getAttribute("data-kind")) !== kind) issues.push(`${k}: Enter/Space on member ${m} did not cycle it to ${kind}`);
        }
        note("check", await tabEither(page, '[data-testid="done"]'));
        await page.keyboard.press(key());
      };
      await kbDo(await wrongPlan(page, ex, 1), 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no helper after a keyboard first miss`));
      await answering(page);
      await page.waitForTimeout(300);
      const after1 = await activeIs(page);
      steps.push(`focus after the first miss: ${after1}`);
      if (/disabled|^body/.test(after1)) issues.push(`${k}: focus after the first miss lands on ${after1}`);
      await helperGone(page);
      const locked = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gg-board"] button')).filter((e) => e.getAttribute("aria-disabled") === "true" || e.classList.contains("is-out")).map((e) => ({ id: `${e.dataset.testid}=${e.dataset.value ?? ""}`, ti: e.tabIndex })));
      for (const l of locked) if (l.ti >= 0) issues.push(`${k}: a used / inert control ${l.id} is still in the Tab order`);
      steps.push(`used / inert controls after the miss: ${locked.map((l) => `${l.id}(tabIndex ${l.ti})`).join(", ") || "none"}`);
      await cycle("after first miss");
      await kbDo(await wrongPlan(page, ex, 2), 2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no worked model after a keyboard second miss`));
      await answering(page);
      await page.waitForTimeout(500);
      const after2 = await activeIs(page);
      steps.push(`focus with the model: ${after2}`);
      const confirm = (await page.locator(".gg-opt.is-model:visible").count()) ? ".gg-opt.is-model" : '[data-testid="done"]';
      if (!(await page.evaluate((s) => !!document.activeElement?.matches(s), confirm))) issues.push(`${k}: with the worked model, focus is ${after2}, not on the control that confirms it (${confirm})`);
      await page.screenshot({ path: `${QA}/kb-${vp.name}-${k}-model.png` });
      await cycle("model");
      note("confirm", await tabEither(page, confirm));
      await page.keyboard.press("Enter");
      const moved = await nextExercise(page, ex.id, 45_000).then(() => true, () => false);
      if (!moved) {
        issues.push(`${k}: Enter on the confirming control with the worked model did not move on (focus ${await activeIs(page)})`);
        await page.screenshot({ path: `${QA}/kb-${vp.name}-${k}-stuck.png` });
      } else {
        await page.waitForTimeout(900);
        const next = await activeIs(page);
        steps.push(`focus once the next item (or the outro) loads: ${next}`);
        if (next === "body" && (await screen(page).count())) issues.push(`${k}: once the next item loads, focus is on the body (a keyboard user starts again from the top bar)`);
      }
      log[k] = steps;
    }
    writeFileSync(`${QA}/keyboard-${vp.name}-k${pi + 1}.json`, JSON.stringify({ issues: [...new Set(issues)], log }, null, 1));
    expect.soft([...new Set(issues)]).toEqual([]);
    expect.soft(errors).toEqual([]);
  });
}

test("GGQA keypad Enter: Enter on a focused keypad digit never submits (turns, chain wheel turns, mean, total)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(CAP);
  const res: Record<string, unknown> = {};
  const fails: string[] = [];
  for (const c of CASES.filter((x) => ["turns", "chain-turns", "mean", "total"].includes(x.tag))) {
    const r: Record<string, unknown> = {};
    const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 31, true);
    await helperGone(page);
    await answering(page);
    const disp = async () => (await page.getByTestId("gg-display").innerText()).replace(/\s+/g, " ");
    await tabEither(page, sel("key", "1"));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    r.emptyEnterOn1 = await disp();
    await page.keyboard.press("Space");
    await page.waitForTimeout(150);
    r.afterSpaceOn1 = await disp();
    await tabEither(page, sel("key", "4"));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(900);
    r.afterEnterOn4 = await disp();
    r.phase = await screen(page).getAttribute("data-phase");
    r.helper = await page.getByTestId("helper").isVisible().catch(() => false);
    r.method = await page.getByTestId("gg-method").count();
    r.answer = ex.answer.kind === "numeric" ? ex.answer.value : null;
    const submitted = r.helper === true || r.phase !== "answering" || (r.method as number) > 0;
    r.verdict = submitted ? `Enter on digit 4 SUBMITTED the partial entry "1" (counted as an attempt)` : String(r.afterEnterOn4).includes("14") ? "Enter typed the digit" : "Enter did nothing";
    if (submitted) fails.push(`${c.tag}: Enter on a focused digit key submitted the partial entry`);
    if (!String(r.emptyEnterOn1).includes("1")) fails.push(`${c.tag}: Enter on a focused digit key does not type it (Space does): a <button> that ignores Enter`);
    await page.screenshot({ path: `${QA}/keypad-enter-${c.tag}.png` });
    res[c.tag] = r;
  }
  writeFileSync(`${QA}/keypad-enter.json`, JSON.stringify({ fails, res }, null, 1));
  console.log(`KEYPAD ENTER ${JSON.stringify(res)}`);
  expect.soft(fails).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ screen reader */
const srChunks = chunks(CASES, 9);
for (const vp of [VP["1280x800"]!, VP["390x844"]!]) for (const [pi, list] of srChunks.entries()) {
  test(`GGQA screen reader ${vp.name} s${pi + 1}: ${list.map((c) => c.tag).join(", ")}: every given in the tree, states and the model announced`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(CAP);
    await page.setViewportSize(vp);
    const issues: string[] = [];
    const dump: Record<string, unknown> = {};
    for (const c of list) {
      const k = c.tag;
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 23);
      await helperGone(page);
      await page.waitForTimeout(400);
      const tree = await screen(page).ariaSnapshot();
      const info = await page.evaluate(() => {
        const board = document.querySelector('[data-testid="gg-board"]')!;
        const vis = (e: Element) => { for (let a: Element | null = e; a; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.display === "none" || cs.visibility === "hidden") return false; } return e.getBoundingClientRect().width > 0; };
        const unnamed = Array.from(board.querySelectorAll<HTMLElement>("button")).filter((b) => !(b.getAttribute("aria-label") ?? b.textContent ?? "").trim()).map((b) => b.dataset.testid);
        const exposedSvgs = Array.from(board.querySelectorAll("svg")).filter((s) => !s.closest('[aria-hidden="true"]') && s.getAttribute("aria-hidden") !== "true" && !s.getAttribute("aria-label") && !s.closest("[role=img]")).length;
        const imgs = Array.from(board.querySelectorAll('[role="img"]')).map((s) => s.getAttribute("aria-label") ?? "");
        const a11y = board.querySelector('[data-testid="gg-a11y"]')?.textContent ?? "";
        // text a sighted child reads that sits where a screen reader can't reach it: SVG text (inside role=img) and aria-hidden HTML
        const svgText = Array.from(board.querySelectorAll("svg text")).filter(vis).map((t) => t.textContent?.trim() ?? "").filter(Boolean);
        const hiddenText = Array.from(board.querySelectorAll('[aria-hidden="true"]')).filter((h) => !h.closest("svg") && vis(h)).map((h) => (h as HTMLElement).innerText?.replace(/\s+/g, " ").trim() ?? "").filter((t) => t && t !== "?");
        const tables = Array.from(board.querySelectorAll("table")).map((t) => ({ caption: t.caption?.textContent ?? "", headers: t.querySelectorAll("th").length, scoped: t.querySelectorAll("th[scope]").length }));
        return { unnamed, exposedSvgs, imgs, a11y, svgText, hiddenText, tables };
      });
      const acc = `${tree}\n${info.a11y}\n${info.imgs.join("\n")}`;
      if (info.unnamed.length) issues.push(`${k}: board controls without a name: ${info.unnamed.join(", ")}`);
      if (info.exposedSvgs) issues.push(`${k}: ${info.exposedSvgs} exposed svg(s) without a text alternative`);
      if (!info.a11y.trim()) issues.push(`${k}: no sr-only text alternative (gg-a11y)`);
      if (info.imgs.some((l) => !l.trim())) issues.push(`${k}: a role=img without a label`);
      for (const t of info.tables) if (t.headers && t.scoped < t.headers) issues.push(`${k}: table "${t.caption}" has ${t.headers - t.scoped} th without scope`);
      // every number and letter the child reads in the picture or in aria-hidden text is in the accessible text
      const tokens = (s: string) => s.match(/\d+(?:\.\d+)?|\b[A-H]{1,2}\b/g) ?? [];
      const missing = new Set<string>();
      for (const s of [...info.svgText, ...info.hiddenText]) for (const t of tokens(s)) if (!new RegExp(`(^|[^0-9.])${t.replace(".", "\\.")}([^0-9]|$)`).test(acc)) missing.add(`${t} (from "${s.slice(0, 30)}")`);
      if (missing.size) issues.push(`${k}: shown but not in the accessibility tree: ${[...missing].join("; ")}`);
      // the givens a sighted child uses, mode by mode
      const mode = modeOf(ex);
      const needs: [string, RegExp][] = [];
      if (["direction", "crank", "turns", "idler"].includes(mode)) needs.push(["every gear's teeth", new RegExp(Array.from({ length: P(ex, "n") || (mode === "idler" ? 3 : 2) }, () => "\\d+ teeth").join("[^]*"))]);
      if (mode === "direction") needs.push(["the driver's direction", /Gear A turns (counter)?clockwise/i]);
      if (mode === "crank") needs.push(["the last gear's wanted direction", /must turn (counter)?clockwise/i]);
      if (mode === "compound") needs.push(["all four tooth counts", new RegExp(`${P(ex, "a")}[^]*${P(ex, "b")}[^]*${P(ex, "c")}[^]*${P(ex, "d")}`)]);
      if (["member", "label", "zero", "force", "hoist"].includes(mode)) needs.push(["the loads in kN", /\d+ kN/]);
      if (["member", "label", "zero"].includes(mode)) needs.push(["the support push", /Each support pushes up \d+ kN/]);
      if (mode === "label") needs.push(["each member's joints", /Member [A-H]{2}, from/]);
      if (mode === "climb") needs.push(["the kart log", /Pedal-Bot push[^]*Steep part needs/]);
      if (["fair", "mean", "rerun", "drop", "combine", "total", "pick", "weights"].includes(mode)) needs.push(["a table", /- table/]);
      for (const [what, re] of needs) if (!re.test(acc)) issues.push(`${k}: the accessibility tree has no text for ${what}`);
      if (/\(correct\)/.test(tree)) issues.push(`${k}: an option is announced as right before answering`);
      await missTap(page, ex, 1);
      await answering(page);
      await helperGone(page);
      const treeAfter = await screen(page).ariaSnapshot();
      const vis = await page.evaluate(() => ({
        out: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gg-board"] button.is-out')).map((e) => e.getAttribute("aria-label") ?? ""),
        method: document.querySelector('[data-testid="gg-method"]')?.textContent ?? "",
        wrongcount: document.querySelector('[data-testid="gg-wrongcount"]')?.textContent ?? "",
        diff: document.querySelectorAll(".gg-diffmark").length,
        meshes: document.querySelectorAll(".gg-meshmark").length,
      }));
      for (const l of vis.out) if (!/checked: not this one/i.test(l)) issues.push(`${k}: a ruled-out option is not announced: "${l.slice(0, 80)}"`);
      if (vis.method && !treeAfter.includes(vis.method.slice(0, 30))) issues.push(`${k}: the method card is shown but not in the accessibility tree`);
      if (vis.wrongcount && !treeAfter.includes(vis.wrongcount.slice(0, 15))) issues.push(`${k}: "N labels are wrong" is not in the tree`);
      if (vis.diff && !/changed/.test(treeAfter)) issues.push(`${k}: the ≠ marks are not announced`);
      if (vis.meshes && !/meshes are numbered/.test(treeAfter)) issues.push(`${k}: the numbered meshes are not announced`);
      await missTap(page, ex, 2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(700);
      const treeModel = await screen(page).ariaSnapshot();
      const m = await page.evaluate(() => {
        const ms = document.querySelector<HTMLElement>('[data-testid="model-steps"]');
        const shown = !!ms && getComputedStyle(ms).display !== "none" && ms.getBoundingClientRect().height > 0;
        const glowing = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gg-board"] .is-model')).filter((e) => e.getBoundingClientRect().width > 0);
        return { shown, glowingNames: glowing.map((g) => `${g.dataset.testid}=${g.dataset.value ?? ""}: ${g.getAttribute("aria-label") ?? g.textContent ?? ""}`) };
      });
      const steps = m.shown && /How Dabble works it out/i.test(treeModel);
      const glowAnnounced = m.glowingNames.some((n) => /model|worked|Dabble|answer is|filled in|Currently: (tension|compression|no force)/i.test(n.replace(/^[^:]*: /, "")));
      if (!steps && !glowAnnounced) issues.push(`${k}: with the worked model, a screen reader user is not told the modelled answer (no step list in the tree; glowing: ${JSON.stringify(m.glowingNames.map((x) => x.slice(0, 70)))})`);
      if (steps && !glowAnnounced && m.glowingNames.length) dump[`${k} note`] = `model: the step list is in the tree, but the glowing control's name does not say it is the modelled answer (${m.glowingNames.map((x) => x.slice(0, 60)).join(" | ")})`;
      dump[k] = { a11yDescription: info.a11y, labelled: info.imgs, svgText: info.svgText, hiddenText: info.hiddenText.slice(0, 20), start: tree, afterFirst: treeAfter, model: treeModel, modelInfo: m };
      await confirmModel(page);
      await nextExercise(page, ex.id);
    }
    writeFileSync(`${QA}/screenreader-${vp.name}-s${pi + 1}.json`, JSON.stringify({ issues, dump }, null, 1));
    expect.soft(issues).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ captions while muted + never punished */
function voiceTexts(): string[] {
  const out: string[] = [];
  const walk = (v: unknown, k = "") => {
    if (typeof v === "string" && (k === "text" || k === "")) out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, k === "vary" ? "" : k));
    else if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) walk(vv, kk);
  };
  walk(JSON.parse(readFileSync("src/audio/voiceLines.json", "utf8")));
  walk(JSON.parse(readFileSync("src/games/gear-garage/voice.json", "utf8")));
  return out;
}
const asPattern = (t: string) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[^}]+\}/g, ".+?")}$`);
const GG_LINES = (JSON.parse(readFileSync("src/games/gear-garage/voice.json", "utf8")) as { lines: Record<string, { text: string; vary?: string[] }> }).lines;
const GG_PATTERNS = Object.entries(GG_LINES).flatMap(([k, l]) => [l.text, ...(l.vary ?? [])].map((t) => [k, asPattern(t)] as const));
const keyOf = (c: string, ex?: Exercise) => (ex?.prompt && c === ex.prompt.text ? `${ex.prompt.line ?? "prompt"}(text)` : GG_PATTERNS.find(([, re]) => re.test(c))?.[0] ?? `?${c.slice(0, 60)}`);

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
const PUNISH = /\b(wrong|incorrect|fail(ed)?|bad|careless|lost|silly|oops)\b/i;

for (const [pi, list] of chunks(CASES, 7).entries())
  test(`GGQA captions p${pi + 1} (muted): ${list.map((c) => c.tag).join(", ")}: prompt, hint, model and praise reach the live region; misses cost nothing`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(CAP);
    await recordCaptions(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    const issues: string[] = [];
    const rows: string[] = [];
    for (const c of list) {
      const k = c.tag;
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 41);
      const isPrompt = (t: string) => t === ex.prompt?.text || /^gg\.prompt\./.test(keyOf(t));
      await expect.poll(async () => (await captions(page)).some(isPrompt), { timeout: 12_000 }).toBe(true).catch(() => undefined);
      await helperGone(page);
      await answering(page);
      const atStart = await captions(page);
      const stage0 = await stageOf(page);
      if (c.mode === "climb" && (await page.getByTestId("gg-replaystall").count())) {
        await resetCaps(page);
        await press(page, '[data-testid="gg-replaystall"]');
        await expect.poll(async () => (await captions(page)).some((t) => keyOf(t) === "gg.test.stalls"), { timeout: 8_000 }).toBe(true).catch(() => issues.push(`${k}: "What happened?" did not caption gg.test.stalls`));
        await page.waitForTimeout(300);
        await answering(page);
      }
      await resetCaps(page);
      await missTap(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no helper after the first miss`));
      let bubble = "";
      await expect.poll(async () => {
        bubble = (await page.getByTestId("helper").innerText({ timeout: 500 }).catch(() => bubble)).replace(/\s+/g, " ").trim();
        return (await captions(page)).some((t) => /^gg\.(hint|help|retry)/.test(keyOf(t)) && (bubble.includes(t) || t.includes(bubble)));
      }, { timeout: 10_000 }).toBe(true).catch(() => undefined);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(400);
      const afterHint = await captions(page);
      const method = await page.getByTestId("gg-method").isVisible().catch(() => false);
      const stage1 = await stageOf(page);
      if (PUNISH.test(bubble)) issues.push(`${k}: the hint uses punishing words: "${bubble}"`);
      for (const t of afterHint) if (PUNISH.test(t)) issues.push(`${k}: a caption after the miss uses punishing words: "${t}"`);
      if (stage1 !== stage0) issues.push(`${k}: a miss changed the checklist ${stage0} → ${stage1}`);
      await resetCaps(page);
      await missTap(page, ex, 2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no worked model after the second miss`));
      await answering(page);
      await expect.poll(async () => (await captions(page)).some((t) => /^gg\.model/.test(keyOf(t))), { timeout: 6_000 }).toBe(true).catch(() => undefined);
      const afterModel = await captions(page);
      const stage2 = await stageOf(page);
      if (stage2 !== stage0) issues.push(`${k}: a second miss changed the checklist ${stage0} → ${stage2}`);
      if (!atStart.some(isPrompt)) issues.push(`${k}: the prompt was not captioned (${JSON.stringify(atStart.map((t) => keyOf(t, ex)))})`);
      if (!afterHint.some((t) => /^gg\.(hint|help|retry)/.test(keyOf(t)))) issues.push(`${k}: no hint caption after the first miss (${JSON.stringify(afterHint.map((t) => keyOf(t, ex)))})`);
      if (bubble && !afterHint.some((t) => bubble.includes(t) || t.includes(bubble))) issues.push(`${k}: the helper's bubble "${bubble.slice(0, 70)}" never reached the live region`);
      if (!method) rows.push(`   ${k}: no method card on screen after the first miss (expected only on short landscape)`);
      if (!afterModel.some((t) => /^gg\.model/.test(keyOf(t)))) issues.push(`${k}: the model line was not captioned (${JSON.stringify(afterModel.map((t) => keyOf(t, ex)))})`);
      await resetCaps(page);
      await confirmModel(page);
      await expect.poll(async () => (await captions(page)).some((t) => /^gg\.praise/.test(keyOf(t))), { timeout: 8_000 }).toBe(true).catch(() => undefined);
      const afterConfirm = await captions(page);
      if (!afterConfirm.some((t) => /^gg\.praise/.test(keyOf(t)))) issues.push(`${k}: no praise caption after confirming the model (${JSON.stringify(afterConfirm.map((t) => keyOf(t, ex)))})`);
      rows.push(`${k}: start ${JSON.stringify(atStart.map((t) => keyOf(t, ex)))} | miss1 ${JSON.stringify(afterHint.map((t) => keyOf(t, ex)))} bubble "${bubble.slice(0, 90)}" method=${method} | miss2 ${JSON.stringify(afterModel.map((t) => keyOf(t, ex)))} | confirm ${JSON.stringify(afterConfirm.map((t) => keyOf(t, ex)))}`);
      if (ex.closer) {
        await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
        await press(page, '[data-testid="outro-skip"]');
        await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
        const stickers = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress.stickers as string[]);
        if (!stickers.includes("gear-garage")) issues.push(`${k}: the sticker was withheld after a modelled finale (stickers ${JSON.stringify(stickers)})`);
        const lv = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress.levels["gear-garage"] as number);
        if (lv < c.level) issues.push(`${k}: the level went down after a modelled finale (${c.level} → ${lv})`);
        rows.push(`   ${k}: after the modelled finale: stickers ${JSON.stringify(stickers)}, level ${c.level} → ${lv}, note "${await page.getByTestId("level-up").innerText().catch(() => "")}"`);
      } else {
        await nextExercise(page, ex.id);
        if (await page.getByTestId("gg-board").count()) {
          await answering(page);
          const stage3 = await stageOf(page);
          if (stage3 !== stage0 + 1) issues.push(`${k}: after the modelled answer the checklist went ${stage0} → ${stage3} (a check withheld?)`);
        }
      }
    }
    writeFileSync(`${QA}/captions-items-p${pi + 1}.json`, JSON.stringify({ issues, rows }, null, 1));
    expect.soft(issues).toEqual([]);
  });

test("GGQA captions round (muted): story intro, between and outro lines, no caption outside the voice catalogue, misses cost nothing", async ({ page }) => {
  desktopOnly();
  test.setTimeout(CAP);
  await recordCaptions(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await setState(page, 4);
  await page.goto("/play/gear-garage");
  await press(page, '[data-testid="story-begin"]');
  await expect(screen(page)).toHaveAttribute("data-phase", /answering|counting/, { timeout: 120_000 });
  const intro = await captions(page);
  const textOf = (k: string) => [GG_LINES[k]!.text, ...(GG_LINES[k]!.vary ?? [])];
  const has = (all: string[], id: string) => all.some((c) => textOf(id).some((t) => asPattern(t).test(c)));
  const missingIntro = ["gg.story.intro1", "gg.story.intro2", "gg.story.intro3", "gg.story.intro4"].filter((id) => !has(intro, id));
  const ids: string[] = [];
  const exTexts: string[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    ids.push(`${ex.id}:${modeOf(ex)}`);
    if (ex.prompt?.text) exTexts.push(ex.prompt.text);
    await helperGone(page);
    await answering(page);
    if (i === 1 || i === 5) { await missTap(page, ex, 1); await answering(page); await helperGone(page); await answering(page); }
    await solveTap(page, ex);
    await nextExercise(page, ex.id);
  }
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 90_000 }).catch(async () => press(page, '[data-testid="outro-skip"]'));
  await page.waitForTimeout(1500);
  const all = await captions(page);
  const missingBetween = ["gg.story.between2", "gg.story.between4", "gg.story.between6"].filter((k) => !has(all, k));
  const missingOutro = ["gg.story.outro1", "gg.story.outro2", "gg.story.outro3"].filter((k) => !has(all, k));
  const patterns = voiceTexts().map(asPattern);
  const unmatched = [...new Set(all)].filter((t) => !patterns.some((p) => p.test(t)) && !exTexts.includes(t));
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress);
  writeFileSync(`${QA}/captions-round.json`, JSON.stringify({ ids, missingIntro, missingBetween, missingOutro, unmatched, stickers: stored.stickers, level: stored.levels["gear-garage"], captions: all.map((c) => `${keyOf(c)} | ${c}`) }, null, 1));
  expect.soft(missingIntro, "intro lines missing from the live region").toEqual([]);
  expect.soft(missingBetween, "between lines missing from the live region").toEqual([]);
  expect.soft(missingOutro, "outro lines missing from the live region").toEqual([]);
  expect.soft(unmatched, "captions not in any voice catalogue (nor an item's on-screen prompt)").toEqual([]);
  expect.soft(stored.stickers, "sticker after a round with two misses").toContain("gear-garage");
  expect.soft(stored.levels["gear-garage"], "level never goes down").toBeGreaterThanOrEqual(4);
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
    const root = document.querySelector('[data-testid="gg-board"]') ?? document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim() || el.closest(".sr-only")) continue;
      seen.add(el);
      const rr = el.getBoundingClientRect();
      if (rr.width <= 1) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
      const op = opacityOf(el);
      if (op === 0) continue;
      const btn = el.closest("button");
      const inactive = btn?.getAttribute("aria-disabled") === "true" && !/is-right|is-model|is-out|is-T|is-C|is-Z/.test(String(btn.getAttribute("class")));
      if (el instanceof SVGElement) {
        const fill = parse(cs.fill);
        if (!fill) continue;
        const r = el.getBoundingClientRect();
        const svg = el.closest("svg")!;
        el.style.visibility = "hidden";
        const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        el.style.visibility = "";
        let ub: number[] = [246, 243, 234];
        if (under && svg.contains(under)) { const f = parse(getComputedStyle(under).fill); if (f && f[3] > 0) ub = [f[0], f[1], f[2]]; }
        else if (under) { const b = bgOf(under); if (b !== "image") ub = b; }
        const stroke = parse(cs.stroke);
        if (stroke && stroke[3] > 0 && parseFloat(cs.strokeWidth) >= 2 && cs.paintOrder.startsWith("stroke")) ub = [stroke[0], stroke[1], stroke[2]];
        const cr = ratio(blend([fill[0], fill[1], fill[2], fill[3] * op], ub), ub);
        const m = (el as unknown as SVGGraphicsElement).getScreenCTM();
        const px = parseFloat(cs.fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
        const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
        if (cr < (large ? 3 : 4.5)) bad.push(`svg "${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px.toFixed(1)}px)${op < 1 ? ` [opacity ${op.toFixed(2)}]` : ""}`);
        continue;
      }
      const fg = parse(cs.color);
      const bg = bgOf(el);
      if (!fg || bg === "image") continue;
      const eff = blend([fg[0], fg[1], fg[2], fg[3] * op], bg);
      const cr = ratio(eff, bg);
      const px = parseFloat(cs.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
      if (cr < (large ? 3 : 4.5) && !inactive) bad.push(`"${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px}px ${cs.fontWeight}) in ${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}${op < 1 ? ` [opacity ${op.toFixed(2)}]` : ""}`);
    }
    for (const b of Array.from(root.querySelectorAll<HTMLElement>("button"))) {
      if (b.getBoundingClientRect().width === 0 || b.closest(".sr-only")) continue;
      if (b.getAttribute("aria-disabled") === "true" && !/is-right|is-model|is-out/.test(b.className)) continue;
      const cs = getComputedStyle(b);
      const par = bgOf(b.parentElement!);
      if (par === "image") continue;
      const op = opacityOf(b);
      const bc = parse(cs.borderTopColor);
      const borderCr = bc && parseFloat(cs.borderTopWidth) >= 1 ? ratio(blend([bc[0], bc[1], bc[2], bc[3] * op], par), par) : 0;
      const own = bgOf(b);
      const fillCr = own === "image" ? 99 : ratio(own, par);
      if (Math.max(borderCr, fillCr) < 3) bad.push(`control ${b.dataset.testid ?? b.className.split(" ")[0]}=${b.dataset.value ?? ""}: border ${borderCr.toFixed(2)}:1, fill ${fillCr.toFixed(2)}:1 against its surroundings (< 3:1)`);
    }
    // diagram strokes that carry meaning: members (by kind), the glow, tension/compression tags
    for (const p of Array.from(root.querySelectorAll<SVGPathElement>("g[data-member] path"))) {
      const s = parse(getComputedStyle(p).stroke);
      if (!s || (s[0] === 255 && s[1] === 255 && s[2] === 255)) continue;
      const cr = ratio([s[0], s[1], s[2]], [246, 243, 234]);
      if (cr < 3) bad.push(`truss member stroke rgb(${s.slice(0, 3).join(",")}) ${cr.toFixed(2)}:1 against the paper (< 3:1)${p.getAttribute("stroke-width") === "16" ? " [glow halo; the member line on top carries the shape]" : ""}`);
    }
    return [...new Set(bad)];
  });

/** What tells a state apart, other than colour: text marks, line-through, border/outline width/style, shadow geometry, weight. */
const stateCues = (page: Page) =>
  page.evaluate(() => {
    const look = (e: Element) => {
      const cs = getComputedStyle(e);
      return { text: (e as HTMLElement).innerText?.replace(/\s+/g, " ").trim() ?? e.textContent ?? "", deco: cs.textDecorationLine, bw: cs.borderTopWidth, bs: cs.borderTopStyle, ow: cs.outlineStyle === "none" ? "0" : cs.outlineWidth, sh: cs.boxShadow.replace(/rgba?\([^)]*\)/g, "c"), op: cs.opacity, fw: cs.fontWeight, before: getComputedStyle(e, "::before").content, after: getComputedStyle(e, "::after").content, tf: cs.transform };
    };
    const groups: Record<string, [string, string | null]> = {
      "option ruled out": [".gg-opt.is-out", ".gg-opt:not(.is-out):not(.is-model):not(.is-right)"],
      "option glowing (model)": [".gg-opt.is-model", ".gg-opt:not(.is-out):not(.is-model)"],
      "check glowing (model)": [".gg-check.is-model", null],
      "Done glowing (model)": [".gg-key.is-done.is-model", null],
      "keypad display (model)": [".gg-display.is-model", null],
      "member labelled T": [".gg-member.is-T", ".gg-member:not(.is-T):not(.is-C):not(.is-Z)"],
      "member labelled C": [".gg-member.is-C", ".gg-member.is-T"],
      "member labelled 0": [".gg-member.is-Z", ".gg-member.is-T"],
      "member (model)": [".gg-member.is-model", null],
      "fair-test row changed (after miss)": [".gg-plan tr.is-diff td:last-child", ".gg-plan tr:not(.is-diff) td:last-child"],
      "fair plan (model)": [".gg-plan.is-fair caption", ".gg-plan:not(.is-fair) caption"],
      "tested variable row": [".gg-plan tr.is-tested th", ".gg-plan tr:not(.is-tested) th"],
      "trial with a fault (flag)": [".gg-log tr.is-flag td:nth-child(3)", ".gg-log tr:not(.is-flag) td:nth-child(3)"],
      "matrix: asked design": [".gg-matrix th.is-ask", ".gg-matrix thead th:not(.is-ask):nth-child(n+3)"],
      "matrix: constraint fails": [".gg-matrix td.is-fail", ".gg-matrix .gg-conrow td:not(.is-fail):nth-child(n+3)"],
      "part test: best (model)": [".gg-part tr.is-best td", ".gg-part tr:not(.is-best) td"],
      "checklist dot done": [".gg-badge-dot.is-on", ".gg-badge-dot:not(.is-on)"],
    };
    const out: Record<string, unknown> = {};
    for (const [g, [s, base]] of Object.entries(groups)) {
      const e = document.querySelector(s);
      if (!e || e.getBoundingClientRect().width === 0) continue;
      const b = base ? document.querySelector(base) : null;
      out[g] = { state: look(e), plain: b && b.getBoundingClientRect().width ? look(b) : null };
    }
    // SVG: the glowing truss members and the highlighted cassette sprocket
    const glow = document.querySelector('g[data-member] path[stroke-width="16"]');
    if (glow) out["truss member glowing (asked)"] = { svg: "a 16-unit wide amber halo under the member line (width and colour); the asked member is also named in the prompt and the label" };
    const hl = document.querySelector('svg.gg-diagram path[stroke-width="3"][data-r]');
    if (hl) out["cassette sprocket (model)"] = { svg: "yellow fill and a thicker outline (3 vs 1.8)" };
    return out;
  });
function colourOnly(a: Record<string, string>, b: Record<string, string> | null): boolean {
  if (!b) return false;
  const strip = (t: string) => t.replace(/\b\d+\b/g, "#").replace(/\$#/g, "#");
  return strip(a.text!) === strip(b.text!) && a.deco === b.deco && a.bw === b.bw && a.bs === b.bs && a.ow === b.ow && a.sh === b.sh && a.fw === b.fw && a.before === b.before && a.after === b.after && a.tf === b.tf && Math.abs(Number(a.op) - Number(b.op)) < 0.15;
}

for (const vp of [VP["1280x800"]!, VP["390x844"]!]) for (const [pi, list] of chunks(CASES, 9).entries()) {
  test(`GGQA contrast ${vp.name} x${pi + 1}: ${list.map((c) => c.tag).join(", ")}: text ≥ 4.5:1 (3:1 large), controls ≥ 3:1, no colour-only state`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(CAP);
    await page.setViewportSize(vp);
    const out: Record<string, string[]> = {};
    const colour: string[] = [];
    const cues: Record<string, unknown> = {};
    for (const c of list) {
      const key = `${vp.name} ${c.tag}`;
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 3);
      await helperGone(page);
      await page.waitForTimeout(500);
      const s = await contrastAudit(page);
      // label all: set some members to T, C and 0 to see each state against an unlabelled one
      if (c.mode === "label") {
        const ms = await page.locator('[data-testid="gg-member"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
        for (const [i, m] of ms.slice(0, 3).entries()) for (let j = 0; j <= i; j++) await press(page, sel("gg-member", m));
        await page.waitForTimeout(200);
      }
      const start = await stateCues(page);
      const s2 = c.mode === "label" ? await contrastAudit(page) : [];
      if (c.mode === "label") for (let j = 0; j < 6; j++) for (const m of await page.locator('[data-testid="gg-member"]').evaluateAll((els) => els.slice(0, 3).map((e) => (e as HTMLElement).dataset.value!))) { if (!(await page.locator(sel("gg-member", m)).getAttribute("data-kind"))) continue; await press(page, sel("gg-member", m)); }
      await missTap(page, ex, 1);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(400);
      const h = await contrastAudit(page);
      const after = await stateCues(page);
      await page.screenshot({ path: `${QA}/contrast-${vp.name}-${c.tag}-after.png` });
      await missTap(page, ex, 2);
      await answering(page);
      await helperGone(page);
      await page.waitForTimeout(800);
      const mo = await contrastAudit(page);
      const model = await stateCues(page);
      await page.screenshot({ path: `${QA}/contrast-${vp.name}-${c.tag}-model.png` });
      const all = { ...start, ...after, ...model } as Record<string, { state?: Record<string, string>; plain?: Record<string, string> | null }>;
      cues[key] = all;
      for (const [g, v] of Object.entries(all)) if (v.state && colourOnly(v.state, v.plain ?? null)) colour.push(`${key}: "${g}" differs from its plain neighbour only by colour (${JSON.stringify(v.state).slice(0, 180)})`);
      if (s.length || s2.length || h.length || mo.length) out[key] = [...new Set([...s.map((x) => `start: ${x}`), ...s2.map((x) => `labelled: ${x}`), ...h.map((x) => `after miss: ${x}`), ...mo.map((x) => `model: ${x}`)])];
    }
    writeFileSync(`${QA}/contrast-${vp.name}-x${pi + 1}.json`, JSON.stringify({ contrast: out, colourOnly: colour, cues }, null, 1));
    expect.soft(out).toEqual({});
    expect.soft(colour).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ reduced motion */
const running = (page: Page) =>
  page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    const name = (a as CSSAnimation).animationName ?? `transition:${(a as CSSTransition).transitionProperty}`;
    const it = a.effect?.getComputedTiming().iterations;
    const dur = Number(a.effect?.getComputedTiming().duration ?? 0);
    const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
    const moves = kf.some((f) => "transform" in f || "translate" in f || "rotate" in f || "scale" in f || "offsetDistance" in f || "left" in f || "top" in f);
    return `${name}${it === Infinity ? "(∞)" : ""}${moves && dur > 50 ? "[transform]" : ""}${dur <= 50 ? "(1ms)" : ""}@${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}` : "?"}`;
  }))]);
const sample = async (page: Page, n: number, gap: number) => { const s: string[] = []; for (let i = 0; i < n; i++) { s.push(...(await running(page))); await page.waitForTimeout(gap); } return [...new Set(s)]; };
/** Does the kart move between two frames once Hill Climb Day is solved? (SMIL/attribute changes are not in getAnimations.) */
const kartAt = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="gg-diagram"] g[transform*="rotate"]')).map((g) => g.getAttribute("transform")).join("|"));

for (const rm of ["no-preference", "reduce"] as const) for (const part of ["story", "boards"] as const) {
  test(`GGQA motion ${rm} ${part}: ${part === "story" ? "story, tutorial hand, outro, reward" : "gears turning, model glows, kart climb, model steps"}`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(CAP);
    await page.emulateMedia({ reducedMotion: rm });
    await page.setViewportSize({ width: 1280, height: 800 });
    const r: Record<string, string[]> = {};
    if (part === "story") {
      await setState(page, 0);
      await page.goto("/play/gear-garage");
      await press(page, '[data-testid="story-begin"]');
      r.story = await sample(page, 10, 300);
      await page.screenshot({ path: `${QA}/motion-${rm}-story.png` });
      await press(page, '[data-testid="story-skip"]');
      await answering(page);
      await page.getByTestId("hand-pointer").waitFor({ timeout: 25_000 }).catch(() => undefined);
      r.tutorial = await sample(page, 6, 200);
      const ex = await startAt(page, 7, "climb", () => true, 3, SEED + 5);
      await helperGone(page);
      await solveTap(page, ex);
      await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
      r.outro = await sample(page, 8, 250);
      await page.screenshot({ path: `${QA}/motion-${rm}-outro.png` });
      await press(page, '[data-testid="outro-skip"]');
      await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
      r.reward = await sample(page, 8, 250);
      await page.screenshot({ path: `${QA}/motion-${rm}-reward.png` });
    } else {
      for (const tag of ["direction-2", "compound", "chain-turns", "label-king", "member-king", "mean", "pick", "climb-1rule"]) {
        const c = CASES.find((x) => x.tag === tag)!;
        const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 5);
        await helperGone(page);
        r[`${tag} start`] = await sample(page, 4, 150);
        await missTap(page, ex, 1);
        r[`${tag} helper`] = await sample(page, 4, 150);
        await answering(page);
        await missTap(page, ex, 2);
        await answering(page);
        await page.waitForTimeout(400);
        r[`${tag} model`] = await sample(page, 6, 150);
        if (tag === "direction-2") await page.screenshot({ path: `${QA}/motion-${rm}-gears-model.png` });
        const k0 = c.mode === "climb" ? await kartAt(page) : "";
        await confirmModel(page);
        r[`${tag} solved`] = await sample(page, 8, 120);
        if (c.mode === "climb") {
          const frames: string[] = [];
          for (let i = 0; i < 6; i++) { frames.push(await kartAt(page)); await page.waitForTimeout(120); }
          r[`${tag} kart frames`] = [...new Set([k0, ...frames])].map((f) => f.slice(0, 80));
        }
      }
    }
    writeFileSync(`${QA}/motion-${rm}-${part}.json`, JSON.stringify(r, null, 1));
    if (rm === "reduce") {
      const moving = Object.entries(r).flatMap(([k, v]) => (k.endsWith("kart frames") ? [] : v.filter((s) => /\(∞\)|\[transform\]/.test(s)).map((s) => `${k}: ${s}`)));
      expect.soft(moving, "loops or transform motion under prefers-reduced-motion").toEqual([]);
    } else expect(Object.values(r).flat().length, "animations detected without reduced motion").toBeGreaterThan(0);
  });
}
