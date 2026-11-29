import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { arcadeWorkshop } from "../src/games/arcade-workshop/definition";
import { BAND } from "../src/games/arcade-workshop/generator";
import { countKindOf, opOf } from "../src/games/arcade-workshop/hints";
import { type Mode, modeOf } from "../src/games/arcade-workshop/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA probe for Toggle's Arcade Workshop (not written by the builder).
 *  1. Layout per inner game × 5 viewports × start / first-miss helper / worked model: every button in the game screen on
 *     screen and uncovered, no page scroll, no clipped/ellipsised text, code monospace ≥ 13 px, indent guides visible,
 *     text contrast. Issues are collected and the test fails (soft) listing them; screenshots in reviewDir("arcade-workshop-qa").
 *  2. Keyboard only (Tab / Enter / digits, never element.focus()): every Tab stop enabled, focus ring visible and not
 *     clipped; focus after a miss on an enabled control; Enter on whatever has focus confirms the worked model.
 *  3. Screen reader: the Parsons block script's nesting is in the accessible names (indentation is a given there).
 *  4. Reduced motion: no animation running on the board in the model state.
 */
const REVIEW = reviewDir("arcade-workshop-qa");
mkdirSync(REVIEW, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
const SEED = 4242;
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });

type Case = { level: number; mode: Mode; tag: string; want?: (e: Exercise) => boolean };
const indentDecoy = (e: Exercise) => e.answer.kind === "sequence" && e.answer.pieces.some((x) => x.id === "dx" && /print\(\)$|^ {4}else:|^\s*print\("#"/.test(x.text ?? "") );
const CASES: Case[] = [
  { level: 0, mode: "trace", tag: "trace" },
  { level: 2, mode: "trace", tag: "trace-reset", want: (e) => P(e, "reset") === 1 },
  { level: 0, mode: "rules", tag: "rules" },
  { level: 5, mode: "rules", tag: "rules5" },
  { level: 1, mode: "count", tag: "count" },
  { level: 7, mode: "count", tag: "count-triple", want: (e) => countKindOf(e) === "triple" },
  { level: 1, mode: "grid", tag: "grid" },
  { level: 5, mode: "cases", tag: "cases-not", want: (e) => /Not/.test(opOf(e)) },
  { level: 6, mode: "cond", tag: "cond" },
  { level: 3, mode: "parsons", tag: "parsons-eq" },
  { level: 8, mode: "parsons", tag: "parsons-indent", want: indentDecoy },
  { level: 3, mode: "predict", tag: "predict" },
  { level: 8, mode: "predict", tag: "predict-nested" },
  { level: 8, mode: "label", tag: "label6" },
  { level: 4, mode: "nearest", tag: "nearest" },
  { level: 5, mode: "test", tag: "test" },
  { level: 7, mode: "fix", tag: "fix" },
  { level: 5, mode: "playtest", tag: "playtest" },
];

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "arcade-workshop": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
async function startAt(page: Page, c: Case) {
  let s = SEED;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === c.level + 1 && modeOf(e) === c.mode && !e.tutorial && (c.want ?? (() => true))(e);
  let round = buildRound(arcadeWorkshop, { level: c.level, seed: s });
  for (let g = 0; g < 200 && !(ex = round.exercises.find(ok)); g++) round = buildRound(arcadeWorkshop, { level: c.level, seed: ++s });
  if (!ex) throw new Error(`no ${c.tag}`);
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === c.level + 1 && !e.closer && !e.tutorial).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, c.level, { v: 1, gameId: "arcade-workshop", progression: { difficulty: c.level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level: c.level, seed: s });
  await page.goto("/play/arcade-workshop");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function nextExercise(page: Page, id: string, timeout = 30_000) {
  await expect
    .poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout })
    .not.toBe(id);
}

