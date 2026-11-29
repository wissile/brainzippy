import { mkdirSync, writeFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { toyboxRobots } from "../src/games/toybox-robots/definition";
import { BAND, danceOf, modeOf, partyFormOf, type Mode } from "../src/games/toybox-robots/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA probe for Toggle's Toybox Robots (not the builder's spec). Desktop project only; viewports set
 * explicitly. Each test writes its findings to reviewDir("toybox-robots-qa")/<name>.json and soft-fails on defects:
 * controls off screen / covered / < 64 px, page scroll, characters (Toggle, Puff, the robot) drawn over cards, rugs,
 * charts or dance rows, focus after misses, inert Tab stops, focus rings (visible, not clipped), accessible-name leaks,
 * live regions, reduced motion (the robot's result still shows), contrast and console errors. Synthetic state only.
 */
const REVIEW = reviewDir("toybox-robots-qa");
mkdirSync(REVIEW, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
type Way = "tap" | "keyboard";
const SEED = 9311;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const textOf = (ex: Exercise, id: string) => (ex.answer.kind === "sequence" ? ex.answer.pieces.find((p) => p.id === id)?.text ?? id : id);
const stamps = (ex: Exercise) => modeOf(ex) === "dance2" || modeOf(ex) === "party";

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "toybox-robots": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
async function helperGone(page: Page) {
  await page.getByTestId("helper").waitFor({ state: "detached", timeout: 25_000 }).catch(() => undefined);
}
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true, seed = SEED) {
  let ex: Exercise | undefined;
  let s = seed;
  for (; s < seed + 80 && !ex; s++) ex = buildRound(toyboxRobots, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} item at level ${level}`);
  const round = buildRound(toyboxRobots, { level, seed: s });
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "toybox-robots", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/toybox-robots");
  await press(page, '[data-testid="start-game"]');
  await ready(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function nextExercise(page: Page, id: string) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 45_000 }).not.toBe(id);
}
async function activate(page: Page, selector: string, way: Way) {
  if (way === "keyboard") {
    const loc = page.locator(selector).first();
    await loc.focus();
    await page.keyboard.press("Enter");
    return page.waitForTimeout(150);
  }
  return press(page, selector);
}
async function place(page: Page, ex: Exercise, ids: string[], way: Way) {
  for (const id of ids) await activate(page, sel("piece", stamps(ex) ? textOf(ex, id) : id), way);
}
/** A typical wrong answer (as in the builder's spec, but drivable by keyboard). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2, way: Way = "tap", submit = true) {
  const a = ex.answer;
  if (a.kind === "sequence") {
    const slots = await page.getByTestId("slot").evaluateAll((els) => els.map((e) => e.getAttribute("data-value") ?? ""));
    if (modeOf(ex) === "order") {
      const needed = a.order.filter((_, i) => slots[i] === "");
      await place(page, ex, [...needed.slice(1), needed[0]!], way);
    } else if (modeOf(ex) === "dance2") {
      const want = a.order.map((id) => textOf(ex, id));
      const kinds = [...new Set(a.pieces.map((p) => p.text!))];
      const others = kinds.filter((k) => !want.includes(k));
      const seq = want[0] !== want[1] ? [want[1]!, want[0]!] : [others[0]!, others[1] ?? others[0]!];
      const ids = seq.map((k) => a.pieces.find((p) => p.text === k)!.id);
      await place(page, ex, ids.filter((_, i) => slots[i] === ""), way);
    } else {
      const first = textOf(ex, a.order[0]!);
      const other = ({ u: "d", d: "u", l: "r", r: "l" } as Record<string, string>)[first]!;
      await place(page, ex, [`${other}1`], way);
    }
    if (submit) return activate(page, '[data-testid="done"]', way);
    return;
  }
  if (a.kind !== "choice") throw new Error("choice");
  const right = [a.correct, ...(a.also ?? [])];
  return activate(page, sel("choice", a.options.filter((o) => !right.includes(o.id))[n - 1]!.id), way);
}

/** Layout audit: controls, page scroll, characters over content, robot over content, focus-ring room. */
const audit = (page: Page) =>
  page.evaluate(() => {
    const out = { controls: [] as string[], scroll: "", charOver: [] as string[], robotOver: [] as string[], ringClipped: [] as string[], promptClipped: "" };
    const desc = (e: Element) => `${(e as HTMLElement).dataset?.testid ?? e.tagName.toLowerCase()}.${String(e.getAttribute("class") ?? "").split(" ").filter(Boolean)[0] ?? ""}${(e as HTMLElement).dataset?.value ? `[${(e as HTMLElement).dataset.value}]` : ""}`;
    const sw = document.documentElement.scrollWidth, shh = document.documentElement.scrollHeight;
    if (sw > innerWidth + 1 || shh > innerHeight + 1) out.scroll = `page ${sw}×${shh} in ${innerWidth}×${innerHeight}`;
    const root = document.querySelector('[data-testid="game-screen"]');
    if (!root) return out;
    for (const e of Array.from(root.querySelectorAll<HTMLElement>("button"))) {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      if (r.width === 0 || r.height === 0 || cs.visibility === "hidden") continue;
      const name = desc(e);
      const chrome = !e.closest('[data-testid="tr-board"]') && !e.closest(".tray");
      const min = chrome ? 43.5 : 63.5;
      if (Math.min(r.width, r.height) < min) out.controls.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)} px`);
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { out.controls.push(`${name}: off screen (${Math.round(r.left)},${Math.round(r.top)})-(${Math.round(r.right)},${Math.round(r.bottom)})`); continue; }
      for (const [fx, fy] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]] as const) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !(hit === e || e.contains(hit))) { out.controls.push(`${name}: point ${fx},${fy} covered by ${hit ? desc(hit) : "nothing"}`); break; }
      }
      // focus ring room: global ring is a 9 px box-shadow; world ring 5 px outline + 3 px offset
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX === "visible" && acs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        const cut = Math.max(ar.left - (r.left - 8), r.right + 8 - ar.right, ar.top - (r.top - 8), r.bottom + 8 - ar.bottom);
        if (cut > 2) { out.ringClipped.push(`${name}: ${Math.round(cut)} px cut by ${desc(a)}`); break; }
      }
    }
    // visible bounds of an SVG character: union of its drawn shapes
    const drawn = (host: Element | null): DOMRect | null => {
      if (!host) return null;
      const shapes = Array.from(host.querySelectorAll("path, circle, ellipse, rect, polygon, line, use"));
      let l = Infinity, t = Infinity, rr = -Infinity, b = -Infinity;
      for (const s of shapes) {
        const q = s.getBoundingClientRect();
        if (q.width === 0 && q.height === 0) continue;
        const st = getComputedStyle(s);
        if (st.visibility === "hidden" || st.display === "none") continue;
        l = Math.min(l, q.left); t = Math.min(t, q.top); rr = Math.max(rr, q.right); b = Math.max(b, q.bottom);
      }
      return l === Infinity ? null : new DOMRect(l, t, rr - l, b - t);
    };
    const inter = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const content = Array.from(document.querySelectorAll<HTMLElement>('.tr-chart, .tr-dancerow .tr-move, .tr-hopcard, .tr-rug, .tr-party-rug, .tr-goal-frame, .tr-built svg, .tr-press, [data-testid="tr-board"] button, .tray button, .prompt-pill'));
    const chars: [string, Element | null][] = [["Toggle", document.querySelector(".mascot-slot")], ["Puff", document.querySelector('[data-testid="helper"] .helper-char')], ["helper bubble", document.querySelector(".helper-bubble")], ["mascot bubble", document.querySelector(".mascot-bubble")]];
    for (const [who, host] of chars) {
      if (!host) continue;
      const cr = who.includes("bubble") ? (host.getBoundingClientRect().width ? host.getBoundingClientRect() : null) : drawn(host);
      if (!cr) continue;
      if (who.includes("bubble") && (getComputedStyle(host).opacity === "0" || !(host.textContent ?? "").trim())) continue;
      for (const c of content) {
        if (host.contains(c) || c.contains(host)) continue;
        const r = c.getBoundingClientRect();
        if (!r.width) continue;
        const f = inter(cr, r) / (r.width * r.height);
        if (f > 0.03) out.charOver.push(`${who} over ${desc(c)} ${Math.round(f * 100)}%`);
      }
    }
    const robot = document.querySelector('[data-testid="robot"]');
    const rb = drawn(robot);
    if (robot && rb) {
      // the square the robot stands on (hop / party) is its own place
      const cx = rb.left + rb.width / 2, cy = rb.top + rb.height * 0.6;
      for (const c of content) {
        if (c.contains(robot) || robot.contains(c)) continue;
        const r = c.getBoundingClientRect();
        if (!r.width) continue;
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom && c.classList.contains("tr-tile")) continue;
        const f = inter(rb, r) / (r.width * r.height);
        if (f > 0.06) out.robotOver.push(`robot over ${desc(c)} ${Math.round(f * 100)}%`);
      }
      for (const c of Array.from(document.querySelectorAll('[data-testid="toy-block"], [data-testid="bobbo"], .tr-foot'))) {
        const r = c.getBoundingClientRect();
        if (!r.width) continue;
        const f = inter(rb, r) / (r.width * r.height);
        if (f > 0.25) out.robotOver.push(`robot over ${desc(c)} ${Math.round(f * 100)}%`);
      }
    }
    const pill = document.querySelector<HTMLElement>(".prompt-text");
    if (pill && (pill.scrollWidth > pill.clientWidth + 1 || pill.scrollHeight > pill.clientHeight + 1) && getComputedStyle(pill).overflow !== "visible") out.promptClipped = `"${pill.textContent}" ${pill.scrollWidth}×${pill.scrollHeight} in ${pill.clientWidth}×${pill.clientHeight}`;
    return out;
  });
