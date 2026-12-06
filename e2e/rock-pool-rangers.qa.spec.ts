import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { rockPoolRangers } from "../src/games/rock-pool-rangers/definition";
import { GUIDE_FACTS, formOf, pageOf, type Form } from "../src/games/rock-pool-rangers/generator";
import { reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Ripple's Rock Pool Rangers (written by the QA reviewer, not the builder).
 * Differs from e2e/rock-pool-rangers.spec.ts on purpose:
 *  - checks EVERY visible <button> on the page (not a curated list), incl. top-bar Music / Sound / Hear-it-again;
 *  - adds the solved state (field-guide pop-up) and the reward screen to the layout sweep;
 *  - drives keyboard play with real Tab / Shift+Tab presses (never element.focus()), records inert or ring-less Tab stops;
 *  - records every aria-live caption while muted and checks it against the voice catalogue;
 *  - reduced motion (emulated media), contrast and screen-reader names.
 * Findings are written as text files into the review dir; expectations are soft so one run reports everything.
 * Synthetic data only.
 */
const OUT = reviewDir("rock-pool-rangers-qa");
mkdirSync(OUT, { recursive: true });
const ID = "rock-pool-rangers";
const PROFILE = { monster: { body: "round", color: "green", eyes: "two", mouth: "smile", arms: "short", top: "none" }, monsterName: "Qatest", kidName: "Qakid", step: "done", parentSignup: "skipped" };
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const FORMS: [number, Form][] = [[0, "shell1"], [0, "shell"], [3, "legs"], [1, "fish1"], [4, "fishes"], [2, "hide"], [5, "tide"], [3, "kinds"], [6, "compare"], [4, "eats"], [7, "chain"], [6, "promise"]];
const sel = (t: string, v: string | number) => `[data-testid="${t}"][data-value="${v}"]`;
const log = (name: string, lines: string[]) => writeFileSync(`${OUT}/${name}.txt`, `${lines.join("\n")}\n`);
const uniq = (a: string[]) => [...new Set(a)];

// ---------------------------------------------------------------- state + navigation (own implementation)
async function seedState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round, id }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-6-8", profile, progress: { v: 1, stickers: [], roundsCompleted: 2, skills: {}, levels: { [id]: lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round, id: ID });
}
const answering = (page: Page, timeout = 45_000) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout });
async function settled(page: Page) {
  await answering(page);
  await page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
  await answering(page);
}
async function clickish(page: Page, selector: string) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible" });
  await expect(loc).not.toHaveAttribute("aria-disabled", "true", { timeout: 6_000 }).catch(() => undefined);
  if (await page.evaluate(() => matchMedia("(pointer: coarse)").matches)) await loc.tap({ force: true });
  else await loc.click({ force: true });
}
/** Resume a round whose current item is the first `form` item at `level` (only the promise needs 7 results first). */
async function startAt(page: Page, level: number, form: Form, want: (e: Exercise) => boolean = () => true): Promise<Exercise> {
  for (const strict of [true, false]) {
    for (let seed = 900; seed < 980; seed++) {
      const round = buildRound(rockPoolRangers, { level, seed });
      const ex = round.exercises.find((e) => e.difficulty === level + 1 && formOf(e) === form && !e.tutorial && (!strict || want(e)));
      if (!ex) continue;
      const results = ex.closer ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, 7).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 })) : [];
      await seedState(page, level, { v: 1, gameId: ID, progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed });
      await page.goto(`/play/${ID}`);
      await clickish(page, '[data-testid="start-game"]');
      await settled(page);
      return ex;
    }
  }
  throw new Error(`no ${form} at level ${level}`);
}
async function currentEx(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(rockPoolRangers, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`not in round: ${id}`);
  return ex;
}
async function waitNext(page: Page, id: string) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "gone" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 60_000 }).not.toBe(id);
}

/** Correct answer by pointer (tap-tap for sorting). Returns when Ready / the pick has been pressed. */
async function solveTap(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "sequence") {
    for (const id of a.order) if ((await page.locator(sel("piece", id)).count()) > 0) await clickish(page, sel("piece", id));
    return clickish(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("card", it.id)).count()) === 0) continue;
      await clickish(page, sel("card", it.id));
      await clickish(page, sel("bin", a.pairs[it.id]!));
    }
    return clickish(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    for (const id of a.correct) if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) !== "true") await clickish(page, sel("choice", id));
    return clickish(page, '[data-testid="done"]');
  }
  if (a.kind === "number") return clickish(page, sel("choice", a.value));
  if (a.kind === "choice") return clickish(page, sel("choice", a.correct));
}
/** A plausible wrong answer by pointer (n = 1st or 2nd miss). */
async function missTap(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  if (a.kind === "sequence") {
    for (const id of [...a.order].reverse()) if ((await page.locator(sel("piece", id)).count()) > 0) await clickish(page, sel("piece", id));
    return clickish(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("card", it.id)).count()) === 0) continue;
      await clickish(page, sel("card", it.id));
      await clickish(page, sel("bin", a.targets.find((t) => t.id !== a.pairs[it.id])!.id));
    }
    return clickish(page, '[data-testid="done"]');
  }
  if (a.kind === "set") {
    await clickish(page, sel("choice", a.options.filter((o) => !a.correct.includes(o.id))[n - 1]!.id));
    return clickish(page, '[data-testid="done"]');
  }
  if (a.kind === "number") {
    const wrongs = [ex.params?.n ?? -1, ...(a.choices ?? []).filter((c) => c !== a.value && c !== ex.params?.n)];
    return clickish(page, sel("choice", wrongs[n - 1]!));
  }
  if (a.kind === "choice") return clickish(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
}

