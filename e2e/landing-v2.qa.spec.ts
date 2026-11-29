import { type Browser, type Page, expect, test } from "@playwright/test";
import { collectErrors, seed } from "./helpers";

/**
 * Independent QA probe for the landing page v2 (qa-accessibility-reviewer). Measures and records; the asserts
 * capture defects found in review. Run: PW_PORT=4196 npx playwright test e2e/landing-v2.qa.spec.ts --project=desktop
 */
const SHOTS = process.env.BZ_QA_DIR ?? "test-results/qa";
const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844, touch: true },
  { name: "360x640", width: 360, height: 640, touch: true },
  { name: "375x667", width: 375, height: 667, touch: true },
  { name: "915x412", width: 915, height: 412, touch: true },
  { name: "863x360", width: 863, height: 360, touch: true },
  { name: "1024x1366", width: 1024, height: 1366, touch: true },
  { name: "1280x800", width: 1280, height: 800, touch: false },
  { name: "1440x900", width: 1440, height: 900, touch: false },
] as const;

test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "sweeps its own viewports"));

async function open(b: Browser, v: (typeof VIEWPORTS)[number], extra: Parameters<Browser["newContext"]>[0] = {}) {
  const ctx = await b.newContext({ viewport: { width: v.width, height: v.height }, hasTouch: v.touch, isMobile: v.touch && v.width < 1000, ...extra });
  const page = await ctx.newPage();
  return { ctx, page };
}

/** Painted hit area of each critter button: sample a grid over its box and keep points that hit that button. */
async function critterHitAreas(page: Page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>(".hero [data-critter]"))
      .filter((b) => b.offsetParent !== null)
      .map((b) => {
        const r = b.getBoundingClientRect();
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, hits = 0, n = 0;
        for (let x = r.left + 1; x < r.right; x += 2)
          for (let y = r.top + 1; y < r.bottom; y += 2) {
            n++;
            const el = document.elementFromPoint(x, y);
            if (el && el.closest("[data-critter]") === b) {
              hits++;
              minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
            }
          }
        return { id: b.dataset.critter!, box: [Math.round(r.width), Math.round(r.height)], hitW: Math.round(maxX - minX), hitH: Math.round(maxY - minY), hitFrac: +(hits / n).toFixed(2) };
      }),
  );
}

