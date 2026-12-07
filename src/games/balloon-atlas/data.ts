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
  | "shorts" | "sunglasses";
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
};
/** Why a needed item helps (shown after the answer and in the worked model). */
export const GEAR_WHY: Record<GearId, string> = {
  sunhat: "shade from the strong sun",
  water: "it's very dry and hot",
  sleeves: "keep the sun off your skin",
  parka: "it's freezing",
  mitts: "keep your hands warm",
  woollyhat: "keep your head warm",
  snowshoes: "walk on deep snow",
  goggles: "protect your eyes from snow and wind",
  poncho: "it rains almost every day",
  repellent: "keep biting insects away",
  quickdry: "dry fast in the damp",
  boots: "wet, muddy or boggy ground",
  net: "clouds of mosquitoes",
  shorts: "",
  sunglasses: "strong sun and glare from snow",
};

export type Biome = "hotdesert" | "rainforest" | "tundrawinter" | "colddesert" | "mountaintop" | "tundrasummer";
/**
 * A trip: the pen pal's letter states the season and the conditions, so every item is clearly needed (N), clearly
 * useless (U) or never shown for that trip (anything that could be argued either way, e.g. sunglasses in a hot desert).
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
export const TRIPS: readonly Trip[] = [
  {
    id: "sahara", biome: "hotdesert", place: "the Sahara Desert, Africa", continent: "africa", scene: "hotdesert",
    letter: "Summer in the Sahara: blazing sun all day, and no rain for months.",
    needed: ["sunhat", "water", "sleeves"], useless: ["parka", "mitts", "woollyhat", "snowshoes", "poncho"],
  },
  {
    id: "amazon", biome: "rainforest", place: "the Amazon rainforest, South America", continent: "sa", scene: "rainforest",
    letter: "The Amazon rainforest: hot and steamy, with rain almost every afternoon.",
    needed: ["poncho", "repellent", "quickdry", "boots"], useless: ["parka", "mitts", "woollyhat", "snowshoes", "goggles"],
  },
  {
    id: "congo", biome: "rainforest", place: "the Congo rainforest, Africa", continent: "africa", scene: "rainforest",
    letter: "The Congo rainforest in Africa: hot and humid, with heavy rain most days.",
    needed: ["poncho", "repellent", "quickdry", "boots"], useless: ["parka", "mitts", "woollyhat", "snowshoes", "goggles"],
  },
  {
    id: "borneo", biome: "rainforest", place: "the rainforest of Borneo, Asia", continent: "asia", scene: "rainforest",
    letter: "The rainforest on the island of Borneo in Asia: hot, damp and rainy all year.",
    needed: ["poncho", "repellent", "quickdry", "boots"], useless: ["parka", "mitts", "woollyhat", "snowshoes", "goggles"],
  },
  {
    id: "queensland", biome: "rainforest", place: "the rainforest of northern Queensland, Australia", continent: "australia", scene: "rainforest",
    letter: "The rainforest in northern Queensland, Australia, in the wet season: hot, humid and rainy.",
    needed: ["poncho", "repellent", "quickdry", "boots"], useless: ["parka", "mitts", "woollyhat", "snowshoes", "goggles"],
  },
  {
    id: "arcticwinter", biome: "tundrawinter", place: "the Arctic tundra in northern Canada, North America", continent: "na", scene: "tundrawinter",
    letter: "January on the Arctic tundra in northern Canada: deep snow, icy wind, and dark most of the day.",
    needed: ["parka", "mitts", "woollyhat", "snowshoes", "goggles"], useless: ["shorts", "sunhat", "net", "repellent"],
  },
  {
    id: "gobi", biome: "colddesert", place: "the Gobi Desert, Asia", continent: "asia", scene: "colddesert",
    letter: "January in the Gobi Desert in Mongolia: freezing cold and very dry, with hardly any rain or snow.",
    needed: ["parka", "mitts", "woollyhat"], useless: ["shorts", "net", "repellent", "poncho"],
  },
  {
    id: "kilimanjaro", biome: "mountaintop", place: "the top of Mount Kilimanjaro, Africa", continent: "africa", scene: "mountaintop",
    letter: "The climb to the top of Mount Kilimanjaro, near the equator: icy, windy and very sunny up high.",
    needed: ["parka", "mitts", "woollyhat", "sunglasses"], useless: ["shorts", "net", "repellent"],
  },
  {
    id: "arcticsummer", biome: "tundrasummer", place: "the Arctic tundra in northern Canada, North America", continent: "na", scene: "tundrasummer",
    letter: "July on the Arctic tundra in northern Canada: cool, the snow has melted, boggy ground and clouds of mosquitoes.",
    needed: ["net", "repellent", "boots"], useless: ["snowshoes", "goggles", "shorts"],
  },
];
export const tripById = (id: string): Trip => TRIPS.find((t) => t.id === id) ?? TRIPS[0]!;
export const HOT_GEAR: readonly GearId[] = ["sunhat", "sleeves", "shorts", "water"];
export const COLD_GEAR: readonly GearId[] = ["parka", "mitts", "woollyhat", "snowshoes", "goggles"];

/** Continents for the rainforest map (tick every continent with tropical rainforest). North America is left out: Central America has rainforest. */
export const RAINFOREST_YES: readonly ContinentId[] = ["sa", "africa", "asia", "australia"];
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
  plain: "wide, flat, low land",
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
  plain: "low and flat",
};
export const COAST: readonly LandformId[] = ["island", "peninsula", "bay", "delta"];
export const INLAND: readonly LandformId[] = ["valley", "plateau", "mountain", "plain"];
/**
 * Where each landform's spot button sits on the panorama (viewBox 400 × 236; buttons ≥ 58 units apart), and the point on
 * the feature its stalk points to (buttons sit beside small features so they never hide what they name).
 */
