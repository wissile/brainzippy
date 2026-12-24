import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { balloonAtlas } from "../src/games/balloon-atlas/definition";
import { BAND } from "../src/games/balloon-atlas/generator";
import { LANDFORM_NAME, riverById } from "../src/games/balloon-atlas/data";
import { type Mode, atlasPlaceOf, landformSetOf, modeOf, riverOf, spotLandform } from "../src/games/balloon-atlas/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe for Yonder's Balloon Atlas (ages 9–12). Desktop project only (viewports set
 * explicitly). Synthetic profile only. Findings are collected per test into JSON under QA and soft-asserted, so one run
 * reports every defect rather than stopping at the first.
 */
const QA = reviewDir("balloon-atlas-qa");
mkdirSync(QA, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Qaqa", kidName: "Qatest", step: "done", parentSignup: "skipped" };
const SEED = 9191;
const P = (ex: Exercise, k: string) => (ex.params?.[k] as number | undefined) ?? 0;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");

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

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  // any same-origin page will do for writing storage; the JSON health route skips booting the whole app first
  await page.goto("/api/health");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-9-11", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "balloon-atlas": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, done = 3, seed = SEED, viaKeyboard = false) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(balloonAtlas, { level, seed: s });
  for (let guard = 0; guard < 300 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(balloonAtlas, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "balloon-atlas", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/balloon-atlas");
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

/* ------------------------------------------------------------------------------------------------ tap play */
const targetTid = (ex: Exercise) => (modeOf(ex) === "landform" ? "ya-spot" : "ya-page");
async function placeTap(page: Page, ex: Exercise, pairs: Record<string, string>) {
  for (const [item, target] of Object.entries(pairs)) {
    if ((await page.locator(sel("ya-card", item)).getAttribute("data-placed")) === target) continue;
    if ((await page.locator(sel("ya-card", item)).getAttribute("aria-disabled")) === "true") continue;
    await press(page, sel("ya-card", item));
    await press(page, sel(targetTid(ex), target));
  }
}
async function ticksTap(page: Page, want: readonly string[]) {
  const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  for (const id of on) if (!want.includes(id)) await press(page, sel("choice", id));
  for (const id of want) if (!on.includes(id)) await press(page, sel("choice", id));
}
async function stepsTap(page: Page, order: readonly string[]) {
  for (let i = 0; i < order.length; i++) {
    const step = page.locator(sel("ya-step", String(i)));
    if ((await step.getAttribute("aria-disabled")) !== "true") await press(page, sel("ya-step", String(i)));
  }
  for (const [i, id] of order.entries()) {
    if ((await page.locator(sel("ya-card", id)).getAttribute("data-placed")) === String(i)) continue;
    await press(page, sel("ya-card", id));
  }
}
/** A plausible wrong answer of the item's kind (first or second miss). */
function wrongPlan(ex: Exercise, n: 1 | 2): { kind: string; value: unknown } {
  const a = ex.answer;
  if (a.kind === "choice") return { kind: "choice", value: a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id))[n - 1]!.id };
  if (a.kind === "sequence") {
    const up = a.pieces.some((x) => x.id === "uphill");
    return { kind: "sequence", value: up && n === 1 ? [a.order[1]!, a.order[0]!, a.order[2]!, "uphill"] : [a.order[1]!, a.order[0]!, a.order[2]!, a.order[3]!] };
  }
  if (a.kind === "match" && modeOf(ex) === "atlas") {
    const wrongHemi = n === 1 ? (a.pairs.hemi === "h-north" ? "h-south" : "h-north") : "h-equator";
    return { kind: "atlas", value: { ...a.pairs, hemi: wrongHemi } };
  }
  if (a.kind === "match") {
    const used = new Set(Object.values(a.pairs));
    const spare = a.targets.find((t) => !used.has(t.id))!.id;
    return { kind: "match", value: { ...a.pairs, [a.items[0]!.id]: spare } };
  }
  return { kind: "set", value: null };
}
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const w = wrongPlan(ex, n);
  if (w.kind === "choice") return press(page, sel("choice", w.value as string));
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]?.id;
    await ticksTap(page, wrong ? [...a.correct, wrong] : a.correct.slice(1));
    return press(page, '[data-testid="done"]');
  }
  if (w.kind === "sequence") { await stepsTap(page, w.value as string[]); return press(page, '[data-testid="done"]'); }
  if (w.kind === "atlas") {
    for (const t of Object.values(w.value as Record<string, string>)) {
      const b = page.locator(sel("choice", t));
      if ((await b.getAttribute("aria-pressed")) !== "true" && (await b.getAttribute("aria-disabled")) !== "true") await press(page, sel("choice", t));
    }
    return press(page, '[data-testid="done"]');
  }
  await placeTap(page, ex, w.value as Record<string, string>);
  return press(page, '[data-testid="done"]');
}