type Audit = Awaited<ReturnType<typeof audit>>;

const SWEEP: { level: number; mode: Mode; tag: string; pick?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "first", tag: "first" },
  { level: 4, mode: "order", tag: "order4", pick: (e) => e.answer.kind === "sequence" && e.answer.order.length === 4 },
  { level: 3, mode: "hop", tag: "hop5", pick: (e) => (e.params?.cols ?? 0) === 5 },
  { level: 5, mode: "hop", tag: "hopgrid", pick: (e) => (e.params?.rows ?? 1) > 1 || true },
  { level: 6, mode: "dance", tag: "dance", pick: (e) => danceOf(e).length >= 7 },
  { level: 6, mode: "dance2", tag: "dance2" },
  { level: 3, mode: "remote", tag: "remote" },
  { level: 4, mode: "predict", tag: "predict" },
  { level: 6, mode: "silly", tag: "silly" },
  { level: 7, mode: "swap", tag: "swap" },
  { level: 1, mode: "party", tag: "party1" },
  { level: 3, mode: "party", tag: "party2" },
  { level: 7, mode: "party", tag: "partyblocks" },
];

for (const vp of VIEWPORTS) {
  test(`QA ${vp.name}: start, robot acts out a miss, Puff's hint, worked model: on screen, uncovered, nothing drawn over content`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_500_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const report: Record<string, Audit> = {};
    for (const c of SWEEP) {
      const tag = `${c.tag}`;
      let ex: Exercise;
      try { ex = await startAt(page, c.level, c.mode, c.pick); } catch (e) { report[`${tag} start`] = { controls: [`could not start: ${String(e).slice(0, 120)}`], scroll: "", charOver: [], robotOver: [], ringClipped: [], promptClipped: "" }; continue; }
      await page.waitForTimeout(500);
      report[`${tag} 1start`] = await audit(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-1start.png` });
      await missOnce(page, ex, 1);
      await page.waitForTimeout(1400); // the robot acts the wrong answer out
      report[`${tag} 2acting`] = await audit(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-2acting.png` });
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      report[`${tag} 3helper`] = await audit(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-3helper.png` });
      await ready(page);
      report[`${tag} 4afterhint`] = await audit(page);
      await missOnce(page, ex, 2);
      await answering(page);
      await page.waitForTimeout(900);
      report[`${tag} 5model`] = await audit(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-5model.png` });
    }
    writeFileSync(`${REVIEW}/layout-${vp.name}.json`, JSON.stringify(report, null, 1));
    for (const [k, a] of Object.entries(report)) {
      expect.soft(a.controls, `${vp.name} ${k} controls`).toEqual([]);
      expect.soft(a.scroll, `${vp.name} ${k} scroll`).toBe("");
      expect.soft(a.charOver, `${vp.name} ${k} Toggle/Puff/bubbles over content`).toEqual([]);
      expect.soft(a.robotOver, `${vp.name} ${k} robot over content`).toEqual([]);
      expect.soft(a.ringClipped, `${vp.name} ${k} focus ring clipped`).toEqual([]);
      expect.soft(a.promptClipped, `${vp.name} ${k} prompt clipped`).toBe("");
    }
    expect.soft(errors).toEqual([]);
  });
}

