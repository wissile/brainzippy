import { type Page, expect, test } from "@playwright/test";
import { ONBOARDED, press, reviewDir, seed } from "./helpers";

/**
 * The zoomed-out ocean (D-049) and journey islands (D-041, docs/PATHS.md): the ocean is home once onboarding is done
 * (/ and /map), every journey island is visible at once with no scroll (live ones sailable, the rest fogged), progress
 * on the plaques, tap → the camera zooms in while the boat sails there → the island; Skip, Escape, Back zooms out,
 * reduced motion, keyboard. Production-like (no dev override). Synthetic test data only.
 * Screenshots: reviewDir("islands-v5") — the ocean, a sail mid-way and a landed island at each viewport.
 */
const SHOTS = reviewDir("islands-v5");
const DAY = "2026-11-25";
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!));
const LIVE = ["english", "pilot", "math", "sci", "cs", "nature", "geo", "engr"];
const FOG = ["money", "sel", "cyber"];
const VIEWPORTS: [number, number][] = [[390, 844], [915, 412], [863, 360], [1024, 1366], [1280, 800]];

async function start(page: Page, extra: Record<string, unknown> = {}) {
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  await seed(page, { muted: true, profile: ONBOARDED, ageBand: "ages-6-8", dailyLimit: 5, ...extra });
}

/** A child who has played Word Woods for a while; the boat is at Word Woods. */
const PLAYED = {
  progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: { "rhyme-lanterns": 2 } },
  paths: { v: 1, cur: "english", at: "english", seen: ["english"], by: { english: { w: "rhyme-lanterns", easy: 0, hard: 0, n: 2, dn: null, warm: null } }, run: null, offered: null },
};

const caption = (page: Page) => page.getByTestId("live-caption");

/** Nothing scrolls and every listed element is fully on screen and not covered at its centre. */
async function fitsScreen(page: Page, sel: string) {
  const vp = page.viewportSize()!;
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight + 1)).toBe(false);
  const res = await page.locator(sel).evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { id: (e as HTMLElement).dataset.testid ?? e.className, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, mine: !!hit && (hit === e || e.contains(hit)) };
    }),
  );
  expect(res.length).toBeGreaterThan(0);
  for (const b of res) {
    expect(b.l, b.id).toBeGreaterThanOrEqual(-1);
    expect(b.t, b.id).toBeGreaterThanOrEqual(-1);
    expect(b.r, b.id).toBeLessThanOrEqual(vp.width + 1);
    expect(b.b, b.id).toBeLessThanOrEqual(vp.height + 1);
    expect(b.mine, `${b.id} covered at its centre`).toBe(true);
  }
  return res;
}

async function passGate(page: Page) {
  const q = (await page.locator('label[for="pa-gate-answer"]').textContent()) ?? "";
  const [a, b] = q.match(/\d+/g)!.map(Number);
  await page.getByTestId("pa-gate-answer").fill(String(a! * b!));
  await press(page, '[data-testid="pa-gate-ok"]');
}

async function skipIfSailing(page: Page) {
  await page.getByTestId("ocean-skip").click({ force: true, timeout: 1_500 }).catch(() => undefined);
}