/* ------------------------------------------------------------------------------------------------ the layout/legibility audit */
type Audit = string[];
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
    const hidden = (e: Element) => !!e.closest('[aria-hidden="true"], .sr-only') || getComputedStyle(e).visibility === "hidden" || getComputedStyle(e).display === "none";
    const top = { music: "missing", sound: "missing" } as Record<string, string>;
    for (const e of Array.from(document.querySelectorAll<HTMLElement>("button"))) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || hidden(e)) continue;
      const n = desc(e);
      if (e.dataset.testid === "music-toggle") top.music = "ok";
      if (e.dataset.testid === "sound-toggle") top.sound = "ok";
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
      for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]]) {
        const hit = document.elementFromPoint(r.left + r.width * fx!, r.top + r.height * fy!);
        if (!hit || !(hit === e || e.contains(hit))) {
          bad.push(`${n}: covered at (${fx},${fy}) by ${hit ? desc(hit) : "nothing"}`);
          if (e.dataset.testid === "music-toggle" || e.dataset.testid === "sound-toggle") top[e.dataset.testid === "music-toggle" ? "music" : "sound"] = "covered";
          break;
        }
      }
    }
    if (document.querySelector('[data-testid="game-screen"]')) for (const [k, v] of Object.entries(top)) if (v !== "ok") bad.push(`top-bar ${k} button ${v}`);
    // svg text inside the board (maps, river scene, river map), real rendered px via the screen CTM
    const svgMin: Record<string, number> = {};
    for (const t of Array.from(document.querySelectorAll<SVGTextElement>('[data-testid="ya-board"] svg text'))) {
      const txt = t.textContent?.trim();
      if (!txt) continue;
      const tr = t.getBoundingClientRect();
      if (tr.width === 0) continue;
      const svg = t.ownerSVGElement!;
      if (getComputedStyle(svg).display === "none") continue;
      const m = t.getScreenCTM();
      const k = m ? Math.hypot(m.a, m.b) : 1;
      const px = parseFloat(getComputedStyle(t).fontSize) * k;
      const key = `${String(svg.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}:${t.getAttribute("class")?.split(" ")[0] ?? "text"}`;
      svgMin[key] = Math.min(svgMin[key] ?? 99, Math.round(px * 10) / 10);
      if (px < 12 && !t.closest(".ya-frame")) bad.push(`svg text "${txt}" (${key}) renders at ${px.toFixed(1)} px (< 12)`);
      const sr = svg.getBoundingClientRect();
      if (t.closest(".ya-frame")) continue; // decorative postcard stamp, cropped by design (slice)
      if (tr.left < sr.left - 1 || tr.right > sr.right + 1 || tr.top < sr.top - 1 || tr.bottom > sr.bottom + 1) bad.push(`svg text "${txt}" runs outside its picture`);
      // clipped by the scene frame?
      const scene = t.closest(".ya-scene");
      if (scene) {
        const cr = scene.getBoundingClientRect();
        if (tr.left < cr.left - 1 || tr.right > cr.right + 1 || tr.top < cr.top - 1 || tr.bottom > cr.bottom + 1) bad.push(`svg text "${txt}" clipped by the scene frame`);
      }
    }
    // HTML text under 12 px on the play screen
    const root = document.querySelector('[data-testid="game-screen"]') ?? document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim() || el.closest("svg")) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width === 0 || el.closest(".sr-only") || getComputedStyle(el).visibility === "hidden") continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 11.95) bad.push(`text "${n.textContent.trim().slice(0, 40)}" at ${fs}px (< 12) in ${desc(el)}`);
      if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1 || r.left < -1) bad.push(`text "${n.textContent.trim().slice(0, 30)}" off screen`);
    }
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".ya-card, .ya-tick, .ya-opt, .ya-spot, .ya-page-btn, .ya-rowopt, .ya-check, .ya-model, .ya-letter, .ya-method, .ya-panel, .ya-bigletter, .ya-tab"))) {
      if (el.getBoundingClientRect().width === 0) continue;
      if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content taller than its box (${el.scrollHeight} > ${el.clientHeight})`);
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== "visible" && !el.classList.contains("ya-tab")) bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content wider than its box`);
    }
    // a spot name or step label that leaves the picture
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".ya-spot"))) {
      const r = el.getBoundingClientRect();
      const s = el.closest(".ya-scene")?.getBoundingClientRect();
      if (s && (r.left < s.left - 1 || r.right > s.right + 1 || r.top < s.top - 1 || r.bottom > s.bottom + 1)) bad.push(`${desc(el)} sticks out of the scene`);
    }
    // overlapping spots/steps (one covering another's letter)
    const spots = Array.from(document.querySelectorAll<HTMLElement>(".ya-spot")).map((e) => ({ e, r: e.getBoundingClientRect() }));
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i]!.r, b = spots[j]!.r;
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push(`${desc(spots[i]!.e)} overlaps ${desc(spots[j]!.e)}`);
      }
    // helper must not cover the scene or panel content
    const helper = document.querySelector<HTMLElement>('[data-testid="helper"]');
    if (helper && helper.getBoundingClientRect().width) {
      const h = helper.getBoundingClientRect();
      if (h.bottom > vh + 1 || h.right > vw + 1 || h.left < -1 || h.top < -1) bad.push(`helper off screen (${Math.round(h.left)},${Math.round(h.top)}–${Math.round(h.right)},${Math.round(h.bottom)})`);
      for (const s of [".ya-scene", ".ya-letter", ".ya-method", ".ya-model", '[data-testid="prompt"]', ".ya-ticks", ".ya-cards", ".ya-options", ".ya-rows"]) {
        const el = document.querySelector(s);
        const t = el?.getBoundingClientRect();
        if (!t || !t.width) continue;
        const ox = Math.min(h.right, t.right) - Math.max(h.left, t.left), oy = Math.min(h.bottom, t.bottom) - Math.max(h.top, t.top);
        if (ox > 4 && oy > 4) {
          const top = document.elementFromPoint(Math.max(h.left, t.left) + ox / 2, Math.max(h.top, t.top) + oy / 2);
          if (top && helper.contains(top)) bad.push(`helper covers ${s} (${Math.round(ox)}x${Math.round(oy)} px)`);
        }
      }
    }
    // room to spare: on wide screens the panel's free height, on portrait phones the scene's height above its minimum
    const room: Record<string, number> = {};
    const panel = document.querySelector<HTMLElement>(".ya-panel");
    if (panel && panel.getBoundingClientRect().width) {
      // side by side (grid): the panel is as tall as its content, up to the layout's height
      const layout = panel.parentElement!;
      if (getComputedStyle(layout).display === "grid") room.panel = Math.round(layout.clientHeight - panel.scrollHeight);
      const scene = document.querySelector<HTMLElement>(".ya-scene");
      if (scene) room.scene = Math.round(scene.getBoundingClientRect().height - parseFloat(getComputedStyle(scene).minHeight || "0"));
    }
    return { bad, svgMin, room };
  });
/**
 * The app self-hosts its fonts (font-display: swap); a runner where they don't load (CI) lays the page out in the
 * fallback, DejaVu Sans, which is much wider. Layouts must fit both, so every audit runs twice: as loaded, and with the
 * fallback forced.
 */