// ---------------------------------------------------------------- layout probe: every visible button on the page
/** Every visible <button>: in the viewport (x and y), size (64 px game controls, 44 px top bar/other), not clipped, elementFromPoint at centre. */
async function buttonProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > innerWidth + 1) bad.push(`page scrolls sideways: ${doc.scrollWidth} > ${innerWidth}`);
    if (doc.scrollHeight > innerHeight + 1) bad.push(`page scrolls down: ${doc.scrollHeight} > ${innerHeight}`);
    for (const e of Array.from(document.querySelectorAll<HTMLElement>("button, [role=button]"))) {
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      if (e.closest(".sr-only")) continue;
      const name = `${e.dataset.testid ?? e.className.split(" ")[0] ?? e.tagName}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
      const game = !!e.closest(".rp-wrap, .tray, .choice-tray");
      const min = game ? 63.5 : 43.5;
      if (Math.min(r.width, r.height) < min) bad.push(`${name}: ${Math.round(r.width)}x${Math.round(r.height)} px (< ${Math.round(min)})`);
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) { bad.push(`${name}: outside viewport x ${Math.round(r.left)}-${Math.round(r.right)} y ${Math.round(r.top)}-${Math.round(r.bottom)}`); continue; }
      let clipped = "";
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
        const ps = getComputedStyle(p);
        if (ps.overflowX === "visible" && ps.overflowY === "visible") continue;
        const pr = p.getBoundingClientRect();
        if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1 || r.left < pr.left - 1 || r.right > pr.right + 1) { clipped = `${p.tagName.toLowerCase()}.${String(p.className).split(" ")[0]}`; break; }
      }
      if (clipped) { bad.push(`${name}: clipped by ${clipped}`); continue; }
      // centre and the four inner corners (8 px in) must hit the control: "fully uncovered"
      const pts: [number, number][] = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 8, r.top + 8], [r.right - 8, r.top + 8], [r.left + 8, r.bottom - 8], [r.right - 8, r.bottom - 8]];
      for (const [i, [x, y]] of pts.entries()) {
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(hit === e || e.contains(hit))) {
          // corners of rounded buttons may legitimately miss; only the centre is a hard fail, corners are reported separately
          bad.push(`${name}: ${i === 0 ? "CENTRE" : `corner ${i}`} covered by ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.className).split(" ")[0]}${(hit as HTMLElement).dataset?.testid ? `#${(hit as HTMLElement).dataset.testid}` : ""}` : "nothing"}`);
          if (i === 0) break;
        }
      }
    }
    // Music and Sound must exist on game screens
    for (const t of ["music-toggle", "sound-toggle"]) if (document.querySelector(".game-top") && !document.querySelector(`[data-testid="${t}"]`)) bad.push(`${t}: missing`);
    return bad;
  });
}
const hard = (p: string[]) => p.filter((x) => !/corner \d/.test(x));

/** The field-guide page pop-up: inside the viewport, and not over the caption / prompt / top bar. */
async function popupProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const pop = document.querySelector<HTMLElement>('[data-testid="guide-page"] .rp-page') ?? document.querySelector<HTMLElement>('[data-testid="guide-page"]');
    if (!pop) return ["guide-page: not shown"];
    const r = pop.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`guide-page outside viewport (${Math.round(r.left)},${Math.round(r.top)})-(${Math.round(r.right)},${Math.round(r.bottom)})`);
    const overlap = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    for (const s of ['[data-testid="speech-bubble"]', ".mascot-bubble", ".speech-bubble", '[data-testid="prompt"]', ".game-top", '[data-testid="helper"]']) {
      for (const o of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const orr = o.getBoundingClientRect();
        if (orr.width < 1 || !o.textContent?.trim()) continue;
        const ov = overlap(r, orr);
        if (ov > 40) bad.push(`guide-page covers ${s} (${Math.round(ov)} px²) text="${o.textContent.trim().slice(0, 40)}"`);
      }
    }
    // fact text size
    const words = pop.querySelector<HTMLElement>(".rp-page-words");
    if (words && parseFloat(getComputedStyle(words).fontSize) < 12.5) bad.push(`guide-page fact text ${getComputedStyle(words).fontSize}`);
    return bad;
  });
}

for (const vp of VIEWPORTS) {
  test(`QA layout ${vp.name}: start, first-miss helper, worked model, field-guide pop-up (all buttons)`, async ({ page }, info) => {
    const touchShort = info.project.name === "phone-landscape" && (vp.name === "915x412" || vp.name === "863x360");
    test.skip(info.project.name !== "desktop" && !touchShort, "desktop sets the viewport; phone-landscape repeats the short screens with touch");
    test.setTimeout(1_500_000);
    await page.setViewportSize(vp);
    const issues: string[] = [];
    const deckNotes: string[] = [];
    const tagP = `${info.project.name}-${vp.name}`;
    for (const [level, form] of FORMS) {
      const tag = `${vp.name} L${level} ${form}`;
      const ex = await startAt(page, level, form, (e) => e.answer.kind !== "match" || e.answer.items.length >= (form === "promise" ? 5 : 4));
      await page.waitForTimeout(600);
      issues.push(...(await buttonProblems(page)).map((p) => `${tag} start: ${p}`));
      if (form === "shell" || form === "legs" || form === "promise") {
        const d = await page.evaluate(() => ({ deck: document.querySelectorAll(".rp-sort-card.is-deck").length, cards: document.querySelectorAll('[data-testid="card"]').length, badge: document.querySelector(".rp-deck-n")?.textContent ?? "", label: document.querySelector('[data-testid="card"]')?.getAttribute("aria-label") ?? "" }));
        deckNotes.push(`${tag}: deck=${d.deck > 0} visibleCards=${d.cards} badge="${d.badge}" label="${d.label}"`);
      }
      await page.screenshot({ path: `${OUT}/${tagP}-${form}-0start.png` });
      await missTap(page, ex, 1);
      const helper = page.getByTestId("helper");
      if (await helper.waitFor({ state: "visible", timeout: 20_000 }).then(() => true, () => false)) {
        await page.waitForTimeout(800);
        issues.push(...(await buttonProblems(page)).map((p) => `${tag} helper: ${p}`));
        await page.screenshot({ path: `${OUT}/${tagP}-${form}-1helper.png` });
      } else issues.push(`${tag}: no helper after the first miss`);
      await settled(page);
      issues.push(...(await buttonProblems(page)).map((p) => `${tag} after-hint: ${p}`));
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(900);
      issues.push(...(await buttonProblems(page)).map((p) => `${tag} model: ${p}`));
      await page.screenshot({ path: `${OUT}/${tagP}-${form}-2model.png` });
      // finish via the model and catch the field-guide pop-up
      if (ex.answer.kind === "choice" || ex.answer.kind === "number") await clickish(page, '[data-testid="choice"].is-model');
      else await clickish(page, '[data-testid="done"]');
      const pop = page.getByTestId("guide-page");
      if (await pop.waitFor({ state: "visible", timeout: 8_000 }).then(() => true, () => false)) {
        await page.waitForTimeout(450);
        issues.push(...(await popupProblems(page)).map((p) => `${tag} pop-up: ${p}`));
        issues.push(...(await buttonProblems(page)).map((p) => `${tag} pop-up: ${p}`));
        await page.screenshot({ path: `${OUT}/${tagP}-${form}-3popup.png` });
      } else issues.push(`${tag}: field-guide pop-up not seen after solving`);
      await waitNext(page, ex.id);
    }
    log(`layout-${tagP}`, [...uniq(issues), "", "deck:", ...deckNotes]);
    expect.soft(uniq(hard(issues)), `${tagP} hard layout problems`).toEqual([]);
  });
}