test.describe("landing v2 QA probe", () => {
  test("viewport sweep: overflow, first screen, targets, clipping, screenshots", async ({ browser }) => {
    const report: Record<string, unknown> = {};
    for (const v of VIEWPORTS) {
      const { ctx, page } = await open(browser, v);
      const errors = collectErrors(page);
      await page.goto("/", { waitUntil: "networkidle" });
      await page.waitForTimeout(900);
      const m = await page.evaluate(() => {
        const de = document.documentElement;
        const vis = (el: Element) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
        // anything interactive in the header/hero smaller than 44px
        const small = Array.from(document.querySelectorAll<HTMLElement>("header a, header button, .hero a, .hero button")).filter(vis).map((el) => {
          const r = el.getBoundingClientRect();
          return { el: el.getAttribute("aria-label") ?? el.textContent!.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) };
        }).filter((t) => t.w < 44 || t.h < 44);
        // text that is clipped (ellipsis/overflow) inside the hero
        const clipped = Array.from(document.querySelectorAll<HTMLElement>(".hero h1, .hero p, .hero a, .isle-name, .crew-say")).filter(vis).filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className || el.tagName);
        // hero text outside the viewport horizontally
        const offX = Array.from(document.querySelectorAll<HTMLElement>(".hero h1, .hero .lead, .hero-note, .crew-say, .play-hero")).filter(vis).filter((el) => { const r = el.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map((el) => el.className);
        const say = document.querySelector(".crew-say")!.getBoundingClientRect();
        const header = document.querySelector(".site-header")!.getBoundingClientRect();
        const play = document.querySelector('[data-testid="site-play"]')!.getBoundingClientRect();
        const h1 = document.querySelector(".hero h1")!.getBoundingClientRect();
        const stage = document.querySelector(".stage")!.getBoundingClientRect();
        const crewBoxes = Array.from(document.querySelectorAll<HTMLElement>(".hero [data-critter]")).filter(vis).map((b) => b.getBoundingClientRect());
        const sayOverCrew = crewBoxes.some((c) => !(say.right < c.left || say.left > c.right || say.bottom < c.top + c.height * 0.25 || say.top > c.bottom));
        return { sw: de.scrollWidth, iw: innerWidth, small, clipped, offX, play: [Math.round(play.top), Math.round(play.bottom), Math.round(play.height)], header: Math.round(header.height), h1Top: Math.round(h1.top), stage: [Math.round(stage.top), Math.round(stage.bottom), Math.round(stage.width)], say: [Math.round(say.left), Math.round(say.top), Math.round(say.right)], sayOverCrew };
      });
      const hits = await critterHitAreas(page);
      report[v.name] = { ...m, hits };
      await page.screenshot({ path: `${SHOTS}/${v.name}.png` });
      await page.screenshot({ path: `${SHOTS}/${v.name}-full.png`, fullPage: true });
      expect.soft(m.sw, `${v.name}: horizontal overflow`).toBeLessThanOrEqual(m.iw);
      expect.soft(m.play[1], `${v.name}: Play bottom within first screen`).toBeLessThanOrEqual(v.height);
      expect.soft(m.play[2], `${v.name}: Play ≥64`).toBeGreaterThanOrEqual(64);
      expect.soft(m.small, `${v.name}: targets <44px`).toEqual([]);
      expect.soft(m.clipped, `${v.name}: clipped text`).toEqual([]);
      expect.soft(m.offX, `${v.name}: off-screen text`).toEqual([]);
      for (const h of hits) expect.soft(Math.min(h.hitW, h.hitH), `${v.name}: ${h.id} painted hit area`).toBeGreaterThanOrEqual(44);
      expect.soft(errors, `${v.name}: console errors`).toEqual([]);
      await ctx.close();
    }
    console.log("SWEEP " + JSON.stringify(report, null, 1));
  });

  test("focus order, focus visibility and critter names", async ({ browser }) => {
    for (const v of [VIEWPORTS[0], VIEWPORTS[6]]) {
      const { ctx, page } = await open(browser, v, { hasTouch: false, isMobile: false });
      await page.goto("/");
      const seq: { name: string; ring: boolean; inView: boolean }[] = [];
      for (let i = 0; i < 22; i++) {
        await page.keyboard.press("Tab");
        seq.push(await page.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return { name: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40), ring: (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none", inView: r.bottom > 0 && r.top < innerHeight };
        }));
      }
      console.log(`FOCUS ${v.name} ` + JSON.stringify(seq));
      for (const s of seq) expect.soft(s.ring, `${v.name}: focus ring on ${s.name}`).toBe(true);
      await ctx.close();
    }
  });

  test("live region: repeated taps on the same critter, and initial announcement", async ({ page }) => {
    await page.goto("/");
    const bobbo = page.getByRole("button", { name: "Make Bobbo jump" });
    const texts: string[] = [];
    await page.evaluate(() => {
      (window as unknown as { __mut: number }).__mut = 0;
      new MutationObserver((l) => ((window as unknown as { __mut: number }).__mut += l.length)).observe(document.querySelector("[data-say]")!, { childList: true, characterData: true, subtree: true });
    });
    for (let i = 0; i < 5; i++) { await bobbo.focus(); await page.keyboard.press("Enter"); texts.push((await page.locator("[data-say]").textContent())!); }
    const muts = await page.evaluate(() => (window as unknown as { __mut: number }).__mut);
    console.log("LIVE " + JSON.stringify({ texts, muts, live: await page.locator("[data-say]").getAttribute("aria-live") }));
  });

  test("reduced motion: whole page still, nothing moves on hover/tap", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto("/", { waitUntil: "networkidle" });
    const all = async () => page.evaluate(() => document.getAnimations().map((a) => `${(a as CSSAnimation).animationName ?? "transition"}@${(a.effect as KeyframeEffect).target?.className?.toString?.() ?? ""}`));
    const idle = await all();
    await page.locator(".crew-bobbo").hover({ force: true });
    await page.getByTestId("site-play").hover();
    const hovered = await all();
    const playT = await page.getByTestId("site-play").evaluate((el) => getComputedStyle(el).transform);
    await page.screenshot({ path: `${SHOTS}/1280x800-reduced.png` });
    console.log("REDUCED " + JSON.stringify({ idle, hovered, playHoverTransform: playT }));
    expect.soft(idle).toEqual([]);
    expect.soft(hovered).toEqual([]);
    await ctx.close();
  });

  test("no external requests, no autoplay audio, no console errors", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__audio = 0;
      const A = window.AudioContext;
      if (A) window.AudioContext = class extends A { constructor(o?: AudioContextOptions) { super(o); w.__audio = (w.__audio as number) + 1; } } as typeof AudioContext;
      const p = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { w.__audio = (w.__audio as number) + 1; return p.call(this); };
    });
    const urls: string[] = [];
    page.on("request", (r) => urls.push(r.url()));
    await page.goto("/", { waitUntil: "networkidle" });
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Make Bobbo jump" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    const external = urls.filter((u) => !u.startsWith("http://localhost") && !u.startsWith("data:"));
    const audio = await page.evaluate(() => (window as unknown as { __audio: number }).__audio);
    console.log("NET " + JSON.stringify({ count: urls.length, urls: urls.map((u) => u.replace(/^http:\/\/localhost:\d+/, "")), external, audio }));
    expect(external).toEqual([]);
    expect(audio).toBe(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("returning child: hidden before first paint, replace() to /map; edge cases", async ({ page }) => {
    await seed(page, { muted: true });
    await page.addInitScript(() => {
      if (location.pathname !== "/") return;
      requestAnimationFrame(() => {
        sessionStorage.setItem("firstFrame", JSON.stringify({ cls: document.documentElement.className, vis: document.body ? getComputedStyle(document.body).visibility : "no-body" }));
      });
    });
    await page.goto("/");
    await expect(page).toHaveURL(/\/map$/);
    const ff = await page.evaluate(() => sessionStorage.getItem("firstFrame"));
    console.log("FIRSTFRAME " + ff);
    // the in-app way home: does the app link to "/"? (referrer /map keeps the landing)
    await page.goto("/?landing");
    const playHref = await page.getByTestId("site-play").getAttribute("href");
    const bottomHref = await page.getByTestId("site-play-bottom").getAttribute("href");
    // a reload of /?landing stays; a reload after arriving via internal link stays
    await page.reload();
    await expect(page.getByTestId("site-play")).toBeVisible();
    console.log("RETURNING " + JSON.stringify({ playHref, bottomHref }));
    if (ff) expect(JSON.parse(ff).vis).toBe("hidden");
  });

  test("crawler / JS off: full content, SEO head, headings, internal links resolve", async ({ browser, request }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const res = await page.goto("/");
    const html = await res!.text();
    const seo = await page.evaluate(() => {
      const hs = Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6")).map((h) => +h.tagName[1]!);
      const skips = hs.map((l, i) => (i && l > hs[i - 1]! + 1 ? `${hs[i - 1]}->${l}` : "")).filter(Boolean);
      const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => { try { const j = JSON.parse(s.textContent!); return [].concat(j["@graph"] ?? j).map((x: { "@type": string }) => x["@type"]).join(","); } catch { return "INVALID"; } });
      return {
        title: document.title, desc: document.querySelector('meta[name="description"]')?.getAttribute("content"),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"), h1: document.querySelectorAll("h1").length, skips, ld,
        robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? null,
        links: [...new Set(Array.from(document.querySelectorAll("a[href^='/']")).map((a) => a.getAttribute("href")!.split("#")[0]!))].filter(Boolean),
        text: document.body.innerText.length, bodyVisible: getComputedStyle(document.body).visibility,
        sections: Array.from(document.querySelectorAll("main h2")).map((h) => h.textContent),
      };
    });
    const bad: string[] = [];
    for (const l of seo.links) { const r = await request.get(l, { maxRedirects: 0 }); if (r.status() !== 200) bad.push(`${l} ${r.status()}`); }
    console.log("SEO " + JSON.stringify({ ...seo, links: seo.links.length, bad, htmlBytes: Buffer.byteLength(html) }));
    expect.soft(bad).toEqual([]);
    expect.soft(seo.skips).toEqual([]);
    expect(seo.h1).toBe(1);
    await ctx.close();
  });

  test("perf: throttled LCP/CLS, idle layout shifts, non-composited animations", async ({ browser }) => {
    for (const v of [VIEWPORTS[0], VIEWPORTS[6]]) {
      const { ctx, page } = await open(browser, v);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.addInitScript(() => {
        const w = window as unknown as { __lcp: number; __cls: number; __shifts: string[] };
        w.__lcp = 0; w.__cls = 0; w.__shifts = [];
        new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((l) => {
          for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] }[]) {
            if (e.hadRecentInput) continue;
            w.__cls += e.value;
            w.__shifts.push(`${e.value.toFixed(4)}:${(e.sources ?? []).map((s) => (s.node as Element | undefined)?.className?.toString?.() ?? s.node?.nodeName).join("|")}`);
          }
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto("/", { waitUntil: "load" });
      await page.waitForTimeout(6000);
      const r = await page.evaluate(() => {
        const w = window as unknown as { __lcp: number; __cls: number; __shifts: string[] };
        const OK = new Set(["transform", "opacity", "translate", "scale", "rotate", "offset", "computedOffset", "easing", "composite"]);
        const anims = document.getAnimations().map((a) => {
          const eff = a.effect as KeyframeEffect;
          const props = [...new Set(eff.getKeyframes().flatMap((k) => Object.keys(k)))].filter((p) => !OK.has(p));
          const t = eff.target as Element | null;
          return { name: (a as CSSAnimation).animationName, svgChild: !!t && t instanceof SVGElement && !(t instanceof SVGSVGElement), pseudo: eff.pseudoElement ?? "", props };
        });
        const heavy = [...new Set(anims.filter((a) => a.props.length).map((a) => `${a.name}${a.pseudo}:${a.props.join("+")}`))];
        const svgChildAnims = [...new Set(anims.filter((a) => a.svgChild).map((a) => a.name))];
        return { lcp: Math.round(w.__lcp), cls: +w.__cls.toFixed(4), shifts: w.__shifts, running: anims.length, heavy, svgChildAnims };
      });
      console.log(`PERF ${v.name} ` + JSON.stringify(r));
      expect.soft(r.cls, `${v.name} CLS`).toBeLessThan(0.1);
      await ctx.close();
    }
  });

  test("idle layout shifts come from the Play shine animating `left` (pseudo-element); CSP header carries the boot hash", async ({ page, request }) => {
    const csp = (await request.get("/")).headers()["content-security-policy"] ?? "";
    const idleShift = async (killShine: boolean) => {
      await page.goto("/", { waitUntil: "networkidle" });
      if (killShine) await page.addStyleTag({ content: ".play-hero::before { animation: none !important; }" });
      await page.waitForTimeout(1000);
      return page.evaluate(() => new Promise<number>((done) => {
        let sum = 0;
        new PerformanceObserver((l) => { for (const e of l.getEntries() as unknown as { value: number }[]) sum += e.value; }).observe({ type: "layout-shift" });
        setTimeout(() => done(+sum.toFixed(4)), 6000);
      }));
    };
    const withShine = await idleShift(false);
    const without = await idleShift(true);
    console.log("IDLESHIFT " + JSON.stringify({ withShine, without, cspHasHash: csp.includes("sha256-"), csp: csp.slice(0, 120) }));
    expect.soft(withShine, "no layout shifts while the page sits idle").toBe(0);
  });
});
