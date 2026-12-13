/**
 * Yonder's Balloon Atlas — the authored fact tables (pure data, no React). Every answer the generator produces comes
 * from these tables, and the unit tests check them (balance across continents, coordinates on the right continent and
 * hemisphere, no option that is right for two prompts). Every factual and cultural claim is flagged for expert and
 * cultural review in docs/worlds/balloon-atlas.md.
 *
 * Sources (one per kind of fact; see the world doc for dates):
 *  - Landmarks and the country each one is in: the UNESCO World Heritage List (whc.unesco.org/en/list), by property
 *    and State Party. Antarctica has no World Heritage properties; its three natural landmarks are flagged separately.
 *  - Continents: the seven-continent model used across the geography library (docs/curriculum/geography.md §5), with
 *    the outlines of Yonder's Postcard Trip (../postcard-trip/geo.ts), which the tests use to check every pin.
 *  - Landform, biome and river definitions: simplified from the National Geographic Education encyclopedia wording.
 *
 * Respect rules (JOURNEYS_PLAN G2, postcard-trip §6): no disputed places, no border landmarks, no transcontinental
 * countries; culture lines say "many people in …" or "many homes in …"; scenes show places and buildings, never people
 * or costumes. Simplifications are labelled on screen ("simplified map", "a typical river").
 */
import type { ContinentId, LonLat } from "../postcard-trip/geo";

// ------------------------------------------------------------------------------------------------ Backpack Packer
export type GearId =
  | "sunhat" | "water" | "sleeves" | "parka" | "mitts" | "woollyhat" | "snowshoes" | "goggles" | "poncho" | "repellent" | "quickdry" | "boots" | "net"
  | "shorts" | "sunglasses" | "iceaxe";
export const GEAR: Record<GearId, string> = {
  sunhat: "Wide sun hat",
  water: "Extra water bottles",
  sleeves: "Loose, light long sleeves",
  parka: "Thick padded parka",
  mitts: "Warm mittens",
  woollyhat: "Woolly hat",
  snowshoes: "Snowshoes",
  goggles: "Snow goggles",
  poncho: "Rain poncho",
  repellent: "Insect repellent",
  quickdry: "Quick-dry clothes",
  boots: "Waterproof boots",
  net: "Mosquito head net",
  shorts: "Shorts and sandals",
  sunglasses: "Dark sunglasses",
  iceaxe: "Ice axe",
};
/** Why a needed item helps (shown in the worked model). */
export const GEAR_WHY: Record<GearId, string> = {
  sunhat: "shade from the strong sun",
  water: "it's very dry and hot",
  sleeves: "keep the sun off your skin",
  parka: "it's freezing",
  mitts: "keep your hands warm",
  woollyhat: "keep your head warm",
  snowshoes: "walk on deep snow",
  goggles: "protect your eyes from icy wind and glare",
  poncho: "it rains almost every day",
  repellent: "keep biting insects away",
  quickdry: "dry fast in the damp",
  boots: "wet, muddy or boggy ground",
  net: "clouds of mosquitoes",
  shorts: "",
  sunglasses: "strong sun and glare from snow and ice",
  iceaxe: "",
};

export type Biome = "hotdesert" | "rainforest" | "tundrawinter" | "polarwinter" | "colddesert" | "mountaintop" | "tundrasummer";
/**
 * A trip: the pen pal's letter states the season and the conditions, so every item is clearly needed (N), clearly
 * useless (U) or never shown for that trip (anything that could be argued either way, e.g. sunglasses in a hot desert,
 * or snowshoes on the Arctic tundra in January, which gets very little snow).
 */
