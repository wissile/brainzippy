import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import { AREA, HISTORY, LETTERS, NAMES, PART_NAME, type Part, ROUTES, city, hubAt, routeNameAt, cityAt, millions, moveCard, ratioPair, shownLat, shownLon, withName } from "./data";
import { IDEAS, MAPJOB_TEXT, MAP_TOOL, callTimes } from "./generator";
import {
  KM_PER_DEG, type Mode, spanSlips, cap, convert, eastDeg, fmtCoord, fmtDiff, fmtLat, fmtLon, fmtTime, fmtUtc, gameOf, idLat, idLon, isLate, modeOf, p, regionOf, spanDeg, wrap24,
} from "./logic";

/**
 * Helper (Gloop, Yonder's apprentice, who learned the hard way that a globe won't flatten), praise and worked models —
 * pure, unit-tested. Round-start lines explain the METHOD of the item's inner game (and each new idea the first time
 * it appears in a round, via `explainKey`). First-miss lines are diagnosed from the wrong answer (`diagnose`): each
 * names the likely misconception and points at the method without giving the answer, and never fits a wrong option.
 * The second miss shows `modelSteps(ex)` on the board, one line per runner step, with the answer filled in to confirm.
 */
type Ex = Pick<Exercise, "params" | "answer">;

/** The new ideas an exercise practises (mirrors generator.ideaOf, from the exercise's params and answer). */
export function ideasOfItem(ex: Ex): string[] {
  const mode = modeOf(ex);
  if (mode === "span") return p(ex, "km") ? ["span", "km"] : ["span"];
  if (mode === "clock" || mode === "call") return p(ex, "half") ? [mode, "half"] : [mode];
  if (mode === "desk") {
    const items = ex.answer.kind === "match" ? ex.answer.items.map((i) => i.id) : [];
    return ["desk", ...(items.includes("time") ? ["deskTime"] : []), ...(items.includes("route") ? ["deskRoute"] : []), ...(items.includes("map") ? ["mapjob"] : []), ...(p(ex, "half") ? ["half"] : [])];
  }
  return [mode];
}
/** GameRunner `helper.explainKey`: each inner game the first time it appears in a round, and each idea new at the item's level. */
export function explainKey(ex: Ex): string {
  const fresh = IDEAS[p(ex, "lv")] ?? [];
  const isNew = ideasOfItem(ex).filter((i) => fresh.includes(i));
  return isNew.length ? `new:${modeOf(ex)}:${isNew.join("+")}` : `game:${gameOf(ex)}`;
}
/**
 * Explanation line id for the item: the idea that is new at the item's level. For the World Desk it names the row that is
 * new on the card at this level, and a neutral whole-card line when nothing on it is new (review M5, unit-tested).
 */
export function explainFor(ex: Ex): string {
  const ideas = ideasOfItem(ex);
  const fresh = IDEAS[p(ex, "lv")] ?? [];
  const isFresh = (i: string) => ideas.includes(i) && fresh.includes(i);
  if (modeOf(ex) === "desk") {
    for (const [idea, line] of [["desk", "desk"], ["deskTime", "deskTime"], ["deskRoute", "deskRoute"], ["mapjob", "deskMap"], ["half", "half"]] as const)
      if (isFresh(idea)) return `gw.help.${line}`;
    return "gw.help.deskAll";
  }
  if (isFresh("half")) return "gw.help.half";
  if (modeOf(ex) === "span" && p(ex, "km")) return "gw.help.km";
  return `gw.help.${modeOf(ex)}`;
}

const asMatch = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : null);
/** The first item placed wrongly in a match answer (accepted alternatives count as right). */
export function firstWrong(ex: Ex, value: unknown): { item: string; chose: string } | null {
  const a = ex.answer, v = asMatch(value);
  if (a.kind !== "match" || !v) return null;
  for (const it of a.items) {
    const chose = v[it.id];
    if (chose === undefined) continue;
    if (chose !== a.pairs[it.id] && !(a.accept?.[it.id] ?? []).includes(chose)) return { item: it.id, chose };
  }
  return null;
}
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;
/** Which way a wrong pin is off: hemisphere north/south, east/west, both, or the same quarter of the map. */
function pinWhy(right: string, chose: string): "ns" | "ew" | "both" | "near" {
  const r = city(right.slice(4)), c = city(chose.slice(4));
  const ns = Math.sign(shownLat(r)) !== Math.sign(shownLat(c)), ew = Math.sign(shownLon(r)) !== Math.sign(shownLon(c));
  return ns && ew ? "both" : ns ? "ns" : ew ? "ew" : "near";
}

