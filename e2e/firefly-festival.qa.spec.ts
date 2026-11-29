import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { fireflyFestival } from "../src/games/firefly-festival/definition";
import { BAND, type Form, formOf, givenDance, ruleOf, scriptsOf, solutionDance } from "../src/games/firefly-festival/generator";
import { COUNT_MIN, condId } from "../src/games/firefly-festival/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA probe for Toggle's Firefly Festival (2026-11-29). Synthetic state only, always muted.
 * Adds what e2e/firefly-festival.spec.ts does not check: the "program runs" and celebrate states, rendered text size
 * (≥13 px) and text spilling out of its box, contrast on the night-sky palette, keyboard-only play from real Tab presses
 * (no programmatic focus) with visible focus and no inert Tab stops, focus after a keyboard miss, screen-reader names
 * and live regions, and reduced motion. Desktop project only (viewports set explicitly).
 */
const REVIEW = reviewDir("firefly-festival-qa");
mkdirSync(REVIEW, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
const SEED = 7311;
const RUN_FORMS: Form[] = ["count", "build", "fix", "wire", "rules"];
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-9-11", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "firefly-festival": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 25_000 }).catch(() => undefined);
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
async function startAt(page: Page, level: number, form: Form, pick: (e: Exercise) => boolean = () => true): Promise<Exercise> {
  let ex: Exercise | undefined;
  let s = SEED;
  let round = buildRound(fireflyFestival, { level, seed: s });
  for (; s < SEED + 80; s++) {
    round = buildRound(fireflyFestival, { level, seed: s });
    ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && pick(e));
    if (ex) break;
  }
  if (!ex) throw new Error(`no ${form} item at level ${level}`);
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "firefly-festival", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/firefly-festival");
  await press(page, '[data-testid="start-game"]');
  // (builder, after review) the item's explanation mounts ~0.5 s after the prompt: wait for it to appear and finish, so a
  // "first miss" here is never answered during it (that case is tested on purpose in "QA first-miss bubble" below)
  await page.getByTestId("helper").waitFor({ state: "visible", timeout: 4000 }).catch(() => undefined);
  await ready(page);
  return ex;
}
async function nextExercise(page: Page, id: string) {
  await expect
    .poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 60_000 })
    .not.toBe(id);
}

// ------------------------------------------------------------------ input drivers
type Act = (page: Page, selector: string) => Promise<unknown>;
interface Stop { id: string; disabled: boolean; ring: boolean; hidden: boolean; covered: boolean; clipped: boolean }
const stopsLog: Stop[] = [];
const tapAct: Act = (page, s) => press(page, s);
/** Real keyboard only: Tab (or Shift+Tab, whichever way the target lies) until the target has focus, then Enter. */
const kbAct: Act = async (page, selector) => {
  const loc = page.locator(selector).first();
  await expect(loc).not.toHaveAttribute("aria-disabled", "true", { timeout: 8000 });
  const back = await loc.evaluate((t) => {
    const a = document.activeElement;
    return !!a && a !== document.body && !!(t.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  for (let i = 0; i < 90; i++) {
    if (await loc.evaluate((t) => document.activeElement === t)) {
      await page.keyboard.press("Enter");
      return page.waitForTimeout(90);
    }
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    stopsLog.push(await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return { id: "body", disabled: false, ring: true, hidden: false, covered: false, clipped: false };
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || (cs.boxShadow !== "none" && cs.boxShadow !== "");
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      let clipped = false;
      const pad = parseFloat(cs.outlineWidth) + Math.max(0, parseFloat(cs.outlineOffset) || 0);
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
        const ps = getComputedStyle(p);
        if (ps.overflowX === "visible" && ps.overflowY === "visible") continue;
        const pr = p.getBoundingClientRect();
        if (r.top - pad < pr.top - 1 || r.bottom + pad > pr.bottom + 1 || r.left - pad < pr.left - 1 || r.right + pad > pr.right + 1) { clipped = true; break; }
      }
      return {
        id: `${e.dataset.testid ?? `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}`}${e.dataset.value ? `[${e.dataset.value}]` : ""} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 50)}"`,
        disabled: e.getAttribute("aria-disabled") === "true",
        ring,
        hidden: r.width === 0 || r.height === 0 || !!e.closest("[aria-hidden='true']"),
        covered: !hit || !(hit === e || e.contains(hit)),
        clipped,
      };
    }));
  }
  throw new Error(`could not Tab to ${selector}`);
};

