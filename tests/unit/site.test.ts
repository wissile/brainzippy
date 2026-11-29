// @vitest-environment jsdom
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANDING_FILE, REDIRECT_RULES, SITE_CSS, renderSite } from "../../src/site/build";
import { allWorlds, isPlayable, registry } from "../../src/content";
import { AGES_NOW, GAMES, LIBRARIES_NOW, overlapYears } from "../../src/site/catalog";
import { AGE_BANDS, SKILLS, SUBJECTS } from "../../src/site/content/curriculum";
import { FAQ } from "../../src/site/content/faq";
import { GAME_COPY } from "../../src/site/content/games";
import { GUIDES } from "../../src/site/content/guides";
import { REFERENCES } from "../../src/site/content/references";
import { SITE } from "../../src/site/entity";
import { isAppRoute } from "../../src/site/routes";
import { isCritterId } from "../../src/site/components";
import { BOOT_JS } from "../../src/site/boot";
import { JOURNEYS } from "../../src/site/journeys";

const root = join(__dirname, "../..");
const ASSETS = { css: SITE_CSS, js: "/assets/site-test.js", preloadFont: "/assets/font-test.woff2" };
const { pages, sitemap, llms } = renderSite(ASSETS);
const docs = pages.map((p) => ({ ...p, doc: new DOMParser().parseFromString(p.html, "text/html") }));
const paths = new Set(pages.map((p) => p.path));
const publicFile = (url: string) => existsSync(join(root, "public", url));

