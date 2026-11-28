import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { coasterPark } from "../src/games/coaster-park/definition";
import { BAND } from "../src/games/coaster-park/generator";
import { DIAL_MASS, DIAL_SPEED, type Mode, dialId, dialSolutions, keFactor, modeOf, parseDial } from "../src/games/coaster-park/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA probe for Dabble's Coaster Park (not the builder's spec). Desktop project only; viewports set
 * explicitly. Each test collects findings, writes them to reviewDir("coaster-park-qa")/<name>.json and soft-fails
 * on defects so they stay visible: text truncated/clipped, diagram text < 12 px, focus rings clipped by overflow,
 * controls unreachable, keyboard focus after misses, inert Tab stops, accessible-name leaks/givens, live region,
 * reduced-motion model highlights, contrast and console errors.
 */
const REVIEW = reviewDir("coaster-park-qa");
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
const board = (page: Page) => page.getByTestId("cp-board");

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "coaster-park": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, seed = SEED) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(coasterPark, { level, seed: s });
  for (let guard = 0; guard < 80 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(coasterPark, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "coaster-park", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/coaster-park");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function nextExercise(page: Page, id: string) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 45_000 }).not.toBe(id);
}
const valueText = (v: number) => String(Math.round(v * 100) / 100);
/** Keyboard: Enter on a control the way a keyboard user would (focus it, press Enter). */
async function kbEnter(page: Page, selector: string) {
  await page.locator(selector).first().focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(120);
}
async function setDial(page: Page, id: string, kb = false) {
  const [a, b] = parseDial(id);
  for (let guard = 0; guard < 12; guard++) {
    const [ca, cb] = parseDial((await board(page).getAttribute("data-dial"))!);
    if (ca === a && cb === b) break;
    const key = ca !== a ? (ca < a ? "m+" : "m-") : cb < b ? "s+" : "s-";
    if (kb) await kbEnter(page, sel("cp-step", key));
    else await press(page, sel("cp-step", key));
  }
}
async function clearSlots(page: Page) {
  for (let guard = 0; guard < 6 && (await page.locator('[data-testid="cp-slot"].is-full[aria-disabled="false"]').count()) > 0; guard++) await press(page, '[data-testid="cp-slot"].is-full[aria-disabled="false"]');
}
/** A wrong answer of the right kind (first or second miss); `kb` drives it by keyboard. */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2, kb = false) {
  const act = (s: string) => (kb ? kbEnter(page, s) : press(page, s));
  const a = ex.answer;
  if (a.kind === "numeric") {
    const v = valueText(a.value + (n === 1 ? 7 : 9));
    if (kb) {
      await page.locator("body").press("Tab"); // keyboard flag on, as a real keyboard user
      await page.keyboard.type(v);
      return page.keyboard.press("Enter");
    }
    for (const d of v) await press(page, sel("key", d));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "choice" && modeOf(ex) === "dial") {
    const sols = dialSolutions(P(ex, "target"));
    const wrong = DIAL_MASS.flatMap((m) => DIAL_SPEED.map((s) => dialId(m, s))).filter((id) => !sols.includes(id) && keFactor(...parseDial(id)) !== 1);
    await setDial(page, wrong[n - 1]!, kb);
    return act('[data-testid="done"]');
  }
  if (a.kind === "choice") return act(sel("choice", a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id))[n - 1]!.id));
  if (a.kind === "match") {
    const it0 = a.items[0]!.id;
    const wrongT = a.targets.filter((t) => t.id !== a.pairs[it0])[n - 1]!.id;
    const pairs = { ...a.pairs, [it0]: wrongT };
    for (const [item, store] of Object.entries(pairs)) {
      if ((await page.locator(sel("cp-card", item)).count()) === 0) continue;
      await act(sel("cp-card", item));
      await act(sel("cp-bin", store));
    }
    return act('[data-testid="done"]');
  }
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const phys = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]!.id;
    for (const id of await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!))) await act(sel("choice", id));
    await act(sel("choice", phys));
    return act('[data-testid="done"]');
  }
  if (a.kind === "sequence") {
    const decoy = P(ex, "dec") && n === 1;
    await clearSlots(page);
    for (const id of decoy ? ["hx", ...a.order.slice(1)] : [...a.order].reverse()) await act(sel("cp-card", id));
    return act('[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
const modelShown = (page: Page) => expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });

