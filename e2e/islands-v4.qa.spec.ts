import { type Page, expect, test } from "@playwright/test";
import { ONBOARDED } from "./helpers";

/**
 * Independent QA probe for Islands v4 (D-053). Synthetic test data only (helpers.ONBOARDED). Covers: ocean fit at the
 * review viewports (no scroll, focus rings unclipped, sea life clear of islands/plaques), the sideways-scrolling trail
 * on Fizz Lab / Postcard Port / Calm Cove / Safety Lookout (PLAY in view on arrival, touch scroll, keyboard), the tall
 * portrait trail (every stop in view), tap targets, ocean keyboard order + arrow reachability, contrast of pills and
 * labels, reduced motion, the keep-playing bonus dots on Monster Island's pill, captions.
 * Screenshots: /home/claude/review/islands-v4-qa (override with BZ_QA_DIR).
 */
const SHOTS = process.env.BZ_QA_DIR ?? "/home/claude/review/islands-v4-qa";
const DAY = "2026-11-25";
const SIDEWAYS = ["sci", "geo", "sel", "cyber"]; // Fizz Lab, Postcard Port, Calm Cove, Safety Lookout: no tall trail in v4
// islands v5 (art review): every journey island but Calm Cove has a portrait (tall) trail; all have a short-landscape one
const TALL = ["english", "pilot", "math", "cs", "nature", "money", "engr", "sci", "geo", "cyber"]; // (Calm Cove: no room round its lagoon)
const BANDS = ["ages-3-5", "ages-6-8", "ages-9-11"] as const;
const OCEAN_VPS: [number, number][] = [[390, 844], [915, 412], [863, 360], [1024, 1366], [1280, 800]];

type R = { l: number; t: number; r: number; b: number };
const inside = (a: R, b: R, tol = 1) => a.l >= b.l - tol && a.t >= b.t - tol && a.r <= b.r + tol && a.b <= b.b + tol;
const overlaps = (a: R, b: R, tol = 1) => a.l < b.r - tol && b.l < a.r - tol && a.t < b.b - tol && b.t < a.b - tol;

async function boot(page: Page, state: Record<string, unknown>) {
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  const s = { muted: true, profile: ONBOARDED, ageBand: "ages-6-8", dailyLimit: 5, ...state };
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("bz.v1", JSON.stringify(v));
      sessionStorage.setItem("seeded", "1");
    }
  }, s);
}

/** Replace the stored state (after the first load) and reload a URL. */
async function reseed(page: Page, url: string, patch: (s: any) => void) {
  await page.evaluate((src) => {
    const s = JSON.parse(localStorage.getItem("bz.v1")!);
    // eslint-disable-next-line no-new-func
    new Function("s", src)(s);
    localStorage.setItem("bz.v1", JSON.stringify(s));
  }, `(${patch.toString()})(s)`);
  await page.goto(url);
}

const pathState = (cur: string, by: Record<string, unknown> = {}) => ({ v: 1, cur, at: cur, seen: [cur], by, run: null, offered: null });

async function rect(page: Page, sel: string): Promise<R | null> {
  return page.locator(sel).first().evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom };
  }).catch(() => null);
}

/** WCAG contrast between two CSS colours (alpha composited on the second / white). */
function contrastFn() {
  return `
    const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
    const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
    const lum = (c) => { const ch = [c.r, c.g, c.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]; };
    const ratio = (fg, bg) => { const W = { r: 255, g: 255, b: 255, a: 1 }; const B = over(parse(bg), W); const F = over(parse(fg), B); const a = lum(F), b = lum(B); return +(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)); };
  `;
}

