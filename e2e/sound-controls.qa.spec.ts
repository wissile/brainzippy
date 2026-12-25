import { type Page, expect, test } from "@playwright/test";
import sharp from "sharp";
import { ONBOARDED, beginIfAsked, enterGame, press, reviewDir, screen, solve } from "./helpers";

/**
 * Independent QA probe for D-054 (Music + Sound buttons). Synthetic data only.
 * Real-audio checks instrument Web Audio in the page: every AudioBufferSourceNode.start() is logged with the URL its
 * buffer was decoded from (music / voice / sfx), and speechSynthesis.speak() calls are logged too.
 */
const SHOTS = reviewDir("sound-v2-qa");
const DAY = "2026-11-18";
const VIEWPORTS = [[360, 780], [390, 844], [915, 412], [863, 360], [1024, 1366], [1280, 800]] as const;
const round = (i: number) => ({ w: i % 2 ? "glow-cave-hops" : "counting-adventure", l: 1, ft: 7, n: 8 });

function instrument() {
  const w = window as unknown as { __qa: { recs: Rec[]; synth: { text: string; t: number }[] } };
  type Rec = { kind: string; url?: string; t: number; stopped: boolean; ended: boolean };
  const tag = new WeakMap<object, string>();
  w.__qa = { recs: [], synth: [] };
  // when the Sound button's click actually reaches the page (capture phase, before the app's handler mutes): the
  // probe's own clock read before press() runs earlier than the click by the time press() takes (waits, round trips)
  document.addEventListener("click", (e) => {
    if ((e.target as Element | null)?.closest?.('[data-testid="sound-toggle"]')) (w.__qa as unknown as { clickAt: number[] }).clickAt = [...((w.__qa as unknown as { clickAt?: number[] }).clickAt ?? []), performance.now()];
  }, true);
  const ab = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function (this: Response) {
    const b = await ab.call(this);
    try { tag.set(b, this.url); } catch { /* */ }
    return b;
  };
  const dec = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (this: BaseAudioContext, b: ArrayBuffer, ...rest: unknown[]) {
    const url = tag.get(b);
    return (dec as (...a: unknown[]) => Promise<AudioBuffer>).call(this, b, ...rest).then((buf) => {
      if (url) tag.set(buf, url);
      return buf;
    });
  } as typeof dec;
  const kindOf = (u?: string) => (!u ? "?" : u.includes("/audio/music/") ? "music" : u.includes("/audio/voice/") ? "voice" : u.includes("/audio/sfx/") ? "sfx" : "other");
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: unknown[]) {
    const url = this.buffer ? tag.get(this.buffer) : undefined;
    const rec: Rec = { kind: kindOf(url), url: url?.split("/audio/")[1], t: performance.now(), stopped: false, ended: false };
    w.__qa.recs.push(rec);
    (this as unknown as { __qa: Rec }).__qa = rec;
    this.addEventListener("ended", () => { rec.ended = true; });
    return (start as (...x: unknown[]) => void).apply(this, a);
  } as typeof start;
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function (this: AudioBufferSourceNode, ...a: unknown[]) {
    const r = (this as unknown as { __qa?: Rec }).__qa;
    if (r) r.stopped = true;
    return (stop as (...x: unknown[]) => void).apply(this, a);
  } as typeof stop;
  if ("speechSynthesis" in window) {
    const sp = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = (u: SpeechSynthesisUtterance) => { w.__qa.synth.push({ text: u.text, t: performance.now() }); sp(u); };
  }
}

async function seedState(page: Page, state: Record<string, unknown>, extra: Record<string, unknown> = {}, fresh = false) {
  await page.addInitScript(
    ([st, ex]) => {
      if (!sessionStorage.getItem("seeded")) {
        if (st) localStorage.setItem("bz.v1", JSON.stringify(st));
        for (const [k, v] of Object.entries(ex)) localStorage.setItem(k, JSON.stringify(v));
        sessionStorage.setItem("seeded", "1");
      }
    },
    [fresh ? null : { muted: false, music: true, profile: ONBOARDED, ageBand: "ages-3-5", ...state }, extra] as const,
  );
}

type Snap = { now: number; liveMusic: string[]; liveVoice: number; starts: { kind: string; url?: string; t: number }[]; synth: { text: string; t: number }[] };
const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() => {
    const q = (window as unknown as { __qa: { recs: { kind: string; url?: string; t: number; stopped: boolean; ended: boolean }[]; synth: { text: string; t: number }[] } }).__qa;
    return {
      now: performance.now(),
      liveMusic: q.recs.filter((r) => r.kind === "music" && !r.stopped && !r.ended).map((r) => r.url ?? "?"),
      liveVoice: q.recs.filter((r) => r.kind === "voice" && !r.stopped && !r.ended).length,
      starts: q.recs.map(({ kind, url, t }) => ({ kind, url, t })),
      synth: q.synth,
    };
  });
const since = (s: Snap, t: number, kind?: string) => [...s.starts.filter((r) => r.t > t && (!kind || r.kind === kind)), ...(!kind || kind === "voice" ? s.synth.filter((x) => x.t > t).map((x) => ({ kind: "synth", url: x.text, t: x.t })) : [])];
const clearRound = (page: Page) => page.evaluate(() => { if (location.protocol === "about:") return; const st = JSON.parse(localStorage.getItem("bz.v1") ?? "{}"); delete st.round; localStorage.setItem("bz.v1", JSON.stringify(st)); });
const pressed = (page: Page, id: string) => page.getByTestId(id).getAttribute("aria-pressed");
const caption = (page: Page) => page.getByTestId("live-caption").textContent();

