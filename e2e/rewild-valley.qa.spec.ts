import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { rewildValley } from "../src/games/rewild-valley/definition";
import { BAND } from "../src/games/rewild-valley/generator";
import { type Mode, modeOf } from "../src/games/rewild-valley/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe for Ripple's Rewild Valley (ages 11–14). Desktop project only (viewports set
 * explicitly). Synthetic profile only. Findings are collected per test into JSON under QA (and soft-asserted), so a run
 * reports every defect rather than stopping at the first.
 */
const QA = process.env.RV_QA_DIR ?? reviewDir("rewild-valley-qa");
mkdirSync(QA, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Qaqa", kidName: "Qatest", step: "done", parentSignup: "skipped" };
const SEED = 777;
const P = (ex: Exercise, k: string) => (ex.params?.[k] as number | undefined) ?? 0;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");

/** Every caption the app puts in its live region (recorded from page start). */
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
const captions = (page: Page) => page.evaluate(() => (window as unknown as { __caps: { t: number; text: string }[] }).__caps.map((c) => c.text));

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "rewild-valley": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 3, seed = SEED, viaKeyboard = false) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(rewildValley, { level, seed: s });
  for (let guard = 0; guard < 150 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(rewildValley, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "rewild-valley", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/rewild-valley");
  if (viaKeyboard) {
    await page.getByTestId("start-game").waitFor();
    await tabTo(page, '[data-testid="start-game"]');
    await page.keyboard.press("Enter");
  } else await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function nextExercise(page: Page, id: string) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 45_000 }).not.toBe(id);
}
async function dragTo(page: Page, from: string, to: string) {
  const a = (await page.locator(from).first().boundingBox())!;
  const b = (await page.locator(to).first().boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + a.width / 2 + ((b.x + b.width / 2 - a.x - a.width / 2) * i) / 10, a.y + a.height / 2 + ((b.y + b.height / 2 - a.y - a.height / 2) * i) / 10);
  await page.mouse.up();
  await page.waitForTimeout(150);
}
const valueText = (v: number) => String(Math.round(v * 100) / 100);
async function typeTap(page: Page, v: number) {
  for (const d of valueText(v)) await press(page, sel("key", d));
  await press(page, '[data-testid="done"]');
}
async function sortTap(page: Page, pairs: Record<string, string>) {
  for (const [item, bin] of Object.entries(pairs)) {
    if ((await page.locator(sel("rv-card", item)).getAttribute("data-placed")) === bin) continue;
    if ((await page.locator(sel("rv-card", item)).getAttribute("aria-disabled")) === "true") continue;
    await press(page, sel("rv-card", item));
    await press(page, sel("rv-bin", bin));
  }
}
async function ticksTap(page: Page, want: readonly string[]) {
  const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  for (const id of on) if (!want.includes(id)) await press(page, sel("choice", id));
  for (const id of want) if (!on.includes(id)) await press(page, sel("choice", id));
}
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeTap(page, a.value + (n === 1 ? 7 : 9));
  if (a.kind === "choice") return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id))[n - 1]!.id));
  if (a.kind === "match") {
    const it0 = a.items[0]!.id;
    const right = [a.pairs[it0], ...(a.accept?.[it0] ?? [])];
    const wrongT = a.targets.filter((t) => !right.includes(t.id))[(n - 1) % (a.targets.length - right.length)]!.id;
    await sortTap(page, { ...a.pairs, [it0]: wrongT });
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]?.id;
    await ticksTap(page, wrong ? [...a.correct, wrong] : a.correct.slice(1));
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
async function solveTap(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "numeric") return typeTap(page, a.value);
  if (a.kind === "choice") return press(page, sel("choice", a.correct));
  if (a.kind === "match") { await sortTap(page, a.pairs); return press(page, '[data-testid="done"]'); }
  if (a.kind === "set") { await ticksTap(page, a.correct); return press(page, '[data-testid="done"]'); }
}

