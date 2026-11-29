import { expect, test } from "@playwright/test";
import { enterGame, seed, beginIfAsked, toToday } from "./helpers";

/** Public, prerendered content pages (src/site). Run: PW_PORT=4182 npx playwright test e2e/site.spec.ts --project=desktop --project=phone */

async function sitemapPaths(request: import("@playwright/test").APIRequestContext): Promise<string[]> {
  const xml = await (await request.get("/sitemap.xml")).text();
  return [...xml.matchAll(/<loc>https:\/\/brainzippy\.com([^<]*)<\/loc>/g)].map((m) => m[1] || "/");
}

test.describe("public site", () => {
  test("landing page renders fully without JavaScript", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Story-based learning games for kids");
    const play = page.getByTestId("site-play");
    await expect(play).toBeVisible();
    await expect(play).toHaveAttribute("href", "/hello");
    // the big Play button is reachable without scrolling on the device's first screen
    const box = (await play.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    expect(box.height).toBeGreaterThanOrEqual(64);
    await expect(page.getByRole("heading", { name: "What is BrainZippy?" })).toBeVisible();
    // stand-alone links children may tap are at least 44px tall
    for (const link of [page.getByRole("link", { name: "For grown-ups" }), page.locator("main .chips a").first(), page.locator(".hero [data-critter]").first()]) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator("main a[href='/games/counting-adventure']").first()).toBeVisible();
    await ctx.close();
  });

  test("content pages load no app bundle (JS budget ≤ 30 KB)", async ({ page }) => {
    let jsBytes = 0;
    const scripts: string[] = [];
    page.on("response", async (r) => {
      if (r.request().resourceType() === "script") {
        scripts.push(r.url());
        jsBytes += (await r.body()).byteLength;
      }
    });
    for (const path of ["/", "/games/glow-cave-hops", "/guides/number-lines-for-kids"]) {
      jsBytes = 0;
      scripts.length = 0;
      await page.goto(path, { waitUntil: "networkidle" });
      expect(scripts, `${path} scripts`).toHaveLength(1);
      expect(scripts[0]).toMatch(/\/assets\/site-[0-9a-f]+\.js$/);
      expect(jsBytes).toBeLessThan(30 * 1024);
    }
  });

  test("Play on the landing page starts first-time onboarding", async ({ page }) => {
    await seed(page, { muted: true }, { fresh: true });
    await page.goto("/");
    await page.getByTestId("site-play").click();
    await expect(page).toHaveURL(/\/hello$/);
    // A full page load may need a fresh tap to unlock sound: the app either starts the story or shows a Start tap.
    await beginIfAsked(page);
    await expect(page.getByTestId("onboarding")).toBeVisible();
  });

  test("Play takes a returning player to Monster Island, and on into a game", async ({ page }) => {
    await seed(page, { muted: true });
    await page.goto("/?landing"); // without ?landing a returning child skips this page (e2e/landing.spec.ts)
    await expect(page.getByTestId("site-play")).toHaveAttribute("href", "/map");
    await page.getByTestId("site-play").click();
    await expect(page.getByTestId("map")).toBeVisible();
    await toToday(page); // /map is the ocean (D-049): sail home to Monster Island's trail
    // today's trail may visit a world twice (new + practice), so take the next glowing stop
    await page.locator('.trail-stop[data-state="next"] [data-testid^="stop-"]').first().click({ force: true });
    await enterGame(page);
    await expect(page.getByTestId("game-screen")).toBeVisible();
  });

  test("a game page's Play button opens that game", async ({ page }) => {
    await seed(page, { muted: true });
    await page.goto("/games/cookie-kitchen");
    await page.getByTestId("game-play").click();
    await expect(page).toHaveURL(/\/play\/cookie-kitchen$/);
    await expect(page.locator('[data-testid="story"], [data-testid="game-screen"]').first()).toBeVisible();
  });

  test("app routes still get the SPA shell (noindex) and /landing redirects", async ({ request }) => {
    for (const path of ["/hello", "/map", "/play/glow-cave-hops", "/grown-ups"]) {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      const html = await res.text();
      expect(html).toContain('<div id="root">');
      expect(html).toContain('name="robots" content="noindex"');
    }
    const r = await request.get("/landing", { maxRedirects: 0 });
    expect(r.status()).toBe(301);
    expect(r.headers()["location"]).toMatch(/\/$/);
  });

  test("old /subjects/* URLs redirect permanently to /libraries/*", async ({ request }) => {
    for (const id of ["math", "english"]) {
      const r = await request.get(`/subjects/${id}`, { maxRedirects: 0 });
      expect(r.status(), id).toBe(301);
      expect(r.headers()["location"]).toMatch(new RegExp(`/libraries/${id}$`));
      const page = await request.get(`/libraries/${id}`);
      expect(page.status()).toBe(200);
      expect(await page.text()).toContain(`<link rel="canonical" href="https://brainzippy.com/libraries/${id}"`);
    }
  });

  test("llms.txt is generated at build time and lists every game page in the sitemap", async ({ request }) => {
    const res = await request.get("/llms.txt");
    expect(res.status()).toBe(200);
    const llms = await res.text();
    expect(llms.startsWith("# BrainZippy\n")).toBe(true);
    // the local build uses wrangler.jsonc's top level (production flags, D-030): early access, no price yet
    expect(llms).toContain("Free while we're in early access");
    expect(llms).toContain("- Contact: hello@brainzippy.com");
    expect(llms).not.toContain("$6.99");
    const games = (await sitemapPaths(request)).filter((p) => p.startsWith("/games/"));
    expect(games.length).toBeGreaterThan(0);
    for (const g of games) expect(llms, g).toContain(`https://brainzippy.com${g})`);
    expect(llms).toContain("https://brainzippy.com/libraries/math)");
    // one "### <library>" section per published library page, no more (coming-soon libraries are never listed)
    const libs = (await sitemapPaths(request)).filter((p) => p.startsWith("/libraries/"));
    for (const l of libs) expect(llms, l).toContain(`https://brainzippy.com${l})`);
    expect(llms.match(/^### /gm)?.length ?? 0).toBe(libs.length);
  });

  test("library and age pages list their games with working Play links", async ({ page, request }) => {
    const all = await sitemapPaths(request);
    expect(all.some((p) => p.startsWith("/subjects/"))).toBe(false);
    const hubs = all.filter((p) => p.startsWith("/libraries/") || p.startsWith("/ages/"));
    expect(hubs).toContain("/libraries/english");
    expect(hubs).toContain("/libraries/math");
    // every library page is reachable from the games hub (which lists live libraries only)
    await page.goto("/games");
    const linked = await page.locator('main a[href^="/libraries/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect([...new Set(linked)].sort()).toEqual(hubs.filter((p) => p.startsWith("/libraries/")).sort());
    for (const path of hubs) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const plays = page.locator("main .game-card a.play");
      expect(await plays.count(), `${path} lists games`).toBeGreaterThan(0);
      for (const href of await plays.evaluateAll((as) => as.map((a) => a.getAttribute("href")))) expect(href).toMatch(/^\/play\/[a-z0-9-]+$/);
    }
  });

  test("the early-access privacy notice is published and linked from the footer", async ({ page, request }, info) => {
    expect(await sitemapPaths(request)).toContain("/privacy");
    await page.goto("/faq");
    await page.getByTestId("footer-privacy").click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.locator("h1")).toHaveText("Privacy notice");
    await expect(page.getByTestId("privacy-label")).toHaveText("Early-access privacy notice. A full policy will be published before accounts or payments are switched on.");
    await expect(page.getByTestId("privacy-child-email")).toContainText("we reply to a grown-up");
    // a local build has production's flags (wrangler.jsonc top level): guest-only wording, nothing about features that are off
    await expect(page.getByTestId("privacy-short")).toContainText("No accounts and no email.");
    expect(await page.locator("main").innerText()).not.toMatch(/reminder|being tested/i);
    await page.screenshot({ path: info.outputPath("privacy.png"), fullPage: true });
  });

  test("no content page overflows at 390×844", async ({ browser, request }) => {
    const paths = await sitemapPaths(request);
    expect(paths.length).toBeGreaterThan(15);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    for (const path of paths) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(sw, `${path} overflows horizontally`).toBeLessThanOrEqual(iw);
    }
    await ctx.close();
  });
});