// ---------------------------------------------------------------- keyboard only (real Tab presses)
type Focus = { tid: string; val: string; dis: string | null; label: string; ring: string; inView: boolean; out: boolean };
async function focusInfo(page: Page): Promise<Focus | null> {
  return page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    if (!a || a === document.body || a === document.documentElement) return null;
    const cs = getComputedStyle(a);
    const r = a.getBoundingClientRect();
    const ring = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 ? `outline ${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}` : "";
    return { tid: a.dataset.testid ?? `${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}`, val: a.dataset.value ?? "", dis: a.getAttribute("aria-disabled"), label: (a.getAttribute("aria-label") ?? a.textContent ?? "").trim().slice(0, 70), ring: ring || `NONE (box-shadow ${cs.boxShadow.slice(0, 60)})`, inView: r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1, out: a.classList.contains("is-out") };
  });
}
async function tabTo(page: Page, selector: string, notes: string[], tag: string, back = false) {
  for (let i = 0; i < 45; i++) {
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return i;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    const f = await focusInfo(page);
    const phase = await screen(page).getAttribute("data-phase").catch(() => "");
    if (f && phase === "answering") {
      if (f.dis === "true" || f.out) notes.push(`${tag}: inert Tab stop ${f.tid}[${f.val}] "${f.label}"`);
      if (f.ring.startsWith("NONE")) notes.push(`${tag}: no visible focus ring on ${f.tid}[${f.val}] ${f.ring}`);
      if (!f.inView) notes.push(`${tag}: focused element off screen ${f.tid}[${f.val}]`);
    }
  }
  throw new Error(`${tag}: could not Tab to ${selector}`);
}
const activeIs = (page: Page) => page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a ? `${a.dataset.testid ?? a.tagName}${a.dataset.value ? `[${a.dataset.value}]` : ""}` : "none"; });

async function solveKeys(page: Page, ex: Exercise, notes: string[], tag: string) {
  const a = ex.answer;
  let k = 0;
  const key = () => (k++ % 2 ? " " : "Enter");
  if (a.kind === "choice") { await tabTo(page, sel("choice", a.correct), notes, tag); return page.keyboard.press(key()); }
  if (a.kind === "number") { await tabTo(page, sel("choice", a.value), notes, tag); return page.keyboard.press("Enter"); }
  if (a.kind === "set") {
    for (const id of a.correct) {
      if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) === "true") continue;
      await tabTo(page, sel("choice", id), notes, tag);
      await page.keyboard.press(" ");
      await expect(page.locator(sel("choice", id))).toHaveAttribute("aria-pressed", "true");
    }
    await tabTo(page, '[data-testid="done"]', notes, tag);
    return page.keyboard.press("Enter");
  }
  if (a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("card", it.id)).count()) === 0) continue;
      await tabTo(page, sel("card", it.id), notes, tag);
      await page.keyboard.press(key());
      await page.waitForTimeout(80);
      const after = await activeIs(page);
      if (!after.startsWith("bin")) notes.push(`${tag}: picking card ${it.id} left focus on ${after}, expected a page/box`);
      await tabTo(page, sel("bin", a.pairs[it.id]!), notes, tag);
      await page.keyboard.press(key());
      await expect(page.locator(sel("placed", it.id))).toBeVisible();
      await page.waitForTimeout(80);
      const next = await activeIs(page);
      if (!/^(card|done)/.test(next)) notes.push(`${tag}: after placing ${it.id} focus went to ${next}, expected next card or Ready`);
    }
    await tabTo(page, '[data-testid="done"]', notes, tag);
    return page.keyboard.press("Enter");
  }
  if (a.kind === "sequence") {
    for (const [i, id] of a.order.entries()) {
      const slot = page.getByTestId("slot").nth(i);
      if ((await slot.getAttribute("data-value")) === id) continue;
      await tabTo(page, sel("piece", id), notes, tag);
      await page.keyboard.press(key());
      await expect(slot).toHaveAttribute("data-value", id);
    }
    await tabTo(page, '[data-testid="done"]', notes, tag);
    return page.keyboard.press("Enter");
  }
}
async function missKeys(page: Page, ex: Exercise, n: 1 | 2, notes: string[], tag: string) {
  const a = ex.answer;
  if (a.kind === "choice") { await tabTo(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id), notes, tag); return page.keyboard.press("Enter"); }
  if (a.kind === "number") { const w = [ex.params?.n ?? -1, ...(a.choices ?? []).filter((c) => c !== a.value && c !== ex.params?.n)][n - 1]!; await tabTo(page, sel("choice", w), notes, tag); return page.keyboard.press("Enter"); }
  if (a.kind === "set") { await tabTo(page, sel("choice", a.options.filter((o) => !a.correct.includes(o.id))[n - 1]!.id), notes, tag); await page.keyboard.press(" "); await tabTo(page, '[data-testid="done"]', notes, tag); return page.keyboard.press("Enter"); }
  if (a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("card", it.id)).count()) === 0) continue;
      await tabTo(page, sel("card", it.id), notes, tag);
      await page.keyboard.press("Enter");
      await tabTo(page, sel("bin", a.targets.find((t) => t.id !== a.pairs[it.id])!.id), notes, tag);
      await page.keyboard.press("Enter");
    }
    await tabTo(page, '[data-testid="done"]', notes, tag);
    return page.keyboard.press("Enter");
  }
  if (a.kind === "sequence") {
    for (const id of [...a.order].reverse()) if ((await page.locator(sel("piece", id)).count()) > 0) { await tabTo(page, sel("piece", id), notes, tag); await page.keyboard.press("Enter"); }
    await tabTo(page, '[data-testid="done"]', notes, tag);
    return page.keyboard.press("Enter");
  }
}

