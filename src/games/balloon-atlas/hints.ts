import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import {
  COLD_GEAR, COMPASS_WORD, type Compass, FIT_CLUES, GEAR, GEAR_WHY, type GearId, HOME_NAME, type HomeId, LANDFORM_DEF, LANDFORM_NAME, type LandformId, MONTH_TEXT, OPPOSITE,
  PACK_TEXT, RAINFOREST_NO, RAINFOREST_YES, RIVER_STAGES, SEASON_TEXT, STAGE_SHORT, countryContinent, hemiOf, landmarkById, packOf, seasonOf,
} from "./data";
import { IDEAS } from "./generator";
import {
  GROUP_IDEA, type Mode, asMatch, atlasPlaceOf, cap, clueOf, continentName, gameOf, groupOf, homeFamily, landformSetOf, modeOf, monthOf, p, penpalOf, placeSetOf, riverOf,
  spotLandform, tripOf,
} from "./logic";

/**
 * Helper (Ripple: land, rivers, biomes; she explains for the whole atlas), praise and worked models — pure, unit-tested.
 * Round-start lines explain the METHOD of the item's inner game (and each new idea the first time it appears in a
 * round, via `explainKey`). First-miss lines are diagnosed from the wrong answer (`diagnose`): each names the likely
 * misconception for THIS item and points at the method without giving the answer. The second miss shows
 * `modelSteps(ex)` on the board, one line per runner step, with the answer filled in to confirm.
 */
type Ex = Pick<Exercise, "params" | "answer">;

/** The new ideas an exercise practises (mirrors generator.ideaOf, from the exercise's params). */
export function ideasOfItem(ex: Pick<Exercise, "params">): string[] {
  const mode = modeOf(ex);
  const gi = GROUP_IDEA[groupOf(ex)];
  switch (mode) {
    case "pack": return [...new Set(["pack", gi])];
    case "leave": return ["leave", ...(gi === "pack" ? [] : [gi])];
    case "landform": {
      const set = landformSetOf(ex);
      return set === "mixed" ? ["coast", "inland", ...(p(ex, "n") === 4 ? ["mixed4"] : [])] : [set];
    }
    case "riverseq": return p(ex, "up") ? ["riverseq", "uphill"] : ["riverseq"];
    case "continent": return p(ex, "n") === 4 ? ["continent", "stickers4"] : ["continent"];
    case "country": return p(ex, "n") === 4 ? ["country", "stickers4"] : ["country"];
    case "atlas": return placeSetOf(ex) === "city" ? ["atlas"] : ["atlas", "polar"];
    default: return [mode];
  }
}
/**
 * GameRunner `helper.explainKey`: Ripple explains each inner game the first time it appears in a round, and each idea
 * that is new at the item's level the first time that idea appears (so nothing new ever arrives unexplained).
 */
export function explainKey(ex: Pick<Exercise, "params">): string {
  const fresh = IDEAS[p(ex, "lv")] ?? [];
  const isNew = ideasOfItem(ex).filter((i) => fresh.includes(i));
  return isNew.length ? `new:${modeOf(ex)}:${isNew.join("+")}` : `game:${gameOf(ex)}`;
}

/** Explanation line id for the item (its inner game, or the new idea it carries). */
export function explainFor(ex: Pick<Exercise, "params">): string {
  const mode = modeOf(ex);
  const gi = GROUP_IDEA[groupOf(ex)];
  switch (mode) {
    case "pack":
    case "leave":
      return gi !== "pack" ? `ya.help.${gi}` : `ya.help.${mode}`;
    case "landform": {
      const set = landformSetOf(ex);
      return set === "mixed" ? "ya.help.landform" : `ya.help.${set}`;
    }
    case "riverseq": return p(ex, "up") ? "ya.help.uphill" : "ya.help.riverseq";
    case "atlas": return atlasPlaceOf(ex).polar ? "ya.help.polar" : "ya.help.atlas";
    default: return `ya.help.${mode}`;
  }
}

/** The first item placed on a wrong target in a match answer. */
function firstWrong(ex: Ex, value: unknown): { item: string; chose: string } | null {
  const a = ex.answer, v = asMatch(value);
  if (a.kind !== "match" || !v) return null;
  for (const it of a.items) {
    const chose = v[it.id];
    if (chose === undefined) continue;
    if (chose !== a.pairs[it.id] && !(a.accept?.[it.id] ?? []).includes(chose)) return { item: it.id, chose };
  }
  return null;
}
const WEST = ["europe", "na"];