async function tabStops(page: Page, max = 50) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const stops: { id: string; disabled: boolean; name: string; ring: boolean }[] = [];
  let first = "";
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const s = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return null;
      const cs = getComputedStyle(e);
      const id = `${e.dataset.testid ?? e.tagName.toLowerCase()}${e.dataset.value ? `[${e.dataset.value}]` : ""}#${Array.from(document.querySelectorAll("*")).indexOf(e)}`;
      const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || /rgb\(43, 33, 64\) 0px 0px 0px 9px/.test(cs.boxShadow);
      return { id, disabled: e.getAttribute("aria-disabled") === "true" || (e as HTMLButtonElement).disabled, name: e.getAttribute("aria-label") ?? e.textContent?.trim() ?? "", ring };
    });
    if (!s) continue;
    if (s.id === first) break;
    if (!first) first = s.id;
    stops.push(s);
  }
  return stops;
}
const focused = (page: Page) =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    return e && e !== document.body ? { testid: e.dataset.testid ?? e.tagName.toLowerCase(), value: e.dataset.value ?? "", disabled: e.getAttribute("aria-disabled") === "true", out: e.classList.contains("is-out"), model: e.classList.contains("is-model"), name: e.getAttribute("aria-label") ?? "", outline: getComputedStyle(e).outlineStyle, shadow: getComputedStyle(e).boxShadow.slice(0, 60) } : null;
  });