test("home is the zoomed-out ocean: the app's home (/map) shows every island at once, live ones sailable, the rest in fog", async ({ page }, info) => {
  await start(page, PLAYED);
  // a full load of "/" is the prerendered landing page (its own redirect); the app's own "home" redirect is RootRedirect,
  // which also handles unknown paths
  await page.goto("/no-such-screen");
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByTestId("path-picker")).toBeVisible();
  await expect(caption(page)).toHaveText("Which island shall we sail to? Tap one!"); // (muted: the caption clears after a moment)
  // D-053: a dashed route from Monster Island to every journey island; routes to fogged islands are faint
  // narrow phones draw only the sailable routes; wider screens also the faint ones to islands still being built
  const narrow = (await page.locator(".ocean-stage").evaluate((e) => (e as HTMLElement).offsetWidth)) < 600;
  await expect(page.locator(".ocean-route[data-route]")).toHaveCount(narrow ? LIVE.length : 11);
  await expect(page.locator(".ocean-route.fog")).toHaveCount(narrow ? 0 : FOG.length);
  await expect(page.locator("button.ocean-island")).toHaveCount(12);
  await expect(page.getByTestId("path-card-english")).toHaveAttribute("aria-label", /^Word Woods: Learn English with Sarah\. Stop \d+ of \d+\. Your journey\. Your boat is here\. Go ashore$/);
  await expect(page.getByTestId("path-card-pilot")).toHaveAttribute("aria-label", /^Sky School: Learn to fly with Ziggy\. Not started yet\. Sail there$/);
  await expect(page.getByTestId("path-card-math")).toHaveAttribute("aria-label", /^Number Hill: Count and build with Bobbo/);
  await expect(page.getByTestId("path-card-sci")).toHaveAttribute("aria-label", /^Fizz Lab: Experiment like a scientist with Dabble/);
  await expect(page.getByTestId("path-card-cs")).toHaveAttribute("aria-label", /^Code Garden: Learn to code with Toggle/);
  for (const id of LIVE) await expect(page.getByTestId(`path-card-${id}`)).toHaveAttribute("data-kind", "live");
  for (const id of FOG) {
    await expect(page.getByTestId(`path-card-${id}`)).toHaveAttribute("data-kind", "fog");
    await expect(page.getByTestId(`path-card-${id}`)).toHaveAttribute("aria-label", /: still being built$/);
  }
  await expect(page.getByTestId("ocean-home")).toHaveAttribute("aria-label", /^Monster Island: today's games, 0 of 5 played\. Sail home$/);
  // progress at a glance: the bar sits where the child is on the journey; unplayed journeys are empty
  await expect(page.getByTestId("ocean-progress-english")).toHaveAttribute("data-at", "3");
  await expect(page.getByTestId("ocean-progress-pilot")).toHaveAttribute("data-at", "0");
  await expect(page.getByTestId("view-islands")).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/home-${info.project.name}.png` });
});

test("a first-time child: Monster Island glows and the ocean says where to start", async ({ page }) => {
  await start(page);
  await page.goto("/map");
  await expect(page.locator(".ocean-home.start-here")).toHaveCount(1);
  await expect(caption(page)).toHaveText("This is our ocean! Tap Monster Island to start today's games.");
  await expect(page.getByTestId("ocean-home")).toHaveAttribute("aria-label", /Your boat is here\. Go ashore$/);
});

test("tap an island: the camera zooms in while the boat sails there, then the journey island opens", async ({ page }, info) => {
  await start(page, PLAYED);
  await page.goto("/map");
  await expect(page.getByTestId("ocean-boat")).toBeVisible();
  // hold the page's timers for the mid-trip checks (the ride itself is a compositor animation and keeps going): on a
  // busy test machine the 2.2 s trip could otherwise land before they finish
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);
  await press(page, '[data-testid="path-card-math"]');
  await page.clock.runFor(50); // the 0 ms timer that moves focus to Skip
  // mid-way: the trip is announced, Skip has focus, the ocean stage is being zoomed (a transform, no scroll)
  await expect(page.getByTestId("ocean-boat-sailing")).toBeVisible();
  await expect(page.getByTestId("ocean-status")).toHaveText("Sailing to Number Hill");
  await expect(caption(page)).toHaveText("Off to Number Hill!"); // the caption follows the trip at once
  await expect(page.getByTestId("ocean-skip")).toBeFocused();
  // the trip's own route is highlighted, and the boat sails along it (not a straight line)
  await expect(page.getByTestId("ocean-trip")).toBeAttached();
  await page.waitForTimeout(1_000);
  const zoom = await page.locator(".ocean-stage").evaluate((el) => getComputedStyle(el).transform);
  expect(zoom).not.toBe("none");
  const onRoute = await page.evaluate(() => {
    const trip = document.querySelector<SVGPathElement>('[data-testid="ocean-trip"]')!;
    const boat = document.querySelector<HTMLElement>('[data-testid="ocean-boat-sailing"]')!;
    const stage = document.querySelector<HTMLElement>(".ocean-stage")!;
    // the boat's centre in stage units (undo the camera's scale), and its distance to the nearest point of the route
    const sr = stage.getBoundingClientRect(), br = boat.getBoundingClientRect();
    const k = sr.width / stage.offsetWidth;
    const bx = (br.left + br.width / 2 - sr.left) / k, by = (br.top + br.height / 2 - sr.top) / k;
    let best = Infinity;
    const L = trip.getTotalLength();
    for (let i = 0; i <= 200; i++) {
      const p = trip.getPointAtLength((L * i) / 200);
      best = Math.min(best, Math.hypot(p.x - bx, p.y - by));
    }
    return { best, size: boat.offsetWidth };
  });
  expect(onRoute.best, JSON.stringify(onRoute)).toBeLessThan(onRoute.size * 0.3);
  await page.screenshot({ path: `${SHOTS}/sail-${info.project.name}.png` });
  await page.clock.resume();
  const view = page.getByTestId("path-view");
  await expect(view).toBeVisible({ timeout: 6_000 }); // ≤ 2.8 s trip + landing
  await expect(view).toHaveAttribute("data-path", "math");
  await expect(page.getByTestId("path-title")).toHaveText("Count and build with Bobbo");
  await expect(page.getByTestId("path-title")).toBeFocused();
  const st = await stored(page);
  expect(st.paths.at).toBe("math");
  expect(st.paths.cur).toBe("math");
  expect(st.paths.seen).toContain("math");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/island-${info.project.name}.png` });
  // back zooms out to the ocean, focus on the island we came from; the boat is there now
  await press(page, '[data-testid="island-back"]');
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByTestId("path-picker")).toHaveAttribute("data-boat", "math");
  await expect(page.getByTestId("path-card-math")).toBeFocused();
  await expect(page.getByTestId("path-card-math")).toHaveAttribute("aria-label", /Your journey\. Your boat is here\. Go ashore$/);
});