test.describe("QA D-054 probe", () => {
  test("real audio: Music off stops only music; Sound off silences voice/SFX/music while captions continue; restore rules; reload", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop" && info.project.name !== "phone", "audio behaviour: desktop + phone");
    test.setTimeout(300_000);
    await page.addInitScript(instrument);
    await seedState(page, { muted: false, music: true });
    await page.goto("/play/counting-adventure");
    const story = page.getByTestId("story");
    await expect(story).toBeVisible({ timeout: 20_000 });
    const begin = page.getByTestId("story-begin");
    if (await begin.isVisible().catch(() => false)) await begin.click({ force: true });
    // music and a spoken line start
    await expect.poll(async () => (await snap(page)).liveMusic.length, { timeout: 20_000, message: "music loop starts" }).toBe(1);
    await expect.poll(async () => { const s = await snap(page); return s.starts.filter((r) => r.kind === "voice").length + s.synth.length; }, { timeout: 20_000, message: "a voice line plays" }).toBeGreaterThan(0);
    const s0 = await snap(page);
    console.log(`[qa] music track playing: ${s0.liveMusic.join(",")}; voice starts so far ${s0.starts.filter((r) => r.kind === "voice").length}, synth ${s0.synth.length}`);

    // Music off by mouse/tap: music stops, story beat not advanced, voice continues on the next beat
    const beatBefore = await story.getAttribute("data-beat");
    const t1 = (await snap(page)).now;
    await press(page, '[data-testid="music-toggle"]');
    expect(await story.getAttribute("data-beat"), "Music tap did not advance the story").toBe(beatBefore);
    await expect.poll(async () => (await snap(page)).liveMusic.length, { message: "music stopped" }).toBe(0);
    expect(await pressed(page, "music-toggle")).toBe("false");
    expect(await pressed(page, "sound-toggle")).toBe("true");
    await expect.poll(async () => since(await snap(page), t1, "voice").length, { timeout: 20_000, message: "voice still plays after Music off" }).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-audio-story-music-off.png` });

    // into play: SFX still play with music off
    await press(page, '[data-testid="story-skip"]');
    await expect(screen(page)).toBeVisible({ timeout: 20_000 });
    const t2 = (await snap(page)).now;
    const ex1 = await solve(page);
    await expect(screen(page)).not.toHaveAttribute("data-exercise", ex1, { timeout: 30_000 });
    const s2 = await snap(page);
    console.log(`[qa] after Music off, in play: sfx ${since(s2, t2, "sfx").length}, voice ${since(s2, t2, "voice").length}, music starts ${since(s2, t2, "music").length}`);
    expect(since(s2, t2, "sfx").length, "SFX play with music off").toBeGreaterThan(0);
    expect(since(s2, t2, "voice").length, "voice plays with music off").toBeGreaterThan(0);
    expect(since(s2, t1, "music").length, "no music restarts while music is off").toBe(0);

    // Sound off: wait for a caption, then mute mid-line
    await expect.poll(() => caption(page), { timeout: 15_000 }).not.toBe("");
    const capBefore = await caption(page);
    const t3 = (await snap(page)).now + 30;
    await press(page, '[data-testid="sound-toggle"]');
    const capAfter = await caption(page);
    console.log(`[qa] caption before mute: ${JSON.stringify(capBefore)} | immediately after: ${JSON.stringify(capAfter)}`);
    await expect.poll(async () => (await snap(page)).liveVoice, { message: "voice cut on mute" }).toBe(0);
    // play on muted: captions keep coming, nothing audible starts
    const captions = new Set<string>();
    const ex2 = await screen(page).getAttribute("data-exercise");
    const solved = await solve(page);
    expect(solved).toBe(ex2);
    const deadline = Date.now() + 12_000;
    while (Date.now() < deadline) {
      const c = await caption(page);
      if (c) captions.add(c);
      await page.waitForTimeout(150);
    }
    const s3 = await snap(page);
    // the mute moment = the Sound click as the page saw it (t3, read before press(), is only a lower bound)
    const muteAt = await page.evaluate(() => ((window as unknown as { __qa: { clickAt?: number[] } }).__qa.clickAt ?? [])[0] ?? 0);
    const early = since(s3, t3).filter((r) => r.t <= muteAt);
    if (early.length) console.log(`[qa] started between the probe's clock read and the click (before mute; mute stops them): ${JSON.stringify(early)}; click at ${muteAt.toFixed(1)}`);
    const leaked = since(s3, Math.max(t3, muteAt));
    console.log(`[qa] muted: ${captions.size} distinct captions (${[...captions].slice(0, 4).join(" | ")}); audible starts after mute: ${JSON.stringify(leaked)}`);
    expect(leaked, "nothing audible starts while muted").toEqual([]);
    expect(captions.size, "captions still shown while muted").toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-audio-play-muted.png` });

    // Sound on: restores saved music (off) -> no music
    await press(page, '[data-testid="sound-toggle"]');
    expect(await pressed(page, "music-toggle")).toBe("false");
    await page.waitForTimeout(2500);
    expect((await snap(page)).liveMusic, "music stays off after unmuting (saved pref)").toEqual([]);
    // Music on -> music starts
    await press(page, '[data-testid="music-toggle"]');
    await expect.poll(async () => (await snap(page)).liveMusic.length, { timeout: 15_000, message: "music on again" }).toBe(1);

    // Music while muted turns sound back on with music
    await press(page, '[data-testid="sound-toggle"]');
    await expect.poll(async () => (await snap(page)).liveMusic.length).toBe(0);
    await press(page, '[data-testid="music-toggle"]');
    expect(await pressed(page, "sound-toggle")).toBe("true");
    await expect.poll(async () => (await snap(page)).liveMusic.length, { timeout: 15_000, message: "Music while muted: music plays" }).toBe(1);

    // music off, reload: stays off, no music starts after reload
    await press(page, '[data-testid="music-toggle"]');
    await page.reload();
    await expect(page.getByTestId("music-toggle").first()).toBeVisible({ timeout: 20_000 });
    const b2 = page.getByTestId("story-begin").or(page.getByTestId("start-game"));
    if (await b2.first().isVisible().catch(() => false)) await b2.first().click({ force: true });
    await page.waitForTimeout(4000);
    const s4 = await snap(page);
    expect(await pressed(page, "music-toggle")).toBe("false");
    expect(await pressed(page, "sound-toggle")).toBe("true");
    console.log(`[qa] after reload with music off: music starts ${s4.starts.filter((r) => r.kind === "music").length}, voice ${s4.starts.filter((r) => r.kind === "voice").length + s4.synth.length}`);
    expect(s4.starts.filter((r) => r.kind === "music"), "no music after reload").toEqual([]);
  });

  test("keyboard: Tab reaches both, focus ring visible, Enter/Space toggle, story not advanced by keyboard", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "keyboard: desktop");
    await seedState(page, { muted: true, music: true });
    await page.goto("/map");
    await expect(page.getByTestId("map")).toBeVisible();
    const order: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? document.activeElement?.tagName ?? ""));
    }
    console.log(`[qa] map tab order: ${order.join(" > ")}`);
    expect(order).toContain("music-toggle");
    expect(order).toContain("sound-toggle");
    await page.getByTestId("music-toggle").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab"); // focus via keyboard so :focus-visible applies
    const ring = await page.getByTestId("music-toggle").evaluate((e) => { const c = getComputedStyle(e); return { fv: e.matches(":focus-visible"), outline: `${c.outlineStyle} ${c.outlineWidth} ${c.outlineColor} off ${c.outlineOffset}`, shadow: c.boxShadow }; });
    console.log(`[qa] focus ring on Music (off state): ${JSON.stringify(ring)}`);
    expect(ring.fv).toBe(true);
    await page.locator(".audio-btns").screenshot({ path: `${SHOTS}/focus-map-music-off.png` });
    await page.keyboard.press("Space");
    await expect(page.getByTestId("music-toggle")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("sound-toggle")).toHaveAttribute("aria-pressed", "true");
    await page.locator(".audio-btns").screenshot({ path: `${SHOTS}/focus-map-music-on.png` });
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("sound-toggle")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("sound-toggle")).toHaveAttribute("aria-pressed", "false");
    // D-054 fix 7: fixed names + aria-pressed; while muted Music describes that it turns sound back on
    await expect(page.getByTestId("sound-toggle")).toHaveAccessibleName("All sound");
    await expect(page.getByTestId("music-toggle")).toHaveAccessibleName("Music");
    await expect(page.getByTestId("music-toggle")).toHaveAccessibleDescription(/turns sound back on/);
    await expect(page.locator(".audio-btns")).toHaveAttribute("role", "group");
    await page.locator(".audio-btns").screenshot({ path: `${SHOTS}/focus-map-sound-off.png` });

    // story: keyboard toggles never advance the story; hold beat check repeatedly
    await page.goto("/play/counting-adventure");
    const story = page.getByTestId("story");
    await expect(story).toBeVisible({ timeout: 20_000 });
    const begin = page.getByTestId("story-begin");
    if (await begin.isVisible().catch(() => false)) await begin.click({ force: true });
    for (const key of ["Enter", " ", "Enter", " "]) {
      await page.getByTestId("music-toggle").focus();
      const b = await story.getAttribute("data-beat");
      const p = await pressed(page, "music-toggle");
      await page.keyboard.press(key);
      expect(await pressed(page, "music-toggle"), `${key} toggles Music`).not.toBe(p);
      expect(await story.getAttribute("data-beat"), `${key} on Music does not advance`).toBe(b);
    }
    await page.getByTestId("music-toggle").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await page.screenshot({ path: `${SHOTS}/focus-story.png` });
  });

  test("layout sweep: every child screen at 6 viewports: 1 of each, ≥64px, on top, inside, no overlap, no h-scroll", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "explicit viewports");
    test.setTimeout(900_000);
    await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
    await seedState(page, {
      muted: true, music: true,
      progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: { "counting-adventure": 2 }, daily: { days: {}, seen: {}, skills: {}, learned: 3 } },
      paths: { v: 1, cur: "math", by: { math: { w: "counting-adventure", easy: 0, hard: 0, n: 5 } }, run: null },
    });
    const problems: string[] = [];
    const audit = async (where: string) => {
      const r = await page.evaluate((where) => {
        const out: string[] = [];
        const vis = (e: Element) => { const b = e.getBoundingClientRect(); const c = getComputedStyle(e); return b.width > 1 && b.height > 1 && c.visibility !== "hidden" && c.display !== "none" && Number(c.opacity) > 0.05; };
        const W = innerWidth, H = innerHeight;
        const btns: Element[] = [];
        for (const id of ["music-toggle", "sound-toggle"]) {
          const all = Array.from(document.querySelectorAll(`[data-testid="${id}"]`)).filter(vis);
          if (all.length !== 1) { out.push(`${id}: ${all.length} visible`); continue; }
          const e = all[0]!; btns.push(e);
          const b = e.getBoundingClientRect();
          if (Math.min(b.width, b.height) < 63.5) out.push(`${id}: ${b.width.toFixed(0)}x${b.height.toFixed(0)} < 64`);
          if (b.left < -1 || b.top < -1 || b.right > W + 1 || b.bottom > H + 1) out.push(`${id}: outside viewport ${JSON.stringify(b.toJSON())}`);
          for (const [x, y] of [[b.left + b.width / 2, b.top + b.height / 2], [b.left + 14, b.top + 14], [b.right - 14, b.bottom - 14], [b.left + 14, b.bottom - 14], [b.right - 14, b.top + 14]]) {
            const hit = document.elementFromPoint(x!, y!);
            if (hit && !e.contains(hit)) out.push(`${id}: covered at ${x!.toFixed(0)},${y!.toFixed(0)} by ${hit.tagName}.${(hit.getAttribute("class") ?? "").split(" ")[0]}[${hit.getAttribute("data-testid") ?? ""}]`);
          }
        }
        const sel = 'button, a[href], input, select, [role="button"], [data-testid="prompt"], [data-testid="stars"], [data-testid="level"], .story-dots, .onb-dots, .screen-title, [data-testid="today-progress"], [data-testid="days-learning"], [data-testid="journey-pin"], .speech-bubble, [data-testid="speech-bubble"], [data-testid="come-back"], .eod h1, .reward-title, h1, h2';
        for (const c of Array.from(document.querySelectorAll(sel))) {
          if (!vis(c) || btns.some((b) => b.contains(c) || c.contains(b))) continue;
          if (c.closest('[role="dialog"]')) continue;
          if (c.matches('[data-testid="bubble"]')) continue; // warm-up bubbles float up the whole screen and pass under the toggles by design (the toggles stay on top: checked above)
          const cb = c.getBoundingClientRect();
          for (const b of btns) {
            const bb = b.getBoundingClientRect();
            const ox = Math.min(cb.right, bb.right) - Math.max(cb.left, bb.left), oy = Math.min(cb.bottom, bb.bottom) - Math.max(cb.top, bb.top);
            if (ox > 1 && oy > 1) out.push(`${b.getAttribute("data-testid")} overlaps ${c.tagName}.${(c.getAttribute("class") ?? "").split(" ")[0]}[${c.getAttribute("data-testid") ?? ""}] by ${ox.toFixed(0)}x${oy.toFixed(0)}`);
          }
        }
        if (document.documentElement.scrollWidth > W) out.push(`h-scroll ${document.documentElement.scrollWidth} > ${W}`);
        return out;
      }, where);
      for (const x of r) problems.push(`${where}: ${x}`);
    };
    const shot = (name: string) => page.screenshot({ path: `${SHOTS}/${name}.png` });

    for (const [w, h] of VIEWPORTS) {
      await page.setViewportSize({ width: w, height: h });
      const vp = `${w}x${h}`;
      for (const [route, ready, name] of [["/map", "map", "ocean"], ["/today", "trail", "today"], ["/explore", "explore", "explore"], ["/path?paths=all", "path-view", "path"]] as const) {
        await page.goto(route);
        await expect(page.getByTestId(ready)).toBeVisible({ timeout: 20_000 });
        await page.waitForTimeout(700);
        await audit(`${name} ${vp}`);
        await shot(`${name}-${vp}`);
      }
      // game story (muted -> no Start needed? click if asked)
      await clearRound(page);
      await page.goto("/play/counting-adventure");
      await expect(page.getByTestId("story")).toBeVisible({ timeout: 20_000 });
      const begin = page.getByTestId("story-begin");
      if (await begin.isVisible().catch(() => false)) { await audit(`story-begin ${vp}`); await begin.click({ force: true }); }
      await expect(page.getByTestId("story-skip")).toBeVisible({ timeout: 10_000 });
      await audit(`game story ${vp}`);
      await shot(`story-${vp}`);
      await press(page, '[data-testid="story-skip"]');
      await expect(screen(page)).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(600);
      await audit(`play ${vp}`);
      await shot(`play-${vp}`);
      // dialogue story
      await clearRound(page);
      await page.goto("/play/paper-boat-post");
      await expect(page.getByTestId("story")).toBeVisible({ timeout: 20_000 });
      if (await page.getByTestId("story-begin").isVisible().catch(() => false)) await page.getByTestId("story-begin").click({ force: true });
      await expect(page.getByTestId("dialogue-scene")).toBeVisible({ timeout: 40_000 });
      await page.waitForTimeout(500);
      await audit(`dialogue ${vp}`);
      await shot(`dialogue-${vp}`);
    }

    // onboarding phases (fresh profile per step)
    for (const [w, h] of VIEWPORTS) {
      await page.setViewportSize({ width: w, height: h });
      const vp = `${w}x${h}`;
      for (const step of ["pop", "build", "name", "kid", "age", "grownup"]) {
        await page.evaluate((s) => { const st = JSON.parse(localStorage.getItem("bz.v1") ?? "{}"); st.profile = { ...(st.profile ?? {}), step: s }; localStorage.setItem("bz.v1", JSON.stringify(st)); }, step);
        await page.goto("/hello");
        await beginIfAsked(page);
        const onb = page.getByTestId("onboarding");
        await expect(onb).toBeVisible();
        const actual = await onb.getAttribute("data-step");
        await page.waitForTimeout(600);
        await audit(`onboarding ${actual} ${vp}`);
        await shot(`onb-${actual}-${vp}`);
      }
      await page.evaluate(() => { const st = JSON.parse(localStorage.getItem("bz.v1") ?? "{}"); st.profile = { step: "intro" }; localStorage.setItem("bz.v1", JSON.stringify(st)); });
      await page.goto("/hello");
      await beginIfAsked(page);
      await expect(page.getByTestId("opening")).toBeVisible();
      await page.waitForTimeout(1500);
      await audit(`opening story ${vp}`);
      await shot(`onb-opening-${vp}`);
    }
    // restore onboarded profile
    await page.evaluate((p) => { const st = JSON.parse(localStorage.getItem("bz.v1") ?? "{}"); st.profile = p; localStorage.setItem("bz.v1", JSON.stringify(st)); }, ONBOARDED);

    // end of day + keep playing
    await page.evaluate(([day, rounds]) => {
      const st = JSON.parse(localStorage.getItem("bz.v1") ?? "{}");
      st.dailyLimit = 3;
      st.progress = { v: 1, stickers: ["counting-champ"], roundsCompleted: 5, skills: {}, levels: { "counting-adventure": 2 }, daily: { days: { [day as string]: rounds }, seen: { "counting-adventure": day }, skills: {}, learned: 2 } };
      localStorage.setItem("bz.v1", JSON.stringify(st));
    }, [DAY, [round(0), round(1), round(2)]] as const);
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/today");
    await expect(page.getByTestId("end-of-day")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("keep-playing")).toBeVisible({ timeout: 40_000 });
    for (const [w, h] of VIEWPORTS) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(400);
      await audit(`end-of-day ${w}x${h}`);
      await shot(`eod-${w}x${h}`);
    }
    // daily limit on a /play URL
    await page.goto("/play/counting-adventure");
    await expect(page.getByTestId("end-of-day")).toBeVisible({ timeout: 20_000 });
    await audit(`daily limit on /play 1280x800`);

    console.log(`[qa] layout problems (${problems.length}):\n${problems.join("\n")}`);
    expect(problems).toEqual([]);
  });

  test("layout sweep part 2: intro (resume), complete, reward, ask-a-grown-up at 6 viewports", async ({ page, request }, info) => {
    test.skip(info.project.name !== "desktop", "explicit viewports");
    test.setTimeout(600_000);
    await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
    await seedState(page, { muted: true, music: true });
    const problems: string[] = [];
    const audit = async (where: string) => {
      const r = await page.evaluate(() => {
        const out: string[] = [];
        const W = innerWidth, H = innerHeight;
        const btns = ["music-toggle", "sound-toggle"].map((id) => document.querySelector(`[data-testid="${id}"]`));
        for (const e of btns) {
          if (!e) { out.push("missing button"); continue; }
          const b = e.getBoundingClientRect();
          if (Math.min(b.width, b.height) < 63.5) out.push(`${e.getAttribute("data-testid")}: ${b.width.toFixed(0)}x${b.height.toFixed(0)}`);
          if (b.left < -1 || b.top < -1 || b.right > W + 1 || b.bottom > H + 1) out.push(`${e.getAttribute("data-testid")}: outside viewport`);
          const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          if (hit && !e.contains(hit)) out.push(`${e.getAttribute("data-testid")}: covered by ${hit.tagName}.${hit.getAttribute("class")}`);
        }
        for (const c of Array.from(document.querySelectorAll('button, a[href], [data-testid="stars"], [data-testid="level"], h1, h2, .speech-bubble, [data-testid="level-up"]'))) {
          if (btns.some((b) => b && (b.contains(c) || c.contains(b)))) continue;
          const cb = c.getBoundingClientRect();
          if (cb.width < 2) continue;
          for (const b of btns) {
            if (!b) continue;
            const bb = b.getBoundingClientRect();
            const ox = Math.min(cb.right, bb.right) - Math.max(cb.left, bb.left), oy = Math.min(cb.bottom, bb.bottom) - Math.max(cb.top, bb.top);
            if (ox > 1 && oy > 1) out.push(`${b.getAttribute("data-testid")} overlaps ${c.tagName}.${(c.getAttribute("class") ?? "").split(" ")[0]}[${c.getAttribute("data-testid") ?? ""}]`);
          }
        }
        if (document.documentElement.scrollWidth > W) out.push(`h-scroll ${document.documentElement.scrollWidth}`);
        return out;
      });
      for (const x of r) problems.push(`${where}: ${x}`);
    };
    const sweep = async (name: string) => {
      for (const [w, h] of VIEWPORTS) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(350);
        await audit(`${name} ${w}x${h}`);
        await page.screenshot({ path: `${SHOTS}/${name}-${w}x${h}.png` });
      }
    };
    await page.goto("/play/counting-adventure");
    await enterGame(page);
    await expect(screen(page)).toBeVisible();
    const first = await solve(page);
    await expect(screen(page)).not.toHaveAttribute("data-exercise", first, { timeout: 30_000 });
    await press(page, '[data-testid="nav-back"]');
    await expect(page.getByTestId("map")).toBeVisible();
    await page.goto("/play/counting-adventure");
    await expect(page.getByTestId("start-game")).toBeVisible({ timeout: 20_000 });
    await sweep("intro");
    await page.setViewportSize({ width: 1280, height: 800 });
    await press(page, '[data-testid="start-game"]');
    for (let i = 0; i < 9; i++) {
      if (!(await screen(page).isVisible())) break;
      const id = await solve(page);
      await expect.poll(async () => ((await screen(page).count()) === 0 ? "over" : await screen(page).getAttribute("data-exercise", { timeout: 1000 }).catch(() => null)), { timeout: 30_000 }).not.toBe(id);
    }
    await expect(page.locator(".reward-screen.stage-complete")).toBeVisible({ timeout: 10_000 });
    await audit("complete 1280x800");
    await page.screenshot({ path: `${SHOTS}/complete-1280x800.png` });
    await expect(page.getByTestId("outro")).toBeVisible({ timeout: 30_000 });
    await audit("outro 1280x800");
    await press(page, '[data-testid="outro-skip"]');
    await expect(page.getByTestId("achievement")).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(1200);
    await sweep("reward");

    const cfg = (await (await request.get("/api/config")).json()) as { billing?: boolean };
    if (cfg.billing) {
      await page.evaluate((t) => localStorage.setItem("bz.billing", JSON.stringify({ firstPlayAt: t, cache: null })), new Date(`${DAY}T10:00:00`).getTime() - 30 * 86_400_000);
      await page.goto("/map");
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("bz.features") ?? "{}").billing === true), { timeout: 10_000 }).toBe(true);
      await page.goto("/play/counting-adventure");
      await expect(page.getByTestId("ask-grown-up")).toBeVisible({ timeout: 15_000 });
      await sweep("ask-grown-up");
    } else console.log("[qa] billing off: ask-a-grown-up not tested");
    console.log(`[qa] layout part 2 problems (${problems.length}):\n${problems.join("\n")}`);
    expect(problems).toEqual([]);
  });

  test("off-state contrast: icon vs button and button vs surroundings on several backdrops", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "measurement: desktop");
    test.setTimeout(240_000);
    await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
    await seedState(page, { muted: true, music: true, progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: {}, daily: { days: {}, seen: {}, skills: {}, learned: 3 } } });
    const lum = ([r, g, b]: number[]) => { const f = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
    const cr = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
    const rows: string[] = [];
    const measure = async (where: string) => {
      for (const id of ["music-toggle", "sound-toggle"]) {
        const btn = page.getByTestId(id);
        await page.mouse.move(0, 0);
        const b = (await btn.boundingBox())!;
        const pad = 10;
        const clip = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + 2 * pad, height: b.height + 2 * pad };
        const buf = await page.screenshot({ clip, animations: "disabled" });
        const { data, info: im } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
        const px = (x: number, y: number) => { const i = (Math.round(y) * im.width + Math.round(x)) * im.channels; return [data[i]!, data[i + 1]!, data[i + 2]!]; };
        const ox = b.x - clip.x, oy = b.y - clip.y; // button origin within clip
        const bg = [px(ox + 12, oy + b.height / 2), px(ox + b.width - 12, oy + b.height / 2)];
        let icon = [0, 0, 0], best = -1;
        for (let y = oy + 18; y < oy + b.height - 18; y++) for (let x = ox + 18; x < ox + b.width - 18; x++) { const p = px(x, y); const l = lum(p); if (l > best) { best = l; icon = p; } }
        const around = [px(ox - 6, oy + b.height / 2), px(ox + b.width / 2, Math.max(0, oy - 6))].filter((_, k) => (k === 0 ? ox - 6 >= 0 : oy - 6 >= 0));
        const pressedNow = await btn.getAttribute("aria-pressed");
        const iconVsBg = Math.min(...bg.map((g) => cr(icon, g)));
        const bgVsAround = around.length ? Math.min(...around.flatMap((a) => bg.map((g) => cr(a, g)))) : NaN;
        rows.push(`${where} | ${id} pressed=${pressedNow} | bg rgb(${bg[0]}) | icon rgb(${icon}) | around rgb(${around[0] ?? "-"}) | icon:bg ${iconVsBg.toFixed(2)} | bg:around ${bgVsAround.toFixed(2)}`);
        await sharp(buf).resize({ width: clip.width * 3, kernel: "nearest" }).toFile(`${SHOTS}/contrast-${where.replace(/[^a-z0-9]+/gi, "-")}-${id}.png`);
      }
    };
    const scenes: [string, string, (p: Page) => Promise<void>][] = [
      ["ocean", "/map", async (p) => { await expect(p.getByTestId("map")).toBeVisible(); }],
      ["today", "/today", async (p) => { await expect(p.getByTestId("trail")).toBeVisible(); }],
      ["explore", "/explore", async (p) => { await expect(p.getByTestId("explore")).toBeVisible(); }],
      ["story-counting", "/play/counting-adventure", async (p) => { await expect(p.getByTestId("story")).toBeVisible({ timeout: 20_000 }); }],
      ["play-counting", "/play/counting-adventure", async (p) => { await enterGame(p); await expect(screen(p)).toBeVisible(); }],
      ["onb-pop", "/hello", async (p) => { await beginIfAsked(p); }],
    ];
    for (const [name, url, ready] of scenes) {
      await clearRound(page);
      if (name === "onb-pop") await page.evaluate(() => { const st = JSON.parse(localStorage.getItem("bz.v1") ?? "{}"); st.profile = { ...(st.profile ?? {}), step: "pop" }; localStorage.setItem("bz.v1", JSON.stringify(st)); });
      await page.goto(url);
      await ready(page);
      await page.waitForTimeout(800);
      // off (muted)
      if ((await page.getByTestId("sound-toggle").getAttribute("aria-pressed")) === "true") await press(page, '[data-testid="sound-toggle"]');
      await measure(`${name} all-off`);
      // on
      await press(page, '[data-testid="music-toggle"]');
      await measure(`${name} all-on`);
      await press(page, '[data-testid="sound-toggle"]'); // back to muted for the next scene
    }
    console.log(`[qa] contrast:\n${rows.join("\n")}`);
  });

  test("reduced motion: story still class, buttons work, no transition on press", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "desktop");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await seedState(page, { muted: true, music: true });
    await page.goto("/play/counting-adventure");
    const story = page.getByTestId("story");
    await expect(story).toBeVisible({ timeout: 20_000 });
    await expect(story).toHaveClass(/still/);
    const t = await page.getByTestId("music-toggle").evaluate((e) => { const c = getComputedStyle(e); const p = getComputedStyle(e.parentElement!); return { tr: c.transitionDuration, an: c.animationName, pan: p.animationName }; });
    console.log(`[qa] reduced motion button styles: ${JSON.stringify(t)}`);
    await press(page, '[data-testid="music-toggle"]');
    await expect(page.getByTestId("sound-toggle")).toHaveAttribute("aria-pressed", "true");
    await page.screenshot({ path: `${SHOTS}/reduced-motion-story.png` });
  });

  test("first-run Start screen (before sound is allowed): are the controls there?", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "phone");
    // Force the 'browser needs a tap' path: report AudioContext as suspended and autoplay as disallowed.
    await page.addInitScript(() => {
      (navigator as unknown as { getAutoplayPolicy: () => string }).getAutoplayPolicy = () => "disallowed";
    });
    await seedState(page, {}, {}, true);
    await page.goto("/hello");
    const begin = page.getByTestId("onb-begin");
    await expect(begin).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: `${SHOTS}/onb-start-screen-phone.png` });
    console.log(`[qa] onb Start screen: music-toggle ${await page.getByTestId("music-toggle").count()}, sound-toggle ${await page.getByTestId("sound-toggle").count()}`);
    expect(await page.getByTestId("sound-toggle").count(), "Sound control on the first-run Start screen").toBe(1);
  });
});

test.describe("QA D-054 probe: edges", () => {
  test("story: a tap in the 8px gap between Music and Sound advances the story", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "desktop");
    await seedState(page, { muted: true, music: true });
    await page.goto("/play/counting-adventure");
    const story = page.getByTestId("story");
    await expect(story).toBeVisible({ timeout: 20_000 });
    if (await page.getByTestId("story-begin").isVisible().catch(() => false)) await page.getByTestId("story-begin").click({ force: true });
    await expect(page.getByTestId("story-skip")).toBeVisible({ timeout: 10_000 });
    const m = (await page.getByTestId("music-toggle").boundingBox())!;
    const s = (await page.getByTestId("sound-toggle").boundingBox())!;
    const x = (m.x + m.width + s.x) / 2, y = m.y + m.height / 2;
    console.log(`[qa] gap between buttons: ${(s.x - m.x - m.width).toFixed(1)}px at x=${x.toFixed(1)}`);
    const hit = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x!, y!); return `${e?.tagName}.${e?.getAttribute("class")}`; }, [x, y]);
    const before = Number(await story.getAttribute("data-beat"));
    await page.mouse.click(x, y);
    const after = Number(await story.getAttribute("data-beat"));
    console.log(`[qa] gap hit element ${hit}; beat ${before} -> ${after}`);
    expect(after, "a tap between the two sound buttons must not advance the story").toBe(before);
  });

  test("game story Start gate (sound not yet allowed): controls present", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "phone");
    await page.addInitScript(() => { (navigator as unknown as { getAutoplayPolicy: () => string }).getAutoplayPolicy = () => "disallowed"; });
    await seedState(page, { muted: false, music: true });
    await page.goto("/play/counting-adventure");
    await expect(page.getByTestId("story-begin")).toBeVisible({ timeout: 20_000 });
    await page.screenshot({ path: `${SHOTS}/game-story-begin-phone.png` });
    await expect(page.getByTestId("music-toggle")).toBeVisible();
    await expect(page.getByTestId("sound-toggle")).toBeVisible();
  });

  test("challenge screen (/challenge/<token>, child-facing, friends flag): controls?", async ({ page, request }, info) => {
    test.skip(info.project.name !== "desktop", "desktop");
    const cfg = (await (await request.get("/api/config")).json()) as Record<string, unknown>;
    console.log(`[qa] config: ${JSON.stringify(cfg)}`);
    await seedState(page, { muted: false, music: true });
    await page.goto("/challenge/0123456789abcdef0123456789abcdef");
    await expect(page.getByTestId("challenge")).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/challenge-1280x800.png` });
    console.log(`[qa] challenge: music ${await page.getByTestId("music-toggle").count()}, sound ${await page.getByTestId("sound-toggle").count()}`);
    expect(await page.getByTestId("sound-toggle").count(), "challenge screen has the Sound control").toBe(1);
  });

  test("measurements: stars/level at 360, grown-ups switch targets, map breakpoints 400/401/480/481", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "desktop");
    await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
    await seedState(page, { muted: true, music: true, progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: {}, daily: { days: {}, seen: {}, skills: {}, learned: 3 } } });
    const rows: string[] = [];
    for (const w of [360, 390, 400, 401, 480, 481, 1024]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto("/today");
      await expect(page.getByTestId("trail")).toBeVisible();
      const r = await page.evaluate(() => {
        const v = (sel: string) => { const e = document.querySelector(sel); if (!e) return "absent"; const b = e.getBoundingClientRect(); return getComputedStyle(e).display === "none" || b.width === 0 ? "hidden" : `${b.width.toFixed(0)}x${b.height.toFixed(0)}@${b.x.toFixed(0)}`; };
        return { pill: v(".map-hello"), days: v('[data-testid="days-learning"]'), lock: v('[data-testid="map-grown-ups"]'), progress: v('[data-testid="today-progress"]'), music: v('[data-testid="music-toggle"]'), sound: v('[data-testid="sound-toggle"]'), hs: document.documentElement.scrollWidth > innerWidth };
      });
      rows.push(`map w=${w}: ${JSON.stringify(r)}`);
    }
    for (const w of [360, 390, 481]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto("/play/counting-adventure");
      await enterGame(page);
      await expect(screen(page)).toBeVisible();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const st = document.querySelector(".star-slot svg")!.getBoundingClientRect();
        const lc = document.querySelector('[data-testid="level"]')!;
        return { star: `${st.width.toFixed(1)}x${st.height.toFixed(1)}`, levelFont: getComputedStyle(lc).fontSize, levelBox: `${lc.getBoundingClientRect().width.toFixed(0)}x${lc.getBoundingClientRect().height.toFixed(0)}` };
      });
      rows.push(`play w=${w}: ${JSON.stringify(r)}`);
      await page.screenshot({ path: `${SHOTS}/play-top-zoom-${w}.png`, clip: { x: 0, y: 0, width: w, height: 90 } });
      await page.evaluate(() => { const st = JSON.parse(localStorage.getItem("bz.v1") ?? "{}"); delete st.round; localStorage.setItem("bz.v1", JSON.stringify(st)); });
    }
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/grown-ups");
    const sec = page.getByTestId("sound-settings");
    await expect(sec).toBeVisible();
    for (const id of ["sound-setting-music", "sound-setting-all"]) {
      const inp = (await page.getByTestId(id).boundingBox())!;
      const lab = (await page.getByTestId(id).locator("xpath=..").boundingBox())!;
      const name = await page.getByTestId(id).evaluate((e) => (e as HTMLInputElement).labels?.[0]?.textContent ?? "");
      rows.push(`grown-ups ${id}: input ${inp.width}x${inp.height}, label ${lab.width.toFixed(0)}x${lab.height.toFixed(0)}, name "${name}"`);
    }
    await expect(page.getByRole("switch", { name: /^Music/ })).toHaveCount(1);
    await expect(page.getByRole("switch", { name: /^All sound/ })).toHaveCount(1);
    // QA fix 8: the switch's name is just its label; the explanation is its description. A label click toggles.
    await expect(page.getByTestId("sound-setting-music")).toHaveAccessibleName("Music");
    await expect(page.getByTestId("sound-setting-music")).toHaveAccessibleDescription(/background tune only/);
    await expect(page.getByTestId("sound-setting-all")).toHaveAccessibleName("All sound");
    await page.locator('label[for="sound-setting-music"]').click();
    await expect(page.getByTestId("sound-setting-music")).toBeChecked(); // muted -> Music on turns sound on
    await expect(page.getByTestId("sound-setting-all")).toBeChecked();
    await sec.screenshot({ path: `${SHOTS}/grownups-sound-360.png` });
    console.log(`[qa] measurements:\n${rows.join("\n")}`);
  });
});