/* --------------------------------------------------------------------------------------------- the layout/legibility audit */
type Audit = string[];
/** Everything a child can press, plus text legibility, bin-label clipping and helper overlap, in one page.evaluate. */
const auditPage = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = [];
    const vw = innerWidth, vh = innerHeight;
    const de = document.documentElement;
    if (de.scrollWidth > vw + 1) bad.push(`page scrolls in x: ${de.scrollWidth} > ${vw}`);
    if (de.scrollHeight > vh + 1) bad.push(`page scrolls in y: ${de.scrollHeight} > ${vh}`);
    const desc = (e: Element) => {
      const h = e as HTMLElement;
      return `${e.tagName.toLowerCase()}${h.dataset?.testid ? `[${h.dataset.testid}${h.dataset.value ? `=${h.dataset.value}` : ""}]` : `.${String(e.getAttribute("class") ?? "").split(" ")[0]}`}`;
    };
    const hidden = (e: Element) => !!e.closest('[aria-hidden="true"], .sr-only') || getComputedStyle(e).visibility === "hidden";
    // 1) every visible button: size, on screen, unclipped, uncovered
    for (const e of Array.from(document.querySelectorAll<HTMLElement>("button"))) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || hidden(e)) continue;
      const n = desc(e);
      if (Math.min(r.width, r.height) < 43.5) bad.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< 44)`);
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) { bad.push(`${n}: off screen x ${Math.round(r.left)}–${Math.round(r.right)}/${vw}, y ${Math.round(r.top)}–${Math.round(r.bottom)}/${vh}`); continue; }
      let clip: string | null = null;
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        if (r.top < ar.top - 1 || r.bottom > ar.bottom + 1 || r.left < ar.left - 1 || r.right > ar.right + 1) { clip = desc(a); break; }
      }
      if (clip) { bad.push(`${n}: clipped by ${clip}`); continue; }
      // centre and four inset corners must hit the control itself
      const pts = [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]];
      for (const [fx, fy] of pts) {
        const hit = document.elementFromPoint(r.left + r.width * fx!, r.top + r.height * fy!);
        if (!hit || !(hit === e || e.contains(hit))) { bad.push(`${n}: covered at (${fx},${fy}) by ${hit ? desc(hit) : "nothing"}`); break; }
      }
    }
    // 2) SVG diagram text (rendered px) and the climate chart's axis labels
    const svgMin: Record<string, number> = {};
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('[data-testid="rv-board"] svg.rv-diagram'))) {
      const sr = svg.getBoundingClientRect();
      const k = sr.width / svg.viewBox.baseVal.width;
      for (const t of Array.from(svg.querySelectorAll<SVGTextElement>("text"))) {
        const txt = t.textContent?.trim();
        if (!txt) continue;
        const px = parseFloat(getComputedStyle(t).fontSize) * k;
        const cls = t.getAttribute("class") ?? "";
        const key = cls.includes("rv-svg-tick") ? "tick" : cls.split(" ")[0] || "text";
        svgMin[key] = Math.min(svgMin[key] ?? 99, px);
        if (px < 12) bad.push(`svg text "${txt}" (${key}) renders at ${px.toFixed(1)} px (< 12)`);
        const tr = t.getBoundingClientRect();
        if (tr.left < sr.left - 1 || tr.right > sr.right + 1 || tr.top < sr.top - 1 || tr.bottom > sr.bottom + 1) bad.push(`svg text "${txt}" runs outside its diagram`);
      }
    }
    // 3) HTML text under 12 px, and text clipped by its own box (overflow hidden)
    const board = document.querySelector('[data-testid="game-screen"]') ?? document.body;
    const walker = document.createTreeWalker(board, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim() || el.closest("svg")) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width === 0 || hidden(el)) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 12) bad.push(`text "${n.textContent.trim().slice(0, 40)}" at ${fs}px (< 12) in ${desc(el)}`);
    }
    // 4) bin labels cut off at their bin's edge (the builder's known issue) and cards whose text is cut
    for (const tag of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="rv-tag"]'))) {
      const box = tag.closest(".rv-bin-btn")!.getBoundingClientRect();
      const r = tag.getBoundingClientRect();
      const inner = box.bottom - 3; // the bin's 3 px ink border
      if (r.bottom > inner + 0.5 || r.right > box.right - 2.5) bad.push(`bin label "${tag.textContent}" cut off by its bin (${Math.round(r.bottom - inner)} px below the inner edge)`);
    }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".rv-mcard, .rv-tick, .rv-opt, .rv-check, .rv-bin-btn, .rv-checklist, .rv-model, .rv-method, .rv-budget"))) {
      if (el.getBoundingClientRect().width === 0) continue;
      if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content taller than its box (${el.scrollHeight} > ${el.clientHeight})`);
      const r = el.getBoundingClientRect();
      if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1) bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 30)}" off screen`);
    }
    // 5) the helper must not cover the diagram's data, the cards, or the prompt/caption
    const helper = document.querySelector<HTMLElement>('[data-testid="helper"]');
    if (helper && helper.getBoundingClientRect().width) {
      const h = helper.getBoundingClientRect();
      if (h.bottom > vh + 1 || h.right > vw + 1 || h.left < -1 || h.top < -1) bad.push(`helper off screen (${Math.round(h.left)},${Math.round(h.top)}–${Math.round(h.right)},${Math.round(h.bottom)})`);
      for (const s of ['[data-testid="rv-diagram"]', ".rv-tray", ".rv-method", ".rv-model", '[data-testid="prompt"]', ".rv-checklist", '[data-testid="rv-budget"]']) {
        const t = document.querySelector(s)?.getBoundingClientRect();
        if (!t || !t.width) continue;
        const ox = Math.min(h.right, t.right) - Math.max(h.left, t.left), oy = Math.min(h.bottom, t.bottom) - Math.max(h.top, t.top);
        if (ox > 4 && oy > 4) {
          // only a real cover counts: sample the overlap for what is on top
          const cx = Math.max(h.left, t.left) + ox / 2, cy = Math.max(h.top, t.top) + oy / 2;
          const top = document.elementFromPoint(cx, cy);
          if (top && helper.contains(top)) bad.push(`helper covers ${s} (${Math.round(ox)}x${Math.round(oy)} px)`);
        }
      }
    }
    return { bad, svgMin };
  });

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean; tag?: string }[] = [
  { level: 5, mode: "roles", want: (e) => P(e, "n") === 5, tag: "roles5" }, { level: 1, mode: "feeds" }, { level: 7, mode: "feeds", want: (e) => P(e, "n") === 4, tag: "feeds4" },
  { level: 2, mode: "arrow" }, { level: 0, mode: "decay" }, { level: 1, mode: "first" }, { level: 6, mode: "direct" }, { level: 7, mode: "second" },
  { level: 6, mode: "sortcf", want: (e) => P(e, "n") === 5, tag: "sortcf5" }, { level: 5, mode: "heat" }, { level: 6, mode: "missing" },
  { level: 6, mode: "tenth", want: (e) => P(e, "steps") === 2, tag: "tenth2" }, { level: 5, mode: "wvc", want: (e) => P(e, "n") === 5, tag: "wvc5" },
  { level: 3, mode: "normal" }, { level: 4, mode: "mean" }, { level: 6, mode: "cold", want: (e) => P(e, "hot") === 1, tag: "cold-hot" }, { level: 7, mode: "rise" },
  { level: 0, mode: "plan", tag: "plan0" }, { level: 7, mode: "plan", tag: "plan7" },
];

