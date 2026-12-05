import { type Page, expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { riverbankHomes } from "../src/games/riverbank-homes/definition";
import { BAND, isChanger, modeOf, type Mode } from "../src/games/riverbank-homes/generator";
import { collectErrors, press, screen, reviewDir } from "./helpers";

/**
 * Independent QA probe of Ripple's Riverbank Homes (ages 3–5). Unlike riverbank-homes.spec.ts it plays by REAL Tab /
 * Enter / Space only (no programmatic focus), logs every caption the live region shows while muted, checks reduced
 * motion via getAnimations(), checks the raft after misses, and sweeps every inner game and hint state (including the
 * worked model while it is still walking, and the reward screen) at five viewports. Synthetic data only.
 */
const OUT = reviewDir("riverbank-homes-qa");
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
const SEED = 9137;
const MATCH: readonly Mode[] = ["homes", "families", "sort"];
const LINES = (JSON.parse(readFileSync(new URL("../src/games/riverbank-homes/voice.json", import.meta.url), "utf8")) as { lines: Record<string, { text: string }> }).lines;
const sel = (t: string, v: string | number) => `[data-testid="${t}"][data-value="${v}"]`;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });

/** Caption log: every distinct text the app's live region shows, in order. */
async function captureCaptions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __caps: string[] };
    w.__caps = [];
    let last = "";
    const mo = new MutationObserver(() => {
      const el = document.querySelector('[data-testid="live-caption"]');
      const t = el?.textContent ?? "";
      if (t && t !== last) w.__caps.push(t);
      last = t;
    });
    document.addEventListener("DOMContentLoaded", () => mo.observe(document.body, { subtree: true, childList: true, characterData: true }));
  });
}
const caps = (page: Page) => page.evaluate(() => (window as unknown as { __caps: string[] }).__caps.slice());

async function setState(page: Page, level: number, round: unknown = null) {
  await page.goto("/");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-3-5", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "riverbank-homes": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
async function helperGone(page: Page) {
  await page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
}
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
async function startAt(page: Page, level: number, mode: Mode, pick: (e: Exercise) => boolean = () => true) {
  let ex: Exercise | undefined;
  let s = SEED;
  for (; s < SEED + 80 && !ex; s++) ex = buildRound(riverbankHomes, { level, seed: s }).exercises.find((e) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && pick(e));
  s--;
  if (!ex) throw new Error(`no ${mode} at ${level}`);
  const round = buildRound(riverbankHomes, { level, seed: s });
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, level, { v: 1, gameId: "riverbank-homes", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/riverbank-homes");
  await press(page, '[data-testid="start-game"]');
  await ready(page);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  return buildRound(riverbankHomes, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
}
async function nextExercise(page: Page, id: string) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 60_000 }).not.toBe(id);
}

// ------------------------------------------------------------------------------------------------ real keyboard
type Stop = { testid: string; value: string; disabled: boolean; ring: boolean; tag: string; label: string; clipped: string };
const active = (page: Page): Promise<Stop> =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { testid: "", value: "", disabled: false, ring: false, tag: "body", label: "", clipped: "" };
    const cs = getComputedStyle(el);
    const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || /\d+px \d+px 0px [4-9]px|\b9px\b/.test(cs.boxShadow);
    // is the focus ring (outline + offset) cut by an overflow-hidden ancestor?
    const r = el.getBoundingClientRect();
    const pad = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset || "0");
    let clipped = "";
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (ps.overflow === "visible") continue;
      const pr = p.getBoundingClientRect();
      if (r.left - pad < pr.left - 0.5 || r.right + pad > pr.right + 0.5 || r.top - pad < pr.top - 0.5 || r.bottom + pad > pr.bottom + 0.5) { clipped = String(p.className).split(" ").slice(0, 2).join("."); break; }
    }
    return { testid: el.dataset.testid ?? "", value: el.dataset.value ?? "", disabled: el.getAttribute("aria-disabled") === "true", ring, tag: el.tagName.toLowerCase(), label: el.getAttribute("aria-label") ?? el.textContent?.slice(0, 40) ?? "", clipped };
  });
async function tabTo(page: Page, log: Stop[], ok: (a: Stop) => boolean, max = 40) {
  for (let i = 0; i < max; i++) {
    const a = await active(page);
    if (a.tag !== "body") log.push(a);
    if (ok(a) && !a.disabled) return a;
    await page.keyboard.press("Tab");
  }
  throw new Error(`never reached by Tab; last stops: ${JSON.stringify(log.slice(-6))}`);
}
let keyFlip = 0;
const activateKey = async (page: Page) => { await page.keyboard.press(keyFlip++ % 2 ? "Space" : "Enter"); await page.waitForTimeout(150); };

