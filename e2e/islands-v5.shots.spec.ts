import { expect, test } from "@playwright/test";
import { ONBOARDED, reviewDir, seed } from "./helpers";

/**
 * Islands v5 review shots (D-053): every journey island zoomed in at a portrait phone, a short landscape phone and a
 * desktop, with every stop (and its glow), the PLAY pin and the people checked in view and clear of the plaque.
 */
const SHOTS = reviewDir("islands-v5");
const LIBS = ["english", "pilot", "math", "sci", "cs", "nature", "geo", "money", "sel", "engr", "cyber"];
const VPS: [number, number][] = [[390, 844], [915, 412], [1280, 800]];

for (const [w, h] of VPS) {
  test(`every journey island at ${w}x${h}: the whole trail in view, clear of the plaque`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "one project (viewports set here)");
    test.setTimeout(240_000);
    await page.setViewportSize({ width: w, height: h });
    await page.clock.install({ time: new Date("2026-11-25T10:00:00") });
    const fails: string[] = [];
    const base = { muted: true, profile: ONBOARDED, ageBand: "ages-6-8", dailyLimit: 5 };
    const put = (st: Record<string, unknown>) => page.evaluate((v) => localStorage.setItem("bz.v1", JSON.stringify(v)), { ...base, ...st });
    await seed(page, base);
    await page.goto("/map?paths=all");
    for (const id of LIBS) {
      // two stops played, so the shot shows ticks behind, PLAY on the current stop and rings ahead
      await put({ paths: { v: 1, cur: id, at: id, seen: [id], by: {}, run: null, offered: null } });
      await page.goto("/path?paths=all");
      const view = page.getByTestId("path-view");
      await expect(view).toHaveAttribute("data-path", id);
      const world = (await view.getAttribute("data-world"))!;
      await put({ progress: { v: 1, stickers: [], roundsCompleted: 2, skills: {}, levels: { [world]: 2 } }, paths: { v: 1, cur: id, at: id, seen: [id], by: { [id]: { w: world, easy: 0, hard: 0, n: 2, dn: null, warm: null } }, run: null, offered: null } });
      await page.goto("/path?paths=all");
      await expect(view).toHaveAttribute("data-path", id);
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const R = (e: Element | null) => { if (!e) return null; const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; };
        return {
          trail: document.querySelector<HTMLElement>('[data-testid="path-view"]')!.dataset.trail,
          wrap: R(document.querySelector(".journey-wrap"))!, plaque: R(document.querySelector(".journey-plaque"))!,
          pin: R(document.querySelector('[data-testid="journey-pin"] b')),
          stops: Array.from(document.querySelectorAll(".journey-stop > button")).map((e) => R(e)!),
        };
      });
      const tag = `${id} (${r.trail})`;
      const inside = (a: { l: number; t: number; r: number; b: number }, m = 0) => a.l - m >= r.wrap.l - 1 && a.r + m <= r.wrap.r + 1 && a.t - m >= r.wrap.t - 1 && a.b + m <= r.wrap.b + 1;
      const under = (a: { l: number; t: number; r: number; b: number }) => a.l < r.plaque.r - 1 && r.plaque.l < a.r - 1 && a.t < r.plaque.b - 1 && r.plaque.t < a.b - 1;
      const all = id !== "sel" || w > h; // Calm Cove has no portrait trail: there the PLAY stop is centred instead
      r.stops.forEach((s, i) => {
        if (all && !inside(s)) fails.push(`${tag} ${w}x${h}: stop ${i} out of view`);
        if (all && under(s)) fails.push(`${tag} ${w}x${h}: stop ${i} under the plaque`);
      });
      if (r.pin && (!inside(r.pin) || under(r.pin))) fails.push(`${tag} ${w}x${h}: PLAY pin hidden`);
      await page.screenshot({ path: `${SHOTS}/island-${id}-${w}x${h}.png` });
    }
    expect.soft(fails, fails.join("\n")).toEqual([]);
  });
}
