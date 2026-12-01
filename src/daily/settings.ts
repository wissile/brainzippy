import { DAILY_LIMIT, clampDailyLimit, loadState, saveState } from "../services/storage";

/**
 * Daily-learning settings behind one small adapter, so the storage can move to the parent account
 * (GET/PUT /api/children/:id/settings) without touching the UI. Today: this device only.
 * Changing them is a grown-up action: the UI shows them only behind the parent gate.
 */
export interface DailySettings {
  /** Completed rounds per local day before play pauses until tomorrow (3–10, default 5). */
  limit: number;
  /** After the daily goal, the child may tap "Keep playing" for one more block (D-052). Off = a grown-up must allow it. Default on. */
  keepPlaying: boolean;
}
export interface DailySettingsAdapter {
  read(): DailySettings;
  write(next: DailySettings): void | Promise<void>;
}

export { DAILY_LIMIT };
export const clampLimit = clampDailyLimit;
export const DEFAULT_DAILY_SETTINGS: DailySettings = { limit: DAILY_LIMIT.default, keepPlaying: true };

/** Local adapter: the settings live in the device's guest state (cleared by "Delete all progress"). */
export const localSettingsAdapter: DailySettingsAdapter = {
  read: () => {
    const st = loadState();
    return { limit: clampDailyLimit(st.dailyLimit), keepPlaying: st.keepPlaying !== false };
  },
  write: (next) => {
    saveState({ dailyLimit: clampDailyLimit(next.limit), keepPlaying: next.keepPlaying !== false });
  },
};

let adapter: DailySettingsAdapter = localSettingsAdapter;

/** Swap the storage (e.g. an account-backed adapter that caches locally and PUTs to the Worker). */
export function setDailySettingsAdapter(next: DailySettingsAdapter): void {
  adapter = next;
}

export const getDailySettings = (): DailySettings => {
  try {
    const s = adapter.read();
    return { limit: clampDailyLimit(s.limit), keepPlaying: s.keepPlaying !== false };
  } catch {
    return { ...DEFAULT_DAILY_SETTINGS }; // settings must never block play
  }
};

export async function setDailyLimit(limit: number): Promise<number> {
  const clamped = clampDailyLimit(limit);
  await adapter.write({ ...getDailySettings(), limit: clamped });
  return clamped;
}

/** Grown-up setting (D-052): may the child keep playing after the daily goal without asking? */
export async function setKeepPlaying(on: boolean): Promise<boolean> {
  await adapter.write({ ...getDailySettings(), keepPlaying: on });
  return on;
}