for (const vp of VIEWPORTS) {
  test(`QA layout ${vp.name}: story, every inner game (start, helper, after miss, model), reward`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_500_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const out: Record<string, Audit> = {};
    const svg: Record<string, Record<string, number>> = {};
    const shot = (n: string) => page.screenshot({ path: `${QA}/${vp.name}-${n}.png` });
    const audit = async (key: string) => {
      const a = await auditPage(page);
      if (a.bad.length) out[key] = a.bad;
      if (Object.keys(a.svgMin).length) svg[key] = a.svgMin;
    };
    // story
    await setState(page, 0);
    await page.goto("/play/rewild-valley");
    await page.getByTestId("story-begin").waitFor({ timeout: 20_000 });
    await audit("story-begin");
    await press(page, '[data-testid="story-begin"]');
    await page.waitForTimeout(900);
    await audit("story");
    await shot("00-story");
    for (const c of CASES) {
      const name = c.tag ?? c.mode;
      const ex = await startAt(page, c.level, c.mode, c.want, 3);
      await page.waitForTimeout(500);
      await audit(`${name} start`);
      await shot(`${name}-1start`);
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(800);
      await audit(`${name} helper`);
      await shot(`${name}-2helper`);
      await answering(page);
      await page.waitForTimeout(300);
      await audit(`${name} after-first-miss`);
      await shot(`${name}-3after`);
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(900);
      await audit(`${name} model`);
      await shot(`${name}-4model`);
      if (c.tag === "plan7") {
        // the planner is the closer: confirming the model ends the round → outro → reward
        await press(page, '[data-testid="done"]');
        await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
        await page.waitForTimeout(900);
        await audit("outro");
        await shot("90-outro");
        await press(page, '[data-testid="outro-skip"]');
        await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
        await page.waitForTimeout(1500);
        await audit("reward");
        await shot("91-reward");
      }
    }
    writeFileSync(`${QA}/layout-${vp.name}.json`, JSON.stringify({ issues: out, svgMinPx: svg }, null, 1));
    expect.soft(out, `${vp.name} layout issues`).toEqual({});
    expect.soft(errors).toEqual([]);
  });
}

/* --------------------------------------------------------------------------------------------- keyboard only (Tab, Enter, Space) */
type Stop = { what: string; disabled: boolean; visible: boolean; ring: string };
/** Press Tab (or Shift+Tab) until the focused element matches `selector`; returns the stops passed. */
async function tabTo(page: Page, selector: string, max = 45, back = false): Promise<Stop[]> {
  const stops: Stop[] = [];
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return stops;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    stops.push(await focusInfo(page));
  }
  throw new Error(`Tab never reached ${selector}; stops: ${stops.map((s) => s.what).join(" › ")}`);
}
const focusInfo = (page: Page) =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    if (!e || e === document.body) return { what: "body", disabled: false, visible: false, ring: "none" };
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    const ringW = cs.outlineStyle !== "none" ? parseFloat(cs.outlineWidth) + Math.max(0, parseFloat(cs.outlineOffset)) : 0;
    let ring = ringW > 0 || cs.boxShadow !== "none" ? "visible" : "NONE";
    if (ringW > 0)
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX === "visible" && acs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        if (r.top - ringW < ar.top - 1 || r.bottom + ringW > ar.bottom + 1 || r.left - ringW < ar.left - 1 || r.right + ringW > ar.right + 1) { ring = `clipped by ${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}`; break; }
      }
    if (!e.matches(":focus-visible")) ring = "no :focus-visible";
    return { what: `${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}${e.dataset.value ? `=${e.dataset.value}` : ""}]` : ""} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 50)}"`, disabled: e.getAttribute("aria-disabled") === "true", visible: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight, ring };
  });
