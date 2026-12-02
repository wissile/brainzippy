import { type Page, expect, test } from "@playwright/test";
import { ONBOARDED, beginIfAsked, enterGame, press, reviewDir, screen, solve } from "./helpers";

/**
 * D-054: on every child-facing screen the top-right corner shows both a Music button (music only; voice, captions and
 * sound effects keep playing) and a Sound button (everything). Both are 64 px, never hidden, inside the viewport, and
 * share one saved state with the grown-ups page switches. Synthetic test data only.
 */
const DAY = "2026-11-18";
const SHOTS = reviewDir("sound-v2");
const MIN = 64;
const round = (i: number) => ({ w: i % 2 ? "glow-cave-hops" : "counting-adventure", l: 1, ft: 7, n: 8 });

async function start(page: Page, state: Record<string, unknown> = {}, ls: Record<string, unknown> = {}) {
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  const s = { muted: false, music: true, profile: ONBOARDED, ageBand: "ages-3-5", ...state };
  await page.addInitScript(
    ([st, extra]) => {
      if (!sessionStorage.getItem("seeded")) {
        if (st) localStorage.setItem("bz.v1", JSON.stringify(st));
        for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, JSON.stringify(v));
        sessionStorage.setItem("seeded", "1");
      }
    },
    [state.fresh ? null : s, ls] as const,
  );
}

const music = (page: Page) => page.getByTestId("music-toggle");
const sound = (page: Page) => page.getByTestId("sound-toggle");
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bz.v1") ?? "{}") as { muted?: boolean; music?: boolean });

/** Both buttons: exactly one of each, visible, fully inside the viewport, at least MIN px, and no sideways scroll. */
async function bothVisible(page: Page, where: string, min = MIN) {
  const vp = page.viewportSize()!;
  for (const [name, loc] of [["music", music(page)], ["sound", sound(page)]] as const) {
    await expect(loc, `${where}: ${name}`).toHaveCount(1);
    await expect(loc, `${where}: ${name}`).toBeVisible();
    const b = (await loc.boundingBox())!;
    const msg = `${where}: ${name} ${JSON.stringify(b)} in ${vp.width}x${vp.height}`;
    expect(Math.min(b.width, b.height), msg).toBeGreaterThanOrEqual(min - 0.5); // sub-pixel rounding under transforms
    expect(b.x, msg).toBeGreaterThanOrEqual(-1);
    expect(b.y, msg).toBeGreaterThanOrEqual(-1);
    expect(b.x + b.width, msg).toBeLessThanOrEqual(vp.width + 1);
    expect(b.y + b.height, msg).toBeLessThanOrEqual(vp.height + 1);
  }
  // the pair sits in the top-right corner, Music then Sound
  const m = (await music(page).boundingBox())!;
  const s = (await sound(page).boundingBox())!;
  expect(m.x, `${where}: Music left of Sound`).toBeLessThan(s.x);
  expect(s.x + s.width, `${where}: top-right`).toBeGreaterThan(vp.width * 0.6);
  expect(s.y, `${where}: top-right`).toBeLessThan(vp.height * 0.25);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), `${where}: no sideways scroll`).toBe(false);
}

async function expectState(page: Page, o: { music: boolean; sound: boolean }) {
  await expect(music(page)).toHaveAttribute("aria-pressed", String(o.music));
  await expect(music(page)).toHaveAccessibleName("Music");
  await expect(sound(page)).toHaveAttribute("aria-pressed", String(o.sound));
  await expect(sound(page)).toHaveAccessibleName("All sound");
  // while everything is muted, Music describes what pressing it does
  if (o.sound) await expect(music(page)).not.toHaveAttribute("aria-describedby");
  else await expect(music(page)).toHaveAccessibleDescription(/turns sound back on/);
}