/** Layout audit of the current screen: controls, text clipping/truncation, diagram text, focus-ring clipping, page scroll. */
const audit = (page: Page) =>
  page.evaluate(() => {
    const out = { controls: [] as string[], truncated: [] as string[], textClipped: [] as string[], smallSvg: [] as string[], noHalo: [] as string[], ringClipped: [] as string[], scroll: "" };
    const desc = (e: Element) => `${(e as HTMLElement).dataset?.testid ?? e.tagName.toLowerCase()}.${String(e.getAttribute("class") ?? "").split(" ")[0]}${(e as HTMLElement).dataset?.value ? `[${(e as HTMLElement).dataset.value}]` : ""}`;
    const clippers = (e: Element) => {
      const list: Element[] = [];
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") list.push(a);
      }
      return list;
    };
    const root = document.querySelector('[data-testid="game-screen"]') ?? document.body;
    const sw = document.documentElement.scrollWidth, shh = document.documentElement.scrollHeight;
    if (sw > innerWidth + 1 || shh > innerHeight + 1) out.scroll = `page ${sw}×${shh} in ${innerWidth}×${innerHeight}`;
    // controls (all buttons on the game screen)
    for (const e of Array.from(root.querySelectorAll<HTMLElement>("button"))) {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      if (r.width === 0 || r.height === 0 || cs.visibility === "hidden") continue;
      const name = desc(e);
      if (Math.min(r.width, r.height) < 43.5) out.controls.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)} px`);
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { out.controls.push(`${name}: off screen`); continue; }
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!hit || !(hit === e || e.contains(hit))) out.controls.push(`${name}: covered by ${hit ? desc(hit) : "nothing"}`);
      // focus ring: outline 4 px + offset 2 px around the control must not be cut by an overflow ancestor
      for (const a of clippers(e)) {
        const ar = a.getBoundingClientRect();
        const cut = Math.max(ar.left - (r.left - 6), r.right + 6 - ar.right, ar.top - (r.top - 6), r.bottom + 6 - ar.bottom);
        if (cut > 1.5) { out.ringClipped.push(`${name}: ${Math.round(cut)} px cut by ${desc(a)}`); break; }
      }
    }
    // text: truncated with ellipsis / overflow, or glyphs outside a clipping ancestor or the viewport
    const scope = Array.from(document.querySelectorAll('[data-testid="cp-board"], .helper-bubble, .prompt-pill, [data-testid="prompt"]'));
    for (const s of scope)
      for (const e of Array.from(s.querySelectorAll<HTMLElement>("*"))) {
        if (e instanceof SVGElement) continue;
        const cs = getComputedStyle(e);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
        if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && (cs.textOverflow === "ellipsis" || cs.overflowX !== "visible") && e.textContent?.trim()) out.truncated.push(`${desc(e)} "${e.textContent.trim().slice(0, 60)}" (${e.scrollWidth}>${e.clientWidth})`);
      }
    for (const s of scope) {
      const walker = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const t = n.textContent?.trim();
        const pe = n.parentElement;
        if (!t || !pe || pe.closest("svg")) continue;
        const pcs = getComputedStyle(pe);
        if (pcs.visibility === "hidden" || pe.closest('[aria-hidden="true"]') && Number(pcs.opacity) === 0) continue;
        let hidden = false;
        for (let a: Element | null = pe; a; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === "none" || Number(c.opacity) === 0) { hidden = true; break; } }
        if (hidden) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0);
        const cl = clippers(pe);
        for (const r of rects) {
          let bad = "";
          if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad = "viewport";
          else for (const a of cl) { const ar = a.getBoundingClientRect(); if (r.left < ar.left - 1 || r.right > ar.right + 1 || r.top < ar.top - 1 || r.bottom > ar.bottom + 1) { bad = desc(a); break; } }
          if (bad) { out.textClipped.push(`"${t.slice(0, 50)}" in ${desc(pe)} cut by ${bad}`); break; }
        }
      }
    }
    // diagram text: rendered px and halo
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('[data-testid="cp-board"] svg'))) {
      const vb = svg.viewBox.baseVal;
      if (!vb || !vb.width) continue;
      const k = svg.getBoundingClientRect().width / vb.width;
      for (const t of Array.from(svg.querySelectorAll<SVGTextElement>("text"))) {
        const txt = t.textContent?.trim();
        if (!txt || t.getBoundingClientRect().width === 0) continue;
        const cs = getComputedStyle(t);
        const px = parseFloat(cs.fontSize) * k;
        if (px < 11.95) out.smallSvg.push(`"${txt}" ${px.toFixed(1)} px (${t.getAttribute("class")})`);
        if (cs.paintOrder.indexOf("stroke") !== 0 && !/cp-svg-tick|cp-svg-read/.test(t.getAttribute("class") ?? "")) out.noHalo.push(`"${txt}" (${t.getAttribute("class")})`);
      }
    }
    for (const k of Object.keys(out) as (keyof typeof out)[]) if (Array.isArray(out[k])) (out[k] as string[]) = Array.from(new Set(out[k] as string[]));
    return out;
  });
type Audit = Awaited<ReturnType<typeof audit>>;

const SWEEP: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 1, mode: "pe" }, { level: 7, mode: "drop" }, { level: 3, mode: "clear", want: (e) => P(e, "loss") > 0 }, { level: 4, mode: "heavy" },
  { level: 5, mode: "dial" }, { level: 5, mode: "scale" }, { level: 1, mode: "ke" },
  { level: 2, mode: "push", want: (e) => P(e, "mr") !== P(e, "mb") }, { level: 5, mode: "accel" },
  { level: 3, mode: "stores" }, { level: 8, mode: "stores" }, { level: 6, mode: "bars" }, { level: 7, mode: "loss" },
  { level: 7, mode: "change", want: (e) => e.answer.kind === "set" && e.answer.options.length === 5 }, { level: 6, mode: "evidence" }, { level: 5, mode: "particles" }, { level: 4, mode: "jar" }, { level: 7, mode: "gas" },
  { level: 8, mode: "order" },
];

for (const vp of VIEWPORTS) {
  test(`QA probe ${vp.name}: layout, text, diagram text, focus rings (start, helper, model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const report: Record<string, Audit> = {};
    for (const c of SWEEP) {
      const tag = `L${c.level}-${c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(500);
      report[`${tag} start`] = await audit(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-1start.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(800);
      report[`${tag} helper`] = await audit(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-2helper.png` });
      await answering(page);
      await page.waitForTimeout(300);
      report[`${tag} after-hint`] = await audit(page);
      await missOnce(page, ex, 2);
      await modelShown(page);
      await answering(page);
      await page.waitForTimeout(1200);
      report[`${tag} model`] = await audit(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-3model.png` });
    }
    writeFileSync(`${REVIEW}/layout-${vp.name}.json`, JSON.stringify(report, null, 1));
    for (const [k, a] of Object.entries(report)) {
      expect.soft(a.controls, `${vp.name} ${k} controls`).toEqual([]);
      expect.soft(a.scroll, `${vp.name} ${k} scroll`).toBe("");
      expect.soft(a.truncated, `${vp.name} ${k} truncated text`).toEqual([]);
      expect.soft(a.textClipped, `${vp.name} ${k} clipped text`).toEqual([]);
      expect.soft(a.smallSvg, `${vp.name} ${k} diagram text < 12 px`).toEqual([]);
      expect.soft(a.ringClipped, `${vp.name} ${k} focus ring clipped`).toEqual([]);
    }
    expect.soft(errors).toEqual([]);
  });
}

/** Tab through the page: each stop's id, whether it is aria-disabled, its name and whether a focus indicator shows. */
async function tabStops(page: Page, max = 60) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.locator("body").focus();
  const stops: { id: string; disabled: boolean; name: string; ring: boolean }[] = [];
  let first = "";
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const s = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return null;
      const cs = getComputedStyle(e);
      const id = `${e.dataset.testid ?? e.tagName.toLowerCase()}${e.dataset.value ? `[${e.dataset.value}]` : ""}#${Array.from(document.querySelectorAll("*")).indexOf(e)}`;
      return { id, disabled: e.getAttribute("aria-disabled") === "true", name: e.getAttribute("aria-label") ?? e.textContent?.trim() ?? "", ring: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 };
    });
    if (!s) continue;
    if (s.id === first) break;
    if (!first) first = s.id;
    stops.push(s);
  }
  return stops;
}
async function focused(page: Page) {
  return page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    return e && e !== document.body ? { testid: e.dataset.testid ?? e.tagName.toLowerCase(), value: e.dataset.value ?? "", disabled: e.getAttribute("aria-disabled") === "true", name: e.getAttribute("aria-label") ?? "" } : null;
  });
}