// ------------------------------------------------------------------ tap answers (layout states)
async function freeIds(page: Page, testid: string) {
  return page.locator(`[data-testid="${testid}"]:not([aria-disabled="true"])`).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
}
async function tapMiss(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "numeric") {
    for (const d of String(a.value + (n === 1 ? 7 : 9))) await press(page, sel("key", d));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "choice") {
    const free = await freeIds(page, "choice");
    return press(page, sel("choice", a.options.find((o) => o.id !== a.correct && free.includes(o.id))!.id));
  }
  if (a.kind === "set") {
    for (const id of await page.locator('[data-testid="choice"][aria-pressed="true"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!))) await press(page, sel("choice", id));
    const free = await freeIds(page, "choice");
    const wrong = a.options.find((o) => !a.correct.includes(o.id) && free.includes(o.id));
    if (wrong) for (const id of [wrong.id, ...a.correct]) await press(page, sel("choice", id));
    else for (const id of a.correct.slice(1)) await press(page, sel("choice", id));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    const it = a.items[n - 1]!.id;
    const pairs = { ...a.pairs, [it]: a.targets.find((t) => t.id !== a.pairs[it])!.id };
    if (modeOf(ex) === "cases") for (const [i, t] of Object.entries(pairs)) await press(page, sel("aw-case", `${i}:${t}`));
    else for (const [i, t] of Object.entries(pairs)) { await press(page, sel("aw-card", i)); await press(page, sel("aw-bin", t)); }
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "sequence") {
    for (let g = 0; g < 8 && (await page.locator('[data-testid="aw-slot"].is-full[aria-disabled="false"]').count()) > 0; g++) await press(page, '[data-testid="aw-slot"].is-full[aria-disabled="false"]');
    const out = await page.locator('[data-testid="aw-card"].is-out').count();
    for (const id of n === 1 && !out ? ["dx", ...a.order.slice(1)] : [...a.order].reverse()) await press(page, sel("aw-card", id));
    return press(page, '[data-testid="done"]');
  }
  throw new Error(a.kind);
}

// ------------------------------------------------------------------ the layout / text audit
async function audit(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const de = document.documentElement;
    if (de.scrollWidth > innerWidth + 1) bad.push(`page scrolls sideways (${de.scrollWidth} > ${innerWidth})`);
    if (de.scrollHeight > innerHeight + 1) bad.push(`page scrolls down (${de.scrollHeight} > ${innerHeight})`);
    const root = document.querySelector<HTMLElement>('[data-testid="game-screen"]');
    if (!root) return ["no game screen"];
    const nm = (e: Element) => `${e.tagName.toLowerCase()}${(e as HTMLElement).dataset?.testid ? `[${(e as HTMLElement).dataset.testid}${(e as HTMLElement).dataset.value ? `=${(e as HTMLElement).dataset.value}` : ""}]` : ""}.${String(e.getAttribute("class") ?? "").split(" ")[0]}`;
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      for (let a: Element | null = e; a; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return false; }
      return true;
    };
    const clippers = (e: Element) => {
      const out: { el: Element; r: DOMRect }[] = [];
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowX !== "visible" || cs.overflowY !== "visible") out.push({ el: a, r: a.getBoundingClientRect() }); }
      return out;
    };
    // controls: every visible button in the game screen
    for (const b of Array.from(root.querySelectorAll<HTMLElement>("button"))) {
      if (!shown(b)) continue;
      const r = b.getBoundingClientRect();
      const n = nm(b);
      if (Math.min(r.width, r.height) < 43.5) bad.push(`target ${n} ${Math.round(r.width)}×${Math.round(r.height)}`);
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) { bad.push(`off screen ${n}`); continue; }
      const c = clippers(b).find((x) => r.top < x.r.top - 1 || r.bottom > x.r.bottom + 1 || r.left < x.r.left - 1 || r.right > x.r.right + 1);
      if (c) { bad.push(`clipped ${n} by ${nm(c.el)}`); continue; }
      for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]]) {
        const hit = document.elementFromPoint(r.left + r.width * fx!, r.top + r.height * fy!);
        if (!hit || !(hit === b || b.contains(hit))) { bad.push(`covered ${n} at ${fx} by ${hit ? nm(hit) : "nothing"}`); break; }
      }
    }
    // text leaves
    const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!); };
    const rgba = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);
    const bgOf = (e: Element): number[] | null => {
      let acc: number[] | null = null;
      for (let a: Element | null = e; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.backgroundImage !== "none" && !cs.backgroundImage.startsWith("url")) return null; // gradient: unknown
        const c = rgba(cs.backgroundColor);
        if (c.length >= 3 && (c[3] ?? 1) > 0) {
          const al = c[3] ?? 1;
          if (!acc) acc = [c[0]!, c[1]!, c[2]!, al];
          if (al >= 0.9) return acc.slice(0, 3);
        }
      }
      return acc ? acc.slice(0, 3) : [255, 255, 255];
    };
    let minPx = 99, minTxt = "", minMono = 99, minMonoTxt = "";
    for (const el of Array.from(root.querySelectorAll<HTMLElement>("*"))) {
      if (el.closest("svg") || el.closest(".sr-only")) continue;
      const tn = Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!tn.length || !shown(el)) continue;
      const cs = getComputedStyle(el);
      const range = document.createRange();
      range.setStartBefore(tn[0]!); range.setEndAfter(tn[tn.length - 1]!);
      const tr = range.getBoundingClientRect();
      const txt = el.textContent!.trim().slice(0, 40);
      const px = parseFloat(cs.fontSize);
      const inBoard = !!el.closest('[data-testid="aw-board"]');
      if (inBoard && px < minPx) { minPx = px; minTxt = txt; }
      if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) bad.push(`ellipsised "${txt}" (${nm(el)})`);
      const c = clippers(el).find((x) => tr.left < x.r.left - 1 || tr.right > x.r.right + 1 || tr.top < x.r.top - 1 || tr.bottom > x.r.bottom + 1);
      if (c) bad.push(`text clipped "${txt}" (${nm(el)}) by ${nm(c.el)}: text ${Math.round(tr.left)}–${Math.round(tr.right)}×${Math.round(tr.top)}–${Math.round(tr.bottom)} box ${Math.round(c.r.left)}–${Math.round(c.r.right)}×${Math.round(c.r.top)}–${Math.round(c.r.bottom)}`);
      else if (tr.right > innerWidth + 1 || tr.bottom > innerHeight + 1 || tr.left < -1 || tr.top < -1) bad.push(`text off screen "${txt}"`);
      if (/mono/i.test(cs.fontFamily) && inBoard) { if (px < minMono) { minMono = px; minMonoTxt = txt; } }
      // contrast
      const fg = rgba(cs.color);
      const bg = bgOf(el);
      // inactive controls (aria-disabled, WCAG 1.4.3 exception) and the "·" not-yet placeholder are skipped
      if (bg && fg.length >= 3 && !el.closest('[aria-disabled="true"]') && txt !== "·") {
        let op = 1;
        for (let a: Element | null = el; a; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity);
        const fa = (fg[3] ?? 1) * op;
        const mix = [0, 1, 2].map((i) => fg[i]! * fa + bg[i]! * (1 - fa));
        const L1 = lum(mix), L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5)) bad.push(`contrast ${ratio.toFixed(2)}:1 "${txt}" (${nm(el)}) ${cs.color} on rgb(${bg.map(Math.round).join(",")})`);
      }
    }
    if (minPx < 12) bad.push(`board text ${minPx}px: "${minTxt}"`);
    if (minMono < 13) bad.push(`monospace code ${minMono}px: "${minMonoTxt}"`);
    // code lines: monospace, indent guides visible
    for (const ln of Array.from(root.querySelectorAll<HTMLElement>(".aw-line.is-mono"))) {
      if (!shown(ln)) continue;
      if (!/mono/i.test(getComputedStyle(ln).fontFamily)) bad.push(`code line not monospace "${ln.textContent}"`);
      for (const g of Array.from(ln.querySelectorAll<HTMLElement>(".aw-indent"))) if (g.getBoundingClientRect().width < 12) { bad.push(`indent guide ${Math.round(g.getBoundingClientRect().width)}px "${ln.textContent?.trim()}"`); break; }
    }
    // svg text size
    for (const svg of Array.from(root.querySelectorAll<SVGSVGElement>('[data-testid="aw-board"] svg'))) {
      const vb = svg.viewBox?.baseVal; if (!vb || !vb.width || !shown(svg)) continue;
      const k = svg.getBoundingClientRect().width / vb.width;
      for (const t of Array.from(svg.querySelectorAll("text"))) { const px = parseFloat(getComputedStyle(t).fontSize) * k; if (t.textContent?.trim() && px < 12) bad.push(`svg text ${px.toFixed(1)}px "${t.textContent}"`); }
    }
    return bad;
  });
}