async function spaGo(page: Page, path: string) {
  await page.evaluate((p) => {
    history.pushState(null, "", p);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

test.describe("Music and Sound controls (D-054)", () => {
  test("map views: both buttons everywhere; Music leaves Sound on; Music while muted unmutes; saved across navigation and reload", async ({ page }, info) => {
    await start(page, {
      progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: { "counting-adventure": 2 }, daily: { days: {}, seen: {}, skills: {}, learned: 3 } },
      paths: { v: 1, cur: "math", by: { math: { w: "counting-adventure", easy: 0, hard: 0, n: 5 } }, run: null },
    });
    await page.goto("/map");
    await expect(page.getByTestId("map")).toBeVisible();
    await bothVisible(page, "ocean");
    await expectState(page, { music: true, sound: true });

    // Music: music only
    await press(page, '[data-testid="music-toggle"]');
    await expectState(page, { music: false, sound: true });
    expect(await stored(page)).toMatchObject({ music: false, muted: false });
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-map-music-off.png` });

    // persists across in-app navigation
    await spaGo(page, "/today");
    await expect(page.getByTestId("trail")).toBeVisible();
    await bothVisible(page, "today");
    await expectState(page, { music: false, sound: true });

    // Sound: everything off; Music stays visible and reads off
    await press(page, '[data-testid="sound-toggle"]');
    await expectState(page, { music: false, sound: false });
    // Sound back on restores the saved music preference (still off)
    await press(page, '[data-testid="sound-toggle"]');
    await expectState(page, { music: false, sound: true });
    await press(page, '[data-testid="sound-toggle"]');

    await spaGo(page, "/explore");
    await expect(page.getByTestId("explore")).toBeVisible();
    await bothVisible(page, "explore");
    await expectState(page, { music: false, sound: false });

    // Music while everything is muted: sound comes back on, with music
    await press(page, '[data-testid="music-toggle"]');
    await expectState(page, { music: true, sound: true });
    expect(await stored(page)).toMatchObject({ music: true, muted: false });

    // keyboard works the same (Enter on the focused button)
    await music(page).focus();
    await page.keyboard.press("Enter");
    await expectState(page, { music: false, sound: true });

    // persists across a reload
    await page.goto("/path?paths=all");
    await expect(page.getByTestId("path-view")).toBeVisible();
    await bothVisible(page, "path");
    await expectState(page, { music: false, sound: true });
  });

  test("narrow and short screens: the map and game top bars fit both buttons from 320 px to 915×412 / 863×360, readable sizes", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "explicit viewports, run once");
    await start(page, { muted: true, progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: {}, daily: { days: {}, seen: {}, skills: {}, learned: 3 } } });
    for (const [w, h] of [[320, 640], [360, 780], [390, 844], [440, 900], [500, 900], [560, 900], [915, 412], [863, 360]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/map");
      await expect(page.getByTestId("map")).toBeVisible();
      await bothVisible(page, `map ${w}x${h}`);
      await page.screenshot({ path: `${SHOTS}/map-${w}x${h}.png` });
      for (const id of ["map-grown-ups", "age-badge", "today-progress"]) {
        const b = (await page.getByTestId(id).boundingBox())!;
        expect(b.x + b.width, `${id} at ${w}x${h}`).toBeLessThanOrEqual(w + 1);
        expect(Math.min(b.width, b.height), `${id} at ${w}x${h}`).toBeGreaterThanOrEqual(id === "today-progress" ? 20 : 44);
      }
      await page.goto("/play/counting-adventure");
      await enterGame(page);
      await expect(screen(page)).toBeVisible();
      await bothVisible(page, `play ${w}x${h}`);
      // back, level, stars and the two buttons don't overlap one another
      const boxes = await page.locator('[data-testid="nav-back"], [data-testid="level"], [data-testid="stars"], [data-testid="music-toggle"], [data-testid="sound-toggle"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!, b = boxes[j]!;
          const overlap = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          expect(overlap, `top bar items ${i} and ${j} overlap at ${w}x${h}`).toBe(false);
        }
      // readable on phones: stars ≥16px, level text ≥14px (QA fix 6)
      const sizes = await page.evaluate(() => ({ star: document.querySelector(".game-top .star-slot svg")!.getBoundingClientRect().width, font: parseFloat(getComputedStyle(document.querySelector('[data-testid="level"]')!).fontSize) }));
      expect(sizes.star, `star size at ${w}x${h}`).toBeGreaterThanOrEqual(16);
      expect(sizes.font, `level text at ${w}x${h}`).toBeGreaterThanOrEqual(14);
      await page.screenshot({ path: `${SHOTS}/play-top-${w}x${h}.png`, clip: { x: 0, y: 0, width: w, height: Math.min(h, 180) } });
    }
  });

  test("map top bar width sweep 320–1400 px: nothing clipped, buttons 64px, the monster pill full size or hidden (QA fix 1)", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "explicit viewports, run once");
    test.setTimeout(300_000);
    const bad: string[] = [];
    // typical data, then long values everywhere: age 12–14, 9 of 10 today, 365 days, a long name
    for (const data of [
      { ageBand: "ages-3-5", dailyLimit: 5, done: 0, learned: 3, kid: "Testkid" },
      { ageBand: "ages-12-14", dailyLimit: 10, done: 9, learned: 365, kid: "Maximiliana" },
    ]) {
      const ctx = await page.context().browser()!.newContext({ viewport: { width: 320, height: 800 } });
      const p = await ctx.newPage();
      await p.clock.install({ time: new Date(`${DAY}T10:00:00`) });
      await p.addInitScript((s) => localStorage.setItem("bz.v1", JSON.stringify(s)), {
        muted: true, profile: { ...ONBOARDED, kidName: data.kid }, ageBand: data.ageBand, dailyLimit: data.dailyLimit,
        progress: { v: 1, stickers: [], roundsCompleted: 30, skills: {}, levels: {}, daily: { days: { [DAY]: Array.from({ length: data.done }, (_, i) => round(i)) }, seen: {}, skills: {}, learned: data.learned } },
      });
      for (const route of ["/today", "/map"]) {
        await p.goto(route);
        await expect(p.getByTestId("map")).toBeVisible();
        await p.waitForTimeout(1000);
        const widths = [...Array.from({ length: 39 }, (_, i) => 320 + i * 10), 481, ...Array.from({ length: 14 }, (_, i) => 750 + i * 50)];
        for (const w of widths) {
          await p.setViewportSize({ width: w, height: 800 });
          await p.waitForTimeout(40);
          const r = await p.evaluate(() => {
            const W = innerWidth;
            const out: string[] = [];
            const q = (sel: string) => document.querySelector(sel);
            for (const id of ["map-grown-ups", "age-badge", "today-progress", "days-learning", "music-toggle", "sound-toggle"]) {
              const b = q(`[data-testid="${id}"]`)?.getBoundingClientRect();
              if (b && b.width && (b.right > W + 0.5 || b.left < -0.5)) out.push(`${id} clipped (${b.left.toFixed(0)}–${b.right.toFixed(0)})`);
            }
            for (const id of ["music-toggle", "sound-toggle"]) {
              const b = q(`[data-testid="${id}"]`)!.getBoundingClientRect();
              if (Math.min(b.width, b.height) < 63.5) out.push(`${id} ${b.width.toFixed(0)}px`);
            }
            const pill = q(".map-hello")!;
            if (getComputedStyle(pill).display !== "none") {
              const pb = pill.getBoundingClientRect();
              const mon = q(".map-hello .mini-monster")!.getBoundingClientRect();
              if (mon.left < pb.left - 0.5 || mon.right > pb.right + 0.5 || pb.width < 70) out.push(`monster pill crushed to ${pb.width.toFixed(0)}px`);
            }
            const items = Array.from(document.querySelectorAll(".map-top > *")).map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0);
            for (let i = 1; i < items.length; i++) if (items[i]!.left < items[i - 1]!.right - 0.5) out.push(`top bar items ${i - 1}/${i} overlap`);
            if (document.documentElement.scrollWidth > W) out.push("sideways scroll");
            return out;
          });
          for (const x of r) bad.push(`${data.ageBand} ${route} ${w}px: ${x}`);
          if (route === "/today" && [481, 520, 560].includes(w)) await p.screenshot({ path: `${SHOTS}/map-top-${data.ageBand}-${w}.png`, clip: { x: 0, y: 0, width: w, height: 90 } });
        }
      }
      await ctx.close();
    }
    expect(bad).toEqual([]);
  });

  test("muting mid-line keeps the caption on screen (QA fix 3)", async ({ page }) => {
    await start(page, { muted: false, music: false });
    await page.goto("/play/counting-adventure");
    await enterGame(page);
    await expect(screen(page)).toBeVisible();
    const cap = page.getByTestId("live-caption");
    await expect(cap).not.toHaveText("", { timeout: 15_000 });
    const line = await cap.textContent();
    await press(page, '[data-testid="sound-toggle"]');
    await expectState(page, { music: false, sound: false });
    expect(await cap.textContent(), "caption right after muting").toBe(line);
    await page.waitForTimeout(600);
    expect(await cap.textContent(), "caption still there 0.6 s later").toBe(line);
  });

  test("first-run Start screen (sound not yet allowed): both buttons; pressing them doesn't start the story", async ({ page }) => {
    await page.addInitScript(() => {
      (navigator as unknown as { getAutoplayPolicy: () => string }).getAutoplayPolicy = () => "disallowed";
    });
    await start(page, { fresh: true });
    await page.goto("/hello");
    await expect(page.getByTestId("onb-begin")).toBeVisible({ timeout: 15_000 });
    await bothVisible(page, "Start screen");
    await press(page, '[data-testid="sound-toggle"]');
    await expectState(page, { music: false, sound: false });
    await expect(page.getByTestId("onb-begin"), "a family can choose silence and stay on the Start screen").toBeVisible();
    await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-start-screen.png` });
    await press(page, '[data-testid="onb-begin"]');
    await expect(page.getByTestId("opening")).toBeVisible();
    await expectState(page, { music: false, sound: false });
  });

  test("friend challenge screen shows both", async ({ page }) => {
    await start(page, {});
    await page.goto("/challenge/0123456789abcdef0123456789abcdef");
    await expect(page.getByTestId("challenge")).toBeVisible({ timeout: 15_000 });
    await bothVisible(page, "challenge");
    await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-challenge.png` });
  });

  test("story: a tap in the gap between Music and Sound does not advance the story (QA fix 2)", async ({ page }) => {
    await start(page, { muted: true });
    await page.goto("/play/counting-adventure");
    const story = page.getByTestId("story");
    await expect(story).toBeVisible({ timeout: 20_000 });
    if (await page.getByTestId("story-begin").isVisible().catch(() => false)) await page.getByTestId("story-begin").click({ force: true });
    await expect(page.getByTestId("story-skip")).toBeVisible({ timeout: 10_000 });
    const m = (await music(page).boundingBox())!;
    const s = (await sound(page).boundingBox())!;
    const before = await story.getAttribute("data-beat");
    await page.mouse.click((m.x + m.width + s.x) / 2, m.y + m.height / 2);
    expect(await story.getAttribute("data-beat")).toBe(before);
    await expectState(page, { music: false, sound: false });
  });

  test("onboarding: the opening story has both buttons (taps don't advance the story), and so do the later steps", async ({ page }, info) => {
    await start(page, { fresh: true });
    await page.goto("/hello");
    await beginIfAsked(page);
    const story = page.getByTestId("opening");
    await expect(story).toBeVisible();
    await bothVisible(page, "opening story");
    const beat = await story.getAttribute("data-beat");
    await press(page, '[data-testid="music-toggle"]');
    await expectState(page, { music: false, sound: true });
    expect(await story.getAttribute("data-beat"), "a Music tap is not a story tap").toBe(beat);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-onboarding-story.png` });
    await press(page, '[data-testid="sound-toggle"]'); // mute for speed
    await expectState(page, { music: false, sound: false });
    await press(page, '[data-testid="opening-skip"]');
    await expect(page.getByTestId("onboarding")).toHaveAttribute("data-step", "pop");
    await bothVisible(page, "onboarding pop");
    await expectState(page, { music: false, sound: false });
  });

  test("a game: story, play, intro (resume), complete, ending story and reward all show both; state carries through", async ({ page }, info) => {
    test.setTimeout(360_000);
    await start(page, { muted: true, music: true });
    await page.goto("/play/counting-adventure");
    const story = page.getByTestId("story");
    await expect(story).toBeVisible({ timeout: 20_000 });
    await bothVisible(page, "game story");
    await expectState(page, { music: false, sound: false }); // muted: Music reads off
    // Music while muted turns sound back on with music on
    await press(page, '[data-testid="music-toggle"]');
    await expectState(page, { music: true, sound: true });
    // Music off: sound stays on
    await press(page, '[data-testid="music-toggle"]');
    await expectState(page, { music: false, sound: true });
    await press(page, '[data-testid="sound-toggle"]'); // all off for a quick round
    await expectState(page, { music: false, sound: false });

    await enterGame(page);
    await expect(screen(page)).toBeVisible();
    await bothVisible(page, "play");
    await expectState(page, { music: false, sound: false });
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-play.png` });
    const first = await solve(page);
    await expect(screen(page)).not.toHaveAttribute("data-exercise", first, { timeout: 30_000 });

    // leave mid-round and come back: the resume intro
    await press(page, '[data-testid="nav-back"]');
    await expect(page.getByTestId("map")).toBeVisible();
    await expectState(page, { music: false, sound: false });
    await spaGo(page, "/play/counting-adventure");
    await expect(page.getByTestId("start-game")).toBeVisible({ timeout: 20_000 });
    await bothVisible(page, "intro");
    await press(page, '[data-testid="start-game"]');

    // finish the round
    for (let i = 0; i < 9; i++) {
      if (!(await screen(page).isVisible())) break;
      const id = await solve(page);
      await expect
        .poll(async () => ((await screen(page).count()) === 0 ? "over" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 30_000 })
        .not.toBe(id);
    }
    // the celebration lasts at least 1.8 s even muted, then the ending story starts
    await expect(page.locator(".reward-screen.stage-complete")).toBeVisible({ timeout: 10_000 });
    await bothVisible(page, "complete");
    await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
    await bothVisible(page, "ending story");
    await press(page, '[data-testid="outro-skip"]');
    await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
    await bothVisible(page, "reward");
    await expectState(page, { music: false, sound: false });
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-reward.png` });
  });

  test("dialogue stories (characters talking) show both; a Music tap does not skip the conversation", async ({ page }, info) => {
    await start(page, { muted: true, ageBand: "ages-6-8" });
    await page.goto("/play/paper-boat-post");
    await expect(page.getByTestId("story")).toBeVisible({ timeout: 20_000 });
    const begin = page.getByTestId("story-begin");
    if (await begin.isVisible()) await begin.click({ force: true });
    const scene = page.getByTestId("dialogue-scene");
    await expect(scene).toBeVisible({ timeout: 30_000 });
    await bothVisible(page, "dialogue");
    const beat = await page.getByTestId("story").getAttribute("data-beat");
    await press(page, '[data-testid="music-toggle"]');
    await expectState(page, { music: true, sound: true });
    await expect(scene).toBeVisible();
    expect(await page.getByTestId("story").getAttribute("data-beat")).toBe(beat);
    await press(page, '[data-testid="sound-toggle"]');
    await expectState(page, { music: false, sound: false });
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-dialogue.png` });
  });

  test("end of day ('come back tomorrow') and keep playing show both", async ({ page }) => {
    await start(page, {
      muted: true,
      dailyLimit: 3,
      progress: { v: 1, stickers: ["counting-champ"], roundsCompleted: 5, skills: {}, levels: { "counting-adventure": 2 }, daily: { days: { [DAY]: [round(0), round(1), round(2)] }, seen: { "counting-adventure": DAY }, skills: {}, learned: 2 } },
    });
    await page.goto("/today");
    await expect(page.getByTestId("end-of-day")).toBeVisible();
    await expect(page.getByTestId("come-back")).toBeVisible();
    await bothVisible(page, "end of day");
    await expectState(page, { music: false, sound: false });
    await expect(page.getByTestId("keep-playing")).toBeVisible({ timeout: 40_000 });
    await bothVisible(page, "end of day + keep playing");
    await press(page, '[data-testid="keep-playing"]');
    await expect(page.getByTestId("today-progress")).toHaveAttribute("data-extra", "true", { timeout: 15_000 });
    await bothVisible(page, "bonus trail");
  });

  test("ask-a-grown-up scene (billing) shows both", async ({ page, request }) => {
    const cfg = (await (await request.get("/api/config")).json()) as { billing?: boolean };
    test.skip(!cfg.billing, "billing is off in this build");
    await start(page, { muted: true }, { "bz.billing": { firstPlayAt: new Date(`${DAY}T10:00:00`).getTime() - 30 * 86_400_000, cache: null } });
    await page.goto("/map");
    await expect(page.getByTestId("map")).toBeVisible();
    // features arrive from /api/config after the first render; the gate decides at the next game open
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("bz.features") ?? "{}").billing === true), { timeout: 10_000 }).toBe(true);
    await spaGo(page, "/play/counting-adventure");
    await expect(page.getByTestId("ask-grown-up")).toBeVisible({ timeout: 15_000 });
    await bothVisible(page, "ask a grown-up");
    await press(page, '[data-testid="music-toggle"]');
    await expectState(page, { music: true, sound: true });
  });

  test("grown-ups page: 'Sound on this device' switches share the children's buttons' state", async ({ page }, info) => {
    await start(page, { muted: false, music: true });
    await page.goto("/grown-ups");
    const sec = page.getByTestId("sound-settings");
    await expect(sec).toBeVisible();
    await expect(sec.getByRole("heading", { name: "Sound on this device" })).toBeVisible();
    const m = page.getByTestId("sound-setting-music");
    const a = page.getByTestId("sound-setting-all");
    await expect(m).toBeChecked();
    await expect(a).toBeChecked();
    await expect(m).toHaveAttribute("role", "switch");
    await expect(m).toHaveAccessibleName("Music");
    await expect(m).toHaveAccessibleDescription(/background tune only/);
    await expect(a).toHaveAccessibleName("All sound");
    await expect(a).toHaveAccessibleDescription(/Captions still show/);
    await m.click();
    await expect(m).not.toBeChecked();
    await expect(a).toBeChecked();
    expect(await stored(page)).toMatchObject({ music: false, muted: false });
    await sec.screenshot({ path: `${SHOTS}/${info.project.name}-grownups-sound.png` });

    await spaGo(page, "/map");
    await expectState(page, { music: false, sound: true });
    await spaGo(page, "/grown-ups");
    await a.click();
    await expect(a).not.toBeChecked();
    await expect(m).not.toBeChecked();
    await page.reload();
    await expect(page.getByTestId("sound-setting-all")).not.toBeChecked();
    await spaGo(page, "/map");
    await expectState(page, { music: false, sound: false });
    // turning Music on while all sound is off turns sound back on (same rule as the button)
    await spaGo(page, "/grown-ups");
    await page.getByTestId("sound-setting-music").click();
    await expect(page.getByTestId("sound-setting-all")).toBeChecked();
    await expect(page.getByTestId("sound-setting-music")).toBeChecked();
  });
});
