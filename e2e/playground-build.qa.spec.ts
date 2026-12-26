import { type Page, expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { playgroundBuild } from "../src/games/playground-build/definition";
import { BAND, SAME, formOf, type Form } from "../src/games/playground-build/generator";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Independent QA / accessibility probe of Brix's Playground Build (ages 5–8). Unlike playground-build.spec.ts it plays
 * by REAL Tab / Enter / Space only (no programmatic focus), audits EVERY control on the page (not only a list of test
 * ids) against the 64 px aim for this age band (44 px hard floor) at its centre and four inner points, audits every
 * text node for size and for labels overlapping other labels, checks that the worked model (the glowing card, Ready)
 * is fully visible, reads the accessibility tree for each answer-carrying scene, logs every caption the live region and
 * the visible bubbles show while muted, measures contrast, checks that state is not shown by colour alone, checks reduced
 * motion with getAnimations(), and checks that misses never cost the child anything. Synthetic profile only. Desktop
 * project only (viewports set explicitly). Every layout state is audited twice: in the app font and with CI's fallback
 * font (DejaVu Sans) forced. Findings go to JSON under reviewDir("playground-build-qa") and are soft-asserted.
 */
const QA = reviewDir("playground-build-qa");
mkdirSync(QA, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x780", width: 360, height: 780 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const VP = Object.fromEntries(VIEWPORTS.map((v) => [v.name, v])) as Record<string, (typeof VIEWPORTS)[number]>;
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Qaqa", kidName: "Qatest", step: "done", parentSignup: "skipped" };
const ID = "playground-build";
const SEED = 4417;
const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 40_000 });
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport set explicitly; one project");
const CI_FONT = '*{font-family:"DejaVu Sans",sans-serif !important}';
const MODEL_SHOWN = ".is-model:visible";
/**
 * Findings in shared code (the app's story / outro Skip button at 48 px, under the 64 px aim but over the 44 px floor;
 * the runner's reward-screen lines, which have no bubble on that screen). The fix review left them to the main agent
 * (QA L1/L4/L6/L7 are shared): they are written to the evidence JSON under "shared" and not asserted here.
 */
const SHARED_LEFT = [/^button\[(story|outro)-skip\]: target \d+x\d+ px \(< 64 aim\) \[chrome\]$/];
const splitShared = (bad: string[]) => ({ own: bad.filter((b) => !SHARED_LEFT.some((re) => re.test(b))), shared: bad.filter((b) => SHARED_LEFT.some((re) => re.test(b))) });

test.describe.configure({ mode: "parallel" });

/* ------------------------------------------------------------------------------------------------ state + navigation */
async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(({ lv, profile, round, id }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-6-8", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { [id]: lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round, id: ID });
}
const helperGone = (page: Page) => page.getByTestId("helper").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
async function ready(page: Page) {
  await answering(page);
  await helperGone(page);
  await answering(page);
}
const choiceCorrect = (e: Exercise) => (e.answer.kind === "choice" ? e.answer.correct : "");
type Case = { level: number; form: Form; want?: (e: Exercise) => boolean; tag?: string };
/** Every inner game and every variant that changes the board or the right answer's place. */
const CASES: Case[] = [
  { level: 0, form: "problem" }, { level: 0, form: "fixn" }, { level: 2, form: "rules" }, { level: 6, form: "rulesSet" },
  { level: 4, form: "pick", tag: "pick-trap" }, { level: 5, form: "test" }, { level: 7, form: "test", want: (e) => choiceCorrect(e) === SAME, tag: "test-same" }, { level: 6, form: "weak" },
  { level: 1, form: "down", tag: "down-riders" }, { level: 3, form: "down", tag: "down-crates" }, { level: 7, form: "down", want: (e) => choiceCorrect(e) === "level", tag: "down-level" },
  { level: 4, form: "lift" }, { level: 7, form: "lift", want: (e) => e.params?.q === 1, tag: "lift-hard" }, { level: 5, form: "pivot" }, { level: 7, form: "pivot", want: (e) => e.params?.q === 1, tag: "pivot-hard" }, { level: 7, form: "balance" },
  { level: 3, form: "ramp" }, { level: 7, form: "ramp", want: (e) => e.params?.q === 1, tag: "ramp-way" }, { level: 6, form: "slide" }, { level: 7, form: "slide", want: (e) => e.params?.q === 1, tag: "slide-slow" },
  { level: 4, form: "pulley" }, { level: 7, form: "pulley", want: (e) => e.params?.q === 1, tag: "pulley-dir" }, { level: 7, form: "ropes" }, { level: 5, form: "wheels" }, { level: 7, form: "wheels", want: (e) => e.params?.rl === 1, tag: "wheels-logs" },
  { level: 0, form: "fixn", want: (e) => !!e.closer, tag: "testday-named" }, { level: 6, form: "fix", tag: "testday-4rules" }, { level: 2, form: "fix", tag: "testday" },
];
const tagOf = (c: Case) => c.tag ?? c.form;

async function tabTo(page: Page, selector: string, max = 45, back = false): Promise<Stop[]> {
  const stops: Stop[] = [];
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return stops;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    stops.push(await focusInfo(page));
  }
  throw new Error(`Tab never reached ${selector}; stops: ${stops.map((s) => s.what).join(" › ")}`);
}
const tabEither = (page: Page, s: string) => tabTo(page, s, 45).catch(() => tabTo(page, s, 45, true));

/** Start a round at `level` whose current item is the first `form` item matching `want` (resume snapshot). */
async function startAt(page: Page, c: Case, seed = SEED, viaKeyboard = false): Promise<Exercise> {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === c.level + 1 && formOf(e) === c.form && !e.tutorial && (c.want ?? (() => true))(e) && (c.tag === "testday-named" ? !!e.closer : true);
  let round = buildRound(playgroundBuild, { level: c.level, seed: s });
  for (let guard = 0; guard < 400 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(playgroundBuild, { level: c.level, seed: ++s });
  if (!ex) throw new Error(`no ${tagOf(c)} at level ${c.level}`);
  const results = ex.closer
    ? round.exercises.filter((e) => e.difficulty === c.level + 1 && !e.closer && !e.tutorial).slice(0, BAND - 1).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }))
    : [];
  await setState(page, c.level, { v: 1, gameId: ID, progression: { difficulty: c.level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level: c.level, seed: s });
  await page.goto(`/play/${ID}`);
  if (viaKeyboard) {
    await page.getByTestId("start-game").waitFor();
    await tabTo(page, '[data-testid="start-game"]');
    await page.keyboard.press("Enter");
  } else await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  return buildRound(playgroundBuild, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id)!;
}
async function nextExercise(page: Page, id: string, timeout = 45_000) {
  await expect.poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout }).not.toBe(id);
}

/* ------------------------------------------------------------------------------------------------ tap play */
const wrongIds = (ex: Exercise): string[] =>
  ex.answer.kind === "choice" ? ex.answer.options.filter((o) => o.id !== (ex.answer as { correct: string }).correct).map((o) => o.id)
    : ex.answer.kind === "set" ? ex.answer.options.filter((o) => !(ex.answer as { correct: readonly string[] }).correct.includes(o.id)).map((o) => o.id) : [];
async function missTap(page: Page, ex: Exercise, n: 1 | 2) {
  const w = wrongIds(ex)[n - 1]!;
  if (ex.answer.kind === "set") {
    await press(page, sel("choice", w));
    return press(page, '[data-testid="done"]');
  }
  return press(page, sel("choice", w));
}
async function solveTap(page: Page, ex: Exercise) {
  const a = ex.answer;
  if (a.kind === "set") {
    for (const id of a.correct) if ((await page.locator(sel("choice", id)).getAttribute("aria-pressed")) !== "true") await press(page, sel("choice", id));
    return press(page, '[data-testid="done"]');
  }
  return press(page, sel("choice", choiceCorrect(ex)));
}
async function confirmModel(page: Page, ex: Exercise) {
  if (ex.answer.kind === "set") return press(page, '[data-testid="done"]');
  return press(page, '[data-testid="choice"].is-model');
}