test("Skip ends the trip at once; Escape calls a trip off", async ({ page }) => {
  await start(page, PLAYED);
  await page.goto("/map");
  await press(page, '[data-testid="path-card-pilot"]');
  await expect(page.getByTestId("ocean-boat-sailing")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("path-picker")).toHaveAttribute("data-phase", "idle");
  await expect(page.getByTestId("ocean-skip")).toHaveCount(0);
  await expect(page.getByTestId("path-card-pilot")).toBeFocused();
  expect((await stored(page)).paths.at).toBe("english"); // the boat never left
  await press(page, '[data-testid="path-card-pilot"]');
  await press(page, '[data-testid="ocean-skip"]');
  await expect(page.getByTestId("path-view")).toHaveAttribute("data-path", "pilot", { timeout: 1_500 });
});

test("on the island: the glowing stop plays; others ask to wait; the host and a friend talk; no ticks for skipped stops", async ({ page }) => {
  await start(page);
  await page.goto("/map");
  await press(page, '[data-testid="path-card-english"]');
  await skipIfSailing(page);
  await expect(page.getByTestId("path-view")).toBeVisible();
  await expect(page.locator(".journey-stop")).toHaveCount(7);
  await expect(page.locator(".journey-stop").first()).toHaveAttribute("data-state", "here"); // just placed: nothing behind
  await expect(page.locator(".journey-stop.done")).toHaveCount(0);
  await expect(page.locator(".journey-stop.today")).toHaveCount(4); // 5 rounds left today = this stop + 4
  await expect(page.locator(".journey-stop.later")).toHaveCount(2);
  // D-053: the current stop carries the PLAY pin; stops still to come are empty rings
  await expect(page.getByTestId("journey-pin")).toBeVisible();
  await expect(page.getByTestId("path-play")).toHaveAttribute("aria-label", /^Play /);
  await expect(page.locator(".journey-stop.today .journey-ring")).toHaveCount(4);
  await press(page, '[data-testid="path-stop-1"]');
  await expect(caption(page)).toHaveText("Play the glowing stop first!");
  await press(page, '[data-testid="path-stop-6"]');
  await expect(caption(page)).toHaveText("That stop is for another day. Play the glowing stop!");
  await press(page, '[data-testid="journey-host"]');
  await expect(caption(page)).toHaveText("Play with sounds and words with Sarah.");
  await press(page, '[data-testid="journey-friend"]');
  await expect(caption(page)).toHaveText("Hi! I'm Hoot. I live on this island too!");
  const world = await page.getByTestId("path-view").getAttribute("data-world");
  await press(page, '[data-testid="path-play"]');
  await expect(page).toHaveURL(new RegExp(`/play/${world}$`));
});