for (const vp of [VIEWPORTS[4]!, VIEWPORTS[1]!]) {
  test(`QA keyboard only ${vp.name}: Tab order, visible focus, Enter/Space, sorts and chains, misses and worked model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "keyboard run on desktop");
    test.setTimeout(1_500_000);
    await page.setViewportSize(vp);
    const notes: string[] = [];
    const orders: string[] = [];
    for (const [level, form] of FORMS) {
      const tag = `${vp.name} ${form}`;
      const ex = await startAt(page, level, form);
      // record the Tab order once around the page
      const stops: string[] = [];
      for (let i = 0; i < 22; i++) {
        await page.keyboard.press("Tab");
        const f = await focusInfo(page);
        stops.push(f ? `${f.tid}${f.val ? `[${f.val}]` : ""}${f.dis === "true" ? "(aria-disabled)" : ""}` : "(body)");
      }
      orders.push(`${tag}: ${stops.join(" > ")}`);
      // Music / Sound / Hear it again reachable by Shift+Tab
      for (const t of ["music-toggle", "sound-toggle", "replay"]) await tabTo(page, `[data-testid="${t}"]`, notes, `${tag} topbar`, true).catch((e: Error) => notes.push(e.message));
      if (form === "shell1" || form === "fish1" || form === "eats" || form === "tide" || form === "shell" || form === "promise") {
        await solveKeys(page, ex, notes, tag);
      } else {
        // keyboard miss path: focus after the first miss must sit on a live control; Enter works in the worked model
        await missKeys(page, ex, 1, notes, `${tag} miss1`);
        await settled(page);
        await page.waitForTimeout(300);
        const f1 = await focusInfo(page);
        notes.push(`${tag}: focus after first miss = ${f1 ? `${f1.tid}[${f1.val}] dis=${f1.dis} out=${f1.out}` : "BODY (lost)"}`);
        if (!f1 || f1.dis === "true" || f1.out) notes.push(`${tag}: PROBLEM focus after first miss not on a live control`);
        await missKeys(page, ex, 2, notes, `${tag} miss2`);
        await answering(page);
        await page.waitForTimeout(500);
        const f2 = await focusInfo(page);
        notes.push(`${tag}: focus in worked model = ${f2 ? `${f2.tid}[${f2.val}] ${f2.label}` : "BODY (lost)"}`);
        const onModel = await page.evaluate(() => document.activeElement?.classList.contains("is-model") ?? false);
        if (!onModel) {
          notes.push(`${tag}: PROBLEM focus not on the glowing control in the worked model`);
          await tabTo(page, ".is-model[data-testid]", notes, `${tag} model`);
        }
        await page.screenshot({ path: `${OUT}/kbd-${vp.name}-${form}-model.png` });
        await page.keyboard.press("Enter");
      }
      await waitNext(page, ex.id);
    }
    log(`keyboard-${vp.name}`, [...uniq(notes), "", "Tab order (22 presses from the settled state):", ...orders]);
    expect.soft(uniq(notes).filter((n) => /PROBLEM|inert|no visible focus|off screen|expected|could not/.test(n)), `${vp.name} keyboard problems`).toEqual([]);
  });
}

// ---------------------------------------------------------------- captions (muted), tide line, no timer, reward
function catalogue(): string[] {
  const texts: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f === "voice.json" || f === "voiceLines.json") {
        const j = JSON.parse(readFileSync(p, "utf8")) as { lines?: Record<string, { text: string }> };
        for (const l of Object.values(j.lines ?? {})) texts.push(l.text);
      }
    }
  };
  walk("src");
  return texts;
}
const toRe = (t: string) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[a-zA-Z0-9_]+\}/g, ".+")}$`);

test("QA level-1 round muted: every caption from the catalogue and in the live region, tide line only moves on solved items, no timer, misses not punished, reward layout", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop");
  test.setTimeout(1_200_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    const w = window as unknown as { __caps: string[]; __sub: string[] };
    w.__caps = [];
    w.__sub = [];
    const tick = () => {
      const live = document.querySelector('[data-testid="live-caption"]')?.textContent?.trim() ?? "";
      if (live && w.__caps.at(-1) !== live) w.__caps.push(live);
      for (const p of Array.from(document.querySelectorAll(".subtitle p, [data-testid=speech-bubble], .speech-bubble"))) {
        const t = p.textContent?.trim() ?? "";
        if (t && w.__sub.at(-1) !== t) w.__sub.push(t);
      }
    };
    new MutationObserver(tick).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await seedState(page, 0);
  await page.goto(`/play/${ID}`);
  const begin = page.getByTestId("story-begin");
  if (await begin.waitFor({ state: "visible", timeout: 20_000 }).then(() => true, () => false)) await begin.click({ force: true });
  // let the whole muted intro play (no skip) so every story line is captioned
  await settled(page);
  const notes: string[] = [];
  const seaLog: string[] = [];
  const outroFacts: string[] = [];
  let solved = 0;
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    await settled(page);
    const ex = await currentEx(page);
    const sea0 = await page.getByTestId("tide-line").getAttribute("data-sea");
    const stars0 = await page.getByTestId("stars").getAttribute("data-done");
    if (Number(sea0) !== solved) notes.push(`PROBLEM item ${i} ${formOf(ex)}: tide data-sea=${sea0}, expected ${solved}`);
    seaLog.push(`item ${i} ${formOf(ex)}: sea=${sea0} stars=${stars0} width=${await page.locator(".rp-tide-sea").evaluate((e) => (e as HTMLElement).style.width)}`);
    if (i === 1) {
      // idle: nothing moves on its own, nothing is submitted (no timer)
      await page.waitForTimeout(25_000);
      const still = { ex: await screen(page).getAttribute("data-exercise"), sea: await page.getByTestId("tide-line").getAttribute("data-sea") };
      if (still.ex !== ex.id || still.sea !== sea0) notes.push(`PROBLEM: after 25 s idle the item or tide changed (${JSON.stringify(still)})`);
      seaLog.push(`  idle 25 s: exercise same=${still.ex === ex.id} sea=${still.sea}`);
    }
    if (i === 1 || i === 3) {
      await missTap(page, ex, 1);
      await page.getByTestId("helper").waitFor({ timeout: 20_000 }).catch(() => notes.push(`PROBLEM item ${i}: no helper after miss 1`));
      const helperText = (await page.getByTestId("helper").textContent().catch(() => "")) ?? "";
      seaLog.push(`  miss 1 helper: "${helperText.trim().slice(0, 120)}"`);
      await settled(page);
      seaLog.push(`  after miss 1: sea=${await page.getByTestId("tide-line").getAttribute("data-sea")} stars=${await page.getByTestId("stars").getAttribute("data-done")}`);
      await missTap(page, ex, 2);
      await answering(page);
      await expect(page.locator(".is-model").first()).toBeVisible({ timeout: 25_000 });
      seaLog.push(`  after miss 2: sea=${await page.getByTestId("tide-line").getAttribute("data-sea")} stars=${await page.getByTestId("stars").getAttribute("data-done")}`);
      if (ex.answer.kind === "choice" || ex.answer.kind === "number") await clickish(page, '[data-testid="choice"].is-model');
      else await clickish(page, '[data-testid="done"]');
    } else await solveTap(page, ex);
    // the field-guide fact is announced (live region text) and printed
    await expect(page.getByTestId("guide-page")).toBeVisible({ timeout: 10_000 }).catch(() => notes.push(`PROBLEM item ${i}: no guide page`));
    const fact = GUIDE_FACTS[pageOf(ex)] ?? "";
    // (builder, review fix QA-L5) the fact comes after the praise, not with it: in the board's live region or as the
    // caption of Ripple reading it; the round's last page is read in the outro (checked with the captions below)
    const factSeen = async () => `${(await page.locator(".rp-stage-area > p[aria-live]").allTextContents().catch(() => [])).join(" ")} ${await page.getByTestId("live-caption").textContent().catch(() => "")}`;
    const seen = ex.closer ? true : await expect.poll(factSeen, { timeout: 15_000 }).toContain(fact).then(() => true, () => false);
    if (ex.closer) outroFacts.push(fact);
    const liveTexts = [await factSeen()];
    if (!seen) notes.push(`PROBLEM item ${i}: fact "${fact}" not in the guide live region (${JSON.stringify(liveTexts)})`);
    solved++;
    await waitNext(page, ex.id);
    if ((await screen(page).count()) > 0) {
      await answering(page).catch(() => undefined);
      const sea1 = await page.getByTestId("tide-line").getAttribute("data-sea").catch(() => null);
      if (sea1 !== null && Number(sea1) !== solved) notes.push(`PROBLEM after item ${i}: tide data-sea=${sea1}, expected ${solved}`);
    }
  }
  // outro (muted, unskipped) and reward
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(1500);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(600);
    const p = await buttonProblems(page);
    notes.push(...p.map((x) => `reward ${vp.name}: ${x}`));
    await page.screenshot({ path: `${OUT}/reward-${vp.name}.png` });
  }
  const caps = await page.evaluate(() => (window as unknown as { __caps: string[] }).__caps);
  const subs = await page.evaluate(() => (window as unknown as { __sub: string[] }).__sub);
  const res = catalogue().map(toRe);
  const unknown = caps.filter((c) => !res.some((r) => r.test(c)));
  const rpLines = JSON.parse(readFileSync("src/games/rock-pool-rangers/voice.json", "utf8")).lines as Record<string, { text: string }>;
  const mustSee = ["rp.story.1", "rp.story.2", "rp.story.3", "rp.story.4", "rp.story.end1", "rp.story.end2", "rp.story.end3", "rp.story.mid1", "rp.story.mid3"];
  const missing = mustSee.filter((k) => !caps.includes(rpLines[k]!.text));
  const subOnly = subs.filter((s) => !caps.includes(s));
  for (const f of outroFacts) if (!caps.includes(f)) notes.push(`PROBLEM last page's fact "${f}" not read in the outro`);
  log("captions-tide", ["captions (live region, in order):", ...caps.map((c) => `  ${c}`), "", "not in any voice catalogue:", ...unknown, "", "story/between lines missing from the live region:", ...missing, "", "visible caption text never in the live region:", ...uniq(subOnly), "", "tide/stars:", ...seaLog, "", "notes:", ...notes]);
  expect.soft(missing, "story and between lines captioned in the live region").toEqual([]);
  expect.soft(unknown, "captions match the catalogue").toEqual([]);
  expect.soft(notes.filter((n) => n.startsWith("PROBLEM") || /CENTRE|outside|scrolls|px \(/.test(n)), "round problems").toEqual([]);
});

