import { getWorld, playableWorlds, registry } from "../content/registry";
import type { World } from "../content/types";
import type { DailyLog, DailyPlan, DailyPlanStop } from "../engine/progressSchema";
import { MAX_DAY_ROUNDS, emptyDailyLog } from "../engine/progressSchema";
import type { RoundHooks } from "../game/roundHooks";
import { loadState, saveState } from "../services/storage";
import { type LocalDate, addDays, localDate } from "./date";
import { recordRound, roundsOn } from "./memory";
import { type AgeRange, type PlanInput, litStops, planDay, registryFingerprint, roundSeed, stopWorlds, toStored } from "./planner";
import { getDailySettings } from "./settings";
import { hashSeed } from "../engine/rng";
import { pathFocus } from "../paths/state";
import { planWithPath } from "../paths/plan";

/**
 * Glue between the pure daily rules (planner, memory) and the app: registry, local storage, the clock.
 * Everything here is synchronous and local; nothing blocks play if storage is unavailable.
 */

/** The device's current local date. A function so tests (and page.clock in e2e) control it. */
export const today = (): LocalDate => localDate(new Date());

/** "ages-6-8" → [6, 8]; unknown → the youngest band. */
export function bandOf(ageBand: string | null | undefined): AgeRange {
  const m = ageBand?.match(/^ages-(\d+)-(\d+)$/);
  return m ? [Number(m[1]), Number(m[2])] : [3, 5];
}

export const getLog = (): DailyLog => loadState().progress.daily ?? emptyDailyLog();
function saveLog(daily: DailyLog) {
  const st = loadState();
  saveState({ progress: { ...st.progress, daily } });
}

/**
 * D-052: rounds a day may hold in total, "keep playing" blocks included. Below MAX_DAY_ROUNDS (the log keeps 50 a day),
 * so a round that was already open when a block ended still fits and every block can be finished.
 */
export const DAY_ROUND_CAP = MAX_DAY_ROUNDS - 10;

/** Rounds completed today before the current trail block began: 0 for the daily goal, > 0 in a "keep playing" block. */
export const blockStart = (log: DailyLog, day: LocalDate): number => (log.bonus?.d === day ? log.bonus.f : 0);

function plannerInput(day: LocalDate, log: DailyLog, limit: number): PlanInput {
  const st = loadState();
  return {
    day,
    limit,
    band: bandOf(st.ageBand),
    worlds: playableWorlds(),
    skills: registry.skills,
    levels: st.progress.levels ?? {},
    log,
  };
}

/**
 * D1: today's plan, made once at the first visit of the day and saved. Re-planned only when the daily limit
 * or the registry's worlds change; stops already completed today stay on the trail.
 */
export function ensurePlan(day: LocalDate = today()): DailyPlan {
  const log = getLog();
  const limit = getDailySettings().limit;
  // D-034 PP1: a visible chosen path puts its current world first; choosing another path re-plans (kept stops stay)
  const focus = pathFocus();
  // D-041: a grown-up changing the age group re-plans today's unplayed stops too (played ones stay)
  const base = hashSeed(registryFingerprint(playableWorlds()), "age", loadState().ageBand ?? "");
  const reg = focus ? hashSeed(base, "path", focus.path) : base;
  const old = log.plan;
  // D-052: a "keep playing" block gets its own trail of K stops, planned when it starts (P12)
  const from = blockStart(log, day);
  const sameBlock = !!old && old.day === day && (old.f ?? 0) === from;
  if (old && sameBlock && old.k === limit && old.reg === reg) return old;
  const roundsToday = roundsOn(log, day);
  // P12: an extra block keeps tomorrow's teaser world (shown on the sleep scene) for tomorrow
  const teaser = from > 0 ? tomorrowPreview(day) : null;
  const hold = teaser?.isNew ? [teaser.world.id] : [];
  const input: PlanInput = { ...plannerInput(day, log, limit), ...(from > 0 ? { extra: { after: roundsToday.at(-1)?.w, hold } } : {}) };
  const planned = planDay(input).map(toStored);
  const fresh = planWithPath(planned, focus, input.levels[focus?.world ?? ""] === undefined && log.seen[focus?.world ?? ""] === undefined); // + one owed warm-up stop (D1)
  let stops: DailyPlanStop[] = fresh;
  if (old && sameBlock) {
    const lit = litStops(old.stops, roundsToday.slice(from));
    const kept = old.stops.filter((_, i) => lit[i]);
    stops = [...kept, ...fresh].slice(0, Math.max(limit, kept.length));
  }
  const plan: DailyPlan = from > 0 ? { day, k: limit, reg, stops, f: from } : { day, k: limit, reg, stops };
  saveLog({ ...log, plan });
  return plan;
}

export interface DailyStatus {
  day: LocalDate;
  limit: number;
  /** Completed rounds today (Explore and Again count too), "keep playing" blocks included. */
  done: number;
  /** Completed rounds in the current trail block (= done on a day without "keep playing"). */
  blockDone: number;
  /** In a "keep playing" block (D-052): the daily goal is already done. */
  extra: boolean;
  /** Rounds today may hold before the sleep scene: the daily limit, plus K for each "keep playing". */
  allowance: number;
  locked: boolean;
  /** At the sleep scene: may another "keep playing" block start today? (False only at DAY_ROUND_CAP.) */
  canKeepPlaying: boolean;
  plan: DailyPlan;
  /** Lit stops of the current block's trail. */
  lit: boolean[];
  /** Index of the next unlit stop (−1 when the trail is done). */
  next: number;
  /** Total distinct days with a completed round. */
  learned: number;
}