const FALLBACK_CSS = '*, *::before, *::after { font-family: "DejaVu Sans", sans-serif !important; }';
async function auditBothFonts(page: Page, shotPath?: string) {
  const app = await auditPage(page);
  const tag = await page.addStyleTag({ content: FALLBACK_CSS });
  const fb = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null)))).then(() => auditPage(page));
  if (shotPath) await page.screenshot({ path: shotPath });
  await tag.evaluate((e) => (e as Element).remove());
  return { bad: [...app.bad, ...fb.bad.map((b) => `[fallback font] ${b}`)], svgMin: app.svgMin, room: app.room, roomFallback: fb.room };
}

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean; tag?: string }[] = [
  { level: 0, mode: "pack" }, { level: 7, mode: "pack", want: (e) => e.answer.kind === "set" && e.answer.options.length >= 6, tag: "pack6" },
  { level: 7, mode: "leave" }, { level: 3, mode: "rainforest" },
  { level: 1, mode: "landform", want: (e) => landformSetOf(e) === "coast" }, { level: 7, mode: "landform", want: (e) => P(e, "n") === 4, tag: "landform4" },
  { level: 3, mode: "riverseq" }, { level: 6, mode: "riverseq", want: (e) => P(e, "up") === 1, tag: "riverseq-up" },
  { level: 2, mode: "riverdir", want: (e) => riverOf(e).id === "lena", tag: "riverdir-lena" },
  { level: 3, mode: "continent" }, { level: 7, mode: "country", want: (e) => P(e, "n") === 4, tag: "country4" },
  { level: 4, mode: "home" }, { level: 5, mode: "food" }, { level: 7, mode: "fit" },
  { level: 4, mode: "atlas", want: (e) => atlasPlaceOf(e).id === "alaska", tag: "atlas-alaska" },
  { level: 0, mode: "atlas", tag: "atlas-last" },
];

for (const vp of VIEWPORTS) {
  test(`QA layout ${vp.name}: story, every inner game (start, helper, after miss, model), outro and reward`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_500_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const out: Record<string, Audit> = {};
    const svg: Record<string, Record<string, number>> = {};
    const shot = (n: string) => page.screenshot({ path: `${QA}/${vp.name}-${n}.png` });
    const room: Record<string, unknown> = {};
    const audit = async (key: string) => {
      // BZ_FALLBACK_SHOTS=1 also saves a screenshot of every state in the fallback font (off by default: slow)
      const a = await auditBothFonts(page, process.env.BZ_FALLBACK_SHOTS ? `${QA}/${vp.name}-fallback-${key.replace(/\s+/g, "-")}.png` : undefined);
      if (a.bad.length) out[key] = a.bad;
      if (Object.keys(a.svgMin).length) svg[key] = a.svgMin;
      room[key] = { app: a.room, fallback: a.roomFallback };
    };
    await setState(page, 0);
    await page.goto("/play/balloon-atlas");
    await page.getByTestId("story-begin").waitFor({ timeout: 20_000 });
    await press(page, '[data-testid="story-begin"]');
    await page.waitForTimeout(900);
    await audit("story");
    await shot("00-story");
    await press(page, '[data-testid="story-skip"]');
    await answering(page);
    await page.waitForTimeout(1500);
    await audit("tutorial");
    await shot("01-tutorial");
    for (const c of CASES) {
      const name = c.tag ?? c.mode;
      const ex = await startAt(page, c.level, c.mode, c.want, 3);
      await page.waitForTimeout(600);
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
      if (c.tag === "atlas-last") {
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
    writeFileSync(`${QA}/layout-${vp.name}.json`, JSON.stringify({ issues: out, svgMinPx: svg, room }, null, 1));
    expect.soft(out, `${vp.name} layout issues`).toEqual({});
    expect.soft(errors).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ keyboard only */
type Stop = { what: string; disabled: boolean; visible: boolean; ring: string };
async function tabTo(page: Page, selector: string, max = 45, back = false): Promise<Stop[]> {
  const stops: Stop[] = [];
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return stops;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    stops.push(await focusInfo(page));
  }
  throw new Error(`Tab never reached ${selector}; stops: ${stops.map((s) => s.what).join(" › ")}`);
}
const tabEither = (page: Page, s: string) => tabTo(page, s, 40).catch(() => tabTo(page, s, 40, true));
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
    return { what: `${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}${e.dataset.value ? `=${e.dataset.value}` : ""}]` : ""} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 50)}"`, disabled: e.getAttribute("aria-disabled") === "true", visible: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, ring };
  });
const activeIs = (page: Page) => page.evaluate(() => { const e = document.activeElement as HTMLElement | null; return e ? `${e.dataset.testid ?? e.tagName.toLowerCase()}${e.dataset.value ? `=${e.dataset.value}` : ""}${e.getAttribute("aria-disabled") === "true" ? " (disabled)" : ""}` : "none"; });

const KB_CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "pack" }, { level: 1, mode: "leave" }, { level: 3, mode: "rainforest" }, { level: 1, mode: "landform" }, { level: 7, mode: "landform", want: (e) => P(e, "n") === 4 },
  { level: 2, mode: "riverseq" }, { level: 6, mode: "riverseq", want: (e) => P(e, "up") === 1 }, { level: 2, mode: "riverdir" },
  { level: 3, mode: "continent" }, { level: 7, mode: "country", want: (e) => P(e, "n") === 4 }, { level: 4, mode: "home" }, { level: 5, mode: "fit" }, { level: 0, mode: "atlas" },
];