export interface Trip {
  id: string;
  biome: Biome;
  /** Where (with the continent, so "rainforests are on several continents" is visible). */
  place: string;
  continent: ContinentId;
  /** The letter's line: season and conditions (on screen; the spoken prompt stays generic). */
  letter: string;
  needed: readonly GearId[];
  useless: readonly GearId[];
  /** Biome scene for the landing postcard. */
  scene: Biome;
}
const RAIN_N: readonly GearId[] = ["poncho", "repellent", "quickdry", "boots"];
const RAIN_U: readonly GearId[] = ["parka", "mitts", "woollyhat", "snowshoes", "goggles"];
const HOT_N: readonly GearId[] = ["sunhat", "water", "sleeves"];
const HOT_U: readonly GearId[] = ["parka", "mitts", "woollyhat", "snowshoes", "poncho", "iceaxe"];
const POLAR_N: readonly GearId[] = ["parka", "mitts", "woollyhat", "goggles"];
const POLAR_U: readonly GearId[] = ["shorts", "sunhat", "net", "repellent"];
export const TRIPS: readonly Trip[] = [
  { id: "sahara", biome: "hotdesert", place: "the Sahara Desert, Africa", continent: "africa", scene: "hotdesert", letter: "Summer in the Sahara: blazing sun all day, and no rain for months.", needed: HOT_N, useless: HOT_U },
  { id: "arabian", biome: "hotdesert", place: "the Arabian Desert, Asia", continent: "asia", scene: "hotdesert", letter: "Summer in the Arabian Desert: scorching sun all day, and almost no rain.", needed: HOT_N, useless: HOT_U },
  { id: "mojave", biome: "hotdesert", place: "the Mojave Desert, North America", continent: "na", scene: "hotdesert", letter: "Summer in the Mojave Desert: scorching sun all day, and almost no rain.", needed: HOT_N, useless: HOT_U },
  { id: "simpson", biome: "hotdesert", place: "the Simpson Desert, Australia", continent: "australia", scene: "hotdesert", letter: "Summer in the Simpson Desert: red dunes, blazing sun, and hardly any rain.", needed: HOT_N, useless: HOT_U },
  { id: "amazon", biome: "rainforest", place: "the Amazon rainforest, South America", continent: "sa", scene: "rainforest", letter: "The Amazon rainforest: hot and steamy, with rain almost every afternoon.", needed: RAIN_N, useless: RAIN_U },
  { id: "congo", biome: "rainforest", place: "the Congo rainforest, Africa", continent: "africa", scene: "rainforest", letter: "The Congo rainforest in Africa: hot and humid, with heavy rain most days.", needed: RAIN_N, useless: RAIN_U },
  { id: "borneo", biome: "rainforest", place: "the rainforest of Borneo, Asia", continent: "asia", scene: "rainforest", letter: "The rainforest on the island of Borneo in Asia: hot, damp and rainy all year.", needed: RAIN_N, useless: RAIN_U },
  { id: "queensland", biome: "rainforest", place: "the rainforest of northern Queensland, Australia", continent: "australia", scene: "rainforest", letter: "The rainforest in northern Queensland, Australia, in the wet season: hot, humid and rainy.", needed: RAIN_N, useless: RAIN_U },
  { id: "arcticwinter", biome: "tundrawinter", place: "the Arctic tundra in northern Canada, North America", continent: "na", scene: "tundrawinter", letter: "January on the Arctic tundra in northern Canada: bitter cold, icy wind, and dark most of the day.", needed: POLAR_N, useless: POLAR_U },
  { id: "antarctic", biome: "polarwinter", place: "a research station in Antarctica", continent: "antarctica", scene: "tundrawinter", letter: "July at a research station on the coast of Antarctica: dark, freezing and very windy, with ice all around.", needed: POLAR_N, useless: POLAR_U },
  { id: "gobi", biome: "colddesert", place: "the Gobi Desert, Asia", continent: "asia", scene: "colddesert", letter: "January in the Gobi Desert in Mongolia: freezing cold and very dry, with hardly any rain or snow.", needed: ["parka", "mitts", "woollyhat"], useless: ["shorts", "net", "repellent", "poncho"] },
  { id: "kilimanjaro", biome: "mountaintop", place: "the top of Mount Kilimanjaro, Africa", continent: "africa", scene: "mountaintop", letter: "The climb to the top of Mount Kilimanjaro, near the equator: icy, windy and very sunny up high.", needed: ["parka", "mitts", "woollyhat", "sunglasses"], useless: ["shorts", "net", "repellent"] },
  { id: "arcticsummer", biome: "tundrasummer", place: "the Arctic tundra in northern Canada, North America", continent: "na", scene: "tundrasummer", letter: "July on the Arctic tundra in northern Canada: cool, no snow left, boggy ground and clouds of mosquitoes.", needed: ["net", "repellent", "boots"], useless: ["snowshoes", "goggles", "iceaxe"] },
];
export const tripById = (id: string): Trip => TRIPS.find((t) => t.id === id) ?? TRIPS[0]!;
export const HOT_GEAR: readonly GearId[] = ["sunhat", "sleeves", "shorts", "water"];
export const COLD_GEAR: readonly GearId[] = ["parka", "mitts", "woollyhat", "snowshoes", "goggles"];

/**
 * Continents for the rainforest map (tick every continent with tropical rainforest). North America counts: Central
 * America (part of North America in the seven-continent model) has tropical rainforest. Europe and Antarctica don't.
 */
export const RAINFOREST_YES: readonly ContinentId[] = ["sa", "africa", "asia", "australia", "na"];
export const RAINFOREST_NO: readonly ContinentId[] = ["europe", "antarctica"];

// ------------------------------------------------------------------------------------------------ Landform Lookout
export type LandformId = "island" | "peninsula" | "bay" | "delta" | "valley" | "plateau" | "mountain" | "plain";
export const LANDFORM_NAME: Record<LandformId, string> = {
  island: "Island", peninsula: "Peninsula", bay: "Bay", delta: "Delta", valley: "Valley", plateau: "Plateau", mountain: "Mountain", plain: "Plain",
};
/** What it looks like from the basket (screen-reader description of the spot: the givens a sighted child sees). */
export const LANDFORM_LOOK: Record<LandformId, string> = {
  island: "land with water all the way round it",
  peninsula: "a strip of land sticking out into the sea, joined to the land on one side",
  bay: "sea water curving into the land, with land on three sides",
  delta: "a fan of mud and channels where the river meets the sea",
  valley: "low land between steep mountainsides, with a river along it",
  plateau: "high, flat-topped land with steep cliff sides",
  mountain: "a tall, pointed peak",
  plain: "wide, flat land",
};
/** The definition (method card, worked model). */
export const LANDFORM_DEF: Record<LandformId, string> = {
  island: "water all around",
  peninsula: "water on three sides, joined to the land",
  bay: "water with land on three sides",
  delta: "mud dropped where a river meets the sea",
  valley: "low land between hills or mountains",
  plateau: "high and flat, with steep sides",
  mountain: "high, with steep sides and a peak",
  plain: "wide and flat",
};
export const COAST: readonly LandformId[] = ["island", "peninsula", "bay", "delta"];
export const INLAND: readonly LandformId[] = ["valley", "plateau", "mountain", "plain"];
/**
 * Two panoramas (A: coast on the right; B: coast along the bottom), each also drawn mirrored, so a landform is never
 * always in the same place. Spot buttons are ≥ 58 units apart (viewBox 400 × 236) and sit beside small features, with a
 * stalk to the point on the feature (they never hide what they name).
 */