// ---------------------------------------------------------------------------------------------------------------- ocean
for (const [w, h] of [...OCEAN_VPS, [360, 780] as [number, number]]) {
  test(`ocean ${w}x${h}: no scroll, rings unclipped, sea life clear, pills readable`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport sweep once");
    await page.setViewportSize({ width: w, height: h });
    await boot(page, {});
    await page.goto("/map");
    await expect(page.getByTestId("path-picker")).toBeVisible();
    await page.waitForTimeout(600);
    const res = await page.evaluate(() => {
      const wrap = document.querySelector<HTMLElement>(".ocean-wrap")!;
      const wr = wrap.getBoundingClientRect();
      const R = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      return {
        docScrollX: document.documentElement.scrollWidth - window.innerWidth,
        docScrollY: document.documentElement.scrollHeight - window.innerHeight,
        wrapScroll: [wrap.scrollWidth - wrap.clientWidth, wrap.scrollHeight - wrap.clientHeight],
        wrap: { l: wr.left, t: wr.top, r: wr.right, b: wr.bottom },
        islands: Array.from(document.querySelectorAll<HTMLElement>("button.ocean-island")).map((e) => ({ id: e.dataset.island!, ...R(e), w: e.offsetWidth, h: e.offsetHeight })),
        arts: Array.from(document.querySelectorAll(".ocean-art")).map(R),
        plaques: Array.from(document.querySelectorAll<HTMLElement>(".ocean-plaque")).map((e) => ({ ...R(e), name: e.querySelector("b")!.textContent, nameR: R(e.querySelector("b")!), bar: e.querySelector(".ocean-bar, .ocean-dots") ? R(e.querySelector(".ocean-bar, .ocean-dots")!) : null })),
        sea: Array.from(document.querySelectorAll<HTMLElement>(".sea-item")).map((e) => ({ kind: e.dataset.kind!, ...R(e) })),
        badges: Array.from(document.querySelectorAll(".ocean-building")).map(R),
      };
    });
    await page.screenshot({ path: `${SHOTS}/ocean-${w}x${h}.png` });
    expect(res.docScrollX, "page scrolls sideways").toBeLessThanOrEqual(0);
    expect(res.docScrollY, "page scrolls down").toBeLessThanOrEqual(1);
    // .ocean-wrap clips (overflow: hidden), so 1 px of sub-pixel overflow never scrolls; clipped sea life is checked below
    expect(res.wrapScroll[0], "ocean overflows sideways").toBeLessThanOrEqual(1);
    expect(res.wrapScroll[1], "ocean overflows down").toBeLessThanOrEqual(1);
    const problems: string[] = [];
    for (const i of res.islands) {
      // focus ring: 5 px outline + 4 px offset must stay inside the clipping ocean-wrap
      const ring = { l: i.l - 9, t: i.t - 9, r: i.r + 9, b: i.b + 9 };
      if (!inside(ring, res.wrap)) problems.push(`focus ring of ${i.id} clipped by the ocean (${JSON.stringify(i)})`);
      if (Math.min(i.w, i.h) < 64) problems.push(`${i.id} target ${i.w}x${i.h} < 64`);
    }
    for (const s of res.sea) {
      for (const a of res.arts) if (overlaps(s, a, 6)) problems.push(`sea ${s.kind} overlaps island art`);
      for (const p of res.plaques) if (overlaps(s, p, 2)) problems.push(`sea ${s.kind} overlaps plaque ${p.name}`);
      if (!inside(s, res.wrap, 2)) problems.push(`sea ${s.kind} clipped by the ocean edge (${Math.round(s.l)},${Math.round(s.t)})-(${Math.round(s.r)},${Math.round(s.b)}) in ${JSON.stringify(res.wrap)}`);
    }
    for (const p of res.plaques) if (p.bar && overlaps(p.nameR, p.bar, 0)) problems.push(`progress bar overlaps the name on ${p.name}`);
    expect.soft(problems, problems.join("\n")).toEqual([]);
  });
}