/** Typical wrong clock answers for a clock item, in the order they are checked. */
export function clockMistakes(ex: Pick<Exercise, "params">): { value: number; why: string }[] {
  const f = cityAt(p(ex, "f")), t = cityAt(p(ex, "t")), h = p(ex, "h");
  const right = convert(h, f, t), diff = t.utc - f.utc;
  const out: { value: number; why: string }[] = [
    { value: wrap24(h), why: "same" },
    { value: wrap24(h - diff), why: "wrongway" },
  ];
  if (f.utc !== 0) out.push({ value: wrap24(h + t.utc), why: "oneOffset" });
  if (!Number.isInteger(diff)) out.push({ value: wrap24(h + Math.trunc(diff)), why: "dropMinutes" }, { value: wrap24(h + Math.round(diff)), why: "dropMinutes" });
  out.push({ value: wrap24(right + 1), why: "count" }, { value: wrap24(right - 1), why: "count" });
  const seen: number[] = [right];
  return out.filter((x) => (seen.some((s) => near(s, x.value)) ? false : (seen.push(x.value), true)));
}
/** Typical wrong latitude spans (degrees or km). */
export const spanMistakes = (ex: Pick<Exercise, "params">) => spanSlips(cityAt(p(ex, "a")), cityAt(p(ex, "b")), !!p(ex, "km"));
/** Typical wrong "how many Greenlands" answers for the item's pair (shown one-decimal areas). */
export function ratioMistakes(ex: Pick<Exercise, "params">): { value: number; tol: number; why: string }[] {
  const big = millions(ratioPair(p(ex, "q")).area), g = millions(AREA.greenland);
  return [
    { value: 1, tol: 0.4, why: "ratio.looks" },
    { value: big - g, tol: 0.6, why: "ratio.subtract" },
    { value: big * g, tol: 1.5, why: "ratio.multiply" },
    { value: g / big, tol: 0.05, why: "ratio.flipped" },
  ];
}