export const LAYOUTS = 4;
const SPOTS_A: Record<LandformId, readonly [number, number]> = {
  mountain: [46, 66], plateau: [152, 100], valley: [86, 140], plain: [182, 176],
  delta: [244, 214], bay: [300, 92], peninsula: [352, 206], island: [366, 86],
};
const DOTS_A: Partial<Record<LandformId, readonly [number, number]>> = {
  mountain: [52, 24], plateau: [152, 50], delta: [290, 210], peninsula: [356, 166], island: [366, 42],
};
const SPOTS_B: Record<LandformId, readonly [number, number]> = {
  mountain: [340, 80], plateau: [76, 96], valley: [262, 116], plain: [140, 134],
  delta: [118, 206], bay: [56, 172], peninsula: [372, 200], island: [252, 188],
};
const DOTS_B: Partial<Record<LandformId, readonly [number, number]>> = {
  mountain: [332, 26], plateau: [76, 46], delta: [176, 206], peninsula: [320, 210], island: [252, 214],
};
/** Layout 0 = A, 1 = A mirrored, 2 = B, 3 = B mirrored. */
export const panoramaOf = (layout: number): "A" | "B" => (layout >= 2 ? "B" : "A");
export const mirroredLayout = (layout: number) => layout % 2 === 1;
const flip = (p: readonly [number, number], m: boolean): readonly [number, number] => (m ? [400 - p[0], p[1]] : p);
export function spotAt(layout: number, lf: LandformId): readonly [number, number] {
  return flip((panoramaOf(layout) === "B" ? SPOTS_B : SPOTS_A)[lf], mirroredLayout(layout));
}
export function spotDot(layout: number, lf: LandformId): readonly [number, number] | undefined {
  const d = (panoramaOf(layout) === "B" ? DOTS_B : DOTS_A)[lf];
  return d ? flip(d, mirroredLayout(layout)) : undefined;
}
/** Layout A's positions (kept for tests that check spacing on every layout). */
export const SPOT_AT = SPOTS_A;
/** Two landforms that a careful child could argue are one another on this drawing never meet in one item. */
export const LANDFORM_CLASH: readonly (readonly [LandformId, LandformId])[] = [["plain", "delta"], ["plain", "valley"]];
export const clashes = (a: LandformId, b: LandformId) => LANDFORM_CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

// ------------------------------------------------------------------------------------------------ River Run
export type RiverStage = "source" | "upper" | "middle" | "mouth";
export const RIVER_STAGES: readonly RiverStage[] = ["source", "upper", "middle", "mouth"];
/**
 * Two wordings per stage (a spring-fed and a glacier-fed river; a delta or an estuary at the mouth). Words describe what
 * the river looks like, not its speed: rivers often flow faster on average lower down, though the upper course looks
 * the fastest (review H4). No card says "source" or "mouth" (review M8).
 */
export const STAGE_TEXT: Record<RiverStage, readonly [string, string]> = {
  source: ["A spring bubbling out high in the mountains", "Melting ice dripping from a mountain glacier"],
  upper: ["A narrow stream rushing down a steep valley", "A rocky stream tumbling down a steep hillside"],
  middle: ["A wide, deep river winding across a flat plain", "A broad river curving in big loops over flat land"],
  mouth: ["The river meets the sea and drops mud, building a delta", "The river widens into an estuary and meets the sea"],
};
export const STAGE_SHORT: Record<RiverStage, string> = { source: "Source", upper: "Steep stream", middle: "Winding river", mouth: "Mouth" };
/**
 * Real rivers' courses, four places in order from source to mouth (level 7). Flagged for a geography educator.
 */
export const REAL_COURSES: readonly { river: string; stages: readonly [string, string, string, string] }[] = [
  { river: "nile", stages: ["Lake Victoria, in the highlands of East Africa", "The Sudd, a huge wetland in South Sudan", "Khartoum, where the Blue Nile joins", "The delta on the Mediterranean Sea"] },
  { river: "mississippi", stages: ["Lake Itasca, in Minnesota", "Minneapolis and St. Paul", "St. Louis, where the Missouri River joins", "The delta beyond New Orleans, on the Gulf of Mexico"] },
  { river: "amazon", stages: ["Streams high in the Andes mountains of Peru", "Iquitos, a city reached only by river or air", "Manaus, where the Rio Negro joins", "Where it widens and meets the Atlantic Ocean"] },
  { river: "yangtze", stages: ["Glaciers and streams on the Tibetan Plateau", "The Three Gorges, with steep cliffs on both banks", "Wuhan, a big city on both banks", "Shanghai, near the East China Sea"] },
  { river: "thames", stages: ["Springs in the Cotswold Hills", "The city of Oxford", "London, with Tower Bridge", "The estuary, opening into the North Sea"] },
];
/** The impossible card (from level 6): water doesn't flow back uphill. */
export const UPHILL_TEXT = "The river flows back uphill to the mountaintop";

export type Compass = "n" | "e" | "s" | "w";
export const COMPASS_WORD: Record<Compass, string> = { n: "North", e: "East", s: "South", w: "West" };
export const OPPOSITE: Record<Compass, Compass> = { n: "s", s: "n", e: "w", w: "e" };
/**
 * Real rivers whose overall direction from source to mouth is clear (checked from the source and mouth coordinates in
 * the unit tests: the named direction is at least twice the sideways one). Border rivers and rivers that bend back on
 * themselves (Volga, Mackenzie, Niger, Murray) were left out.
 */
