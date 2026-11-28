import { appendFileSync, mkdirSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { wonderFair } from "../src/games/wonder-fair/definition";
import { BAND, formOf, type Form } from "../src/games/wonder-fair/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA probe for Dabble's Wonder Fair (2026-11-27). Synthetic state only, always muted.
 * Complements e2e/wonder-fair.spec.ts with: every button in the game screen (not only board controls) checked at its
 * centre AND four inner points; the "test plays out" state after a first-try right answer (also while Rumble's
 * explainer is up); picture labels not drawn over their art, not cut, ≥12 px; no inner scrolling; Tab-only
 * completion with a visible focus ring and no inert Tab stops (also in the worked model); live regions mounted at the
 * start; looping animations under reduced motion; console errors. Findings are appended to findings.jsonl.
 */
const REVIEW = reviewDir("wonder-fair-qa");
mkdirSync(REVIEW, { recursive: true });
const LOG = `${REVIEW}/findings.jsonl`;
const log = (o: Record<string, unknown>) => appendFileSync(LOG, `${JSON.stringify(o)}\n`);
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
const SEED = 4242;
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 25_000 }).catch(() => undefined);

const three = (e: Exercise) => e.answer.kind !== "choice" || e.answer.options.length >= 3;
async function startAt(page: Page, level: number, form: Form, pick: (e: Exercise) => boolean = three): Promise<Exercise> {
  let ex: Exercise | undefined;
  let s = SEED;
  let round = buildRound(wonderFair, { level, seed: s });
  for (; s < SEED + 40; s++) {
    round = buildRound(wonderFair, { level, seed: s });
    ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
    if (ex) break;
  }
  if (!ex && pick !== three) throw new Error(`no ${form} at level ${level}`);
  if (!ex) return startAt(page, level, form, () => true);
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-6-8", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "wonder-fair": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round: { v: 1, gameId: "wonder-fair", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s } });
  await page.goto("/play/wonder-fair");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  return ex;
}

