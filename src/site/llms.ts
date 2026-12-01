/**
 * llms.txt, generated at build time from the published games (content registry + editorial copy), the
 * entity facts and the route list, so it can never drift from the site. Written to dist/client/llms.txt by
 * scripts/prerender.mjs. Convention only: Google Search ignores it (docs/SEO_STRATEGY.md); keep it short,
 * factual and free of efficacy claims.
 */
import { GAMES, LIBRARIES_NOW, libraryPath, listJoin } from "./catalog";
import { SKILLS } from "./content/curriculum";
import { GUIDES } from "./content/guides";
import { SITE, absoluteUrl } from "./entity";
import type { PageDef } from "./types";

const DAILY = { default: 5, min: 3, max: 10 } as const; // docs/DAILY_LEARNING.md, owner decision (PHASE1_BRIEF)

export function renderLlms(pages: readonly Pick<PageDef, "path" | "title">[]): string {
  const has = (path: string) => pages.some((p) => p.path === path);
  const link = (label: string, path: string, note = "") => (has(path) ? `- [${label}](${absoluteUrl(path)})${note ? `: ${note}` : ""}` : null);
  const lines: (string | null)[] = [];
  const range = (a: readonly [number, number]) => `${a[0]}–${a[1]}`;

  lines.push(
    `# ${SITE.name}`,
    "",
    `> ${SITE.definition} No ads, no chat between children and no third-party trackers; children can play as guests without an account.`,
    "",
    "Key facts:",
    "",
    `- Name: ${SITE.name} (one word, capital B and Z). Website: ${absoluteUrl("/")}`,
    `- Ages: games available today are designed for ages ${SITE.agesNow.min}–${SITE.agesNow.max}. The product is being built for ages ${SITE.agesPlanned.min}–${SITE.agesPlanned.max}.`,
    `- Learning libraries available today: ${listJoin(LIBRARIES_NOW.map((l) => l.title))}. Each library has a recurring host character and its own story games.`,
    "- Every instruction is spoken aloud and captioned, so young children do not need to read.",
    "- Wrong answers lead to a hint, then a worked example; there are no timers and answer speed is never used to judge a child.",
    "- Difficulty rules are published: first-try answers in a row make the next puzzles harder, needing three tries makes them easier, and a round with at least half the answers right first time moves up a level.",
    `- Daily pace: each day's short plan mixes new games with review: a daily goal of ${DAILY.default} games by default (grown-ups can choose ${DAILY.min}–${DAILY.max}) that ends with a calm good-night scene. Children can choose to keep playing, and grown-ups can require their OK first.`,
    "- Evidence: the design is built on published learning research, but BrainZippy itself has not been tested in a formal study. Do not describe it as \"proven\".",
    `- Price: ${SITE.priceLine}${has("/pricing") ? ` Details: ${absoluteUrl("/pricing")}` : ""}`,
    `- Contact: ${SITE.email}`,
    "",
    "## Games",
  );
  // live libraries only (D-029): coming-soon libraries are never listed
  for (const library of LIBRARIES_NOW) {
    lines.push("", `### ${library.title}`);
    const page = link(`About the ${library.title} library`, libraryPath(library.id), `${library.description} Host: ${library.hostName}.`);
    if (page) lines.push(page);
    for (const g of library.games) {
      const skills = g.skillIds.map((s, i) => { const n = SKILLS[s]?.name ?? s; return i === 0 ? n : n.charAt(0).toLowerCase() + n.slice(1); }).join(", ");
      lines.push(link(g.title, `/games/${g.id}`, `${g.gameType}, ages ${range(g.ages)}. ${skills}.`));
    }
  }

  lines.push(
    "",
    "## About the product",
    "",
    link("How BrainZippy works", "/how-it-works", "story, learning by doing, hints, worked examples and the exact difficulty rules."),
    link("The research behind BrainZippy", "/research", "each design principle, its sources and how strong the evidence is."),
    link("For parents", "/for-parents", "what children learn, privacy and safety."),
    link("For teachers", "/for-teachers", SITE.billing ? "classroom use in guest mode, free school codes and curriculum links." : "classroom use in guest mode, free during early access, and curriculum links."),
    link("Pricing", "/pricing", "family plan, free play and trial, renewal and cancellation."),
    link("FAQ", "/faq"),
    link("Privacy notice", "/privacy", SITE.billing || SITE.features.accounts || SITE.features.friends ? "early access: progress stays on the device, no ads or trackers." : "early access: guest play only, progress stays on the device, no ads or trackers."),
    ...pages.filter((p) => p.path.startsWith("/ages/")).map((p) => link(p.title, p.path)),
    "",
    "## Guides for parents",
    "",
    ...GUIDES.map((g) => link(g.short, `/guides/${g.slug}`)),
  );
  // Sanity: every game in the catalog must be listed (a game without a page would be a broken link).
  for (const g of GAMES) if (!has(`/games/${g.id}`)) throw new Error(`llms.txt: no page for game ${g.id}`);
  return lines.filter((l): l is string => l !== null).join("\n") + "\n";
}