export interface River {
  id: string;
  name: string;
  continent: ContinentId;
  /** Overall direction of flow (source → mouth). */
  flows: Compass;
  /** The third option: a sideways direction that is clearly wrong. */
  side: Compass;
  source: LonLat;
  mouth: LonLat;
  high: string;
  sea: string;
}
export const RIVERS: readonly River[] = [
  { id: "nile", name: "the Nile", continent: "africa", flows: "n", side: "w", source: [33, -1], mouth: [31.2, 31.4], high: "East African highlands", sea: "Mediterranean Sea" },
  { id: "lena", name: "the Lena", continent: "asia", flows: "n", side: "w", source: [108.2, 53.9], mouth: [127, 72.5], high: "Baikal Mountains", sea: "Arctic Ocean (Laptev Sea)" },
  { id: "yenisei", name: "the Yenisei", continent: "asia", flows: "n", side: "e", source: [94.45, 51.7], mouth: [82.6, 71.8], high: "Sayan Mountains", sea: "Arctic Ocean (Kara Sea)" },
  { id: "vistula", name: "the Vistula", continent: "europe", flows: "n", side: "e", source: [19.0, 49.6], mouth: [18.9, 54.35], high: "Beskid Mountains", sea: "Baltic Sea" },
  { id: "magdalena", name: "the Magdalena", continent: "sa", flows: "n", side: "w", source: [-76.5, 1.9], mouth: [-74.8, 11.1], high: "Andes mountains", sea: "Caribbean Sea" },
  { id: "stjohns", name: "the St. Johns", continent: "na", flows: "n", side: "w", source: [-80.7, 27.8], mouth: [-81.4, 30.4], high: "higher marshland in central Florida", sea: "Atlantic Ocean" },
  { id: "mississippi", name: "the Mississippi", continent: "na", flows: "s", side: "w", source: [-95.2, 47.2], mouth: [-89.3, 29.1], high: "higher ground at Lake Itasca", sea: "Gulf of Mexico" },
  { id: "hudson", name: "the Hudson", continent: "na", flows: "s", side: "e", source: [-74.06, 44.1], mouth: [-74.02, 40.7], high: "Adirondack Mountains", sea: "Atlantic Ocean" },
  { id: "amazon", name: "the Amazon", continent: "sa", flows: "e", side: "s", source: [-76.7, -10.3], mouth: [-50, -0.2], high: "Andes mountains", sea: "Atlantic Ocean" },
  { id: "yangtze", name: "the Yangtze", continent: "asia", flows: "e", side: "n", source: [91, 33.5], mouth: [121.8, 31.4], high: "Tibetan Plateau", sea: "East China Sea" },
  { id: "thames", name: "the Thames", continent: "europe", flows: "e", side: "s", source: [-2.03, 51.69], mouth: [0.8, 51.5], high: "Cotswold Hills", sea: "North Sea" },
  { id: "po", name: "the Po", continent: "europe", flows: "e", side: "n", source: [7.1, 44.7], mouth: [12.5, 44.95], high: "Alps (Monte Viso)", sea: "Adriatic Sea" },
];
export const riverById = (id: string): River => RIVERS.find((r) => r.id === id) ?? RIVERS[0]!;