async function keyboardSolve(page: Page, ex: Exercise, log: Stop[]) {
  const a = ex.answer;
  const m = modeOf(ex);
  const is = (t: string, v?: string | number) => (s: Stop) => s.testid === t && (v === undefined || s.value === String(v));
  if (MATCH.includes(m) && a.kind === "match") {
    for (const it of a.items) {
      if ((await page.locator(sel("posted", it.id)).count()) > 0 && (await page.locator(sel("toy", it.id)).count()) === 0) continue;
      await tabTo(page, log, is("toy", it.id));
      await activateKey(page);
      await expect(page.locator(sel("toy", it.id))).toHaveAttribute("aria-pressed", "true");
      log.push(await active(page));
      await tabTo(page, log, is("place", a.pairs[it.id]!), 12);
      await activateKey(page);
      await expect(page.locator(sel("posted", it.id))).toBeVisible();
      log.push(await active(page));
    }
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (m === "plant" && a.kind === "set") {
    for (const id of a.correct) {
      if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) === "true") continue;
      await tabTo(page, log, is("choice", id));
      await activateKey(page);
    }
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (m === "kind" && a.kind === "choice") {
    await tabTo(page, log, is("choice", a.correct));
    await activateKey(page);
    await tabTo(page, log, is("done"));
    return activateKey(page);
  }
  if (m === "roll" && a.kind === "number") {
    for (let i = 0; i < a.value; i++) {
      await tabTo(page, log, (s) => s.testid === "baby" && !s.disabled);
      await activateKey(page);
    }
    await tabTo(page, log, is("choice", a.value));
    return activateKey(page);
  }
  if (a.kind !== "choice") throw new Error("choice");
  await tabTo(page, log, is("choice", a.correct));
  return activateKey(page);
}
/** A wrong answer made with the keyboard. */
async function keyboardMiss(page: Page, ex: Exercise, log: Stop[]) {
  const a = ex.answer;
  const m = modeOf(ex);
  if (MATCH.includes(m) && a.kind === "match") {
    const ts = a.targets.map((t) => t.id);
    for (const it of a.items) {
      await tabTo(page, log, (s) => s.testid === "toy" && s.value === it.id);
      await activateKey(page);
      await tabTo(page, log, (s) => s.testid === "place" && s.value === ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!, 12);
      await activateKey(page);
    }
    await tabTo(page, log, (s) => s.testid === "done");
    return activateKey(page);
  }
  if (m === "plant" && a.kind === "set") {
    await tabTo(page, log, (s) => s.testid === "choice" && !a.correct.includes(s.value));
    await activateKey(page);
    await tabTo(page, log, (s) => s.testid === "done");
    return activateKey(page);
  }
  if (m === "roll" && a.kind === "number") {
    await tabTo(page, log, (s) => s.testid === "choice" && s.value !== String(a.value));
    return activateKey(page);
  }
  if (a.kind !== "choice") throw new Error("choice");
  await tabTo(page, log, (s) => s.testid === "choice" && s.value !== a.correct);
  await activateKey(page);
  if (m === "kind") {
    await tabTo(page, log, (s) => s.testid === "done");
    await activateKey(page);
  }
}

const CASES: [number, Mode, ((e: Exercise) => boolean)?][] = [[1, "home"], [6, "homes"], [3, "grown", isChanger], [7, "families"], [2, "snack"], [7, "plant"], [6, "awake"], [6, "sort"], [4, "kind"], [7, "roll"]];