/* ------------------------------------------------------------------------------------------------ layout / legibility audit */
const auditPage = (page: Page, state: string) =>
  page.evaluate((state) => {
    const bad: string[] = [];
    const vw = innerWidth, vh = innerHeight;
    const de = document.documentElement;
    if (de.scrollWidth > vw + 1) bad.push(`page scrolls in x: ${de.scrollWidth} > ${vw}`);
    if (de.scrollHeight > vh + 1) bad.push(`page scrolls in y: ${de.scrollHeight} > ${vh}`);
    const desc = (e: Element) => {
      const h = e as HTMLElement;
      return `${e.tagName.toLowerCase()}${h.dataset?.testid ? `[${h.dataset.testid}${h.dataset.value ? `=${h.dataset.value}` : ""}]` : `.${String(e.getAttribute("class") ?? "").split(" ")[0]}`}`;
    };
    // the shared helper sliding in or out (helper-in / helper-out, 420–520 ms) is not a layout state: it starts off
    // screen and its bubble may repeat the prompt. It can mount ~1.5 s after the board, so this is checked here, at
    // measuring time; a helper standing still is audited like everything else
    const helperEl = document.querySelector('[data-testid="helper"]');
    const movingHelper = helperEl?.getAnimations().some((a) => /^helper-(in|out)$/.test((a as CSSAnimation).animationName ?? "") && a.playState === "running") ? helperEl : null;
    const shownEl = (e: Element) => {
      if (e.closest(".sr-only")) return false;
      if (movingHelper?.contains(e)) return false;
      for (let a: Element | null = e; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      }
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const clipOf = (e: Element, r: DOMRect, pad = 0) => {
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        if (r.top - pad < ar.top - 1 || r.bottom + pad > ar.bottom + 1 || r.left - pad < ar.left - 1 || r.right + pad > ar.right + 1) return desc(a);
      }
      return null;
    };
    // 1. every control: on screen, unclipped, ≥ 64 px aim (44 px hard floor), uncovered at its centre and four inner points
    const controls = Array.from(document.querySelectorAll<HTMLElement>('button, [role="slider"], [tabindex="0"], a[href], [data-testid="drag-token"]')).filter(shownEl);
    for (const e of controls) {
      const r = e.getBoundingClientRect();
      const n = desc(e);
      const inGame = !!e.closest(".pg-wrap, .tray, .choice-tray");
      const m = Math.min(r.width, r.height);
      if (m < 43.5) bad.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< 44 FLOOR)${inGame ? " [game]" : " [chrome]"}`);
      else if (m < 63.5) bad.push(`${n}: target ${Math.round(r.width)}x${Math.round(r.height)} px (< 64 aim)${inGame ? " [game]" : " [chrome]"}`);
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) { bad.push(`${n}: off screen x ${Math.round(r.left)}–${Math.round(r.right)}/${vw}, y ${Math.round(r.top)}–${Math.round(r.bottom)}/${vh}`); continue; }
      const clip = clipOf(e, r);
      if (clip) { bad.push(`${n}: clipped by ${clip}`); continue; }
      for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]] as const) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !(hit === e || e.contains(hit))) { bad.push(`${n}: covered at (${fx},${fy}) by ${hit ? desc(hit) : "nothing"}`); break; }
      }
    }
    // 2. text size (HTML and SVG, rendered px), text off screen, clipped
    const root = document.querySelector('[data-testid="game-screen"]') ?? document.querySelector("main") ?? document.body;
    const minPx: Record<string, number> = {};
    type Lab = { t: string; r: DOMRect; el: Element; helper: boolean };
    const labels: Lab[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const txt = n.textContent?.trim();
      if (!el || !txt || !shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
      let px = parseFloat(cs.fontSize);
      let r: DOMRect;
      if (el instanceof SVGElement) {
        const m = (el as unknown as SVGGraphicsElement).getScreenCTM?.();
        px *= m ? Math.hypot(m.a, m.b) : 1;
        const b = el.getBoundingClientRect();
        r = new DOMRect(b.left, b.top + b.height * 0.22, b.width, b.height * 0.56);
      } else {
        const range = document.createRange();
        range.selectNodeContents(n);
        r = range.getBoundingClientRect();
      }
      if (r.width === 0) continue;
      const key = desc(el);
      minPx[key] = Math.min(minPx[key] ?? 99, Math.round(px * 10) / 10);
      if (px < 11.95) bad.push(`text "${txt.slice(0, 40)}" at ${px.toFixed(1)} px (< 12) in ${key}`);
      if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1 || r.left < -1) bad.push(`text "${txt.slice(0, 30)}" off screen`);
      const svg = el.closest("svg");
      if (svg) {
        const sr = svg.getBoundingClientRect();
        if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) bad.push(`svg text "${txt.slice(0, 30)}" runs outside its picture`);
      }
      const clip = el instanceof SVGElement ? null : clipOf(el, r);
      if (clip) bad.push(`text "${txt.slice(0, 30)}" clipped by ${clip}`);
      labels.push({ t: txt, r, el, helper: !!el.closest('[data-testid="helper"]') });
    }
    // 3. no label overlapping another label (two text runs from different, unrelated elements)
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const A = labels[i]!, B = labels[j]!;
        if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
        const a = A.r, b = B.r;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox <= 3 || oy <= 3) continue;
        if (A.t === B.t && Math.abs(a.left - b.left) < 3 && Math.abs(a.top - b.top) < 3) continue;
        bad.push(`label "${A.t.slice(0, 28)}" (${desc(A.el)}) overlaps "${B.t.slice(0, 28)}" (${desc(B.el)}) by ${Math.round(ox)}x${Math.round(oy)} px${A.helper || B.helper ? " [helper]" : ""}`);
      }
    // 4. text inside a box must fit it
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".pg-card-text, .pg-rule-words, .pg-rule-list, .pg-chip-word, .pg-mark, .pg-named-words, .pg-pile-tag, .pg-sign, .pg-chocks, .pg-panel-tag, .pg-test-word, .pg-ready-word, .prompt-pill, .pg-card"))) {
      if (!shownEl(el)) continue;
      const cs = getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 2 && cs.overflowY !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content taller than its box (${el.scrollHeight} > ${el.clientHeight}, overflow ${cs.overflowY})`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") bad.push(`${desc(el)} "${el.textContent?.trim().slice(0, 40)}": content wider than its box`);
    }
    // 4b. rule rows inside a clipping list must be wholly inside it
    for (const ul of Array.from(document.querySelectorAll<HTMLElement>(".pg-rule-list"))) {
      if (!shownEl(ul)) continue;
      const ur = ul.getBoundingClientRect();
      for (const li of Array.from(ul.children)) {
        const lr = li.getBoundingClientRect();
        if (lr.bottom > ur.bottom + 1 || lr.top < ur.top - 1) bad.push(`rule row "${li.textContent?.trim().slice(0, 30)}" cut off by its list (row ${Math.round(lr.top)}–${Math.round(lr.bottom)}, list ${Math.round(ur.top)}–${Math.round(ur.bottom)})`);
      }
    }
    // 5. the helper may not cover the scene, the cards, the prompt
    const helper = document.querySelector<HTMLElement>('[data-testid="helper"]');
    if (helper && shownEl(helper)) {
      const h = helper.getBoundingClientRect();
      if (h.bottom > vh + 1 || h.right > vw + 1 || h.left < -1 || h.top < -1) bad.push(`helper off screen`);
      for (const s of ['[data-testid="prompt"]', ".pg-scene", ".pg-cards-grid", ".tray .choice-tray"]) {
        const t = document.querySelector(s)?.getBoundingClientRect();
        if (!t || !t.width) continue;
        const ox = Math.min(h.right, t.right) - Math.max(h.left, t.left), oy = Math.min(h.bottom, t.bottom) - Math.max(h.top, t.top);
        if (ox > 4 && oy > 4) {
          const top = document.elementFromPoint(Math.max(h.left, t.left) + ox / 2, Math.max(h.top, t.top) + oy / 2);
          if (top && helper.contains(top)) bad.push(`helper covers ${s} (${Math.round(ox)}x${Math.round(oy)} px)`);
        }
      }
    }
    // 6. the worked model is fully visible: every glowing control (and its result mark), and the scene that shows the test
    const model: Record<string, unknown> = {};
    if (state === "model") {
      const glow = Array.from(document.querySelectorAll<HTMLElement>(".is-model")).filter(shownEl);
      model.glowing = glow.map(desc);
      for (const g of glow) {
        const r = g.getBoundingClientRect();
        if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) bad.push(`model ${desc(g)} off screen`);
        else if (clipOf(g, r)) bad.push(`model ${desc(g)} clipped by ${clipOf(g, r)}`);
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (hit && !g.contains(hit)) bad.push(`model ${desc(g)} covered at its centre by ${desc(hit)}`);
      }
      const sc = document.querySelector<HTMLElement>(".pg-scene");
      if (sc && shownEl(sc)) {
        const r = sc.getBoundingClientRect();
        model.scene = `${Math.round(r.width)}x${Math.round(r.height)}`;
        if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) bad.push(`model: the scene is off screen`);
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (hit && !sc.contains(hit)) bad.push(`model: the scene's centre is covered by ${desc(hit)}`);
      }
      if (!glow.length) bad.push("worked model not visible: nothing glowing");
    }
    return { bad, minPx, model };
  }, state);