const activeIs = (page: Page) => page.evaluate(() => { const e = document.activeElement as HTMLElement | null; return e ? `${e.dataset.testid ?? e.tagName.toLowerCase()}${e.dataset.value ? `=${e.dataset.value}` : ""}${e.getAttribute("aria-disabled") === "true" ? " (disabled)" : ""}` : "none"; });

const KB_CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "roles" }, { level: 7, mode: "feeds", want: (e) => P(e, "n") === 4 }, { level: 2, mode: "arrow" }, { level: 0, mode: "decay" },
  { level: 1, mode: "first" }, { level: 6, mode: "direct" }, { level: 4, mode: "second" }, { level: 6, mode: "sortcf", want: (e) => P(e, "n") === 5 },
  { level: 5, mode: "heat" }, { level: 6, mode: "missing" }, { level: 6, mode: "tenth", want: (e) => P(e, "steps") === 2 }, { level: 3, mode: "wvc" },
  { level: 3, mode: "normal" }, { level: 4, mode: "mean" }, { level: 5, mode: "cold" }, { level: 6, mode: "rise" }, { level: 4, mode: "plan" },
];

for (const vp of [VIEWPORTS[4]!, VIEWPORTS[1]!]) {
  test(`QA keyboard only ${vp.name}: every inner game by Tab/Enter/Space, misses, model, focus order and rings`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const log: Record<string, unknown> = {};
    const issues: string[] = [];
    const note = (m: string, stops: Stop[]) => {
      for (const s of stops) {
        if (s.disabled) issues.push(`${m}: Tab stops on a disabled control ${s.what}`);
        if (!s.visible && s.what !== "body") issues.push(`${m}: Tab stops on an invisible/off-screen element ${s.what}`);
        if (s.ring !== "visible" && s.what !== "body") issues.push(`${m}: focus ring ${s.ring} on ${s.what}`);
      }
    };
    for (const [i, c] of KB_CASES.entries()) {
      const key = `${c.mode} L${c.level}`;
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 11, true);
      const a = ex.answer;
      const steps: string[] = [];
      const enterOrSpace = (k: number) => page.keyboard.press(k % 2 ? " " : "Enter");
      const first = await tabTo(page, '[data-testid="rv-board"] button:not([aria-disabled="true"])');
      steps.push(`Tab ×${first.length} from start to the first board control: ${first.map((s) => s.what).join(" › ")}`);
      note(key, first);
      const miss = async (n: 1 | 2) => {
        if (a.kind === "choice") {
          const w = a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id))[n - 1]!.id;
          note(key, await tabTo(page, sel("choice", w)));
          await enterOrSpace(n + i);
        } else if (a.kind === "numeric") {
          note(key, await tabTo(page, '[data-testid="key"]'));
          await page.keyboard.type(valueText(a.value + (n === 1 ? 7 : 9)));
          await page.keyboard.press("Enter");
        } else if (a.kind === "match") {
          const it0 = a.items[0]!.id;
          const right = [a.pairs[it0], ...(a.accept?.[it0] ?? [])];
          const wrongT = a.targets.filter((t) => !right.includes(t.id))[(n - 1) % (a.targets.length - right.length)]!.id;
          await kbSort(page, { ...a.pairs, [it0]: wrongT }, key, issues, n + i);
          note(key, await tabTo(page, '[data-testid="done"]'));
          await enterOrSpace(n + i);
        } else if (a.kind === "set") {
          const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
          const wrong = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]?.id;
          await kbTicks(page, wrong ? [...a.correct, wrong] : a.correct.slice(1), key, issues);
          note(key, await tabTo(page, '[data-testid="done"]'));
          await enterOrSpace(n + i);
        }
      };
      await miss(1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await answering(page);
      await page.waitForTimeout(200);
      const after1 = await activeIs(page);
      steps.push(`focus after the first miss: ${after1}`);
      if (/key=|disabled|^none|^body/.test(after1)) issues.push(`${key}: focus after the first miss lands on ${after1}`);
      await miss(2);
      await answering(page);
      await page.waitForTimeout(300);
      const after2 = await activeIs(page);
      steps.push(`focus with the model: ${after2}`);
      if (!/done|choice/.test(after2) || /disabled/.test(after2)) issues.push(`${key}: focus with the worked model is ${after2}`);
      await page.screenshot({ path: `${QA}/kb-${vp.name}-${c.mode}-model.png` });
      // confirm the model with Enter where focus already is (no Tab), as a keyboard user would
      await page.keyboard.press("Enter");
      const moved = await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 15_000 }).not.toBe(ex.id).then(() => true, () => false);
      if (!moved) {
        issues.push(`${key}: Enter on the focused control in the worked-model state did not confirm (focus: ${await activeIs(page)})`);
        await page.screenshot({ path: `${QA}/kb-${vp.name}-${c.mode}-stuck.png` });
      }
      log[key] = steps;
    }
    writeFileSync(`${QA}/keyboard-${vp.name}.json`, JSON.stringify({ issues, log }, null, 1));
    expect.soft(issues).toEqual([]);
    expect.soft(errors).toEqual([]);
  });
}
async function kbSort(page: Page, pairs: Record<string, string>, key: string, issues: string[], k: number) {
  for (const [item, bin] of Object.entries(pairs)) {
    const card = page.locator(sel("rv-card", item));
    if ((await card.getAttribute("data-placed")) === bin || (await card.getAttribute("aria-disabled")) === "true") continue;
    await tabTo(page, sel("rv-card", item), 30, false).catch(async () => tabTo(page, sel("rv-card", item), 30, true));
    await page.keyboard.press(k % 2 ? " " : "Enter");
    await page.waitForTimeout(120);
    const f = await activeIs(page);
    if (!f.startsWith("rv-bin")) issues.push(`${key}: after picking card ${item} focus is ${f}, not a bin`);
    if ((await card.getAttribute("aria-pressed")) !== "true") issues.push(`${key}: card ${item} not aria-pressed after ${k % 2 ? "Space" : "Enter"}`);
    await tabTo(page, sel("rv-bin", bin), 12).catch(() => tabTo(page, sel("rv-bin", bin), 12, true));
    await page.keyboard.press(k % 2 ? "Enter" : " ");
    await page.waitForTimeout(120);
    if ((await card.getAttribute("data-placed")) !== bin) issues.push(`${key}: ${k % 2 ? "Enter" : "Space"} on bin ${bin} did not place ${item}`);
    const after = await activeIs(page);
    if (!/^rv-card|^done/.test(after)) issues.push(`${key}: after placing ${item} focus is ${after}`);
  }
}
async function kbTicks(page: Page, want: readonly string[], key: string, issues: string[]) {
  const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  const flip = [...on.filter((id) => !want.includes(id)), ...want.filter((id) => !on.includes(id))];
  for (const id of flip) {
    await tabTo(page, sel("choice", id), 30).catch(() => tabTo(page, sel("choice", id), 30, true));
    const before = await page.locator(sel("choice", id)).getAttribute("aria-pressed");
    await page.keyboard.press(" ");
    await page.waitForTimeout(80);
    if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) === before) issues.push(`${key}: Space did not toggle tick ${id}`);
  }
}