test("QA keyboard-only: every inner game, focus after each miss, Enter in the model, no inert Tab stops, visible focus", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(1_200_000);
  const errors = collectErrors(page);
  const out: Record<string, unknown> = {};
  for (const vp of [VIEWPORTS[4]!, VIEWPORTS[2]!]) {
    await page.setViewportSize(vp);
    for (const c of SWEEP) {
      const tag = `${vp.name} ${c.tag}`;
      const ex = await startAt(page, c.level, c.mode, c.pick);
      await page.waitForTimeout(300);
      const startStops = await tabStops(page);
      // keyboard build: where does focus go once the last card is placed?
      await missOnce(page, ex, 1, "keyboard", false);
      const afterPlace = ex.answer.kind === "sequence" ? await focused(page) : null;
      if (ex.answer.kind === "sequence") await activate(page, '[data-testid="done"]', "keyboard");
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      // what is focused while Puff talks, without moving focus (a Tab walk here would move it and spoil the check below)
      const duringHelper = await focused(page);
      const helperStops = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="game-screen"] button')).filter((b) => b.tabIndex >= 0 && b.getAttribute("aria-disabled") === "true" && b.getBoundingClientRect().width > 0).map((b) => ({ id: `${b.dataset.testid}[${b.dataset.value ?? ""}]`, disabled: true })));
      await ready(page);
      await page.waitForTimeout(500);
      const afterMiss1 = await focused(page);
      await page.screenshot({ path: `${REVIEW}/kb-${vp.name}-${c.tag}-miss1.png` });
      // second miss from wherever focus is now, by keyboard
      await missOnce(page, ex, 2, "keyboard");
      await answering(page);
      await page.waitForTimeout(900);
      const afterMiss2 = await focused(page);
      await page.screenshot({ path: `${REVIEW}/kb-${vp.name}-${c.tag}-model.png` });
      // Enter on what the board focused (no re-focusing by the test)
      await page.keyboard.press("Enter");
      let enterSolves = true;
      await nextExercise(page, ex.id).catch(() => (enterSolves = false));
      let modelStops: Awaited<ReturnType<typeof tabStops>> = [];
      if (!enterSolves) modelStops = await tabStops(page);
      out[tag] = { afterPlace, duringHelper, afterMiss1, afterMiss2, enterSolves, startInert: startStops.filter((s) => s.disabled).map((s) => s.id), helperInert: helperStops.filter((s) => s.disabled).map((s) => s.id), noRing: startStops.filter((s) => !s.ring).map((s) => s.id), modelStops: modelStops.map((s) => `${s.id}${s.disabled ? " (disabled)" : ""}`), startStops: startStops.map((s) => `${s.id}${s.disabled ? " (disabled)" : ""}: ${s.name.slice(0, 80)}`) };
      if (ex.answer.kind === "sequence") expect.soft(afterPlace?.disabled ?? true, `${tag} focus after placing the last card is on a disabled control (${afterPlace?.testid})`).toBe(false);
      expect.soft(afterMiss1, `${tag} focus kept after miss 1`).not.toBeNull();
      expect.soft(afterMiss1?.disabled || afterMiss1?.out, `${tag} focus on a disabled/greyed control after miss 1 (${afterMiss1?.testid}[${afterMiss1?.value}])`).toBe(false);
      expect.soft(afterMiss2?.disabled, `${tag} focus on a disabled control in the model (${afterMiss2?.testid}[${afterMiss2?.value}])`).toBe(false);
      expect.soft(enterSolves, `${tag} Enter on the focused control confirms the model`).toBe(true);
      expect.soft(startStops.filter((s) => s.disabled).map((s) => s.id), `${tag} inert Tab stops at start`).toEqual([]);
      expect.soft(helperStops.filter((s) => s.disabled).map((s) => s.id), `${tag} inert Tab stops while Puff talks`).toEqual([]);
      expect.soft(startStops.filter((s) => !s.ring).map((s) => s.id), `${tag} stops without a focus ring`).toEqual([]);
    }
  }
  writeFileSync(`${REVIEW}/keyboard.json`, JSON.stringify(out, null, 1));
  expect.soft(errors).toEqual([]);
});

