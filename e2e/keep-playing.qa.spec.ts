import { type Page, expect, test } from "@playwright/test";
import { ONBOARDED, collectErrors, enterGame, press, reviewDir, solve, waitForNext } from "./helpers";

/**
 * Independent QA probe for "Keep playing" after the daily goal (D-052). Synthetic test data only.
 * Covers what e2e/daily.spec.ts does not: the 40-round ceiling, new-day reset, double press, entry from /map and
 * /play/<id>, a round left open when the bonus block ends, the ocean's home plaque during a bonus trail, focus after
 * waking, gate focus order / backdrop, console errors.
 */
const SHOTS = reviewDir("keep-playing-qa");
const DAY = "2026-11-18";
const NEXT = "2026-11-19";
const r = (i: number) => ({ w: i % 2 ? "glow-cave-hops" : "counting-adventure", l: 1, ft: 7, n: 8 });

async function start(page: Page, o: { rounds: number; limit?: number; keepPlaying?: boolean; bonus?: { d: string; f: number; n: number }; reduced?: boolean }) {
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  if (o.reduced) await page.emulateMedia({ reducedMotion: "reduce" });
  const state = {
    muted: true,
    profile: ONBOARDED,
    ageBand: "ages-3-5",
    dailyLimit: o.limit ?? 3,
    ...(o.keepPlaying === false ? { keepPlaying: false } : {}),
    progress: {
      v: 1, stickers: ["counting-champ"], roundsCompleted: o.rounds + 2, skills: {}, levels: { "counting-adventure": 2 },
      daily: {
        days: { "2026-11-17": [r(0)], [DAY]: Array.from({ length: o.rounds }, (_, i) => r(i)) },
        seen: { "counting-adventure": DAY }, skills: {}, learned: 2,
        ...(o.bonus ? { bonus: o.bonus } : {}),
      },
    },
  };
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("bz.v1", JSON.stringify(s));
      sessionStorage.setItem("seeded", "1");
    }
  }, state);
}

const daily = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1")!).progress.daily);

async function answerGate(page: Page) {
  const q = await page.locator('label[for="pa-gate-answer"]').innerText();
  const [a, b] = q.match(/(\d+) × (\d+)/)!.slice(1).map(Number);
  await page.getByTestId("pa-gate-answer").fill(String(a! * b!));
  await page.keyboard.press("Enter"); // form submit by keyboard
}