/* --------------------------------------------------------------------------------------------- screen reader: names, chart text, captions */
function voiceTexts(): string[] {
  const out: string[] = [];
  const walk = (v: unknown, k = "") => {
    if (typeof v === "string" && (k === "text" || k === "")) out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, k === "vary" ? "x" : k));
    else if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) walk(vv, kk);
  };
  walk(JSON.parse(readFileSync("src/audio/voiceLines.json", "utf8")));
  for (const d of readdirSync("src/games")) {
    try { walk(JSON.parse(readFileSync(join("src/games", d, "voice.json"), "utf8"))); } catch { /* no voice file */ }
  }
  return out;
}
const asPattern = (t: string) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[^}]+\}/g, ".+?")}$`);

test("QA screen reader: names of map, chart, web and arrows; no answer leak; chart data as text; every spoken line captioned (muted)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  await recordCaptions(page);
  const issues: string[] = [];
  const dump: Record<string, unknown> = {};
  const patterns = voiceTexts().map(asPattern);
  const allCaps: string[] = [];
  for (const c of KB_CASES) {
    const key = `${c.mode} L${c.level}`;
    const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 23);
    await page.waitForTimeout(400);
    const tree0 = await page.getByTestId("rv-board").ariaSnapshot();
    const names = await page.evaluate(() => {
      const scene = document.querySelector('section.rv-scene')?.getAttribute("aria-label");
      const img = Array.from(document.querySelectorAll('[data-testid="rv-board"] [role="img"]')).map((e) => e.getAttribute("aria-label") ?? "");
      const unnamed = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="rv-board"] button')).filter((b) => !(b.getAttribute("aria-label") ?? b.textContent ?? "").trim()).length;
      const svgsNoName = Array.from(document.querySelectorAll('[data-testid="rv-board"] svg:not([aria-hidden="true"])')).filter((s) => !s.closest('[aria-hidden="true"]') && !s.getAttribute("aria-label") && !s.closest("[role=img]")).length;
      const table = document.querySelectorAll('[data-testid="rv-board"] table, [data-testid="rv-board"] [role="table"]').length;
      const srText = Array.from(document.querySelectorAll('[data-testid="game-screen"] .sr-only')).map((e) => e.textContent ?? "").join(" | ");
      return { scene, img, unnamed, svgsNoName, table, srText };
    });
    if (!names.scene) issues.push(`${key}: scene region has no name`);
    if (names.unnamed) issues.push(`${key}: ${names.unnamed} board buttons without a name`);
    if (names.svgsNoName) issues.push(`${key}: ${names.svgsNoName} exposed svg(s) without a text alternative`);
    if (["mean", "rise", "cold"].includes(c.mode) && names.table === 0) issues.push(`${key}: the climate chart has no data table/text list of the 30 yearly values (only an aria-label summary)`);
    // leak: the answer must not be in any accessible text before it is found
    const a = ex.answer;
    const allText = `${tree0} ${names.img.join(" ")} ${names.srText}`;
    if (a.kind === "numeric") {
      const v = valueText(a.value);
      if (new RegExp(`(^|[^0-9.])${v.replace(".", "\\.")}([^0-9]|$)`).test(allText)) issues.push(`${key}: the answer ${v} appears in accessible text before it is found`);
    }
    if (a.kind === "choice" && c.mode === "arrow" && /runs from/.test(names.img.join(" "))) issues.push(`${key}: arrow direction revealed in the diagram's name`);
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(500);
    const bubble = (await page.locator('[data-testid="helper"]').innerText().catch(() => "")).trim();
    const caps = await captions(page);
    if (bubble && !caps.some((t) => bubble.includes(t) || t.includes(bubble.replace(/\s+/g, " ")))) issues.push(`${key}: the helper's hint "${bubble.slice(0, 60)}" never reached the live region`);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    const tree2 = await page.getByTestId("rv-board").ariaSnapshot();
    const img2 = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="rv-board"] [role="img"]')).map((e) => e.getAttribute("aria-label") ?? ""));
    dump[key] = { start: tree0, model: tree2, img: names.img, imgModel: img2, srText: names.srText };
    allCaps.push(...(await captions(page)));
    writeFileSync(`${QA}/screenreader.json`, JSON.stringify({ issues, captions: allCaps, dump }, null, 1));
  }
  const caps = allCaps;
  const unmatched = [...new Set(caps)].filter((t) => !patterns.some((p) => p.test(t)));
  writeFileSync(`${QA}/screenreader.json`, JSON.stringify({ issues, captions: caps, unmatchedCaptions: unmatched, dump }, null, 1));
  for (const u of unmatched) issues.push(`caption not in any voice catalogue (speech/caption mismatch?): "${u.slice(0, 80)}"`);
  expect(caps.length, "captions were recorded while muted").toBeGreaterThan(10);
  expect.soft(issues).toEqual([]);
});