for (const vp of VIEWPORTS) {
  test(`QA layout ${vp.name}: story, tutorial, every inner game and Test Day (start, helper, after miss, model), outro, reward`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(3_000_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const out: Record<string, string[]> = {};
    const shared: Record<string, string[]> = {};
    const models: Record<string, unknown> = {};
    const shot = (n: string) => page.screenshot({ path: `${QA}/layout-${vp.name}-${n}.png` });
    const audit = async (key: string, state = "") => {
      // measure a settled layout: the shared helper slides in from off screen (520 ms) and may be mid-entrance
      await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest?.('[data-testid="helper"], .helper') && a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))), new Promise((r) => setTimeout(r, 1500))]));
      const a = await auditPage(page, state);
      const { own, shared: sh } = splitShared(a.bad);
      if (own.length) out[key] = own;
      if (sh.length) shared[key] = sh;
      if (state === "model") models[key] = a.model;
    };
    const check = async (key: string, shotName: string, state = "") => {
      await audit(key, state);
      await shot(shotName);
      const tag = await page.addStyleTag({ content: CI_FONT });
      await page.waitForTimeout(300);
      await audit(`${key} [DejaVu]`, state);
      await shot(`${shotName}-dejavu`);
      await tag.evaluate((e) => (e as Element).remove());
      await page.waitForTimeout(150);
    };
    await setState(page, 0);
    await page.goto(`/play/${ID}`);
    await press(page, '[data-testid="story-begin"]');
    await page.waitForTimeout(1200);
    await check("story", "00-story");
    await press(page, '[data-testid="story-skip"]');
    await answering(page);
    await page.waitForTimeout(1500);
    await check("tutorial", "01-tutorial");
    for (const c of CASES) {
      const name = tagOf(c);
      const ex = await startAt(page, c);
      await ready(page);
      await page.waitForTimeout(700);
      await check(`${name} start`, `${name}-1start`);
      await missTap(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => (out[`${name} helper`] = ["helper never appeared after the first miss"]));
      await page.waitForTimeout(800);
      await check(`${name} helper`, `${name}-2helper`);
      await ready(page);
      await page.waitForTimeout(400);
      await check(`${name} after-first-miss`, `${name}-3after`);
      await missTap(page, ex, 2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 25_000 }).catch(() => undefined);
      await ready(page);
      await page.waitForTimeout(900);
      await check(`${name} model`, `${name}-4model`, "model");
      if (c.tag === "testday") {
        await confirmModel(page, ex);
        await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
        await page.waitForTimeout(1200);
        await check("outro", "90-outro");
        await press(page, '[data-testid="outro-skip"]');
        await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
        await page.waitForTimeout(1500);
        await check("reward", "91-reward");
      }
    }
    writeFileSync(`${QA}/layout-${vp.name}.json`, JSON.stringify({ issues: out, shared, model: models }, null, 1));
    expect.soft(out, `${vp.name} layout issues`).toEqual({});
    expect.soft(errors).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ keyboard only */
type Stop = { what: string; disabled: boolean; visible: boolean; ring: string; inHidden: boolean };
const focusInfo = (page: Page): Promise<Stop> =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    if (!e || e === document.body) return { what: "body", disabled: false, visible: false, ring: "none", inHidden: false };
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    const ringW = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0 ? parseFloat(cs.outlineWidth) + Math.max(0, parseFloat(cs.outlineOffset)) : 0;
    let ring = ringW > 0 || (cs.boxShadow !== "none" && cs.boxShadow !== "") ? "visible" : "NONE";
    if (ring === "visible")
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX === "visible" && acs.overflowY === "visible") continue;
        const ar = a.getBoundingClientRect();
        const p = ringW || 2;
        if (r.top - p < ar.top - 1 || r.bottom + p > ar.bottom + 1 || r.left - p < ar.left - 1 || r.right + p > ar.right + 1) { ring = `clipped by ${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}`; break; }
      }
    if (ring === "visible" && !e.matches(":focus-visible")) ring = "no :focus-visible";
    if (ring === "visible" && (r.top - ringW < -1 || r.bottom + ringW > innerHeight + 1 || r.left - ringW < -1 || r.right + ringW > innerWidth + 1)) ring = "off the viewport edge";
    // a dashed outline is the model's own mark under reduced motion: a focus ring that looks like it is not a focus ring
    if (ring === "visible" && cs.outlineStyle === "dashed") ring = "dashed (same as the model mark)";
    return {
      what: `${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}${e.dataset.value ? `=${e.dataset.value}` : ""}]` : `.${String(e.className).split(" ")[0]}`} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 60)}"`,
      disabled: e.getAttribute("aria-disabled") === "true",
      visible: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
      ring,
      inHidden: !!e.closest('[aria-hidden="true"]'),
    };
  });
const activeIs = (page: Page) => page.evaluate(() => {
  const e = document.activeElement as HTMLElement | null;
  if (!e || e === document.body) return "body";
  return `${e.dataset.testid ?? e.tagName.toLowerCase()}${e.dataset.value ? `=${e.dataset.value}` : ""}${e.classList.contains("is-model") ? " (model)" : ""}${e.getAttribute("aria-disabled") === "true" ? " (disabled)" : ""}`;
});