// ------------------------------------------------------------------------------------------------ Landmark Stickers
export interface Landmark {
  id: string;
  name: string;
  /** null for Antarctica (no country; national claims are frozen under the Antarctic Treaty and never used here). */
  country: string | null;
  continent: ContinentId;
  kind: "natural" | "human-made";
  /** What the sticker shows, without naming a place (so it never gives the answer away). */
  feature: string;
  at: LonLat;
  /** UNESCO World Heritage property it belongs to (id · year inscribed); null in Antarctica. */
  unesco: string | null;
}
/** Three landmarks per continent (unit-tested balance), each with a natural and a human-made one where people live. None appears in Postcard Trip. */
export const LANDMARKS: readonly Landmark[] = [
  { id: "kilimanjaro", name: "Mount Kilimanjaro", country: "Tanzania", continent: "africa", kind: "natural", feature: "a huge mountain with snow on top", at: [37.36, -3.07], unesco: "Kilimanjaro National Park · 403 · 1987" },
  { id: "namib", name: "The Namib Sand Sea", country: "Namibia", continent: "africa", kind: "natural", feature: "giant red sand dunes beside the ocean", at: [15.4, -24.7], unesco: "Namib Sand Sea · 1430 · 2013" },
  { id: "zimbabwe", name: "Great Zimbabwe", country: "Zimbabwe", continent: "africa", kind: "human-made", feature: "curving stone walls of a city begun in the 11th century by ancestors of the Shona people", at: [30.93, -20.27], unesco: "Great Zimbabwe National Monument · 364 · 1986" },
  { id: "halong", name: "Ha Long Bay", country: "Vietnam", continent: "asia", kind: "natural", feature: "hundreds of steep limestone islands in the sea", at: [107.1, 20.9], unesco: "Ha Long Bay – Cat Ba Archipelago · 672 · 1994" },
  { id: "angkor", name: "Angkor Wat", country: "Cambodia", continent: "asia", kind: "human-made", feature: "a huge stone temple with towers and a moat", at: [103.87, 13.41], unesco: "Angkor · 668 · 1992" },
  { id: "petra", name: "Petra", country: "Jordan", continent: "asia", kind: "human-made", feature: "buildings carved into pink rock cliffs", at: [35.44, 30.33], unesco: "Petra · 326 · 1985" },
  { id: "dolomites", name: "The Dolomites", country: "Italy", continent: "europe", kind: "natural", feature: "jagged, pale mountain peaks", at: [11.85, 46.43], unesco: "The Dolomites · 1237 · 2009" },
  { id: "stonehenge", name: "Stonehenge", country: "the United Kingdom", continent: "europe", kind: "human-made", feature: "a ring of giant standing stones", at: [-1.83, 51.18], unesco: "Stonehenge, Avebury and Associated Sites · 373 · 1986" },
  { id: "acropolis", name: "The Acropolis", country: "Greece", continent: "europe", kind: "human-made", feature: "ancient temples with tall columns on a rocky hill", at: [23.73, 37.97], unesco: "Acropolis, Athens · 404 · 1987" },
  { id: "yellowstone", name: "Yellowstone", country: "the United States", continent: "na", kind: "natural", feature: "hot springs and geysers that shoot water into the air", at: [-110.6, 44.6], unesco: "Yellowstone National Park · 28 · 1978" },
  { id: "teotihuacan", name: "Teotihuacan", country: "Mexico", continent: "na", kind: "human-made", feature: "the giant stepped Pyramid of the Sun", at: [-98.84, 19.69], unesco: "Pre-Hispanic City of Teotihuacan · 414 · 1987" },
  { id: "liberty", name: "The Statue of Liberty", country: "the United States", continent: "na", kind: "human-made", feature: "a huge copper statue holding up a torch in a harbour", at: [-74.04, 40.69], unesco: "Statue of Liberty · 307 · 1984" },
  { id: "angelfalls", name: "Angel Falls (Kerepakupai Merú)", country: "Venezuela", continent: "sa", kind: "natural", feature: "a waterfall almost a kilometre high, falling off a flat-topped mountain", at: [-62.54, 5.97], unesco: "Canaima National Park · 701 · 1994" },
  { id: "nazca", name: "The Nazca Lines", country: "Peru", continent: "sa", kind: "human-made", feature: "giant drawings scratched into the desert ground", at: [-75.13, -14.74], unesco: "Lines and Geoglyphs of Nasca and Palpa · 700 · 1994" },
  { id: "sugarloaf", name: "Sugarloaf Mountain", country: "Brazil", continent: "sa", kind: "natural", feature: "a round rock mountain rising straight out of a bay", at: [-43.16, -22.95], unesco: "Rio de Janeiro: Carioca Landscapes between the Mountain and the Sea · 1100 · 2012" },
  { id: "uluru", name: "Uluṟu", country: "Australia", continent: "australia", kind: "natural", feature: "a giant red rock in the desert, sacred to the Aṉangu people", at: [131.04, -25.34], unesco: "Uluṟu-Kata Tjuṯa National Park · 447 · 1987" },
  { id: "purnululu", name: "The Bungle Bungle Range", country: "Australia", continent: "australia", kind: "natural", feature: "rock domes striped orange and black, in the lands of the Gija, Jaru and Malngin peoples", at: [128.4, -17.5], unesco: "Purnululu National Park · 1094 · 2003" },
  { id: "exhibition", name: "The Royal Exhibition Building", country: "Australia", continent: "australia", kind: "human-made", feature: "a grand old hall with a big dome", at: [144.97, -37.8], unesco: "Royal Exhibition Building and Carlton Gardens · 1131 · 2004" },
  { id: "erebus", name: "Mount Erebus", country: null, continent: "antarctica", kind: "natural", feature: "an active volcano with a lake of lava in its crater", at: [167.15, -77.53], unesco: null },
  { id: "vinson", name: "Vinson Massif", country: null, continent: "antarctica", kind: "natural", feature: "a range of high, snowy peaks", at: [-85.6, -78.5], unesco: null },
  { id: "dryvalleys", name: "The McMurdo Dry Valleys", country: null, continent: "antarctica", kind: "natural", feature: "bare, rocky valleys with almost no ice or snow", at: [162, -77.5], unesco: null },
];
export const landmarkById = (id: string): Landmark => LANDMARKS.find((l) => l.id === id) ?? LANDMARKS[0]!;
/** Spare country pages (country mode): one per inhabited continent, none of them a landmark's country. */
export const SPARE_COUNTRY: Partial<Record<ContinentId, string>> = {
  africa: "Kenya", asia: "Japan", europe: "France", na: "Canada", sa: "Argentina",
};
/** Country → continent for every country page (landmark countries + spares). */
export function countryContinent(country: string): ContinentId | null {
  const lm = LANDMARKS.find((l) => l.country === country);
  if (lm) return lm.continent;
  const e = Object.entries(SPARE_COUNTRY).find(([, c]) => c === country);
  return e ? (e[0] as ContinentId) : null;
}

// ------------------------------------------------------------------------------------------------ Pen-Pal Table
export type HomeId = "stilts" | "earth" | "steeproof" | "whitewalls" | "windtower" | "insulated";
/** Whether a home answers heat, cold or water (fit items offer one home per family). */
export const HOME_FAMILY: Record<HomeId, "water" | "hot" | "cold"> = {
  stilts: "water", earth: "hot", whitewalls: "hot", windtower: "hot", steeproof: "cold", insulated: "cold",
};
/**
 * Homes that would also be defensible for a clue of another family, so they are never offered beside it (review M2):
 * well-insulated walls also keep heat out, and thick earth walls also hold warmth.
 */
export const FIT_NEVER: Record<"water" | "hot" | "cold", readonly HomeId[]> = { water: [], hot: ["insulated"], cold: ["earth"] };
export const HOME_NAME: Record<HomeId, string> = {
  stilts: "Houses on tall stilts",
  earth: "Thick walls made of earth",
  steeproof: "Very steep roofs",
  whitewalls: "Walls painted white",
  windtower: "Tall wind towers",
  insulated: "Thick, well-insulated walls and triple windows",
};
/**
 * A pen-pal letter (Hoot). Three reasons of similar length (unit-tested): the one that fits the place, a plausible
 * reason that doesn't (`wrong`), and one that is true but doesn't explain it (`notWhy`). Homes also have three
 * "which sentence is fair?" lines: the place itself (`fair`), the whole country (`most`) and everyone (`everyone`).
 */