test.describe("keep playing QA probe", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop" && info.project.name !== "phone", "desktop + phone only"));

  test("ceiling: at 38 of 40 rounds (K=3) no button and no 'sunny button' cue; at 37 the button shows", async ({ page }) => {
    const errors = collectErrors(page);
    await start(page, { rounds: 38, bonus: { d: DAY, f: 35, n: 11 } });
    await page.goto("/today");
    await expect(page.getByTestId("end-of-day")).toBeVisible();
    await expect(page.getByTestId("come-back")).toBeVisible();
    await expect(page.getByTestId("keep-playing")).toHaveCount(0);
    await expect(page.getByTestId("live-caption")).toContainText("Sleep tight", { timeout: 40_000 });
    await page.waitForTimeout(4000);
    await expect(page.getByTestId("live-caption")).not.toContainText("sunny button");
    await page.screenshot({ path: `${SHOTS}/cap-no-button.png` });
    // /play/<id> is locked too
    await page.goto("/play/counting-adventure");
    await expect(page.getByTestId("end-of-day")).toBeVisible();
    await expect(page.getByTestId("keep-playing")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("ceiling: 37 rounds (K=3) still allows one more block, which ends exactly at 40", async ({ page }) => {
    await start(page, { rounds: 37, bonus: { d: DAY, f: 34, n: 10 } });
    await page.goto("/today");
    await press(page, '[data-testid="keep-playing"]');
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "true", { timeout: 10_000 });
    expect((await daily(page)).bonus).toEqual({ d: DAY, f: 37, n: 11 });
  });

  test("double press grants one block only", async ({ page }) => {
    await start(page, { rounds: 3 });
    await page.goto("/today");
    const keep = page.getByTestId("keep-playing");
    await expect(keep).toBeVisible();
    await keep.evaluate((el: HTMLElement) => { el.click(); el.click(); el.click(); });
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "true", { timeout: 10_000 });
    expect((await daily(page)).bonus).toEqual({ d: DAY, f: 3, n: 1 });
  });

  test("a new local day resets the bonus: normal trail, 'Today: 0 of 3', no badge", async ({ page }) => {
    const errors = collectErrors(page);
    await start(page, { rounds: 4, bonus: { d: DAY, f: 3, n: 1 } });
    await page.goto("/today");
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "true");
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-done", "1");
    await page.clock.setSystemTime(new Date(`${NEXT}T08:00:00`));
    await page.reload();
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "false");
    await expect(page.getByTestId("today-progress")).toHaveAccessibleName("Today: 0 of 3 games played");
    await expect(page.locator(".today-bonus")).toHaveCount(0);
    expect((await daily(page)).plan.f).toBeUndefined();
    expect(errors).toEqual([]);
  });

  test("rollover while the sleep scene is open: the next day shows the normal trail (no button)", async ({ page }) => {
    await start(page, { rounds: 3 });
    await page.goto("/today");
    await expect(page.getByTestId("keep-playing")).toBeVisible();
    await page.clock.setSystemTime(new Date(`${NEXT}T00:00:30`));
    await page.clock.runFor(61_000);
    await expect(page.getByTestId("end-of-day")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "false");
  });

  test("entry from /map (ocean) and from /play/<id> both land on the bonus trail", async ({ page }) => {
    await start(page, { rounds: 3 });
    await page.goto("/map");
    await press(page, '[data-testid="keep-playing"]');
    await expect(page).toHaveURL(/\/today$/, { timeout: 10_000 });
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "true");
    // finish the block synthetically, then /play/<id>
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("bz.v1")!);
      for (let i = 0; i < 3; i++) s.progress.daily.days["2026-11-18"].push({ w: "counting-adventure", l: 1, ft: 6, n: 8 });
      localStorage.setItem("bz.v1", JSON.stringify(s));
    });
    await page.goto("/play/glow-cave-hops");
    await expect(page.getByTestId("end-of-day")).toBeVisible();
    await press(page, '[data-testid="keep-playing"]');
    await expect(page).toHaveURL(/\/today$/, { timeout: 10_000 });
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-done", "0");
    expect((await daily(page)).bonus).toEqual({ d: DAY, f: 6, n: 2 });
  });

  test("the ocean's Monster Island plaque reflects the bonus trail (not '0 of 3' after 3 games)", async ({ page }) => {
    await start(page, { rounds: 3, bonus: { d: DAY, f: 3, n: 1 } });
    await page.goto("/map");
    const home = page.getByTestId("ocean-home");
    await expect(home).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-ocean-bonus.png` });
    const label = (await home.getAttribute("aria-label"))!;
    // DEFECT probe: during a bonus block the plaque reads "today's games, 0 of 3 played" with empty dots
    expect(label, "home plaque during a bonus trail").not.toMatch(/today's games, 0 of 3 played/);
  });

  test("a round already open when the bonus block fills up still finishes", async ({ page }) => {
    test.setTimeout(120_000);
    await start(page, { rounds: 5, bonus: { d: DAY, f: 3, n: 1 } }); // bonus 2 of 3
    await page.goto("/play/counting-adventure");
    await enterGame(page);
    for (let i = 0; i < 3; i++) {
      const id = await solve(page);
      await waitForNext(page, id);
    }
    // another tab finished the block meanwhile (synthetic)
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("bz.v1")!);
      s.progress.daily.days["2026-11-18"].push({ w: "glow-cave-hops", l: 1, ft: 6, n: 8 });
      localStorage.setItem("bz.v1", JSON.stringify(s));
    });
    for (let i = 3; i < 8; i++) {
      const id = await solve(page);
      await waitForNext(page, id);
    }
    await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
    await press(page, '[data-testid="outro-skip"]');
    await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("play-again")).toHaveCount(0);
    const days = (await daily(page)).days[DAY] as { w: string }[];
    test.info().annotations.push({ type: "stored-rounds", description: days.map((d) => d.w).join(",") });
    // the open round is recorded (counting-adventure last). Note: the synthetic "other tab" write is overwritten by the
    // app's in-memory state (pre-existing multi-tab behaviour, not D-052), so only the open round is asserted.
    expect(days.at(-1)!.w).toBe("counting-adventure");
    expect(days.length).toBeGreaterThanOrEqual(6);
  });

  test("keyboard: focus is not lost to <body> after pressing Keep playing; lands somewhere sensible on the trail", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop");
    await start(page, { rounds: 3 });
    await page.goto("/today");
    await page.getByTestId("keep-playing").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("eod-monster")).toHaveAttribute("data-state", "awake");
    const during = await page.evaluate(() => document.activeElement?.tagName + "|" + (document.activeElement?.getAttribute("data-testid") ?? ""));
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "true", { timeout: 10_000 });
    const after = await page.evaluate(() => document.activeElement?.tagName + "|" + (document.activeElement?.getAttribute("data-testid") ?? ""));
    test.info().annotations.push({ type: "focus", description: `during wake: ${during}; on trail: ${after}` });
    expect(during, "focus during the wake-up moment").not.toBe("BODY|");
  });

  test("gate: focus order, Shift+Tab wraps, backdrop click cancels, gate pass by Enter wakes the monster", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop");
    const errors = collectErrors(page);
    await start(page, { rounds: 3, keepPlaying: false });
    await page.goto("/today");
    await press(page, '[data-testid="keep-playing"]');
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAccessibleName("Grown-ups only");
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      order.push(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.testid ?? document.activeElement!.textContent!.trim()));
      await page.keyboard.press("Tab");
    }
    test.info().annotations.push({ type: "gate-order", description: order.join(" → ") });
    expect(order).toEqual(["pa-gate-answer", "pa-gate-ok", "Back to the games", "pa-gate-answer"]);
    await page.getByTestId("pa-gate-answer").focus();
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("button", { name: "Back to the games" })).toBeFocused();
    // the app behind is inert
    expect(await page.evaluate(() => document.getElementById("root")!.hasAttribute("inert"))).toBe(true);
    await page.mouse.click(5, 5);
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId("keep-playing")).toBeFocused();
    expect(await page.evaluate(() => document.getElementById("root")!.hasAttribute("inert"))).toBe(false);
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await answerGate(page);
    await expect(page.getByTestId("eod-monster")).toHaveAttribute("data-state", "awake");
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "true", { timeout: 10_000 });
    expect((await daily(page)).bonus.n).toBe(1);
    expect(errors).toEqual([]);
  });

  test("setting off: the grown-up gate is asked again for the second block (not remembered)", async ({ page }) => {
    await start(page, { rounds: 6, keepPlaying: false, bonus: { d: DAY, f: 3, n: 1 } });
    await page.goto("/today");
    await expect(page.getByTestId("keep-playing")).toHaveAttribute("data-needs-grown-up", "true");
    await page.getByTestId("keep-playing").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Back to the games" }).click();
    await expect(page.getByTestId("end-of-day")).toBeVisible();
    expect((await daily(page)).bonus).toEqual({ d: DAY, f: 3, n: 1 });
  });

  test("reduced motion: wake is instant, no Zzz, no animation; screenshots at 863x360", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop");
    await page.setViewportSize({ width: 863, height: 360 });
    await start(page, { rounds: 3, reduced: true });
    await page.goto("/today");
    await expect(page.getByTestId("eod-monster")).toHaveAttribute("data-state", "sleeping", { timeout: 10_000 });
    await expect(page.getByTestId("keep-playing")).toBeVisible(); // offered after the celebration (review fix), so time from here
    await page.screenshot({ path: `${SHOTS}/863x360-sleep-reduced.png` });
    const t0 = Date.now();
    await page.getByTestId("keep-playing").click();
    await expect(page.getByTestId("eod-monster")).toHaveAttribute("data-state", "awake");
    expect(Date.now() - t0).toBeLessThan(1000);
    const anims = await page.getByTestId("eod-monster").evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").map((a) => (a as CSSAnimation).animationName ?? "?"));
    test.info().annotations.push({ type: "running-animations", description: anims.join(",") || "none" });
    await page.screenshot({ path: `${SHOTS}/863x360-waking-reduced.png` });
    await expect(page.locator(".zzz, [data-testid='zzz']")).toHaveCount(0);
  });

  for (const vp of [{ width: 390, height: 844 }, { width: 915, height: 412 }, { width: 863, height: 360 }, { width: 1024, height: 1366 }, { width: 1280, height: 800 }]) {
    test(`screenshots at ${vp.width}x${vp.height}: waking moment, bonus trail, ocean`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop");
      const errors = collectErrors(page);
      await page.setViewportSize(vp);
      await start(page, { rounds: 3 });
      await page.goto("/today");
      await expect(page.getByTestId("eod-monster")).toHaveAttribute("data-state", "sleeping", { timeout: 10_000 });
      await page.getByTestId("keep-playing").click();
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      await page.screenshot({ path: `${SHOTS}/${vp.width}x${vp.height}-waking.png` });
      await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "true", { timeout: 10_000 });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${SHOTS}/${vp.width}x${vp.height}-bonus-trail.png` });
      await page.goto("/map");
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${SHOTS}/${vp.width}x${vp.height}-ocean-bonus.png` });
      expect(errors).toEqual([]);
    });
  }
});