async function setCount(page: Page, act: Act, from: number, to: number) {
  for (let c = from; c < to; c++) await act(page, '[data-testid="count-up"]');
  for (let c = from; c > to; c--) await act(page, '[data-testid="count-down"]');
  await expect(page.getByTestId("count")).toHaveText(String(to));
}
/** Builds the answer; for Run forms does NOT press Run (returns true) so the run can be observed. */
async function build(page: Page, act: Act, ex: Exercise): Promise<boolean> {
  const f = formOf(ex);
  const a = ex.answer;
  if (f === "count" || f === "build" || f === "fix") {
    const sol = solutionDance(ex);
    const start = f === "fix" ? givenDance(ex)! : { count: COUNT_MIN, body: sol.body.map(() => null) };
    if (f !== "count") {
      for (const [i, b] of sol.body.entries()) {
        if (start.body[i] === b) continue;
        if (f === "fix") await act(page, `[data-testid="slot"] >> nth=${i}`);
        await act(page, sel("block", b!));
        await expect(page.getByTestId("slot").nth(i)).toHaveAttribute("data-value", b!);
      }
    }
    await setCount(page, act, Number(await page.getByTestId("count").textContent()), sol.count); // after a miss the count is wherever the child left it
    return true;
  }
  if (f === "wire") {
    for (const s of scriptsOf(ex)) {
      await act(page, sel("hat", s.hat!));
      await act(page, sel("hat-slot", s.fly));
      await expect(page.locator(sel("hat-slot", s.fly))).toHaveAttribute("data-hat", s.hat!);
    }
    return true;
  }
  if (f === "rules") {
    const r = ruleOf(ex);
    await act(page, sel("rule-slot", "c1"));
    await act(page, sel("cond", condId(r.c1)));
    if (r.c2) {
      await act(page, sel("rule-slot", "c2"));
      await act(page, sel("cond", condId(r.c2)));
    }
    for (const [slot, bin] of [["b1", r.b1], ["b2", r.b2], ["els", r.els]] as const) {
      if (!bin) continue;
      for (let i = 0; i < 4 && (await page.locator(sel("crate", slot)).getAttribute("data-bin")) !== bin; i++) await act(page, sel("crate", slot));
      await expect(page.locator(sel("crate", slot))).toHaveAttribute("data-bin", bin);
    }
    return true;
  }
  if (a.kind === "set") {
    for (const id of a.correct) {
      if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) !== "true") await act(page, sel("choice", id));
      await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
    }
    return false;
  }
  if (a.kind === "number") {
    while ((await page.locator('[data-testid="key-back"][aria-disabled="false"]').count()) > 0) await act(page, '[data-testid="key-back"]');
    for (const d of String(a.value)) await act(page, sel("key", d));
    return false;
  }
  return false;
}
async function solve(page: Page, act: Act, ex: Exercise) {
  const a = ex.answer;
  const f = formOf(ex);
  if (a.kind === "choice" && !RUN_FORMS.includes(f)) return act(page, sel("choice", a.correct));
  await build(page, act, ex);
  return act(page, '[data-testid="done"]');
}
/** A typical wrong answer, through the given input driver. */
async function miss(page: Page, act: Act, ex: Exercise) {
  const f = formOf(ex);
  const a = ex.answer;
  if (f === "count" || f === "build") {
    const sol = solutionDance(ex);
    if (f === "build") for (const b of sol.body) await act(page, sel("block", b!));
    const now = Number(await page.getByTestId("count").textContent());
    await setCount(page, act, now, sol.count + 1);
    return act(page, '[data-testid="done"]');
  }
  if (f === "fix") return act(page, '[data-testid="done"]');
  if (f === "wire") {
    for (const s of scriptsOf(ex)) { await act(page, sel("hat", "start")); await act(page, sel("hat-slot", s.fly)); }
    return act(page, '[data-testid="done"]');
  }
  if (f === "rules") {
    const r = ruleOf(ex);
    await act(page, sel("rule-slot", "c1"));
    await act(page, sel("cond", condId(r.c1)));
    if (r.c2) { await act(page, sel("rule-slot", "c2")); await act(page, sel("cond", condId(r.c2))); }
    for (const slot of ["b1", "b2", "els"]) if ((await page.locator(sel("crate", slot)).count()) > 0) await act(page, sel("crate", slot)); // every crate Left
    return act(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"]):not([aria-pressed="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = free.find((id) => !a.correct.includes(id));
    await act(page, sel("choice", wrong ?? a.correct[0]!));
    return act(page, '[data-testid="done"]');
  }
  if (a.kind === "number") {
    for (const d of String(a.value + 1)) await act(page, sel("key", d));
    return act(page, '[data-testid="done"]');
  }
  if (a.kind !== "choice") throw new Error("choice");
  const live = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  return act(page, sel("choice", live.find((id) => id !== a.correct)!));
}

// ------------------------------------------------------------------ audits
const CONTROLS = ["choice", "done", "block", "slot", "count-up", "count-down", "hat", "hat-slot", "cond", "crate", "rule-slot", "key", "key-back", "replay"].map((t) => `button[data-testid="${t}"]`);
/** Layout, controls, text size, text spill and contrast for the current screen. Returns problems (empty = clean). */
async function audit(page: Page, tag: string): Promise<string[]> {
  const out = await page.evaluate((sels) => {
    const bad: string[] = [];
    const de = document.documentElement;
    if (de.scrollWidth > innerWidth + 1 || de.scrollHeight > innerHeight + 1) bad.push(`page scrolls: ${de.scrollWidth}×${de.scrollHeight}`);
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const name = `${e.dataset.testid}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
        if (Math.min(r.width, r.height) < 43.5) bad.push(`target ${name}: ${Math.round(r.width)}×${Math.round(r.height)}`);
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { bad.push(`off screen ${name}`); continue; }
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!hit || !(hit === e || e.contains(hit))) bad.push(`covered ${name} by ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.className).split(" ")[0]}` : "nothing"}`);
        if (e.getAttribute("aria-disabled") === "true" && e.tabIndex >= 0) bad.push(`inert Tab stop ${name}`);
      }
    // text: size ≥ 13 px, inside its element and the viewport, contrast ≥ 4.5 (3 for large)
    const stage = document.querySelector(".ff-stage");
    const roots = [stage, document.querySelector(".prompt"), document.querySelector('[data-testid="helper"]')].filter(Boolean) as Element[];
    const parse = (c: string): number[] | null => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0]!, p[1]!, p[2]!, p[3] ?? 1]; };
    const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!); };
    const bgOf = (el: Element | null): number[] | null => {
      for (let p = el; p; p = p.parentElement) {
        const cs = getComputedStyle(p);
        const c = parse(cs.backgroundColor);
        if (c && c[3]! > 0.5) return c;
        if (cs.backgroundImage.includes("gradient")) { const m = cs.backgroundImage.match(/#[0-9a-f]{6}|rgba?\([^)]+\)/i); if (m) { const s = m[0]; return s.startsWith("#") ? [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1] : parse(s); } }
        if (cs.backgroundImage !== "none") return null;
      }
      return null;
    };
    const seen = new Set<string>();
    const boxes: { r: DOMRect; el: Element; t: string }[] = [];
    for (const root of roots) {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const t = (n.textContent ?? "").trim();
        if (!t) continue;
        const el = n.parentElement!;
        if (el.closest(".sr-only, svg, [data-testid='live-caption']")) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden") continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const rr = range.getBoundingClientRect();
        if (rr.width < 2 || rr.height < 2) continue;
        let op = 1;
        for (let p: Element | null = el; p; p = p.parentElement) op *= Number(getComputedStyle(p).opacity);
        if (op < 0.1) continue;
        boxes.push({ r: rr, el, t });
        const fs = parseFloat(cs.fontSize);
        const key = `${el.className}|${t.slice(0, 20)}`;
        if (fs < 12.95 && !seen.has(`fs${key}`)) { seen.add(`fs${key}`); bad.push(`text ${fs.toFixed(1)}px "${t.slice(0, 30)}" (.${String(el.className).split(" ")[0]})`); }
        const er = el.getBoundingClientRect();
        if ((rr.right > er.right + 2 || rr.left < er.left - 2 || rr.bottom > er.bottom + 3) && !seen.has(`sp${key}`)) { seen.add(`sp${key}`); bad.push(`text spills its box "${t.slice(0, 30)}" (.${String(el.className).split(" ")[0]} ${Math.round(rr.width)}w in ${Math.round(er.width)})`); }
        if (rr.right > innerWidth + 1 || rr.bottom > innerHeight + 1 || rr.left < -1 || rr.top < -1) bad.push(`text off screen "${t.slice(0, 30)}"`);
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (ps.overflowX === "visible" && ps.overflowY === "visible") continue;
          const pr = p.getBoundingClientRect();
          if ((rr.right > pr.right + 2 || rr.bottom > pr.bottom + 2 || rr.left < pr.left - 2 || rr.top < pr.top - 2) && !seen.has(`cl${key}`)) { seen.add(`cl${key}`); bad.push(`text clipped "${t.slice(0, 30)}" by .${String(p.className).split(" ")[0]}`); }
          break;
        }
        const fg = parse(cs.color);
        const bg = bgOf(el);
        const disabled = !!el.closest("[aria-disabled='true'].is-out");
        if (fg && bg && !disabled) {
          const a = fg[3]!;
          const mix = [0, 1, 2].map((i) => fg[i]! * a + bg[i]! * (1 - a));
          const l1 = lum(mix), l2 = lum(bg);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          const large = fs >= 24 || (fs >= 18.66 && Number(cs.fontWeight) >= 700);
          if (ratio < (large ? 3 : 4.5) && !seen.has(`ct${key}`)) { seen.add(`ct${key}`); bad.push(`contrast ${ratio.toFixed(2)} "${t.slice(0, 30)}" (.${String(el.className).split(" ")[0]} ${cs.color} on rgb(${bg.slice(0, 3).join(",")}))`); }
        }
      }
    }
    // text drawn over other text (e.g. a result label covering a fruit tag's words)
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!, b = boxes[j]!;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (w > 3 && h > 3 && !seen.has(`ov${a.t}|${b.t}`)) { seen.add(`ov${a.t}|${b.t}`); bad.push(`text overlaps text "${a.t.slice(0, 20)}" × "${b.t.slice(0, 20)}"`); }
      }
    return bad;
  }, CONTROLS);
  return out.map((m) => `${tag}: ${m}`);
}