/** The misconception a wrong answer most likely shows (hint key suffix), or null when it isn't a typical one. */
export function diagnose(ex: Ex, value: unknown): string | null {
  const mode = modeOf(ex);
  switch (mode) {
    case "pack": {
      if (!Array.isArray(value) || ex.answer.kind !== "set") return null;
      const sel = value as string[];
      const trip = tripOf(ex);
      const wrong = sel.filter((x) => trip.useless.includes(x as GearId));
      const missing = ex.answer.correct.filter((x) => !sel.includes(x));
      const missedWarm = missing.some((x) => COLD_GEAR.includes(x as GearId));
      switch (trip.biome) {
        case "hotdesert": if (wrong.length) return "pack.hotdesert"; break;
        case "rainforest": if (wrong.length) return "pack.rainforest"; break;
        case "tundrawinter": if (wrong.length) return "pack.tundrawinter"; break;
        case "colddesert": if (wrong.length || missedWarm) return "pack.colddesert"; break;
        case "mountaintop": if (wrong.length || missedWarm) return "pack.mountain"; break;
        case "tundrasummer": if (wrong.length) return "pack.tundrasummer"; break;
      }
      return missing.length ? "pack.missing" : null;
    }
    case "leave": {
      if (typeof value !== "string" || ex.answer.kind !== "choice" || value === ex.answer.correct) return null;
      if (!ex.answer.options.some((o) => o.id === value)) return null;
      const b = tripOf(ex).biome;
      return b === "colddesert" ? "leave.colddesert" : b === "mountaintop" ? "leave.mountain" : b === "tundrasummer" ? "leave.tundrasummer" : "leave.needed";
    }
    case "rainforest": {
      if (!Array.isArray(value)) return null;
      const sel = value as string[];
      if (sel.some((c) => (RAINFOREST_NO as readonly string[]).includes(c))) return "rainforest.cold";
      if (sel.length === 1) return "rainforest.one";
      return RAINFOREST_YES.some((c) => !sel.includes(c)) ? "rainforest.more" : null;
    }
    case "landform": {
      const w = firstWrong(ex, value);
      if (!w) return null;
      const item = w.item as LandformId;
      const at = spotLandform(ex, w.chose);
      const pair = (a: LandformId, b: LandformId) => (item === a && at === b) || (item === b && at === a);
      if (item === "island" && at === "peninsula") return "landform.islandOnPeninsula";
      if (item === "peninsula" && at === "island") return "landform.peninsulaOnIsland";
      if (pair("plateau", "plain")) return "landform.plateauPlain";
      if (pair("plateau", "mountain")) return "landform.plateauMountain";
      return `landform.def.${item}`;
    }
    case "riverseq": {
      if (!Array.isArray(value)) return null;
      const v = value as string[];
      if (v.includes("uphill")) return "riverseq.uphill";
      if (v[0] === "mouth" || v[v.length - 1] === "source") return "riverseq.reversed";
      if (v[0] !== "source") return "riverseq.source";
      if (v[v.length - 1] !== "mouth") return "riverseq.mouth";
      return v.join() === RIVER_STAGES.join() ? null : "riverseq.middle";
    }
    case "riverdir": {
      const r = riverOf(ex);
      if (value === OPPOSITE[r.flows]) return r.flows === "n" ? "riverdir.downMap" : "riverdir.uphill";
      return value === r.side ? "riverdir.side" : null;
    }
    case "continent": {
      const w = firstWrong(ex, value);
      if (!w) return null;
      const lm = landmarkById(w.item);
      if (lm.continent === "antarctica") return "continent.antarctica";
      if (WEST.includes(w.chose)) return "continent.westBias";
      if (w.chose === "antarctica") return "continent.antarcticaPicked";
      return "continent.country";
    }
    case "country": {
      const w = firstWrong(ex, value);
      if (!w || ex.answer.kind !== "match") return null;
      const page = ex.answer.targets.find((t) => t.id === w.chose)?.text ?? "";
      const pc = countryContinent(page.replace(/^The /, "the "));
      return pc && WEST.includes(pc) ? "country.westBias" : "country.continent";
    }
    case "home":
    case "food":
      return value === "climate" ? "penpal.climate" : value === "everyone" ? "penpal.everyone" : null;
    case "fit": {
      if (typeof value !== "string" || value === clueOf(ex).home) return null;
      const f = homeFamily(value);
      return f ? `fit.${f}` : null;
    }
    case "atlas": {
      const v = asMatch(value);
      if (!v || ex.answer.kind !== "match") return null;
      const pr = ex.answer.pairs;
      if (v.hemi && v.hemi !== pr.hemi) return v.hemi === "h-equator" ? "atlas.equator" : "atlas.hemi";
      if (v.season && v.season !== pr.season) return v.season === "s-summer" || v.season === "s-winter" ? "atlas.opposite" : "atlas.midSeason";
      if (v.pack && v.pack !== pr.pack) {
        if (pr.pack === "p-polar") return v.pack === "p-mild" ? "atlas.polar" : "atlas.packWinter";
        if (pr.pack === "p-mild") return v.pack === "p-polar" ? "atlas.notPolar" : "atlas.packWinter";
        return "atlas.packSummer";
      }
      return null;
    }
  }
}

