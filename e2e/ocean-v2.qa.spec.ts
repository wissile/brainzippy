import { type Page, expect, test } from "@playwright/test";
import { ONBOARDED, collectErrors, enterGame, press, reviewDir, seed } from "./helpers";

/**
 * Independent QA probe for the zoomed-out ocean (D-049). Synthetic test data only. Soft assertions so one run reports
 * every defect. Screenshots: reviewDir("ocean-v2-qa").
 */
const SHOTS = reviewDir("ocean-v2-qa");
const DAY = "2026-11-25";
const PLAYED = {
  progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: { "rhyme-lanterns": 2 } },
  paths: { v: 1, cur: "english", at: "english", seen: ["english"], by: { english: { w: "rhyme-lanterns", easy: 0, hard: 0, n: 2, dn: null, warm: null } }, run: null, offered: null },
};
const SIZES: [number, number][] = [[390, 844], [915, 412], [863, 360], [1024, 1366], [1280, 800], [360, 640], [768, 1024], [1440, 900], [600, 960], [844, 390], [667, 375]];

async function start(page: Page, extra: Record<string, unknown> = {}) {
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  await seed(page, { muted: true, profile: ONBOARDED, ageBand: "ages-3-5", dailyLimit: 5, ...extra });
}
const settled = (page: Page) =>
  page.waitForFunction(() => {
    const st = document.querySelector(".ocean-stage");
    return !!st && st.getAnimations().every((a) => a.playState !== "running");
  }, undefined, { timeout: 5_000 });
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "viewport sweep runs once on desktop");

