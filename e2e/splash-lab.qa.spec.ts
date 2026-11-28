import { mkdirSync, writeFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { splashLab } from "../src/games/splash-lab/definition";
import { BAND, THINGS, WATERPROOF, guessThing, hatOf, modeOf, type Mode } from "../src/games/splash-lab/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA probe for Dabble's Splash Lab (not the builder's spec). Covers what the builder's sweep does not:
 * objects (tank things, boats, flags, pops, Bobbo's hat, launched boat, posted chips) never covered by the mascot,
 * helper, goggles or bubbles and not clipped, in start / test-running / helper / after-hint / model states; real
 * Tab-key completion with inert-stop and focus-ring checks; Enter on the model; live regions stay mounted; captions
 * match; reduced motion still shows each test's outcome. Synthetic state only.
 */
const REVIEW = reviewDir("splash-lab-qa");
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

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "splash-lab": lv } }, round }));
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
  for (; s < seed + 60 && !ex; s++) ex = buildRound(splashLab, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} item at level ${level}`);
  const round = buildRound(splashLab, { level, seed: s });
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "splash-lab", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/splash-lab");
  await press(page, '[data-testid="start-game"]');
  await ready(page);
  return ex;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect
    .poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout })
    .not.toBe(id);
}

/** A typical wrong answer by tap (first or second miss). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "tubs": {
      if (a.kind !== "match") throw new Error("match");
      for (const it of a.items) {
        if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
        await press(page, sel("toy", it.id));
        await press(page, sel("tub", a.pairs[it.id] === "float" ? "sink" : "float"));
      }
      return press(page, '[data-testid="done"]');
    }
    case "hats": {
      if (a.kind !== "set") throw new Error("set");
      for (const o of a.options.filter((o) => !WATERPROOF[hatOf(o.art)])) {
        if ((await page.locator(sel("choice", o.id)).getAttribute("aria-disabled")) === "true") continue;
        await press(page, sel("choice", o.id));
        break;
      }
      return press(page, '[data-testid="done"]');
    }
    case "melt": {
      if (a.kind !== "sequence") throw new Error("sequence");
      for (const id of [...a.order].reverse()) if ((await page.locator(sel("piece", id)).count()) > 0) await press(page, sel("piece", id));
      return press(page, '[data-testid="done"]');
    }
    default:
      if (a.kind !== "choice") throw new Error("choice");
      return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
  }
}

const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="toy"]', '[data-testid="tub"]', '[data-testid="piece"]', '[data-testid="slot"]', '[data-testid="undo"]', '[data-testid="replay"]'];
const OBJECTS = ['[data-testid="tank-thing"]', '[data-testid="boat"]', ".sl-flag-at", '[data-testid="pop"]', '[data-testid="worn-hat"]', ".sl-raintest .sl-bobbo", '[data-testid="launched"] svg', '[data-testid="posted"]', ".sl-arrow-at"];
const COVERS = [".mascot-slot .critter", ".mascot-slot > svg", ".mascot-bubble", ".helper-bubble", ".helper-char", ".sl-surprise", '[data-testid="hand-pointer"]', ".sl-tut-hand", ".prompt-caption"];

/** Layout probe: controls (on screen, ≥64 px, unclipped, elementFromPoint) and objects (visible ≥60 %, not covered >8 % by a cover). */
async function probe(page: Page): Promise<string[]> {
  return page.evaluate(({ controls, objects, covers }) => {
    const bad: string[] = [];
    const nm = (e: Element) => `${e.tagName.toLowerCase()}${e.getAttribute("data-testid") ? `[${e.getAttribute("data-testid")}]` : ""}.${String(e.getAttribute("class") ?? "").split(" ")[0]}${(e as HTMLElement).dataset?.value ? `=${(e as HTMLElement).dataset.value}` : ""}`;
    const clipOf = (e: Element) => {
      let r = e.getBoundingClientRect();
      let box = { l: r.left, t: r.top, r: r.right, b: r.bottom };
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
        const pr = p.getBoundingClientRect();
        box = { l: Math.max(box.l, pr.left), t: Math.max(box.t, pr.top), r: Math.min(box.r, pr.right), b: Math.min(box.b, pr.bottom) };
      }
      box = { l: Math.max(box.l, 0), t: Math.max(box.t, 0), r: Math.min(box.r, innerWidth), b: Math.min(box.b, innerHeight) };
      r = e.getBoundingClientRect();
      const area = r.width * r.height;
      return area > 0 ? (Math.max(0, box.r - box.l) * Math.max(0, box.b - box.t)) / area : 1;
    };
    for (const s of controls)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const min = s.includes("replay") ? 43.5 : 63.5;
        if (Math.min(r.width, r.height) < min) bad.push(`control ${nm(e)} ${Math.round(r.width)}×${Math.round(r.height)} px`);
        const vis = clipOf(e);
        if (vis < 0.99) bad.push(`control ${nm(e)} only ${Math.round(vis * 100)}% visible`);
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!hit || !(hit === e || e.contains(hit))) bad.push(`control ${nm(e)} covered at centre by ${hit ? nm(hit) : "nothing"}`);
      }
    const coverEls = covers.flatMap((c) => Array.from(document.querySelectorAll(c))).filter((c) => {
      const cs = getComputedStyle(c);
      const r = c.getBoundingClientRect();
      return cs.visibility !== "hidden" && Number(cs.opacity) > 0.05 && r.width > 0;
    });
    for (const s of objects)
      for (const e of Array.from(document.querySelectorAll(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const vis = clipOf(e);
        if (vis < 0.6) bad.push(`object ${nm(e)} only ${Math.round(vis * 100)}% visible`);
        for (const c of coverEls) {
          if (c.contains(e)) continue;
          const cr = c.getBoundingClientRect();
          const ov = (Math.max(0, Math.min(r.right, cr.right) - Math.max(r.left, cr.left)) * Math.max(0, Math.min(r.bottom, cr.bottom) - Math.max(r.top, cr.top))) / (r.width * r.height);
          if (ov > 0.08) bad.push(`object ${nm(e)} ${Math.round(ov * 100)}% under ${nm(c)}`);
        }
      }
    const doc = document.documentElement;
    if (doc.scrollWidth > innerWidth + 1 || doc.scrollHeight > innerHeight + 1) bad.push(`page scrolls ${doc.scrollWidth}×${doc.scrollHeight}`);
    return bad;
  }, { controls: CONTROLS, objects: OBJECTS, covers: COVERS });
}

const SWEEP: { level: number; mode: Mode; model: boolean; pick?: (e: Exercise) => boolean; name?: string }[] = [
  { level: 2, mode: "guess", model: false, pick: (e) => THINGS[guessThing(e)].floats, name: "guess-float" },
  { level: 2, mode: "guess", model: false, pick: (e) => !THINGS[guessThing(e)].floats && THINGS[guessThing(e)].size === "big", name: "guess-sink" },
  { level: 5, mode: "spot", model: true },
  { level: 6, mode: "tubs", model: true },
  { level: 1, mode: "race", model: false },
  { level: 6, mode: "flag", model: true },
  { level: 4, mode: "flag", model: false },
  { level: 3, mode: "hat", model: true },
  { level: 7, mode: "hats", model: true },
  { level: 3, mode: "sun", model: false },
  { level: 5, mode: "melt", model: true },
  { level: 1, mode: "parade", model: false },
  { level: 7, mode: "parade", model: true },
];
const three = (e: Exercise) => e.answer.kind !== "choice" || e.answer.options.length >= 3;

for (const vp of VIEWPORTS) {
  test(`QA ${vp.name}: controls and test objects visible and uncovered in every state`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_500_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const findings: Record<string, string[]> = {};
    for (const c of SWEEP) {
      const tag = `${c.name ?? c.mode}-l${c.level}`;
      const ex = await startAt(page, c.level, c.mode, (e) => (c.pick ? c.pick(e) : true) && (c.model ? three(e) : true));
      await page.waitForTimeout(600);
      findings[`${tag} start`] = await probe(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-a-start.png` });
      await missOnce(page, ex, 1);
      await page.waitForTimeout(1300); // the test runs: result on screen, goggles fogged
      findings[`${tag} test`] = await probe(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-b-test.png` });
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      findings[`${tag} helper`] = await probe(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-c-helper.png` });
      await ready(page);
      await page.waitForTimeout(300);
      findings[`${tag} after-hint`] = await probe(page);
      if (c.model) {
        await missOnce(page, ex, 2);
        await answering(page);
        await expect(page.locator(".is-model").first()).toBeAttached({ timeout: 20_000 });
        await page.waitForTimeout(800);
        findings[`${tag} model`] = await probe(page);
        await page.screenshot({ path: `${REVIEW}/${vp.name}-${tag}-d-model.png` });
      }
    }
    writeFileSync(`${REVIEW}/findings-${vp.name}.json`, JSON.stringify({ findings, errors }, null, 1));
    // tubs by drag at this viewport (mouse), then tap-tap, to prove the drop targets work at this size
    {
      const ex = await startAt(page, 6, "tubs");
      if (ex.answer.kind !== "match") throw new Error("match");
      const a = ex.answer;
      const [first, ...rest] = a.items;
      const src = (await page.locator(sel("toy", first!.id)).boundingBox())!;
      const dst = (await page.locator(sel("tub", a.pairs[first!.id]!)).boundingBox())!;
      await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 14; i++) await page.mouse.move(src.x + src.width / 2 + ((dst.x + dst.width / 2 - src.x - src.width / 2) * i) / 14, src.y + src.height / 2 + ((dst.y + dst.height / 2 - src.y - src.height / 2) * i) / 14);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-tubs-dragging.png` });
      await page.mouse.up();
      await expect(page.locator(sel("posted", first!.id))).toBeAttached();
      await page.waitForTimeout(250); // the board ignores clicks for 80 ms after a drop
      for (const it of rest) {
        await press(page, sel("toy", it.id));
        await press(page, sel("tub", a.pairs[it.id]!));
      }
      findings["tubs all-placed"] = await probe(page);
      await page.screenshot({ path: `${REVIEW}/${vp.name}-tubs-full.png` });
      await press(page, '[data-testid="done"]');
      await nextExercise(page, ex.id);
    }
    const flat = Object.entries(findings).flatMap(([k, v]) => v.map((x) => `${k}: ${x}`));
    writeFileSync(`${REVIEW}/findings-${vp.name}.json`, JSON.stringify({ findings, errors }, null, 1));
    expect.soft(errors, "console errors").toEqual([]);
    expect(flat, `${vp.name} layout findings`).toEqual([]);
  });
}

// ---------------------------------------------------------------- keyboard only (real Tab), focus rings, live regions, captions, names

interface Stop { testid: string; value: string; label: string; disabled: boolean; ring: string; clipped: boolean }
async function activeStop(page: Page): Promise<Stop | null> {
  return page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    if (!a || a === document.body) return null;
    const cs = getComputedStyle(a);
    const r = a.getBoundingClientRect();
    const grow = (parseFloat(cs.outlineWidth) || 0) + (parseFloat(cs.outlineOffset) || 0);
    let clipped = false;
    for (let p = a.parentElement; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (ps.overflowX === "visible" && ps.overflowY === "visible") continue;
      const pr = p.getBoundingClientRect();
      if (r.left - grow < pr.left - 1 || r.right + grow > pr.right + 1 || r.top - grow < pr.top - 1 || r.bottom + grow > pr.bottom + 1) clipped = true;
    }
    return { testid: a.dataset.testid ?? a.tagName.toLowerCase(), value: a.dataset.value ?? "", label: a.getAttribute("aria-label") ?? a.textContent?.trim().slice(0, 40) ?? "", disabled: a.getAttribute("aria-disabled") === "true", ring: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, clipped };
  });
}
/** Tab forward until `selector` has focus; records every stop. Returns whether it was reached. */
async function tabTo(page: Page, selector: string, log: Stop[], max = 30): Promise<boolean> {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return true;
    await page.keyboard.press("Tab");
    const s = await activeStop(page);
    if (s) log.push(s);
  }
  return page.evaluate((s) => !!document.activeElement?.matches(s), selector);
}
async function kb(page: Page, selector: string, log: Stop[], problems: string[], tag: string) {
  const ok = await tabTo(page, selector, log);
  if (!ok) {
    problems.push(`${tag}: could not Tab to ${selector}`);
    await page.locator(selector).first().focus();
  }
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
}
async function kbSolve(page: Page, ex: Exercise, log: Stop[], problems: string[], tag: string, wrong = false) {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "tubs": {
      if (a.kind !== "match") throw new Error("match");
      for (const it of a.items) {
        if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
        const tub = wrong ? (a.pairs[it.id] === "float" ? "sink" : "float") : a.pairs[it.id]!;
        await kb(page, sel("toy", it.id), log, problems, tag);
        await kb(page, sel("tub", tub), log, problems, tag);
      }
      return kb(page, '[data-testid="done"]', log, problems, tag);
    }
    case "hats": {
      if (a.kind !== "set") throw new Error("set");
      let ids = [...a.correct];
      if (wrong) for (const o of a.options) if (!a.correct.includes(o.id) && (await page.locator(sel("choice", o.id)).getAttribute("aria-disabled")) !== "true") { ids = [o.id]; break; }
      for (const id of ids) {
        if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) === "true") continue;
        await kb(page, sel("choice", id), log, problems, tag);
      }
      return kb(page, '[data-testid="done"]', log, problems, tag);
    }
    case "melt": {
      if (a.kind !== "sequence") throw new Error("sequence");
      for (const id of wrong ? [...a.order].reverse() : a.order) if ((await page.locator(sel("piece", id)).count()) > 0) await kb(page, sel("piece", id), log, problems, tag);
      return kb(page, '[data-testid="done"]', log, problems, tag);
    }
    default: {
      if (a.kind !== "choice") throw new Error("choice");
      let target = a.correct;
      if (wrong) for (const o of a.options) if (o.id !== a.correct && (await page.locator(sel("choice", o.id)).getAttribute("aria-disabled")) !== "true") { target = o.id; break; }
      return kb(page, sel("choice", target), log, problems, tag);
    }
  }
}

const KB_CASES: { level: number; mode: Mode }[] = [
  { level: 2, mode: "guess" }, { level: 5, mode: "spot" }, { level: 6, mode: "tubs" }, { level: 1, mode: "race" }, { level: 6, mode: "flag" },
  { level: 3, mode: "hat" }, { level: 7, mode: "hats" }, { level: 3, mode: "sun" }, { level: 5, mode: "melt" }, { level: 7, mode: "parade" },
];

test("QA keyboard: Tab-only completion, miss → focus, model → Enter, no inert Tab stops, rings visible; live regions stay; captions; names", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  test.setTimeout(1_200_000);
  const errors = collectErrors(page);
  const problems: string[] = [];
  const names: Record<string, string[]> = {};
  const captions: string[] = [];
  const dump = () => writeFileSync(`${REVIEW}/keyboard.json`, JSON.stringify({ problems: [...new Set(problems)], captions, names, errors }, null, 1));
  for (const c of KB_CASES) {
    dump();
    const tag = `${c.mode}-l${c.level}`;
    const log: Stop[] = [];
    const ex = await startAt(page, c.level, c.mode, (e) => three(e) || c.mode === "guess" || c.mode === "race" || c.mode === "sun");
    // accessible names and sr-only text before any answer (leak review)
    names[tag] = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="game-screen"]')!;
      const out: string[] = [];
      root.querySelectorAll("[aria-label]").forEach((e) => out.push(`label: ${e.getAttribute("aria-label")}`));
      root.querySelectorAll(".sr-only").forEach((e) => e.textContent && out.push(`sr: ${e.textContent}`));
      return out;
    });
    // live regions: mark them, check they survive the miss
    const lives = await page.evaluate(() => {
      const l = Array.from(document.querySelectorAll("[aria-live]"));
      l.forEach((e, i) => ((e as HTMLElement).dataset.qaLive = String(i)));
      return l.length;
    });
    if (lives < 2) problems.push(`${tag}: only ${lives} live regions at start`);
    // first miss by keyboard
    await kbSolve(page, ex, log, problems, tag, true);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(500);
    const cap = await page.evaluate(() => ({ live: document.querySelector('[data-testid="live-caption"]')?.textContent ?? "", shown: (document.querySelector(".helper-bubble") ?? document.querySelector('[data-testid="speech-bubble"]'))?.textContent ?? "" }));
    captions.push(`${tag}: live="${cap.live}" shown="${cap.shown}"`);
    if (!cap.live || cap.live.trim() !== cap.shown.trim()) problems.push(`${tag}: caption mismatch live="${cap.live}" shown="${cap.shown}"`);
    await ready(page);
    const lost = await page.evaluate((n) => Array.from({ length: n }, (_, i) => i).filter((i) => !document.querySelector(`[data-qa-live="${i}"]`)).length, lives);
    if (lost) problems.push(`${tag}: ${lost} live region(s) re-mounted after the miss`);
    const after1 = await activeStop(page);
    if (!after1) problems.push(`${tag}: focus lost (body) after first miss`);
    else if (after1.disabled) problems.push(`${tag}: focus on a disabled control after first miss (${after1.testid}=${after1.value})`);
    // inert stops: Tab around once in the answering state after the miss
    const ring: Stop[] = [];
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Tab");
      const s = await activeStop(page);
      if (s) ring.push(s);
    }
    for (const s of ring) if (s.disabled) problems.push(`${tag} after-miss: inert Tab stop ${s.testid}=${s.value} "${s.label}"`);
    // a tub holding only checked (locked) things is still a Tab stop that offers "take the last one back" but does nothing
    const lockedTubs = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tub"]'))
        .filter((t) => t.tabIndex === 0 && t.getAttribute("aria-disabled") !== "true" && t.querySelectorAll('[data-testid="posted"]').length > 0 && t.querySelectorAll('[data-testid="posted"]:not(.is-ok)').length === 0)
        .map((t) => `${t.dataset.value}: "${t.getAttribute("aria-label")}"`),
    );
    for (const t of lockedTubs) problems.push(`${tag} after-miss: tub with only checked things is a Tab stop whose action does nothing (${t})`);
    if (three(ex) && c.mode !== "guess" && c.mode !== "race" && c.mode !== "sun") {
      await kbSolve(page, ex, log, problems, tag, true);
      await answering(page);
      await expect(page.locator(".is-model").first()).toBeAttached({ timeout: 20_000 });
      await page.waitForTimeout(500);
      const m = await activeStop(page);
      const onModel = await page.evaluate(() => !!document.activeElement?.matches(".is-model"));
      if (!onModel) problems.push(`${tag} model: focus on ${m ? `${m.testid}=${m.value}` : "body"}, not the glowing control`);
      const mring: Stop[] = [];
      for (let i = 0; i < 10; i++) {
        await page.keyboard.press("Tab");
        const s = await activeStop(page);
        if (s) mring.push(s);
      }
      for (const s of mring) if (s.disabled) problems.push(`${tag} model: inert Tab stop ${s.testid}=${s.value} "${s.label}"`);
      await page.screenshot({ path: `${REVIEW}/kb-${tag}-model-tabbed.png` });
      if (!(await tabTo(page, ".is-model", mring))) problems.push(`${tag} model: cannot Tab to the glowing control`);
      await page.keyboard.press("Enter");
      await nextExercise(page, ex.id, 30_000).catch(() => problems.push(`${tag} model: Enter on the glowing control did not finish`));
    } else {
      await kbSolve(page, ex, log, problems, tag);
      await nextExercise(page, ex.id, 30_000).catch(() => problems.push(`${tag}: keyboard solve did not finish`));
    }
    for (const s of log) {
      if (s.disabled && s.testid !== "body") problems.push(`${tag}: walked through inert stop ${s.testid}=${s.value} "${s.label}"`);
      if (!s.ring.startsWith("solid") && !s.ring.startsWith("auto")) problems.push(`${tag}: no visible focus ring on ${s.testid}=${s.value} (${s.ring})`);
      if (s.clipped) problems.push(`${tag}: focus ring clipped on ${s.testid}=${s.value}`);
    }
    await page.screenshot({ path: `${REVIEW}/kb-${tag}-end.png` });
  }
  dump();
  expect.soft(errors, "console errors").toEqual([]);
  expect([...new Set(problems)]).toEqual([]);
});

// ---------------------------------------------------------------- reduced motion: the outcome of each test is still shown

test.describe("QA reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("each test's outcome shows without motion; no infinite animations on the board", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "one project");
    test.setTimeout(900_000);
    const errors = collectErrors(page);
    const problems: string[] = [];
    const cases: { level: number; mode: Mode; pick?: (e: Exercise) => boolean; name: string }[] = [
      { level: 2, mode: "guess", pick: (e) => THINGS[guessThing(e)].floats, name: "guess-float" },
      { level: 2, mode: "guess", pick: (e) => !THINGS[guessThing(e)].floats, name: "guess-sink" },
      { level: 5, mode: "spot", name: "spot" },
      { level: 1, mode: "race", name: "race" },
      { level: 6, mode: "flag", name: "flag" },
      { level: 3, mode: "hat", name: "hat" },
      { level: 3, mode: "sun", name: "sun" },
      { level: 7, mode: "parade", name: "parade" },
      { level: 5, mode: "melt", name: "melt" },
      { level: 7, mode: "hats", name: "hats" },
    ];
    for (const c of cases) {
      const ex = await startAt(page, c.level, c.mode, c.pick);
      const before = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getTiming().iterations ?? 1) === Infinity).map((a) => (a as CSSAnimation).animationName ?? "?"));
      if (before.length) problems.push(`${c.name} start: infinite animations running: ${[...new Set(before)].join(", ")}`);
      await missOnce(page, ex, 1);
      await page.waitForTimeout(200);
      const st = await page.evaluate(() => {
        const box = document.querySelector(".sl-tankbox")?.getBoundingClientRect();
        const thing = document.querySelector('[data-testid="tank-thing"]');
        const tr = thing?.getBoundingClientRect();
        const running = document.getAnimations().filter((a) => a.playState === "running").map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "?");
        return { at: thing?.getAttribute("data-at") ?? null, rel: box && tr ? { top: (tr.top - box.top) / box.height, bottom: (tr.bottom - box.top) / box.height } : null, running };
      });
      if (st.running.length) problems.push(`${c.name} test: animations still running under reduced motion: ${[...new Set(st.running)].join(", ")}`);
      if (c.mode === "guess" && st.rel) {
        if (st.at === "sink" && st.rel.bottom < 0.9) problems.push(`${c.name}: sunk thing not at the bottom (bottom ${st.rel.bottom.toFixed(2)})`);
        if (st.at === "float" && (st.rel.top > 0.5 || st.rel.bottom < 0.4)) problems.push(`${c.name}: floating thing not at the water line (${st.rel.top.toFixed(2)}–${st.rel.bottom.toFixed(2)})`);
      }
      await page.screenshot({ path: `${REVIEW}/rm-${c.name}-test.png` });
      await ready(page);
      await page.screenshot({ path: `${REVIEW}/rm-${c.name}-after.png` });
      if (c.mode === "spot" || c.mode === "flag" || c.mode === "parade" || c.mode === "hats" || c.mode === "melt" || c.mode === "hat") {
        if (three(ex)) {
          await missOnce(page, ex, 2);
          await answering(page);
          await page.waitForTimeout(600);
          const model = await page.evaluate(() => {
            const m = document.querySelector(".is-model");
            if (!m) return null;
            const cs = getComputedStyle(m);
            return { outline: `${cs.outlineStyle} ${cs.outlineWidth}`, anim: cs.animationName };
          });
          if (!model) problems.push(`${c.name}: no model shown`);
          else if (!model.outline.startsWith("dashed")) problems.push(`${c.name}: model has no reduced-motion outline (${model.outline}, anim ${model.anim})`);
          await page.screenshot({ path: `${REVIEW}/rm-${c.name}-model.png` });
        }
      }
    }
    writeFileSync(`${REVIEW}/reduced-motion.json`, JSON.stringify({ problems, errors }, null, 1));
    expect.soft(errors, "console errors").toEqual([]);
    expect(problems).toEqual([]);
  });
});