/** Solve by tap (sorting by tap-tap). */
async function solveTap(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "sequence") { for (const id of a.order) await press(page, sel("piece", id)); return press(page, '[data-testid="done"]'); }
  if (a.kind === "match") { for (const it of a.items) { await press(page, sel("card", it.id)); await press(page, sel("bin", a.pairs[it.id]!)); } return press(page, '[data-testid="done"]'); }
  if (a.kind === "set") { for (const id of a.correct) await press(page, sel("choice", id)); return press(page, '[data-testid="done"]'); }
  if (a.kind !== "choice") throw new Error("kind");
  return press(page, sel("choice", a.correct));
}
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "sequence") {
    for (const id of [...a.order].reverse()) if ((await page.locator(sel("piece", id)).count()) > 0) await press(page, sel("piece", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("card", it.id)).count()) === 0) continue;
      await press(page, sel("card", it.id));
      await press(page, sel("bin", a.targets.find((t) => t.id !== a.pairs[it.id])!.id));
    }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    await press(page, sel("choice", a.options.filter((o) => !a.correct.includes(o.id))[n - 1]!.id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("kind");
  return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}

/** Everything a child must see or press, measured in the page. Returns a list of problems. */
async function audit(page: Page): Promise<{ bad: string[]; small: string[]; names: string[]; live: number }> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const small: string[] = [];
    const desc = (e: Element) => `${e.tagName.toLowerCase()}.${String(e.getAttribute("class") ?? "").split(" ")[0]}`;
    const root = document.querySelector('[data-testid="game-screen"]');
    if (!root) return { bad: ["no game screen"], small, names: [], live: 0 };
    // 1. buttons: on screen, not clipped, ≥44 (note <64), uncovered at centre and at 4 inner points (25%/75%)
    for (const e of Array.from(root.querySelectorAll<HTMLElement>("button"))) {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      if ((r.width === 0 && r.height === 0) || cs.visibility === "hidden" || cs.display === "none") continue;
      const name = `${e.dataset.testid ?? desc(e)}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
      const m = Math.min(r.width, r.height);
      if (m < 43.5) bad.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)} < 44`);
      else if (m < 63.5) small.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)}`);
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { bad.push(`${name}: off screen x ${Math.round(r.left)}–${Math.round(r.right)}/${innerWidth} y ${Math.round(r.top)}–${Math.round(r.bottom)}/${innerHeight}`); continue; }
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
        const pcs = getComputedStyle(p);
        if (pcs.overflowX === "visible" && pcs.overflowY === "visible") continue;
        const pr = p.getBoundingClientRect();
        if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1 || r.left < pr.left - 1 || r.right > pr.right + 1) { bad.push(`${name}: clipped by ${desc(p)}`); break; }
      }
      const pts: [number, number, string][] = [[0.5, 0.5, "centre"], [0.25, 0.25, "top-left"], [0.75, 0.25, "top-right"], [0.25, 0.75, "bottom-left"], [0.75, 0.75, "bottom-right"]];
      for (const [fx, fy, where] of pts) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !(hit === e || e.contains(hit))) { bad.push(`${name}: ${where} covered by ${hit ? desc(hit) : "nothing"}`); break; }
      }
    }
    // 2. labels on picture cards / boxes / chips: not over the drawn art, not cut, not tiny, no mid-word break
    const labelSel = ".wf-card-text, .wf-bin-word, .wf-chip-word, .wf-ready-word, .wf-awning-word";
    for (const t of Array.from(root.querySelectorAll<HTMLElement>(labelSel))) {
      const tr = t.getBoundingClientRect();
      if (tr.width === 0 || getComputedStyle(t).display === "none") continue;
      const fs = parseFloat(getComputedStyle(t).fontSize);
      const txt = (t.textContent ?? "").trim();
      if (fs < 12) bad.push(`label "${txt}" ${fs.toFixed(1)} px font`);
      const host = t.closest("button, .wf-awning") as HTMLElement | null;
      if (host) {
        const hr = host.getBoundingClientRect();
        if (tr.left < hr.left - 1 || tr.right > hr.right + 1 || tr.top < hr.top - 1 || tr.bottom > hr.bottom + 1) bad.push(`label "${txt}" runs outside its ${host.dataset.testid ?? desc(host)} (${Math.round(tr.width)} px in ${Math.round(hr.width)} px)`);
        // drawn art of the host (svgs other than inside the label): the label's box must not overlap painted art
        for (const svg of Array.from(host.querySelectorAll<SVGSVGElement>("svg"))) {
          if (t.contains(svg)) continue;
          const g = svg as unknown as SVGGraphicsElement;
          let bb: DOMRect;
          try { bb = g.getBBox(); } catch { continue; }
          const ctm = g.getScreenCTM();
          if (!ctm || bb.width === 0) continue;
          const p1 = new DOMPoint(bb.x, bb.y).matrixTransform(ctm);
          const p2 = new DOMPoint(bb.x + bb.width, bb.y + bb.height).matrixTransform(ctm);
          const ar = { l: Math.min(p1.x, p2.x), r: Math.max(p1.x, p2.x), t: Math.min(p1.y, p2.y), b: Math.max(p1.y, p2.y) };
          const ox = Math.min(ar.r, tr.right) - Math.max(ar.l, tr.left);
          const oy = Math.min(ar.b, tr.bottom) - Math.max(ar.t, tr.top);
          if (ox > 3 && oy > 3) bad.push(`label "${txt}" over its picture by ${Math.round(oy)} px (${host.dataset.testid ?? desc(host)}${host.dataset.value ? `[${host.dataset.value}]` : ""})`);
        }
      }
      // a word split over two lines
      const range = document.createRange();
      for (const node of Array.from(t.childNodes)) {
        if (node.nodeType !== 3) continue;
        const s = node.textContent ?? "";
        let i = 0;
        for (const w of s.split(/(\s+)/)) {
          if (w.trim()) { range.setStart(node, i); range.setEnd(node, i + w.length); const lines = new Set(Array.from(range.getClientRects()).map((q) => Math.round(q.top))); if (lines.size > 1) bad.push(`label "${txt}": word "${w}" broken across lines`); }
          i += w.length;
        }
      }
    }
    // 3. svg text in the play area: ≥12 px rendered
    for (const t of Array.from(root.querySelectorAll<SVGTextElement>(".board svg text"))) {
      const h = t.getBoundingClientRect().height;
      if (h > 0 && h < 12) bad.push(`svg text "${t.textContent}" ${h.toFixed(1)} px tall`);
    }
    // 4. no inner scrolling, no page scrolling
    for (const e of Array.from(root.querySelectorAll<HTMLElement>("*"))) {
      const cs = getComputedStyle(e);
      if ((cs.overflowY === "auto" || cs.overflowY === "scroll") && e.scrollHeight > e.clientHeight + 1) bad.push(`scrolls: ${desc(e)}`);
      if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && e.scrollWidth > e.clientWidth + 1) bad.push(`scrolls x: ${desc(e)}`);
    }
    if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1) bad.push(`page scrolls ${document.documentElement.scrollWidth}×${document.documentElement.scrollHeight}`);
    // 5. the prompt and helper bubble are visible and inside the screen
    for (const s of ['[data-testid="prompt"]', ".helper-bubble", ".wf-awning"]) {
      const e = document.querySelector<HTMLElement>(s);
      if (!e) continue;
      const r = e.getBoundingClientRect();
      if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)) bad.push(`${s} off screen`);
    }
    // 6. a helper bubble / helper character covering board content (tested result, scene, cards)
    const helper = document.querySelector<HTMLElement>('[data-testid="helper"]');
    if (helper) {
      const hr = helper.getBoundingClientRect();
      for (const c of Array.from(root.querySelectorAll<HTMLElement>(".wf-scene, .wf-test, .wf-rack, .wf-theatre"))) {
        const cr = c.getBoundingClientRect();
        const ox = Math.min(cr.right, hr.right) - Math.max(cr.left, hr.left);
        const oy = Math.min(cr.bottom, hr.bottom) - Math.max(cr.top, hr.top);
        if (ox > 8 && oy > 8 && getComputedStyle(helper).position === "fixed") bad.push(`helper overlaps ${desc(c)} by ${Math.round(ox)}×${Math.round(oy)}`);
      }
    }
    const names = Array.from(root.querySelectorAll<HTMLElement>(".board button, .tray button")).map((b) => `${b.dataset.testid}${b.dataset.value ? `[${b.dataset.value}]` : ""} tab=${b.tabIndex} dis=${b.getAttribute("aria-disabled")}: ${b.getAttribute("aria-label")}`);
    const live = root.querySelectorAll('.board [aria-live]').length + document.querySelectorAll('[data-testid="live-caption"]').length;
    return { bad, small, names, live };
  });
}

async function check(page: Page, tag: string, shot: string) {
  await page.screenshot({ path: `${REVIEW}/${shot}.png` });
  const r = await audit(page);
  log({ tag, bad: r.bad, small: r.small, live: r.live, names: tag.includes("start") ? r.names : undefined });
  expect.soft(r.bad, `${tag}`).toEqual([]);
  return r;
}

const CASES: { level: number; form: Form }[] = [
  { level: 3, form: "ramp" }, { level: 6, form: "needs" }, { level: 5, form: "vibrate" }, { level: 1, form: "source" }, { level: 7, form: "pitch" },
  { level: 8, form: "chimes" }, { level: 2, form: "shadow" }, { level: 4, form: "side" }, { level: 8, form: "screens" }, { level: 7, form: "undo" },
  { level: 8, form: "sort" }, { level: 7, form: "refreeze" }, { level: 5, form: "magnet" }, { level: 8, form: "fishing" }, { level: 5, form: "ticket" },
];

test.describe.configure({ mode: "parallel" });

for (const vp of VIEWPORTS) {
  test(`QA ${vp.name}: start (with explainer), test plays out, first-miss helper, worked model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_500_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    for (const c of CASES) await runCase(c).catch((e: Error) => { log({ tag: `${vp.name} L${c.level} ${c.form} HARD FAIL`, bad: [e.message.slice(0, 400)] }); expect.soft(e.message, `${vp.name} ${c.form}`).toBe(""); });
    async function runCase(c: { level: number; form: Form }) {
      const t = `${vp.name} L${c.level} ${c.form}`;
      const f = `${vp.name}-${c.form}-l${c.level}`;
      // A. start (Rumble explains the new stall) → right first time → the test plays out
      let ex = await startAt(page, c.level, c.form);
      await page.waitForTimeout(700);
      const a = await check(page, `${t} start`, `${f}-a-start`);
      expect.soft(a.live, `${t} live regions mounted at start`).toBeGreaterThanOrEqual(2);
      await solveTap(page, ex);
      await page.waitForTimeout(1300);
      await check(page, `${t} tested`, `${f}-b-tested`);
      // B. first miss → helper; second miss → worked model → press it
      ex = await startAt(page, c.level, c.form);
      await helperGone(page);
      await answering(page);
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(800);
      await check(page, `${t} helper`, `${f}-c-helper`);
      await helperGone(page);
      await answering(page);
      if (ex.answer.kind === "choice" && ex.answer.options.length === 2) return;
      await missOnce(page, ex, 2);
      await answering(page);
      await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(800);
      await check(page, `${t} model`, `${f}-d-model`);
      if (ex.answer.kind === "choice") await press(page, '[data-testid="choice"].is-model');
      else await press(page, '[data-testid="done"]');
      await page.waitForTimeout(1300);
      await page.screenshot({ path: `${REVIEW}/${f}-e-after-model.png` });
    }
    log({ tag: `${vp.name} console errors`, bad: errors });
    expect.soft(errors).toEqual([]);
  });
}

