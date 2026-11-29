import { type Browser, type Page, expect, test } from "@playwright/test";
import { collectErrors, reviewDir, seed } from "./helpers";

/**
 * The landing page at "/" (src/site/pages/landing.tsx, hero.tsx, landing.css, client.js, boot.ts).
 * Run: PW_PORT=4192 npx playwright test e2e/landing.spec.ts
 */

const VIEWPORTS = [
  { name: "phone", width: 390, height: 844, touch: true },
  { name: "small-phone", width: 375, height: 667, touch: true },
  { name: "smallest-phone", width: 360, height: 640, touch: true },
  { name: "phone-landscape", width: 915, height: 412, touch: true },
  { name: "short-landscape", width: 863, height: 360, touch: true },
  { name: "tablet", width: 1024, height: 1366, touch: true },
  { name: "desktop", width: 1280, height: 800, touch: false },
] as const;

const heroAnimations = (page: Page) => page.evaluate(() => document.querySelector(".hero")!.getAnimations({ subtree: true }).map((a) => (a as CSSAnimation).animationName ?? "transition"));
const pageAnimations = (page: Page) => page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName ?? "transition"));

/** Hit extents of each visible critter button: sample its box and keep the points that land on that button. */
const critterHits = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>(".hero [data-critter]"))
      .filter((b) => b.offsetParent !== null)
      .map((b) => {
        const r = b.getBoundingClientRect();
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let x = r.left + 1; x < r.right; x += 3)
          for (let y = r.top + 1; y < r.bottom; y += 3)
            if (document.elementFromPoint(x, y)?.closest("[data-critter]") === b) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        return { id: b.dataset.critter!, w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
      }),
  );