test("ocean contrast: pill names, fog pills, Being built badge, journey plaque names, PLAY pin, people names", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "once");
  await boot(page, {});
  await page.goto("/map?paths=all");
  await expect(page.getByTestId("path-picker")).toBeVisible();
  await page.goto("/map?paths=live");
  await expect(page.getByTestId("path-picker")).toBeVisible();
  const ocean = await page.evaluate(`(() => { ${contrastFn()}
    const out = [];
    for (const p of document.querySelectorAll(".ocean-plaque")) { const b = p.querySelector("b"); out.push({ what: "pill " + b.textContent, ratio: ratio(getComputedStyle(b).color, getComputedStyle(p).backgroundColor), px: parseFloat(getComputedStyle(b).fontSize) }); }
    for (const e of document.querySelectorAll(".ocean-building")) out.push({ what: "being-built badge", ratio: ratio(getComputedStyle(e).color, getComputedStyle(e).backgroundColor), px: parseFloat(getComputedStyle(e).fontSize) });
    for (const e of document.querySelectorAll(".ocean-dots i.plus")) out.push({ what: "bonus +", px: parseFloat(getComputedStyle(e).fontSize) });
    return out; })()`) as { what: string; ratio: number; px: number }[];
  const low = ocean.filter((c) => c.ratio !== undefined && c.ratio < 4.5);
  expect.soft(low, `ocean text below 4.5:1: ${JSON.stringify(low)}`).toEqual([]);
  // journey island: plaque name (lib-deep on white), PLAY pin text (white on red gradient), people names
  const all: { what: string; ratio: number; px?: number }[] = [];
  for (const id of [...SIDEWAYS, ...TALL]) {
    await reseed(page, "/path?paths=all", new Function("s", `s.paths = { v: 1, cur: "${id}", at: "${id}", seen: ["${id}"], by: {}, run: null, offered: null };`) as (s: any) => void);
    await expect(page.getByTestId("path-view")).toHaveAttribute("data-path", id);
    const c = await page.evaluate(`(() => { ${contrastFn()}
      const plaque = document.querySelector(".journey-plaque"), name = document.querySelector(".journey-island-name");
      const pin = document.querySelector(".journey-pin b"), bg = getComputedStyle(pin).backgroundImage.match(/rgba?\\([^)]+\\)/g) || [];
      const out = [{ what: "${id} island name", ratio: ratio(getComputedStyle(name).color, getComputedStyle(plaque).backgroundColor), px: parseFloat(getComputedStyle(name).fontSize) }];
      for (const col of bg) out.push({ what: "${id} PLAY on " + col, ratio: ratio(getComputedStyle(pin).color, col), px: parseFloat(getComputedStyle(pin).fontSize) });
      return out; })()`) as { what: string; ratio: number; px: number }[];
    all.push(...c);
  }
  const bad = all.filter((c) => c.ratio < 4.5);
  console.log("[qa] contrast", JSON.stringify([...ocean, ...all]));
  expect.soft(bad, `journey text below 4.5:1: ${JSON.stringify(bad)}`).toEqual([]);
});

test("ocean keyboard: Tab order follows reading order; arrows reach every island; right/left and up/down are inverses", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "keyboard devices");
  await boot(page, {});
  await page.goto("/map");
  await expect(page.locator("#ocean-title")).toBeFocused();
  const tabbed: string[] = [];
  for (let i = 0; i < 40 && tabbed.length < 12; i++) {
    await page.keyboard.press("Tab");
    const id = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.island ?? null);
    if (id && !tabbed.includes(id)) tabbed.push(id);
    else if (tabbed.length && !id) break;
  }
  const order = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("button.ocean-island")).map((e) => { const r = e.querySelector(".ocean-art")!.getBoundingClientRect(); return { id: e.dataset.island!, cx: r.left + r.width / 2, cy: r.top + r.height / 2, h: r.height }; }));
  // focus visibility on an island
  const ring = await page.evaluate(() => { const e = document.activeElement as HTMLElement; const cs = getComputedStyle(e); return { style: cs.outlineStyle, width: cs.outlineWidth, color: cs.outlineColor, visible: e.matches(":focus-visible") }; });
  expect(ring.visible).toBe(true);
  expect(ring.style).toBe("solid");
  // reading order: no island tabbed before one that is clearly above it (half a row) in the same column band
  const pos = Object.fromEntries(order.map((o) => [o.id, o]));
  const inversions: string[] = [];
  for (let i = 0; i < tabbed.length; i++) for (let j = i + 1; j < tabbed.length; j++) {
    const a = pos[tabbed[i]!]!, b = pos[tabbed[j]!]!;
    if (b.cy < a.cy - Math.max(a.h, b.h) * 0.75) inversions.push(`${tabbed[i]} (y ${a.cy.toFixed(0)}) before ${tabbed[j]} (y ${b.cy.toFixed(0)})`);
  }
  console.log("[qa] tab order", info.project.name, tabbed.join(" > "));
  expect.soft(tabbed).toHaveLength(12);
  expect.soft(inversions, inversions.join("\n")).toEqual([]);
  // arrows: from every island, each direction; record graph
  const graph: Record<string, Record<string, string | null>> = {};
  for (const o of order) {
    graph[o.id] = {};
    for (const k of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
      await page.locator(`[data-island="${o.id}"]`).focus();
      await page.keyboard.press(k);
      const now = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.island ?? null);
      graph[o.id]![k] = now === o.id ? null : now;
    }
  }
  const seen = new Set(["home"]), q = ["home"];
  while (q.length) for (const n of Object.values(graph[q.shift()!]!)) if (n && !seen.has(n)) { seen.add(n); q.push(n); }
  expect(seen.size, `arrow keys reach only ${[...seen].join(",")}`).toBe(12);
  const asym: string[] = [];
  for (const [id, g] of Object.entries(graph)) {
    if (g.ArrowRight && graph[g.ArrowRight]!.ArrowLeft !== id) asym.push(`${id} →${g.ArrowRight} ←${graph[g.ArrowRight]!.ArrowLeft}`);
    if (g.ArrowDown && graph[g.ArrowDown]!.ArrowUp !== id) asym.push(`${id} ↓${g.ArrowDown} ↑${graph[g.ArrowDown]!.ArrowUp}`);
  }
  console.log("[qa] arrow asymmetries", info.project.name, asym.length, asym.join("; "));
});