test.describe.configure({ mode: "parallel" });

for (const vp of VIEWPORTS) {
  test(`QA layout ${vp.name}: every inner game, start / helper / model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewports set explicitly");
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const report: Record<string, string[]> = {};
    for (const c of CASES) {
      const ex = await startAt(page, c);
      await page.waitForTimeout(1500);
      const shot = (s: string) => page.screenshot({ path: `${REVIEW}/${vp.name}-${c.tag}-${s}.png` });
      report[`${c.tag} start`] = await audit(page);
      await shot("1start");
      await tapMiss(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      report[`${c.tag} helper`] = await audit(page);
      await shot("2helper");
      await answering(page);
      await page.waitForTimeout(300);
      report[`${c.tag} after-hint`] = await audit(page);
      await tapMiss(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(900);
      report[`${c.tag} model`] = await audit(page);
      // the model voice line says "Follow each step": the steps must be on screen
      if ((await page.getByTestId("model-steps").count()) > 0 && !(await page.getByTestId("model-steps").isVisible())) report[`${c.tag} model`]!.push(`model steps hidden while the caption says "${await page.getByTestId("live-caption").textContent()}"`);
      await shot("3model");
    }
    writeFileSync(`${REVIEW}/layout-${vp.name}.json`, JSON.stringify(report, null, 1));
    const flat = Object.entries(report).flatMap(([k, v]) => v.map((x) => `${k}: ${x}`));
    expect.soft(errors, "console errors").toEqual([]);
    expect(flat).toEqual([]);
  });
}

// ------------------------------------------------------------------ keyboard only
type Stop = { testid: string; value: string; label: string; disabled: boolean; ring: string; clip: string; inBoard: boolean };
async function focused(page: Page): Promise<Stop | null> {
  return page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    if (!e || e === document.body) return null;
    const cs = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    const w = parseFloat(cs.outlineWidth) || 0, off = parseFloat(cs.outlineOffset) || 0;
    const ring = cs.outlineStyle === "none" || w < 2 ? (cs.boxShadow === "none" ? "no ring" : "box-shadow only") : "";
    let clip = "";
    const ext = Math.max(0, w + off) - 0.5;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX === "visible" && s.overflowY === "visible") continue;
      const ar = a.getBoundingClientRect();
      const L = ar.left + a.clientLeft, T = ar.top + a.clientTop, R = L + a.clientWidth, B = T + a.clientHeight;
      if (r.left - ext < L || r.top - ext < T || r.right + ext > R || r.bottom + ext > B) { clip = `ring clipped by ${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}`; break; }
    }
    if (!clip && (r.left - ext < 0 || r.top - ext < 0 || r.right + ext > innerWidth || r.bottom + ext > innerHeight)) clip = "ring past viewport";
    return { testid: e.dataset.testid ?? e.tagName.toLowerCase(), value: e.dataset.value ?? "", label: e.getAttribute("aria-label") ?? e.textContent?.trim().slice(0, 40) ?? "", disabled: e.getAttribute("aria-disabled") === "true" || (e as HTMLButtonElement).disabled, ring, clip, inBoard: !!e.closest('[data-testid="aw-board"]') };
  });
}
const issues: string[] = [];
async function tabTo(page: Page, selector: string, tag: string) {
  for (let i = 0; i < 70; i++) {
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return;
    await page.keyboard.press("Tab");
    const f = await focused(page);
    if (f) {
      const id = `${f.testid}${f.value ? `=${f.value}` : ""}`;
      if (f.disabled) issues.push(`${tag}: inert Tab stop ${id} "${f.label}"`);
      if (f.ring) issues.push(`${tag}: ${f.ring} on ${id}`);
      if (f.clip) issues.push(`${tag}: ${f.clip} on ${id}`);
    }
  }
  throw new Error(`${tag}: Tab never reached ${selector}`);
}
async function kbPress(page: Page, selector: string, tag: string) {
  await expect(page.locator(selector).first()).not.toHaveAttribute("aria-disabled", "true");
  await tabTo(page, selector, tag);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
}
async function kbSolveOrMiss(page: Page, ex: Exercise, tag: string, miss: 0 | 1 | 2) {
  const a = ex.answer;
  const done = '[data-testid="done"]';
  if (a.kind === "numeric") {
    await page.keyboard.type(String(miss ? a.value + (miss === 1 ? 7 : 9) : a.value));
    return kbPress(page, done, tag);
  }
  if (a.kind === "choice") {
    const free = await freeIds(page, "choice");
    return kbPress(page, sel("choice", miss ? a.options.find((o) => o.id !== a.correct && free.includes(o.id))!.id : a.correct), tag);
  }
  if (a.kind === "set") {
    const free = await freeIds(page, "choice");
    const wrong = a.options.find((o) => !a.correct.includes(o.id) && free.includes(o.id));
    const want = miss ? (wrong ? [...a.correct, wrong.id] : a.correct.slice(1)) : [...a.correct];
    for (const o of a.options) {
      if (!free.includes(o.id)) continue;
      const on = (await page.locator(sel("choice", o.id)).getAttribute("aria-pressed")) === "true";
      if (on !== want.includes(o.id)) await kbPress(page, sel("choice", o.id), tag);
    }
    return kbPress(page, done, tag);
  }
  if (a.kind === "match") {
    const it = a.items[(miss || 1) - 1]!.id;
    const pairs = miss ? { ...a.pairs, [it]: a.targets.find((t) => t.id !== a.pairs[it])!.id } : a.pairs;
    if (modeOf(ex) === "cases") { for (const [i, t] of Object.entries(pairs)) await kbPress(page, sel("aw-case", `${i}:${t}`), tag); }
    else for (const [i, t] of Object.entries(pairs)) {
      if ((await page.locator(sel("aw-card", i)).count()) === 0) continue;
      await kbPress(page, sel("aw-card", i), tag);
      // picking a prize moves focus to a shelf
      const f = await focused(page);
      if (f?.testid !== "aw-bin") issues.push(`${tag}: after picking a prize focus is on ${f?.testid ?? "body"}, not a shelf`);
      await kbPress(page, sel("aw-bin", t), tag);
    }
    return kbPress(page, done, tag);
  }
  if (a.kind === "sequence") {
    for (let g = 0; g < 8 && (await page.locator('[data-testid="aw-slot"].is-full[aria-disabled="false"]').count()) > 0; g++) await kbPress(page, '[data-testid="aw-slot"].is-full[aria-disabled="false"]', tag);
    const out = await page.locator('[data-testid="aw-card"].is-out').count();
    const order = miss === 0 ? [...a.order] : miss === 1 && !out ? ["dx", ...a.order.slice(1)] : [...a.order].reverse();
    for (const id of order) await kbPress(page, sel("aw-card", id), tag);
    return kbPress(page, done, tag);
  }
  throw new Error(a.kind);
}

for (const vp of [VIEWPORTS[4]!, VIEWPORTS[0]!, VIEWPORTS[2]!]) {
  test(`QA keyboard only ${vp.name}: Tab stops, focus rings, focus after a miss, Enter confirms the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "one keyboard project");
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    issues.length = 0;
    for (const c of CASES) {
      const tag = `${vp.name} ${c.tag}`;
      // a clean first-try solve by keyboard only
      let ex = await startAt(page, c);
      await kbSolveOrMiss(page, ex, `${tag} solve`, 0);
      await nextExercise(page, ex.id).catch(() => issues.push(`${tag}: keyboard solve did not advance`));
      // miss, miss, then Enter on whatever has focus
      ex = await startAt(page, c);
      await kbSolveOrMiss(page, ex, `${tag} miss1`, 1);
      await answering(page);
      await page.waitForTimeout(400);
      const f1 = await focused(page);
      if (!f1) issues.push(`${tag}: focus lost to <body> after the first miss`);
      else if (f1.disabled) issues.push(`${tag}: focus on disabled ${f1.testid} after the first miss`);
      else if (f1.testid === "key") issues.push(`${tag}: focus on a digit key after the first miss`);
      await kbSolveOrMiss(page, ex, `${tag} miss2`, 2);
      await answering(page);
      await page.waitForTimeout(500);
      const f2 = await focused(page);
      await page.screenshot({ path: `${REVIEW}/kb-${vp.name}-${c.tag}-model.png` });
      await page.keyboard.press("Enter");
      const ok = await nextExercise(page, ex.id, 8000).then(() => true, () => false);
      if (!ok) issues.push(`${tag}: Enter after the worked model did nothing (focus: ${f2 ? `${f2.testid}=${f2.value} "${f2.label}"` : "body"})`);
      else {
        const phase = await page.evaluate(() => document.querySelector('[data-testid="game-screen"]')?.getAttribute("data-phase"));
        if (f2 && f2.testid === "choice" && ex.answer.kind === "choice" && f2.value !== ex.answer.correct) issues.push(`${tag}: focus after the model sat on a wrong option ${f2.value} (phase ${phase})`);
      }
    }
    writeFileSync(`${REVIEW}/keyboard-${vp.name}.json`, JSON.stringify([...new Set(issues)], null, 1));
    expect.soft(errors, "console errors").toEqual([]);
    expect([...new Set(issues)]).toEqual([]);
  });
}