for (const [w, h] of SIZES) {
  test(`qa layout ${w}x${h}`, async ({ page }) => {
    desktopOnly();
    const errors = collectErrors(page);
    await page.setViewportSize({ width: w, height: h });
    await start(page, PLAYED);
    await page.goto("/map");
    await expect(page.getByTestId("path-picker")).toBeVisible();
    await settled(page);
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const top = document.querySelector(".map-top")!.getBoundingClientRect();
      const tabs = document.querySelector(".view-tabs")?.getBoundingClientRect();
      const band = document.querySelector(".map-caption-band")!.getBoundingClientRect();
      const wrap = document.querySelector(".ocean-wrap")!.getBoundingClientRect();
      const isl = Array.from(document.querySelectorAll<HTMLElement>("button.ocean-island")).map((b) => {
        const r = b.getBoundingClientRect();
        const art = b.querySelector(".ocean-art")!.getBoundingClientRect();
        const pl = b.querySelector(".ocean-plaque")!.getBoundingClientRect();
        const name = b.querySelector(".ocean-plaque b") as HTMLElement;
        const sub = b.querySelector(".ocean-building") as HTMLElement | null;
        const bar = b.querySelector(".ocean-bar") as HTMLElement | null;
        const hitArt = document.elementFromPoint(art.left + art.width / 2, art.top + art.height / 2);
        const hitPl = document.elementFromPoint(pl.left + pl.width / 2, pl.top + pl.height / 2);
        return {
          id: b.dataset.island!, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height,
          art: { l: art.left, t: art.top, r: art.right, b: art.bottom, w: art.width },
          pl: { l: pl.left, t: pl.top, r: pl.right, b: pl.bottom, h: pl.height },
          font: parseFloat(getComputedStyle(name).fontSize), clipped: name.scrollWidth > name.clientWidth + 1,
          subFont: sub ? parseFloat(getComputedStyle(sub).fontSize) : null,
          barH: bar ? bar.getBoundingClientRect().height : null,
          hitArt: !!hitArt && b.contains(hitArt), hitPl: !!hitPl && b.contains(hitPl),
        };
      });
      return {
        sx: document.documentElement.scrollWidth > innerWidth, sy: document.documentElement.scrollHeight > innerHeight + 1,
        topB: Math.max(top.bottom, tabs && tabs.top < innerHeight / 2 ? tabs.bottom : 0) /* landscape: tabs sit bottom-left */, bandT: band.top, wrap: { l: wrap.left, t: wrap.top, r: wrap.right, b: wrap.bottom }, isl,
      };
    });
    console.log(`[qa ${w}x${h}]`, JSON.stringify({ topB: m.topB, bandT: m.bandT, wrap: m.wrap, minIsl: Math.min(...m.isl.map((i) => Math.min(i.w, i.h))), fonts: [...new Set(m.isl.map((i) => i.font.toFixed(1)))], sub: [...new Set(m.isl.map((i) => i.subFont?.toFixed(1)))], bar: [...new Set(m.isl.map((i) => i.barH?.toFixed(1)))] }));
    expect.soft(m.sx, "horizontal scroll").toBe(false);
    expect.soft(m.sy, "vertical scroll").toBe(false);
    expect.soft(m.isl).toHaveLength(12);
    for (const i of m.isl) {
      expect.soft(Math.min(i.w, i.h), `${i.id} target ${i.w.toFixed(0)}x${i.h.toFixed(0)}`).toBeGreaterThanOrEqual(64);
      expect.soft(i.font, `${i.id} plaque name ${i.font}px`).toBeGreaterThanOrEqual(13);
      if (i.subFont !== null) expect.soft(i.subFont, `${i.id} "Being built" ${i.subFont}px`).toBeGreaterThanOrEqual(13);
      expect.soft(i.clipped, `${i.id} name clipped`).toBe(false);
      expect.soft(i.art.l, `${i.id} art left`).toBeGreaterThanOrEqual(-1);
      expect.soft(i.art.r, `${i.id} art right`).toBeLessThanOrEqual(w + 1);
      expect.soft(i.art.t, `${i.id} art under top bar`).toBeGreaterThanOrEqual(m.topB - 1);
      expect.soft(Math.max(i.art.b, i.pl.b), `${i.id} under caption band`).toBeLessThanOrEqual(m.bandT + 1);
      expect.soft(i.hitArt, `${i.id} art covered`).toBe(true);
      expect.soft(i.hitPl, `${i.id} plaque covered`).toBe(true);
      // the 5 px focus ring + 4 px offset must not be clipped by the ocean's overflow:hidden
      const ringOk = i.l - 9 >= m.wrap.l - 0.5 && i.r + 9 <= m.wrap.r + 0.5 && i.t - 9 >= m.wrap.t - 0.5 && i.b + 9 <= m.wrap.b + 0.5;
      expect.soft(ringOk, `${i.id} focus ring clipped by .ocean-wrap`).toBe(true);
    }
    for (let a = 0; a < m.isl.length; a++)
      for (let b = a + 1; b < m.isl.length; b++) {
        const A = m.isl[a]!, B = m.isl[b]!;
        const ov = A.l < B.r - 1 && B.l < A.r - 1 && A.t < B.b - 1 && B.t < A.b - 1;
        expect.soft(ov, `${A.id} target overlaps ${B.id}`).toBe(false);
      }
    await page.screenshot({ path: `${SHOTS}/ocean-${w}x${h}.png` });
    // fog card fits
    await press(page, '[data-testid="path-card-money"]');
    const card = page.getByTestId("ocean-card");
    await expect(card).toBeVisible();
    await page.waitForTimeout(350);
    const cb = (await card.boundingBox())!;
    expect.soft(cb.y >= -1 && cb.y + cb.height <= h + 1 && cb.x >= -1 && cb.x + cb.width <= w + 1, `fog card off screen ${JSON.stringify(cb)}`).toBe(true);
    const ok = (await page.getByTestId("ocean-card-close").boundingBox())!;
    expect.soft(ok.height, "fog OK height").toBeGreaterThanOrEqual(64);
    await page.screenshot({ path: `${SHOTS}/fog-${w}x${h}.png` });
    await page.keyboard.press("Escape");
    // mid-sail (the page's timers are held so a busy test machine cannot land the trip before the checks; the ride
    // itself is a compositor animation and keeps going)
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);
    await press(page, '[data-testid="path-card-math"]');
    await page.clock.runFor(50);
    await page.waitForTimeout(1_000);
    expect.soft(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth), "scroll during sail").toBe(false);
    const skip = await page.getByTestId("ocean-skip").boundingBox();
    expect.soft(skip && skip.height >= 64, `Skip target ${JSON.stringify(skip)}`).toBe(true);
    await page.screenshot({ path: `${SHOTS}/sail-${w}x${h}.png` });
    await page.clock.resume();
    await expect(page.getByTestId("path-view")).toBeVisible({ timeout: 6_000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/island-${w}x${h}.png` });
    expect.soft(errors, "console errors").toEqual([]);
  });
}

test("qa caption during the sail matches the trip (sound on and muted)", async ({ page }, info) => {
  for (const muted of [false, true]) {
    await page.context().clearCookies();
    const p = await page.context().newPage();
    await p.clock.install({ time: new Date(`${DAY}T10:00:00`) });
    await seed(p, { muted, profile: ONBOARDED, ageBand: "ages-3-5", dailyLimit: 5, ...PLAYED });
    await p.goto("/map");
    await expect(p.getByTestId("path-picker")).toBeVisible();
    await p.waitForTimeout(700); // the hello line is on
    const before = await p.getByTestId("live-caption").textContent();
    await p.getByTestId("path-card-math").click({ force: true });
    await p.waitForTimeout(900);
    const during = await p.getByTestId("live-caption").textContent();
    const bubble = await p.locator(".map-caption").textContent().catch(() => null);
    console.log(`[qa caption ${info.project.name} muted=${muted}] before=${JSON.stringify(before)} during=${JSON.stringify(during)} bubble=${JSON.stringify(bubble)}`);
    await p.screenshot({ path: `${SHOTS}/caption-sail-${muted ? "muted" : "sound"}-${info.project.name}.png` });
    expect.soft(during ?? "", `caption mid-sail (muted=${muted})`).not.toMatch(/Which island|Tap one/);
    await p.close();
  }
});

test("qa caption during the sail is not the fog card's line", async ({ page }, info) => {
  await start(page, PLAYED);
  await page.goto("/map");
  await settled(page);
  await press(page, '[data-testid="path-card-money"]');
  await expect(page.getByTestId("live-caption")).toHaveText(/still being built/);
  await press(page, '[data-testid="ocean-card-close"]');
  await page.getByTestId("path-card-math").click({ force: true });
  await page.waitForTimeout(700);
  const during = await page.getByTestId("live-caption").textContent();
  console.log(`[qa fog-caption ${info.project.name}] during=${JSON.stringify(during)}`);
  expect.soft(during ?? "", "stale fog line during the sail").not.toMatch(/still being built/);
});

test("qa sail: rocking boat, duration, Escape restores the camera", async ({ page }, info) => {
  await start(page, PLAYED);
  await page.goto("/map");
  await settled(page);
  const t0 = Date.now();
  await page.getByTestId("path-card-cs").click({ force: true });
  await expect(page.getByTestId("ocean-boat-sailing")).toBeVisible();
  const rock = await page.locator(".boat-rock").evaluate((e) => getComputedStyle(e).animationName);
  expect.soft(rock, "boat rocks while sailing").toBe("isl-rock");
  await expect(page.getByTestId("path-view")).toBeVisible({ timeout: 8_000 });
  const first = Date.now() - t0;
  // second trip (seen): back, then sail to a far island
  await press(page, '[data-testid="island-back"]');
  await settled(page);
  const t1 = Date.now();
  await page.getByTestId("ocean-home").click({ force: true });
  await expect(page.getByTestId("trail")).toBeVisible({ timeout: 8_000 });
  const second = Date.now() - t1;
  console.log(`[qa timing ${info.project.name}] first=${first}ms home=${second}ms`);
  expect.soft(first, "first trip ≤ 4 s").toBeLessThanOrEqual(4_000);
  expect.soft(second, "later trip ≤ 3.5 s").toBeLessThanOrEqual(3_500);
  // Escape mid-trip: camera back to identity, nothing inert
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/map$/);
  await settled(page);
  await page.getByTestId("path-card-pilot").click({ force: true });
  await page.waitForTimeout(600);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("path-picker")).toHaveAttribute("data-phase", "idle");
  const st = await page.locator(".ocean-stage").evaluate((e) => ({ tf: getComputedStyle(e).transform, inert: e.hasAttribute("inert") }));
  expect.soft(st.tf === "none" || st.tf === "matrix(1, 0, 0, 1, 0, 0)", `stage transform after Escape: ${st.tf}`).toBe(true);
  expect.soft(st.inert).toBe(false);
  expect.soft(await page.locator(".boat-rock").evaluate((e) => getComputedStyle(e).animationName)).not.toBe("isl-rock");
  await page.screenshot({ path: `${SHOTS}/after-escape-${info.project.name}.png` });
});

test("qa reduced motion: no infinite loops on the ocean or the island, cross-fade only", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page); // first-time child: Monster Island glow
  await page.goto("/map");
  await expect(page.getByTestId("path-picker")).toBeVisible();
  await page.waitForTimeout(600);
  const loops = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getTiming().iterations ?? 1) === Infinity).map((a) => `${(a as CSSAnimation).animationName ?? "waapi"} on ${((a.effect as KeyframeEffect).target as HTMLElement)?.className}`));
  const oceanLoops = await loops();
  console.log(`[qa rm ${info.project.name}] ocean loops`, JSON.stringify(oceanLoops));
  expect.soft(oceanLoops, "looping motion on the ocean (reduced motion)").toEqual([]);
  await expect(page.locator(".ocean-home.start-here")).toHaveCount(1);
  await page.screenshot({ path: `${SHOTS}/rm-first-${info.project.name}.png` });
  const t0 = Date.now();
  await page.getByTestId("path-card-english").click({ force: true });
  await expect(page.getByTestId("ocean-boat-sailing")).toHaveCount(0);
  await expect(page.getByTestId("path-view")).toBeVisible({ timeout: 2_000 });
  console.log(`[qa rm ${info.project.name}] fade ${Date.now() - t0}ms`);
  await page.waitForTimeout(500);
  const islandLoops = await loops();
  console.log(`[qa rm ${info.project.name}] island loops`, JSON.stringify(islandLoops));
  expect.soft(islandLoops, "looping motion on the journey island (reduced motion)").toEqual([]);
});

test("qa keyboard: Tab reaches all 12 islands in reading order; arrows reach every island", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "keyboard devices");
  await start(page, PLAYED);
  await page.goto("/map");
  await settled(page);
  const seen: string[] = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const id = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.island ?? null);
    if (id && !seen.includes(id)) seen.push(id);
    if (seen.length === 12) break;
  }
  expect.soft(seen, "islands reached by Tab").toHaveLength(12);
  // arrows: from home, reach every island by repeated arrow moves (BFS over the four directions)
  const reach = new Set<string>(["home"]);
  const queue = ["home"];
  while (queue.length) {
    const from = queue.shift()!;
    for (const k of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
      await page.locator(`[data-island="${from}"]`).focus();
      await page.keyboard.press(k);
      const to = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.island ?? null);
      if (to && !reach.has(to)) { reach.add(to); queue.push(to); }
    }
  }
  expect.soft([...reach].length, `arrows reach ${[...reach].join(",")}`).toBe(12);
  // fog island: Enter opens the card, focus on OK, Enter closes and focus returns
  await page.locator('[data-island="money"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("ocean-card-close")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-island="money"]')).toBeFocused();
  // a focused island's ring is visible
  const ring = await page.locator('[data-island="money"]').evaluate((e) => getComputedStyle(e).outlineStyle + " " + getComputedStyle(e).outlineWidth);
  expect.soft(ring).toMatch(/solid 5px/);
});

test("qa returning child: full load of / and the game's back button land on the ocean; a trail round returns to /today", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop" && test.info().project.name !== "phone", "two projects suffice");
  const errors = collectErrors(page);
  await start(page, PLAYED);
  await page.goto("/");
  // the landing page sends a child who finished onboarding straight to the ocean (D-051)
  await expect(page).toHaveURL(/\/map$/, { timeout: 15_000 });
  await expect(page.getByTestId("path-picker")).toBeVisible();
  // a game opened by URL: back goes to the ocean
  await page.goto("/play/counting-adventure");
  await enterGame(page);
  await press(page, '[data-testid="nav-back"]');
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByTestId("path-picker")).toBeVisible();
  // Monster Island → trail → a stop → back returns to /today
  await settled(page);
  await page.getByTestId("ocean-home").click({ force: true });
  await page.getByTestId("ocean-skip").click({ force: true, timeout: 1_500 }).catch(() => undefined);
  await expect(page.getByTestId("trail")).toBeVisible();
  const stop = page.locator('.trail-stop[data-state="next"] button.stop-btn').first();
  await stop.click({ force: true });
  await expect(page).toHaveURL(/\/play\//, { timeout: 5_000 });
  await enterGame(page);
  await expect(page.getByTestId("nav-back")).toHaveAttribute("aria-label", /Monster Island/);
  await press(page, '[data-testid="nav-back"]');
  await expect(page).toHaveURL(/\/today$/);
  expect.soft(errors.filter((e) => !/404|music/i.test(e)), "console errors").toEqual([]);
});