// ---------------------------------------------------------------- reduced motion
test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("QA reduced motion: no looping motion, tide line jumps, pop-up still, worked model visible without motion (incl. Ready)", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "desktop");
    test.setTimeout(900_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    const notes: string[] = [];
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
      const t = (a.effect as KeyframeEffect | null)?.target as HTMLElement | null;
      const timing = a.effect?.getComputedTiming();
      return `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String((t.className as unknown as { baseVal?: string })?.baseVal ?? t.className).split(" ")[0]}` : "?"} (dur ${timing?.duration}, iter ${timing?.iterations})`;
    }));
    for (const [level, form] of [[1, "fish1"], [4, "fishes"], [7, "chain"], [0, "shell"], [3, "kinds"]] as [number, Form][]) {
      const ex = await startAt(page, level, form);
      await page.waitForTimeout(1200);
      notes.push(`${form} idle running animations: ${JSON.stringify(await running())}`);
      const td = await page.locator(".rp-tide-sea").evaluate((e) => getComputedStyle(e).transitionDuration);
      notes.push(`${form} tide transition-duration: ${td}`);
      await missTap(page, ex, 1);
      await settled(page);
      await missTap(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(1500);
      const model = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".is-model")).filter((e) => e.getBoundingClientRect().width > 0).map((e) => {
        const cs = getComputedStyle(e);
        return { tid: e.dataset.testid ?? e.className.split(" ")[0], outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow.slice(0, 80), filter: cs.filter, anim: cs.animationName };
      }));
      notes.push(`${form} model look: ${JSON.stringify(model)}`);
      const ready = model.find((m) => m.tid === "done");
      if (ready && ready.outline.startsWith("none") && (ready.shadow === "none" || /rgba\(0, 0, 0, 0\)/.test(ready.shadow) || !/255, 212, 59/.test(ready.shadow))) notes.push(`PROBLEM ${form}: Ready in the worked model has no static highlight under reduced motion (outline ${ready.outline}, shadow ${ready.shadow})`);
      await page.screenshot({ path: `${OUT}/rm-${form}-model.png` });
      if (ex.answer.kind === "choice" || ex.answer.kind === "number") await clickish(page, '[data-testid="choice"].is-model');
      else await clickish(page, '[data-testid="done"]');
      await page.getByTestId("guide-page").waitFor({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(150);
      notes.push(`${form} celebrating running animations: ${JSON.stringify(await running())}`);
      const popAnim = await page.locator('[data-testid="guide-page"]').evaluate((e) => getComputedStyle(e).animationName).catch(() => "n/a");
      notes.push(`${form} pop-up animation-name: ${popAnim}`);
      await page.screenshot({ path: `${OUT}/rm-${form}-solved.png` });
      await waitNext(page, ex.id);
    }
    const longLoops = notes.filter((n) => /running animations/.test(n) && /iter Infinity|dur [2-9]\d{2,}|dur \d{4,}/.test(n));
    log("reduced-motion", [...notes, "", "suspect (infinite or long animations under reduced motion):", ...longLoops]);
    expect.soft(notes.filter((n) => n.startsWith("PROBLEM")), "reduced motion problems").toEqual([]);
  });
});

// ---------------------------------------------------------------- screen-reader names, leaks, contrast
const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!); };
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

test("QA screen-reader names (no answer leaks before solving), field-guide fact announced, contrast of text and state marks", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop");
  test.setTimeout(1_200_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const notes: string[] = [];
  const contrast: string[] = [];
  for (const [level, form] of FORMS) {
    const ex = await startAt(page, level, form);
    const snap = await screen(page).ariaSnapshot().catch((e: Error) => `ariaSnapshot failed: ${e.message}`);
    writeFileSync(`${OUT}/aria-${form}.yml`, snap);
    const names = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".rp-wrap button, .tray button")).map((b) => b.getAttribute("aria-label") ?? ""));
    // leaks: no state words before any answer
    for (const n of names) if (/glowing|right!|checked|: a fish|not a fish|kinds$/.test(n) && !/kinds?$/.test(n.replace(/^\d+ /, ""))) notes.push(`PROBLEM ${form}: possible leak before answering: "${n}"`);
    const unlabeled = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("button")).filter((b) => b.getBoundingClientRect().width > 0 && !(b.getAttribute("aria-label") || b.textContent?.trim())).map((b) => b.outerHTML.slice(0, 80)));
    if (unlabeled.length) notes.push(`PROBLEM ${form}: buttons without a name: ${unlabeled.join(" | ")}`);
    notes.push(`${form} names: ${names.join(" || ")}`);
    // contrast: text in the board/tray/strip
    const samples = await page.evaluate(() => {
      const parse = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);
      const bgOf = (el: Element | null): { c: number[]; note: string } => {
        const layers: number[][] = [];
        let note = "";
        for (let p = el; p; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.backgroundImage !== "none" && !note) note = `gradient/image on ${p.tagName.toLowerCase()}.${String(p.className).split(" ")[0]}`;
          const c = parse(cs.backgroundColor);
          if (c.length >= 3 && (c[3] ?? 1) > 0) { layers.push(c); if ((c[3] ?? 1) >= 1) break; }
        }
        let out = [255, 255, 255];
        for (const l of layers.reverse()) { const a = l[3] ?? 1; out = out.map((v, i) => v * (1 - a) + l[i]! * a); }
        return { c: out, note };
      };
      const res: { sel: string; text: string; fg: number[]; bg: number[]; size: string; weight: string; note: string; opacity: string; stroke: number; strokeFg: number[]; inactive: boolean }[] = [];
      for (const s of [".rp-card-text", ".rp-bin-word", ".rp-slot-tag", ".rp-sign", ".rp-guide-n", ".rp-chip-word", ".rp-ready-word", ".rp-num .numeral", ".rp-eater-q", ".rp-deck-n", ".prompt-pill", ".level-chip"]) {
        const e = document.querySelector<HTMLElement>(s);
        if (!e || e.getBoundingClientRect().width < 1) continue;
        const cs = getComputedStyle(e);
        let op = 1;
        for (let p: HTMLElement | null = e; p; p = p.parentElement) op *= Number(getComputedStyle(p).opacity);
        const b = bgOf(e);
        res.push({ sel: s, text: (e.textContent ?? "").trim().slice(0, 30), fg: parse(cs.color), bg: b.c, size: cs.fontSize, weight: cs.fontWeight, note: b.note, opacity: String(op), stroke: parseFloat(cs.getPropertyValue("-webkit-text-stroke-width")) || 0, strokeFg: parse(cs.getPropertyValue("-webkit-text-stroke-color")), inactive: !!e.closest("[aria-disabled='true'], :disabled") });
      }
      return res;
    });
    for (const s of samples) {
      // (integration, D-055) WCAG 1.4.3 exempts inactive controls; and the shared white numerals and "Ready!" carry a
      // dark outline (-webkit-text-stroke ≥ 1.5 px), so for those the outline is what must contrast with the background.
      if (s.inactive) continue;
      const r = s.stroke >= 1.5 ? Math.max(ratio(s.fg, s.bg), ratio(s.strokeFg, s.bg)) : ratio(s.fg, s.bg);
      const large = parseFloat(s.size) >= 24 || (parseFloat(s.size) >= 18.66 && Number(s.weight) >= 700);
      const need = large ? 3 : 4.5;
      contrast.push(`${form} ${s.sel} "${s.text}" ${s.size}/${s.weight} fg rgb(${s.fg.slice(0, 3).join(",")}) on rgb(${s.bg.map(Math.round).join(",")}) = ${r.toFixed(2)}:1 (need ${need})${s.note ? ` [${s.note}]` : ""}${s.opacity !== "1" ? ` opacity ${s.opacity}` : ""}${r < need ? "  <-- LOW" : ""}`);
    }
    // field-guide fact announcement after solving
    if (["shell1", "tide", "kinds", "promise"].includes(form)) {
      await solveTap(page, ex);
      await page.getByTestId("guide-page").waitFor({ timeout: 10_000 });
      // (builder, review fix QA-L5) the fact is announced after the praise, not with it: by the board's live region,
      // or as the caption of Ripple reading it; wait for either
      // (the round's last page, the promise's, is read in the outro: the board is gone by then, see the muted-round test)
      const factText = GUIDE_FACTS[pageOf(ex)] ?? "§";
      const both = async () => `${await page.locator(".rp-stage-area > p[aria-live]").textContent({ timeout: 2000 }).catch(() => "")} ${await page.getByTestId("live-caption").textContent({ timeout: 2000 }).catch(() => "")}`;
      if (!ex.closer) await expect.poll(both, { timeout: 15_000 }).toContain(factText).catch(() => undefined);
      const live = ex.closer ? `(read in the outro) ${factText}` : await both();
      const visibleFact = await page.locator(".rp-page-words").textContent({ timeout: 2000 }).catch(() => "");
      notes.push(`${form} guide live region: "${live}" | printed: "${visibleFact}"`);
      if (!live?.includes(GUIDE_FACTS[pageOf(ex)] ?? "§")) notes.push(`PROBLEM ${form}: fact not in live region`);
      const globalLive = await page.getByTestId("live-caption").textContent();
      notes.push(`${form} app live caption at the same moment: "${globalLive}"`);
      await waitNext(page, ex.id);
    }
  }
  // non-text contrast: fixed design colours read from the CSS
  const nonText = await page.evaluate(() => {
    const probe = (cls: string, parent = document.body) => { const e = document.createElement("span"); e.className = cls; parent.appendChild(e); const cs = getComputedStyle(e); const r = { bg: cs.backgroundColor, img: cs.backgroundImage, border: cs.borderColor }; e.remove(); return r; };
    return { tide: probe("rp-tide"), sea: probe("rp-tide-sea"), mark: probe("rp-pick-mark") };
  });
  contrast.push(`non-text: ${JSON.stringify(nonText)}`);
  contrast.push(`tide sea #5fb8e6 vs sand #f3dfa8: ${ratio([0x5f, 0xb8, 0xe6], [0xf3, 0xdf, 0xa8]).toFixed(2)}:1; sea foam #e8f7ff vs sand: ${ratio([0xe8, 0xf7, 0xff], [0xf3, 0xdf, 0xa8]).toFixed(2)}:1; sea vs ink border: ${ratio([0x5f, 0xb8, 0xe6], [0x2b, 0x21, 0x40]).toFixed(2)}:1`);
  contrast.push(`pick mark #5fb8e6 vs picked card #e3f4ff: ${ratio([0x5f, 0xb8, 0xe6], [0xe3, 0xf4, 0xff]).toFixed(2)}:1 (mark has 3px ink border)`);
  contrast.push(`picked fish card border #2a78b5 vs white: ${ratio([0x2a, 0x78, 0xb5], [255, 255, 255]).toFixed(2)}:1; unpicked border ink`);
  contrast.push(`slot tag #4f6a1f vs chain row #eef8e4: ${ratio([0x4f, 0x6a, 0x1f], [0xee, 0xf8, 0xe4]).toFixed(2)}:1`);
  contrast.push(`lit arrow #b07f00 vs chain row #eef8e4: ${ratio([0xb0, 0x7f, 0x00], [0xee, 0xf8, 0xe4]).toFixed(2)}:1; unlit ink: ${ratio([0x2b, 0x21, 0x40], [0xee, 0xf8, 0xe4]).toFixed(2)}:1`);
  contrast.push(`dots ink at 55% on white ≈ rgb(${[0x2b, 0x21, 0x40].map((v) => Math.round(v * 0.55 + 255 * 0.45)).join(",")}): ${ratio([0x2b, 0x21, 0x40].map((v) => v * 0.55 + 255 * 0.45), [255, 255, 255]).toFixed(2)}:1`);
  contrast.push(`model gold border #b07f00 vs white: ${ratio([0xb0, 0x7f, 0x00], [255, 255, 255]).toFixed(2)}:1`);
  log("sr-names", notes);
  log("contrast", contrast);
  expect.soft(notes.filter((n) => n.startsWith("PROBLEM")), "screen-reader problems").toEqual([]);
  expect.soft(contrast.filter((c) => c.includes("<-- LOW")), "text contrast").toEqual([]);
});