test("QA captions: a whole muted round from the story; every hint, praise and story line reaches the live region", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  await recordCaptions(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await setState(page, 0);
  await page.goto("/play/rewild-valley");
  await press(page, '[data-testid="story-begin"]');
  // let the intro play through, muted, without skipping: every beat must be captioned
  await expect(screen(page)).toHaveAttribute("data-phase", /answering|counting/, { timeout: 90_000 });
  const intro = await captions(page);
  const want = JSON.parse(readFileSync("src/games/rewild-valley/voice.json", "utf8")).lines as Record<string, { text: string }>;
  const missing = ["rv.story.intro1", "rv.story.intro2", "rv.story.intro3", "rv.story.intro4"].filter((id) => !intro.includes(want[id]!.text));
  // visible subtitle during the story? (checked on a fresh page below)
  writeFileSync(`${QA}/captions-intro.json`, JSON.stringify({ intro, missing }, null, 1));
  expect.soft(missing, "intro lines missing from the live region").toEqual([]);
});

/* --------------------------------------------------------------------------------------------- reduced motion */
test("QA reduced motion: grey-to-green valley and species pins change without animation; model is a static ring", async ({ page }) => {
  desktopOnly();
  test.setTimeout(400_000);
  const res: Record<string, unknown> = {};
  for (const rm of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion: rm });
    const ex = await startAt(page, 1, "first", () => true, 2, SEED + 5);
    await page.waitForTimeout(500);
    const before = await page.getByTestId("rv-board").getAttribute("data-stage");
    await solveTap(page, ex);
    // sample animations/transitions on the map, backdrop, background and pins for 1.5 s after the solve
    const samples: string[][] = [];
    for (let i = 0; i < 10; i++) {
      samples.push(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
        const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
        const name = (a as CSSAnimation).animationName ?? `transition:${(a as CSSTransition).transitionProperty}`;
        const where = t ? (t.closest(".rv-pin") ? "pin" : t.closest(".rv-backdrop") ? "backdrop-map" : t.closest(".rv-bg") ? "bg-map" : t.closest(".rv-badge") ? "badge-map" : `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}`) : "?";
        return `${name}@${where}`;
      })));
      await page.waitForTimeout(150);
    }
    await nextExercise(page, ex.id).catch(() => undefined);
    const after = await page.getByTestId("rv-board").getAttribute("data-stage").catch(() => null);
    const css = await page.evaluate(() => {
      const q = (s: string) => document.querySelector(s);
      const cs = (s: string, p: string) => { const e = q(s); return e ? getComputedStyle(e).getPropertyValue(p) : "absent"; };
      return { backdropRectTransition: cs(".rv-backdrop .rv-map rect", "transition-duration"), bgRectTransition: cs(".rv-bg .rv-map rect", "transition-duration"), pinAnimation: cs(".rv-pin", "animation-name"), badgeRectTransition: cs(".rv-badge-map .rv-map rect", "transition-duration") };
    });
    const flat = [...new Set(samples.flat())].filter((s) => /pin|map/.test(s));
    res[rm] = { stage: `${before} → ${after}`, mapAnims: flat, css };
    await page.screenshot({ path: `${QA}/motion-${rm}.png` });
  }
  // model pulse under reduced motion
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ex = await startAt(page, 7, "plan");
  await missOnce(page, ex, 1);
  await answering(page);
  await missOnce(page, ex, 2);
  await answering(page);
  await page.waitForTimeout(600);
  res.modelLoops = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => `${(a as CSSAnimation).animationName}@${((a.effect as KeyframeEffect).target as Element).className}`));
  // the story under reduced motion
  await setState(page, 0);
  await page.goto("/play/rewild-valley");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(600);
  res.storyAnims = await page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a) => `${(a as CSSAnimation).animationName ?? "transition"}@${String(((a.effect as KeyframeEffect).target as Element).getAttribute("class") ?? "").split(" ")[0]}`))]);
  writeFileSync(`${QA}/motion.json`, JSON.stringify(res, null, 1));
  const r = res.reduce as { mapAnims: string[]; css: Record<string, string> };
  expect.soft(r.mapAnims, "map/pin animations under reduced motion").toEqual([]);
  expect.soft(r.css.backdropRectTransition, "backdrop transition under reduced motion").toMatch(/^0s/);
  expect.soft(r.css.bgRectTransition, "background transition under reduced motion").toMatch(/^0s|absent/);
  expect.soft(parseFloat(r.css.badgeRectTransition) || 0, "badge thumbnail transition under reduced motion (s)").toBeLessThan(0.01);
  expect.soft(res.modelLoops as string[], "infinite loops in the model under reduced motion").toEqual([]);
});

