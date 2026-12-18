import { type Page, expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { buildRound } from "../src/engine/round";
import type { Exercise } from "../src/engine/types";
import { globeWorkshop } from "../src/games/globe-workshop/definition";
import { cityAt } from "../src/games/globe-workshop/data";
import { BAND } from "../src/games/globe-workshop/generator";
import { type Mode, gameOf, mercX, mercY, modeOf, wrap24 } from "../src/games/globe-workshop/logic";
import { collectErrors, press, reviewDir, screen } from "./helpers";

/**
 * Yonder's Globe Workshop: story → a whole round by tap and by keyboard → outro → badge + level up; first miss shows
 * Gloop with a diagnosed hint and the method card, second miss the worked model; every inner game and mode by tap,
 * keyboard and (desktop) drag; every control (and the top-bar Back, Music, Sound and replay buttons) fully on screen,
 * ≥ 44 px, unclipped and uncovered at its centre and four inner points, at five viewports, at the start, with the
 * helper, after the first miss and with the model. Screenshots in reviewDir("globe-workshop").
 */
const REVIEW = reviewDir("globe-workshop");
mkdirSync(REVIEW, { recursive: true });
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "915x412", width: 915, height: 412 },
  { name: "863x360", width: 863, height: 360 },
  { name: "1024x1366", width: 1024, height: 1366 },
  { name: "1280x800", width: 1280, height: 800 },
];
const PROFILE = { monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" }, monsterName: "Kiki", kidName: "Testkid", step: "done", parentSignup: "skipped" };
type Way = "tap" | "drag" | "keyboard";
const SEED = 2468;
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;

const answering = (page: Page) => expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 30_000 });
const board = (page: Page) => page.getByTestId("gw-board");
const sel = (testid: string, v: string) => `[data-testid="${testid}"][data-value="${v}"]`;
const hintShown = (page: Page, re: RegExp) => expect(page.locator(".helper-bubble, .prompt-pill").filter({ hasText: re }).first()).toBeVisible({ timeout: 20_000 });

async function setState(page: Page, level: number, round: unknown = null) {
  await page.context().clearCookies();
  // a static file on the app's origin: storage is reachable without booting the whole app (twice per case in the sweeps)
  await page.goto("/robots.txt");
  await page.evaluate(({ lv, profile, round }) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("bz.v1", JSON.stringify({ muted: true, ageBand: "ages-12-14", profile, progress: { v: 1, stickers: [], roundsCompleted: 1, skills: {}, levels: { "globe-workshop": lv } }, round }));
    sessionStorage.setItem("seeded", "1");
  }, { lv: level, profile: PROFILE, round });
}
/** Start a round at `level` whose current exercise is the band's first item of `mode` (optionally matching `want`). */
async function startAt(page: Page, level: number, mode: Mode, want: (e: Exercise) => boolean = () => true, seed = SEED, done = 0) {
  let s = seed;
  let ex: Exercise | undefined;
  const ok = (e: Exercise) => e.difficulty === level + 1 && modeOf(e) === mode && !e.tutorial && want(e);
  let round = buildRound(globeWorkshop, { level, seed: s });
  for (let guard = 0; guard < 150 && !(ex = round.exercises.find(ok)); guard++) round = buildRound(globeWorkshop, { level, seed: ++s });
  if (!ex) throw new Error(`no ${mode} at level ${level}`);
  const n = ex.closer ? BAND - 1 : done;
  const results = round.exercises.filter((e) => e.difficulty === level + 1 && !e.closer && !e.tutorial && e.id !== ex!.id).slice(0, n).map((e) => ({ exerciseId: e.id, skillId: e.skillId, difficulty: e.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }));
  await setState(page, level, { v: 1, gameId: "globe-workshop", progression: { difficulty: level + 1, streak: 0, played: results.map((r) => r.exerciseId), results }, currentId: ex.id, savedAt: Date.now(), level, seed: s });
  await page.goto("/play/globe-workshop");
  await press(page, '[data-testid="start-game"]');
  await answering(page);
  await expect(screen(page)).toHaveAttribute("data-exercise", ex.id);
  return ex;
}
async function current(page: Page): Promise<Exercise> {
  await answering(page);
  const id = (await screen(page).getAttribute("data-exercise"))!;
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).round as { level: number; seed: number });
  const ex = buildRound(globeWorkshop, { level: r.level, seed: r.seed }).exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`exercise ${id} not in the rebuilt round`);
  return ex;
}
async function nextExercise(page: Page, id: string) {
  await expect
    .poll(async () => ((await screen(page).count()) === 0 ? "done" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 45_000 })
    .not.toBe(id);
}
async function activate(page: Page, selector: string, way: Way) {
  if (way === "keyboard") {
    const loc = page.locator(selector).first();
    await expect(loc).not.toHaveAttribute("aria-disabled", "true");
    await loc.focus();
    await page.keyboard.press("Enter");
    return page.waitForTimeout(100);
  }
  return press(page, selector);
}
async function dragTo(page: Page, from: string, to: { x: number; y: number } | string) {
  const a = (await page.locator(from).first().boundingBox())!;
  const b = typeof to === "string" ? (await page.locator(to).first().boundingBox())! : null;
  const tx = b ? b.x + b.width / 2 : (to as { x: number }).x, ty = b ? b.y + b.height / 2 : (to as { y: number }).y;
  const sx = a.x + a.width / 2, sy = a.y + a.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(sx + ((tx - sx) * i) / 12, sy + ((ty - sy) * i) / 12);
  await page.mouse.up();
  await page.waitForTimeout(120);
}

