import { describe, expect, it, vi } from "vitest";
import { BOOT_JS } from "../../src/site/boot";

/**
 * The landing page's inline boot script (src/site/boot.ts): a device that finished onboarding goes straight to
 * /map; grown-ups (?landing), visitors from our own pages and devices without that state stay on the landing page.
 */
const ORIGIN = "https://brainzippy.com";
function run({ state, search = "", referrer = "", throws = false }: { state?: unknown; search?: string; referrer?: string; throws?: boolean }) {
  const replace = vi.fn();
  const html = { className: "" };
  const getItem = vi.fn(() => {
    if (throws) throw new Error("SecurityError");
    return state === undefined ? null : JSON.stringify(state);
  });
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function("document", "location", "localStorage", "setTimeout", BOOT_JS)(
    { documentElement: html, referrer },
    { search, origin: ORIGIN, replace },
    { getItem },
    () => 0,
  );
  return { replace, html, getItem };
}
const done = { profile: { step: "done", kidName: "Testkid" } };

describe("landing boot script", () => {
  it("sends a returning child (onboarding done) straight to /map and hides the page meanwhile", () => {
    const r = run({ state: done });
    expect(r.replace).toHaveBeenCalledWith("/map");
    expect(r.html.className).toContain("bz-go");
  });

  it("keeps first-time visitors and crawlers on the landing page", () => {
    for (const state of [undefined, null, {}, { profile: { step: "age" } }, { profile: null }]) expect(run({ state }).replace).not.toHaveBeenCalled();
    expect(run({ state: done, throws: true }).replace).not.toHaveBeenCalled();
  });

  it("lets a grown-up reach the landing page with ?landing", () => {
    for (const search of ["?landing", "?landing=1", "?x=1&landing"]) {
      const r = run({ state: done, search });
      expect(r.replace, search).not.toHaveBeenCalled();
      expect(r.getItem).not.toHaveBeenCalled();
    }
    expect(run({ state: done, search: "?landingpage" }).replace).toHaveBeenCalled();
  });

  it("stays when the visitor came from another BrainZippy page (logo, Home, the app)", () => {
    expect(run({ state: done, referrer: `${ORIGIN}/for-parents` }).replace).not.toHaveBeenCalled();
    expect(run({ state: done, referrer: `${ORIGIN}/map` }).replace).not.toHaveBeenCalled();
    expect(run({ state: done, referrer: "https://www.example.com/search?q=brainzippy" }).replace).toHaveBeenCalledWith("/map");
    expect(run({ state: done, referrer: `${ORIGIN}.evil.example/` }).replace).toHaveBeenCalledWith("/map");
  });

  it("reads only the onboarding step: it never sends anything", () => {
    expect(BOOT_JS).not.toMatch(/fetch|XMLHttpRequest|sendBeacon|kidName|monsterName|cookie/);
  });
});