/** The misconception a wrong answer most likely shows (hint key suffix), or null when it isn't a typical one. */
export function diagnose(ex: Ex, value: unknown): string | null {
  const mode = modeOf(ex);
  const n = typeof value === "number" ? value : NaN;
  const pick = (fam: string, keys: readonly string[]) => (typeof value === "string" && keys.includes(value) ? `${fam}.${value}` : null);
  switch (mode) {
    case "pair": {
      // "latitude is never more than 90°" only tells the swap apart when the longitude is over 90° (review LOW 5)
      const d = pick("pair", ["swap", "ns", "ew"]);
      return d === "pair.swap" && Math.abs(shownLon(cityAt(p(ex, "c")))) <= 90 ? "pair.swapRead" : d;
    }
    case "plot": {
      const v = asMatch(value);
      if (!v) return null;
      const la = idLat(v.lat), lo = idLon(v.lon), tla = p(ex, "la"), tlo = p(ex, "lo");
      if (Math.abs(la) === Math.abs(tlo) && Math.abs(lo) === Math.abs(tla) && Math.abs(la) !== Math.abs(tla)) return "plot.swap";
      if (la !== tla) return la === 0 ? "plot.zeroLat" : la === -tla ? "plot.ns" : "plot.countLat";
      if (lo !== tlo) return lo === 0 ? "plot.zeroLon" : lo === -tlo ? "plot.ew" : "plot.countLon";
      return null;
    }
    case "span": {
      const tol = p(ex, "km") ? 0.6 * KM_PER_DEG : 0.6;
      return spanMistakes(ex).find((x) => near(x.value, n, tol))?.why ?? null;
    }
    case "meridian": {
      const v = p(ex, "v");
      const k = typeof value === "string" ? value : "";
      if (v === 0) return k === "parallel" ? "meridian.parallel" : k === "swap" ? "meridian.swapLon" : null;
      if (v === 1) return k === "swap" ? "meridian.swapLat" : k === "only" ? "meridian.only" : null;
      return k === "poles" ? "meridian.poles" : k === "same" ? "meridian.same" : null;
    }
    case "clock": {
      const w = clockMistakes(ex).find((x) => near(x.value, n));
      return w ? `clock.${w.why}` : null;
    }
    case "call": return pick("call", ["wrongway", "same"]);
    case "exception": {
      const v = p(ex, "v");
      const k = typeof value === "string" ? value : "";
      if (v === 0) return k === "strips" ? "exc.chinaStrips" : k === "cities" ? "exc.chinaCities" : null;
      if (v === 1) return k === "drop" ? "exc.indiaDrop" : k === "wrongway" ? "exc.wrongway" : null;
      if (v === 2) return k === "drop" ? "exc.nepalDrop" : k === "wrongway" ? "exc.wrongway" : null;
      return k === "strips" ? "exc.strips" : k === "own" ? "exc.ownTime" : null;
    }
    case "peel": {
      const v = p(ex, "v");
      return pick("peel", v === 0 ? ["flat", "harder"] : v === 1 ? ["equator", "none"] : ["perfect", "careful"]);
    }
    case "truesize": return pick("size", p(ex, "v") === 0 ? ["greenland", "same"] : ["real", "mistake"]);
    case "ratio": return ratioMistakes(ex).find((x) => near(x.value, n, x.tol))?.why ?? null;
    case "mapjob": {
      if (typeof value !== "string") return null;
      const job = (["poster", "sail", "whole", "string"] as const)[p(ex, "v")] ?? "poster";
      return `map.${job}.${value}`;
    }
    case "pushpull": {
      const w = firstWrong(ex, value);
      if (!w) return null;
      const f = moveCard(w.item)?.factor;
      return f ? `pp.${f}As${cap(w.chose)}` : null;
    }
    case "reasons": {
      if (!Array.isArray(value) || ex.answer.kind !== "set") return null;
      const sel = value as string[], right = ex.answer.correct;
      if (sel.some((s) => !right.includes(s))) return "reasons.fact";
      return sel.length === 1 ? "reasons.one" : "reasons.missed";
    }
    case "history": {
      if (typeof value !== "string") return null;
      const h = HISTORY[p(ex, "h")];
      return h && value !== h.factor ? `hist.${h.id}.${value}` : null;
    }
    case "source": {
      const w = firstWrong(ex, value);
      if (!w || ex.answer.kind !== "match") return null;
      return `source.${pinWhy(ex.answer.pairs[w.item]!, w.chose)}`;
    }
    case "closure": {
      if (!Array.isArray(value) || ex.answer.kind !== "set") return null;
      const sel = value as string[], right = ex.answer.correct;
      const closed = ROUTES[p(ex, "r")]!;
      // missed only the wheels: with the Pacific closed their spokes are late (indirect); with the Atlantic closed the
      // wheels' own last leg is (direct), so each case gets the hint that matches the worked model
      if (right.includes("wheels") && !sel.includes("wheels") && sel.every((s) => right.includes(s))) return closed === "atlantic" ? "closure.wheelsDirect" : "closure.wheels";
      if (sel.includes("wheels") && !right.includes("wheels")) return "closure.wheelsRail";
      if (sel.some((s) => !right.includes(s))) return closed === "rail" ? "closure.otherRail" : "closure.other";
      return sel.length === 1 && right.length > 1 ? "closure.one" : closed === "rail" ? "closure.missedRail" : "closure.missed";
    }
    case "madewhere": return pick("made", p(ex, "v") === 0 ? ["sold", "one"] : ["far", "local"]);
    case "desk": {
      const w = firstWrong(ex, value);
      if (!w || ex.answer.kind !== "match") return null;
      if (w.item.startsWith("pin")) return `desk.pin.${pinWhy(ex.answer.pairs[w.item]!, w.chose)}`;
      if (w.item === "time") return w.chose === "t-wrongway" ? "desk.time.wrongway" : w.chose === "t-same" ? "desk.time.same" : null;
      if (w.item === "route") return w.chose === "r-same" ? "desk.route.same" : "desk.route.long";
      if (w.item === "map") return `desk.map.${p(ex, "v") === 0 ? "poster" : "sail"}.${w.chose.slice(2)}`;
      return null;
    }
  }
}