test("map top bar just above 480 px: monster pill width 481–760 (before/after)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop");
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  await seedState(page, { muted: true, music: true, progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: {}, daily: { days: {}, seen: {}, skills: {}, learned: 3 } } });
  const rows: string[] = [];
  for (const w of [481, 520, 560, 600, 640, 700, 760]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto("/today");
    await expect(page.getByTestId("trail")).toBeVisible();
    await page.waitForTimeout(300);
    const r = await page.locator(".map-hello").evaluate((el) => {
      const b = el.getBoundingClientRect();
      const n = el.querySelector(".map-hello-name") as HTMLElement;
      const nb = n.getBoundingClientRect();
      return { pill: Math.round(b.width), name: n.textContent, nameW: Math.round(nb.width), clipped: n.scrollWidth > n.clientWidth + 1 || nb.right > b.right + 1, nameDisplay: getComputedStyle(n).display };
    });
    rows.push(`w=${w} ${JSON.stringify(r)}`);
    await page.screenshot({ path: `${SHOTS}/map-top-${w}.png`, clip: { x: 0, y: 0, width: w, height: 90 } });
  }
  console.log(`[qa] pill:\n${rows.join("\n")}`);
});

test("map top bar 481–560 px: every control fully on screen, pill not crushed (captures defect)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop");
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  await seedState(page, { muted: true, music: true, progress: { v: 1, stickers: [], roundsCompleted: 3, skills: {}, levels: {}, daily: { days: {}, seen: {}, skills: {}, learned: 3 } } });
  const bad: string[] = [];
  for (let w = 470; w <= 560; w += 5) {
    await page.setViewportSize({ width: w + (w === 480 ? 1 : 0), height: 800 });
    for (const route of ["/today", "/map"]) {
      await page.goto(route);
      await expect(page.getByTestId("map")).toBeVisible();
      await page.waitForTimeout(250);
      const r = await page.evaluate(() => {
        const W = innerWidth;
        const out: string[] = [];
        for (const id of ["map-grown-ups", "age-badge", "today-progress", "days-learning", "music-toggle", "sound-toggle"]) {
          const e = document.querySelector(`[data-testid="${id}"]`);
          if (!e) continue;
          const b = e.getBoundingClientRect();
          if (b.width && b.right > W + 0.5) out.push(`${id} right ${b.right.toFixed(0)} > ${W}`);
        }
        const p = document.querySelector(".map-hello");
        if (p && getComputedStyle(p).display !== "none") { const b = p.getBoundingClientRect(); if (b.width < 60) out.push(`monster pill ${b.width.toFixed(0)}px wide`); }
        return out;
      });
      for (const x of r) bad.push(`${route} w=${page.viewportSize()!.width}: ${x}`);
    }
  }
  console.log(`[qa] 470–560:\n${bad.join("\n")}`);
  expect(bad).toEqual([]);
});