test("reduced motion: a short cross-fade, no boat ride, no zoom", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page, PLAYED);
  await page.goto("/map");
  await press(page, '[data-testid="path-card-math"]');
  await expect(page.getByTestId("ocean-boat-sailing")).toHaveCount(0);
  await expect(page.getByTestId("path-view")).toBeVisible({ timeout: 1_500 });
  await press(page, '[data-testid="island-back"]');
  await expect(page.getByTestId("path-picker")).toBeVisible();
  // no camera zoom-out (the WAAPI animations OceanMap starts); CSS transitions/animations aren't the camera
  expect(await page.locator(".ocean-stage").evaluate((el) => el.getAnimations().filter((a) => !(a instanceof CSSTransition) && !(a instanceof CSSAnimation)).length)).toBe(0);
});

test("sail home to Monster Island: today's trail; a round started there returns to it", async ({ page }) => {
  await start(page, PLAYED);
  await page.goto("/map");
  await press(page, '[data-testid="ocean-home"]');
  await skipIfSailing(page);
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByTestId("trail")).toBeVisible();
  expect((await stored(page)).paths.at).toBe("home");
  await expect(page.getByTestId("view-islands")).toHaveAttribute("aria-label", "Islands: back to the ocean");
  // Escape (or the Islands tab) zooms back out to the ocean
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByTestId("ocean-home")).toBeFocused();
  await expect(page.getByTestId("ocean-home")).toHaveAttribute("aria-label", /Your boat is here\. Go ashore$/);
});

test("a fogged island only shakes and says it is still being built; it is never sailable", async ({ page }) => {
  await start(page, PLAYED);
  await page.goto("/map");
  await press(page, '[data-testid="path-card-money"]');
  await expect(page.getByTestId("ocean-card")).toContainText("Market Square");
  await expect(page.getByTestId("ocean-card")).toContainText("This island is still being built. Come back soon!");
  await expect(caption(page)).toHaveText("This island is still being built. Come back soon!");
  await expect(page.getByTestId("ocean-boat-sailing")).toHaveCount(0);
  await expect(page.getByTestId("ocean-card-close")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("ocean-card")).toHaveCount(0);
  await expect(page.getByTestId("path-card-money")).toBeFocused();
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/\/map$/);
  expect((await stored(page)).paths.at).toBe("english");
});

test("age badge: grown-ups only; a new age changes the stops on the island", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page);
  await page.goto("/map");
  await press(page, '[data-testid="path-card-english"]');
  await expect(page.getByTestId("path-view")).toBeVisible();
  await expect(page.getByTestId("age-badge")).toHaveText(/6–8$/);
  await press(page, '[data-testid="age-badge"]');
  await expect(page.getByTestId("age-dialog")).toBeVisible();
  await expect(page.getByTestId("pa-gate-answer")).toBeVisible(); // the parent gate comes first
  await passGate(page);
  await press(page, '[data-testid="age-choice-ages-12-14"]');
  await expect(page.getByTestId("age-dialog")).toHaveCount(0);
  await expect(page.getByTestId("age-badge")).toHaveText(/12–14$/);
  expect((await stored(page)).ageBand).toBe("ages-12-14");
  await expect(page.locator(".journey-stop")).toHaveCount(8);
  await press(page, '[data-testid="age-badge"]');
  await press(page, '[data-testid="age-choice-ages-3-5"]'); // gate passed once per session
  await expect(page.locator(".journey-stop")).toHaveCount(5);
});