export interface PenPal {
  id: string;
  kind: "home" | "food";
  /** The letter (on screen). Culture lines say "many people / families / homes / farms in …". */
  letter: string;
  question: string;
  right: string;
  wrong: string;
  notWhy: string;
  fair?: { right: string; most: string; everyone: string };
  /** The scene: buildings or crops only, never people. */
  scene: string;
  continent: ContinentId;
}
export const PENPALS: readonly PenPal[] = [
  {
    id: "tonlesap", kind: "home", scene: "stilts", continent: "asia",
    letter: "Many families in villages around the Tonlé Sap lake in Cambodia live in houses on tall stilts.",
    question: "Why do the houses stand on stilts?",
    right: "The lake rises in the rainy season, so the floors stay above the water.",
    wrong: "The stilts make the houses taller, so they can be seen from far across the lake.",
    notWhy: "Many of the houses are built of wood, with roofs of metal or leaves.",
    fair: { right: "Many families around the Tonlé Sap lake live in stilt houses.", most: "Most people in Cambodia live in stilt houses on the lake.", everyone: "Everyone in Cambodia lives in a house on stilts." },
  },
  {
    id: "morocco", kind: "home", scene: "earth", continent: "africa",
    letter: "Many old homes in desert villages of the Drâa Valley in Morocco have very thick walls made of earth.",
    question: "Why are the walls so thick?",
    right: "Thick earth walls keep rooms cooler by day and warmer at night.",
    wrong: "Thick walls are needed to hold up heavy roofs made of stone.",
    notWhy: "The earth for the walls is dug from the ground near the village.",
    fair: { right: "Many old homes in the Drâa Valley have thick earth walls.", most: "Most people in Morocco live in earth houses in the desert.", everyone: "Every home in Morocco is made of earth." },
  },
  {
    id: "shirakawa", kind: "home", scene: "steeproof", continent: "asia",
    letter: "Many old farmhouses in Shirakawa-gō, a snowy mountain village in Japan, have very steep thatched roofs.",
    question: "Why are the roofs so steep?",
    right: "Heavy winter snow slides off a steep roof instead of piling up.",
    wrong: "Steep roofs let the summer sun shine straight into the rooms.",
    notWhy: "The roofs are thatched with grass cut from the nearby hillsides.",
    fair: { right: "Many old farmhouses in Shirakawa-gō have steep thatched roofs.", most: "Most houses in Japan have steep thatched roofs.", everyone: "Every house in Japan has a thatched roof." },
  },
  {
    id: "cyclades", kind: "home", scene: "whitewalls", continent: "europe",
    letter: "Many houses on the Cyclades islands of Greece are painted white.",
    question: "Why are the walls painted white?",
    right: "White walls reflect the strong summer sun, helping keep rooms cooler.",
    wrong: "White walls soak up the sun's heat to warm the rooms in summer.",
    notWhy: "Many of the houses are built close together on steep, rocky hillsides.",
    fair: { right: "Many houses on the Cyclades islands are painted white.", most: "Most houses in Greece are painted white.", everyone: "Every house in Greece is painted white." },
  },
  {
    id: "yazd", kind: "home", scene: "windtower", continent: "asia",
    letter: "Many old houses in Yazd, a hot desert city in Iran, have tall wind towers on the roof.",
    question: "What are the wind towers for?",
    right: "They catch breezes high up and send cooler air down into rooms.",
    wrong: "They let the smoke from cooking fires escape out of the house.",
    notWhy: "They are built from mud bricks, like the houses underneath them.",
    fair: { right: "Many old houses in Yazd have wind towers on the roof.", most: "Most houses in Iran have wind towers.", everyone: "Every house in Iran has a wind tower." },
  },
  {
    id: "lapland", kind: "home", scene: "insulated", continent: "europe",
    letter: "Many homes in northern Finland have thick, well-insulated walls and windows with three layers of glass.",
    question: "Why are the walls and windows built like that?",
    right: "They keep the heat inside the house through long, freezing winters.",
    wrong: "They let cool air flow through the rooms on warm summer days.",
    notWhy: "Many homes there are built of wood from the large forests nearby.",
    fair: { right: "Many homes in northern Finland have triple-glazed windows.", most: "Most people in Finland live in log cabins in the forest.", everyone: "Everyone in Finland lives in the same kind of house." },
  },
  {
    id: "amsterdam", kind: "home", scene: "piles", continent: "europe",
    letter: "Many homes in Amsterdam, in the Netherlands, stand on long piles driven deep into the ground.",
    question: "Why do the homes stand on long piles?",
    right: "The ground is soft and wet, so the piles reach firmer ground below.",
    wrong: "Long piles let air flow under the houses to keep them cool.",
    notWhy: "Many of the homes are tall and narrow, with pointed gables on top.",
  },
  {
    id: "bangladesh", kind: "home", scene: "mound", continent: "asia",
    letter: "Many families on river islands in Bangladesh build their homes on raised mounds of earth.",
    question: "Why are the homes built on mounds?",
    right: "The rivers flood in the monsoon, so the raised floors stay dry.",
    wrong: "The mounds keep the homes warm when cold winter winds blow.",
    notWhy: "Many homes there have walls made of woven bamboo or metal sheets.",
  },
  {
    id: "florida", kind: "home", scene: "shutters", continent: "na",
    letter: "Many homes in the Florida Keys, in the United States, have strong storm shutters over their windows.",
    question: "Why do the homes have storm shutters?",
    right: "Hurricanes bring very strong winds, so shutters protect the windows.",
    wrong: "The shutters keep the rooms dark so people can sleep in the day.",
    notWhy: "Many of the homes are close to the sea and painted bright colours.",
  },
  {
    id: "utqiagvik", kind: "home", scene: "posts", continent: "na",
    letter: "Many homes in Utqiaġvik, a town in Arctic Alaska, stand on posts above the ground.",
    question: "Why do the homes stand on posts?",
    right: "The ground is frozen, and the posts stop the home's heat thawing it.",
    wrong: "The posts let the homes be moved to a sunnier spot each summer.",
    notWhy: "Many homes there are built from wood brought in by plane or ship.",
  },
  {
    id: "mekong", kind: "food", scene: "rice", continent: "asia",
    letter: "Many people in Vietnam eat rice at most meals.",
    question: "Why does rice grow so well in places like the Mekong Delta?",
    right: "Rice grows well where it is warm and there is plenty of water.",
    wrong: "Rice grows best where winters are cold and the soil stays dry.",
    notWhy: "Rice can be made into noodles, rice paper and many other foods.",
  },
  {
    id: "oman", kind: "food", scene: "dates", continent: "asia",
    letter: "Many people in Oman grow and eat dates.",
    question: "Why do date palms grow well there?",
    right: "Date palms like hot, dry weather and reach water under oases.",
    wrong: "Date palms need heavy rain through the year, like a rainforest.",
    notWhy: "Dates are sweet, and they keep for a long time once dried.",
  },
  {
    id: "norway", kind: "food", scene: "fish", continent: "europe",
    letter: "Many people on the coast of Norway eat a lot of fish.",
    question: "Why is fish such a big part of meals there?",
    right: "The cold sea along the long coast is full of fish, such as cod.",
    wrong: "Norway's farms are too dry for crops, so people eat fish instead.",
    notWhy: "Fish can be dried, salted or smoked to keep it through winter.",
  },
  {
    id: "andes", kind: "food", scene: "quinoa", continent: "sa",
    letter: "Many people in the Andes mountains of Bolivia grow quinoa and potatoes.",
    question: "Why do these crops suit the high Andes?",
    right: "They grow well high up, where the air is cool and nights are cold.",
    wrong: "They grow best in hot, steamy lowlands with heavy daily rain.",
    notWhy: "Potatoes and quinoa can both be cooked in thick soups and warming stews.",
  },
  {
    id: "quebec", kind: "food", scene: "maple", continent: "na",
    letter: "Many farms in Quebec, Canada, make maple syrup in early spring.",
    question: "Why is spring maple-syrup time there?",
    right: "Sap flows when frosty nights are followed by warmer days.",
    wrong: "Maple trees make the most sap in the hottest weeks of summer.",
    notWhy: "Maple syrup is often poured on pancakes for breakfast.",
  },
  {
    id: "kenya", kind: "food", scene: "tea", continent: "africa",
    letter: "Many farms in the highlands of Kenya grow tea.",
    question: "Why does tea grow well there?",
    right: "Tea likes rainy hillsides, and the highlands stay mild year-round.",
    wrong: "Tea grows best in hot, dry deserts with hardly any rain.",
    notWhy: "Many people in Kenya drink their tea with plenty of milk and sugar.",
  },
  {
    id: "ghana", kind: "food", scene: "cocoa", continent: "africa",
    letter: "Many farms in Ghana grow cocoa, the beans used to make chocolate.",
    question: "Why do cocoa trees grow well there?",
    right: "Cocoa trees need warm, wet weather year-round, near the equator.",
    wrong: "Cocoa trees need a cold winter with frost to make their beans.",
    notWhy: "Cocoa beans are dried in the hot sun for days before being sold.",
  },
  {
    id: "andalusia", kind: "food", scene: "olives", continent: "europe",
    letter: "Many farms in Andalusia, in southern Spain, grow olives.",
    question: "Why do olive trees grow well there?",
    right: "Olive trees cope with long, hot, dry summers and mild winters.",
    wrong: "Olive trees need frequent rain and cool, cloudy summers.",
    notWhy: "Olive oil is used for cooking and on salads in many homes.",
  },
  {
    id: "pampas", kind: "food", scene: "cattle", continent: "sa",
    letter: "Many farms on the Pampas of Argentina raise cattle.",
    question: "Why is the Pampas good for raising cattle?",
    right: "Its wide, flat grasslands give the cattle plenty of grass to eat.",
    wrong: "Its thick, shady rainforest keeps the cattle out of the hot summer sun.",
    notWhy: "Many people there cook beef over the coals of a big outdoor grill.",
  },
  {
    id: "kerala", kind: "food", scene: "coconut", continent: "asia",
    letter: "Many farms in Kerala, in southern India, grow coconut palms.",
    question: "Why do coconut palms grow well there?",
    right: "Coconut palms like warm, wet weather and sandy soil by the coast.",
    wrong: "Coconut palms grow best high in cold mountains, far from the sea.",
    notWhy: "Coconut milk and coconut oil are used in many dishes cooked there.",
  },
];
export const penpalById = (id: string): PenPal => PENPALS.find((x) => x.id === id) ?? PENPALS[0]!;