/** First-miss line, diagnosed from what the child chose (falls back to the method explanation). */
export function hintFor(st: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const d = diagnose(st.exercise, st.lastAnswer);
  return d ? `ya.hint.${d}` : explainFor(st.exercise);
}

/** Praise the process the item needed (never speed or ability); after a hint or the worked model, praise using it. */
export function praiseFor(ex: Pick<Exercise, "params">, st?: Pick<ExerciseState, "hintStage">): string[] {
  if (st?.hintStage === 2) return ["ya.praise.model"];
  if (st?.hintStage === 1) return ["ya.praise.retry"];
  const mode: Mode = modeOf(ex);
  switch (mode) {
    case "home": case "food": return ["ya.praise.penpal"];
    default: return [`ya.praise.${mode}`];
  }
}

/** The method card shown on the board after a first miss (kept while the model shows). */
export function methodFor(ex: Ex): string {
  switch (modeOf(ex)) {
    case "pack": return "Match each item to the weather in the letter: keep what helps there, leave what's useless.";
    case "leave": return "Picture the weather in the letter. The item to leave at home is the one that wouldn't help in it.";
    case "rainforest": return "Tropical rainforest needs heat and rain all year: it grows in the tropics, the band around the equator.";
    case "landform": {
      const a = ex.answer;
      if (a.kind !== "match") return "";
      return a.items.map((it) => `${LANDFORM_NAME[it.id as LandformId]}: ${LANDFORM_DEF[it.id as LandformId]}.`).join(" ");
    }
    case "riverseq": return "High to low: source → steep, fast stream → wide, slow river → mouth at the sea.";
    case "riverdir": return "Rivers flow downhill: from the high ground where they start to the sea where they end.";
    case "continent": return "Read the country on each sticker, then find the continent that country is in.";
    case "country": return "Read the continent on each sticker, then find the country page on that continent.";
    case "home": case "food": return "Look for the reason that fits the place's weather and land, not one that's true of everybody.";
    case "fit": return "Floods → lift the floor. Heat → keep cool. Snow and freezing cold → shed snow and keep warm.";
    case "atlas": return "Above the equator: north. Below it: south. Seasons are opposite: July is summer in the north and winter in the south.";
  }
}

const HOME_WHY: Record<HomeId, string> = {
  stilts: "the floor stays above the floodwater",
  earth: "thick earth keeps rooms cool by day and warm at night",
  steeproof: "heavy snow slides off",
  insulated: "the heat stays inside through freezing winters",
  whitewalls: "white reflects the strong sun",
  windtower: "it catches the breeze high up and sends it down",
};
const dirWord = (d: Compass) => COMPASS_WORD[d].toLowerCase();
const endWord = (d: Compass) => ({ n: "north", s: "south", e: "east", w: "west" })[d];