// ---------------------------------------------------------------- follow-up: bigger sorts (deck), picture sizes, edges
const DECK_CASES: [number, Form, number][] = [[3, "shell", 4], [5, "legs", 4], [6, "promise", 5]];
for (const vp of [VIEWPORTS[2]!, VIEWPORTS[1]!, VIEWPORTS[0]!, VIEWPORTS[3]!]) {
  test(`QA follow-up ${vp.name}: 4-5 card sorts (deck mode) by keyboard, picture and label sizes, pool art scale`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "desktop sets the viewport");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    const notes: string[] = [];
    for (const [level, form, n] of DECK_CASES) {
      const tag = `${vp.name} L${level} ${form}`;
      const ex = await startAt(page, level, form, (e) => e.answer.kind === "match" && e.answer.items.length >= n);
      if (ex.answer.kind !== "match") throw new Error("match");
      await page.waitForTimeout(500);
      const m = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="card"]'));
        return {
          items: cards.length,
          deck: !!document.querySelector(".rp-sort-card.is-deck"),
          sizes: cards.map((c) => { const r = c.getBoundingClientRect(); const pic = c.querySelector<HTMLElement>(".rp-card-pic"); const txt = c.querySelector<HTMLElement>(".rp-card-text"); return `${Math.round(r.width)}x${Math.round(r.height)} pic=${pic && getComputedStyle(pic).display !== "none" ? `${Math.round(pic.getBoundingClientRect().width)}x${Math.round(pic.getBoundingClientRect().height)}` : "HIDDEN"} text=${txt ? getComputedStyle(txt).fontSize : "-"}`; }),
          bins: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="bin"]')).map((b) => { const r = b.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }),
        };
      });
      notes.push(`${tag}: ${ex.answer.items.length} items, deck=${m.deck}, visible cards=${m.items}, cards ${m.sizes.join(" | ")}, bins ${m.bins.join(" ")}`);
      if (m.sizes.some((x) => x.includes("HIDDEN"))) notes.push(`NOTE ${tag}: card pictures hidden (words only)`);
      await page.screenshot({ path: `${OUT}/fu-${vp.name}-${form}-start.png` });
      // keyboard through the whole sort (deck shows one card at a time)
      const kn: string[] = [];
      for (const it of ex.answer.items) {
        await tabTo(page, sel("card", it.id), kn, tag);
        await page.keyboard.press("Enter");
        await page.waitForTimeout(80);
        await tabTo(page, sel("bin", ex.answer.pairs[it.id]!), kn, tag);
        await page.keyboard.press("Enter");
        await expect(page.locator(sel("placed", it.id))).toBeVisible();
        await page.waitForTimeout(80);
        const a = await activeIs(page);
        if (!/^(card|done)/.test(a)) kn.push(`${tag}: after placing ${it.id} focus on ${a}`);
      }
      await page.waitForTimeout(300);
      const chips = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="placed"]')).map((c) => { const r = c.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }));
      notes.push(`${tag}: placed chips ${chips.join(" ")}`);
      await page.screenshot({ path: `${OUT}/fu-${vp.name}-${form}-placed.png` });
      notes.push(...uniq(kn));
      await tabTo(page, '[data-testid="done"]', notes, tag);
      await page.keyboard.press("Enter");
      await waitNext(page, ex.id);
    }
    for (const [level, form] of [[3, "kinds"], [6, "compare"]] as [number, Form][]) {
      const tag = `${vp.name} L${level} ${form}`;
      const ex = await startAt(page, level, form);
      const pools = await page.evaluate(() => Array.from(document.querySelectorAll<SVGSVGElement>("svg.rp-pool-art")).map((s) => Math.round(s.getBoundingClientRect().width)));
      const scale = pools.map((w) => `pool ${w}px wide -> animal ~${Math.round((38 * w) / 200)}px, model numeral ~${((11 * w) / 200).toFixed(1)}px`);
      notes.push(`${tag}: ${scale.join("; ")}`);
      if (pools.some((w) => (11 * w) / 200 < 12)) notes.push(`NOTE ${tag}: worked-model numerals render under 12 px`);
      if (pools.some((w) => (38 * w) / 200 < 32)) notes.push(`NOTE ${tag}: countable animals render under 32 px`);
      const nums = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('.rp-num, [data-testid="choice"]')).map((b) => { const r = b.getBoundingClientRect(); return `${b.dataset.value}: x ${Math.round(r.left)}-${Math.round(r.right)} of ${innerWidth}`; }));
      notes.push(`${tag}: buttons ${nums.join(" | ")}`);
      await solveTap(page, ex);
      await waitNext(page, ex.id);
    }
    // chain arrows
    await startAt(page, 7, "chain");
    const arrows = await page.evaluate(() => Array.from(document.querySelectorAll<SVGElement>(".rp-arrow")).map((a) => { const r = a.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }));
    const slots = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="slot"]')).map((a) => Math.round(a.getBoundingClientRect().width)));
    notes.push(`${vp.name} chain: arrows ${arrows.join(" ")}, slots ${slots.join(" ")} px`);
    log(`followup-${vp.name}`, notes);
  });
}