/* ---------------- keyboard only (Tab / Enter, never .focus()) ---------------- */
async function focusInfo(page: Page) {
  return page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    if (!a || a === document.body) return { id: "body", dis: null, ring: false, out: false, inView: true };
    const cs = getComputedStyle(a);
    const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || /rgb/.test(cs.boxShadow);
    const r = a.getBoundingClientRect();
    // the ring must not be clipped by an overflow ancestor (outline extends ~8 px)
    let clipped = false;
    for (let p = a.parentElement; p && p !== document.body; p = p.parentElement) {
      const pcs = getComputedStyle(p);
      if (pcs.overflowX === "visible" && pcs.overflowY === "visible") continue;
      const pr = p.getBoundingClientRect();
      if (r.top - 6 < pr.top || r.bottom + 6 > pr.bottom || r.left - 6 < pr.left || r.right + 6 > pr.right) { clipped = true; break; }
    }
    return {
      id: `${a.dataset.testid ?? a.className}${a.dataset.value ? `[${a.dataset.value}]` : ""}`,
      dis: a.getAttribute("aria-disabled"),
      ring,
      clipped,
      out: a.classList.contains("is-out"),
      model: a.classList.contains("is-model"),
      inView: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1,
    };
  });
}
/** Tab until `selector` has focus; records every stop. */
async function tabTo(page: Page, selector: string, stops: Awaited<ReturnType<typeof focusInfo>>[], max = 30): Promise<boolean> {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const fi = await focusInfo(page);
    stops.push(fi);
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return true;
  }
  return false;
}
/** A full Tab cycle from the body, listing inert (aria-disabled) and ring-less stops inside the board/tray. */
async function tabCycle(page: Page, tag: string) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const stops: Awaited<ReturnType<typeof focusInfo>>[] = [];
  for (let i = 0; i < 24; i++) { await page.keyboard.press("Tab"); stops.push(await focusInfo(page)); }
  const inert = [...new Set(stops.filter((s) => s.dis === "true").map((s) => s.id))];
  const noRing = [...new Set(stops.filter((s) => s.id !== "body" && !s.ring).map((s) => s.id))];
  const clipped = [...new Set(stops.filter((s) => s.clipped).map((s) => s.id))];
  log({ tag: `${tag} tab cycle`, inert, noRing, clipped, order: [...new Set(stops.map((s) => s.id))] });
  expect.soft(inert, `${tag}: inert Tab stops`).toEqual([]);
  expect.soft(noRing, `${tag}: Tab stops without a visible focus ring`).toEqual([]);
}
async function kbSolve(page: Page, ex: Exercise, tag: string) {
  const stops: Awaited<ReturnType<typeof focusInfo>>[] = [];
  const go = async (s: string) => { expect.soft(await tabTo(page, s, stops), `${tag}: reach ${s} by Tab`).toBe(true); await page.keyboard.press("Enter"); await page.waitForTimeout(150); };
  const a = ex.answer;
  if (a.kind === "sequence") { for (const id of a.order) await go(sel("piece", id)); await go('[data-testid="done"]'); }
  else if (a.kind === "match") {
    for (const it of a.items) {
      await go(sel("card", it.id));
      // Enter on a card moves focus to the first box: Enter there if it is the one, else Tab on
      if (await page.evaluate((s) => !!document.activeElement?.matches(s), sel("bin", a.pairs[it.id]!))) { await page.keyboard.press("Enter"); await page.waitForTimeout(150); }
      else await go(sel("bin", a.pairs[it.id]!));
    }
    await go('[data-testid="done"]');
  } else if (a.kind === "set") { for (const id of a.correct) await go(sel("choice", id)); await go('[data-testid="done"]'); }
  else if (a.kind === "choice") await go(sel("choice", a.correct));
  return stops;
}
async function kbMiss(page: Page, ex: Exercise, n: 1 | 2, tag: string) {
  const stops: Awaited<ReturnType<typeof focusInfo>>[] = [];
  const go = async (s: string) => { if (await tabTo(page, s, stops)) { await page.keyboard.press("Enter"); await page.waitForTimeout(150); return true; } return false; };
  const a = ex.answer;
  if (a.kind === "choice") return go(sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
  if (a.kind === "set") { await go(sel("choice", a.options.filter((o) => !a.correct.includes(o.id))[n - 1]!.id)); return go('[data-testid="done"]'); }
  if (a.kind === "sequence") { for (const id of [...a.order].reverse()) if ((await page.locator(sel("piece", id)).count()) > 0) await go(sel("piece", id)); return go('[data-testid="done"]'); }
  if (a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("card", it.id)).count()) === 0) continue;
      await go(sel("card", it.id));
      const wrongBin = sel("bin", a.targets.find((t) => t.id !== a.pairs[it.id])!.id);
      if (await page.evaluate((s) => !!document.activeElement?.matches(s), wrongBin)) { await page.keyboard.press("Enter"); await page.waitForTimeout(150); } else await go(wrongBin);
    }
    return go('[data-testid="done"]');
  }
  void tag;
  return false;
}