for (const vp of [VIEWPORTS[4]!, VIEWPORTS[0]!, VIEWPORTS[2]!]) {
  test(`QA keyboard only ${vp.name}: every inner game by Tab/Enter/Space, misses, model, focus order and rings`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_200_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const log: Record<string, unknown> = {};
    const issues: string[] = [];
    const note = (m: string, stops: Stop[]) => {
      for (const s of stops) {
        if (s.what === "body") continue;
        if (s.disabled) issues.push(`${m}: Tab stops on a disabled control ${s.what}`);
        if (!s.visible) issues.push(`${m}: Tab stops on an invisible/off-screen element ${s.what}`);
        if (s.ring !== "visible") issues.push(`${m}: focus ring ${s.ring} on ${s.what}`);
      }
    };
    for (const [i, c] of KB_CASES.entries()) {
      const key = `${c.mode} L${c.level}`;
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 11, true);
      const a = ex.answer;
      const steps: string[] = [];
      const k1 = (n: number) => (n % 2 ? " " : "Enter");
      const first = await tabTo(page, '[data-testid="ya-board"] button:not([aria-disabled="true"])');
      steps.push(`Tab ×${first.length} from Start to the first board control: ${first.map((s) => s.what).join(" › ")}`);
      note(key, first);
      // full tab cycle on the board: the order of stops
      const order: string[] = [];
      for (let t = 0; t < 30; t++) {
        await page.keyboard.press("Tab");
        const f = await focusInfo(page);
        order.push(f.what);
        note(`${key} tab cycle`, [f]);
        if (/nav-back|music-toggle|sound-toggle/.test(f.what) && t > 3) break;
      }
      steps.push(`board tab order: ${order.join(" › ")}`);
      const kbPlace = async (pairs: Record<string, string>, n: number) => {
        const tid = targetTid(ex);
        for (const [item, target] of Object.entries(pairs)) {
          const card = page.locator(sel("ya-card", item));
          if ((await card.getAttribute("data-placed")) === target || (await card.getAttribute("aria-disabled")) === "true") continue;
          note(key, await tabEither(page, sel("ya-card", item)));
          await page.keyboard.press(k1(n));
          await page.waitForTimeout(150);
          const f = await activeIs(page);
          if (!f.startsWith(tid)) issues.push(`${key}: after picking card ${item} focus is ${f}, not a ${tid}`);
          note(key, await tabEither(page, sel(tid, target)));
          await page.keyboard.press(k1(n + 1));
          await page.waitForTimeout(150);
          if ((await card.getAttribute("data-placed")) !== target) issues.push(`${key}: ${k1(n + 1) === " " ? "Space" : "Enter"} on ${tid} ${target} did not place ${item}`);
          const after = await activeIs(page);
          if (!/^ya-card|^done/.test(after)) issues.push(`${key}: after placing ${item} focus is ${after}`);
        }
      };
      const kbTicks = async (want: readonly string[]) => {
        const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
        for (const id of [...on.filter((x) => !want.includes(x)), ...want.filter((x) => !on.includes(x))]) {
          note(key, await tabEither(page, sel("choice", id)));
          const before = await page.locator(sel("choice", id)).getAttribute("aria-pressed");
          await page.keyboard.press(" ");
          await page.waitForTimeout(80);
          if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) === before) issues.push(`${key}: Space did not toggle tick ${id}`);
        }
      };
      const kbSteps = async (order: readonly string[], n: number) => {
        for (const [ix, id] of order.entries()) {
          if ((await page.locator(sel("ya-step", String(ix))).getAttribute("aria-disabled")) === "true" && (await page.locator(sel("ya-card", id)).getAttribute("data-placed")) === String(ix)) continue;
          if ((await page.locator(sel("ya-card", id)).getAttribute("aria-disabled")) === "true") continue;
          note(key, await tabEither(page, sel("ya-card", id)));
          await page.keyboard.press(k1(n + ix));
          await page.waitForTimeout(150);
          const placed = await page.locator(sel("ya-card", id)).getAttribute("data-placed");
          if (placed === null) issues.push(`${key}: ${k1(n + ix) === " " ? "Space" : "Enter"} on river card ${id} did not place it`);
        }
      };
      const miss = async (n: 1 | 2) => {
        const w = wrongPlan(ex, n);
        if (w.kind === "choice") {
          note(key, await tabEither(page, sel("choice", w.value as string)));
          await page.keyboard.press(k1(n + i));
          return;
        }
        if (a.kind === "set") {
          const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
          const wrong = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]?.id;
          await kbTicks(wrong ? [...a.correct, wrong] : a.correct.slice(1));
        } else if (w.kind === "sequence") {
          const order = w.value as string[];
          // after a miss only the empty steps take cards; fill them in step order
          const cur = await page.locator('[data-testid="ya-step"]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-disabled") === "true" && e.classList.contains("is-ok")));
          const todo = order.map((x, ix) => (cur[ix] ? null : x)).filter((x): x is string => !!x && x !== null);
          const lockedIds = await page.locator('[data-testid="ya-card"].is-ok').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
          await kbSteps(todo.filter((x) => !lockedIds.includes(x)), n);
        } else if (w.kind === "atlas") {
          for (const t of Object.values(w.value as Record<string, string>)) {
            const b = page.locator(sel("choice", t));
            if ((await b.getAttribute("aria-pressed")) === "true" || (await b.getAttribute("aria-disabled")) === "true") continue;
            note(key, await tabEither(page, sel("choice", t)));
            await page.keyboard.press(k1(n));
            await page.waitForTimeout(80);
            if ((await b.getAttribute("aria-pressed")) !== "true") issues.push(`${key}: ${k1(n) === " " ? "Space" : "Enter"} did not pick atlas sticker ${t}`);
          }
        } else await kbPlace(w.value as Record<string, string>, n + i);
        note(key, await tabEither(page, '[data-testid="done"]'));
        await page.keyboard.press(k1(n + i + 1));
      };
      await miss(1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${key}: no helper after a keyboard first miss`));
      await answering(page);
      await page.waitForTimeout(250);
      const after1 = await activeIs(page);
      steps.push(`focus after the first miss: ${after1}`);
      if (/disabled|^none|^body/.test(after1)) issues.push(`${key}: focus after the first miss lands on ${after1}`);
      await miss(2);
      await answering(page);
      await page.waitForTimeout(400);
      const after2 = await activeIs(page);
      steps.push(`focus with the model: ${after2}`);
      if (!/done|choice/.test(after2) || /disabled/.test(after2)) issues.push(`${key}: focus with the worked model is ${after2}`);
      await page.screenshot({ path: `${QA}/kb-${vp.name}-${c.mode}-L${c.level}-model.png` });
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

/* ------------------------------------------------------------------------------------------------ screen reader */
function voiceTexts(): string[] {
  const out: string[] = [];
  const walk = (v: unknown, k = "") => {
    if (typeof v === "string" && (k === "text" || k === "")) out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, k === "vary" ? "" : k));
    else if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) walk(vv, kk);
  };
  walk(JSON.parse(readFileSync("src/audio/voiceLines.json", "utf8")));
  walk(JSON.parse(readFileSync("src/games/balloon-atlas/voice.json", "utf8")));
  return out;
}
const asPattern = (t: string) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[^}]+\}/g, ".+?")}$`);

