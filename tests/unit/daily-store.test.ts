import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearState, loadState, saveState } from "../../src/services/storage";
import { DAY_ROUND_CAP, bandOf, dailyHooks, dailyStatus, ensurePlan, keepPlaying, keepPlayingNeedsGrownUp, recordCompleted, setActiveStop, today, tomorrowPreview } from "../../src/daily/store";
import { DAILY_LIMIT, getDailySettings, setDailyLimit, setDailySettingsAdapter, setKeepPlaying, localSettingsAdapter } from "../../src/daily/settings";
import { MAX_DAY_ROUNDS, parseDailyLog } from "../../src/engine/progressSchema";
import { roundSeed } from "../../src/daily/planner";

const result = (firstTry = true) => ({ skillId: "math.count.one-to-one", difficulty: 2, firstTry });
const play = (gameId = "counting-adventure") => recordCompleted({ gameId, level: 1, maxLevel: 7, results: Array.from({ length: 8 }, () => result()) });

beforeEach(() => {
  clearState();
  sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 18, 9, 30)); // 18 Nov 2026, 09:30 local
  saveState({ ageBand: "ages-3-5" });
});
afterEach(() => {
  vi.useRealTimers();
  setDailySettingsAdapter(localSettingsAdapter);
});

describe("daily settings", () => {
  it("defaults to 5 and clamps the parent setting to 3–10", async () => {
    expect(getDailySettings().limit).toBe(5);
    expect(await setDailyLimit(1)).toBe(DAILY_LIMIT.min);
    expect(await setDailyLimit(42)).toBe(DAILY_LIMIT.max);
    expect(await setDailyLimit(7)).toBe(7);
    expect(loadState().dailyLimit).toBe(7);
  });
  it("goes through a swappable adapter (account settings later); a failing adapter never blocks play", () => {
    setDailySettingsAdapter({ read: () => { throw new Error("offline"); }, write: () => undefined });
    expect(getDailySettings().limit).toBe(5);
  });
});

describe("daily limit", () => {
  it("counts completed rounds per local date and locks at the limit", async () => {
    await setDailyLimit(3);
    expect(dailyStatus()).toMatchObject({ day: "2026-11-18", done: 0, limit: 3, locked: false });
    play();
    play("glow-cave-hops"); // an Explore play counts too
    expect(dailyStatus().locked).toBe(false);
    expect(dailyHooks.canPlayAgain!()).toBe(true);
    play();
    expect(dailyStatus()).toMatchObject({ done: 3, locked: true });
    expect(dailyHooks.canPlayAgain!()).toBe(false);
  });

  it("unlocks after local midnight with a new plan (date rollover)", async () => {
    await setDailyLimit(3);
    for (let i = 0; i < 3; i++) play();
    expect(dailyStatus().locked).toBe(true);
    vi.setSystemTime(new Date(2026, 10, 18, 23, 59, 59));
    expect(dailyStatus().locked).toBe(true);
    vi.setSystemTime(new Date(2026, 10, 19, 0, 0, 1));
    expect(today()).toBe("2026-11-19");
    const s = dailyStatus();
    expect(s).toMatchObject({ day: "2026-11-19", done: 0, locked: false, learned: 1 });
    expect(s.plan.day).toBe("2026-11-19");
    expect(s.lit.every((x) => !x)).toBe(true);
  });

  it("a lowered limit locks immediately; a raised one unlocks (parent decision)", async () => {
    play();
    play();
    await setDailyLimit(3);
    expect(dailyStatus().locked).toBe(false);
    play();
    expect(dailyStatus().locked).toBe(true);
    await setDailyLimit(4);
    expect(dailyStatus().locked).toBe(false);
    expect(dailyStatus().plan.stops).toHaveLength(4);
  });
});