export const SPOT_AT: Record<LandformId, readonly [number, number]> = {
  mountain: [46, 66], plateau: [152, 100], valley: [86, 140], plain: [182, 176],
  delta: [244, 214], bay: [300, 92], peninsula: [352, 206], island: [366, 86],
};
export const SPOT_DOT: Partial<Record<LandformId, readonly [number, number]>> = {
  mountain: [52, 24], plateau: [152, 50], delta: [290, 210], peninsula: [356, 166], island: [366, 42],
};
/** Two landforms that a careful child could argue are one another on this drawing never meet in one item. */
export const LANDFORM_CLASH: readonly (readonly [LandformId, LandformId])[] = [["plain", "delta"], ["plain", "valley"]];
export const clashes = (a: LandformId, b: LandformId) => LANDFORM_CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

// ------------------------------------------------------------------------------------------------ River Run
export type RiverStage = "source" | "upper" | "middle" | "mouth";
export const RIVER_STAGES: readonly RiverStage[] = ["source", "upper", "middle", "mouth"];
/** Two wordings per stage (a spring-fed and a glacier-fed river; a delta or an estuary at the mouth). */
export const STAGE_TEXT: Record<RiverStage, readonly [string, string]> = {
  source: ["Source: a spring high in the mountains", "Source: melting ice from a mountain glacier"],
  upper: ["A fast stream rushing down a steep, narrow valley", "A rocky stream tumbling down a steep hillside"],
  middle: ["A wide river winding slowly across a flat plain", "A broad river curving in big loops over flat land"],
  mouth: ["Mouth: the river meets the sea and drops mud, building a delta", "Mouth: the river widens into an estuary and meets the sea"],
};
export const STAGE_SHORT: Record<RiverStage, string> = { source: "Source", upper: "Steep stream", middle: "Winding river", mouth: "Mouth" };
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
  { id: "mississippi", name: "the Mississippi", continent: "na", flows: "s", side: "w", source: [-95.2, 47.2], mouth: [-89.3, 29.1], high: "higher ground at Lake Itasca", sea: "Gulf of Mexico" },
  { id: "amazon", name: "the Amazon", continent: "sa", flows: "e", side: "s", source: [-73.5, -4.4], mouth: [-50, -0.2], high: "Andes mountains", sea: "Atlantic Ocean" },
  { id: "yangtze", name: "the Yangtze", continent: "asia", flows: "e", side: "n", source: [91, 33.5], mouth: [121.8, 31.4], high: "Tibetan Plateau", sea: "East China Sea" },
  { id: "thames", name: "the Thames", continent: "europe", flows: "e", side: "s", source: [-2.03, 51.69], mouth: [0.8, 51.5], high: "Cotswold Hills", sea: "North Sea" },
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
  { id: "zimbabwe", name: "Great Zimbabwe", country: "Zimbabwe", continent: "africa", kind: "human-made", feature: "the curving stone walls of an ancient city", at: [30.93, -20.27], unesco: "Great Zimbabwe National Monument · 364 · 1986" },
  { id: "halong", name: "Ha Long Bay", country: "Vietnam", continent: "asia", kind: "natural", feature: "hundreds of steep limestone islands in the sea", at: [107.1, 20.9], unesco: "Ha Long Bay – Cat Ba Archipelago · 672 · 1994" },
  { id: "angkor", name: "Angkor Wat", country: "Cambodia", continent: "asia", kind: "human-made", feature: "a huge stone temple with towers and a moat", at: [103.87, 13.41], unesco: "Angkor · 668 · 1992" },
  { id: "petra", name: "Petra", country: "Jordan", continent: "asia", kind: "human-made", feature: "buildings carved into pink rock cliffs", at: [35.44, 30.33], unesco: "Petra · 326 · 1985" },
  { id: "dolomites", name: "The Dolomites", country: "Italy", continent: "europe", kind: "natural", feature: "jagged, pale mountain peaks", at: [11.85, 46.43], unesco: "The Dolomites · 1237 · 2009" },
  { id: "stonehenge", name: "Stonehenge", country: "the United Kingdom", continent: "europe", kind: "human-made", feature: "a ring of giant standing stones", at: [-1.83, 51.18], unesco: "Stonehenge, Avebury and Associated Sites · 373 · 1986" },
  { id: "acropolis", name: "The Acropolis", country: "Greece", continent: "europe", kind: "human-made", feature: "ancient temples with tall columns on a rocky hill", at: [23.73, 37.97], unesco: "Acropolis, Athens · 404 · 1987" },
  { id: "yellowstone", name: "Yellowstone", country: "the United States", continent: "na", kind: "natural", feature: "hot springs and geysers that shoot water into the air", at: [-110.6, 44.6], unesco: "Yellowstone National Park · 28 · 1978" },
  { id: "teotihuacan", name: "Teotihuacan", country: "Mexico", continent: "na", kind: "human-made", feature: "the giant stepped Pyramid of the Sun", at: [-98.84, 19.69], unesco: "Pre-Hispanic City of Teotihuacan · 414 · 1987" },
  { id: "liberty", name: "The Statue of Liberty", country: "the United States", continent: "na", kind: "human-made", feature: "a huge copper statue holding up a torch in a harbour", at: [-74.04, 40.69], unesco: "Statue of Liberty · 307 · 1984" },
  { id: "angelfalls", name: "Angel Falls", country: "Venezuela", continent: "sa", kind: "natural", feature: "a waterfall almost a kilometre high, falling off a flat-topped mountain", at: [-62.54, 5.97], unesco: "Canaima National Park · 701 · 1994" },
  { id: "nazca", name: "The Nazca Lines", country: "Peru", continent: "sa", kind: "human-made", feature: "giant drawings scratched into the desert ground", at: [-75.13, -14.74], unesco: "Lines and Geoglyphs of Nasca and Palpa · 700 · 1994" },
  { id: "sugarloaf", name: "Sugarloaf Mountain", country: "Brazil", continent: "sa", kind: "natural", feature: "a round rock mountain rising straight out of a bay", at: [-43.16, -22.95], unesco: "Rio de Janeiro: Carioca Landscapes between the Mountain and the Sea · 1100 · 2012" },
  { id: "uluru", name: "Uluṟu", country: "Australia", continent: "australia", kind: "natural", feature: "a giant red rock in the desert, sacred to the Aṉangu people", at: [131.04, -25.34], unesco: "Uluṟu-Kata Tjuṯa National Park · 447 · 1987" },
  { id: "purnululu", name: "The Bungle Bungle Range", country: "Australia", continent: "australia", kind: "natural", feature: "rock domes striped orange and black", at: [128.4, -17.5], unesco: "Purnululu National Park · 1094 · 2003" },
  { id: "exhibition", name: "The Royal Exhibition Building", country: "Australia", continent: "australia", kind: "human-made", feature: "a grand old hall with a big dome", at: [144.97, -37.8], unesco: "Royal Exhibition Building and Carlton Gardens · 1131 · 2004" },
  { id: "erebus", name: "Mount Erebus", country: null, continent: "antarctica", kind: "natural", feature: "an active volcano on an icy island", at: [167.15, -77.53], unesco: null },
  { id: "vinson", name: "Vinson Massif", country: null, continent: "antarctica", kind: "natural", feature: "the highest mountains on the coldest continent", at: [-85.6, -78.5], unesco: null },
  { id: "dryvalleys", name: "The McMurdo Dry Valleys", country: null, continent: "antarctica", kind: "natural", feature: "icy valleys with almost no snow: one of the driest places on Earth", at: [162, -77.5], unesco: null },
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
/** Whether a home answers heat, cold or water (fit items never offer two of the same family). */
export const HOME_FAMILY: Record<HomeId, "water" | "hot" | "cold"> = {
  stilts: "water", earth: "hot", whitewalls: "hot", windtower: "hot", steeproof: "cold", insulated: "cold",
};
export const HOME_NAME: Record<HomeId, string> = {
  stilts: "Houses on tall stilts",
  earth: "Thick walls made of earth",
  steeproof: "Very steep roofs",
  whitewalls: "Walls painted white",
  windtower: "Tall wind towers",
  insulated: "Thick, well-insulated walls and triple windows",
};
export interface PenPal {
  id: string;
  kind: "home" | "food";
  /** The letter (on screen). Culture lines say "many people in …" / "many homes in …". */
  letter: string;
  question: string;
  right: string;
  /** A reason that fits a different climate (misconception: ignoring the place). */
  climate: string;
  /** An overgeneralisation (misconception: everyone in a country lives the same way). */
  everyone: string;
  /** The scene: buildings or crops only, never people. */
  scene: string;
  continent: ContinentId;
}
export const PENPALS: readonly PenPal[] = [
  {
    id: "tonlesap", kind: "home", scene: "stilts", continent: "asia",
    letter: "Many families in villages around the Tonlé Sap lake in Cambodia live in houses on tall stilts.",
    question: "Why do the houses stand on stilts?",
    right: "The lake grows much bigger in the rainy season, so the floors stay above the water.",
    climate: "Tall stilts lift the houses above deep winter snow.",
    everyone: "Everyone in Cambodia lives in a house on stilts.",
  },
  {
    id: "morocco", kind: "home", scene: "earth", continent: "africa",
    letter: "Many old homes in desert villages in southern Morocco have very thick walls made of earth.",
    question: "Why are the walls so thick?",
    right: "Thick earth walls keep rooms cooler in the hot day and warmer in the cold desert night.",
    climate: "Thick walls keep out the heavy rain that falls every day.",
    everyone: "Everyone in Morocco lives in a house made of earth.",
  },
  {
    id: "shirakawa", kind: "home", scene: "steeproof", continent: "asia",
    letter: "Many old farmhouses in Shirakawa-gō, a snowy mountain village in Japan, have very steep thatched roofs.",
    question: "Why are the roofs so steep?",
    right: "Heavy winter snow slides off a steep roof instead of piling up on it.",
    climate: "A steep roof keeps the house cool in hot desert sun.",
    everyone: "Every house in Japan has a steep thatched roof.",
  },
  {
    id: "cyclades", kind: "home", scene: "whitewalls", continent: "europe",
    letter: "Many houses on the Cyclades islands of Greece are painted white.",
    question: "Why are the walls painted white?",
    right: "White walls reflect the strong summer sun, which helps keep the houses cooler.",
    climate: "White walls soak up heat to keep houses warm in long snowy winters.",
    everyone: "Every house in Greece is painted white.",
  },
  {
    id: "yazd", kind: "home", scene: "windtower", continent: "asia",
    letter: "Many old houses in Yazd, a hot desert city in Iran, have tall wind towers on the roof.",
    question: "What are the wind towers for?",
    right: "They catch breezes high up and send cooler air down into the rooms.",
    climate: "They keep the roof dry in the rainy season.",
    everyone: "Every house in Iran has a wind tower.",
  },
  {
    id: "lapland", kind: "home", scene: "insulated", continent: "europe",
    letter: "Many homes in northern Finland have thick, well-insulated walls and windows with three layers of glass.",
    question: "Why are the walls and windows built like that?",
    right: "They keep the heat inside through the long, freezing winters.",
    climate: "They let cool breezes in on hot, sticky days.",
    everyone: "Everyone in Finland lives in exactly the same kind of house.",
  },
  {
    id: "mekong", kind: "food", scene: "rice", continent: "asia",
    letter: "Many people in Vietnam eat rice at most meals.",
    question: "Why does rice grow so well in places like the Mekong Delta?",
    right: "Rice grows well where it is warm and wet, in flooded fields.",
    climate: "Rice grows best in cold, dry places with little water.",
    everyone: "Everyone in Vietnam eats exactly the same food every day.",
  },
  {
    id: "oman", kind: "food", scene: "dates", continent: "asia",
    letter: "Many people in Oman grow and eat dates.",
    question: "Why do date palms grow well there?",
    right: "Date palms like hot, dry weather and can reach water underground at desert oases.",
    climate: "Date palms need snow every winter to grow.",
    everyone: "People in Oman eat only dates.",
  },
  {
    id: "norway", kind: "food", scene: "fish", continent: "europe",
    letter: "Many people on the coast of Norway eat a lot of fish.",
    question: "Why is fish such a big part of meals there?",
    right: "The cold sea along the long coast is full of fish, such as cod.",
    climate: "Norway's hot deserts make farming impossible.",
    everyone: "Everyone in Norway eats fish at every meal.",
  },
  {
    id: "andes", kind: "food", scene: "quinoa", continent: "sa",
    letter: "Many people in the Andes mountains of Bolivia grow quinoa and potatoes.",
    question: "Why do these crops suit the high Andes?",
    right: "They grow well high up, where the air is cool and the nights are cold.",
    climate: "They need hot, wet rainforest weather all year.",
    everyone: "People in Bolivia eat nothing but quinoa.",
  },
  {
    id: "quebec", kind: "food", scene: "maple", continent: "na",
    letter: "Many people in Quebec, Canada, make maple syrup in early spring.",
    question: "Why is spring maple-syrup time there?",
    right: "Sap flows in sugar maples when frosty nights are followed by warmer days after a cold winter.",
    climate: "Maple trees make the most sap in hot, dry deserts.",
    everyone: "Everyone in Canada makes maple syrup.",
  },
];
export const penpalById = (id: string): PenPal => PENPALS.find((x) => x.id === id) ?? PENPALS[0]!;