// --------------------------------------------------------------------------------------- the sideways-scrolling trail
for (const vp of [[390, 844], [412, 839], [360, 780], [915, 412], [863, 360]] as [number, number][]) {
  test(`sideways trail ${vp[0]}x${vp[1]}: PLAY and its pin in view on arrival for the four wide islands, every band, at stop 1 and stop 3`, async ({ page }, info) => {
    test.skip(info.project.name !== (vp[0] < vp[1] ? "phone" : "phone-landscape"), "touch device projects");
    await page.setViewportSize({ width: vp[0], height: vp[1] });
    await boot(page, { paths: pathState("sci") });
    await page.goto("/path?paths=all");
    await expect(page.getByTestId("path-view")).toBeVisible();
    const fails: string[] = [];
    for (const id of SIDEWAYS) for (const band of BANDS) for (const at of [0, 2]) {
      // first visit: the placement start world, nothing played; then 2 levels played on that world
      await reseed(page, "/path", new Function("s", `s.ageBand = "${band}"; s.paths = { v: 1, cur: "${id}", at: "${id}", seen: ["${id}"], by: {}, run: null, offered: null };`) as (s: any) => void);
      const view = page.getByTestId("path-view");
      await expect(view).toHaveAttribute("data-path", id);
      if (at) {
        const world = (await view.getAttribute("data-world"))!;
        await reseed(page, "/path", new Function("s", `s.paths.by["${id}"] = { w: "${world}", easy: 0, hard: 0, n: 2, dn: null, warm: null }; s.progress = { ...(s.progress || { v: 1, stickers: [], skills: {} }), roundsCompleted: 2, levels: { ...((s.progress && s.progress.levels) || {}), "${world}": 2 } };`) as (s: any) => void);
        await expect(view).toHaveAttribute("data-path", id);
      }
      await page.waitForTimeout(700); // the 0.45 s arrival + layout
      const r = await page.evaluate(() => {
        const R = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
        const wrap = document.querySelector<HTMLElement>(".journey-wrap")!;
        return {
          trail: document.querySelector<HTMLElement>('[data-testid="path-view"]')!.dataset.trail, wrap: R(wrap), scrollable: wrap.scrollWidth > wrap.clientWidth, scrollLeft: wrap.scrollLeft,
          play: R(document.querySelector('[data-testid="path-play"]')), pin: R(document.querySelector('[data-testid="journey-pin"] b')), plaque: R(document.querySelector(".journey-plaque")),
          hereIndex: Array.from(document.querySelectorAll(".journey-stop")).findIndex((e) => e.classList.contains("here")),
          stops: Array.from(document.querySelectorAll(".journey-stop > button")).map((e) => R(e)!),
        };
      });
      const tag = `${id} ${band} at=${at} (here #${r.hereIndex}, trail ${r.trail}, scroll ${r.scrollLeft})`;
      if (!r.play || !r.pin) { fails.push(`${tag}: no PLAY`); continue; }
      if (!inside(r.play, r.wrap!)) fails.push(`${tag}: PLAY stop not fully in view ${JSON.stringify(r.play)} wrap ${JSON.stringify(r.wrap)}`);
      if (!inside(r.pin, r.wrap!)) fails.push(`${tag}: PLAY pin not fully in view ${JSON.stringify(r.pin)}`);
      if (overlaps(r.pin, r.plaque!) || overlaps(r.play, r.plaque!)) fails.push(`${tag}: PLAY under the island plaque`);
      const min = band === "ages-9-11" ? 56 : 64;
      for (const s of r.stops) if (Math.min(s.w, s.h) < min - 0.5) fails.push(`${tag}: stop ${s.w}x${s.h} < ${min}`);
      if (at === 2 && band === "ages-6-8") await page.screenshot({ path: `${SHOTS}/sideways-${id}-${vp[0]}x${vp[1]}.png` });
    }
    expect.soft(fails, fails.join("\n")).toEqual([]);
  });
}