describe("keep playing after the daily goal (D-052)", () => {
  const reachLimit = async (k = 3) => {
    await setDailyLimit(k);
    for (let i = 0; i < k; i++) play(i % 2 ? "glow-cave-hops" : "counting-adventure");
    expect(dailyStatus().locked).toBe(true);
  };

  it("the setting is on by default, stored on the device, and survives the limit setting", async () => {
    expect(getDailySettings()).toEqual({ limit: 5, keepPlaying: true });
    expect(await setKeepPlaying(false)).toBe(false);
    expect(loadState().keepPlaying).toBe(false);
    await setDailyLimit(4);
    expect(getDailySettings()).toEqual({ limit: 4, keepPlaying: false });
    setDailySettingsAdapter({ read: () => { throw new Error("offline"); }, write: () => undefined });
    expect(getDailySettings().keepPlaying).toBe(true); // a failing adapter falls back to the defaults
  });

  it("only works at the sleep scene", async () => {
    await setDailyLimit(3);
    play();
    expect(keepPlaying()).toBe(false);
    expect(loadState().progress.daily!.bonus).toBeUndefined();
  });

  it("unlocks one more block of K rounds with its own trail; the sleep scene returns when it is used up", async () => {
    await reachLimit(3);
    expect(dailyStatus().canKeepPlaying).toBe(true);
    const teaser = tomorrowPreview()!; // what the sleep scene shows
    expect(teaser.isNew).toBe(true);
    expect(keepPlaying()).toBe(true);
    let s = dailyStatus();
    expect(s).toMatchObject({ done: 3, blockDone: 0, extra: true, allowance: 6, locked: false });
    expect(dailyHooks.canPlayAgain!()).toBe(true); // GameRunner's "Again" and DailyGate follow `locked`
    expect(s.plan).toMatchObject({ day: "2026-11-18", k: 3, f: 3 });
    expect(s.plan.stops).toHaveLength(3);
    expect(s.lit).toEqual([false, false, false]);
    expect(s.plan.stops[0]!.w).not.toBe("counting-adventure"); // P12: not the world played last
    // P12: tomorrow's teaser (a brand-new world on the sleep scene) stays a surprise
    for (const st of s.plan.stops) expect(st.o ?? [st.w]).not.toContain(teaser.world.id);
    expect(loadState().progress.daily!.bonus).toEqual({ d: "2026-11-18", f: 3, n: 1 });
    // the block's plan is made once (D1) and its stops light as before
    const stops = s.plan.stops;
    setActiveStop(0, stops[0]!.w);
    play(stops[0]!.w);
    s = dailyStatus();
    expect(s.plan.stops).toEqual(stops);
    expect(s).toMatchObject({ done: 4, blockDone: 1, locked: false });
    expect(s.lit[0]).toBe(true);
    // seeds keep counting today's rounds: new content for a repeat
    expect(dailyHooks.seed!("counting-adventure")).toBe(roundSeed("2026-11-18", "counting-adventure", 2));
    play();
    play("glow-cave-hops");
    s = dailyStatus();
    expect(s).toMatchObject({ done: 6, blockDone: 3, locked: true, canKeepPlaying: true });
    expect(dailyHooks.canPlayAgain!()).toBe(false);
    // and again
    expect(keepPlaying()).toBe(true);
    expect(dailyStatus()).toMatchObject({ allowance: 9, blockDone: 0, locked: false });
    expect(loadState().progress.daily!.bonus).toEqual({ d: "2026-11-18", f: 6, n: 2 });
  });

  it("with the setting off, only a grown-up can allow it", async () => {
    await setKeepPlaying(false);
    await reachLimit(3);
    expect(keepPlayingNeedsGrownUp()).toBe(true);
    expect(keepPlaying()).toBe(false);
    expect(dailyStatus().locked).toBe(true);
    expect(keepPlaying({ grownUp: true })).toBe(true);
    expect(dailyStatus().locked).toBe(false);
    await setKeepPlaying(true);
    expect(keepPlayingNeedsGrownUp()).toBe(false);
  });

  it("a new local day resets it: the daily goal and a fresh plan without the extra block", async () => {
    await reachLimit(3);
    keepPlaying();
    play();
    vi.setSystemTime(new Date(2026, 10, 19, 7, 0));
    const s = dailyStatus();
    expect(s).toMatchObject({ day: "2026-11-19", done: 0, blockDone: 0, extra: false, allowance: 3, locked: false });
    expect(s.plan.f).toBeUndefined();
    expect(s.plan.day).toBe("2026-11-19");
    for (let i = 0; i < 3; i++) play();
    expect(dailyStatus().locked).toBe(true); // the old bonus doesn't carry over
  });

  it(`stops offering more at ${DAY_ROUND_CAP} rounds a day, so the stored day log (≤ ${MAX_DAY_ROUNDS} rounds) stays valid`, async () => {
    await reachLimit(10);
    let blocks = 0;
    while (keepPlaying()) {
      blocks++;
      for (let i = 0; i < 10; i++) play(i % 2 ? "glow-cave-hops" : "counting-adventure");
    }
    expect(blocks).toBe(3);
    expect(dailyStatus()).toMatchObject({ done: DAY_ROUND_CAP, locked: true, canKeepPlaying: false });
    const log = loadState().progress.daily!;
    expect(parseDailyLog(JSON.parse(JSON.stringify(log)))).toEqual(log);
  });

  it("a parent changing the limit mid-block re-plans the block, keeping its completed stops", async () => {
    await reachLimit(3);
    keepPlaying();
    const first = dailyStatus().plan.stops[0]!;
    setActiveStop(0, first.w);
    play(first.w);
    await setDailyLimit(5);
    const s = dailyStatus();
    expect(s).toMatchObject({ allowance: 8, blockDone: 1, locked: false });
    expect(s.plan.stops).toHaveLength(5);
    expect(s.plan.stops[0]).toEqual(first);
    expect(s.lit[0]).toBe(true);
  });
});