const valueText = (v: number) => String(Math.round(v * 100) / 100);
async function typeValue(page: Page, v: number, way: Way) {
  if (way === "keyboard") {
    await page.getByTestId("done").focus();
    await page.keyboard.type(valueText(v));
    await expect(page.getByTestId("gw-display")).toContainText(valueText(v));
    return page.keyboard.press("Enter");
  }
  for (const d of valueText(v)) await press(page, sel("key", d));
  await expect(page.getByTestId("gw-display")).toContainText(valueText(v));
  return press(page, '[data-testid="done"]');
}
/** Plot: move the flag from wherever it is to (la, lo). */
async function plotTo(page: Page, la: number, lo: number, way: Way) {
  const now = async () => {
    const t = (await page.getByTestId("gw-flag").getAttribute("aria-label"))!;
    const lat = /equator/.test(t) ? 0 : Number(t.match(/(\d+) degrees (north|south)/)![1]) * (/south/.test(t) ? -1 : 1);
    const lon = /prime meridian/.test(t) ? 0 : Number(t.match(/(\d+) degrees (east|west)/)![1]) * (/west/.test(t) ? -1 : 1);
    return { lat, lon };
  };
  if (way === "drag") {
    const box = (await page.locator(".gw-plotwrap .gw-mapframe").boundingBox())!;
    const x = box.x + ((lo + 180) / 360) * box.width, y = box.y + ((80 - la) / 140) * box.height;
    const f = (await page.getByTestId("gw-flag").boundingBox())!;
    // the flag button sits up and right of its point; drag by the button centre, offset to put the point on (x, y)
    const c0 = await now();
    const px = box.x + ((c0.lon + 180) / 360) * box.width, py = box.y + ((80 - c0.lat) / 140) * box.height;
    await dragTo(page, '[data-testid="gw-flag"]', { x: x + (f.x + f.width / 2 - px), y: y + (f.y + f.height / 2 - py) });
  }
  for (let guard = 0; guard < 40; guard++) {
    const c = await now();
    if (c.lat === la && c.lon === lo) return;
    const d = c.lat < la ? "n" : c.lat > la ? "s" : c.lon < lo ? "e" : "w";
    if (way === "keyboard") {
      await page.getByTestId("gw-flag").focus();
      await page.keyboard.press({ n: "ArrowUp", s: "ArrowDown", e: "ArrowRight", w: "ArrowLeft" }[d]);
    } else await press(page, sel("gw-dir", d));
  }
  throw new Error("flag never reached the target");
}
/** Clock: turn the pen pal's dial from its start to `v`. */
async function setClock(page: Page, ex: Exercise, v: number, way: Way) {
  const cur = Number(await page.getByTestId("gw-dial").getAttribute("aria-valuenow"));
  let delta = wrap24(v - cur);
  if (delta > 12) delta -= 24;
  const hours = Math.trunc(delta), quarters = Math.round((delta - hours) * 4);
  if (way === "drag") {
    const b = (await page.getByTestId("gw-dial").boundingBox())!;
    const ang = (v / 24) * 2 * Math.PI, r = b.width * 0.35;
    await dragTo(page, '[data-testid="gw-dial"]', { x: b.x + b.width / 2 + r * Math.sin(ang), y: b.y + b.height / 2 - r * Math.cos(ang) });
    await page.waitForTimeout(100);
    if (Math.abs(Number(await page.getByTestId("gw-dial").getAttribute("aria-valuenow")) - v) < 0.01) return;
    return setClock(page, ex, v, "tap");
  }
  if (way === "keyboard") {
    await page.getByTestId("gw-dial").focus();
    for (let i = 0; i < Math.abs(hours); i++) await page.keyboard.press(hours > 0 ? "PageUp" : "PageDown");
    for (let i = 0; i < Math.abs(quarters); i++) await page.keyboard.press(quarters > 0 ? "ArrowUp" : "ArrowDown");
  } else {
    for (let i = 0; i < Math.abs(hours); i++) await press(page, sel("gw-step", hours > 0 ? "+1 h" : "−1 h"));
    for (let i = 0; i < Math.abs(quarters); i++) await press(page, sel("gw-step", quarters > 0 ? "+15 min" : "−15 min"));
  }
  await expect(page.getByTestId("gw-dial")).toHaveAttribute("aria-valuenow", String(Math.round(v * 100) / 100));
}
async function placeCards(page: Page, pairs: Record<string, string>, way: Way, target: (v: string) => string) {
  for (const [item, to] of Object.entries(pairs)) {
    if ((await page.locator(sel("gw-card", item)).getAttribute("data-placed")) === to) continue;
    if (way === "drag") await dragTo(page, sel("gw-card", item), target(to));
    else {
      await activate(page, sel("gw-card", item), way);
      await activate(page, target(to), way);
    }
  }
}
async function setTicks(page: Page, want: readonly string[], way: Way) {
  const on = await page.locator('[data-testid="choice"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
  for (const id of on) if (!want.includes(id)) await activate(page, sel("choice", id), way);
  for (const id of want) if (!on.includes(id)) await activate(page, sel("choice", id), way);
}
async function fillDesk(page: Page, pairs: Record<string, string>, way: Way) {
  const pinRows = Object.keys(pairs).filter((k) => k.startsWith("pin"));
  for (const k of pinRows) {
    if ((await page.locator(sel("gw-card", k)).getAttribute("data-placed")) === pairs[k]) continue;
    if (way === "drag") await dragTo(page, sel("gw-card", k), sel("gw-pin", pairs[k]!));
    else {
      await activate(page, sel("gw-card", k), way);
      await activate(page, sel("gw-pin", pairs[k]!), way);
    }
  }
  for (const [k, v] of Object.entries(pairs)) if (!k.startsWith("pin") && (await page.locator(sel("gw-deskopt", v)).getAttribute("aria-pressed")) !== "true") await activate(page, sel("gw-deskopt", v), way === "drag" ? "tap" : way);
}

/** Solve the exercise on screen the given way. */
async function solve(page: Page, way: Way, ex?: Exercise) {
  const e = ex ?? (await current(page));
  const a = e.answer;
  const flat: Way = way === "drag" ? "tap" : way;
  const mode = modeOf(e);
  if (mode === "plot") {
    await plotTo(page, P(e, "la"), P(e, "lo"), way);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (mode === "clock" && a.kind === "numeric") {
    await setClock(page, e, a.value, way);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "numeric") return typeValue(page, a.value, flat);
  if (a.kind === "choice") return activate(page, sel("choice", a.correct), flat);
  if (a.kind === "set") {
    await setTicks(page, a.correct, flat);
    return activate(page, '[data-testid="done"]', flat);
  }
  if (a.kind === "match") {
    if (mode === "desk") await fillDesk(page, a.pairs, way);
    else await placeCards(page, a.pairs, way, (v) => (mode === "source" ? sel("gw-pin", v) : sel("gw-bin", v)));
    return activate(page, '[data-testid="done"]', flat);
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}
/** A wrong answer of the right kind (first or second miss). */
async function missOnce(page: Page, ex: Exercise, n: 1 | 2) {
  const a = ex.answer;
  const mode = modeOf(ex);
  if (mode === "plot") return press(page, '[data-testid="done"]'); // the flag still at 0°, 0° (or where the last miss left it)
  if (mode === "clock" && a.kind === "numeric") {
    await press(page, sel("gw-step", "+1 h"));
    if (Math.abs(Number(await page.getByTestId("gw-dial").getAttribute("aria-valuenow")) - a.value) < 0.01) await press(page, sel("gw-step", "+1 h"));
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "numeric") return typeValue(page, a.value + (n === 1 ? 7 : 9) * (mode === "span" && P(ex, "km") ? 111 : 1), "tap");
  if (a.kind === "choice") return press(page, sel("choice", a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id))[n - 1]!.id));
  if (a.kind === "set") {
    const free = await page.locator('[data-testid="choice"]:not([aria-disabled="true"])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value!));
    const wrong = a.options.filter((o) => !a.correct.includes(o.id) && free.includes(o.id))[0]?.id;
    await setTicks(page, wrong ? [...a.correct, wrong] : a.correct.slice(1), "tap");
    return press(page, '[data-testid="done"]');
  }
  if (a.kind === "match") {
    const it0 = a.items[0]!.id;
    if (mode === "desk") {
      const groupOf = (t: string) => t.split(/-/)[0];
      const right = a.pairs[it0]!;
      const wrongT = a.targets.filter((t) => groupOf(t.id) === groupOf(right) && t.id !== right && !Object.values(a.pairs).includes(t.id))[0]!.id;
      await fillDesk(page, { ...a.pairs, [it0]: wrongT }, "tap");
      return press(page, '[data-testid="done"]');
    }
    const right = a.pairs[it0]!;
    const opts = a.targets.filter((t) => t.id !== right && (mode !== "source" || !Object.values(a.pairs).includes(t.id)));
    const wrongT = opts[(n - 1) % opts.length]!.id;
    await placeCards(page, { ...a.pairs, [it0]: wrongT }, "tap", (v) => (mode === "source" ? sel("gw-pin", v) : sel("gw-bin", v)));
    return press(page, '[data-testid="done"]');
  }
  throw new Error(`unexpected answer kind ${a.kind}`);
}

const CONTROLS = [
  '[data-testid="choice"]', '[data-testid="done"]', '[data-testid="key"]', '[data-testid="gw-card"]', '[data-testid="gw-bin"]', '[data-testid="gw-pin"]', '[data-testid="gw-dir"]',
  '[data-testid="gw-flag"]', '[data-testid="gw-dial"]', '[data-testid="gw-step"]', '[data-testid="gw-slider"]', '[data-testid="gw-handle"]', '[data-testid="gw-move"]', '[data-testid="gw-spin"]',
  '[data-testid="gw-deskopt"]', '[data-testid="nav-back"]', '[data-testid="music-toggle"]', '[data-testid="sound-toggle"]', '[data-testid="replay"]',
];
/**
 * Every rendered control is fully on screen (x and y), ≥ 44 px, not clipped by an ancestor, and is what elementFromPoint
 * finds at its centre and at four inner points (15 %/85 % across, 20 %/80 % down), so a partly covered control is caught.
 * No card, option, tick or bin may hold more text than its box shows.
 */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate((sels) => {
    const bad: string[] = [];
    for (const s of sels)
      for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const name = `${s}${e.dataset.value ? `[${e.dataset.value}]` : ""}`;
        if (Math.min(r.width, r.height) < 43.5) bad.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)} px`);
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) { bad.push(`${name}: off screen (x ${Math.round(r.left)}–${Math.round(r.right)} of ${innerWidth}, y ${Math.round(r.top)}–${Math.round(r.bottom)} of ${innerHeight})`); continue; }
        let clip: string | null = null;
        for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
          const ar = a.getBoundingClientRect();
          if (r.top < ar.top - 1 || r.bottom > ar.bottom + 1 || r.left < ar.left - 1 || r.right > ar.right + 1) { clip = `${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}`; break; }
        }
        if (clip) { bad.push(`${name}: clipped by ${clip}`); continue; }
        for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]] as const) {
          const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
          if (!hit || !(hit === e || e.contains(hit))) { bad.push(`${name}: covered at (${fx}, ${fy}) by ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.getAttribute("class") ?? "").split(" ")[0]}` : "nothing"}`); break; }
        }
      }
    // text must fit its box, whether the box clips it (overflow hidden) or lets it spill over its neighbours (visible)
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".gw-mcard, .gw-tick, .gw-opt, .gw-check, .gw-bin-btn, .gw-model, .gw-deskopt, .gw-letter, .gw-histcard"))) {
      if (el.getBoundingClientRect().width && el.scrollHeight > el.clientHeight + 2) bad.push(`"${el.textContent?.trim().slice(0, 30)}": content taller than its box`);
    }
    return bad;
  }, CONTROLS);
}
async function noOverflow(page: Page, tag = "") {
  const vp = page.viewportSize()!;
  const over = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  expect(over.w, `${tag} page width`).toBeLessThanOrEqual(vp.width + 1);
  expect(over.h, `${tag} page height`).toBeLessThanOrEqual(vp.height + 1);
  expect(await unreachableControls(page), `${tag} controls on screen and pressable`).toEqual([]);
}