/** "Which home fits?" clues: each clue fits exactly one home family (and, within it, the home named). */
export interface FitClue { id: string; text: string; home: HomeId }
export const FIT_CLUES: readonly FitClue[] = [
  { id: "flood", text: "The river floods the village every rainy season.", home: "stilts" },
  { id: "lakerise", text: "The lake around the village grows much bigger every monsoon.", home: "stilts" },
  { id: "hotdry", text: "Days are scorching and dry, and desert nights turn cold.", home: "earth" },
  { id: "nowood", text: "Summers are baking hot and dry, and there are hardly any trees for wood.", home: "earth" },
  { id: "snow", text: "Heavy snow falls on the mountain village all winter.", home: "steeproof" },
  { id: "snowload", text: "Every winter, snow piles up deep and heavy on the roofs.", home: "steeproof" },
  { id: "freezing", text: "Winters are long, dark and far below freezing.", home: "insulated" },
  { id: "minus40", text: "On winter nights it can stay below −30 °C for weeks.", home: "insulated" },
  { id: "sunisland", text: "A dry island with strong, bright summer sun.", home: "whitewalls" },
  { id: "sunnycoast", text: "Long summers of fierce sun and clear skies beside the sea.", home: "whitewalls" },
  { id: "stillheat", text: "A hot desert city where the air at street level is still, but breezes blow high above the roofs.", home: "windtower" },
  { id: "rooftopbreeze", text: "Summer days are baking hot, and the only breeze blows above the rooftops.", home: "windtower" },
];