test("QA keyboard-only: a whole round from level 4 (every way in by Tab + Enter only, no focus() by the test)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  await setState(page, 3);
  await page.goto("/play/toybox-robots");
  await press(page, '[data-testid="story-begin"]');
  const skip = page.getByTestId("story-skip");
  await skip.or(screen(page)).first().waitFor({ timeout: 30_000 });
  if (await skip.isVisible()) await skip.click({ force: true }).catch(() => undefined);
  const log: string[] = [];
  // Tab to the element matching `want`, then Enter. Returns false if it is never reached.
  const tabTo = async (want: string) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate((w) => !!document.activeElement?.matches(w), want)) { await page.keyboard.press("Enter"); await page.waitForTimeout(150); return true; }
    }
    return false;
  };
  for (let i = 0; i < BAND + 1; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page);
    const id = (await screen(page).getAttribute("data-exercise"))!;
    const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
    const ex = buildRound(toyboxRobots, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
    const a = ex.answer;
    let ok = true;
    if (a.kind === "choice") ok = await tabTo(sel("choice", a.correct));
    else if (a.kind === "sequence") {
      for (const pid of a.order) ok = (await tabTo(sel("piece", stamps(ex) ? textOf(ex, pid) : pid))) && ok;
      ok = (await tabTo('[data-testid="done"]')) && ok;
    }
    log.push(`${modeOf(ex)}${modeOf(ex) === "party" ? partyFormOf(ex) : ""}: ${ok ? "ok" : "NOT REACHED"}`);
    expect.soft(ok, `${modeOf(ex)} reachable by Tab`).toBe(true);
    if (!ok) break;
    await nextExercise(page, ex.id);
  }
  writeFileSync(`${REVIEW}/keyboard-round.json`, JSON.stringify(log, null, 1));
  await expect(page.getByTestId("outro").or(page.getByTestId("achievement")).first()).toBeVisible({ timeout: 60_000 });
  expect.soft(errors).toEqual([]);
});