for (const vp of [VP["1280x800"]!, VP["390x844"]!, VP["863x360"]!]) {
  test(`QA keyboard only ${vp.name}: every inner game and Test Day by Tab/Enter/Space, a miss, the model; focus order and rings`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(2_400_000);
    const errors = collectErrors(page);
    await page.setViewportSize(vp);
    const log: Record<string, string[]> = {};
    const issues: string[] = [];
    let keyFlip = 0;
    const key = () => (keyFlip++ % 2 ? "Space" : "Enter");
    for (const c of CASES) {
      const k = tagOf(c);
      const steps: string[] = [];
      const note = (m: string, stops: Stop[]) => {
        for (const s of stops) {
          if (s.what === "body") continue; // the wrap from the last control back to the top passes the document once
          if (s.disabled) issues.push(`${k} ${m}: Tab stops on an inert (aria-disabled) control ${s.what}`);
          if (!s.visible) issues.push(`${k} ${m}: Tab stops on an invisible/off-screen element ${s.what}`);
          if (s.inHidden) issues.push(`${k} ${m}: Tab stops inside aria-hidden: ${s.what}`);
          if (s.ring !== "visible") issues.push(`${k} ${m}: focus ring ${s.ring} on ${s.what}`);
        }
      };
      const cycle = async (m: string) => {
        const order: string[] = [];
        // one cycle = until a control comes round again (matched by identity, testid / tag, not by its label). Under CI
        // load the starting focus can still be on an element outside the Tab order while the board settles, so the
        // cycle is not anchored on it; <body> twice before any control repeats still means focus fell out of the page
        const start = (await focusInfo(page)).what.replace(/ ".*$/, "");
        const seen = new Set<string>(start === "body" ? [] : [start]);
        for (let t = 0; t < 40; t++) {
          await page.keyboard.press("Tab");
          const f = await focusInfo(page);
          const id = f.what.replace(/ ".*$/, "");
          if (id !== "body" && seen.has(id)) { order.push(id); break; }
          note(m, [f]);
          order.push(id);
          if (id !== "body") seen.add(id);
        }
        const bodies = order.filter((o) => o === "body").length;
        if (bodies > 1) issues.push(`${k} ${m}: one Tab cycle passed <body> ${bodies} times (focus falls out of the page)`);
        // tap every with the model: the rules are picked for the child and Ready is the answer control (the cards are inert)
        const answerCtl = ex.answer.kind === "set" && m === "model" ? ["choice", "done"] : ["choice"];
        if (!order.some((o) => answerCtl.some((a) => o.includes(a)))) issues.push(`${k} ${m}: no answer control in the Tab cycle`);
        steps.push(`${m} tab cycle: ${order.join(" › ")}`);
        return order;
      };
      const ex = await startAt(page, c, SEED + 11, true);
      steps.push(`focus after Start (Enter): ${await activeIs(page)}`);
      await ready(page);
      steps.push(`focus once ready: ${await activeIs(page)}`);
      await cycle("start");
      const kbMiss = async (n: 1 | 2) => {
        const w = wrongIds(ex)[n - 1]!;
        note(`miss${n} card`, await tabEither(page, sel("choice", w)));
        const before = await page.locator(sel("choice", w)).getAttribute("aria-pressed");
        await page.keyboard.press(key());
        await page.waitForTimeout(150);
        if (ex.answer.kind === "set") {
          const after = await page.locator(sel("choice", w)).getAttribute("aria-pressed");
          if (after === before) issues.push(`${k}: Enter/Space did not toggle rule card ${w}`);
          note(`miss${n} ready`, await tabEither(page, '[data-testid="done"]'));
          await page.keyboard.press(key());
        }
      };
      await kbMiss(1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no helper after a keyboard first miss`));
      await ready(page);
      await page.waitForTimeout(400);
      const after1 = await activeIs(page);
      steps.push(`focus after the first miss: ${after1}`);
      if (/disabled|^body/.test(after1)) issues.push(`${k}: focus after the first miss lands on ${after1}`);
      const used = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".is-out")).filter((e) => e.matches("button")).map((e) => ({ id: `${e.dataset.testid}=${e.dataset.value}`, ti: e.tabIndex })));
      for (const u of used) if (u.ti >= 0) issues.push(`${k}: a used (greyed-out) control ${u.id} is still in the Tab order`);
      steps.push(`greyed-out after the miss: ${used.map((u) => `${u.id}(tabIndex ${u.ti})`).join(", ") || "none"}`);
      const tok = await page.locator('[data-testid="drag-token"]').count();
      if (tok) { const ti = await page.locator('[data-testid="drag-token"]').evaluate((e) => (e as HTMLElement).tabIndex); steps.push(`drag token tabIndex ${ti} (pointer only)`); }
      await cycle("after first miss");
      await kbMiss(2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 25_000 }).catch(() => issues.push(`${k}: no worked model after a keyboard second miss`));
      await ready(page);
      await page.waitForTimeout(600);
      const after2 = await activeIs(page);
      steps.push(`focus with the model: ${after2}`);
      const confirm = ex.answer.kind === "set" ? '[data-testid="done"]' : '[data-testid="choice"].is-model';
      if (!(await page.evaluate((s) => !!document.activeElement?.matches(s), confirm))) issues.push(`${k}: with the worked model, focus is ${after2}, not on the control that confirms it (${confirm})`);
      await page.screenshot({ path: `${QA}/kb-${vp.name}-${k}-model.png` });
      await cycle("model");
      note("confirm", await tabEither(page, confirm));
      await page.keyboard.press(key());
      const moved = await nextExercise(page, ex.id, 45_000).then(() => true, () => false);
      if (!moved) {
        issues.push(`${k}: Enter/Space on the confirming control with the worked model did not move on (focus ${await activeIs(page)})`);
        await page.screenshot({ path: `${QA}/kb-${vp.name}-${k}-stuck.png` });
      } else {
        await page.waitForTimeout(600);
        steps.push(`focus once the next item / screen loads: ${await activeIs(page)}`);
      }
      log[k] = steps;
    }
    writeFileSync(`${QA}/keyboard-${vp.name}.json`, JSON.stringify({ issues: [...new Set(issues)], log }, null, 1));
    expect.soft([...new Set(issues)]).toEqual([]);
    expect.soft(errors).toEqual([]);
  });
}

test("QA keyboard: a whole round from the story by Tab/Enter/Space only (no programmatic focus), outro and reward", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const issues: string[] = [];
  const rows: string[] = [];
  await setState(page, 4);
  await page.goto(`/play/${ID}`);
  await page.getByTestId("story-begin").waitFor();
  // any first key press unlocks sound (AppContext), which swaps "Start the story" for "Skip": either is fine
  await page.keyboard.press("Tab");
  await page.waitForTimeout(300);
  rows.push(`story after the first Tab: begin=${await page.getByTestId("story-begin").count()} skip=${await page.getByTestId("story-skip").count()} focus ${await activeIs(page)}`);
  if (await page.getByTestId("story-begin").count()) { await tabEither(page, '[data-testid="story-begin"]'); await page.keyboard.press("Enter"); }
  const reachedSkip = await tabEither(page, '[data-testid="story-skip"]').then(() => true, () => false);
  rows.push(`story skip reachable by Tab: ${reachedSkip}`);
  if (reachedSkip) await page.keyboard.press("Enter");
  for (let i = 0; i < BAND; i++) {
    if ((await screen(page).count()) === 0) break;
    await ready(page);
    const ex = await current(page);
    rows.push(`${i}: ${formOf(ex)} focus at ready ${await activeIs(page)}`);
    const a = ex.answer;
    const ids = a.kind === "set" ? [...a.correct] : [choiceCorrect(ex)];
    for (const id of ids) {
      const stops = await tabEither(page, sel("choice", id));
      if (stops.some((s) => s.disabled)) issues.push(`${i} ${formOf(ex)}: inert stops on the way: ${stops.filter((s) => s.disabled).map((s) => s.what).join(", ")}`);
      await page.keyboard.press(i % 2 ? "Space" : "Enter");
      await page.waitForTimeout(150);
    }
    if (a.kind === "set") { await tabEither(page, '[data-testid="done"]'); await page.keyboard.press("Enter"); }
    const ok = await nextExercise(page, ex.id).then(() => true, () => false);
    if (!ok) issues.push(`${i} ${formOf(ex)}: did not move on after a keyboard answer`);
  }
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
  const skip = await tabEither(page, '[data-testid="outro-skip"]').then(() => true, () => false);
  rows.push(`outro skip reachable by Tab: ${skip}`);
  if (skip) await page.keyboard.press("Enter");
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  rows.push(`reward focus: ${await activeIs(page)}`);
  const stops: string[] = [];
  for (let t = 0; t < 12; t++) { await page.keyboard.press("Tab"); const f = await focusInfo(page); stops.push(`${f.what.replace(/ ".*$/, "")}${f.ring !== "visible" ? ` [ring ${f.ring}]` : ""}`); if (f.ring !== "visible" && f.what !== "body") issues.push(`reward: focus ring ${f.ring} on ${f.what}`); }
  rows.push(`reward tab: ${stops.join(" › ")}`);
  await page.screenshot({ path: `${QA}/kb-round-reward.png` });
  writeFileSync(`${QA}/keyboard-round.json`, JSON.stringify({ issues, rows }, null, 1));
  expect.soft(issues).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ screen reader */
const PG_LINES = (JSON.parse(readFileSync("src/games/playground-build/voice.json", "utf8")) as { lines: Record<string, { text: string }> }).lines;
const asPattern = (t: string) => new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[^}]+\}/g, ".+?")}$`);
const PG_PATTERNS = Object.entries(PG_LINES).map(([k, l]) => [k, asPattern(l.text)] as const);
const keyOf = (c: string) => PG_PATTERNS.find(([, re]) => re.test(c))?.[0] ?? `?${c.slice(0, 60)}`;
function allVoiceTexts(): string[] {
  const out: string[] = [];
  const walk = (v: unknown, k = "") => {
    if (typeof v === "string" && (k === "text" || k === "")) out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, k === "vary" ? "" : k));
    else if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) if (kk !== "vary") walk(vv, kk);
  };
  walk(JSON.parse(readFileSync("src/audio/voiceLines.json", "utf8")));
  walk(JSON.parse(readFileSync("src/games/playground-build/voice.json", "utf8")));
  return out;
}

/** The givens a sighted child uses, per form (they must be in the accessibility tree as text). */
const NEEDS: Partial<Record<Form, [string, RegExp][]>> = {
  problem: [["what the scene shows", /A picture of the playground\. \S+/]],
  fixn: [["the named problem", /The problem: /]],
  rules: [["the plan's counts", /A plan for a .+: .*\d/], ["the rule list", /The rules: /]],
  rulesSet: [["the plan's counts", /A plan for a .+: .*\d/]],
  pick: [["each plan's counts", /Plan A: .*Plan B: .*Plan C: /], ["the rule list", /The rules: /]],
  test: [["each build's test results", /Build A: .*(passed|failed|✓|✗).*Build B: /]],
  weak: [["which test failed", /failed/], ["which part each test checks", /checks /]],
  down: [["both seats", /at seat \d.*at seat \d/]],
  lift: [["the crate's seat", /crate .*seat 1/], ["the seats' distances", /farthest from the middle/]],
  pivot: [["the log spots", /spot 1 .*spot 3/]],
  balance: [["the big crate's bricks and seat", /big crate of \d bricks at seat \d/], ["the small crate", /small crate of \d/]],
  ramp: [["each ramp's steepness", /long, gentle|short, steep/]],
  slide: [["each slide's steepness", /steep slide.*gentle slide|gentle slide.*steep slide/]],
  pulley: [["the rope over the wheel", /rope goes over/]],
  ropes: [["one rope vs two", /one rope.*two ropes/i]],
  wheels: [["the three ways", /Three ways to move it/]],
  fix: [["which rule failed", /✗ failed|failed/], ["the plank count", /\d+ planks|planks/]],
};

for (const vp of [VP["1280x800"]!, VP["390x844"]!]) {
  test(`QA screen reader ${vp.name}: each answer-carrying scene has an sr-only equivalent; states and the model are announced`, async ({ page }) => {
    desktopOnly();
    test.setTimeout(1_500_000);
    await page.setViewportSize(vp);
    const issues: string[] = [];
    const dump: Record<string, unknown> = {};
    for (const c of CASES) {
      const k = tagOf(c);
      const ex = await startAt(page, c, SEED + 23);
      await ready(page);
      await page.waitForTimeout(400);
      const form = formOf(ex);
      const tree = await screen(page).ariaSnapshot();
      const info = await page.evaluate(() => {
        const board = document.querySelector('[data-testid="pg-board"]')!;
        const all = document.querySelector('[data-testid="game-screen"]')!;
        const unnamed = Array.from(all.querySelectorAll<HTMLElement>("button")).filter((b) => !b.closest('[aria-hidden="true"]') && !(b.getAttribute("aria-label") ?? b.textContent ?? "").trim()).map((b) => b.dataset.testid ?? b.className);
        const exposedSvgs = Array.from(board.querySelectorAll("svg")).filter((s) => !s.closest('[aria-hidden="true"]') && s.getAttribute("aria-hidden") !== "true" && !s.getAttribute("aria-label") && !s.closest("[role=img]") && !s.closest("button[aria-label]")).length;
        const srText = Array.from(board.querySelectorAll(".sr-only")).map((s) => s.textContent ?? "").join(" | ");
        const strip = document.querySelector('[data-testid="pg-strip"] .sr-only')?.textContent ?? "";
        const sceneHidden = Array.from(board.querySelectorAll(".pg-scene")).every((s) => s.closest('[aria-hidden="true"]'));
        const hiddenText = Array.from(document.querySelectorAll('[data-testid="game-screen"] [aria-hidden="true"]')).map((h) => ((h as HTMLElement).innerText ?? h.textContent ?? "").replace(/\s+/g, " ").trim()).filter((t) => t && t.length > 1);
        const labels = Array.from(board.querySelectorAll<HTMLElement>('[data-testid="choice"]')).concat(Array.from(document.querySelectorAll<HTMLElement>('.tray [data-testid="choice"], .tray [data-testid="done"]'))).map((b) => b.getAttribute("aria-label") ?? "");
        const liveRegions = Array.from(document.querySelectorAll("[aria-live]")).length;
        return { unnamed, exposedSvgs, srText, strip, sceneHidden, hiddenText, labels, liveRegions };
      });
      const acc = `${tree}\n${info.srText}`;
      if (info.unnamed.length) issues.push(`${k}: controls without a name: ${info.unnamed.join(", ")}`);
      if (info.exposedSvgs) issues.push(`${k}: ${info.exposedSvgs} exposed svg(s) without a text alternative`);
      if (!ex.a11yDescription?.trim() || !info.srText.includes(ex.a11yDescription.slice(0, 30))) issues.push(`${k}: the sr-only description is missing from the board`);
      if (!info.strip) issues.push(`${k}: no sr-only text for the playground progress`);
      for (const [what, re] of NEEDS[form] ?? []) if (!re.test(acc)) issues.push(`${k}: the accessibility tree has no text for ${what}`);
      // answer leak: no card is announced with its result before answering
      const leak = info.labels.filter((l) => /right!|glowing|: (in the picture|fixes it|followed|broken|passes every rule|follows every rule|balanced|it tips|biggest push|easiest lift|up it goes|rolls easily|first to the bottom)/.test(l));
      if (leak.length) issues.push(`${k}: a card is announced with its result before any answer: ${JSON.stringify(leak)}`);
      await missTap(page, ex, 1);
      await ready(page);
      await page.waitForTimeout(300);
      const treeAfter = await screen(page).ariaSnapshot();
      const vis = await page.evaluate(() => ({
        out: Array.from(document.querySelectorAll<HTMLElement>("button.is-out")).map((e) => e.getAttribute("aria-label") ?? ""),
        live: Array.from(document.querySelectorAll('[data-testid="pg-board"] [aria-live]')).map((e) => e.textContent ?? "").join(" "),
      }));
      for (const l of vis.out) if (!/greyed out/.test(l)) issues.push(`${k}: a greyed-out card is not announced as such: "${l.slice(0, 80)}"`);
      if (!vis.out.length && ex.answer.kind === "choice") issues.push(`${k}: after a miss no card is greyed out`);
      await missTap(page, ex, 2);
      await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 25_000 }).catch(() => undefined);
      await ready(page);
      await page.waitForTimeout(700);
      const treeModel = await screen(page).ariaSnapshot();
      const m = await page.evaluate(() => {
        const ctl = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="choice"], [data-testid="done"]')).filter((e) => e.getBoundingClientRect().width > 0);
        return {
          glowing: ctl.filter((e) => e.classList.contains("is-model")).map((e) => `${e.dataset.testid}=${e.dataset.value ?? ""} disabled=${e.getAttribute("aria-disabled")}: ${e.getAttribute("aria-label")}`),
          saysPress: ctl.filter((e) => /press this one/.test(e.getAttribute("aria-label") ?? "")).map((e) => `${e.dataset.testid}=${e.dataset.value ?? ""} disabled=${e.getAttribute("aria-disabled")}`),
        };
      });
      const announced = m.glowing.some((g) => /glowing|press this/i.test(g.replace(/^[^:]*: /, "")));
      if (!announced) issues.push(`${k}: with the worked model, a screen reader user is not told which control is the modelled answer (glowing: ${JSON.stringify(m.glowing)})`);
      const lying = m.saysPress.filter((s) => s.endsWith("disabled=true"));
      if (lying.length) issues.push(`${k}: with the model, controls say "press this one" but are aria-disabled (pressing does nothing): ${JSON.stringify(lying)}`);
      dump[k] = { a11yDescription: ex.a11yDescription, srText: info.srText, strip: info.strip, sceneHidden: info.sceneHidden, hiddenText: info.hiddenText.slice(0, 20), liveRegions: info.liveRegions, labels: info.labels, start: tree, afterFirst: treeAfter, afterFirstLive: vis.live, model: treeModel, modelInfo: m };
      await confirmModel(page, ex);
      await nextExercise(page, ex.id);
    }
    writeFileSync(`${QA}/screenreader-${vp.name}.json`, JSON.stringify({ issues, dump }, null, 1));
    expect.soft(issues).toEqual([]);
  });
}

/* ------------------------------------------------------------------------------------------------ captions while muted + never punished */
async function recordCaptions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __caps: { t: number; text: string }[]; __vis: { t: number; text: string }[] };
    w.__caps = [];
    w.__vis = [];
    const hook = () => {
      const el = document.querySelector('[data-testid="live-caption"]');
      if (!el) return void setTimeout(hook, 50);
      new MutationObserver(() => {
        const text = (el.textContent ?? "").trim();
        if (text && w.__caps.at(-1)?.text !== text) w.__caps.push({ t: Date.now(), text });
      }).observe(el, { childList: true, characterData: true, subtree: true });
      // what a deaf or hard-of-hearing child can SEE: the mascot bubble, the prompt caption, the helper's bubble
      new MutationObserver(() => {
        for (const s of ['[data-testid="speech-bubble"]', '[data-testid="helper"]', ".mascot-bubble", ".story-caption", '[data-testid="story"] .subtitle', '[data-testid="outro"] .subtitle', ".speech-bubble"]) {
          for (const b of Array.from(document.querySelectorAll<HTMLElement>(s))) {
            if (b.getBoundingClientRect().width === 0) continue;
            const text = (b.innerText ?? "").replace(/\s+/g, " ").trim();
            if (text && !w.__vis.some((v) => v.text === text)) w.__vis.push({ t: Date.now(), text });
          }
        }
      }).observe(document.body, { childList: true, characterData: true, subtree: true });
    };
    hook();
  });
}
const captions = (page: Page) => page.evaluate(() => (window as unknown as { __caps?: { text: string }[] }).__caps?.map((c) => c.text) ?? []);
const visibleCaps = (page: Page) => page.evaluate(() => (window as unknown as { __vis?: { text: string }[] }).__vis?.map((c) => c.text) ?? []);
const resetCaps = (page: Page) => page.evaluate(() => { const w = window as unknown as { __caps: unknown[]; __vis: unknown[] }; w.__caps = []; w.__vis = []; });
const seenVisibly = (vis: string[], t: string) => vis.some((v) => v.includes(t) || t.includes(v));
const PUNISH_WORDS = /\b(wrong|incorrect|fail(ed)?|bad|careless|lost|silly|oops|no!|try harder|too slow)\b/i;
/** Words about a build, not the child: a test or a part "failed", "what's wrong" with the playground (known false positive). */
const ABOUT_BUILDS = /\b(?:one part|the part that|a cross) failed\b|\bfailed its test\b|\bwhat's wrong\b/gi;
const PUNISH = { test: (t: string) => PUNISH_WORDS.test(t.replace(ABOUT_BUILDS, "")) };

test("QA captions (muted) + never punished: every prompt, card reading, hint and model line reaches the live region AND a visible bubble; misses cost nothing", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_800_000);
  await recordCaptions(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  const issues: string[] = [];
  const rows: string[] = [];
  for (const c of CASES) {
    const k = tagOf(c);
    const ex = await startAt(page, c, SEED + 41);
    await expect.poll(async () => (await captions(page)).some((t) => keyOf(t).startsWith("pg.prompt.")), { timeout: 15_000 }).toBe(true).catch(() => undefined);
    await ready(page);
    // Brix reads word cards aloud once the board is quiet
    await page.waitForTimeout(6500);
    const atStart = await captions(page);
    const visStart = await visibleCaps(page);
    const pieces0 = Number(await page.getByTestId("build-progress").getAttribute("data-done"));
    const stickers0 = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress.stickers.length as number);
    for (const t of atStart) if (!seenVisibly(visStart, t)) issues.push(`${k}: caption "${t.slice(0, 60)}" (${keyOf(t)}) was in the live region but never shown on screen`);
    await resetCaps(page);
    await missTap(page, ex, 1);
    await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 }).catch(() => issues.push(`${k}: no helper after the first miss`));
    let bubble = "";
    await expect.poll(async () => {
      bubble = (await page.getByTestId("helper").innerText({ timeout: 500 }).catch(() => bubble)).replace(/\s+/g, " ").trim();
      return (await captions(page)).some((t) => /^pg\.(hint|retry)/.test(keyOf(t)));
    }, { timeout: 12_000 }).toBe(true).catch(() => undefined);
    await ready(page);
    await page.waitForTimeout(400);
    const afterHint = await captions(page);
    const visHint = await visibleCaps(page);
    const pieces1 = Number(await page.getByTestId("build-progress").getAttribute("data-done"));
    if (PUNISH.test(bubble)) issues.push(`${k}: the hint uses punishing words: "${bubble}"`);
    if (pieces1 !== pieces0) issues.push(`${k}: a miss changed the playground ${pieces0} → ${pieces1}`);
    if (!afterHint.some((t) => /^pg\.hint\./.test(keyOf(t)))) issues.push(`${k}: no diagnosed pg.hint caption after the first miss (${JSON.stringify(afterHint.map(keyOf))})`);
    for (const t of afterHint) if (!seenVisibly(visHint, t)) issues.push(`${k}: hint-time caption "${t.slice(0, 60)}" (${keyOf(t)}) never shown on screen`);
    await resetCaps(page);
    await missTap(page, ex, 2);
    await expect(page.locator(MODEL_SHOWN).first()).toBeVisible({ timeout: 25_000 }).catch(() => issues.push(`${k}: no worked model after the second miss`));
    await ready(page);
    await page.waitForTimeout(2500);
    const afterModel = await captions(page);
    const visModel = await visibleCaps(page);
    const pieces2 = Number(await page.getByTestId("build-progress").getAttribute("data-done"));
    if (pieces2 !== pieces0) issues.push(`${k}: a second miss changed the playground ${pieces0} → ${pieces2}`);
    if (!afterModel.some((t) => keyOf(t) === "pg.hint.show")) issues.push(`${k}: "Let's measure it" model line not captioned (${JSON.stringify(afterModel.map(keyOf))})`);
    if (!afterModel.some((t) => /^pg\.model\.|^pg\.hint\.yourTurn/.test(keyOf(t)))) issues.push(`${k}: the model's "what was measured / tap it" line was not captioned (${JSON.stringify(afterModel.map(keyOf))})`);
    for (const t of afterModel) if (!seenVisibly(visModel, t)) issues.push(`${k}: model-time caption "${t.slice(0, 60)}" (${keyOf(t)}) never shown on screen`);
    for (const t of [...afterHint, ...afterModel]) if (PUNISH.test(t)) issues.push(`${k}: punishing words in "${t}"`);
    rows.push(`${k}: start ${JSON.stringify(atStart.map(keyOf))} | miss1 ${JSON.stringify(afterHint.map(keyOf))} bubble "${bubble.slice(0, 90)}" | miss2 ${JSON.stringify(afterModel.map(keyOf))}`);
    // Replay: does it re-read the cards (a pre-reader who missed the reading)?
    if (["problem", "fixn", "rules", "rulesSet", "weak", "fix"].includes(formOf(ex)) && (await page.getByTestId("replay").count())) {
      await resetCaps(page);
      await press(page, '[data-testid="replay"]');
      await page.waitForTimeout(6000);
      rows.push(`   replay (model showing) → ${JSON.stringify((await captions(page)).map(keyOf))}`);
    }
    await confirmModel(page, ex);
    if (ex.closer) {
      await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
      await press(page, '[data-testid="outro-skip"]');
      await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
      const st = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress as { stickers: string[]; levels: Record<string, number> });
      rows.push(`   ${k} finale after a modelled answer: stickers ${JSON.stringify(st.stickers)} (before ${stickers0}), level ${st.levels["playground-build"]}`);
      if (!st.stickers.includes("playground-planner")) issues.push(`${k}: the sticker was withheld after a modelled Test Day`);
    } else {
      await expect.poll(async () => Number(await page.getByTestId("build-progress").getAttribute("data-done").catch(() => "-1")), { timeout: 10_000 }).toBe(pieces0 + 1).catch(async () => issues.push(`${k}: after the modelled answer the playground went ${pieces0} → ${await page.getByTestId("build-progress").getAttribute("data-done").catch(() => "?")} (a piece withheld?)`));
      await nextExercise(page, ex.id);
    }
  }
  // the hint catalogue itself: no punishing words in any helper line
  for (const [kk, l] of Object.entries(PG_LINES)) if (/^pg\.(hint|retry|model|help)/.test(kk) && PUNISH.test(l.text)) issues.push(`voice.json ${kk}: punishing words: "${l.text}"`);
  writeFileSync(`${QA}/captions-items.json`, JSON.stringify({ issues, rows }, null, 1));
  expect.soft(issues).toEqual([]);
});