// ------------------------------------------------------------------------------------------------ Atlas Page (finale)
export type Hemi = "north" | "south" | "equator";
export type Season = "spring" | "summer" | "autumn" | "winter";
export type Pack = "coat" | "summer" | "between" | "polar";
export const HEMI_TEXT: Record<Hemi, string> = { north: "Northern", south: "Southern", equator: "On the equator" };
export const SEASON_TEXT: Record<Season, string> = { spring: "Spring", summer: "Summer", autumn: "Autumn (fall)", winter: "Winter" };
/** Each pack says what it is for, so the season chosen points to one pack (and polar winters to the polar pack). */
export const PACK_TEXT: Record<Pack, string> = {
  coat: "Winter-coat pack: warm coat, scarf, gloves",
  summer: "Summer pack: sun hat, T-shirt, shorts",
  between: "Spring-and-autumn pack: light jacket, jumper, umbrella",
  polar: "Polar pack: polar suit, snow goggles, face mask",
};
export const PACK_SHORT: Record<Pack, string> = { coat: "Winter-coat pack", summer: "Summer pack", between: "Spring-and-autumn pack", polar: "Polar pack" };
/**
 * Places outside the tropics (|latitude| > 23.5°), where the four seasons are clear (the tropics have wet and dry
 * seasons instead; postcard-trip's rule). Cities have cool winters without polar cold (review M3: Los Angeles and Cape
 * Town, whose winter days are mild enough to argue for a summer pack, were replaced). The two polar places are asked
 * about only in their winter. Months are the middle of a season: January, April, July, October.
 */
export interface AtlasPlace { id: string; name: string; prep: "in" | "at"; at: LonLat; continent: ContinentId; polar: boolean }
export const ATLAS_PLACES: readonly AtlasPlace[] = [
  { id: "buenosaires", name: "Buenos Aires, Argentina", prep: "in", at: [-58.4, -34.6], continent: "sa", polar: false },
  { id: "santiago", name: "Santiago, Chile", prep: "in", at: [-70.65, -33.45], continent: "sa", polar: false },
  { id: "hobart", name: "Hobart, Australia", prep: "in", at: [147.33, -42.88], continent: "australia", polar: false },
  { id: "melbourne", name: "Melbourne, Australia", prep: "in", at: [144.96, -37.81], continent: "australia", polar: false },
  { id: "rome", name: "Rome, Italy", prep: "in", at: [12.5, 41.9], continent: "europe", polar: false },
  { id: "madrid", name: "Madrid, Spain", prep: "in", at: [-3.7, 40.42], continent: "europe", polar: false },
  { id: "tokyo", name: "Tokyo, Japan", prep: "in", at: [139.69, 35.69], continent: "asia", polar: false },
  { id: "newyork", name: "New York, the United States", prep: "in", at: [-74.01, 40.71], continent: "na", polar: false },
  { id: "antarctic", name: "a research station on the coast of Antarctica", prep: "at", at: [166.67, -77.85], continent: "antarctica", polar: true },
  { id: "alaska", name: "the Arctic tundra of northern Alaska, the United States", prep: "in", at: [-156.8, 71.29], continent: "na", polar: true },
];
export const atlasPlaceById = (id: string): AtlasPlace => ATLAS_PLACES.find((p) => p.id === id) ?? ATLAS_PLACES[0]!;
export type Month = "january" | "april" | "july" | "october";
export const MONTHS: readonly Month[] = ["january", "april", "july", "october"];
export const MONTH_TEXT: Record<Month, string> = { january: "January", april: "April", july: "July", october: "October" };
export const hemiOf = (p: AtlasPlace): Hemi => (p.at[1] > 0 ? "north" : "south");
const NORTH_SEASON: Record<Month, Season> = { january: "winter", april: "spring", july: "summer", october: "autumn" };
const OTHER: Record<Season, Season> = { winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" };
/** Meteorological seasons: in the north Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov autumn; the south is opposite. */
export function seasonOf(p: AtlasPlace, m: Month): Season {
  const s = NORTH_SEASON[m];
  return hemiOf(p) === "north" ? s : OTHER[s];
}
export const oppositeSeason = (s: Season): Season => OTHER[s];
export function packOf(p: AtlasPlace, m: Month): Pack {
  const s = seasonOf(p, m);
  if (s === "summer") return "summer";
  if (s === "winter") return p.polar ? "polar" : "coat";
  return "between";
}