const SWEEP: { level: number; form: Form }[] = [
  { level: 0, form: "count" }, { level: 0, form: "predict" }, { level: 2, form: "build" }, { level: 8, form: "fix" }, { level: 2, form: "show" },
  { level: 3, form: "listen" }, { level: 8, form: "order" }, { level: 8, form: "wire" }, { level: 2, form: "route" }, { level: 6, form: "elif" },
  { level: 8, form: "rules" }, { level: 5, form: "ptest" }, { level: 8, form: "pfix" }, { level: 8, form: "decode" }, { level: 6, form: "rle" },
  { level: 7, form: "encode" }, { level: 3, form: "tally" }, { level: 5, form: "reset" }, { level: 7, form: "formula" },
];
const elifRules = (e: Exercise) => formOf(e) !== "rules" || (e.params?.elif ?? 0) === 1;

// Every inner game at every viewport: start, first-miss helper, worked model, the model's run ("program runs") and the
// celebration. Problems are collected (soft) and written to a JSON file next to the screenshots.
for (const vp of VIEWPORTS) {
  test(`QA ${vp.name}: start, helper, model, run and celebrate states: layout, text size/spill, contrast`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(2_400_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const issues: string[] = [];
    for (const c of SWEEP) {
      const tag = `${vp.name} ${c.form}`;
      const ex = await startAt(page, c.level, c.form, elifRules);
      await page.waitForTimeout(350);
      issues.push(...(await audit(page, `${tag} start`)));
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${c.form}-0start.png` });
      await miss(page, tapAct, ex);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(700);
      issues.push(...(await audit(page, `${tag} helper`)));
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${c.form}-1helper.png` });
      await ready(page);
      await miss(page, tapAct, ex);
      await answering(page);
      await expect(page.locator(".is-model:visible").first()).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(500);
      issues.push(...(await audit(page, `${tag} model`)));
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${c.form}-2model.png` });
      await press(page, ex.answer.kind === "choice" && !RUN_FORMS.includes(c.form) ? '[data-testid="choice"].is-model' : '[data-testid="done"]');
      if (RUN_FORMS.includes(c.form)) {
        await page.waitForTimeout(1000);
        issues.push(...(await audit(page, `${tag} run`).then((l) => l.filter((m) => !m.includes("inert Tab stop")))));
        await page.screenshot({ path: `${REVIEW}/${vp.name}-${c.form}-3run.png` });
      }
      await page.locator(".is-celebrating").waitFor({ timeout: 20_000 }).catch(() => issues.push(`${tag}: never celebrated`));
      await page.waitForTimeout(500);
      if ((await screen(page).getAttribute("data-exercise")) === ex.id) {
        issues.push(...(await audit(page, `${tag} celebrate`).then((l) => l.filter((m) => !m.includes("inert Tab stop") && !m.startsWith(`${tag} celebrate: covered`)))));
        await page.screenshot({ path: `${REVIEW}/${vp.name}-${c.form}-4celebrate.png` });
      }
      await nextExercise(page, ex.id);
    }
    writeFileSync(`${REVIEW}/issues-${vp.name}.json`, JSON.stringify(issues, null, 1));
    expect.soft(errors, "console errors").toEqual([]);
    expect(issues).toEqual([]);
  });
}

// Keyboard only, from real Tab / Shift+Tab presses: one item of every inner game solved after a keyboard miss. Records
// every Tab stop (inert, hidden, covered, no focus ring, ring clipped) and where focus lands after the miss.
test("QA keyboard: every inner game by Tab + Enter only, focus after a miss, visible focus, no inert Tab stops", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  test.setTimeout(1_800_000);
  const errors = collectErrors(page);
  const issues: string[] = [];
  const CASES: { level: number; form: Form }[] = [
    { level: 0, form: "count" }, { level: 2, form: "build" }, { level: 5, form: "fix" }, { level: 0, form: "predict" }, { level: 2, form: "show" }, { level: 3, form: "listen" }, { level: 6, form: "order" },
    { level: 4, form: "wire" }, { level: 2, form: "route" }, { level: 5, form: "rules" }, { level: 8, form: "rules" }, { level: 3, form: "ptest" }, { level: 7, form: "pfix" },
    { level: 4, form: "decode" }, { level: 6, form: "rle" }, { level: 7, form: "encode" }, { level: 3, form: "tally" }, { level: 7, form: "formula" },
  ];
  for (const c of CASES) {
    const ex = await startAt(page, c.level, c.form, c.level === 8 ? elifRules : undefined);
    stopsLog.length = 0;
    await miss(page, kbAct, ex);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 30_000 }); // a Run plays before it is checked
    await ready(page);
    await page.waitForTimeout(300);
    const f = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      return a && a !== document.body ? { id: `${a.dataset.testid ?? a.tagName}${a.dataset.value ? `[${a.dataset.value}]` : ""}`, disabled: a.getAttribute("aria-disabled") === "true" || a.classList.contains("is-out"), inStage: !!a.closest(".ff-stage") } : { id: "body", disabled: true, inStage: false };
    });
    if (f.disabled || !f.inStage || f.id.startsWith("key[")) issues.push(`${c.form} L${c.level}: focus after a miss on ${f.id}${f.disabled ? " (disabled/greyed)" : ""}`);
    await solve(page, kbAct, ex);
    await nextExercise(page, ex.id).catch(async () => {
      // still here: second miss → worked model; Enter on the focused model control
      issues.push(`${c.form} L${c.level}: keyboard solve did not finish the item`);
    });
    for (const s of stopsLog) {
      if (s.disabled) issues.push(`${c.form}: inert Tab stop ${s.id}`);
      if (s.hidden) issues.push(`${c.form}: hidden Tab stop ${s.id}`);
      if (s.covered) issues.push(`${c.form}: covered Tab stop ${s.id}`);
      if (!s.ring) issues.push(`${c.form}: no focus ring ${s.id}`);
      if (s.clipped) issues.push(`${c.form}: focus ring clipped ${s.id}`);
    }
    writeFileSync(`${REVIEW}/kb-stops-${c.form}-L${c.level}.json`, JSON.stringify(stopsLog, null, 1));
  }
  const uniq = [...new Set(issues)];
  writeFileSync(`${REVIEW}/issues-keyboard.json`, JSON.stringify(uniq, null, 1));
  expect.soft(errors, "console errors").toEqual([]);
  expect(uniq).toEqual([]);
});

// Screen-reader view: names of every control, live regions mounted before anything changes, the run's result announced.
test("QA screen reader: names describe structure without leaking answers; live regions mounted; run result announced", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  test.setTimeout(1_200_000);
  const issues: string[] = [];
  const dump: Record<string, unknown> = {};
  for (const c of SWEEP) {
    const ex = await startAt(page, c.level, c.form, elifRules);
    const snap = await page.evaluate(() => {
      const st = document.querySelector(".ff-stage")!;
      return {
        buttons: Array.from(st.querySelectorAll("button")).map((b) => b.getAttribute("aria-label") ?? b.textContent ?? ""),
        live: Array.from(document.querySelectorAll("[aria-live]")).filter((e) => e.getAttribute("aria-live") !== "off").map((e) => `${e.getAttribute("data-testid") ?? e.className}: "${e.textContent}"`),
        imgs: Array.from(st.querySelectorAll("[role=img],[role=group],ol[aria-label],table[aria-label]")).map((e) => `${e.getAttribute("role") ?? e.tagName}: ${e.getAttribute("aria-label")}`),
        desc: Array.from(st.querySelectorAll(".sr-only")).map((e) => e.textContent),
      };
    });
    dump[c.form] = { answer: ex.answer, ...snap };
    if (snap.buttons.some((n) => /this one|correct|right answer/i.test(n))) issues.push(`${c.form}: a button name hints the answer before any miss: ${snap.buttons.find((n) => /this one|correct|right answer/i.test(n))}`);
    if (snap.buttons.some((n) => !n.trim())) issues.push(`${c.form}: unnamed button`);
    // the run's / answer's result reaches the live regions
    await solve(page, tapAct, ex);
    await page.locator(".is-celebrating").waitFor({ timeout: 20_000 }).catch(() => undefined);
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => Array.from(document.querySelectorAll("[aria-live]")).filter((e) => e.getAttribute("aria-live") !== "off").map((e) => `${e.getAttribute("data-testid") ?? e.className}: "${e.textContent}"`));
    (dump[c.form] as Record<string, unknown>).liveAfter = after;
    await nextExercise(page, ex.id);
  }
  writeFileSync(`${REVIEW}/sr-dump.json`, JSON.stringify(dump, null, 1));
  writeFileSync(`${REVIEW}/issues-sr.json`, JSON.stringify(issues, null, 1));
  expect(issues).toEqual([]);
});

// Reduced motion: programs still run and their outcome is shown; nothing loops.
test("QA reduced motion: the run outcome is shown at once, no looping animation", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  test.setTimeout(900_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const issues: string[] = [];
  for (const c of [{ level: 2, form: "build" }, { level: 4, form: "wire" }, { level: 5, form: "rules" }, { level: 3, form: "listen" }, { level: 4, form: "decode" }, { level: 3, form: "ptest" }] as { level: number; form: Form }[]) {
    const ex = await startAt(page, c.level, c.form);
    const loops = async () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getTiming().iterations ?? 1) === Infinity).map((a) => `${(a as CSSAnimation).animationName ?? "anim"} on ${((a.effect as KeyframeEffect | null)?.target as Element | null)?.className ?? "?"}`));
    const l0 = await loops();
    if (l0.length) issues.push(`${c.form} start: looping animations ${[...new Set(l0)].join(", ")}`);
    await solve(page, tapAct, ex);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${REVIEW}/rm-${c.form}.png` });
    if (c.form === "build") {
      const n = await page.locator('[data-testid="run"] .ff-strip-beat svg circle').count();
      if (n === 0) issues.push("build: run strip empty after a reduced-motion run");
    }
    const l1 = await loops();
    if (l1.length) issues.push(`${c.form} after run: looping animations ${[...new Set(l1)].join(", ")}`);
    await nextExercise(page, ex.id);
  }
  writeFileSync(`${REVIEW}/issues-rm.json`, JSON.stringify(issues, null, 1));
  expect(issues).toEqual([]);
});