describe("prerendered public pages", () => {
  // Data-driven: the expected page set is derived from the catalog, guides and editorial content, so adding a
  // world (or its copy) never breaks these assertions; only a missing or extra page does.
  // Default build = production flags (billing off, D-030): no /pricing page. The billing-on page set is checked in
  // tests/unit/launch-flags.test.ts.
  const CORE = ["/", "/how-it-works", "/research", "/for-parents", "/for-teachers", "/faq", "/about", "/privacy", "/games", "/guides"];
  // library pages: live libraries with published games and editorial copy (D-029)
  const expectedSubjects = LIBRARIES_NOW.filter((l) => SUBJECTS.some((s) => s.slug === l.id)).map((l) => `/libraries/${l.id}`);
  const expectedAges = AGE_BANDS.filter((b) => GAMES.some((g) => overlapYears(g.ages, b) >= 2)).map((b) => `/ages/${b.slug}`);

  it("builds exactly the page set the data calls for", () => {
    const expected = [...CORE, ...GAMES.map((g) => `/games/${g.id}`), ...expectedSubjects, ...expectedAges, ...GUIDES.map((g) => `/guides/${g.slug}`)];
    expect(paths.size).toBe(pages.length);
    expect([...paths].sort()).toEqual([...new Set(expected)].sort());
    expect(GUIDES.length).toBeGreaterThanOrEqual(6);
    expect(pages.find((p) => p.path === "/")?.file).toBe(LANDING_FILE);
  });

  it("publishes a world only once its editorial copy exists, and every copy matches its world", () => {
    for (const w of allWorlds()) expect(GAMES.some((g) => g.id === w.id), w.id).toBe(w.id in GAME_COPY && isPlayable(w));
    for (const g of GAMES) {
      const c = GAME_COPY[g.id]!;
      expect(c.id).toBe(g.id);
      expect(c.subject, `${g.id} subject`).toBe(g.subject);
      expect(c.levelNames, `${g.id} needs one level name per real level`).toHaveLength(g.levelCount);
      expect(g.levels.map((l) => l.difficulty)).toEqual(Array.from({ length: g.levelCount }, (_, i) => i + 1));
      expect(c.title, `${g.id} title names the game and its ages`).toContain(`${g.ages[0]}–${g.ages[1]}`);
      expect(c.misconceptions.length, `${g.id} misconceptions`).toBeGreaterThanOrEqual(2);
      expect(c.tips.length).toBeGreaterThanOrEqual(3);
      for (const k of c.why.refs) expect(REFERENCES[k], `${g.id} cites ${k}`).toBeTruthy();
      for (const slug of c.guides) expect(GUIDES.some((x) => x.slug === slug), `${g.id} links guide ${slug}`).toBe(true);
      for (const id of g.skillIds) expect(SKILLS[id], `site skill entry for ${id}`).toBeTruthy();
      expect(publicFile(`/og/shots/${g.id}.jpg`), `screenshot for ${g.id}`).toBe(true);
      expect(publicFile(`/og/games/${g.id}.png`), `OG card for ${g.id}`).toBe(true);
    }
  });

  it("only creates subject and age pages that have games and editorial content (no thin pages)", () => {
    const agePages = pages.filter((p) => p.path.startsWith("/ages/"));
    expect(agePages.length).toBeGreaterThan(0);
    for (const p of agePages) {
      const band = AGE_BANDS.find((b) => `/ages/${b.slug}` === p.path);
      expect(band, `${p.path} has editorial content`).toBeTruthy();
      expect(GAMES.some((g) => overlapYears(g.ages, band!) >= 2)).toBe(true);
    }
    for (const p of pages.filter((x) => x.path.startsWith("/libraries/") || x.path.startsWith("/ages/"))) {
      const d = docs.find((x) => x.path === p.path)!.doc;
      const words = (d.querySelector("main")?.textContent ?? "").split(/\s+/).length;
      expect(words, `${p.path} is thin`).toBeGreaterThan(300);
      expect(d.querySelectorAll("main .game-card").length, `${p.path} lists its games`).toBeGreaterThan(0);
    }
  });

  it.each(docs.map((d) => [d.path, d] as const))("%s has unique title, description, canonical and one h1", (path, { doc }) => {
    const title = doc.querySelector("title")?.textContent ?? "";
    const desc = doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
    expect(title.length).toBeGreaterThan(10);
    expect(title.length).toBeLessThanOrEqual(90);
    expect(desc.length).toBeGreaterThanOrEqual(70);
    expect(desc.length).toBeLessThanOrEqual(170);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(path === "/" ? "https://brainzippy.com/" : `https://brainzippy.com${path}`);
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
    expect(doc.documentElement.getAttribute("lang")).toBe("en");
    for (const prop of ["og:title", "og:description", "og:url", "og:image", "og:type"]) expect(doc.querySelector(`meta[property="${prop}"]`)?.getAttribute("content")).toBeTruthy();
    expect(doc.querySelector('meta[name="twitter:card"]')?.getAttribute("content")).toBe("summary_large_image");
    const og = doc.querySelector('meta[property="og:image"]')!.getAttribute("content")!;
    expect(publicFile(og.replace(SITE.origin, ""))).toBe(true);
  });

  it("home and games hub describe today's ages and subjects from the catalog", () => {
    for (const path of ["/", "/games"]) {
      const d = docs.find((x) => x.path === path)!.doc;
      const text = `${d.title} ${d.querySelector('meta[name="description"]')!.getAttribute("content")}`;
      expect(text, path).toContain(`${AGES_NOW.min}–${AGES_NOW.max}`);
      expect(text, path).toContain(SITE.subjectsShort);
    }
  });

  it("stand-alone links on the landing page and game cards are 44px tap targets", () => {
    const home = docs.find((d) => d.path === "/")!.doc;
    expect(home.querySelector('.hero-note a[href="#grown-ups"]')?.classList.contains("tap-link")).toBe(true);
    for (const a of home.querySelectorAll(".game-card .card-actions a.text-link")) expect(a.classList.contains("tap-link")).toBe(true);
    expect(readFileSync(join(root, "src/site/site.css"), "utf8")).toMatch(/\.tap-link\s*\{[^}]*min-height:\s*44px/);
  });

  it("titles and descriptions are unique across the site", () => {
    const titles = docs.map((d) => d.doc.title);
    const descs = docs.map((d) => d.doc.querySelector('meta[name="description"]')!.getAttribute("content"));
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descs).size).toBe(descs.length);
  });

  it.each(docs.map((d) => [d.path, d] as const))("%s has valid JSON-LD and breadcrumbs", (path, { doc }) => {
    const blocks = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? ""));
    for (const b of blocks) {
      expect(b["@context"]).toBe("https://schema.org");
      expect(typeof b["@type"]).toBe("string");
    }
    const types = blocks.map((b) => b["@type"]);
    if (path === "/") {
      expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite"]));
      expect(types).not.toContain("BreadcrumbList");
    } else {
      expect(types).not.toContain("Organization");
      const bc = blocks.find((b) => b["@type"] === "BreadcrumbList");
      expect(bc).toBeTruthy();
      expect(bc.itemListElement.at(-1).item).toBe(`https://brainzippy.com${path}`);
      expect(doc.querySelector('nav[aria-label="Breadcrumb"] [aria-current="page"]')).not.toBeNull();
    }
    if (path.startsWith("/guides/")) {
      const art = blocks.find((b) => b["@type"] === "Article");
      expect(art.headline).toBe(doc.querySelector("h1")!.textContent);
      expect(art.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("FAQPage JSON-LD matches the visible questions and answers", () => {
    const faq = docs.find((d) => d.path === "/faq")!.doc;
    const ld = [...faq.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!)).find((b) => b["@type"] === "FAQPage");
    const visibleQ = [...faq.querySelectorAll(".faq-item h3")].map((h) => h.textContent);
    expect(ld.mainEntity.map((q: { name: string }) => q.name)).toEqual(visibleQ);
    expect(visibleQ).toHaveLength(FAQ.flatMap((g) => g.items).length);
    const body = faq.body.textContent ?? "";
    for (const q of ld.mainEntity) expect(body).toContain(q.acceptedAnswer.text);
  });

  it.each(docs.map((d) => [d.path, d] as const))("%s has a sane heading outline", (_path, { doc }) => {
    let prev = 0;
    for (const h of doc.querySelectorAll("main h1, main h2, main h3, main h4")) {
      const level = Number(h.tagName[1]);
      expect(level - prev, `heading "${h.textContent}" skips a level`).toBeLessThanOrEqual(1);
      prev = level;
    }
  });

  it.each(docs.map((d) => [d.path, d] as const))("%s links only to real pages, app routes or files", (_path, { doc }) => {
    const ids = new Set([...doc.querySelectorAll("[id]")].map((e) => e.id));
    for (const a of doc.querySelectorAll("a[href]")) {
      const href = a.getAttribute("href")!;
      if (href.startsWith("#")) {
        expect(ids.has(href.slice(1)), `missing anchor ${href}`).toBe(true);
      } else if (href.startsWith("/")) {
        const p = href.split("#")[0]!.split("?")[0]!;
        expect(paths.has(p) || isAppRoute(p) || publicFile(p), `broken internal link ${href}`).toBe(true);
      } else if (href.startsWith("mailto:")) {
        expect(href, "the only email link is the public contact address").toBe(`mailto:${SITE.email}`);
      } else {
        expect(href).toMatch(/^https:\/\//);
      }
    }
    for (const img of doc.querySelectorAll("img")) {
      expect(img.getAttribute("alt")).toBeTruthy();
      expect(img.getAttribute("width")).toBeTruthy();
      expect(img.getAttribute("height")).toBeTruthy();
      expect(publicFile(img.getAttribute("src")!), `missing image ${img.getAttribute("src")}`).toBe(true);
    }
  });

  it("ships one small external script per content page (plus the hashed boot script on /) and a Play link to the game", () => {
    for (const { path, doc } of docs) {
      const scripts = [...doc.querySelectorAll("script")].filter((s) => s.getAttribute("type") !== "application/ld+json");
      const external = scripts.filter((s) => s.hasAttribute("src"));
      const inline = scripts.filter((s) => !s.hasAttribute("src"));
      expect(external).toHaveLength(1);
      expect(external[0]!.getAttribute("src")).toBe(ASSETS.js);
      // the only inline script is the returning-child redirect, first in <head> on the landing page
      expect(inline.map((s) => s.textContent), path).toEqual(path === "/" ? [BOOT_JS] : []);
      // before any stylesheet, so a returning child is on the way to /map before anything paints
      if (path === "/") expect(inline[0]!.compareDocumentPosition(doc.querySelector("style")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(doc.querySelector("a[data-play]")?.getAttribute("href")).toBe("/hello");
    }
    const home = docs.find((d) => d.path === "/")!.doc;
    expect(home.querySelector('[data-testid="site-play"]')?.getAttribute("href")).toBe("/hello");
    // site.js: Play link rewrite + the landing hero's tap toy and parallax (e2e budget for all page JS: 30 KB)
    expect(Buffer.byteLength(readFileSync(join(root, "src/site/client.js")))).toBeLessThan(4096);
  });

  it("the CSP allows the landing page's inline boot script by its exact hash", () => {
    const hash = `'sha256-${createHash("sha256").update(BOOT_JS).digest("base64")}'`;
    const csp = readFileSync(join(root, "public/_headers"), "utf8").match(/Content-Security-Policy: (.*)/)![1]!;
    const scriptSrc = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src "))!;
    expect(scriptSrc, `public/_headers script-src must list ${hash} (src/site/boot.ts changed?)`).toBe(`script-src 'self' ${hash}`);
    expect(csp).not.toContain("unsafe-inline' 'unsafe-eval");
    expect(scriptSrc).not.toContain("unsafe-inline");
  });

  it("the landing page's own styles are inlined on / only", () => {
    for (const { path, doc } of docs) {
      const css = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("");
      expect(css.includes(".crew-say"), path).toBe(path === "/");
    }
  });

  it("the landing hero's crew are real buttons, the scenery is hidden from assistive tech, and every journey and game is linked", () => {
    const home = docs.find((d) => d.path === "/")!.doc;
    const crew = [...home.querySelectorAll(".hero [data-critter]")];
    expect(crew.length).toBeGreaterThanOrEqual(4);
    for (const b of crew) {
      expect(b.tagName).toBe("BUTTON");
      expect(b.getAttribute("type")).toBe("button");
      expect(b.getAttribute("aria-label")).toMatch(/^Make \w+ jump$/);
    }
    for (const el of home.querySelectorAll(".hero-sky, .wave, .mboat, .isle-soon")) expect(el.getAttribute("aria-hidden")).toBe("true");
    // each live journey island on the sea links to its card below
    const isles = [...home.querySelectorAll<HTMLAnchorElement>(".hero .isle-link")];
    expect(isles.map((a) => a.getAttribute("href"))).toEqual(JOURNEYS.map((j) => `#journey-${j.lib.id}`));
    for (const a of isles) expect(a.getAttribute("aria-label")).toMatch(/ journey$/);
    expect(home.querySelector('.hero-note a[href="#grown-ups"]')?.textContent).toBe("For grown-ups");
    for (const j of JOURNEYS) expect(home.querySelector(`main .journey a[href="/libraries/${j.lib.id}"]`), j.lib.id).not.toBeNull();
    for (const g of GAMES) expect(home.querySelector(`main a[href="/games/${g.id}"]`), g.id).not.toBeNull();
    expect(home.body.textContent).not.toMatch(/\$\d/); // no prices on the child-facing page
  });

  it("game pages link to the real play route", () => {
    for (const g of GAMES) {
      const d = docs.find((x) => x.path === `/games/${g.id}`)!.doc;
      expect(d.querySelector('[data-testid="game-play"]')?.getAttribute("href")).toBe(`/play/${g.id}`);
    }
  });
});

describe("content quality", () => {
  // Efficacy claims must not be made without evidence (docs/CONTENT_QUALITY.md). Negated or
  // question sentences ("not proven", "Is it proven?") are allowed.
  const BANNED = /\b(proven|guarantee[sd]?|clinically|scientifically (validated|proven)|evidence-based results|boosts? (iq|grades))\b/i;
  it.each(docs.map((d) => [d.path, d] as const))("%s makes no unsupported efficacy claims", (_path, { doc }) => {
    doc.querySelectorAll("script, style").forEach((e) => e.remove());
    const text = (doc.body.textContent ?? "").replace(/\s+/g, " ");
    const sentences = text.split(/(?<=[.!?])\s+/);
    for (const s of sentences) {
      if (!BANNED.test(s)) continue;
      expect(/\b(not|never|no)\b|n['’]t\b|\?$|“proven”|"proven"/i.test(s), `unsupported claim: "${s}"`).toBe(true);
    }
    expect(text).not.toMatch(/lorem ipsum|TODO|TBD|undefined|NaN/);
  });

  it("every guide cites at least two sources and every citation resolves", () => {
    for (const g of GUIDES) {
      expect(g.refs.length).toBeGreaterThanOrEqual(2);
      const d = docs.find((x) => x.path === `/guides/${g.slug}`)!.doc;
      const cited = new Set([...d.querySelectorAll("a.cite")].map((a) => a.getAttribute("href")!.slice(5)));
      for (const k of cited) expect(g.refs, `${g.slug} cites ${k} but does not list it`).toContain(k);
      for (const k of g.refs) expect(cited.has(k), `${g.slug} lists ${k} but never cites it`).toBe(true);
      const words = (d.querySelector(".prose")?.textContent ?? "").split(/\s+/).length;
      expect(words, `${g.slug} is thin`).toBeGreaterThan(450);
    }
  });
});

describe("library pages (D-029)", () => {
  const live = registry.libraries.filter((l) => l.status === "live");
  const soon = registry.libraries.filter((l) => l.status === "coming-soon");

  it("every live library with published games has a page at /libraries/<id>; coming-soon libraries have none", () => {
    expect(live.length).toBeGreaterThan(0);
    for (const l of LIBRARIES_NOW) {
      expect(SUBJECTS.some((s) => s.slug === l.id), `editorial copy for live library ${l.id}`).toBe(true);
      expect(paths.has(`/libraries/${l.id}`), l.id).toBe(true);
    }
    for (const l of soon) {
      expect(paths.has(`/libraries/${l.id}`), l.id).toBe(false);
      expect(LIBRARIES_NOW.some((x) => x.id === l.id), l.id).toBe(false);
      expect(GAMES.some((g) => g.subject === l.id), `${l.id} games must not be published`).toBe(false);
    }
    expect([...paths].some((p) => p.startsWith("/subjects/"))).toBe(false);
  });

  it("a library page names its host and kid title from the registry", () => {
    for (const l of LIBRARIES_NOW) {
      const d = docs.find((x) => x.path === `/libraries/${l.id}`)!.doc;
      const text = d.querySelector("main")!.textContent!;
      expect(text).toContain(l.kidTitle);
      expect(text).toContain(l.hostName);
      expect(isCritterId(l.host), `site art for host ${l.host}`).toBe(true);
      for (const g of l.games) expect(d.querySelector(`main a[href="/games/${g.id}"]`), g.id).not.toBeNull();
    }
  });

  it("a library page says what children learn at each age and how each game's difficulty grows", () => {
    for (const l of LIBRARIES_NOW) {
      const copy = SUBJECTS.find((s) => s.slug === l.id)!;
      expect(copy.byAge?.some((a) => a.status === "now"), `${l.id} byAge`).toBe(true);
      const main = docs.find((x) => x.path === `/libraries/${l.id}`)!.doc.querySelector("main")!;
      const text = main.textContent!.replace(/\s+/g, " ");
      expect(text).toContain("What children learn at each age");
      for (const g of l.games) expect(text, `${l.id}: ${g.id}`).toContain(`${g.title} has ${g.levelCount} levels`);
    }
  });

  // Library-specific honesty rules (docs/curriculum/*.md §6): checked on the library page and every game page of that library.
  const REQUIRED: Record<string, RegExp> = {
    pilot: /not flight training/i,
    sel: /not therapy/i,
    money: /no (real )?(financial or )?product (advice|recommendations)|no financial or product advice|product recommendations/i,
    cyber: /grown-up/i,
  };
  it("libraries with safety rules state them on every page", () => {
    for (const l of LIBRARIES_NOW) {
      const rule = REQUIRED[l.id];
      if (!rule) continue;
      for (const path of [`/libraries/${l.id}`, ...l.games.map((g) => `/games/${g.id}`)]) {
        expect(docs.find((x) => x.path === path)!.doc.querySelector("main")!.textContent, path).toMatch(rule);
      }
    }
    // never promise safety or certification
    for (const { path, doc } of docs) expect(doc.body.textContent ?? "", path).not.toMatch(/\b(keeps? (your )?(child|kids?) safe online|is certified|certified by|FAA-approved training)\b(?!.*not)/i);
  });

  it("old /subjects/* URLs redirect permanently to /libraries/*", () => {
    expect(REDIRECT_RULES).toContain("/subjects/* /libraries/:splat 301");
    // no internal link may still point at /subjects/
    for (const { path, html } of pages) expect(html.includes('href="/subjects/'), path).toBe(false);
  });

  it("llms.txt lists live libraries only", () => {
    for (const l of LIBRARIES_NOW) expect(llms).toContain(`### ${l.title}`);
    for (const l of soon) {
      expect(llms).not.toContain(`### ${l.title}`);
      expect(llms).not.toContain(l.kidTitle);
    }
    expect(llms).not.toContain("/subjects/");
  });
});

describe("sitemap, robots and llms.txt", () => {
  it("sitemap lists exactly the generated pages with lastmod", () => {
    const doc = new DOMParser().parseFromString(sitemap, "application/xml");
    const urls = [...doc.querySelectorAll("url")].map((u) => ({ loc: u.querySelector("loc")!.textContent!, lastmod: u.querySelector("lastmod")!.textContent! }));
    expect(new Set(urls.map((u) => u.loc))).toEqual(new Set(pages.map((p) => (p.path === "/" ? "https://brainzippy.com/" : `https://brainzippy.com${p.path}`))));
    expect(urls).toHaveLength(pages.length);
    for (const u of urls) expect(u.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("robots.txt allows crawling and points at the sitemap", () => {
    const robots = readFileSync(join(root, "public/robots.txt"), "utf8");
    expect(robots).toMatch(/^Allow: \/$/m);
    expect(robots).not.toMatch(/^Disallow: \/$/m);
    expect(robots).toContain("Sitemap: https://brainzippy.com/sitemap.xml");
  });

  it("llms.txt is generated from the same facts and links only to real pages", () => {
    expect(existsSync(join(root, "public/llms.txt")), "llms.txt is generated at build time; don't commit a static copy").toBe(false);
    expect(llms.startsWith(`# ${SITE.name}\n`)).toBe(true);
    expect(llms).toContain(SITE.definition);
    expect(SITE.agesNow).toEqual(AGES_NOW);
    expect(llms).toContain(`ages ${SITE.agesNow.min}–${SITE.agesNow.max}`);
    expect(llms).toContain(`ages ${SITE.agesPlanned.min}–${SITE.agesPlanned.max}`);
    for (const s of SITE.subjectsNow) expect(llms).toContain(s);
    expect(llms).toContain(SITE.priceLine);
    // production build (billing off): early access, no price, no codes, no pricing page
    expect(llms).toMatch(/free while we're in early access/i);
    expect(llms).not.toMatch(/\$6\.99|free-access codes/i);
    expect(llms).toContain("- Contact: hello@brainzippy.com");
    expect(llms).toMatch(/no ads/i);
    expect(llms).toMatch(/guests? without an account/);
    const links = [...llms.matchAll(/https:\/\/brainzippy\.com(\/[^)\s]*)/g)].map((m) => m[1]!);
    expect(links.length).toBeGreaterThan(GAMES.length + GUIDES.length);
    for (const l of links) expect(paths.has(l), `llms.txt links to missing page ${l}`).toBe(true);
    for (const g of GAMES) expect(llms).toContain(`/games/${g.id}`);
    for (const g of GUIDES) expect(llms).toContain(`/guides/${g.slug}`);
    expect(llms).not.toMatch(/TODO|undefined|NaN/);
    expect(llms).not.toContain("/pricing");
    // concise: a fixed budget for the facts and product links, plus one line per listed item (library heading + page, game, guide, age page)
    const items = 2 * LIBRARIES_NOW.length + GAMES.length + GUIDES.length + pages.filter((p) => p.path.startsWith("/ages/")).length;
    expect(llms.split("\n").length, "keep llms.txt concise").toBeLessThan(50 + items);
  });

  it("the SPA shell is noindex and has no canonical", () => {
    const shell = readFileSync(join(root, "index.html"), "utf8");
    expect(shell).toMatch(/<meta name="robots" content="noindex"/);
    expect(shell).not.toMatch(/rel="canonical"/);
  });
});