async function playRound(page: Page, ways: readonly Way[], shot: (name: string) => Promise<unknown>) {
  const games: string[] = [];
  const stages: number[] = [];
  for (let i = 0; i < 8; i++) {
    if ((await screen(page).count()) === 0) break;
    const ex = await current(page);
    games.push(gameOf(ex));
    stages.push(Number(await board(page).getAttribute("data-stage")));
    if (i === 3 || i === 7) await shot(`03-${i}-${modeOf(ex)}`);
    await solve(page, ways[i % ways.length]!, ex);
    await nextExercise(page, ex.id);
  }
  return { games, stages };
}

test("a whole round by tap: story, tutorial hand, the school's map fills, the World Desk last, outro, badge and level up", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-tap-${name}.png` });
  await setState(page, 0);
  await page.goto("/play/globe-workshop");
  await press(page, '[data-testid="story-begin"]');
  await page.waitForTimeout(700);
  await shot("01-story");
  await press(page, '[data-testid="story-skip"]');
  expect(await screen(page).getAttribute("data-exercise")).toBe("gw-tutorial-plot");
  await answering(page);
  await expect(page.getByTestId("hand-pointer")).toBeVisible({ timeout: 25_000 });
  await shot("02-tutorial");
  await noOverflow(page, "tutorial");
  const { games, stages } = await playRound(page, ["tap"], shot);
  expect(games.at(-1)).toBe("desk");
  expect(games.slice(0, -1)).not.toContain("desk");
  expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await shot("05-outro");
  await press(page, '[data-testid="outro-skip"]');
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Globe Maker" })).toBeVisible();
  await expect(page.getByTestId("level-up")).toContainText("Level up");
  await page.waitForTimeout(1200);
  await shot("06-reward");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
  expect(stored.progress.stickers).toContain("globe-maker");
  expect(stored.progress.levels["globe-workshop"]).toBe(1);
  expect(errors).toEqual([]);
});

test("a whole round by keyboard only (level 4: all five inner games and the World Desk)", async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-kb-${name}.png` });
  await setState(page, 4);
  await page.goto("/play/globe-workshop");
  await press(page, '[data-testid="story-begin"]');
  await press(page, '[data-testid="story-skip"]');
  const { games } = await playRound(page, ["keyboard"], shot);
  expect(games.at(-1)).toBe("desk");
  expect(new Set(games).size).toBeGreaterThanOrEqual(4);
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("outro-skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("misses: a diagnosed hint with the method card on the first, the worked model on the second", async ({ page }, info) => {
  test.setTimeout(500_000);
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `${REVIEW}/${info.project.name}-${name}.png` });

  // plot: dropping the flag without moving north or south is diagnosed; the right axis locks; the model moves the flag
  const plot = await startAt(page, 0, "plot");
  await plotTo(page, 0, P(plot, "lo"), "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /hasn't moved north or south/i);
  await answering(page);
  await expect(page.getByTestId("gw-method")).toContainText("Start at 0°, 0°");
  await expect(page.locator(sel("gw-dir", "e"))).toHaveAttribute("aria-disabled", "true"); // longitude was right: locked
  await press(page, '[data-testid="done"]');
  await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("07-model-plot");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, plot.id);

  // clock: turning the wrong way is diagnosed; the model sets the dial
  const clock = await startAt(page, 1, "clock");
  if (clock.answer.kind !== "numeric") throw new Error("numeric");
  const wrong = wrap24(2 * P(clock, "h") - clock.answer.value);
  await setClock(page, clock, wrong, "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /turned the wrong way/i);
  await answering(page);
  await press(page, sel("gw-step", "+1 h"));
  await press(page, '[data-testid="done"]');
  await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await expect(page.getByTestId("gw-dial")).toHaveAttribute("aria-valuenow", String(clock.answer.value));
  await shot("08-model-clock");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, clock.id);

  // pair: swapping latitude and longitude is diagnosed and greyed out ("never more than 90" only where it tells them apart)
  const pair = await startAt(page, 0, "pair", (e) => Math.abs(cityAt(P(e, "c")).lon) > 90);
  await press(page, sel("choice", "swap"));
  await hintShown(page, /swapped places/i);
  await answering(page);
  await expect(page.locator(sel("choice", "swap"))).toHaveClass(/is-out/);
  await press(page, sel("choice", "ns"));
  await expect(page.locator(sel("choice", "right"))).toHaveClass(/is-model/, { timeout: 20_000 });
  await answering(page);
  await press(page, sel("choice", "right"));
  await nextExercise(page, pair.id);

  // closure, Atlantic closed: the wheels sail it themselves, so the hint follows the wheels' own line (review H1)
  const atl = await startAt(page, 4, "closure", (e) => e.answer.kind === "set" && e.answer.correct.includes("wheels") && e.answer.correct.length > 1 && P(e, "r") === 0);
  if (atl.answer.kind !== "set") throw new Error("set");
  await setTicks(page, atl.answer.correct.filter((x) => x !== "wheels"), "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /wheels' own line/i);
  await answering(page);
  await setTicks(page, atl.answer.correct, "tap");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, atl.id);

  // closure, Pacific closed: missing the wheels (built from spokes that cross the Pacific) is diagnosed
  const cl = await startAt(page, 4, "closure", (e) => e.answer.kind === "set" && e.answer.correct.includes("wheels") && e.answer.correct.length > 1 && P(e, "r") === 1);
  if (cl.answer.kind !== "set") throw new Error("set");
  await setTicks(page, cl.answer.correct.filter((x) => x !== "wheels"), "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /they need spokes/i);
  await answering(page);
  await missOnce(page, cl, 2);
  await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await shot("09-model-closure");
  await press(page, '[data-testid="done"]');
  await nextExercise(page, cl.id);

  // push/pull: a push card in Pull is diagnosed; right cards stay (✓, locked)
  const pp = await startAt(page, 3, "pushpull");
  if (pp.answer.kind !== "match") throw new Error("match");
  const push = Object.entries(pp.answer.pairs).find(([, f]) => f === "push")![0];
  await placeCards(page, { ...pp.answer.pairs, [push]: "pull" }, "tap", (v) => sel("gw-bin", v));
  await press(page, '[data-testid="done"]');
  await hintShown(page, /about the old place is in Pull/i);
  await answering(page);
  await expect(page.locator(sel("gw-card", push))).not.toHaveAttribute("data-placed", /.+/);
  await placeCards(page, { ...pp.answer.pairs, [push]: "obstacle" }, "tap", (v) => sel("gw-bin", v));
  await press(page, '[data-testid="done"]');
  await expect(page.locator(".gw-tag.is-model").first()).toBeVisible({ timeout: 20_000 });
  await answering(page);
  await press(page, '[data-testid="done"]');
  await nextExercise(page, pp.id);

  // the World Desk: a call time worked out the wrong way is diagnosed; the model fills every row
  const desk = await startAt(page, 5, "desk");
  if (desk.answer.kind !== "match") throw new Error("match");
  await fillDesk(page, { ...desk.answer.pairs, time: "t-wrongway" }, "tap");
  await press(page, '[data-testid="done"]');
  await hintShown(page, /call time went the wrong way/i);
  await answering(page);
  await fillDesk(page, { ...desk.answer.pairs, time: "t-same" }, "tap");
  await press(page, '[data-testid="done"]');
  // on phones the filled card is the model (the step list is hidden there); elsewhere the steps show too
  await expect(page.locator('[data-testid="model-steps"]:visible, .gw-deskopt.is-model:visible').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(sel("gw-deskopt", "t-right"))).toHaveAttribute("aria-pressed", "true");
  await answering(page);
  await shot("10-model-desk");
  await press(page, '[data-testid="done"]');
  await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

const CASES: { level: number; mode: Mode; want?: (e: Exercise) => boolean }[] = [
  { level: 0, mode: "pair" }, { level: 0, mode: "plot" }, { level: 3, mode: "span" }, { level: 7, mode: "span", want: (e) => P(e, "km") === 1 }, { level: 2, mode: "meridian" },
  { level: 1, mode: "clock" }, { level: 6, mode: "clock", want: (e) => P(e, "half") === 1 }, { level: 1, mode: "call" }, { level: 5, mode: "exception" },
  { level: 2, mode: "peel", want: (e) => P(e, "v") === 0 }, { level: 4, mode: "peel", want: (e) => P(e, "v") === 1 }, { level: 2, mode: "truesize" }, { level: 6, mode: "ratio" }, { level: 5, mode: "mapjob" },
  { level: 4, mode: "pushpull" }, { level: 3, mode: "reasons" }, { level: 5, mode: "history" },
  { level: 6, mode: "source" }, { level: 4, mode: "closure" }, { level: 6, mode: "madewhere" },
  { level: 0, mode: "desk" }, { level: 7, mode: "desk" },
];
/** Variants changed by the content review fixes, added to the layout sweep and the diagram-text audit (not the play-through). */
const crossesMidnight = (e: Exercise) => P(e, "h") + cityAt(P(e, "t")).utc - cityAt(P(e, "f")).utc >= 24;
const REVIEW_CASES: typeof CASES = [
  { level: 6, mode: "ratio", want: (e) => P(e, "q") === 1 }, { level: 7, mode: "ratio", want: (e) => P(e, "q") === 2 },
  { level: 7, mode: "mapjob", want: (e) => P(e, "v") === 2 }, { level: 5, mode: "exception", want: (e) => P(e, "v") === 3 },
  { level: 1, mode: "clock", want: crossesMidnight }, { level: 7, mode: "closure", want: (e) => P(e, "hb") === 2 && P(e, "r") === 2 },
  { level: 6, mode: "madewhere", want: (e) => P(e, "hb") === 1 && P(e, "v") === 1 }, { level: 6, mode: "history", want: (e) => P(e, "h") === 5 },
  { level: 5, mode: "reasons", want: (e) => P(e, "l") === 5 }, { level: 7, mode: "pushpull", want: (e) => P(e, "s") === 4 },
];
const LAYOUT_CASES = [...CASES, ...REVIEW_CASES];
const DRAGGABLE: Mode[] = ["plot", "clock", "pushpull", "source", "desk"];

test("every inner game and mode plays by tap and keyboard (and drag on desktop)", async ({ page }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  const desktop = info.project.name === "desktop";
  for (const [i, c] of CASES.entries()) {
    const way: Way = DRAGGABLE.includes(c.mode) && desktop && i % 2 === 0 ? "drag" : i % 2 ? "keyboard" : "tap";
    const ex = await startAt(page, c.level, c.mode, c.want);
    await expect(board(page)).toHaveAttribute("data-mode", c.mode);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${REVIEW}/${info.project.name}-20-${c.mode}-L${c.level}-${way}.png` });
    await noOverflow(page, `L${c.level} ${c.mode}`);
    await solve(page, way, ex);
    await nextExercise(page, ex.id);
  }
  expect(errors).toEqual([]);
});

test("drag on desktop: the flag, the clock hand, a sort card, a crate, a desk letter and Greenland's true-size outline", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mouse drag");
  test.setTimeout(400_000);
  for (const [level, mode] of [[0, "plot"], [1, "clock"], [3, "pushpull"], [4, "source"], [0, "desk"]] as const) {
    const ex = await startAt(page, level, mode);
    await solve(page, "drag", ex);
    await nextExercise(page, ex.id);
  }
  await startAt(page, 2, "truesize");
  const before = await page.locator(".gw-trueoutline").evaluate((e) => (e as SVGGraphicsElement).getBBox().width);
  const box = (await page.locator(".gw-mapframe").first().boundingBox())!;
  const W = 400, H = box.height * (400 / box.width);
  await dragTo(page, '[data-testid="gw-handle"]', { x: box.x + (mercX(20) / W) * box.width, y: box.y + (mercY(4) / H) * box.height });
  const after = await page.locator(".gw-trueoutline").evaluate((e) => (e as SVGGraphicsElement).getBBox().width);
  expect(after).toBeLessThan(before * 0.6); // near the equator Greenland's true size is much smaller on a Mercator map
  await expect(page.getByTestId("gw-handle")).toHaveAttribute("aria-label", /on Africa/);
});

// Every board at every viewport: on screen and pressable at the start (with the round-start helper), while the helper
// explains a first miss, after it, and with the worked model after a second miss. Top-bar Back, Music, Sound and replay included.
for (const vp of VIEWPORTS) {
  test(`${vp.name}: every control stays on screen and uncovered, at the start, with the helper, after a miss and with the model`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(2_100_000);
    await page.setViewportSize(vp);
    if (vp.name === "390x844" || vp.name === "1280x800") {
      await setState(page, 0);
      await page.goto("/play/globe-workshop");
      await press(page, '[data-testid="story-begin"]');
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-story.png` });
    }
    for (const [ci, c] of LAYOUT_CASES.entries()) {
      const tag = `${vp.name} L${c.level} ${c.mode}${ci >= CASES.length ? ` review${ci - CASES.length}` : ""}`;
      const ex = await startAt(page, c.level, c.mode, c.want, SEED, 3);
      await page.waitForTimeout(400);
      expect.soft(await unreachableControls(page), `${tag} start`).toEqual([]);
      const over = await page.evaluate(() => ({ h: document.documentElement.scrollHeight - innerHeight, w: document.documentElement.scrollWidth - innerWidth }));
      expect.soft(over.h, `${tag} no page scroll (y)`).toBeLessThanOrEqual(1);
      expect.soft(over.w, `${tag} no page scroll (x)`).toBeLessThanOrEqual(1);
      const name = `${c.mode}-L${c.level}${ci >= CASES.length ? `-r${ci - CASES.length}` : ""}`;
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}.png` });
      await missOnce(page, ex, 1);
      await expect(page.getByTestId("helper")).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      expect.soft(await unreachableControls(page), `${tag} helper`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-helper.png` });
      await answering(page);
      expect.soft(await unreachableControls(page), `${tag} after the first miss`).toEqual([]);
      await missOnce(page, ex, 2);
      await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
      await answering(page);
      await page.waitForTimeout(600);
      expect.soft(await unreachableControls(page), `${tag} model`).toEqual([]);
      await page.screenshot({ path: `${REVIEW}/vp-${vp.name}-${name}-model.png` });
    }
  });
}