test("QA semantics: names describe actions without answers, live regions stay mounted, captions match", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const out: Record<string, unknown> = {};
  for (const c of SWEEP) {
    const ex = await startAt(page, c.level, c.mode, c.pick);
    await page.waitForTimeout(300);
    const names = await page.evaluate(() => {
      document.querySelectorAll("[aria-live]").forEach((e, i) => ((e as unknown as { __qa: number }).__qa = i + 1));
      const btn = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tr-board"] button, .tray button')).map((b) => ({ id: b.dataset.value ?? b.dataset.testid ?? "", name: b.getAttribute("aria-label") ?? "", noName: !b.getAttribute("aria-label") && !(b.textContent ?? "").trim() }));
      const imgs = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tr-board"] [role="img"]')).map((e) => e.getAttribute("aria-label") ?? "");
      const sr = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tr-board"] .sr-only')).map((e) => e.textContent ?? "");
      const liveN = document.querySelectorAll("[aria-live]").length;
      return { btn, imgs, sr, liveN, caption: document.querySelector('[data-testid="live-caption"]') !== null };
    });
    const a = ex.answer;
    const leak: string[] = [];
    for (const b of names.btn) if (/correct|right one|the answer|(?<!in the )wrong/i.test(b.name)) leak.push(`${b.id}: ${b.name}`);
    if (a.kind === "choice") {
      // the right option's name must have the same shape as the others (only the thing's own word differs)
      const shape = (n: string) => n.replace(/^(Card \d+: )?[^.]*\./, "").trim();
      const rightName = names.btn.find((b) => b.id === a.correct)?.name ?? "";
      const others = names.btn.filter((b) => b.id !== a.correct && a.options.some((o) => o.id === b.id)).map((b) => shape(b.name));
      if (others.length && !others.includes(shape(rightName))) leak.push(`right option named differently: "${rightName}" vs "${others[0]}"`);
    }
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(600);
    const during = await page.evaluate(() => {
      const live = Array.from(document.querySelectorAll("[aria-live]")).map((e) => ({ qa: (e as unknown as { __qa?: number }).__qa ?? 0, text: (e.textContent ?? "").trim().slice(0, 140) }));
      const caption = document.querySelector('[data-testid="live-caption"]')?.textContent?.trim() ?? "";
      const bubble = (document.querySelector(".helper-bubble") ?? document.querySelector('[data-testid="speech-bubble"]'))?.textContent?.trim() ?? "";
      return { live, caption, bubble };
    });
    await ready(page);
    const after = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tr-board"] button')).map((b) => ({ id: b.dataset.value ?? "", name: b.getAttribute("aria-label") ?? "", out: b.classList.contains("is-out"), dis: b.getAttribute("aria-disabled") })));
    out[c.tag] = { ...names, leak, during, after };
    expect.soft(names.btn.filter((b) => b.noName).map((b) => b.id), `${c.tag} unnamed buttons`).toEqual([]);
    expect.soft(leak, `${c.tag} answer leaks`).toEqual([]);
    expect.soft(names.caption, `${c.tag} live caption mounted`).toBe(true);
    expect.soft(during.live.filter((l) => l.qa === 0).length, `${c.tag} live regions created after mount (should only change text)`).toBe(0);
    expect.soft(during.caption.length, `${c.tag} hint is captioned`).toBeGreaterThan(0);
    if (during.bubble) expect.soft(during.bubble, `${c.tag} bubble text = caption`).toBe(during.caption);
    // tried options say so in their name
    for (const b of after.filter((x) => x.out)) expect.soft(b.name, `${c.tag} greyed ${b.id} name carries its state`).toMatch(/tried|not needed|checked/i);
  }
  writeFileSync(`${REVIEW}/semantics.json`, JSON.stringify(out, null, 1));
  expect.soft(errors).toEqual([]);
});