test("QA screen reader: names of maps/panorama, map information as text, no answer leak, hints captioned (muted)", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  await recordCaptions(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  const issues: string[] = [];
  const dump: Record<string, unknown> = {};
  const allCaps: string[] = [];
  for (const c of [...KB_CASES, { level: 2, mode: "riverdir" as Mode, want: (e: Exercise) => riverOf(e).id === "amazon" }, { level: 4, mode: "atlas" as Mode, want: (e: Exercise) => atlasPlaceOf(e).polar }]) {
    const key = `${c.mode} L${c.level}`;
    const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 23);
    await page.waitForTimeout(500);
    const tree = await screen(page).ariaSnapshot();
    const info = await page.evaluate(() => {
      const board = document.querySelector('[data-testid="ya-board"]')!;
      const unnamed = Array.from(board.querySelectorAll<HTMLElement>("button")).filter((b) => !(b.getAttribute("aria-label") ?? b.textContent ?? "").trim()).length;
      const exposedSvgs = Array.from(board.querySelectorAll("svg")).filter((s) => !s.closest('[aria-hidden="true"]') && s.getAttribute("aria-hidden") !== "true" && !s.getAttribute("aria-label") && !s.closest("[role=img]")).length;
      const maps = Array.from(board.querySelectorAll('[data-testid="ya-worldmap"], [data-testid="ya-rivermap"], svg.ya-panorama, .ya-scene-svg')).map((s) => ({ cls: s.getAttribute("class"), hidden: !!s.closest('[aria-hidden="true"]'), name: s.getAttribute("aria-label") }));
      const sr = Array.from(document.querySelectorAll('[data-testid="game-screen"] .sr-only')).map((e) => e.textContent ?? "").join(" | ");
      const scene = board.querySelector("section.ya-scene")?.getAttribute("aria-label");
      return { unnamed, exposedSvgs, maps, sr, scene };
    });
    const acc = `${tree} ${info.sr}`;
    if (info.unnamed) issues.push(`${key}: ${info.unnamed} board buttons without a name`);
    if (info.exposedSvgs) issues.push(`${key}: ${info.exposedSvgs} exposed svg(s) without a text alternative`);
    // is the item's own text alternative (a11yDescription) anywhere in the accessibility tree?
    const descHead = ex.a11yDescription.slice(0, 40);
    const descShown = await page.evaluate((h) => document.body.innerHTML.includes(h.replace(/&/g, "&amp;").replace(/"/g, "&quot;")) || document.body.textContent!.includes(h), descHead);
    if (!descShown) issues.push(`${key}: the exercise's a11yDescription ("${descHead}…") is not rendered anywhere (not in an aria-label, sr-only text or visible text)`);
    // map information a sighted child uses
    const m = modeOf(ex);
    if (m === "riverdir") {
      const r = riverById(riverOf(ex).id);
      if (!acc.includes(r.high) || !acc.includes(r.sea.split(" (")[0]!)) issues.push(`${key}: the river map's high ground ("${r.high}") and sea ("${r.sea}") are only drawn in an aria-hidden SVG; the accessible tree has neither, though the prompt says "Look for the high ground and the sea"`);
      if (!/north at the top|north/i.test(acc.replace(/flows north|North\b(?=[^a-z]*\(|")/g, ""))) issues.push(`${key}: the compass (north arrow) is not available as text`);
    }
    if (m === "atlas") {
      const pl = atlasPlaceOf(ex);
      if (!/equator/i.test(acc.replace(/On the equator|equator"/gi, "")) || !/degrees|south of|north of|below|above/i.test(acc)) issues.push(`${key}: the pin's position relative to the equator (${pl.at[1]}°) is only drawn on an aria-hidden world map; no text says where the pin sits`);
    }
    if (m === "rainforest" && !/tropic/i.test(acc)) issues.push(`${key}: the shaded tropics on Ripple's map are not available as text`);
    if (m === "landform" && ex.answer.kind === "match") {
      for (const t of ex.answer.targets) {
        const nm = await page.locator(sel("ya-spot", t.id)).getAttribute("aria-label");
        const lf = spotLandform(ex, t.id);
        if (new RegExp(`\\b${LANDFORM_NAME[lf]}\\b`, "i").test(nm ?? "")) issues.push(`${key}: spot ${t.id}'s accessible name names its own landform (${LANDFORM_NAME[lf]}) before it is placed: "${nm}"`);
      }
    }
    if (ex.answer.kind === "choice") {
      const names = await page.locator('[data-testid="choice"]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
      if (names.some((n) => /correct|right/i.test(n.replace(/Choose.*?:/, "").replace(/right (now|here)/i, "")) && /\((correct|checked: right)\)/.test(n))) issues.push(`${key}: an option is announced as correct before answering`);
    }
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(600);
    const bubble = (await page.locator('[data-testid="helper"]').innerText().catch(() => "")).replace(/\s+/g, " ").trim();
    const caps = await captions(page);
    if (bubble && !caps.some((t) => bubble.includes(t) || t.includes(bubble))) issues.push(`${key}: the helper's hint "${bubble.slice(0, 70)}" never reached the live region`);
    await answering(page);
    const treeAfter = await screen(page).ariaSnapshot();
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(700);
    const treeModel = await screen(page).ariaSnapshot();
    if (!/How Ripple works it out|model|Step 1|\(model\)|answer/i.test(treeModel) && !(await page.locator('[data-testid="model-steps"]').count())) issues.push(`${key}: the worked model is not exposed as text`);
    dump[key] = { start: tree, afterFirst: treeAfter, model: treeModel, maps: info.maps, sr: info.sr, scene: info.scene, a11yDescription: ex.a11yDescription };
    allCaps.push(...caps);
    writeFileSync(`${QA}/screenreader.json`, JSON.stringify({ issues, dump }, null, 1));
  }
  allCaps.push(...(await captions(page)));
  const patterns = voiceTexts().map(asPattern);
  const unmatched = [...new Set(allCaps)].filter((t) => !patterns.some((p) => p.test(t)));
  for (const u of unmatched) issues.push(`caption not in any voice catalogue (speech/caption mismatch?): "${u.slice(0, 90)}"`);
  writeFileSync(`${QA}/screenreader.json`, JSON.stringify({ issues, captions: [...new Set(allCaps)], unmatched, dump }, null, 1));
  expect(allCaps.length, "captions were recorded while muted").toBeGreaterThan(10);
  expect.soft(issues).toEqual([]);
});

test("QA captions: a whole muted round from the story by tap, every spoken line reaches the live region", async ({ page }) => {
  desktopOnly();
  test.setTimeout(600_000);
  await recordCaptions(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  const want = JSON.parse(readFileSync("src/games/balloon-atlas/voice.json", "utf8")).lines as Record<string, { text: string; vary?: string[] }>;
  await setState(page, 4);
  await page.goto("/play/balloon-atlas");
  await press(page, '[data-testid="story-begin"]');
  // let the intro play through, muted, without skipping
  await expect(screen(page)).toHaveAttribute("data-phase", /answering|counting/, { timeout: 120_000 });
  const intro = await captions(page);
  const missingIntro = ["ya.story.intro1", "ya.story.intro2", "ya.story.intro3", "ya.story.intro4"].filter((id) => !intro.includes(want[id]!.text));
  // play the round by tap, wrong first on items 1 and 5 to hear hints; wait for between-lines after items 2, 4, 6
  const ids: string[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    await answering(page).catch(() => undefined);
    const id = (await screen(page).getAttribute("data-exercise"))!;
    const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
    const ex = buildRound(balloonAtlas, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
    ids.push(`${id}:${modeOf(ex)}`);
    if (i === 1 || i === 5) { await missOnce(page, ex, 1); await answering(page); }
    const a = ex.answer;
    if (a.kind === "choice") await press(page, sel("choice", a.correct));
    else if (a.kind === "set") { await ticksTap(page, a.correct); await press(page, '[data-testid="done"]'); }
    else if (a.kind === "sequence") { await stepsTap(page, a.order); await press(page, '[data-testid="done"]'); }
    else if (a.kind === "match" && modeOf(ex) === "atlas") {
      for (const t of Object.values(a.pairs)) if ((await page.locator(sel("choice", t)).getAttribute("aria-pressed")) !== "true") await press(page, sel("choice", t));
      await press(page, '[data-testid="done"]');
    } else if (a.kind === "match") { await placeTap(page, ex, a.pairs as Record<string, string>); await press(page, '[data-testid="done"]'); }
    await nextExercise(page, id);
  }
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 60_000 });
  // let the outro play through (muted)
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 120_000 }).catch(async () => press(page, '[data-testid="outro-skip"]'));
  await page.waitForTimeout(1500);
  const all = await captions(page);
  const textOf = (k: string) => [want[k]!.text, ...(want[k]!.vary ?? [])];
  const missingBetween = ["ya.story.between2", "ya.story.between4", "ya.story.between6"].filter((k) => !all.some((c) => textOf(k).includes(c)));
  const missingOutro = ["ya.story.outro1", "ya.story.outro2", "ya.story.outro3", "ya.story.outro4"].filter((k) => !all.some((c) => textOf(k).some((t) => asPattern(t).test(c))));
  const patterns = voiceTexts().map(asPattern);
  const unmatched = [...new Set(all)].filter((t) => !patterns.some((p) => p.test(t)));
  writeFileSync(`${QA}/captions-round.json`, JSON.stringify({ ids, missingIntro, missingBetween, missingOutro, unmatched, captions: all }, null, 1));
  expect.soft(missingIntro, "intro lines missing from the live region").toEqual([]);
  expect.soft(missingBetween, "between-landing lines missing from the live region").toEqual([]);
  expect.soft(missingOutro, "outro lines missing from the live region").toEqual([]);
  expect.soft(unmatched, "captions not in any voice catalogue").toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ reduced motion */
const running = (page: Page) =>
  page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    const name = (a as CSSAnimation).animationName ?? `transition:${(a as CSSTransition).transitionProperty}`;
    const it = a.effect?.getComputedTiming().iterations;
    return `${name}${it === Infinity ? "(∞)" : ""}@${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}` : "?"}`;
  }))]);

test("QA reduced motion: balloon (story), sky, landings, pin, model pulses, outro", async ({ page }) => {
  desktopOnly();
  test.setTimeout(500_000);
  const res: Record<string, unknown> = {};
  for (const rm of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion: rm });
    await page.setViewportSize({ width: 1280, height: 800 });
    const r: Record<string, string[]> = {};
    await setState(page, 0);
    await page.goto("/play/balloon-atlas");
    await press(page, '[data-testid="story-begin"]');
    const story: string[] = [];
    for (let i = 0; i < 8; i++) { story.push(...(await running(page))); await page.waitForTimeout(300); }
    r.story = [...new Set(story)];
    await page.screenshot({ path: `${QA}/motion-${rm}-story.png` });
    await press(page, '[data-testid="story-skip"]');
    await answering(page);
    await page.waitForTimeout(800);
    r.board = await running(page);
    // the atlas page: the pin and the model pulses
    const ex = await startAt(page, 0, "atlas", () => true, 3, SEED + 5);
    const pin: string[] = [];
    for (let i = 0; i < 4; i++) { pin.push(...(await running(page))); await page.waitForTimeout(120); }
    r.atlasStart = [...new Set(pin)];
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(700);
    r.atlasModel = await running(page);
    // a landing (solve → next item → between line) on a match board
    const lf = await startAt(page, 1, "landform", () => true, 1, SEED + 6);
    await missOnce(page, lf, 1);
    await answering(page);
    await missOnce(page, lf, 2);
    await answering(page);
    await page.waitForTimeout(600);
    r.landformModel = await running(page);
    await press(page, '[data-testid="done"]');
    const land: string[] = [];
    for (let i = 0; i < 12; i++) { land.push(...(await running(page))); await page.waitForTimeout(150); }
    r.landing = [...new Set(land)];
    // outro
    const last = await startAt(page, 0, "atlas", () => true, 3, SEED + 7);
    const a = last.answer;
    if (a.kind === "match") for (const t of Object.values(a.pairs)) await press(page, sel("choice", t));
    await press(page, '[data-testid="done"]');
    await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
    const outro: string[] = [];
    for (let i = 0; i < 8; i++) { outro.push(...(await running(page))); await page.waitForTimeout(250); }
    r.outro = [...new Set(outro)];
    await page.screenshot({ path: `${QA}/motion-${rm}-outro.png` });
    res[rm] = r;
  }
  writeFileSync(`${QA}/motion.json`, JSON.stringify(res, null, 1));
  const red = res.reduce as Record<string, string[]>;
  const moving = Object.entries(red).flatMap(([k, v]) => v.filter((s) => /\(∞\)|float|drift|camera|ya-pin|ya-model|ya-glow|nudge|transform/.test(s)).map((s) => `${k}: ${s}`));
  expect.soft(moving, "motion under prefers-reduced-motion").toEqual([]);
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
    const bad: string[] = [];
    const root = document.querySelector('[data-testid="ya-board"]') ?? document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim() || el.closest(".sr-only")) continue;
      seen.add(el);
      if (el.getBoundingClientRect().width === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden") continue;
      let op = 1;
      for (let e: Element | null = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
      const btn = el.closest("button");
      const inactive = btn?.getAttribute("aria-disabled") === "true" && !btn.className.match(/is-ok|is-model|is-right|is-on|is-out|is-tried|is-filled/);
      if (el.closest("svg")) {
        const fill = parse(cs.fill);
        if (!fill) continue;
        const r = el.getBoundingClientRect();
        const svg = el.closest("svg")!;
        (el as unknown as SVGElement).style.visibility = "hidden";
        const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        (el as unknown as SVGElement).style.visibility = "";
        let ub: number[] = [251, 246, 236];
        if (under && svg.contains(under)) { const f = parse(getComputedStyle(under).fill); if (f && f[3] > 0) ub = [f[0], f[1], f[2]]; }
        // a paper halo (stroke) under the glyphs counts as the background
        const stroke = parse(cs.stroke);
        if (stroke && parseFloat(cs.strokeWidth) >= 3 && cs.paintOrder.startsWith("stroke")) ub = [stroke[0], stroke[1], stroke[2]];
        const cr = ratio([fill[0], fill[1], fill[2]], ub);
        const m = (el as unknown as SVGGraphicsElement).getScreenCTM();
        const px = parseFloat(cs.fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
        const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
        if (cr < (large ? 3 : 4.5)) bad.push(`svg "${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px.toFixed(1)}px)`);
        continue;
      }
      const fg = parse(cs.color);
      const bg = bgOf(el);
      if (!fg || bg === "image") continue;
      const eff = blend([fg[0], fg[1], fg[2], fg[3] * op], bg);
      const cr = ratio(eff, bg);
      const px = parseFloat(cs.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
      if (cr < (large ? 3 : 4.5) && !inactive) bad.push(`"${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px}px ${cs.fontWeight}) in .${String(el.className).split(" ")[0]}${inactive ? " [inactive control]" : ""}${op < 1 ? ` [opacity ${op.toFixed(2)}]` : ""}`);
    }
    // non-text: control borders against their surroundings (≥3:1)
    for (const b of Array.from(root.querySelectorAll<HTMLElement>("button"))) {
      if (b.getBoundingClientRect().width === 0) continue;
      const cs = getComputedStyle(b);
      const bc = parse(cs.borderTopColor);
      const par = bgOf(b.parentElement!);
      if (!bc || par === "image" || parseFloat(cs.borderTopWidth) < 1) continue;
      let op = 1;
      for (let e: Element | null = b; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
      const eff = blend([bc[0], bc[1], bc[2], bc[3] * op], par);
      const cr = ratio(eff, par);
      if (cr < 3 && b.getAttribute("aria-disabled") !== "true") bad.push(`border of ${b.dataset.testid ?? b.className.split(" ")[0]}=${b.dataset.value ?? ""} ${cr.toFixed(2)}:1`);
    }
    return bad;
  });

test("QA contrast and state-by-colour: text and control contrast in every inner game; checked state carries a mark or word", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  const out: Record<string, string[]> = {};
  const colour: string[] = [];
  for (const vp of [VIEWPORTS[4]!, VIEWPORTS[0]!]) {
    await page.setViewportSize(vp);
    for (const c of CASES) {
      const key = `${vp.name} ${c.tag ?? c.mode}`;
      const ex = await startAt(page, c.level, c.mode, c.want, 3, SEED + 3);
      await page.waitForTimeout(500);
      const s = await contrastAudit(page);
      await missOnce(page, ex, 1);
      await answering(page);
      await page.waitForTimeout(400);
      const h = await contrastAudit(page);
      // state by colour: a spot/step that is locked right vs one that is only filled, as a sighted child sees them
      const visual = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".ya-spot")).map((e) => ({ id: e.dataset.value, ok: e.classList.contains("is-ok"), filled: e.classList.contains("is-filled"), text: e.innerText.replace(/\s+/g, " ").trim(), bg: getComputedStyle(e).backgroundColor })));
      const ok = visual.find((v) => v.ok);
      // put a free card on a free spot to get a "filled but unchecked" one next to the locked-right one
      if (ok && ["landform", "riverseq"].includes(modeOf(ex))) {
        if (modeOf(ex) === "riverseq") {
          const free = page.locator('[data-testid="ya-card"]:not([aria-disabled="true"]):not([data-placed])').first();
          if (await free.count()) await press(page, `[data-testid="ya-card"][data-value="${await free.getAttribute("data-value")}"]`);
        } else {
          const free = page.locator('[data-testid="ya-card"]:not([aria-disabled="true"]):not([data-placed])').first();
          if (await free.count()) {
            await free.click();
            const spot = page.locator('[data-testid="ya-spot"]:not(.is-filled):not([aria-disabled="true"])').first();
            if (await spot.count()) await spot.click();
          }
        }
        await page.waitForTimeout(250);
        const v2 = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".ya-spot")).map((e) => ({ id: e.dataset.value, ok: e.classList.contains("is-ok"), filled: e.classList.contains("is-filled"), text: e.innerText.replace(/\s+/g, " ").trim(), bg: getComputedStyle(e).backgroundColor, ring: getComputedStyle(e).boxShadow })));
        const r = v2.find((v) => v.ok), w = v2.find((v) => v.filled && !v.ok);
        if (r && w && r.text.replace(/\d|[A-E]/g, "") === w.text.replace(/\d|[A-E]/g, "") && !/✓/.test(r.text)) colour.push(`${key}: a spot/step checked right ("${r.text}", ${r.bg}) and one only filled ("${w.text}", ${w.bg}) differ only by colour/ring; no ✓ or word on the board`);
        await page.screenshot({ path: `${QA}/colour-${key.replace(" ", "-")}.png` });
      }
      const ticks = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".ya-tick.is-on")).map((e) => ({ ok: e.classList.contains("is-ok"), text: e.innerText.replace(/\s+/g, " ").trim() })));
      const rt = ticks.find((t) => t.ok), wt = ticks.find((t) => !t.ok);
      if (rt && wt && rt.text.replace(/✓ right/, "") !== rt.text === false) colour.push(`${key}: a right tick has no "✓ right" word`);
      if (s.length || h.length) out[key] = [...new Set([...s, ...h])];
      await page.screenshot({ path: `${QA}/contrast-${key.replace(" ", "-")}-after.png` });
    }
  }
  writeFileSync(`${QA}/contrast.json`, JSON.stringify({ contrast: out, colourOnly: colour }, null, 1));
  expect.soft(out).toEqual({});
  expect.soft(colour).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ drag at phone size and kind feedback */