/** First-miss line, diagnosed from what the child entered or chose (falls back to the method explanation). */
export function hintFor(st: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const d = diagnose(st.exercise, st.lastAnswer);
  return d ? `gw.hint.${d}` : explainFor(st.exercise);
}

/** After a fix, the praise names what was fixed in that inner game's own words (review LOW 4). */
export const FIXED_PRAISE: Record<Mode, string> = {
  pair: "dive", plot: "dive", span: "span", meridian: "lines",
  clock: "zone", call: "zone", exception: "real",
  peel: "peel", truesize: "peel", ratio: "peel", mapjob: "peel",
  pushpull: "move", reasons: "move", history: "move",
  source: "crates", closure: "trade", madewhere: "trade",
  desk: "desk",
};
/**
 * Praise the process the item needed (never speed or ability), chosen from the item and the state: after the worked
 * model it names checking the model; after a hint it names the fix; on a first try it names the method.
 */
export function praiseFor(ex: Pick<Exercise, "params" | "answer">, st?: Pick<ExerciseState, "hintStage" | "attempts">): string[] {
  if (st?.hintStage === 2) return ["gw.praise.model"];
  if (st && st.attempts > 1) return [`gw.praise.fixed.${FIXED_PRAISE[modeOf(ex)]}`];
  const mode = modeOf(ex);
  switch (mode) {
    case "span": {
      const a = cityAt(p(ex, "a")), b = cityAt(p(ex, "b"));
      if (p(ex, "km")) return ["gw.praise.km"];
      return [Math.sign(shownLat(a)) !== Math.sign(shownLat(b)) ? "gw.praise.spanAdd" : "gw.praise.spanSub"];
    }
    case "clock": case "call": return [p(ex, "half") ? "gw.praise.half" : `gw.praise.${mode}`];
    default: return [`gw.praise.${mode}`];
  }
}

/** The method card shown on the board after a first miss. */
export function methodFor(ex: Ex): string {
  switch (modeOf(ex)) {
    case "pair": return "Latitude first: how far north or south of the equator. Then longitude: how far east or west of the prime meridian.";
    case "plot": return "Start at 0°, 0°. Latitude moves the flag north or south; longitude moves it east or west. Each grid line is 10°.";
    case "span": return p(ex, "km")
      ? "Find the degrees of latitude apart (add across the equator, subtract on the same side), then multiply by 111 km."
      : "Same side of the equator: subtract. Opposite sides: add, because you cross the equator.";
    case "meridian": return "Longitude lines run from pole to pole and meet at the poles. Latitude lines are east–west rings that never meet.";
    case "clock": return "Find the difference between the two UTC numbers. The bigger number is ahead: turn the clock forward to it, back from it. Past midnight, it's the next day.";
    case "call": return "Turn the pen pal's time back into Yonder's time: subtract the difference if the pen pal is ahead, add it if behind.";
    case "exception": return "Real time zones follow borders that countries choose. Most are whole hours from UTC, but not all.";
    case "peel": return "A globe's surface is curved. To make it flat, a map must stretch, squash or split something.";
    case "truesize": return "Mercator keeps compass directions true, so a sailor's bearing is a straight line, but it stretches sizes more and more toward the poles. Trust real areas.";
    case "ratio": return "How many times bigger: divide the big area by the small one.";
    case "mapjob": return "Equal-area maps keep sizes fair. Mercator keeps compass bearings straight. Only a globe keeps everything.";
    case "pushpull": return "Push: about the place people leave. Pull: about the place they go to. Obstacle: something that makes the move harder.";
    case "reasons": return "A reason answers 'why did they move?'. The letter says 'because' before each one.";
    case "history": return "Ask: is it about the old place (push), the new place (pull), or the journey (obstacle)?";
    case "source": return "Read each crate's latitude (north or south) first, then its longitude (east or west), and find that pin.";
    case "closure": return "Follow each part's route. A part is late if its route uses the closed one, or if it's built from a part that is late.";
    case "madewhere": return "Follow the arrows: parts come from many places, so a problem far away can reach the shop.";
    case "desk": return "Check each line on its own: coordinates, then the time difference, then the shorter way round in degrees of longitude, then the map.";
  }
}