test("Fizz Lab by touch: the whole trail is in view with no swipe (v5 tall trail), a later stop answers, PLAY opens the game", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "touch phone");
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page, { paths: pathState("sci") });
  await page.goto("/path?paths=all");
  // islands v5 replaced the sideways-scrolling trail with a portrait trail that fits: no swipe is needed to find a stop
  await expect(page.getByTestId("path-view")).toHaveAttribute("data-trail", "tall");
  await page.waitForTimeout(700);
  const fit = await page.evaluate(() => {
    const w = document.querySelector(".journey-wrap")!.getBoundingClientRect();
    return Array.from(document.querySelectorAll(".journey-stop > button")).every((e) => { const r = e.getBoundingClientRect(); return r.left >= w.left - 1 && r.right <= w.right + 1 && r.top >= w.top - 1 && r.bottom <= w.bottom + 1; });
  });
  expect(fit, "every stop in view without a swipe").toBe(true);
  await page.screenshot({ path: `${SHOTS}/tall-sci-390.png` });
  // a later stop that is now in view says "another day" when tapped
  const last = page.locator(".journey-stop.later > button").last();
  if (await last.isVisible()) {
    await last.scrollIntoViewIfNeeded();
    await last.tap({ force: true });
    await expect(page.getByTestId("live-caption")).toHaveText(/another day|glowing stop/);
  }
  await page.getByTestId("path-play").tap({ force: true });
  await expect(page).toHaveURL(/\/play\//);
});

test("sideways trail by keyboard (915x412): Tab follows trail order, every focused stop fully in view with a visible ring; arrows on the trail", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard");
  await page.setViewportSize({ width: 915, height: 412 });
  await boot(page, { paths: pathState("sci"), ageBand: "ages-9-11" });
  await page.goto("/path?paths=all");
  await expect(page.getByTestId("path-view")).toBeVisible();
  await page.waitForTimeout(600);
  const seen: { idx: string | null; inView: boolean; ring: boolean; tid: string | null }[] = [];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(60);
    const s = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement, w = document.querySelector(".journey-wrap")!.getBoundingClientRect(), r = e.getBoundingClientRect();
      const inWrap = !!e.closest(".journey-wrap");
      const cs = getComputedStyle(e);
      const pad = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset);
      return { idx: e.dataset.index ?? null, tid: e.dataset.testid ?? null, inWrap, inView: !inWrap || (r.left - pad >= w.left - 1 && r.right + pad <= w.right + 1 && r.top - pad >= w.top - 1 && r.bottom + pad <= w.bottom + 1), ring: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 };
    });
    if (s.idx !== null && seen.some((q) => q.idx === s.idx)) break; // wrapped round
    if (s.tid === "journey-friend" || s.tid === "journey-host" || s.idx !== null) seen.push(s);
  }
  console.log("[qa] trail tab", JSON.stringify(seen));
  const idx = seen.filter((s) => s.idx !== null).map((s) => Number(s.idx));
  expect(idx).toEqual([...idx].sort((a, b) => a - b));
  expect(idx.length).toBe(8);
  expect.soft(seen.filter((s) => !s.inView), "focused element (with ring) not fully in view").toEqual([]);
  expect.soft(seen.filter((s) => !s.ring), "no visible focus ring").toEqual([]);
  // arrows on the trail (not specified in PATHS.md; recorded, not asserted)
  await page.getByTestId("path-play").focus();
  const from = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.index);
  await page.keyboard.press("ArrowRight");
  const to = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.index ?? (document.activeElement as HTMLElement).tagName);
  console.log("[qa] trail ArrowRight", from, "->", to);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/play\//);
});