export function dailyStatus(day: LocalDate = today()): DailyStatus {
  const plan = ensurePlan(day);
  const log = getLog();
  const rounds = roundsOn(log, day);
  const limit = getDailySettings().limit;
  const from = blockStart(log, day);
  const block = rounds.slice(from);
  const lit = litStops(plan.stops, block);
  const allowance = from + limit;
  return {
    day,
    limit,
    done: rounds.length,
    blockDone: block.length,
    extra: from > 0,
    allowance,
    locked: rounds.length >= allowance,
    canKeepPlaying: rounds.length + limit <= DAY_ROUND_CAP,
    plan,
    lit,
    next: lit.indexOf(false),
    learned: log.learned,
  };
}

/** D-052: does "Keep playing" need a grown-up (the parent turned the setting off)? */
export const keepPlayingNeedsGrownUp = (): boolean => !getDailySettings().keepPlaying;

/**
 * D-052 "Keep playing": at the sleep scene, start one more block of K rounds today with its own trail (planned now,
 * from the current state, P12). Needs `grownUp` when the parent turned the setting off. Returns false (nothing
 * changes) when today isn't at its limit, when DAY_ROUND_CAP is reached, or when a grown-up is needed.
 */
export function keepPlaying(opts: { grownUp?: boolean } = {}, day: LocalDate = today()): boolean {
  const st = dailyStatus(day);
  if (!st.locked || !st.canKeepPlaying) return false;
  if (keepPlayingNeedsGrownUp() && !opts.grownUp) return false;
  const log = getLog();
  const n = log.bonus?.d === day ? log.bonus.n + 1 : 1;
  saveLog({ ...log, bonus: { d: day, f: st.done, n } });
  ensurePlan(day);
  return true;
}

/** Is a saved, unfinished round waiting for this world? (A round in progress always finishes.) */
export const hasRoundInProgress = (worldId: string): boolean => loadState().round?.gameId === worldId;

// ---------------------------------------------------------------- active stop (which trail stop started this round)

const ACTIVE_KEY = "bz.daily.active";
interface Active {
  day: LocalDate;
  stop: number;
  world: string;
}
let active: Active | null = null;
export function setActiveStop(stop: number | null, world?: string): void {
  active = stop === null || !world ? null : { day: today(), stop, world };
  try {
    if (active) sessionStorage.setItem(ACTIVE_KEY, JSON.stringify(active));
    else sessionStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* in-memory only */
  }
}
function activeFor(worldId: string, day: LocalDate): number | undefined {
  if (!active) {
    try {
      const raw = sessionStorage.getItem(ACTIVE_KEY);
      const o = raw ? (JSON.parse(raw) as Active) : null;
      if (o && typeof o.stop === "number" && typeof o.world === "string" && typeof o.day === "string") active = o;
    } catch {
      /* ignore */
    }
  }
  return active && active.world === worldId && active.day === day ? active.stop : undefined;
}

// ---------------------------------------------------------------- GameRunner hooks

/** Record a completed round in today's log (called by GameRunner through RoundHooks). */
export function recordCompleted(round: { gameId: string; level: number; maxLevel: number; results: readonly { skillId: string; difficulty: number; firstTry: boolean }[] }, day: LocalDate = today()): void {
  ensurePlan(day); // D1: the plan is made from the start-of-day state, before the first round is logged
  const stop = activeFor(round.gameId, day);
  const plan = getLog().plan;
  const validStop = stop !== undefined && plan?.day === day && plan.stops[stop] && stopWorlds(plan.stops[stop]!).includes(round.gameId) ? stop : undefined;
  saveLog(recordRound(getLog(), { day, world: round.gameId, level: round.level, maxLevel: round.maxLevel, results: round.results, stop: validStop }));
  setActiveStop(null);
}

export const dailyHooks: RoundHooks = {
  seed: (gameId) => {
    const day = today();
    return roundSeed(day, gameId, roundsOn(getLog(), day).filter((r) => r.w === gameId).length);
  },
  stretch: (gameId) => {
    const st = dailyStatus();
    const i = activeFor(gameId, st.day);
    return i !== undefined && !st.lit[i] && st.plan.stops[i]?.k === "stretch";
  },
  onRoundComplete: (r) => recordCompleted(r),
  canPlayAgain: () => !dailyStatus().locked,
};

// ---------------------------------------------------------------- recap + teaser

/** Distinct worlds played on `day`, in the order first played. */
export function worldsPlayed(day: LocalDate = today()): World[] {
  const ids = [...new Set(roundsOn(getLog(), day).map((r) => r.w))];
  return ids.flatMap((id) => getWorld(id) ?? []);
}

/** A peek at tomorrow's plan (deterministic: tomorrow's real plan starts from the same state). */
export function tomorrowPreview(day: LocalDate = today()): { world: World; isNew: boolean } | null {
  const log = getLog();
  const stops = planDay(plannerInput(addDays(day, 1), log, getDailySettings().limit));
  const pick = stops.find((s) => s.kind === "new") ?? stops[0];
  const world = pick ? getWorld(pick.world) : undefined;
  return world ? { world, isNew: pick!.kind === "new" } : null;
}