const tol = (x: number) => Math.round(x * 100) / 100;
/** Worked model (second miss): one line per runner step. */
export function modelSteps(ex: Ex): string[] {
  const mode: Mode = modeOf(ex);
  switch (mode) {
    case "pair": {
      const c = cityAt(p(ex, "c"));
      const la = shownLat(c), lo = shownLon(c);
      return [`Latitude: ${c.name} is ${Math.abs(la)}° ${la > 0 ? "north" : "south"} of the equator → ${fmtLat(la)}.`, `Longitude: ${Math.abs(lo)}° ${lo > 0 ? "east" : "west"} of the prime meridian → ${fmtLon(lo)}.`, `So: ${fmtCoord(la, lo)}.`];
    }
    case "plot": {
      const la = p(ex, "la"), lo = p(ex, "lo");
      return [`From 0°, 0° go ${la > 0 ? "north" : "south"} ${Math.abs(la) / 10} grid lines: ${fmtLat(la)}.`, `Then ${lo > 0 ? "east" : "west"} ${Math.abs(lo) / 10} grid lines: ${fmtLon(lo)}.`, `The flag is at ${fmtCoord(la, lo)}.`];
    }
    case "span": {
      const a = cityAt(p(ex, "a")), b = cityAt(p(ex, "b"));
      const la = shownLat(a), lb = shownLat(b), deg = spanDeg(a, b);
      const opposite = Math.sign(la) !== Math.sign(lb);
      const s1 = opposite ? `Opposite sides of the equator: add. ${Math.abs(la)} + ${Math.abs(lb)} = ${deg}°.` : `Same side of the equator: subtract. ${Math.max(Math.abs(la), Math.abs(lb))} − ${Math.min(Math.abs(la), Math.abs(lb))} = ${deg}°.`;
      return p(ex, "km") ? [s1, `${deg} × 111 km = ${deg * KM_PER_DEG} km.`] : [s1];
    }
    case "meridian": {
      const v = p(ex, "v");
      return v === 0
        ? ["Follow one longitude line on the globe.", "It runs from the North Pole to the South Pole, and every longitude line meets it at both poles."]
        : v === 1
          ? ["Follow one latitude line on the globe.", "It's a ring running east–west; the rings get smaller toward the poles and never meet."]
          : ["Longitude lines meet at the poles.", "So they are farthest apart at the equator."];
    }
    case "clock": {
      const f = cityAt(p(ex, "f")), t = cityAt(p(ex, "t")), h = p(ex, "h");
      const d = t.utc - f.utc, r = convert(h, f, t);
      return [`${t.name} ${fmtUtc(t.utc)} − ${f.name} ${fmtUtc(f.utc)}: ${t.name} is ${fmtDiff(d)} ${d > 0 ? "ahead" : "behind"}.`, `${fmtTime(h)} ${d > 0 ? "+" : "−"} ${fmtDiff(d)} = ${fmtTime(r)}${h + d >= 24 ? " (the next day)" : h + d < 0 ? " (the day before)" : ""}.`];
    }
    case "call": {
      const f = cityAt(p(ex, "f")), t = cityAt(p(ex, "t")), s = p(ex, "s");
      const d = t.utc - f.utc, r = callTimes(s, f, t).right;
      return [`${t.name} is ${fmtDiff(d)} ${d > 0 ? "ahead of" : "behind"} ${f.name}.`, `${fmtTime(s)} there ${d > 0 ? "−" : "+"} ${fmtDiff(d)} = ${fmtTime(r)} for Yonder.`];
    }
    case "exception": {
      const v = p(ex, "v");
      return [
        ["China officially uses one time zone, Beijing Time (UTC+8), across the whole country.", "So it's one."],
        ["India is UTC+5:30: 5 hours 30 minutes ahead of London.", "12:00 + 5:30 = 17:30."],
        ["Nepal is UTC+5:45: 5 hours 45 minutes ahead of London.", "12:00 + 5:45 = 17:45."],
        ["Countries and regions choose their clocks.", "So real zones don't follow the straight 15° strips.", "(Out at sea, ships' navigators do use plain 15° zones, set by longitude alone.)"],
      ][v] ?? [];
    }
    case "peel": {
      const v = p(ex, "v");
      return [
        ["Flatten the peel: the strips touch only at the equator.", "Gaps open toward the poles, so a flat map must stretch or split."],
        ["Mercator stretches places more the farther they are from the equator.", "So the stretching is greatest near the poles."],
        ["A curved surface can't lie flat unchanged.", "Every flat world map stretches or squashes size, shape or distance somewhere."],
      ][v] ?? [];
    }
    case "truesize": return ["Move the true-size outline of Greenland (Kalaallit Nunaat) down to Africa: it shrinks.", `Real areas: Africa ≈ ${millions(AREA.africa)} million km², Greenland ≈ ${millions(AREA.greenland)} million km².`, "Mercator stretches Greenland because it's close to the North Pole."];
    case "ratio": {
      const r = ratioPair(p(ex, "q"));
      return [`${millions(r.area)} ÷ ${millions(AREA.greenland)} ≈ ${tol(millions(r.area) / millions(AREA.greenland))}`, `About ${r.value} Greenlands would cover ${r.name}.`];
    }
    case "mapjob": {
      const t = MAPJOB_TEXT[p(ex, "v")] ?? MAPJOB_TEXT[0]!;
      const why = { equal: "An equal-area map keeps every size fair.", mercator: "On a Mercator map, a straight line keeps one compass bearing.", globe: "Only a globe keeps size, shape and distance all true." }[t.right];
      return [why, `So: ${MAP_TOOL[t.right]}.`];
    }
    case "pushpull": {
      if (ex.answer.kind !== "match") return [];
      const a = ex.answer;
      const by = (f: string) => a.items.filter((it) => a.pairs[it.id] === f).length;
      return [`Push (about the old place): ${by("push")} card${by("push") === 1 ? "" : "s"}.`, `Pull (about the new place): ${by("pull")}.`, `Obstacle (the move itself): ${by("obstacle")}.`];
    }
    case "reasons": {
      const L = LETTERS[p(ex, "l")] ?? LETTERS[0]!;
      const name = NAMES[p(ex, "nm")] ?? NAMES[0];
      return [`The letter says "because" three times: ${L.reasons.map((r) => withName(r.text, name).replace(/^(The|Mom|Dad|Houses) /, (w) => w.toLowerCase())).join("; ")}.`, "The other lines are true, but they aren't reasons for moving."];
    }
    case "history": {
      const h = HISTORY[p(ex, "h")] ?? HISTORY[0]!;
      return [h.factor === "push" ? "It's about the place people left." : h.factor === "pull" ? "It's about the place people went to." : "It's about the journey itself.", `So it's ${h.factor === "obstacle" ? "an obstacle" : `a ${h.factor} factor`}.`];
    }
    case "source": {
      if (ex.answer.kind !== "match") return [];
      const a = ex.answer;
      return a.items.map((it) => {
        const c = city(a.pairs[it.id]!.slice(4));
        return `${PART_NAME[it.id as Part]}: ${fmtCoord(shownLat(c), shownLon(c))} → ${a.targets.find((t) => t.id === a.pairs[it.id])?.text}.`;
      });
    }
    case "closure": {
      if (ex.answer.kind !== "set") return [];
      const closed = ROUTES[p(ex, "r")]!;
      const late = ex.answer.correct as Part[];
      const direct = late.filter((pt) => pt !== "wheels");
      return [
        `The ${routeNameAt(closed, hubAt(p(ex, "hb")))} is closed.`,
        direct.length ? `${direct.map((pt) => PART_NAME[pt]).join(", ")} travel${direct.length === 1 ? "s" : ""} on it.` : "No part travels on it directly.",
        ...(late.includes("wheels") ? [closed === "pacific" ? "Wheels are built from spokes that cross the Pacific, so the wheels are late too." : "Wheels come by the Atlantic, so they're late too."] : []),
      ];
    }
    case "madewhere": return p(ex, "v") === 0 ? ["Follow each arrow back from the factory.", "The parts come from several continents."] : ["The gears are part of every bike.", "Without gears the factory can't finish bikes, so the shop waits."];
    case "desk": {
      if (ex.answer.kind !== "match") return [];
      const a = cityAt(p(ex, "a")), b = cityAt(p(ex, "b")), st = p(ex, "s");
      const items = ex.answer.items.map((i) => i.id);
      const out: string[] = [];
      if (items.includes("pin-a")) out.push(`${fmtCoord(shownLat(a), shownLon(a))} → ${a.name}.`);
      out.push(`${fmtCoord(shownLat(b), shownLon(b))} → ${b.name}.`);
      if (items.includes("time")) out.push(`${fmtTime(st)} in ${b.name} is ${fmtTime(callTimes(st, a, b).right)} in ${a.name}.`);
      if (items.includes("route")) {
        const e = eastDeg(a, b);
        out.push(`East: ${e}° of longitude. West: ${360 - e}°. ${e <= 180 ? "East" : "West"} is shorter.`, `(A string on the globe sets off ${e <= 180 ? "eastward" : "westward"} too.)`);
      }
      if (items.includes("map")) out.push(p(ex, "v") === 0 ? "Sizes compared fairly: an equal-area map." : "One compass bearing: a Mercator chart.");
      return out;
    }
  }
}