test("QA reduced motion: the robot's result still shows, model highlighted without animation, no loops", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const out: Record<string, unknown> = {};
  for (const c of SWEEP) {
    const ex = await startAt(page, c.level, c.mode, c.pick);
    const robot = page.getByTestId("robot");
    const before = { pose: await robot.getAttribute("data-pose"), at: await robot.getAttribute("data-at") };
    await missOnce(page, ex, 1);
    await page.waitForTimeout(500);
    const acting = await page.evaluate(() => {
      const r = document.querySelector<HTMLElement>('[data-testid="robot"]');
      return {
        pose: r?.dataset.pose ?? "", at: r?.dataset.at ?? "",
        built: document.querySelector<HTMLElement>('[data-testid="built"]')?.dataset.pieces ?? null,
        gaps: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="dance-gap"]')).map((g) => g.dataset.value ?? ""),
        live: Array.from(document.querySelectorAll('[data-testid="tr-board"] [aria-live]')).map((e) => e.textContent?.trim() ?? "").filter(Boolean),
      };
    });
    await page.screenshot({ path: `${REVIEW}/rm-${c.tag}-acting.png` });
    await ready(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(800);
    const model = await page.evaluate(() => {
      const models = Array.from(document.querySelectorAll<HTMLElement>(".is-model")).filter((e) => e.tagName === "BUTTON").map((e) => {
        const cs = getComputedStyle(e);
        return { el: `${e.dataset.testid}[${e.dataset.value ?? ""}]`, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow.slice(0, 80), anim: cs.animationName };
      });
      const loops = document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
        const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
        return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
      });
      return { models, loops };
    });
    await page.screenshot({ path: `${REVIEW}/rm-${c.tag}-model.png` });
    // focus the model like a keyboard user: is focus distinguishable from the model highlight?
    const m = page.locator('[data-testid="tr-board"] .is-model, .tr-go.is-model').first();
    let focusRing = "";
    if (await m.count()) {
      await m.focus();
      await page.keyboard.press("Shift"); // keyboard modality for :focus-visible
      focusRing = await m.evaluate((e) => { const cs = getComputedStyle(e); return `${cs.outlineStyle} ${cs.outlineColor} | ${cs.boxShadow.slice(0, 60)}`; });
    }
    // solve and check the celebration result is visible at once
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    const solved = await page.evaluate(() => ({ pose: document.querySelector<HTMLElement>('[data-testid="robot"]')?.dataset.pose ?? "", at: document.querySelector<HTMLElement>('[data-testid="robot"]')?.dataset.at ?? "", live: Array.from(document.querySelectorAll('[data-testid="tr-board"] [aria-live]')).map((e) => e.textContent?.trim() ?? "").filter(Boolean) }));
    await page.screenshot({ path: `${REVIEW}/rm-${c.tag}-solved.png` });
    await nextExercise(page, ex.id).catch(() => undefined);
    out[c.tag] = { before, acting, model, focusRing, solved };
    expect.soft(model.loops, `${c.tag} infinite animations under reduced motion`).toEqual([]);
    expect.soft(model.models.filter((x) => x.outline.startsWith("none") && !/rgb/.test(x.shadow)).map((x) => x.el), `${c.tag} model without a static highlight`).toEqual([]);
    expect.soft(acting.live.length + (acting.pose !== before.pose || acting.at !== before.at || (acting.built ?? "") !== "" || acting.gaps.some(Boolean) ? 1 : 0), `${c.tag} robot result shows at once`).toBeGreaterThan(0);
  }
  writeFileSync(`${REVIEW}/reduced-motion.json`, JSON.stringify(out, null, 1));
  expect.soft(errors).toEqual([]);
});