test("QA drag at 390x844 (mouse) on spots, steps and pages; a miss is never punished", async ({ page }) => {
  desktopOnly();
  test.setTimeout(400_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const issues: string[] = [];
  for (const [level, mode] of [[1, "landform"], [2, "riverseq"], [3, "continent"], [7, "country"]] as const) {
    const ex = await startAt(page, level, mode, () => true, 3, SEED + 9);
    const pagesBefore = await page.getByTestId("ya-atlas").getAttribute("data-pages");
    const a = ex.answer;
    if (a.kind === "match") {
      const [it, t] = Object.entries(a.pairs)[0]!;
      await dragTo(page, sel("ya-card", it), sel(targetTid(ex), t!));
      if ((await page.locator(sel("ya-card", it)).getAttribute("data-placed")) !== t) issues.push(`${mode}: drag of ${it} onto ${t} did not place it at 390x844`);
    } else if (a.kind === "sequence") {
      await dragTo(page, sel("ya-card", a.order[2]!), sel("ya-step", "2"));
      if ((await page.locator(sel("ya-card", a.order[2]!)).getAttribute("data-placed")) !== "2") issues.push(`${mode}: drag onto step 3 did not place the card at 390x844`);
    }
    await page.screenshot({ path: `${QA}/drag-390-${mode}.png` });
    await missOnce(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
    const hint = (await page.getByTestId("helper").innerText()).replace(/\s+/g, " ");
    if (/\b(wrong|incorrect|fail|bad|oops|no!|careless|lost)\b/i.test(hint)) issues.push(`${mode}: hint uses punishing words: "${hint}"`);
    await answering(page);
    const pagesAfter = await page.getByTestId("ya-atlas").getAttribute("data-pages");
    if (pagesAfter !== pagesBefore) issues.push(`${mode}: a miss changed the atlas pages ${pagesBefore} → ${pagesAfter}`);
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress);
    if ((st.stickers ?? []).length) issues.push(`${mode}: stickers changed after a miss`);
    // the right placements stay after a first miss
    if (a.kind === "match") {
      const okCount = await page.locator('[data-testid="ya-card"].is-ok').count();
      if (okCount < a.items.length - 1) issues.push(`${mode}: after one wrong card only ${okCount}/${a.items.length - 1} right cards stayed`);
    }
    // a second miss → model → confirm → the page is still added
    await missOnce(page, ex, 2);
    await answering(page);
    await press(page, '[data-testid="done"]');
    await nextExercise(page, ex.id);
    if ((await screen(page).count()) && (await page.getByTestId("ya-atlas").count())) {
      const pagesNext = Number(await page.getByTestId("ya-atlas").getAttribute("data-pages"));
      if (pagesNext !== Number(pagesBefore) + 1) issues.push(`${mode}: after the modelled answer the atlas went ${pagesBefore} → ${pagesNext} (expected +1, no page withheld)`);
    }
  }
  writeFileSync(`${QA}/drag-kind.json`, JSON.stringify({ issues }, null, 1));
  expect.soft(issues).toEqual([]);
});