// The first-miss bubble must be the diagnosed hint (not the form's explanation), whether the child waits for Fenn's
// explanation to finish or answers while he is still explaining. Records every helper text seen.
test("QA first-miss bubble is the diagnosed hint, also when the child answers during Fenn's explanation", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const voice = (JSON.parse(readFileSync("src/games/firefly-festival/voice.json", "utf8")) as { lines: Record<string, { text: string }> }).lines;
  const { explainFor } = await import("../src/games/firefly-festival/hints");
  const watch = async (ms: number) => {
    const seen: string[] = [];
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const t = await page.getByTestId("helper").textContent({ timeout: 200 }).catch(() => null);
      if (t && t.trim() && seen.at(-1) !== t.trim()) seen.push(t.trim());
      await page.waitForTimeout(150);
    }
    return seen;
  };
  const issues: string[] = [];
  const log: Record<string, unknown>[] = [];
  for (const early of [false, true]) {
    for (const c of [{ level: 0, form: "count" }, { level: 3, form: "tally" }, { level: 2, form: "route" }, { level: 3, form: "listen" }, { level: 4, form: "decode" }] as { level: number; form: Form }[]) {
      const ex = await startAt(page, c.level, c.form);
      const before = early ? [] : await watch(9000); // let the explanation (if any) play out
      await miss(page, tapAct, ex);
      const after = await watch(9000);
      const explain = voice[explainFor(ex)]?.text ?? "";
      const hintTexts = Object.entries(voice).filter(([k]) => k.startsWith(`ff.hint.`)).map(([, v]) => v.text);
      const sawHint = after.some((t) => hintTexts.some((h) => t.includes(h.slice(0, 25))));
      log.push({ form: c.form, early, before, after, explain });
      if (!sawHint) issues.push(`${c.form}${early ? " (answered during the explanation)" : ""}: no diagnosed hint after the first miss; helper said ${JSON.stringify(after)}`);
      await ready(page);
      await nextExercise(page, ex.id).catch(() => undefined);
    }
  }
  writeFileSync(`${REVIEW}/hint-bubbles.json`, JSON.stringify(log, null, 1));
  writeFileSync(`${REVIEW}/issues-hints.json`, JSON.stringify(issues, null, 1));
  expect(issues).toEqual([]);
});