/** Worked model (second miss): one line per runner step. */
export function modelSteps(ex: Ex): string[] {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "pack": {
      if (a.kind !== "set") return [];
      const t = tripOf(ex);
      const useless = a.options.filter((o) => !a.correct.includes(o.id)).map((o) => o.text);
      return [`The letter: ${t.letter}`, `Helps: ${a.correct.map((g) => `${GEAR[g as GearId]} (${GEAR_WHY[g as GearId]})`).join("; ")}.`, `No use here: ${useless.join(", ")}.`];
    }
    case "leave": {
      if (a.kind !== "choice") return [];
      const t = tripOf(ex);
      return [`The letter: ${t.letter}`, `${GEAR[a.correct as GearId]}: no use in that weather.`, `The others all help, so keep them.`];
    }
    case "rainforest":
      return ["Tropical rainforest needs heat and rain all year: the tropics.", `${RAINFOREST_YES.map(continentName).join(", ")} all reach the tropics and have rainforest.`, `${RAINFOREST_NO.map(continentName).join(" and ")} are far from the tropics.`];
    case "landform": {
      if (a.kind !== "match") return [];
      return a.items.map((it) => `${LANDFORM_NAME[it.id as LandformId]} (${LANDFORM_DEF[it.id as LandformId]}) → Spot ${a.pairs[it.id]!.toUpperCase()}`);
    }
    case "riverseq":
      return [...RIVER_STAGES.map((s, i) => `${i + 1}. ${STAGE_SHORT[s]}${s === "source" ? ": high ground" : s === "mouth" ? ": the sea" : ""}`), ...(p(ex, "up") ? ["Water never flows uphill, so that card stays out."] : [])];
    case "riverdir": {
      const r = riverOf(ex);
      return [`High ground: the ${r.high}, at the ${endWord(OPPOSITE[r.flows])} end.`, `The sea: the ${r.sea}, at the ${endWord(r.flows)} end.`, `Downhill to the sea, so ${r.name} flows ${dirWord(r.flows)}.`];
    }
    case "continent": {
      if (a.kind !== "match") return [];
      return a.items.map((it) => {
        const lm = landmarkById(it.id);
        return `${lm.name}: ${lm.country ? `in ${lm.country}` : "no country, icy"} → ${continentName(lm.continent)}`;
      });
    }
    case "country": {
      if (a.kind !== "match") return [];
      return a.items.map((it) => {
        const lm = landmarkById(it.id);
        return `${lm.name}: in ${continentName(lm.continent)} → ${cap(lm.country!)}`;
      });
    }
    case "home":
    case "food": {
      const x = penpalOf(ex);
      return [x.letter, `Why: ${x.right}`];
    }
    case "fit": {
      const c = clueOf(ex);
      return [`The place: ${c.text}`, `${HOME_NAME[c.home]}: ${HOME_WHY[c.home]}.`];
    }
    case "atlas": {
      const pl = atlasPlaceOf(ex), m = monthOf(ex);
      const h = hemiOf(pl), s = seasonOf(pl, m), k = packOf(pl, m);
      return [
        `The pin is ${Math.abs(pl.at[1]).toFixed(0)}° ${h} of the equator: the ${h === "north" ? "northern" : "southern"} hemisphere.`,
        `${MONTH_TEXT[m]} is ${s === "summer" ? "summer" : "winter"} in the ${h}.`,
        `So: ${SEASON_TEXT[s]}, and the ${PACK_TEXT[k].split(":")[0]!.toLowerCase()}.`,
      ];
    }
  }
}

/** Every hint key `diagnose` can return (tests and voice coverage). */
export const HINT_KEYS: readonly string[] = [
  "pack.hotdesert", "pack.rainforest", "pack.tundrawinter", "pack.colddesert", "pack.mountain", "pack.tundrasummer", "pack.missing",
  "leave.colddesert", "leave.mountain", "leave.tundrasummer", "leave.needed",
  "rainforest.cold", "rainforest.one", "rainforest.more",
  "landform.islandOnPeninsula", "landform.peninsulaOnIsland", "landform.plateauPlain", "landform.plateauMountain",
  ...(["island", "peninsula", "bay", "delta", "valley", "plateau", "mountain", "plain"] as const).map((l) => `landform.def.${l}`),
  "riverseq.uphill", "riverseq.reversed", "riverseq.source", "riverseq.mouth", "riverseq.middle",
  "riverdir.downMap", "riverdir.uphill", "riverdir.side",
  "continent.antarctica", "continent.westBias", "continent.antarcticaPicked", "continent.country",
  "country.westBias", "country.continent",
  "penpal.climate", "penpal.everyone",
  "fit.water", "fit.hot", "fit.cold",
  "atlas.equator", "atlas.hemi", "atlas.opposite", "atlas.midSeason", "atlas.polar", "atlas.notPolar", "atlas.packSummer", "atlas.packWinter",
];
/** Every explanation line explainFor can return. */
export const HELP_KEYS: readonly string[] = [
  "pack", "leave", "colddesert", "mountain", "rainforest", "tundrasummer", "coast", "inland", "landform", "riverseq", "uphill", "riverdir", "continent", "country",
  "home", "food", "fit", "atlas", "polar",
].map((k) => `ya.help.${k}`);
export const FIT_IDS = FIT_CLUES.map((c) => c.id);