// ------------------------------------------------------------------ screen reader names
test("QA screen reader: accessible names per inner game (dump), Parsons block nesting, live regions stay mounted", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "semantics are viewport-independent");
  test.setTimeout(900_000);
  const dump: Record<string, unknown> = {};
  const problems: string[] = [];
  const names = () => page.evaluate(() => {
    const root = document.querySelector('[data-testid="game-screen"]')!;
    const out: string[] = [];
    for (const e of Array.from(root.querySelectorAll<HTMLElement>("[aria-label], [role=img], [aria-live], .sr-only, table"))) {
      if (e.closest('[aria-hidden="true"]')) continue;
      out.push(`${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}]` : ""}${e.getAttribute("role") ? ` role=${e.getAttribute("role")}` : ""}${e.getAttribute("aria-live") ? ` live=${e.getAttribute("aria-live")}` : ""}: ${e.getAttribute("aria-label") ?? e.textContent?.trim().slice(0, 200)}`);
    }
    return out;
  });
  const tagLive = () => page.evaluate(() => { for (const [i, e] of Array.from(document.querySelectorAll<HTMLElement>("[aria-live]")).entries()) (e as unknown as { __qa: number }).__qa = i + 1; return document.querySelectorAll("[aria-live]").length; });
  const liveKept = () => page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("[aria-live]")).map((e) => `${e.dataset.testid ?? e.className}:${(e as unknown as { __qa?: number }).__qa ?? "NEW"}`));
  for (const c of CASES) {
    const ex = await startAt(page, c);
    await page.waitForTimeout(800);
    dump[`${c.tag} start`] = await names();
    await tagLive();
    if (c.mode === "parsons") {
      // the block script's nesting is a given (it decides which line is indented): it must be in the accessible names
      const slotNames = await page.locator('[data-testid="aw-slot"]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
      const deep = await page.locator(".aw-bridge-block").evaluateAll((els) => els.map((e) => getComputedStyle(e).getPropertyValue("--depth").trim()));
      deep.forEach((d, i) => { if (Number(d) > 0 && !/inside|indented|nested/i.test(slotNames[i] ?? "")) problems.push(`${c.tag}: block ${i + 1} is nested (depth ${d}) on screen but its empty slot's name doesn't say so: "${slotNames[i]}"`); });
    }
    await tapMiss(page, ex, 1);
    await answering(page);
    const caption = await page.getByTestId("live-caption").textContent();
    dump[`${c.tag} helper caption`] = caption;
    dump[`${c.tag} helper`] = await names();
    await tapMiss(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    dump[`${c.tag} model`] = await names();
    const kept = await liveKept();
    if (kept.some((k) => k.endsWith("NEW"))) problems.push(`${c.tag}: live region remounted: ${kept.join(", ")}`);
    if (c.mode === "parsons" && !/inside|indented|nested/i.test(ex.a11yDescription ?? "")) problems.push(`${c.tag}: a11yDescription has no block nesting: "${ex.a11yDescription}"`);
  }
  writeFileSync(`${REVIEW}/sr-names.json`, JSON.stringify(dump, null, 1));
  expect(problems).toEqual([]);
});

// ------------------------------------------------------------------ reduced motion
test("QA reduced motion: nothing animates on the board in any model state", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(900_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const found: string[] = [];
  for (const c of CASES) {
    const ex = await startAt(page, c);
    await tapMiss(page, ex, 1);
    await answering(page);
    await tapMiss(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(700);
    const anims = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
      const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
      const inf = (a.effect?.getComputedTiming().iterations ?? 1) === Infinity;
      return `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "anim"}${inf ? " (infinite)" : ""} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}${t?.closest('[data-testid="aw-board"]') ? " [board]" : ""}`;
    }));
    found.push(...anims.map((s) => `${c.tag}: ${s}`));
  }
  writeFileSync(`${REVIEW}/reduced-motion.json`, JSON.stringify(found, null, 1));
  expect(found.filter((s) => /\[board\]|infinite/.test(s))).toEqual([]);
});