/** Diagram text: rendered size, and labels neither overlap nor run past the picture. */
const diagramAudit = (page: Page) =>
  page.evaluate(() => {
    const out = { minPx: 99, minText: "", clashes: [] as string[] };
    for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>('[data-testid="gw-board"] svg.gw-diagram'))) {
      const sr = svg.getBoundingClientRect();
      const k = sr.width / svg.viewBox.baseVal.width;
      const ts = Array.from(svg.querySelectorAll<SVGTextElement>("text")).filter((t) => t.textContent?.trim()).map((t) => ({ t: t.textContent!.trim(), r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
      for (const a of ts) {
        if (a.px < out.minPx) { out.minPx = a.px; out.minText = a.t; }
        if (a.r.left < sr.left - 1 || a.r.right > sr.right + 1 || a.r.top < sr.top - 1 || a.r.bottom > sr.bottom + 1) out.clashes.push(`"${a.t}" runs past the diagram edge`);
      }
      for (let i = 0; i < ts.length; i++)
        for (let j = i + 1; j < ts.length; j++) {
          const a = ts[i]!.r, b = ts[j]!.r;
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > 3 && oy > 3) out.clashes.push(`"${ts[i]!.t}" overlaps "${ts[j]!.t}"`);
        }
    }
    return out;
  });