/**
 * The spoken line for the worked model. Where the board itself shows the filled-in answer (sorted bins, crates on their
 * pins, the filled desk card), small screens hide the step list, so the line points at the board, not at the steps.
 */
export function modelLineFor(ex: Pick<Exercise, "params">): string {
  return ["pushpull", "source", "desk"].includes(modeOf(ex)) ? "gw.model.board" : "gw.model";
}

/** Every hint key `diagnose` can return (for tests and voice coverage). */
export const HINT_KEYS: readonly string[] = [
  "pair.swap", "pair.swapRead", "pair.ns", "pair.ew",
  "plot.swap", "plot.zeroLat", "plot.ns", "plot.countLat", "plot.zeroLon", "plot.ew", "plot.countLon",
  "span.subtract", "span.add", "span.one", "km.degrees", "km.subtract", "km.add", "km.hundred",
  "meridian.parallel", "meridian.swapLon", "meridian.swapLat", "meridian.only", "meridian.poles", "meridian.same",
  "clock.same", "clock.wrongway", "clock.oneOffset", "clock.dropMinutes", "clock.count",
  "call.wrongway", "call.same",
  "exc.chinaStrips", "exc.chinaCities", "exc.indiaDrop", "exc.nepalDrop", "exc.wrongway", "exc.strips", "exc.ownTime",
  "peel.flat", "peel.harder", "peel.equator", "peel.none", "peel.perfect", "peel.careful",
  "size.greenland", "size.same", "size.real", "size.mistake",
  "ratio.looks", "ratio.subtract", "ratio.multiply", "ratio.flipped",
  "map.poster.globe", "map.poster.mercator", "map.sail.globe", "map.sail.equal", "map.whole.mercator", "map.whole.equal", "map.string.mercator", "map.string.equal",
  "pp.pushAsPull", "pp.pushAsObstacle", "pp.pullAsPush", "pp.pullAsObstacle", "pp.obstacleAsPush", "pp.obstacleAsPull",
  "reasons.fact", "reasons.one", "reasons.missed",
  "hist.machines.pull", "hist.machines.obstacle", "hist.factories.push", "hist.factories.obstacle",
  "hist.japanHome.pull", "hist.japanHome.obstacle", "hist.japanCoffee.push", "hist.japanCoffee.obstacle", "hist.japanVoyage.push", "hist.japanVoyage.pull",
  "hist.caribbeanJobs.push", "hist.caribbeanJobs.obstacle", "hist.caribbeanWork.pull", "hist.caribbeanWork.obstacle",
  "source.ns", "source.ew", "source.both", "source.near",
  "closure.wheels", "closure.wheelsDirect", "closure.wheelsRail", "closure.other", "closure.otherRail", "closure.one", "closure.missed", "closure.missedRail",
  "made.sold", "made.one", "made.far", "made.local",
  "desk.pin.ns", "desk.pin.ew", "desk.pin.both", "desk.pin.near", "desk.time.wrongway", "desk.time.same", "desk.route.long", "desk.route.same",
  "desk.map.poster.globe", "desk.map.poster.mercator", "desk.map.sail.globe", "desk.map.sail.equal",
];

/** Late parts in a closure item (for the board's model and the tests). */
export const lateParts = (ex: Pick<Exercise, "params" | "answer">): Part[] =>
  ex.answer.kind === "set" ? (ex.answer.options.map((o) => o.id as Part).filter((pt) => isLate(pt, regionOf(ex, pt), ROUTES[p(ex, "r")]!))) : [];