describe("today's plan", () => {
  it("is made once per day (D1) and saved", () => {
    const a = ensurePlan();
    expect(loadState().progress.daily?.plan).toEqual(a);
    play();
    expect(ensurePlan()).toBe(loadState().progress.daily!.plan); // unchanged after playing
    expect(ensurePlan().stops).toEqual(a.stops);
  });
  it("re-plans when the limit changes but keeps stops already completed", async () => {
    const first = ensurePlan().stops[0]!;
    setActiveStop(0, first.w);
    play(first.w);
    await setDailyLimit(8);
    const s = dailyStatus();
    expect(s.plan.stops).toHaveLength(8);
    expect(s.plan.stops[0]).toEqual(first);
    expect(s.lit[0]).toBe(true);
  });
  it("lights the trail stop the round started from", () => {
    const stops = ensurePlan().stops;
    const i = stops.length - 2;
    setActiveStop(i, stops[i]!.w);
    play(stops[i]!.w);
    expect(dailyStatus().lit[i]).toBe(true);
    expect(loadState().progress.daily!.days["2026-11-18"]![0]!.s).toBe(i);
  });
});

describe("GameRunner hooks", () => {
  it("seed: seedForDay per world and per repeat within the day", () => {
    expect(dailyHooks.seed!("counting-adventure")).toBe(roundSeed("2026-11-18", "counting-adventure", 0));
    play();
    expect(dailyHooks.seed!("counting-adventure")).toBe(roundSeed("2026-11-18", "counting-adventure", 1));
  });
  it("stretch: only for a round started from an unlit stretch stop", () => {
    saveState({ progress: { ...loadState().progress, levels: { "counting-adventure": 2 }, daily: { days: {}, seen: { "counting-adventure": "2026-11-17" }, skills: {}, learned: 1 } } });
    const stops = ensurePlan().stops;
    const i = stops.findIndex((s) => s.k === "stretch");
    expect(i).toBeGreaterThan(0);
    expect(dailyHooks.stretch!(stops[i]!.w)).toBe(false); // not started from the trail
    setActiveStop(i, stops[i]!.w);
    expect(dailyHooks.stretch!(stops[i]!.w)).toBe(true);
    play(stops[i]!.w);
    setActiveStop(i, stops[i]!.w);
    expect(dailyHooks.stretch!(stops[i]!.w)).toBe(false); // already done
  });
});

describe("helpers", () => {
  it("bandOf parses stored age bands", () => {
    expect(bandOf("ages-6-8")).toEqual([6, 8]);
    expect(bandOf(null)).toEqual([3, 5]);
  });
  it("tomorrow's teaser is the plan tomorrow will actually start from", () => {
    play();
    const t = tomorrowPreview();
    expect(t).not.toBeNull();
    vi.setSystemTime(new Date(2026, 10, 19, 8, 0));
    const stops = ensurePlan().stops;
    expect((stops.find((s) => s.k === "new") ?? stops[0])!.w).toBe(t!.world.id);
  });
  it("a corrupted daily log never wipes the rest of the progress", async () => {
    localStorage.setItem("bz.v1", JSON.stringify({ progress: { v: 1, stickers: ["counting-champ"], roundsCompleted: 2, skills: {}, daily: { bogus: true } } }));
    vi.resetModules(); // fresh storage module = fresh read from localStorage
    const fresh = await import("../../src/services/storage");
    expect(fresh.loadState().progress.stickers).toEqual(["counting-champ"]);
    expect(fresh.loadState().progress.daily).toBeUndefined();
  });
});