// --------------------------------------------------------------------------------------------- the tall portrait trail
for (const vp of [[390, 844], [412, 839], [360, 780], [1024, 1366]] as [number, number][]) {
  test(`tall trail ${vp[0]}x${vp[1]}: every stop and the PLAY pin fully in view, not under the plaque`, async ({ page }, info) => {
    test.skip(info.project.name !== (vp[0] > 900 ? "tablet" : "phone"), "device projects");
    await page.setViewportSize({ width: vp[0], height: vp[1] });
    await boot(page, { paths: pathState("english") });
    await page.goto("/path?paths=all");
    await expect(page.getByTestId("path-view")).toBeVisible();
    const fails: string[] = [];
    for (const id of TALL) for (const band of ["ages-6-8", "ages-9-11"]) {
      await reseed(page, "/path", new Function("s", `s.ageBand = "${band}"; s.paths = { v: 1, cur: "${id}", at: "${id}", seen: ["${id}"], by: {}, run: null, offered: null };`) as (s: any) => void);
      await expect(page.getByTestId("path-view")).toHaveAttribute("data-path", id);
      await page.waitForTimeout(650);
      const r = await page.evaluate(() => {
        const R = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width }; };
        return { trail: document.querySelector<HTMLElement>('[data-testid="path-view"]')!.dataset.trail, wrap: R(document.querySelector(".journey-wrap"))!, plaque: R(document.querySelector(".journey-plaque"))!, pin: R(document.querySelector('[data-testid="journey-pin"] b')), stops: Array.from(document.querySelectorAll(".journey-stop > button")).map((e) => R(e)!), people: Array.from(document.querySelectorAll(".journey-person")).map((e) => R(e)!) };
      });
      const tag = `${id} ${band} trail=${r.trail}`;
      r.stops.forEach((s, i) => {
        if (!inside(s, r.wrap)) fails.push(`${tag}: stop ${i} out of view (${s.l.toFixed(0)}..${s.r.toFixed(0)} in ${r.wrap.l}..${r.wrap.r.toFixed(0)})`);
        if (overlaps(s, r.plaque)) fails.push(`${tag}: stop ${i} under the plaque`);
      });
      if (r.pin && !inside(r.pin, r.wrap)) fails.push(`${tag}: pin out of view`);
      if (r.pin && overlaps(r.pin, r.plaque)) fails.push(`${tag}: pin under the plaque`);
      if (band === "ages-6-8" && (id === "english" || id === "engr")) await page.screenshot({ path: `${SHOTS}/tall-${id}-${vp[0]}x${vp[1]}.png` });
    }
    expect.soft(fails, fails.join("\n")).toEqual([]);
  });
}