test("QA captions (muted): a whole round from the story: intro / between / outro lines, visible on screen, and no caption outside the voice catalogue", async ({ page }) => {
  desktopOnly();
  test.setTimeout(900_000);
  await recordCaptions(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await setState(page, 4);
  await page.goto(`/play/${ID}`);
  await press(page, '[data-testid="story-begin"]');
  await expect(screen(page)).toHaveAttribute("data-phase", /answering|counting/, { timeout: 120_000 });
  const intro = await captions(page);
  const visIntro = await visibleCaps(page);
  const has = (list: string[], k: string) => list.some((c) => asPattern(PG_LINES[k]!.text).test(c));
  const missingIntro = ["pg.story.intro1", "pg.story.intro2", "pg.story.intro3", "pg.story.intro4"].filter((k) => !has(intro, k));
  const introNotVisible = intro.filter((t) => !seenVisibly(visIntro, t)).map(keyOf);
  const ids: string[] = [];
  for (let i = 0; i < BAND; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    ids.push(`${ex.id}:${formOf(ex)}`);
    await ready(page);
    if (i === 1 || i === 5) { await missTap(page, ex, 1); await ready(page); }
    await solveTap(page, ex);
    await nextExercise(page, ex.id);
  }
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 150_000 }).catch(async () => press(page, '[data-testid="outro-skip"]'));
  await page.waitForTimeout(1500);
  const all = await captions(page);
  const vis = await visibleCaps(page);
  const missingBetween = Object.keys(PG_LINES).filter((k) => k.startsWith("pg.story.between")).filter((k) => !has(all, k));
  const missingOutro = Object.keys(PG_LINES).filter((k) => k.startsWith("pg.story.outro")).filter((k) => !has(all, k));
  const patterns = allVoiceTexts().map(asPattern);
  const unmatched = [...new Set(all)].filter((t) => !patterns.some((p) => p.test(t)));
  // the runner's own reward-screen lines (shared catalogue, not this world's) have no bubble there: shared, noted only
  const isShared = (t: string) => !keyOf(t).startsWith("pg.");
  const notVisibleAll = [...new Set(all)].filter((t) => !seenVisibly(vis, t));
  const notVisible = notVisibleAll.filter((t) => !isShared(t)).map((t) => `${keyOf(t)} | ${t.slice(0, 60)}`);
  const sharedNotVisible = notVisibleAll.filter(isShared);
  writeFileSync(`${QA}/captions-round.json`, JSON.stringify({ ids, missingIntro, introNotVisible, missingBetween, missingOutro, unmatched, notVisible, shared: { notVisible: sharedNotVisible }, captions: all.map((c) => `${keyOf(c)} | ${c}`), visible: vis }, null, 1));
  expect.soft(missingIntro, "intro lines missing from the live region").toEqual([]);
  expect.soft(missingBetween, "between lines missing").toEqual([]);
  expect.soft(missingOutro, "outro lines missing").toEqual([]);
  expect.soft(unmatched, "captions not in any voice catalogue").toEqual([]);
  expect.soft(notVisible, "captions never shown on screen (390×844)").toEqual([]);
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
        if (cs.backgroundImage.includes("gradient")) { const m = cs.backgroundImage.match(/rgba?\([^)]+\)/g); if (m) { chain.push(parse(m[m.length - 1]!)!); break; } }
        const c = parse(cs.backgroundColor);
        if (c && c[3] > 0) { chain.push(c); if (c[3] >= 1) break; }
      }
      let col = [255, 255, 255];
      for (const c of chain.reverse()) col = blend(c, col);
      return col;
    };
    const opacityOf = (el: Element) => { let op = 1; for (let e: Element | null = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity); return op; };
    const greyed = (el: Element) => { for (let e: Element | null = el; e; e = e.parentElement) if (/grayscale/.test(getComputedStyle(e).filter)) return true; return false; };
    const bad: string[] = [];
    const roots = [document.querySelector(".pg-wrap"), document.querySelector(".tray")].filter(Boolean) as Element[];
    const seen = new Set<Element>();
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || seen.has(el) || !n.textContent?.trim() || el.closest(".sr-only")) continue;
        seen.add(el);
        if (el.getBoundingClientRect().width === 0) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none") continue;
        if (/rgba\([^)]*,\s*0\)|transparent/.test(el instanceof SVGElement ? cs.fill : cs.color)) continue;
        const op = opacityOf(el);
        if (op === 0) continue;
        const btn = el.closest("button");
        const inactive = btn?.getAttribute("aria-disabled") === "true" && !/is-out|is-model|is-right|is-picked/.test(String(btn.getAttribute("class")));
        const tag = greyed(el) ? " [greyscale]" : "";
        if (el instanceof SVGElement) {
          const fill = parse(cs.fill);
          if (!fill) continue;
          const r = el.getBoundingClientRect();
          const svg = el.closest("svg")!;
          el.style.visibility = "hidden";
          const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          el.style.visibility = "";
          let ub: number[] = [255, 253, 246];
          if (under && svg.contains(under)) { const f = parse(getComputedStyle(under).fill); if (f && f[3] > 0) ub = [f[0], f[1], f[2]]; }
          else if (under) { const b = bgOf(under); if (b !== "image") ub = b; }
          const stroke = parse(cs.stroke);
          if (stroke && stroke[3] > 0 && parseFloat(cs.strokeWidth) >= 2 && cs.paintOrder.startsWith("stroke")) ub = [stroke[0], stroke[1], stroke[2]];
          const cr = ratio(blend([fill[0], fill[1], fill[2], fill[3] * op], ub), ub);
          const m = (el as unknown as SVGGraphicsElement).getScreenCTM();
          const px = parseFloat(cs.fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
          const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
          if (cr < (large ? 3 : 4.5)) bad.push(`svg "${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px.toFixed(1)}px)${tag}`);
          continue;
        }
        const fg = parse(cs.color);
        let bg = bgOf(el);
        const ts = parse(cs.getPropertyValue("-webkit-text-stroke-color"));
        if (ts && ts[3] > 0 && parseFloat(cs.getPropertyValue("-webkit-text-stroke-width")) >= 1.5) bg = [ts[0], ts[1], ts[2]];
        if (!fg || bg === "image") continue;
        const eff = blend([fg[0], fg[1], fg[2], fg[3] * op], bg);
        const cr = ratio(eff, bg);
        const px = parseFloat(cs.fontSize);
        const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
        if (cr < (large ? 3 : 4.5) && !inactive) bad.push(`"${n.textContent.trim().slice(0, 30)}" ${cr.toFixed(2)}:1 (${px}px ${cs.fontWeight}) in ${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}${op < 1 ? ` [opacity ${op.toFixed(2)}]` : ""}${tag}`);
      }
    }
    // non-text: a control must be identifiable at ≥ 3:1 by its border or its fill against what is around it
    for (const b of Array.from(document.querySelectorAll<HTMLElement>(".pg-wrap button, .tray button"))) {
      if (b.getBoundingClientRect().width === 0) continue;
      if (b.getAttribute("aria-disabled") === "true" && !/is-out|is-model/.test(b.className)) continue;
      const cs = getComputedStyle(b);
      const par = bgOf(b.parentElement!);
      if (par === "image") continue;
      const op = opacityOf(b);
      const bc = parse(cs.borderTopColor);
      const borderCr = bc && parseFloat(cs.borderTopWidth) >= 1 ? ratio(blend([bc[0], bc[1], bc[2], bc[3] * op], par), par) : 0;
      const own = bgOf(b);
      const fillCr = own === "image" ? 99 : ratio(own, par);
      if (Math.max(borderCr, fillCr) < 3) bad.push(`control ${b.dataset.testid ?? b.className.split(" ")[0]}=${b.dataset.value ?? ""}: border ${borderCr.toFixed(2)}:1, fill ${fillCr.toFixed(2)}:1 (< 3:1)`);
    }
    // non-text state marks: the rule row's ✗ (dashed red border), the result chips
    for (const e of Array.from(document.querySelectorAll<HTMLElement>(".pg-rule-mark, .pg-test-chip b, .pg-mark b, .pg-tick"))) {
      if (e.getBoundingClientRect().width === 0) continue;
      const cs = getComputedStyle(e);
      const fg = parse(cs.color);
      const bg = bgOf(e);
      if (!fg || bg === "image") continue;
      const cr = ratio(fg, bg);
      if (cr < 3) bad.push(`state glyph "${e.textContent}" ${cr.toFixed(2)}:1 in ${e.className}`);
    }
    return bad;
  });