test("keyboard only: Tab to the islands, arrows move between them, Enter sails, Escape goes back", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "keyboard check on keyboard devices");
  await start(page, PLAYED);
  await page.goto("/map");
  await expect(page.locator("#ocean-title")).toBeFocused();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => !!(document.activeElement as HTMLElement | null)?.dataset.island)) break;
  }
  const first = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.island);
  expect(first).toBeTruthy();
  // arrows: right then left comes back
  await page.keyboard.press("ArrowRight");
  const second = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.island);
  expect(second).not.toBe(first);
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.island)).toBe(first);
  await page.getByTestId("path-card-cs").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("ocean-skip")).toBeFocused();
  await page.keyboard.press("Enter"); // Skip
  await expect(page.getByTestId("path-title")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByTestId("path-card-cs")).toBeFocused();
});

for (const [w, h] of VIEWPORTS) {
  test(`layout ${w}x${h}: every island on screen, no scroll, big targets, readable plaques; sail and island fit`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport sweep runs once (the four device projects run the tests above)");
    await page.setViewportSize({ width: w, height: h });
    await start(page, PLAYED);
    await page.goto("/map");
    await expect(page.getByTestId("path-picker")).toBeVisible();
    await page.waitForTimeout(400);
    const islands = await fitsScreen(page, "button.ocean-island");
    expect(islands).toHaveLength(12);
    for (const b of islands) expect(Math.min(b.w, b.h), `${b.id} ${b.w}x${b.h}`).toBeGreaterThanOrEqual(64);
    await fitsScreen(page, '[data-testid="age-badge"], [data-testid="view-islands"], [data-testid="map-grown-ups"], [data-testid="music-toggle"], [data-testid="sound-toggle"]');
    // plaques: on screen, the name is never cut off, and no two plaques or islands overlap
    const plaques = await page.locator(".ocean-plaque").evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect(), b = e.querySelector("b")!;
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, clipped: b.scrollWidth > b.clientWidth + 1, font: parseFloat(getComputedStyle(b).fontSize), name: b.textContent };
    }));
    for (const p of plaques) {
      expect(p.clipped, `${p.name} cut off`).toBe(false);
      expect(p.font, `${p.name} font`).toBeGreaterThanOrEqual(13);
      expect(p.l).toBeGreaterThanOrEqual(-1);
      expect(p.r).toBeLessThanOrEqual(w + 1);
    }
    for (let i = 0; i < plaques.length; i++) for (let j = i + 1; j < plaques.length; j++) {
      const a = plaques[i]!, b = plaques[j]!;
      expect(a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1, `${a.name} overlaps ${b.name}`).toBe(false);
    }
    await page.screenshot({ path: `${SHOTS}/ocean-${w}x${h}.png` });
    await press(page, '[data-testid="path-card-sci"]');
    await page.waitForTimeout(1_100);
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight + 1)).toBe(false);
    await page.screenshot({ path: `${SHOTS}/sail-${w}x${h}.png` });
    await expect(page.getByTestId("path-view")).toBeVisible({ timeout: 6_000 });
    await page.waitForTimeout(500);
    await fitsScreen(page, '[data-testid="island-back"], [data-testid="path-hear"], [data-testid="age-badge"], [data-testid="view-islands"]');
    await page.screenshot({ path: `${SHOTS}/island-${w}x${h}.png` });
  });
}

test("a landed island with several done stops: green ticks behind, PLAY on the current stop, rings ahead", async ({ page }, info) => {
  await start(page, {
    progress: { v: 1, stickers: [], roundsCompleted: 6, skills: {}, levels: { "rhyme-lanterns": 3 } },
    paths: { v: 1, cur: "english", at: "english", seen: ["english"], by: { english: { w: "rhyme-lanterns", easy: 0, hard: 0, n: 3, dn: null, warm: null } }, run: null, offered: null },
  });
  await page.goto("/path");
  await expect(page.getByTestId("path-view")).toBeVisible();
  await expect(page.locator(".journey-stop.done .journey-badge.done")).toHaveCount(2);
  await expect(page.locator(".journey-stop.here")).toHaveCount(1);
  await expect(page.getByTestId("journey-pin")).toBeVisible();
  // the pin never covers the stop itself (taps on the stop always reach it)
  const hit = await page.getByTestId("path-play").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  expect(hit).toBe(true);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/landed-${info.project.name}.png` });
});