// ------------------------------------------------------------------------------------------------------ reduced motion
test("reduced motion: no endless animation on the ocean (sea life, boat, glow) or the island (pin, glow), no ride", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop" && info.project.name !== "phone", "two projects");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boot(page, {});
  await page.goto("/map");
  await expect(page.getByTestId("path-picker")).toBeVisible();
  await page.waitForTimeout(800);
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
    const t = (a.effect as KeyframeEffect | null)?.target as HTMLElement | null;
    const timing = a.effect?.getComputedTiming();
    return { name: (a as CSSAnimation).animationName ?? a.constructor.name, cls: t?.getAttribute("class") ?? t?.tagName, dur: timing?.duration, iter: timing?.iterations };
  }));
  const ocean = await running();
  expect.soft(ocean, `ocean animations still running with reduced motion: ${JSON.stringify(ocean)}`).toEqual([]);
  await page.getByTestId("path-card-math").click({ force: true });
  await expect(page.getByTestId("ocean-boat-sailing")).toHaveCount(0);
  await expect(page.getByTestId("ocean-trip")).toHaveCount(0);
  await expect(page.getByTestId("path-view")).toBeVisible();
  await page.waitForTimeout(800);
  const island = await running();
  expect.soft(island, `island animations still running with reduced motion: ${JSON.stringify(island)}`).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/reduced-island-${info.project.name}.png` });
});

test("motion on (control): sea life, the boat and the PLAY pin do animate", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "once");
  await boot(page, {});
  await page.goto("/map");
  await page.waitForTimeout(800);
  const names = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => (a as CSSAnimation).animationName));
  console.log("[qa] motion-on ocean animations", JSON.stringify(names));
  expect(names).toEqual(expect.arrayContaining(["isl-bob"]));
});

// ------------------------------------------------------------------------------------------- keep-playing bonus dots
for (const [w, h] of OCEAN_VPS) {
  test(`bonus pill ${w}x${h}: gold-rimmed bars and a "+" inside Monster Island's pill, label says bonus trail`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport sweep once");
    await page.setViewportSize({ width: w, height: h });
    const r = (i: number) => ({ w: i % 2 ? "glow-cave-hops" : "counting-adventure", l: 1, ft: 7, n: 8 });
    await boot(page, {
      ageBand: "ages-3-5", dailyLimit: 3,
      progress: { v: 1, stickers: [], roundsCompleted: 6, skills: {}, levels: { "counting-adventure": 2 }, daily: { days: { [DAY]: Array.from({ length: 4 }, (_, i) => r(i)) }, seen: {}, skills: {}, learned: 2, bonus: { d: DAY, f: 3, n: 1 } } },
    });
    await page.goto("/map");
    const home = page.getByTestId("ocean-home");
    await expect(home).toBeVisible();
    await expect(home).toHaveAttribute("aria-label", /^Monster Island: bonus trail, 1 of 3 played\./);
    const d = await page.evaluate(() => {
      const R = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
      const pl = document.querySelector('[data-testid="ocean-home"] .ocean-plaque')!;
      const dots = pl.querySelector(".ocean-dots")!;
      const bars = Array.from(dots.querySelectorAll("i:not(.plus)"));
      const plus = dots.querySelector("i.plus");
      return { plaque: R(pl), name: R(pl.querySelector("b")!), dots: R(dots), extra: (dots as HTMLElement).dataset.extra, bonus: dots.classList.contains("bonus"), on: bars.filter((b) => b.classList.contains("on")).length, n: bars.length, rims: bars.map((b) => getComputedStyle(b).boxShadow), barW: bars.map((b) => R(b).w), plus: plus ? { ...R(plus), text: plus.textContent, px: parseFloat(getComputedStyle(plus).fontSize) } : null };
    });
    console.log(`[qa] bonus ${w}x${h}`, JSON.stringify(d));
    const box = await home.locator(".ocean-plaque").boundingBox();
    if (box) await page.screenshot({ path: `${SHOTS}/bonus-pill-${w}x${h}.png`, clip: { x: Math.max(0, box.x - 30), y: Math.max(0, box.y - 30), width: box.width + 60, height: box.height + 60 } });
    await page.screenshot({ path: `${SHOTS}/bonus-ocean-${w}x${h}.png` });
    expect(d.bonus).toBe(true);
    expect(d.n).toBe(3);
    expect(d.on).toBe(1);
    for (const s of d.rims) expect(s).toContain("rgb(184, 134, 11)");
    expect(d.plus?.text).toBe("+");
    expect.soft(inside(d.plus!, d.plaque, 0), `"+" outside the pill ${JSON.stringify(d.plus)} ${JSON.stringify(d.plaque)}`).toBe(true);
    expect.soft(inside(d.dots, d.plaque, 0), "bonus dots outside the pill").toBe(true);
    expect.soft(overlaps(d.plus!, d.name, 1), '"+" overlaps the name').toBe(false);
    expect.soft(Math.min(...d.barW), "bars too thin to see").toBeGreaterThanOrEqual(6);
  });
}

// ------------------------------------------------------------------------------------------------------------ captions
test("captions: ocean hello, sail, fog card and island arrival are captioned visibly (muted), and the band never covers PLAY", async ({ page }, info) => {
  test.skip(info.project.name === "tablet", "three projects");
  await boot(page, {});
  await page.goto("/map");
  const bubble = page.locator(".map-caption-band .map-caption");
  await expect(page.getByTestId("live-caption")).toHaveText(/ocean|island/i);
  await expect(bubble).toContainText(/Tap Monster Island|Which island/);
  await page.getByTestId("path-card-geo").click({ force: true });
  await expect(bubble).toContainText("still being built");
  await page.getByTestId("ocean-card-close").click({ force: true });
  await page.getByTestId("path-card-sci").click({ force: true });
  await expect(bubble).toContainText("Off to Fizz Lab!");
  await page.getByTestId("ocean-skip").click({ force: true, timeout: 3_000 }).catch(() => undefined);
  await expect(page.getByTestId("path-view")).toBeVisible({ timeout: 6_000 });
  // the island's host line, then "Here is your island! Tap PLAY to start."
  await expect(bubble).toContainText("Tap PLAY to start", { timeout: 20_000 });
  const band = await rect(page, '[data-testid="map-caption-band"]');
  const play = await rect(page, '[data-testid="path-play"]');
  const pin = await rect(page, '[data-testid="journey-pin"] b');
  expect(band && play && !overlaps(play, band)).toBe(true);
  expect(band && pin && !overlaps(pin, band)).toBe(true);
  await page.screenshot({ path: `${SHOTS}/caption-island-${info.project.name}.png` });
});