test("QA probe keyboard-only: focus after each miss, Enter in the model, inert Tab stops, visible focus", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const out: Record<string, unknown> = {};
  const cases: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
    { level: 1, mode: "pe" }, { level: 5, mode: "dial" }, { level: 2, mode: "push", want: (e) => P(e, "mr") !== P(e, "mb") }, { level: 8, mode: "stores" },
    { level: 7, mode: "change", want: (e) => e.answer.kind === "set" && e.answer.options.length === 5 }, { level: 5, mode: "particles" }, { level: 8, mode: "order" }, { level: 2, mode: "order" },
  ];
  for (const vp of [VIEWPORTS[4]!, VIEWPORTS[2]!]) {
    await page.setViewportSize(vp);
    for (const c of cases) {
      const tag = `${vp.name} L${c.level}-${c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(400);
      const startStops = await tabStops(page);
      await missOnce(page, ex, 1, true);
      await answering(page);
      await page.waitForTimeout(400);
      const afterMiss1 = await focused(page);
      await page.screenshot({ path: `${REVIEW}/kb-${vp.name}-L${c.level}-${c.mode}-miss1.png` });
      await missOnce(page, ex, 2, true);
      await modelShown(page);
      await answering(page);
      await page.waitForTimeout(500);
      const afterMiss2 = await focused(page);
      const modelStops = await tabStops(page);
      // put focus back where the board left it (Tab-walk moved it), then Enter must confirm the model
      await page.locator('[data-testid="done"]:not([aria-disabled="true"]), .cp-opt.is-model').first().focus();
      await page.screenshot({ path: `${REVIEW}/kb-${vp.name}-L${c.level}-${c.mode}-model-focus.png` });
      await page.keyboard.press("Enter");
      let enterSolves = true;
      await nextExercise(page, ex.id).catch(() => (enterSolves = false));
      out[tag] = { afterMiss1, afterMiss2, enterSolves, startInert: startStops.filter((s) => s.disabled).map((s) => s.id), startNoRing: startStops.filter((s) => !s.ring).map((s) => s.id), startCount: startStops.length, modelInert: modelStops.filter((s) => s.disabled).map((s) => s.id), modelCount: modelStops.length, startStops: startStops.map((s) => `${s.id}${s.disabled ? " (disabled)" : ""}: ${s.name.slice(0, 70)}`) };
      expect.soft(afterMiss1?.testid === "key" && /^\d$/.test(afterMiss1.value), `${tag} focus on a digit key after miss 1`).toBe(false);
      expect.soft(afterMiss1, `${tag} focus moved after miss 1`).not.toBeNull();
      expect.soft(afterMiss1?.disabled, `${tag} focus on a disabled control after miss 1 (${afterMiss1?.testid})`).toBe(false);
      expect.soft(afterMiss2?.disabled, `${tag} focus on a disabled control in the model (${afterMiss2?.testid})`).toBe(false);
      expect.soft(enterSolves, `${tag} Enter confirms the model`).toBe(true);
      expect.soft(startStops.filter((s) => !s.ring).map((s) => s.id), `${tag} stops without a focus ring`).toEqual([]);
    }
  }
  // the tick panel: ticking only physical changes, a keyboard miss leaves focus on a disabled Check
  await page.setViewportSize(VIEWPORTS[4]!);
  const ch = await startAt(page, 7, "change", (e) => e.answer.kind === "set" && e.answer.options.length === 5);
  const chA = ch.answer;
  if (chA.kind !== "set") throw new Error("set");
  const physical = chA.options.find((o) => !chA.correct.includes(o.id))!.id;
  await kbEnter(page, sel("choice", physical));
  await kbEnter(page, '[data-testid="done"]');
  await answering(page);
  await page.waitForTimeout(400);
  const onlyPhysical = await focused(page);
  out["change only-physical miss"] = onlyPhysical;
  expect.soft(onlyPhysical?.disabled, `change: after a miss with only physical ticks, focus is on ${onlyPhysical?.testid} (aria-disabled)`).toBe(false);
  writeFileSync(`${REVIEW}/keyboard.json`, JSON.stringify(out, null, 1));
  expect.soft(errors).toEqual([]);
});

test("QA probe semantics: diagram names carry the givens, no answer leaks, live region stays mounted", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(600_000);
  const out: Record<string, unknown> = {};
  for (const c of SWEEP) {
    const tag = `L${c.level}-${c.mode}`;
    const ex = await startAt(page, c.level, c.mode, c.want);
    await page.waitForTimeout(300);
    const info2 = await page.evaluate(() => {
      const live = document.querySelector('[data-testid="live-caption"]');
      if (live) (live as unknown as { __qa: boolean }).__qa = true;
      const svg = document.querySelector<SVGElement>('[data-testid="cp-board"] svg.cp-diagram[role="img"]');
      const label = svg?.getAttribute("aria-label") ?? "";
      const nums = svg ? Array.from(svg.querySelectorAll("text")).filter((t) => !/cp-svg-tick/.test(t.getAttribute("class") ?? "")).flatMap((t) => (t.textContent ?? "").match(/\d+(\.\d+)?/g) ?? []) : [];
      const names = Array.from(document.querySelectorAll('[data-testid="game-screen"] [aria-label], [data-testid="game-screen"] .sr-only')).map((e) => e.getAttribute("aria-label") ?? e.textContent ?? "");
      return { live: !!live, liveCount: document.querySelectorAll('[aria-live]').length, label, missingGivens: nums.filter((n) => !label.includes(n)), names };
    });
    const a = ex.answer;
    let leak: string[] = [];
    if (a.kind === "numeric") {
      const v = valueText(a.value);
      const visible = await page.locator('[data-testid="cp-board"]').innerText();
      const givens: string[] = visible.match(/\d+(\.\d+)?/g) ?? [];
      if (!givens.includes(v)) leak = info2.names.filter((n) => new RegExp(`(^|[^\\d.])${v.replace(".", "\\.")}([^\\d]|$)`).test(n));
    } else leak = info2.names.filter((n) => /\(correct\)|is the answer|right answer/i.test(n));
    await missOnce(page, ex, 1);
    await answering(page);
    const liveSame = await page.evaluate(() => {
      const live = document.querySelector('[data-testid="live-caption"]');
      return { same: !!live && (live as unknown as { __qa?: boolean }).__qa === true, text: live?.textContent ?? "" };
    });
    out[tag] = { ...info2, names: undefined, leak, liveSame };
    expect.soft(info2.live, `${tag} live caption mounted`).toBe(true);
    expect.soft(info2.missingGivens, `${tag} numbers in the diagram text missing from its aria-label`).toEqual([]);
    expect.soft(leak, `${tag} answer in an accessible name before it is found`).toEqual([]);
    expect.soft(liveSame.same, `${tag} live region is the same node after a miss`).toBe(true);
    expect.soft(liveSame.text.trim().length, `${tag} the hint is captioned in the live region`).toBeGreaterThan(0);
  }
  writeFileSync(`${REVIEW}/semantics.json`, JSON.stringify(out, null, 1));
});

test("QA probe reduced motion: outcome still shown, model highlighted without animation, no loops", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const out: Record<string, unknown> = {};
  const cases: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
    { level: 3, mode: "clear", want: (e) => P(e, "loss") > 0 }, { level: 7, mode: "drop" }, { level: 1, mode: "pe" }, { level: 2, mode: "push", want: (e) => P(e, "mr") !== P(e, "mb") },
    { level: 5, mode: "dial" }, { level: 7, mode: "change", want: (e) => e.answer.kind === "set" && e.answer.options.length === 5 }, { level: 8, mode: "order" },
  ];
  for (const c of cases) {
    const tag = `L${c.level}-${c.mode}`;
    const ex = await startAt(page, c.level, c.mode, c.want);
    const car0 = await page.locator(".cp-car").evaluateAll((els) => (els[0] ? getComputedStyle(els[0]).transform : ""));
    const bars0 = await page.locator(".cp-ebars rect").count();
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await modelShown(page);
    await answering(page);
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const models = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="cp-board"] .is-model')).filter((e) => !(e instanceof SVGElement)).map((e) => {
        const cs = getComputedStyle(e);
        return { el: `${e.dataset.testid ?? e.tagName.toLowerCase()}.${e.className.split(" ").join(".")}`, boxShadow: cs.boxShadow, outline: cs.outlineStyle, bg: cs.backgroundColor, anim: cs.animationName };
      });
      const loops = document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
        const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
        return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
      });
      const car = document.querySelector(".cp-car");
      return { models, loops, car: car ? getComputedStyle(car).transform : "", carStyle: car?.getAttribute("style") ?? "", bars: document.querySelectorAll(".cp-ebars rect").length, forces: !!document.querySelector(".cp-forces"), level: !!document.querySelector(".cp-level.is-model, .cp-level-line.is-model") };
    });
    await page.screenshot({ path: `${REVIEW}/rm-${tag}-model.png` });
    // a model highlight that relied on the pulsing ring must still show a ring when the pulse is off
    const noRing = r.models.filter((m) => !/rgb\(255, 194, 77\)/.test(m.boxShadow)).map((m) => `${m.el} (box-shadow ${m.boxShadow})`);
    out[tag] = { car0, bars0, ...r, noRing };
    expect.soft(noRing, `${tag} model highlight without its amber ring under reduced motion`).toEqual([]);
    expect.soft(r.loops, `${tag} infinite animations under reduced motion`).toEqual([]);
  }
  writeFileSync(`${REVIEW}/reduced-motion.json`, JSON.stringify(out, null, 1));
  expect.soft(errors).toEqual([]);
});

test("QA probe contrast: board text against its background", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(400_000);
  const out: Record<string, string[]> = {};
  for (const c of SWEEP) {
    const ex = await startAt(page, c.level, c.mode, c.want);
    const check = () => page.evaluate(() => {
      const parse = (s: string) => { const m = s.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 }; };
      const lum = (c: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const bad: string[] = [];
      for (const e of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="cp-board"] *'))) {
        if (e instanceof SVGElement) continue;
        const own = Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim());
        if (!own) continue;
        const cs = getComputedStyle(e);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        let op = 1;
        let bg: { r: number; g: number; b: number; a: number } | null = null;
        for (let a: HTMLElement | null = e; a; a = a.parentElement) {
          const s = getComputedStyle(a);
          op *= Number(s.opacity);
          if (!bg && s.backgroundImage !== "none") { bg = null; break; }
          const c = parse(s.backgroundColor);
          if (!bg && c.a > 0.5) bg = c;
        }
        if (!bg) continue;
        const fg = parse(cs.color);
        const mix = (f: number, b: number) => f * fg.a * op + b * (1 - fg.a * op);
        const eff = { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b) };
        const L1 = lum(eff), L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5) && e.getAttribute("aria-disabled") !== "true" && !e.closest('[aria-disabled="true"]')) bad.push(`${e.className || e.tagName} "${e.textContent!.trim().slice(0, 30)}" ${ratio.toFixed(2)}:1`);
      }
      return bad;
    });
    out[`L${c.level}-${c.mode} start`] = await check();
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await modelShown(page);
    await answering(page);
    await page.waitForTimeout(600);
    out[`L${c.level}-${c.mode} model`] = await check();
  }
  writeFileSync(`${REVIEW}/contrast.json`, JSON.stringify(out, null, 1));
  for (const [k, v] of Object.entries(out)) expect.soft(v, `${k} contrast`).toEqual([]);
});
