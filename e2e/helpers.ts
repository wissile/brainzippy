import { type Locator, type Page, expect } from "@playwright/test";

/** Seed local state before the app boots (e.g. muted for faster, quieter runs). Contains no personal data. */
/** A finished-onboarding profile (synthetic test data only). */
export const ONBOARDED = {
  monster: { body: "round", color: "purple", eyes: "three", mouth: "smile", arms: "wings", top: "horns" },
  monsterName: "Ziggy",
  kidName: "Testkid",
  step: "done",
  parentSignup: "skipped",
};

export async function seed(page: Page, state: Record<string, unknown> = {}, opts: { fresh?: boolean } = {}) {
  if (!opts.fresh && !("profile" in state)) state = { profile: ONBOARDED, ageBand: "ages-3-5", ...state };
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("bz.v1", JSON.stringify(s));
      sessionStorage.setItem("seeded", "1");
    }
  }, state);
}

/** Tap/click. `force` because breathing/drop-in animations never settle for Playwright's stability check. */
/**
 * Boards mark controls aria-disabled="true" for a moment while busy (feedback, animation) and ignore input then.
 * Wait briefly for the control to be ready, as a child would, so a slow CI machine doesn't press during that window.
 * A control that stays disabled is still pressed (some specs check that a disabled control does nothing).
 */
export async function whenReady(loc: Locator): Promise<void> {
  await expect(loc).not.toHaveAttribute("aria-disabled", "true", { timeout: 5_000 }).catch(() => undefined);
}

export async function press(page: Page, selector: string) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible" });
  await whenReady(loc);
  const touch = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  if (touch) await loc.tap({ force: true });
  else await loc.click({ force: true });
}

/** From the map/route into play: skip the game's story intro (or tap Start when resuming). */
export async function enterGame(page: Page) {
  // After a full page load the story may first ask for a tap to start sound ("<id>-begin"), then offer Skip.
  const begin = page.locator('[data-testid="story-begin"]');
  const story = page.locator('[data-testid="story-skip"], [data-testid="start-game"]').first();
  await begin.or(story).first().waitFor({ state: "visible", timeout: 20_000 });
  if (await begin.isVisible()) await begin.click({ force: true });
  await story.waitFor({ state: "visible", timeout: 20_000 });
  await story.click({ force: true });
}

/**
 * From the map screen, open a world the way a child can always find it: the Explore tab, then the world's card.
 * Today's trail is planned from every world (new worlds change it: a new 3–5 child now meets Gloop's Bubble Bath, not
 * Bobbo's Breakfast), so a given world may not be on it; the generic trail-stop flow is covered by daily/onboarding specs.
 */
export async function openFromMap(page: Page, id = "counting-adventure") {
  await press(page, '[data-testid="view-explore"]');
  await expect(page.getByTestId("explore")).toBeVisible();
  await press(page, `[data-testid="explore-${id}"]`);
}

/** Opens a world directly (today's trail is planned from every world, so a given stop may not be on it). */
export async function openGame(page: Page, id = "counting-adventure") {
  await page.goto(`/play/${id}`);
  await enterGame(page);
}

export const screen = (page: Page) => page.locator('[data-testid="game-screen"]');

export async function currentExercise(page: Page) {
  await expect(screen(page)).toHaveAttribute("data-phase", /counting|answering/);
  return (await screen(page).getAttribute("data-exercise"))!;
}

/** Solve the current exercise the way a child would: count what is on screen. */
export async function solve(page: Page, opts: { wrongFirst?: boolean } = {}) {
  const id = await currentExercise(page);
  if (id.includes("-make-")) {
    const target = Number((await page.getByTestId("prompt").innerText()).match(/\d+/)![0]);
    const extra = opts.wrongFirst ? 1 : 0;
    for (let i = 0; i < target + extra; i++) await press(page, '[data-testid="pile-object"]');
    await expect(page.getByTestId("basket-object")).toHaveCount(target + extra);
    if (opts.wrongFirst) {
      await press(page, '[data-testid="done"]');
      await expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 20_000 });
      await press(page, '[data-testid="basket-object"]');
    }
    await press(page, '[data-testid="done"]');
  } else {
    const n = await page.getByTestId("count-object").count();
    if (id.includes("-tap-")) {
      for (let i = 0; i < n; i++) await press(page, '[data-testid="count-object"][data-counted="false"]');
      await expect(screen(page)).toHaveAttribute("data-phase", "answering");
    }
    if (opts.wrongFirst) {
      const wrong = await page.locator(`[data-testid="choice"]:not([data-value="${n}"])`).first().getAttribute("data-value");
      await press(page, `[data-testid="choice"][data-value="${wrong}"]`);
      await expect(screen(page)).toHaveAttribute("data-phase", "answering", { timeout: 20_000 });
    }
    await press(page, `[data-testid="choice"][data-value="${n}"]`);
  }
  return id;
}

export async function waitForNext(page: Page, prevId: string) {
  await expect
    .poll(
      async () => {
        if ((await screen(page).count()) === 0) return "round-over";
        return screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null);
      },
      { timeout: 30_000 },
    )
    .not.toBe(prevId);
}

/** Play correctly until an exercise of the given interaction type is on screen. */
export async function advanceTo(page: Page, kind: "make" | "tap" | "choose") {
  for (let i = 0; i < 8; i++) {
    const id = await currentExercise(page);
    if (id.includes(`-${kind}-`)) return id;
    await solve(page);
    await waitForNext(page, id);
  }
  throw new Error(`no ${kind} exercise reached`);
}

export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("Failed to load resource") && errors.push(m.text()));
  return errors;
}

/** After a full page load into the app, the browser may still need one tap before sound; tap Start if it is shown. */
export async function beginIfAsked(page: Page) {
  const begin = page.getByTestId("onb-begin");
  const onb = page.locator('[data-testid="onboarding"]');
  // Either the story starts by itself (sound already allowed) or a Start button appears: handle both.
  await expect(begin.or(onb).first()).toBeVisible({ timeout: 15_000 });
  if (await begin.isVisible()) await begin.click({ force: true, timeout: 5_000 }).catch(() => undefined); // breathing animation never settles
}

/**
 * Where specs save review screenshots. Defaults to test-results/review/<name> (works on CI and any machine);
 * set BZ_REVIEW_DIR (e.g. /home/claude/review) to collect them elsewhere. Never hard-code a machine path.
 */
export function reviewDir(name: string): string {
  return `${process.env.BZ_REVIEW_DIR ?? "test-results/review"}/${name}`;
}

/**
 * From the ocean (home since D-049) to Monster Island's trail: tap Monster Island and skip the boat ride if one plays.
 * Does nothing when the trail is already showing (no journey visible: /map is the trail).
 */
export async function toToday(page: Page) {
  const home = page.getByTestId("ocean-home");
  await home.or(page.getByTestId("trail")).first().waitFor({ state: "visible", timeout: 20_000 });
  if (!(await home.isVisible())) return;
  await oceanSettled(page);
  await home.click({ force: true });
  await page.getByTestId("ocean-skip").click({ force: true, timeout: 1_500 }).catch(() => undefined);
  await expect(page.getByTestId("trail")).toBeVisible({ timeout: 8_000 });
}

/** Wait until the ocean's camera is still (the zoom-out after Back moves the islands for ~0.7 s). */
export async function oceanSettled(page: Page) {
  await page.waitForFunction(() => {
    const st = document.querySelector(".ocean-stage");
    return !!st && st.getAnimations().every((a) => a.playState !== "running");
  }, undefined, { timeout: 5_000 });
}