const KB: { level: number; form: Form }[] = [
  { level: 3, form: "ramp" }, { level: 5, form: "magnet" }, { level: 4, form: "side" }, { level: 8, form: "chimes" }, { level: 8, form: "screens" },
  { level: 8, form: "sort" }, { level: 8, form: "fishing" }, { level: 5, form: "ticket" }, { level: 7, form: "pitch" }, { level: 7, form: "undo" },
];
for (const vp of [VIEWPORTS[4]!, VIEWPORTS[2]!]) {
  test(`QA keyboard only ${vp.name}: Tab/Enter completion, focus ring, focus after a miss, Enter in the model, no inert stops`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    for (const c of KB) await runKb(c).catch((e: Error) => { log({ tag: `kb ${vp.name} L${c.level} ${c.form} HARD FAIL`, bad: [e.message.slice(0, 400)] }); expect.soft(e.message, `kb ${vp.name} ${c.form}`).toBe(""); });
    async function runKb(c: { level: number; form: Form }) {
      const tag = `kb ${vp.name} L${c.level} ${c.form}`;
      // right first time, Tab/Enter only
      let ex = await startAt(page, c.level, c.form);
      await helperGone(page);
      await answering(page);
      await tabCycle(page, `${tag} start`);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const stops = await kbSolve(page, ex, tag);
      const noRing = [...new Set(stops.filter((s) => s.id !== "body" && !s.ring).map((s) => s.id))];
      const inert = [...new Set(stops.filter((s) => s.dis === "true").map((s) => s.id))];
      log({ tag: `${tag} solve`, noRing, inert, offscreen: stops.filter((s) => !s.inView).map((s) => s.id) });
      await expect.poll(async () => ((await screen(page).count()) === 0 ? "gone" : await screen(page).getAttribute("data-exercise")), { timeout: 45_000, message: `${tag}: solved by keyboard` }).not.toBe(ex.id);
      // miss, miss, Enter in the model
      ex = await startAt(page, c.level, c.form);
      await helperGone(page);
      await answering(page);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await kbMiss(page, ex, 1, tag);
      await answering(page);
      await page.waitForTimeout(400);
      const after1 = await focusInfo(page);
      await helperGone(page);
      await answering(page);
      const after1b = await focusInfo(page);
      log({ tag: `${tag} focus after miss 1`, during: after1, afterHelper: after1b });
      expect.soft(after1b.id !== "body" && after1b.dis !== "true" && !after1b.out, `${tag}: focus after miss 1 on an enabled control (got ${JSON.stringify(after1b)})`).toBe(true);
      if (ex.answer.kind === "choice" && ex.answer.options.length === 2) return;
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await kbMiss(page, ex, 2, tag);
      await answering(page);
      await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(500);
      const m = await focusInfo(page);
      log({ tag: `${tag} focus in model`, m });
      await page.screenshot({ path: `${REVIEW}/kb-${vp.name}-${c.form}-model-focus.png` });
      expect.soft(m.model, `${tag}: focus on the glowing control in the model (got ${JSON.stringify(m)})`).toBe(true);
      await tabCycle(page, `${tag} model`);
      // Enter on the glowing control (Tab to it if focus is elsewhere)
      const target = ex.answer.kind === "choice" ? '[data-testid="choice"].is-model' : '[data-testid="done"]';
      if (!(await page.evaluate((s) => !!document.activeElement?.matches(s), target))) await tabTo(page, target, [], 30);
      await page.keyboard.press("Enter");
      await expect.poll(async () => ((await screen(page).count()) === 0 ? "gone" : await screen(page).getAttribute("data-exercise")), { timeout: 45_000, message: `${tag}: Enter in the model` }).not.toBe(ex.id);
    }
    expect.soft(errors).toEqual([]);
  });
}