test.describe("landing page", () => {
  test("the hero is alive: the crew bob and blink, the sea moves, Play breathes, and no errors", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/");
    await expect(page.getByTestId("site-play")).toBeVisible();
    await expect(page.locator(".hero [data-critter]").first()).toBeVisible();
    const names = await heroAnimations(page);
    for (const n of ["site-bob", "site-blink", "site-waves", "site-halo", "site-disc", "site-isle", "site-rock"]) expect(names, n).toContain(n);
    // Play is a link into the app; the grown-ups link stays on this page
    await expect(page.getByTestId("site-play")).toHaveAttribute("href", "/hello");
    await expect(page.getByTestId("site-play")).toHaveAccessibleName(/^Play now/);
    // it glows but never moves while idle: a steady target (an actionability check, no navigation)
    await page.getByTestId("site-play").click({ trial: true, timeout: 5_000 });
    await page.getByRole("link", { name: "For grown-ups" }).click();
    await expect(page).toHaveURL(/#grown-ups$/);
    await expect(page.getByRole("heading", { name: "What is BrainZippy?" })).toBeInViewport();
    expect(errors).toEqual([]);
  });

  test("tapping a critter makes it jump and talk, by touch, mouse or keyboard", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/");
    const say = page.locator("[data-say]");
    await expect(say).toHaveText("Let's play!");
    // count sparkles as they are added (they only live for 0.8 s, too short to poll for on a slow device)
    await page.evaluate(() => {
      const w = window as unknown as { __sparks: number };
      w.__sparks = 0;
      new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => (n as Element).classList?.contains("spark") && w.__sparks++))).observe(document.querySelector(".hero")!, { childList: true });
    });
    // a tap anywhere on the critter's button (force: the crew bob forever, so they are never "stable")
    const zuzu = page.locator(".crew-zuzu");
    await zuzu.click({ force: true });
    await expect(say).toHaveText("Wheee!");
    await expect(zuzu).toHaveClass(/is-jump/);
    expect(await page.evaluate(() => (window as unknown as { __sparks: number }).__sparks)).toBeGreaterThan(0);
    await expect(zuzu).not.toHaveClass(/is-jump/, { timeout: 3_000 });
    const bobbo = page.getByRole("button", { name: "Make Bobbo jump" });
    await bobbo.focus();
    await page.keyboard.press("Enter");
    await expect(say).toHaveText("One, two, jump!");
    await expect(page.locator(".crew-bobbo")).toHaveClass(/is-jump/);
    await expect(page).toHaveURL(/\/$/); // the toy never navigates
    expect(errors).toEqual([]);
  });

  test("reduced motion: the hero is still (no animation, no parallax, no sparkles) and the toy still answers", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const errors = collectErrors(page);
    await page.goto("/");
    await expect(page.getByTestId("site-play")).toBeVisible();
    expect(await pageAnimations(page)).toEqual([]);
    await page.mouse.move(100, 200);
    await page.mouse.move(900, 500, { steps: 5 });
    expect(await page.locator(".hero").evaluate((el) => (el as HTMLElement).style.getPropertyValue("--mx"))).toBe("");
    await page.getByRole("button", { name: "Make Bobbo jump" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-say]")).toHaveText("One, two, jump!");
    await expect(page.locator(".crew-bobbo")).not.toHaveClass(/is-jump/);
    await expect(page.locator(".hero .spark")).toHaveCount(0);
    await page.locator(".crew-gloop").hover();
    expect(await pageAnimations(page)).toEqual([]);
    await page.screenshot({ path: reviewDir("landing-v2/desktop-reduced-motion.png") });
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("the sea islands lead to their journeys; animation pauses when the hero is off screen", async ({ page }) => {
    await page.goto("/");
    const links = page.locator(".hero .isle-link");
    expect(await links.count()).toBeGreaterThanOrEqual(3);
    const first = links.first();
    const href = (await first.getAttribute("href"))!;
    await first.click({ force: true });
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.locator(href)).toBeInViewport();
    await expect(page.locator(".hero")).toHaveClass(/is-off/);
    expect(await page.locator(".crew-bob").first().evaluate((el) => getComputedStyle(el).animationPlayState)).toBe("paused");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.locator(".hero")).not.toHaveClass(/is-off/);
  });

  test("a returning child goes straight to the map; ?landing and our own links keep the landing page", async ({ page }) => {
    const errors = collectErrors(page);
    const landed: string[] = [];
    page.on("framenavigated", (f) => f === page.mainFrame() && landed.push(new URL(f.url()).pathname));
    await seed(page, { muted: true });
    await page.goto("/");
    await expect(page).toHaveURL(/\/map$/);
    await expect(page.getByTestId("map")).toBeVisible();
    // replace(), not push: Back doesn't bounce the child through the landing page again
    expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(2);
    // a grown-up's way back
    await page.goto("/?landing");
    await expect(page.getByTestId("site-play")).toBeVisible();
    await expect(page.getByTestId("site-play")).toHaveAttribute("href", "/map");
    // from another BrainZippy page, the logo leads to the landing page (same-origin referrer)
    await page.goto("/for-parents");
    await page.getByRole("link", { name: "BrainZippy home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("site-play")).toBeVisible();
    await expect(page.locator("body")).toBeVisible();
    expect(landed).toContain("/map");
    expect(errors, "no CSP or script errors").toEqual([]);
  });

  test("first visits and crawlers (no storage) get the landing page", async ({ browser }) => {
    for (const js of [true, false]) {
      const ctx = await browser.newContext({ javaScriptEnabled: js });
      const page = await ctx.newPage();
      await page.goto("/");
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Story-based learning games for kids");
      await expect(page.locator("body")).toBeVisible();
      await ctx.close();
    }
  });

  test("no overflow, Play on the first screen and big crew targets at every viewport (screenshots)", async ({ browser }, info) => {
    test.skip(info.project.name !== "desktop", "sweeps every viewport itself");
    const shoot = async (b: Browser, v: (typeof VIEWPORTS)[number]) => {
      const ctx = await b.newContext({ viewport: { width: v.width, height: v.height }, hasTouch: v.touch, isMobile: v.touch && v.width < 1000 });
      const page = await ctx.newPage();
      const errors = collectErrors(page);
      await page.goto("/", { waitUntil: "networkidle" });
      const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(sw, `${v.name} overflows`).toBeLessThanOrEqual(iw);
      const play = (await page.getByTestId("site-play").boundingBox())!;
      expect(play.y + play.height, `${v.name}: Play on the first screen`).toBeLessThanOrEqual(v.height);
      expect(play.height).toBeGreaterThanOrEqual(64);
      // the area that really takes taps (not just the button's box) is large for every visible critter
      for (const h of await critterHits(page)) expect(Math.min(h.w, h.h), `${v.name}: ${h.id} hit area`).toBeGreaterThanOrEqual(48);
      // the bottom Play button stays on one line
      const bottom = (await page.getByTestId("site-play-bottom").boundingBox())!;
      expect(bottom.height, `${v.name}: bottom Play on one line`).toBeLessThan(90);
      await page.waitForTimeout(600); // the speech bubble pops in
      await page.screenshot({ path: reviewDir(`landing-v2/${v.name}.png`) });
      await page.screenshot({ path: reviewDir(`landing-v2/${v.name}-full.png`), fullPage: true });
      expect(errors).toEqual([]);
      await ctx.close();
    };
    for (const v of VIEWPORTS) await shoot(browser, v);
  });
});