/** "Which home fits?" clues: each clue fits exactly one home family (and, within it, the home named). */
export interface FitClue { id: string; text: string; home: HomeId }
export const FIT_CLUES: readonly FitClue[] = [
  { id: "flood", text: "The river floods the village every rainy season.", home: "stilts" },
  { id: "hotdry", text: "Days are scorching and dry, and nights in the desert turn cold.", home: "earth" },
  { id: "snow", text: "Heavy snow falls on the mountain village all winter.", home: "steeproof" },
  { id: "freezing", text: "Winters are long, dark and far below freezing.", home: "insulated" },
  { id: "sunisland", text: "A dry island with strong, bright summer sun.", home: "whitewalls" },
  { id: "stillheat", text: "A hot desert city where the air at street level is still, but breezes blow high above the roofs.", home: "windtower" },
];

// ------------------------------------------------------------------------------------------------ Atlas Page (finale)
export type Hemi = "north" | "south" | "equator";
export type Season = "spring" | "summer" | "autumn" | "winter";
export type Pack = "mild" | "summer" | "polar";
export const HEMI_TEXT: Record<Hemi, string> = { north: "Northern", south: "Southern", equator: "On the equator" };
export const SEASON_TEXT: Record<Season, string> = { spring: "Spring", summer: "Summer", autumn: "Autumn (fall)", winter: "Winter" };
export const PACK_TEXT: Record<Pack, string> = {
  mild: "Mild-winter pack: warm jacket, scarf, gloves",
  summer: "Summer pack: sun hat, T-shirt, shorts",
  polar: "Polar pack: polar suit, snow goggles, snowshoes",
};
export const PACK_SHORT: Record<Pack, string> = { mild: "Mild-winter pack", summer: "Summer pack", polar: "Polar pack" };
/**
 * Places outside the tropics (|latitude| > 23.5°), so July and January are clearly summer or winter (the tropics have
 * wet and dry seasons instead; postcard-trip's rule). Cities have mild winters without deep snow (polar gear would be
 * absurd there); the two polar places have polar winters. Months are July and January only (mid-season, no spring or
 * autumn doubt).
 */