for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!]) {
  test(`QA ${vp.name}: diagram text ≥ 12 px and labels never overlap or leave the picture (start and model)`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport set explicitly");
    test.setTimeout(1_200_000);
    await page.setViewportSize(vp);
    for (const c of LAYOUT_CASES) {
      const ex = await startAt(page, c.level, c.mode, c.want);
      await page.waitForTimeout(500);
      const a = await diagramAudit(page);
      expect.soft(a.minPx, `${vp.name} ${c.mode} start: smallest text "${a.minText}"`).toBeGreaterThanOrEqual(12);
      expect.soft(a.clashes, `${vp.name} ${c.mode} start`).toEqual([]);
      await missOnce(page, ex, 1);
      await answering(page);
      await missOnce(page, ex, 2);
      await expect(page.locator('[data-testid="model-steps"]:visible, .is-model:visible').first()).toBeVisible({ timeout: 20_000 });
      await answering(page);
      await page.waitForTimeout(1100);
      const b = await diagramAudit(page);
      expect.soft(b.minPx, `${vp.name} ${c.mode} model: smallest text "${b.minText}"`).toBeGreaterThanOrEqual(12);
      expect.soft(b.clashes, `${vp.name} ${c.mode} model`).toEqual([]);
    }
  });
}

test("QA reduced motion: no infinite animation on the board or the model pulse", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one project");
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations ?? 1) === Infinity).map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
    return `${(a as CSSAnimation).animationName ?? "anim"} on ${t ? `${t.tagName.toLowerCase()}.${String(t.getAttribute("class") ?? "").split(" ")[0]}` : "?"}`;
  }));
  const found: string[] = [];
  for (const [level, mode] of [[0, "plot"], [1, "clock"], [7, "desk"], [4, "source"]] as const) {
    const ex = await startAt(page, level, mode);
    await missOnce(page, ex, 1);
    await answering(page);
    await missOnce(page, ex, 2);
    await answering(page);
    await page.waitForTimeout(600);
    found.push(...(await loops()).map((s) => `${mode} model: ${s}`));
  }
  expect(found.filter((s) => /gw-|board|stage/.test(s))).toEqual([]);
});