/** What tells a state apart, other than colour: text, decoration, border/outline width and style, shadow, opacity, weight. */
const stateCues = (page: Page) =>
  page.evaluate(() => {
    const look = (e: HTMLElement) => {
      const cs = getComputedStyle(e);
      return { text: e.innerText.replace(/\s+/g, " ").trim(), deco: cs.textDecorationLine, bw: cs.borderTopWidth, bs: cs.borderTopStyle, ow: cs.outlineStyle === "none" ? "0" : cs.outlineWidth, os: cs.outlineStyle, sh: cs.boxShadow.replace(/rgba?\([^)]*\)|#[0-9a-f]+/g, "c"), op: cs.opacity, fw: cs.fontWeight, before: getComputedStyle(e, "::before").content, after: getComputedStyle(e, "::after").content, tf: cs.transform, filter: cs.filter.replace(/grayscale\([^)]*\)/, "G") };
    };
    const groups: Record<string, [string, string]> = {
      "card greyed out": [".pg-card.is-out", ".pg-card:not(.is-out):not(.is-model):not(.is-picked)"],
      "card glowing (model)": [".pg-card.is-model", ".pg-card:not(.is-model):not(.is-out):not(.is-picked)"],
      "card picked (tap every)": [".pg-card.is-picked:not(.is-model)", ".pg-card:not(.is-picked):not(.is-out):not(.is-model)"],
      "card right": [".pg-card.is-right", ".pg-card:not(.is-right)"],
      "same chip greyed": [".pg-same.is-out", ".pg-card:not(.is-out)"],
      "same chip glowing": [".pg-same.is-model", ".pg-card:not(.is-model)"],
      "Ready glowing": [".pg-ready.is-model", ".pg-ready:not(.is-model)"],
      "rule row failed": [".pg-rule-row.is-no", ".pg-rule-row:not(.is-no)"],
      "test chip failed": [".pg-test-chip.no", ".pg-test-chip.ok"],
    };
    const out: Record<string, unknown> = {};
    for (const [g, [s, p]] of Object.entries(groups)) {
      const e = document.querySelector<HTMLElement>(s);
      if (!e || e.getBoundingClientRect().width === 0) continue;
      const base = document.querySelector<HTMLElement>(p);
      out[g] = { state: look(e), plain: base && base !== e ? look(base) : null };
    }
    return out;
  });
function colourOnly(a: Record<string, string>, b: Record<string, string> | null): boolean {
  if (!b) return false;
  const strip = (t: string) => t.replace(/\b\d+\b/g, "#");
  return strip(a.text!) === strip(b.text!) && a.deco === b.deco && a.bw === b.bw && a.bs === b.bs && a.ow === b.ow && a.os === b.os && a.sh === b.sh && a.fw === b.fw && a.before === b.before && a.after === b.after && a.tf === b.tf && a.filter === b.filter && Math.abs(Number(a.op) - Number(b.op)) < 0.15;
}

test("QA contrast and state-by-colour: text ≥ 4.5:1 (3:1 large), controls ≥ 3:1, every state carries a mark or shape, at 1280×800 and 390×844", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_800_000);
  const out: Record<string, string[]> = {};
  const colour: string[] = [];
  const cues: Record<string, unknown> = {};
  for (const vp of [VP["1280x800"]!, VP["390x844"]!]) {
    await page.setViewportSize(vp);
    for (const c of CASES) {
      const key = `${vp.name} ${tagOf(c)}`;
      const ex = await startAt(page, c, SEED + 3);
      await ready(page);
      await page.waitForTimeout(500);
      const s = await contrastAudit(page);
      let picked = {};
      if (ex.answer.kind === "set") { await press(page, sel("choice", ex.answer.correct[0]!)); await page.waitForTimeout(200); picked = await stateCues(page); await press(page, sel("choice", ex.answer.correct[0]!)); }
      await missTap(page, ex, 1);
      await ready(page);
      await page.waitForTimeout(400);
      const h = await contrastAudit(page);
      const after = await stateCues(page);
      await page.screenshot({ path: `${QA}/contrast-${key.replace(" ", "-")}-after.png` });
      await missTap(page, ex, 2);
      await ready(page);
      await page.waitForTimeout(900);
      const mo = await contrastAudit(page);
      const model = await stateCues(page);
      await page.screenshot({ path: `${QA}/contrast-${key.replace(" ", "-")}-model.png` });
      const all = { ...picked, ...after, ...model } as Record<string, { state: Record<string, string>; plain: Record<string, string> | null }>;
      cues[key] = all;
      for (const [g, v] of Object.entries(all)) if (colourOnly(v.state, v.plain)) colour.push(`${key}: "${g}" differs from its plain neighbour only by colour (${JSON.stringify(v.state).slice(0, 200)})`);
      if (s.length || h.length || mo.length) out[key] = [...new Set([...s.map((x) => `start: ${x}`), ...h.map((x) => `after miss: ${x}`), ...mo.map((x) => `model: ${x}`)])];
      await confirmModel(page, ex);
      await page.waitForTimeout(600);
    }
  }
  writeFileSync(`${QA}/contrast.json`, JSON.stringify({ contrast: out, colourOnly: colour, cues }, null, 1));
  expect.soft(out).toEqual({});
  expect.soft(colour).toEqual([]);
});