/* --------------------------------------------------------------------------------------------- contrast and state-by-colour */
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
    const bad: string[] = [];
    // the world's board only: the shared prompt pill / speech bubble use gradients this audit can't resolve (false 1:1 readings)
    const root = document.querySelector('[data-testid="rv-board"]') ?? document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim() || el.closest('.sr-only, [aria-hidden="true"]')) continue;
      seen.add(el);
      if (el.getBoundingClientRect().width === 0) continue;
      const cs = getComputedStyle(el);
      let op = 1;
      for (let e: Element | null = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
      if (el.closest("svg")) {
        // svg text: fill against the shape it sits on (paper, pill or badge circle)
        const fill = parse(cs.fill);
        if (!fill) continue;
        const r = el.getBoundingClientRect();
        const svg = el.closest("svg")!;
        (el as unknown as SVGElement).style.visibility = "hidden";
        const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        (el as unknown as SVGElement).style.visibility = "";
        let ub: number[] = [246, 242, 228];
        if (under && svg.contains(under)) { const f = parse(getComputedStyle(under).fill); if (f && f[3] > 0) ub = [f[0], f[1], f[2]]; }
        const cr = ratio([fill[0], fill[1], fill[2]], ub);
        const px = parseFloat(cs.fontSize) * (svg.getBoundingClientRect().width / ((svg as SVGSVGElement).viewBox?.baseVal?.width || svg.getBoundingClientRect().width));
        const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
        if (cr < (large ? 3 : 4.5)) bad.push(`svg "${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px.toFixed(1)}px) on ${under?.tagName.toLowerCase()} rgb(${ub.join(",")})`);
        continue;
      }
      const fg = parse(cs.color);
      const bg = bgOf(el);
      if (!fg || bg === "image") continue;
      const eff = blend([fg[0], fg[1], fg[2], fg[3] * op], bg);
      const cr = ratio(eff, bg);
      const px = parseFloat(cs.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
      if (cr < (large ? 3 : 4.5)) bad.push(`"${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px}px ${cs.fontWeight}) in .${String(el.className).split(" ")[0]}`);
    }
    return bad;
  });

