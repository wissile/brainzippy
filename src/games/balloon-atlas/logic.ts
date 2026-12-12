import type { Exercise } from "../../engine/types";
import { CONTINENT_NAME, type ContinentId } from "../postcard-trip/geo";
import {
  MONTHS, type Month, ATLAS_PLACES, type Biome, FIT_CLUES, GEAR, type GearId, HOME_FAMILY, type HomeId, LANDFORM_NAME, LANDMARKS, type LandformId, PENPALS, RIVERS, TRIPS, type Trip,
} from "./data";

/**
 * Yonder's Balloon Atlas — modes, inner games and small pure helpers shared by the generator, hints, boards and tests.
 * Each item names its form in `params.m` (index into MODES); its inner game is its R5 `variety` key.
 */
export const MODES = ["pack", "leave", "rainforest", "landform", "riverseq", "riverdir", "continent", "country", "home", "food", "fit", "atlas", "fair"] as const;
export type Mode = (typeof MODES)[number];
export type Game = "pack" | "landform" | "river" | "sticker" | "penpal" | "atlas";
export const GAME_OF: Record<Mode, Game> = {
  pack: "pack", leave: "pack", rainforest: "pack",
  landform: "landform",
  riverseq: "river", riverdir: "river",
  continent: "sticker", country: "sticker",
  home: "penpal", food: "penpal", fit: "penpal", fair: "penpal",
  atlas: "atlas",
};
export const GAME_TITLE: Record<Game, string> = {
  pack: "Backpack Packer", landform: "Landform Lookout", river: "River Run", sticker: "Landmark Stickers", penpal: "Pen-Pal Table", atlas: "Atlas Page",
};
/** Trip groups for Backpack Packer: each group past `base` is one new idea. */
export const TRIP_GROUPS = ["base", "colddesert", "mountain", "rainforest2", "tundrasummer", "any"] as const;
export type TripGroup = (typeof TRIP_GROUPS)[number];
export const GROUP_TRIPS: Record<TripGroup, readonly string[]> = {
  base: ["sahara", "arabian", "mojave", "simpson", "amazon", "congo", "arcticwinter", "antarctic"],
  colddesert: ["gobi"],
  mountain: ["kilimanjaro"],
  rainforest2: ["borneo", "queensland"],
  tundrasummer: ["arcticsummer"],
  any: TRIPS.map((t) => t.id),
};
/** The idea a trip group introduces (pack slots of the `base` and `any` groups practise "pack" only). */
export const GROUP_IDEA: Record<TripGroup, string> = { base: "pack", colddesert: "colddesert", mountain: "mountain", rainforest2: "rainforest", tundrasummer: "tundrasummer", any: "pack" };
export const LANDFORM_SETS = ["coast", "inland", "mixed"] as const;
export type LandformSet = (typeof LANDFORM_SETS)[number];
export const PLACE_SETS = ["city", "polar", "any"] as const;
export type PlaceSet = (typeof PLACE_SETS)[number];

type Ex = Pick<Exercise, "params">;
export const p = (ex: Ex, k: string, d = 0): number => ex.params?.[k] ?? d;
export const modeOf = (ex: Ex): Mode => MODES[p(ex, "m")] ?? "pack";
export const gameOf = (ex: Ex): Game => GAME_OF[modeOf(ex)];
export const tripOf = (ex: Ex): Trip => TRIPS[p(ex, "t")] ?? TRIPS[0]!;
export const groupOf = (ex: Ex): TripGroup => TRIP_GROUPS[p(ex, "g")] ?? "base";
export const riverOf = (ex: Ex) => RIVERS[p(ex, "r")] ?? RIVERS[0]!;
export const penpalOf = (ex: Ex) => PENPALS[p(ex, "pp")] ?? PENPALS[0]!;
export const clueOf = (ex: Ex) => FIT_CLUES[p(ex, "fc")] ?? FIT_CLUES[0]!;
export const atlasPlaceOf = (ex: Ex) => ATLAS_PLACES[p(ex, "pl")] ?? ATLAS_PLACES[0]!;
export const monthOf = (ex: Ex): Month => MONTHS[p(ex, "mo")] ?? "july";
export const landformSetOf = (ex: Ex): LandformSet => LANDFORM_SETS[p(ex, "ls")] ?? "coast";
export const placeSetOf = (ex: Ex): PlaceSet => PLACE_SETS[p(ex, "ps")] ?? "city";
export const biomeOf = (ex: Ex): Biome => tripOf(ex).biome;
export const continentName = (c: ContinentId) => CONTINENT_NAME[c];
export const gearText = (id: string) => GEAR[id as GearId] ?? id;
export const landformName = (id: string) => LANDFORM_NAME[id as LandformId] ?? id;
export const homeFamily = (id: string) => HOME_FAMILY[id as HomeId];
export const landmarkIx = (id: string) => LANDMARKS.findIndex((l) => l.id === id);
/** The landform at a spot (spots carry opaque ids a–e; `params["s:<id>"]` holds the landform index). */
export const LANDFORM_IDS: readonly LandformId[] = ["island", "peninsula", "bay", "delta", "valley", "plateau", "mountain", "plain"];
export const spotLandform = (ex: Ex, spot: string): LandformId => LANDFORM_IDS[p(ex, `s:${spot}`, -1)] ?? "island";
/** The panorama layout of a landform item (0 = A, 1 = A mirrored, 2 = B, 3 = B mirrored). */
export const layoutOf = (ex: Ex) => p(ex, "lay");
/** Landmark stickers: 1 = the sticker shows its country / continent from the start (levels 3–4); 0 = only after a miss. */
export const clueShown = (ex: Ex, hintStage = 0) => p(ex, "clue") === 1 || hintStage >= 1;
/** River Run: the index of a real river's course (level 7), or -1 for a typical river. */
export const courseOf = (ex: Ex) => p(ex, "rc", -1);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A match answer as a plain record (or null). */
export const asMatch = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : null);