/* ------------------------------------------------------------------------------------------------ reduced motion */
const running = (page: Page) =>
  page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    const name = (a as CSSAnimation).animationName ?? `transition:${(a as CSSTransition).transitionProperty}`;
    const it = a.effect?.getComputedTiming().iterations;
    const dur = Number(a.effect?.getComputedTiming().duration ?? 0);
    const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
    const moves = kf.some((f) => "transform" in f || "translate" in f || "rotate" in f || "scale" in f || "offsetDistance" in f || "boxShadow" in f);
    return `${name}${it === Infinity ? "(∞)" : ""}${moves && dur > 50 ? "[transform]" : ""}${dur <= 50 ? "(1ms)" : ""}@${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}` : "?"}`;
  }))]);

test("QA reduced motion: story, tutorial hand, boards (every inner game), helper, model glow, a tested seesaw, landing, outro and reward; the focus ring on the model", async ({ page }) => {
  desktopOnly();
  test.setTimeout(1_200_000);
  const res: Record<string, Record<string, string[]>> = {};
  const extra: Record<string, unknown> = {};
  const sample = async (n: number, gap: number) => { const s: string[] = []; for (let i = 0; i < n; i++) { s.push(...(await running(page))); await page.waitForTimeout(gap); } return [...new Set(s)]; };
  for (const rm of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion: rm });
    await page.setViewportSize({ width: 1280, height: 800 });
    const r: Record<string, string[]> = {};
    await setState(page, 0);
    await page.goto(`/play/${ID}`);
    await press(page, '[data-testid="story-begin"]');
    r.story = await sample(10, 300);
    await page.screenshot({ path: `${QA}/motion-${rm}-story.png` });
    await press(page, '[data-testid="story-skip"]');
    await answering(page);
    await page.getByTestId("hand-pointer").waitFor({ timeout: 25_000 }).catch(() => undefined);
    r.tutorial = await sample(6, 200);
    await page.screenshot({ path: `${QA}/motion-${rm}-tutorial.png` });
    const picks = CASES.filter((c) => ["problem", "rulesSet", "test-same", "weak", "down-riders", "lift", "pivot", "balance", "ramp", "slide", "pulley", "ropes", "wheels", "testday"].includes(tagOf(c)));
    for (const c of picks) {
      const k = tagOf(c);
      const ex = await startAt(page, c, SEED + 5);
      await ready(page);
      r[`${k} start`] = await sample(4, 150);
      await missTap(page, ex, 1);
      r[`${k} helper`] = await sample(4, 150);
      await ready(page);
      r[`${k} after miss (tested card)`] = await sample(3, 150);
      await missTap(page, ex, 2);
      await ready(page);
      await page.waitForTimeout(400);
      r[`${k} model`] = await sample(6, 150);
      if (k === "lift") {
        await page.screenshot({ path: `${QA}/motion-${rm}-lift-model.png` });
        // the focus ring on the glowing card, reached by real Tab
        await tabEither(page, '[data-testid="choice"].is-model');
        extra[`${rm} model focus`] = await page.locator('[data-testid="choice"].is-model').evaluate((e) => { const cs = getComputedStyle(e); return { focusVisible: e.matches(":focus-visible"), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} offset ${cs.outlineOffset}` }; });
        await page.screenshot({ path: `${QA}/motion-${rm}-lift-model-focused.png` });
        const other = page.locator('[data-testid="choice"]:not(.is-model)').first();
        extra[`${rm} plain card focus`] = await other.evaluate((e) => { (e as HTMLElement).focus(); const cs = getComputedStyle(e); return `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`; });
        await tabEither(page, '[data-testid="choice"].is-model');
      }
      await confirmModel(page, ex);
      r[`${k} landing`] = await sample(10, 120);
      if (k === "testday") {
        await expect(page.getByTestId("outro")).toBeVisible({ timeout: 40_000 });
        r.outro = await sample(8, 250);
        await page.screenshot({ path: `${QA}/motion-${rm}-outro.png` });
        await press(page, '[data-testid="outro-skip"]');
        await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
        r.reward = await sample(8, 250);
        await page.screenshot({ path: `${QA}/motion-${rm}-reward.png` });
      } else await nextExercise(page, ex.id).catch(() => undefined);
    }
    res[rm] = r;
  }
  writeFileSync(`${QA}/motion.json`, JSON.stringify({ res, extra }, null, 1));
  const moving = Object.entries(res.reduce!).flatMap(([k, v]) => v.filter((s) => /\(∞\)|\[transform\]/.test(s)).map((s) => `${k}: ${s}`));
  expect.soft(moving, "loops or transform motion under prefers-reduced-motion").toEqual([]);
  expect(Object.values(res["no-preference"]!).flat().length, "animations detected without reduced motion").toBeGreaterThan(0);
});