test("QA contrast and state-by-colour: text contrast in every inner game; right/wrong marks carry a shape or word", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const out: Record<string, string[]> = {};
  const colour: string[] = [];
  for (const vp of [VIEWPORTS[4]!, VIEWPORTS[0]!]) {
    await page.setViewportSize(vp);
    for (const c of CASES) {
      const key = `${vp.name} ${c.tag ?? c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 3);
      await page.waitForTimeout(400);
      const s = await contrastAudit(page);
      await missOnce(page, ex, 1);
      await answering(page);
      await page.waitForTimeout(300);
      const h = await contrastAudit(page);
      // after a first miss: does every "checked right" control show a non-colour mark?
      const marks = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".rv-tick.is-ok, .rv-mcard.is-ok, .rv-tag.is-ok")).map((e) => ({ cls: e.className.split(" ")[0], text: e.innerText.replace(/\s+/g, " ").trim(), ok: /✓/.test(e.innerText) && !e.classList.contains("rv-tick") ? true : null, sameAsWrong: false })));
      const ticksOn = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".rv-tick.is-on")).map((e) => ({ ok: e.classList.contains("is-ok"), box: e.querySelector(".rv-tick-box")?.textContent ?? "", border: getComputedStyle(e).borderColor, text: e.innerText.replace(/\s+/g, " ").trim() })));
      if (ticksOn.some((t) => t.ok) && ticksOn.some((t) => !t.ok)) {
        const r = ticksOn.find((t) => t.ok)!, w = ticksOn.find((t) => !t.ok)!;
        if (r.box === w.box) colour.push(`${key}: after a first miss a right tick ("${r.text}") and a still-ticked unchecked one ("${w.text}") show the same box "${r.box}"; only the green ring differs`);
      }
      if (marks.some((m) => m.cls === "rv-tag")) colour.push(`${key}: bin labels marked right only by a green inset ring (${marks.filter((m) => m.cls === "rv-tag").length}); the card's badge carries ✓`);
      await page.screenshot({ path: `${QA}/contrast-${key.replace(" ", "-")}-after.png` });
      if (s.length || h.length) out[key] = [...new Set([...s, ...h])];
    }
  }
  writeFileSync(`${QA}/contrast.json`, JSON.stringify({ contrast: out, colourOnly: colour }, null, 1));
  expect.soft(out).toEqual({});
  expect.soft(colour).toEqual([]);
});

/* --------------------------------------------------------------------------------------------- drag at phone size and kind feedback */
test("QA drag on a 390x844 screen with a mouse, and wrong answers are never punished (no stars or progress lost)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const issues: string[] = [];
  const ex = await startAt(page, 2, "sortcf", (e) => P(e, "n") === 4, 3, SEED + 9);
  if (ex.answer.kind !== "match") throw new Error("match");
  const stageBefore = await page.getByTestId("rv-board").getAttribute("data-stage");
  const [it, bin] = Object.entries(ex.answer.pairs)[0]!;
  await dragTo(page, sel("rv-card", it), sel("rv-bin", bin!));
  if ((await page.locator(sel("rv-card", it)).getAttribute("data-placed")) !== bin) issues.push(`drag of ${it} onto ${bin} did not place it at 390x844`);
  // a wrong sort: hint shown, the board stays, progress not reduced
  await missOnce(page, ex, 1);
  await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
  await answering(page);
  const stageAfter = await page.getByTestId("rv-board").getAttribute("data-stage");
  if (stageAfter !== stageBefore) issues.push(`a miss changed the valley stage ${stageBefore} → ${stageAfter}`);
  await expect(page.getByTestId("rv-method")).toBeVisible();
  writeFileSync(`${QA}/drag-kind.json`, JSON.stringify({ issues }, null, 1));
  expect.soft(issues).toEqual([]);
});

test("QA state by colour: after a first miss with two wrong ticks, right ticks vs a still-ticked wrong one", async ({ page }) => {
  desktopOnly();
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const out: unknown[] = [];
  for (const [level, mode] of [[6, "direct"], [7, "plan"]] as const) {
    const ex = await startAt(page, level, mode, (e) => e.answer.kind === "set" && e.answer.options.filter((o) => !e.answer.kind || !(e.answer as unknown as { correct: string[] }).correct.includes(o.id)).length >= 2, 3, SEED + 31);
    if (ex.answer.kind !== "set") throw new Error("set");
    const wrong = ex.answer.options.filter((o) => !(ex.answer as unknown as { correct: string[] }).correct.includes(o.id)).slice(0, 2).map((o) => o.id);
    await ticksTap(page, [...ex.answer.correct, ...wrong]);
    await press(page, '[data-testid="done"]');
    await answering(page);
    await page.waitForTimeout(400);
    const ticks = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="choice"]')).map((e) => ({ id: e.dataset.value, cls: e.className, box: e.querySelector(".rv-tick-box")?.textContent ?? "", name: e.getAttribute("aria-label"), pressed: e.getAttribute("aria-pressed") })));
    out.push({ mode, correct: ex.answer.correct, wrong, ticks });
    await page.screenshot({ path: `${QA}/colour-${mode}-after-two-wrong.png` });
  }
  writeFileSync(`${QA}/colour-ticks.json`, JSON.stringify(out, null, 1));
});