test("QA contrast: board text and control borders against their backgrounds", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(600_000);
  const out: Record<string, string[]> = {};
  const check = () =>
    page.evaluate(() => {
      const parse = (s: string) => { const m = s.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 }; };
      const lum = (c: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const ratio = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) => { const L1 = lum(a), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
      const bgOf = (e: HTMLElement | null) => {
        for (let a = e; a; a = a.parentElement) {
          const s = getComputedStyle(a);
          if (s.backgroundImage !== "none") { const m = s.backgroundImage.match(/rgba?\([^)]+\)/); if (m) return parse(m[0]); }
          const c = parse(s.backgroundColor);
          if (c.a > 0.5) return c;
        }
        return { r: 255, g: 255, b: 255, a: 1 };
      };
      const bad: string[] = [];
      // the shared prompt pill is left out: its background is a gradient this first-colour heuristic cannot sample (it read
      // 1.66:1 for dark ink on a light pill); it is shared by every world and covered by the shared accessibility audits
      for (const e of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tr-board"] *, .tray *'))) {
        if (e instanceof SVGElement) continue;
        const own = Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim());
        if (!own || e.closest(".sr-only") || e.closest('[aria-disabled="true"]')) continue;
        const cs = getComputedStyle(e);
        if (cs.display === "none" || cs.visibility === "hidden" || !e.getBoundingClientRect().width) continue;
        const r = ratio(parse(cs.color), bgOf(e));
        const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
        if (r < (large ? 3 : 4.5)) bad.push(`text ${String(e.className).split(" ")[0] || e.tagName} "${e.textContent!.trim().slice(0, 20)}" ${r.toFixed(2)}:1 (${cs.fontSize})`);
      }
      for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tr-board"] button, .tray button'))) {
        if (b.getAttribute("aria-disabled") === "true" || !b.getBoundingClientRect().width) continue;
        const cs = getComputedStyle(b);
        const bw = parseFloat(cs.borderTopWidth);
        const own = parse(cs.backgroundColor);
        const outside = bgOf(b.parentElement);
        const edge = bw > 0 ? parse(cs.borderTopColor) : own;
        const r = ratio(edge, outside);
        if (r < 3) bad.push(`edge ${b.dataset.testid}[${b.dataset.value ?? ""}] ${r.toFixed(2)}:1`);
      }
      return Array.from(new Set(bad));
    });
  for (const c of SWEEP) {
    const ex = await startAt(page, c.level, c.mode, c.pick);
    out[`${c.tag} start`] = await check();
    await missOnce(page, ex, 1);
    await ready(page);
    out[`${c.tag} after hint`] = await check();
  }
  writeFileSync(`${REVIEW}/contrast.json`, JSON.stringify(out, null, 1));
  for (const [k, v] of Object.entries(out)) expect.soft(v, `${k} contrast`).toEqual([]);
});