/* ---------------- reduced motion: the test outcome still shows; nothing loops ---------------- */
test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("QA reduced motion: results drawn, no infinite animations on the board", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "one project");
    test.setTimeout(900_000);
    const RM: { level: number; form: Form }[] = [{ level: 3, form: "ramp" }, { level: 7, form: "pitch" }, { level: 5, form: "vibrate" }, { level: 2, form: "shadow" }, { level: 4, form: "side" }, { level: 7, form: "refreeze" }, { level: 5, form: "magnet" }, { level: 8, form: "fishing" }, { level: 5, form: "ticket" }, { level: 8, form: "chimes" }];
    for (const c of RM) {
      const tag = `rm L${c.level} ${c.form}`;
      const ex = await startAt(page, c.level, c.form);
      await helperGone(page);
      await answering(page);
      const loops0 = await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity && a.playState === "running").map((a) => `${((a.effect as KeyframeEffect).target as Element | null)?.getAttribute("class") ?? "?"} ${(a as CSSAnimation).animationName ?? ""}`));
      await page.screenshot({ path: `${REVIEW}/rm-${c.form}-a-start.png` });
      if (ex.answer.kind === "choice" && ex.answer.options.length >= 3) {
        await missOnce(page, ex, 1);
        await helperGone(page);
        await answering(page);
        await missOnce(page, ex, 2);
        await answering(page);
        await page.waitForTimeout(600);
        const loopsM = await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity && a.playState === "running").map((a) => `${((a.effect as KeyframeEffect).target as Element | null)?.getAttribute("class") ?? "?"} ${(a as CSSAnimation).animationName ?? ""}`));
        await page.screenshot({ path: `${REVIEW}/rm-${c.form}-b-model.png` });
        log({ tag: `${tag} loops`, start: loops0, model: loopsM });
        await press(page, '[data-testid="choice"].is-model');
      } else {
        log({ tag: `${tag} loops`, start: loops0 });
        await solveTap(page, ex);
      }
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${REVIEW}/rm-${c.form}-c-tested.png` });
      const vis = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".wf-appear, .wf-notes, .wf-fish-magnet")).map((e) => getComputedStyle(e).opacity));
      log({ tag: `${tag} result opacity`, vis });
      expect.soft(vis.every((o) => o === "1"), `${tag}: result fully drawn`).toBe(true);
    }
  });
});

/* ---------------- targeted repros ---------------- */
test("QA repro: Shadow side at 1280×800, keyboard miss keeps focus on a live wall", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(400_000);
  for (let rep = 0; rep < 3; rep++) {
    const ex = await startAt(page, 4, "side", () => true);
    if (ex.answer.kind !== "choice") throw new Error("choice");
    await helperGone(page);
    await answering(page);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const wrong = sel("choice", ex.answer.options.find((o) => o.id !== (ex.answer as { correct: string }).correct)!.id);
    expect(await tabTo(page, wrong, [])).toBe(true);
    await page.keyboard.press("Enter");
    const trail: string[] = [];
    for (let i = 0; i < 16; i++) {
      await page.waitForTimeout(250);
      trail.push(await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return `${document.querySelector('[data-testid="game-screen"]')?.getAttribute("data-phase")}:${a?.dataset.testid ?? a?.tagName}${a?.dataset.value ? `[${a.dataset.value}]` : ""}${a?.classList.contains("is-out") ? "(out)" : ""}${document.documentElement.classList.contains("wf-kbd") ? "" : " (no wf-kbd)"}`; }));
    }
    log({ tag: `repro side 1280 rep ${rep}`, trail });
    await helperGone(page);
    await answering(page);
    const fi = await focusInfo(page);
    expect.soft(fi.id !== "body" && !fi.out, `side rep ${rep}: focus after a keyboard miss (got ${JSON.stringify(fi)})`).toBe(true);
  }
});

test("QA repro: material / thing / chime pictures fit inside their cards (no art drawn past the card edge)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(400_000);
  for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!, VIEWPORTS[3]!]) {
    await page.setViewportSize(vp);
    for (const c of [{ level: 8, form: "screens" as Form }, { level: 8, form: "fishing" as Form }, { level: 8, form: "chimes" as Form }]) {
      await startAt(page, c.level, c.form);
      await page.waitForTimeout(1200);
      const spill = await page.evaluate(() => {
        const out: string[] = [];
        for (const b of Array.from(document.querySelectorAll<HTMLElement>('.board [data-testid="card"], .board [data-testid="choice"], .board [data-testid="piece"]'))) {
          const br = b.getBoundingClientRect();
          const svg = b.querySelector("svg");
          if (!svg) continue;
          const sr = svg.getBoundingClientRect();
          if (sr.bottom > br.bottom + 2 || sr.top < br.top - 2) out.push(`${b.dataset.testid}[${b.dataset.value}] svg ${Math.round(sr.width)}×${Math.round(sr.height)} in card ${Math.round(br.width)}×${Math.round(br.height)} (pic box ${Math.round(svg.parentElement!.getBoundingClientRect().height)} px tall)`);
        }
        return out;
      });
      log({ tag: `repro spill ${vp.name} ${c.form}`, bad: spill });
      expect.soft(spill, `${vp.name} ${c.form}: art inside its card`).toEqual([]);
    }
  }
});