// ---------------------------------------------------------------- defects found by the QA review (these FAIL until fixed)
test.describe("QA defects", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "desktop sets the viewport"));

  test("D1 Ranger's Promise card words stay inside the card and the picture is shown (915x412, 390x844)", async ({ page }) => {
    test.setTimeout(600_000);
    const bad: string[] = [];
    for (const vp of [VIEWPORTS[1]!, VIEWPORTS[0]!]) {
      await page.setViewportSize(vp);
      await startAt(page, 6, "promise", (e) => e.answer.kind === "match" && e.answer.items.length >= 5);
      await page.waitForTimeout(500);
      bad.push(...(await page.evaluate((name) => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="card"]')).flatMap((c) => {
        const out: string[] = [];
        const r = c.getBoundingClientRect();
        const t = c.querySelector<HTMLElement>(".rp-card-text")!.getBoundingClientRect();
        if (t.top < r.top + 3 || t.bottom > r.bottom - 3) out.push(`${name} "${c.getAttribute("aria-label")?.split(".")[0]}": words ${Math.round(t.top)}-${Math.round(t.bottom)} spill out of card ${Math.round(r.top)}-${Math.round(r.bottom)}`);
        const pic = c.querySelector<HTMLElement>(".rp-card-pic")!;
        if (getComputedStyle(pic).display === "none") out.push(`${name} "${c.getAttribute("aria-label")?.split(".")[0]}": picture hidden, words only`);
        return out;
      }), vp.name)));
    }
    expect(bad).toEqual([]);
  });

  test("D2 countable pictures are big enough on short screens: sorting-card animals >= 32 px, two-pool animals >= 32 px, model numerals >= 12 px (863x360)", async ({ page }) => {
    test.setTimeout(600_000);
    await page.setViewportSize(VIEWPORTS[2]!);
    const bad: string[] = [];
    await startAt(page, 5, "legs", (e) => e.answer.kind === "match" && e.answer.items.length >= 4);
    await page.waitForTimeout(800); // let the pop-in (scale) animation finish before measuring
    for (const h of await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="card"] .rp-card-pic')).map((p) => Math.round(p.getBoundingClientRect().height)))) if (h < 32) bad.push(`legs card picture ${h}px tall`);
    await startAt(page, 6, "compare");
    await page.waitForTimeout(800);
    for (const w of await page.evaluate(() => Array.from(document.querySelectorAll<SVGSVGElement>("svg.rp-pool-art")).map((s) => s.getBoundingClientRect().width))) {
      if ((38 * w) / 200 < 32) bad.push(`two pools: animals ~${Math.round((38 * w) / 200)}px`);
      if ((11 * w) / 200 < 12) bad.push(`two pools: model numerals ~${((11 * w) / 200).toFixed(1)}px`);
    }
    expect(bad).toEqual([]);
  });

  // D3 is the shared reward line, fixed at integration (GameRunner speaks a world-neutral sticker line, 48d6523).
  test("D3 the reward speaks this world's badge, not another world's sticker", async ({ page }) => {
    test.setTimeout(400_000);
    await page.setViewportSize(VIEWPORTS[4]!);
    const ex = await startAt(page, 0, "promise");
    await solveTap(page, ex);
    await page.getByTestId("outro-skip").click({ force: true, timeout: 30_000 }).catch(() => undefined);
    await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 90_000 });
    const caps: string[] = [];
    for (let i = 0; i < 40; i++) {
      const c = (await page.getByTestId("live-caption").textContent()) ?? "";
      if (c && caps.at(-1) !== c) caps.push(c);
      await page.waitForTimeout(250);
    }
    expect(caps.join(" | ")).not.toContain("Counting Champ");
  });
});

test.describe("QA defects (reduced motion)", () => {
  test.use({ reducedMotion: "reduce" });
  test("D4 under reduced motion the worked model's Ready button gets the same visible static marker as glowing cards", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "desktop");
    test.setTimeout(400_000);
    await page.setViewportSize(VIEWPORTS[4]!);
    const ex = await startAt(page, 4, "fishes");
    await missTap(page, ex, 1);
    await settled(page);
    await missTap(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(1500);
    const outline = await page.locator('[data-testid="done"].is-model').evaluate((e) => getComputedStyle(e).outlineStyle);
    expect(outline, "Ready in the model has an outline (cards get 6px dashed gold)").not.toBe("none");
  });
});
