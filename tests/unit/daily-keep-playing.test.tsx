import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProvider } from "../../src/app/AppContext";
import { DailyGate } from "../../src/daily/DailyGate";
import { setDailyLimit, setKeepPlaying } from "../../src/daily/settings";
import { dailyStatus, recordCompleted } from "../../src/daily/store";
import { clearState, saveState } from "../../src/services/storage";

/** D-052: the sleep scene's "Keep playing" button, the parent gate when it is switched off, and DailyGate unlocking. */
const play = (gameId = "counting-adventure") =>
  recordCompleted({ gameId, level: 1, maxLevel: 7, results: Array.from({ length: 8 }, () => ({ skillId: "math.count.one-to-one", difficulty: 2, firstTry: true })) });
const gate = () => (
  <AppProvider>
    <DailyGate worldId="glow-cave-hops"><div data-testid="game">game</div></DailyGate>
  </AppProvider>
);
const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(async () => {
  clearState();
  sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 18, 9, 30));
  saveState({ ageBand: "ages-3-5", muted: true });
  await setDailyLimit(3);
  for (let i = 0; i < 3; i++) play();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Keep playing (D-052)", () => {
  it("at the limit DailyGate shows the sleep scene with the button; pressing it unlocks today and leaves for the trail", async () => {
    render(gate());
    expect(screen.queryByTestId("game")).toBeNull();
    expect(screen.queryByTestId("keep-playing")).toBeNull(); // the celebration comes first
    await tick(3000);
    await tick(7000);
    const btn = screen.getByTestId("keep-playing");
    expect(btn.tagName).toBe("BUTTON");
    expect(btn.getAttribute("aria-label")).toMatch(/Keep playing/);
    expect(btn.textContent).toContain("Keep playing");
    fireEvent.click(btn);
    expect(screen.getByTestId("eod-monster").dataset.state).toBe("awake");
    expect(btn.getAttribute("aria-disabled")).toBe("true"); // one press, one block; still focusable (no focus loss)
    fireEvent.click(btn);
    expect(dailyStatus().locked).toBe(true); // the scene stays while the monster wakes up…
    await tick(4000);
    expect(dailyStatus().locked).toBe(false); // …then the extra block starts
    expect(window.location.pathname).toBe("/today");
    cleanup();
    render(gate()); // a fresh /play mount after the block started: the game runs
    expect(screen.getByTestId("game")).toBeTruthy();
  });

  it("switched off by a grown-up: the button opens the parent gate; a wrong answer changes nothing, the right one unlocks", async () => {
    await setKeepPlaying(false);
    render(gate());
    await tick(3000);
    await tick(7000);
    const btn = screen.getByTestId("keep-playing");
    expect(btn.getAttribute("aria-label")).toMatch(/ask a grown-up/);
    expect(btn.textContent).toContain("Ask a grown-up");
    fireEvent.click(btn);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(dailyStatus().locked).toBe(true);
    const q = screen.getByLabelText(/What is/);
    const [a, b] = q.closest("form")!.textContent!.match(/(\d+) × (\d+)/)!.slice(1).map(Number);
    fireEvent.change(q, { target: { value: "1" } });
    fireEvent.click(screen.getByTestId("pa-gate-ok"));
    expect(dailyStatus().locked).toBe(true);
    fireEvent.change(screen.getByLabelText(/What is/), { target: { value: String(a! * b!) } });
    fireEvent.click(screen.getByTestId("pa-gate-ok"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByTestId("eod-monster").dataset.state).toBe("awake");
    await tick(4000);
    expect(dailyStatus().locked).toBe(false);
  });

  it("Escape closes the parent gate without unlocking", async () => {
    await setKeepPlaying(false);
    render(gate());
    await tick(3000);
    await tick(7000);
    fireEvent.click(screen.getByTestId("keep-playing"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(dailyStatus().locked).toBe(true);
  });
});