export interface AtlasPlace { id: string; name: string; at: LonLat; continent: ContinentId; polar: boolean }
export const ATLAS_PLACES: readonly AtlasPlace[] = [
  { id: "buenosaires", name: "Buenos Aires, Argentina", at: [-58.4, -34.6], continent: "sa", polar: false },
  { id: "santiago", name: "Santiago, Chile", at: [-70.65, -33.45], continent: "sa", polar: false },
  { id: "capetown", name: "Cape Town, South Africa", at: [18.42, -33.92], continent: "africa", polar: false },
  { id: "melbourne", name: "Melbourne, Australia", at: [144.96, -37.81], continent: "australia", polar: false },
  { id: "rome", name: "Rome, Italy", at: [12.5, 41.9], continent: "europe", polar: false },
  { id: "madrid", name: "Madrid, Spain", at: [-3.7, 40.42], continent: "europe", polar: false },
  { id: "tokyo", name: "Tokyo, Japan", at: [139.69, 35.69], continent: "asia", polar: false },
  { id: "losangeles", name: "Los Angeles, the United States", at: [-118.24, 34.05], continent: "na", polar: false },
  { id: "antarctic", name: "a research station on the coast of Antarctica", at: [166.67, -77.85], continent: "antarctica", polar: true },
  { id: "alaska", name: "the Arctic tundra of northern Alaska, the United States", at: [-156.8, 71.29], continent: "na", polar: true },
];
export const atlasPlaceById = (id: string): AtlasPlace => ATLAS_PLACES.find((p) => p.id === id) ?? ATLAS_PLACES[0]!;
export type Month = "july" | "january";
export const MONTH_TEXT: Record<Month, string> = { july: "July", january: "January" };
export const hemiOf = (p: AtlasPlace): Hemi => (p.at[1] > 0 ? "north" : "south");
/** Meteorological seasons: in the north June–August is summer and December–February winter; the south is the opposite. */
export function seasonOf(p: AtlasPlace, m: Month): Season {
  const north = hemiOf(p) === "north";
  return (m === "july") === north ? "summer" : "winter";
}
export function packOf(p: AtlasPlace, m: Month): Pack {
  const s = seasonOf(p, m);
  if (s === "summer") return "summer";
  return p.polar ? "polar" : "mild";
}