test.describe("riverbank-homes QA", () => {
  // eslint-disable-next-line no-empty-pattern
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "desktop project; viewports set explicitly"));

  test("keyboard only (real Tab/Enter/Space): every inner game, a first miss, then solve; focus visible, no inert stops, rings not clipped", async ({ page }) => {
    test.setTimeout(900_000);
    const errors = collectErrors(page);
    const report: string[] = [];
    for (const [level, mode, pick] of CASES) {
      const log: Stop[] = [];
      const ex = await startAt(page, level, mode, pick);
      await page.locator("body").focus();
      await keyboardMiss(page, ex, log);
      await ready(page);
      const afterMiss = await active(page);
      report.push(`${mode}: focus after miss → ${afterMiss.tag}[${afterMiss.testid}=${afterMiss.value}] disabled=${afterMiss.disabled}`);
      await keyboardSolve(page, ex, log);
      await nextExercise(page, ex.id);
      const inert = log.filter((s) => s.disabled && ["choice", "toy", "place", "baby", "done"].includes(s.testid));
      const noRing = log.filter((s) => !s.ring);
      const clipped = log.filter((s) => s.clipped);
      const uniq = (xs: Stop[]) => [...new Set(xs.map((s) => `${s.testid || s.tag}${s.value ? `=${s.value}` : ""}${s.clipped ? ` by ${s.clipped}` : ""}`))];
      report.push(`${mode}: ${log.length} stops; inert ${JSON.stringify(uniq(inert))}; no ring ${JSON.stringify(uniq(noRing))}; ring clipped ${JSON.stringify(uniq(clipped))}`);
      expect.soft(inert.map((s) => `${s.testid}=${s.value} "${s.label}"`), `${mode}: inert (aria-disabled) Tab stops`).toEqual([]);
      expect.soft(uniq(noRing), `${mode}: stops without a visible focus ring`).toEqual([]);
      expect.soft(uniq(clipped), `${mode}: focus ring clipped`).toEqual([]);
      expect.soft(afterMiss.tag === "body" || afterMiss.disabled, `${mode}: focus lost or on a disabled control after a miss`).toBe(false);
    }
    console.log(`KEYBOARD REPORT\n${report.join("\n")}`);
    expect(errors).toEqual([]);
  });

  test("captions while muted: story, explain, prompts, first-miss hint, model lines, Gentle Explorer ideas, roll call", async ({ page }) => {
    test.setTimeout(600_000);
    await captureCaptions(page);
    await setState(page, 0);
    await page.goto("/play/riverbank-homes");
    await press(page, '[data-testid="story-begin"]');
    // let the muted story play through its four beats (no skip)
    await page.locator('[data-testid="story"][data-beat="3"]').waitFor({ timeout: 60_000 }).catch(() => undefined);
    await ready(page);
    const story = await caps(page);
    for (const k of ["rh.story.1", "rh.story.2", "rh.story.3", "rh.story.4"]) expect.soft(story, `caption for ${k}`).toContain(LINES[k]!.text);
    const report: string[] = [`story+tutorial captions: ${JSON.stringify(story)}`];

    for (const [level, mode, pick] of CASES) {
      await page.evaluate(() => ((window as unknown as { __caps: string[] }).__caps = []));
      const ex = await startAt(page, level, mode, pick);
      const atStart = await caps(page);
      // first miss with the mouse (typical mistake), then second miss → model
      const a = ex.answer;
      if (mode === "kind" && a.kind === "choice") {
        // each idea tap is spoken: its caption must appear
        for (const o of a.options) {
          await press(page, sel("choice", o.id));
          await page.waitForTimeout(400);
          const now = await page.getByTestId("live-caption").textContent();
          expect.soft(now, `kind idea ${o.id} captioned`).toBe(LINES[o.say!]?.text);
        }
      }
      if (mode === "roll" && a.kind === "number") {
        const before = await page.getByTestId("live-caption").textContent();
        await press(page, '[data-testid="baby"][data-counted="false"]');
        await page.waitForTimeout(500);
        report.push(`roll: caption after counting a baby: "${await page.getByTestId("live-caption").textContent()}" (before "${before}"); visible badge: ${await page.locator(".rh-count").first().textContent()}`);
      }
      if (MATCH.includes(mode) && a.kind === "match") {
        const ts = a.targets.map((t) => t.id);
        for (const it of a.items) { await press(page, sel("toy", it.id)); await press(page, sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!)); }
        await press(page, '[data-testid="done"]');
      } else if (mode === "plant" && a.kind === "set") {
        await press(page, sel("choice", a.options.find((o) => !a.correct.includes(o.id))!.id));
        await press(page, '[data-testid="done"]');
      } else if (mode === "roll" && a.kind === "number") {
        await press(page, sel("choice", a.choices!.find((c) => c > a.value) ?? a.choices!.find((c) => c !== a.value)!));
      } else if (a.kind === "choice") {
        await press(page, sel("choice", a.options.find((o) => o.id !== a.correct)!.id));
        if (mode === "kind") await press(page, '[data-testid="done"]');
      }
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      const bubble = (await page.locator('[data-testid="helper"]').innerText().catch(() => "")).trim();
      await ready(page);
      const afterHint = await caps(page);
      report.push(`${mode}: start ${JSON.stringify(atStart)} | after miss ${JSON.stringify(afterHint.slice(atStart.length))} | helper text "${bubble}"`);
      // every caption is a catalogue line's text (no un-catalogued speech) — vars allowed
      const texts = Object.values(LINES).map((l) => l.text);
      const unknown = afterHint.filter((c) => !texts.some((t) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[a-z]+\}/g, ".+")}$`).test(c)));
      if (unknown.length) report.push(`${mode}: captions not matching a rh line (may be core lines): ${JSON.stringify(unknown)}`);
      expect.soft(afterHint.length, `${mode}: a hint caption after the first miss`).toBeGreaterThan(atStart.length);
    }
    console.log(`CAPTION REPORT\n${report.join("\n")}`);
  });

  test("raft progress after misses: one bend per solved item, none for a miss; sr-only text matches", async ({ page }) => {
    test.setTimeout(600_000);
    await setState(page, 1);
    await page.goto("/play/riverbank-homes");
    await press(page, '[data-testid="story-begin"]');
    await press(page, '[data-testid="story-skip"]').catch(() => undefined);
    const trail = page.getByTestId("river-trail");
    const rows: string[] = [];
    for (let i = 0; i < BAND; i++) {
      if ((await screen(page).count()) === 0) break;
      await ready(page);
      const ex = await current(page);
      const before = Number(await trail.getAttribute("data-done"));
      expect(before, `item ${i}: raft at bend ${i} before solving`).toBe(i);
      const misses = i % 3; // 0, 1, 2 misses in turn
      const a = ex.answer;
      for (let k = 0; k < misses; k++) {
        if (a.kind === "choice") {
          const left = a.options.filter((o) => o.id !== a.correct);
          const w = left[k];
          if (!w || (await page.locator(sel("choice", w.id)).getAttribute("aria-disabled")) === "true") break;
          await press(page, sel("choice", w.id));
          if (modeOf(ex) === "kind") await press(page, '[data-testid="done"]');
        } else if (a.kind === "match") {
          const ts = a.targets.map((t) => t.id);
          for (const it of a.items) { if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; await press(page, sel("toy", it.id)); await press(page, sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!)); }
          await press(page, '[data-testid="done"]');
        } else if (a.kind === "number") {
          await press(page, sel("choice", a.choices!.filter((c) => c !== a.value)[k] ?? a.choices!.find((c) => c !== a.value)!));
        } else if (a.kind === "set") {
          await press(page, sel("choice", a.options.find((o) => !a.correct.includes(o.id))!.id));
          await press(page, '[data-testid="done"]');
        }
        await answering(page);
        await helperGone(page);
        expect(Number(await trail.getAttribute("data-done")), `item ${i}: a miss does not move the raft`).toBe(before);
      }
      await answering(page);
      // solve (model if shown, else the right answer)
      const model = page.locator(".is-model:visible");
      if (await model.count()) {
        if (a.kind === "match" || a.kind === "set" || modeOf(ex) === "kind") await press(page, '[data-testid="done"]');
        else await press(page, '[data-testid="choice"].is-model');
      } else if (a.kind === "choice") {
        await press(page, sel("choice", a.correct));
        if (modeOf(ex) === "kind") await press(page, '[data-testid="done"]');
      } else if (a.kind === "match") {
        for (const it of a.items) { if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; await press(page, sel("toy", it.id)); await press(page, sel("place", a.pairs[it.id]!)); }
        await press(page, '[data-testid="done"]');
      } else if (a.kind === "set") {
        for (const id of a.correct) if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) !== "true") await press(page, sel("choice", id));
        await press(page, '[data-testid="done"]');
      } else if (a.kind === "number") {
        for (let n = 0; n < a.value; n++) await press(page, '[data-testid="baby"][data-counted="false"]');
        await press(page, sel("choice", a.value));
      }
      if (i < BAND - 1) {
        await expect(trail).toHaveAttribute("data-done", String(before + 1), { timeout: 10_000 });
        const sr = await trail.locator(".sr-only").textContent();
        const left = await page.locator(".rh-trail-raft").evaluate((e) => (e as HTMLElement).style.left);
        const lit = await page.locator(".rh-bend.is-home").count();
        rows.push(`item ${i} ${modeOf(ex)} misses=${misses}: done=${before + 1} lit=${lit} raft.left=${left} sr="${sr}"`);
        expect(lit).toBe(before + 1);
        expect(sr).toBe(`Ripple's raft: bend ${before + 1} of 8.`);
      }
      await nextExercise(page, ex.id);
    }
    console.log(`RAFT REPORT\n${rows.join("\n")}`);
  });

  test("reduced motion: raft jumps, homes don't wave, no infinite loops on board/story/reward; model is a dashed outline", async ({ page }) => {
    test.setTimeout(600_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
      const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
      const timing = a.effect?.getComputedTiming();
      return `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? a.constructor.name} on ${t?.tagName.toLowerCase()}.${String(t?.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")} (${timing?.iterations === Infinity ? "infinite" : `${timing?.duration}ms`})`;
    }));
    const report: string[] = [];
    await setState(page, 3);
    await page.goto("/play/riverbank-homes");
    await press(page, '[data-testid="story-begin"]');
    await page.waitForTimeout(1500);
    report.push(`story: ${JSON.stringify(await running())}`);
    await page.screenshot({ path: `${OUT}/rm-story.png` });
    await press(page, '[data-testid="story-skip"]').catch(() => undefined);
    await ready(page);
    report.push(`board: ${JSON.stringify(await running())}`);
    const raftTransition = await page.locator(".rh-trail-raft").evaluate((e) => getComputedStyle(e).transitionDuration);
    expect.soft(raftTransition, "raft transition under reduced motion").toBe("0s");
    // solve the first item, then look at the trail right after
    const ex = await current(page);
    if (ex.answer.kind === "choice") await press(page, sel("choice", ex.answer.correct));
    else throw new Error(`unexpected first kind ${modeOf(ex)}`);
    await page.waitForTimeout(120);
    const celebrating = await running();
    report.push(`celebration: ${JSON.stringify(celebrating)}`);
    const bend = await page.locator(".rh-bend.is-home").first().evaluate((e) => getComputedStyle(e).animationName);
    expect.soft(bend, "home wave under reduced motion").toBe("none");
    await page.screenshot({ path: `${OUT}/rm-celebrate.png` });
    expect.soft(celebrating.filter((s) => s.includes("infinite")), "no infinite loops while celebrating").toEqual([]);
    // model state
    const m = await startAt(page, 2, "snack");
    const ma = m.answer;
    if (ma.kind !== "choice") throw new Error("choice");
    const wrong = ma.options.filter((o) => o.id !== ma.correct);
    await press(page, sel("choice", wrong[0]!.id));
    await ready(page);
    await press(page, sel("choice", wrong[1]!.id));
    await answering(page);
    await page.waitForTimeout(800);
    const glow = page.locator('[data-testid="choice"].is-model');
    const st = await glow.evaluate((e) => { const c = getComputedStyle(e); return { outline: `${c.outlineStyle} ${c.outlineWidth}`, anim: c.animationName }; });
    report.push(`model: ${JSON.stringify(st)}; running ${JSON.stringify(await running())}`);
    expect.soft(st.outline.startsWith("dashed"), "model dashed outline").toBe(true);
    expect.soft(st.anim, "model halo loop off").toBe("none");
    await page.screenshot({ path: `${OUT}/rm-model.png` });
    // Ready in model state (plant)
    const p = await startAt(page, 7, "plant");
    const pa = p.answer;
    if (pa.kind !== "set") throw new Error("set");
    await press(page, sel("choice", pa.options.find((o) => !pa.correct.includes(o.id))!.id));
    await press(page, '[data-testid="done"]');
    await ready(page);
    await press(page, sel("choice", pa.options.filter((o) => !pa.correct.includes(o.id)).at(-1)!.id));
    await press(page, '[data-testid="done"]');
    await answering(page);
    await page.waitForTimeout(800);
    const rd = await page.getByTestId("done").evaluate((e) => { const c = getComputedStyle(e); return { cls: e.className, outline: `${c.outlineStyle} ${c.outlineWidth}`, anim: c.animationName }; });
    report.push(`plant model Ready: ${JSON.stringify(rd)}`);
    await page.screenshot({ path: `${OUT}/rm-plant-model.png` });
    console.log(`REDUCED MOTION REPORT\n${report.join("\n")}`);
  });

  test("normal motion: the Ready button in the model state does not scale (halo only)", async ({ page }) => {
    test.setTimeout(300_000);
    const p = await startAt(page, 7, "plant");
    const pa = p.answer;
    if (pa.kind !== "set") throw new Error("set");
    const wrongs = pa.options.filter((o) => !pa.correct.includes(o.id));
    await press(page, sel("choice", wrongs[0]!.id));
    await press(page, '[data-testid="done"]');
    await ready(page);
    await press(page, sel("choice", wrongs.at(-1)!.id));
    await press(page, '[data-testid="done"]');
    await answering(page);
    await page.waitForTimeout(800);
    const rd = await page.getByTestId("done").evaluate((e) => getComputedStyle(e).animationName);
    console.log(`READY MODEL ANIMATION: ${rd}`);
    expect(rd).toBe("rh-halo");
  });

  test("names and contrast: every control has an action name, pictures are named, no answer leaks; text contrast", async ({ page }) => {
    test.setTimeout(600_000);
    const report: string[] = [];
    for (const [level, mode, pick] of CASES) {
      const ex = await startAt(page, level, mode, pick);
      const info = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="game-screen"]')!;
        const btns = Array.from(root.querySelectorAll<HTMLElement>("button")).filter((b) => b.getBoundingClientRect().width > 0);
        const unnamed = btns.filter((b) => !(b.getAttribute("aria-label") || b.textContent?.trim())).map((b) => b.outerHTML.slice(0, 80));
        const names = btns.map((b) => b.getAttribute("aria-label") || b.textContent?.trim() || "");
        const imgs = Array.from(root.querySelectorAll<HTMLElement>('[role="img"], img, svg:not([aria-hidden="true"])')).filter((e) => !e.closest('[aria-hidden="true"]') && !e.closest("button"));
        const unnamedImgs = imgs.filter((e) => !(e.getAttribute("aria-label") || e.getAttribute("alt") || e.querySelector("title"))).map((e) => `${e.tagName}.${String(e.getAttribute("class") ?? "")}`);
        const srOnly = Array.from(root.querySelectorAll(".sr-only")).map((e) => e.textContent ?? "");
        return { names, unnamed, unnamedImgs, srOnly };
      });
      report.push(`${mode}: names ${JSON.stringify(info.names)}\n   sr-only ${JSON.stringify(info.srOnly)}`);
      expect.soft(info.unnamed, `${mode}: unnamed buttons`).toEqual([]);
      expect.soft(info.unnamedImgs, `${mode}: unnamed pictures`).toEqual([]);
      void ex;
    }
    // contrast of rendered text in the world
    await startAt(page, 4, "kind");
    const contrast = await page.evaluate(() => {
      const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!); };
      const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);
      const out: string[] = [];
      for (const s of [".rh-idea-words", ".rh-ready-word", ".prompt-pill"]) {
        const e = document.querySelector<HTMLElement>(s);
        if (!e) { out.push(`${s}: absent`); continue; }
        let bg = "rgba(0, 0, 0, 0)";
        for (let p: HTMLElement | null = e; p; p = p.parentElement) { const b = getComputedStyle(p).backgroundColor; if (rgb(b)[3] !== 0 && b !== "rgba(0, 0, 0, 0)") { bg = b; break; } }
        const fg = getComputedStyle(e).color;
        const [l1, l2] = [lum(rgb(fg)), lum(rgb(bg))];
        out.push(`${s}: fg ${fg} on ${bg} (first solid ancestor) = ${((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2)}:1, size ${getComputedStyle(e).fontSize}`);
      }
      return out;
    });
    report.push(`contrast: ${contrast.join(" | ")}`);
    console.log(`NAMES REPORT\n${report.join("\n")}`);
  });

  test("Gentle Explorer: an idea tapped right after the board appears is captioned (and not cut off by the prompt line)", async ({ page }) => {
    test.setTimeout(300_000);
    await captureCaptions(page);
    const rows: string[] = [];
    for (const wait of [0, 3000]) {
      const ex = await startAt(page, 4, "kind");
      const a = ex.answer;
      if (a.kind !== "choice") throw new Error("choice");
      await page.evaluate(() => ((window as unknown as { __caps: string[] }).__caps = []));
      await page.waitForTimeout(wait);
      const o = a.options.find((x) => x.id !== a.correct)!;
      await press(page, sel("choice", o.id));
      const t = Date.now();
      const samples: string[] = [];
      for (let i = 0; i < 8; i++) { samples.push(`${Date.now() - t}ms:${(await page.getByTestId("live-caption").textContent()) ?? ""}`); await page.waitForTimeout(250); }
      const pill = await page.getByTestId("prompt").innerText();
      rows.push(`wait ${wait}: idea "${LINES[o.say!]!.text}" → caption log ${JSON.stringify(await caps(page))}; samples ${JSON.stringify(samples)}; pill now "${pill.replace(/\s+/g, " ")}"`);
      expect.soft((await caps(page)).includes(LINES[o.say!]!.text), `wait ${wait}: idea captioned at all`).toBe(true);
      expect.soft(samples.filter((x) => x.endsWith(LINES[o.say!]!.text)).length, `wait ${wait}: idea caption stays up >= ~1 s`).toBeGreaterThanOrEqual(4);
    }
    console.log(`KIND CAPTION REPORT\n${rows.join("\n")}`);
  });

  test("reduced motion on the reward screen and the outro", async ({ page }) => {
    test.setTimeout(300_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const ex = await startAt(page, 7, "roll");
    if (ex.answer.kind !== "number") throw new Error("number");
    for (let i = 0; i < ex.answer.value; i++) await press(page, '[data-testid="baby"][data-counted="false"]');
    await press(page, sel("choice", ex.answer.value));
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
      const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
      return `${(a as CSSAnimation).animationName ?? "transition"} on ${t?.tagName.toLowerCase()}.${String(t?.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")} (${a.effect?.getComputedTiming().iterations === Infinity ? "infinite" : "finite"})`;
    }));
    await expect(page.getByTestId("outro").or(page.getByTestId("achievement")).first()).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(1500);
    const outro = await running();
    await page.screenshot({ path: `${OUT}/rm-outro.png` });
    await press(page, '[data-testid="outro-skip"]').catch(() => undefined);
    await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(1500);
    const reward = await running();
    await page.screenshot({ path: `${OUT}/rm-reward.png` });
    console.log(`RM OUTRO ${JSON.stringify(outro)}\nRM REWARD ${JSON.stringify(reward)}`);
    expect.soft(outro.filter((x) => x.includes("infinite")), "outro loops").toEqual([]);
    expect.soft(reward.filter((x) => x.includes("infinite")), "reward loops").toEqual([]);
  });

  test("drag: a wrong drop reaches Hoot's diagnosis, right drops by drag solve the item, and the raft moves", async ({ page }) => {
    test.setTimeout(300_000);
    const ex = await startAt(page, 6, "homes");
    const a = ex.answer;
    if (a.kind !== "match") throw new Error("match");
    const drag = async (from: string, to: string) => {
      const A = (await page.locator(from).first().boundingBox())!;
      const B = (await page.locator(to).first().boundingBox())!;
      await page.mouse.move(A.x + A.width / 2, A.y + A.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 14; i++) await page.mouse.move(A.x + A.width / 2 + ((B.x + B.width / 2 - A.x - A.width / 2) * i) / 14, A.y + A.height / 2 + ((B.y + B.height / 2 - A.y - A.height / 2) * i) / 14);
      await page.mouse.up();
      await page.waitForTimeout(150);
    };
    const ts = a.targets.map((t) => t.id);
    for (const it of a.items) await drag(sel("toy", it.id), sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!));
    for (const it of a.items) await expect(page.locator(sel("posted", it.id))).toBeVisible();
    await press(page, '[data-testid="done"]');
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await ready(page);
    expect(await page.getByTestId("river-trail").getAttribute("data-done")).toBe("0");
    for (const it of a.items) {
      if ((await page.locator(sel("toy", it.id)).count()) === 0) continue;
      await drag(sel("toy", it.id), sel("place", a.pairs[it.id]!));
      await expect(page.locator(sel("posted", it.id))).toBeVisible();
    }
    await press(page, '[data-testid="done"]');
    await expect(page.getByTestId("river-trail")).toHaveAttribute("data-done", "1", { timeout: 10_000 });
  });

  test("non-text contrast: animals placed on the moonlit night side stay visible (>= 3:1 against the panel)", async ({ page }) => {
    test.setTimeout(300_000);
    let ex = await startAt(page, 6, "sort", (e) => e.answer.kind === "match" && e.answer.items.some((i) => (i.art ?? "").includes("bat")));
    const a = ex.answer;
    if (a.kind !== "match") throw new Error("match");
    for (const it of a.items) { await press(page, sel("toy", it.id)); await press(page, sel("place", a.pairs[it.id]!)); }
    await page.waitForTimeout(600);
    const bat = a.items.find((i) => (i.art ?? "").includes("bat"))!;
    await page.locator(sel("place", "night")).screenshot({ path: `${OUT}/night-side-bat.png` });
    const r = await page.evaluate((batId) => {
      const lum = (h: string) => { const c = h.match(/[0-9a-f]{2}/gi)!.map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!; };
      const ratio = (x: string, y: string) => { const [p, q] = [lum(x), lum(y)]; return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
      const chip = document.querySelector(`[data-testid="place"][data-value="night"] .rh-chip[data-value="${batId}"] path`);
      const fill = chip?.getAttribute("fill") ?? "";
      return { fill, vsNight: ratio(fill, "#2c3e7a"), vsNightEdge: ratio(fill, "#23336a") };
    }, bat.id);
    console.log(`NIGHT CHIP ${bat.art}: ${JSON.stringify(r)}`);
    expect(r.vsNight, "bat body vs night panel").toBeGreaterThanOrEqual(3);
    ex = ex;
  });

  // ------------------------------------------------------------------------------------------------ layout sweep
  const CONTROLS = ['[data-testid="choice"]', '[data-testid="done"]', '[data-testid="toy"]', '[data-testid="place"]', '[data-testid="baby"]', '[data-testid="replay"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '.game-top button', '[aria-label^="Back to"]', '[data-testid="story-skip"]', '[data-testid="outro-skip"]', '[data-testid="play-again"]', '[data-testid="achievement"] button'];
  async function problems(page: Page, minPlay = 64): Promise<string[]> {
    return page.evaluate(({ sels, minPlay }) => {
      const bad: string[] = [];
      const doc = document.documentElement;
      if (doc.scrollWidth > innerWidth + 1) bad.push(`page scrolls x ${doc.scrollWidth}>${innerWidth}`);
      if (doc.scrollHeight > innerHeight + 1) bad.push(`page scrolls y ${doc.scrollHeight}>${innerHeight}`);
      const seen = new Set<Element>();
      for (const s of sels)
        for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
          if (seen.has(e)) continue;
          seen.add(e);
          const r = e.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          const name = `${e.dataset.testid ?? e.tagName}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
          const play = ["choice", "done", "toy", "place", "baby"].includes(e.dataset.testid ?? "");
          const min = play ? minPlay - 0.5 : 43.5;
          if (Math.min(r.width, r.height) < min) bad.push(`${name}: ${Math.round(r.width)}x${Math.round(r.height)} < ${min + 0.5}`);
          if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { bad.push(`${name}: off screen (${Math.round(r.left)},${Math.round(r.top)})-(${Math.round(r.right)},${Math.round(r.bottom)})`); continue; }
          for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
            const cs = getComputedStyle(p);
            if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
            const pr = p.getBoundingClientRect();
            if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1 || r.left < pr.left - 1 || r.right > pr.right + 1) { bad.push(`${name}: clipped by ${p.tagName}.${String(p.className).split(" ")[0]}`); break; }
          }
          // centre and four inner points (25% / 75%, inside even a round button) must hit the control
          const qx = [r.left + r.width * 0.25, r.left + r.width * 0.75], qy = [r.top + r.height * 0.25, r.top + r.height * 0.75];
          const pts = [[r.left + r.width / 2, r.top + r.height / 2], [qx[0], qy[0]], [qx[1], qy[0]], [qx[0], qy[1]], [qx[1], qy[1]]];
          const covered = pts.map(([x, y]) => document.elementFromPoint(x!, y!)).filter((h) => !h || !(h === e || e.contains(h)));
          if (covered.length) bad.push(`${name}: ${covered.length}/5 points covered by ${[...new Set(covered.map((h) => (h ? `${h.tagName.toLowerCase()}.${String(h.getAttribute("class") ?? "").split(" ")[0]}` : "nothing")))].join(",")}`);
        }
      return bad;
    }, { sels: CONTROLS, minPlay });
  }
  async function wrongOnce(page: Page, ex: Exercise, n: 1 | 2) {
    const a = ex.answer;
    const m = modeOf(ex);
    if (MATCH.includes(m) && a.kind === "match") {
      const ts = a.targets.map((t) => t.id);
      for (const it of a.items) { if ((await page.locator(sel("toy", it.id)).count()) === 0) continue; await press(page, sel("toy", it.id)); await press(page, sel("place", ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!)); }
      return press(page, '[data-testid="done"]');
    }
    if (m === "plant" && a.kind === "set") {
      const wr = a.options.filter((o) => !a.correct.includes(o.id));
      if (n === 1 || wr.length > 1) await press(page, sel("choice", wr[n - 1]?.id ?? wr[0]!.id));
      else await press(page, sel("choice", a.correct[0]!));
      return press(page, '[data-testid="done"]');
    }
    if (m === "roll" && a.kind === "number") return press(page, sel("choice", a.choices!.filter((c) => c !== a.value)[n - 1] ?? a.choices!.find((c) => c !== a.value)!));
    if (a.kind !== "choice") throw new Error("choice");
    await press(page, sel("choice", a.options.filter((o) => o.id !== a.correct)[n - 1]!.id));
    if (m === "kind") await press(page, '[data-testid="done"]');
  }
  for (const vp of VIEWPORTS) {
    test(`${vp.name}: every inner game in every state (start, helper, after hint, model walking, model, solved), and the reward`, async ({ page }) => {
      test.setTimeout(1_200_000);
      await page.setViewportSize(vp);
      const all: string[] = [];
      await setState(page, 0);
      await page.goto("/play/riverbank-homes");
      await press(page, '[data-testid="story-begin"]');
      await page.locator('[data-testid="story"][data-beat="1"]').waitFor({ timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      all.push(...(await problems(page)).map((p) => `${vp.name} story: ${p}`));
      await page.screenshot({ path: `${OUT}/${vp.name}-story.png` });
      for (const [level, mode, pick] of [[0, "home"] as [number, Mode], ...CASES]) {
        const tag = `${vp.name} L${level} ${mode}`;
        const ex = await startAt(page, level, mode, pick);
        await page.waitForTimeout(400);
        all.push(...(await problems(page)).map((p) => `${tag} start: ${p}`));
        await page.screenshot({ path: `${OUT}/${vp.name}-${mode}-L${level}-start.png` });
        await wrongOnce(page, ex, 1);
        await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
        await page.waitForTimeout(600);
        all.push(...(await problems(page)).map((p) => `${tag} helper: ${p}`));
        await page.screenshot({ path: `${OUT}/${vp.name}-${mode}-L${level}-helper.png` });
        await ready(page);
        await page.waitForTimeout(1200); // the came-back wiggle (2 x 520 ms) has finished
        all.push(...(await problems(page)).map((p) => `${tag} after hint: ${p}`));
        if (level === 0) continue;
        await wrongOnce(page, ex, 2);
        // the worked model walks (feedback phase) before it settles in "answering"
        await page.waitForTimeout(900);
        all.push(...(await problems(page)).map((p) => `${tag} model walking: ${p}`));
        await page.screenshot({ path: `${OUT}/${vp.name}-${mode}-L${level}-walking.png` });
        await answering(page);
        await page.waitForTimeout(500);
        all.push(...(await problems(page)).map((p) => `${tag} model: ${p}`));
        await page.screenshot({ path: `${OUT}/${vp.name}-${mode}-L${level}-model.png` });
        const m = modeOf(ex);
        if (MATCH.includes(m) || m === "plant" || m === "kind") await press(page, '[data-testid="done"]');
        else await press(page, '[data-testid="choice"].is-model');
        await page.waitForTimeout(250);
        all.push(...(await problems(page)).map((p) => `${tag} solved: ${p}`).filter((p) => !p.includes("covered")));
        await page.screenshot({ path: `${OUT}/${vp.name}-${mode}-L${level}-solved.png` });
      }
      // the reward after the finale (resume the roll call, solve it, skip the outro)
      const ex = await startAt(page, 7, "roll");
      if (ex.answer.kind !== "number") throw new Error("number");
      for (let i = 0; i < ex.answer.value; i++) await press(page, '[data-testid="baby"][data-counted="false"]');
      await press(page, sel("choice", ex.answer.value));
      await expect(page.getByTestId("outro").or(page.getByTestId("achievement")).first()).toBeVisible({ timeout: 40_000 });
      if (await page.getByTestId("outro").isVisible()) {
        await page.waitForTimeout(800);
        all.push(...(await problems(page)).map((p) => `${vp.name} outro: ${p}`));
        await page.screenshot({ path: `${OUT}/${vp.name}-outro.png` });
        await press(page, '[data-testid="outro-skip"]').catch(() => undefined);
      }
      await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 40_000 });
      await page.waitForTimeout(1200);
      all.push(...(await problems(page, 44)).map((p) => `${vp.name} reward: ${p}`));
      await page.screenshot({ path: `${OUT}/${vp.name}-reward.png` });
      console.log(`LAYOUT ${vp.name}\n${all.join("\n") || "(no problems)"}`);
      expect(all).toEqual([]);
    });
  }
});
