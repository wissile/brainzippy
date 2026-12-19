/**
 * Yonder's Globe Workshop — sourced facts (pure data, no React). Every figure here is cited in
 * docs/worlds/globe-workshop.md ("Accuracy notes", with access dates) and flagged there for expert review.
 *
 *   Coordinates   GeoNames geographical database (geonames.org, CC BY 4.0), looked up 2026-12-07; Harare, Lilongwe,
 *                 Maputo and Antananarivo from the UK PCGN toponymic factfiles (gov.uk), looked up 2026-12-13. Stored to
 *                 two decimals; the game shows and asks only whole degrees (`shownLat/Lon`), and says so on screen.
 *   Time zones    IANA tz database (data.iana.org/time-zones/tzdb), current STANDARD offsets (STDOFF), looked up
 *                 2026-12-07. Daylight saving time is left out everywhere (the boards say so on screen).
 *   Areas         Encyclopaedia Britannica: Africa ≈ 30,365,000 km² (britannica.com/place/Africa); Greenland
 *                 2,166,086 km² (britannica.com/facts/Greenland), looked up 2026-12-07. Brazil 8,510,417.822 km² (IBGE,
 *                 2023 territorial areas); Australia 7,688,287 km² (Geoscience Australia), looked up 2026-12-13.
 *   China         officially one time zone, Beijing Time (Britannica, "Which huge nation has only one time zone?",
 *                 2022; timeanddate.com); "about 5,000 km" from east to west, which holds for every source the
 *                 review reached (timeanddate 4,800; Library of Congress 4,845; China Daily 5,200 km).
 *   Migration     history: National Geographic Education, "Industrialization, Labor and Life"; National Diet Library
 *                 of Japan, "100 Years of Japanese Emigration to Brazil"; The National Archives (UK), "Postwar Caribbean
 *                 migration". Push/pull/obstacle follows the textbook model (E. S. Lee, "A Theory of Migration", 1966).
 *                 The stories and letters are made up (names drawn per item, see NAMES).
 *   Trade web     the Zip-9 bike, its factory and all suppliers are FICTIONAL (labelled on screen).
 */

export type CityId =
  | "tokyo" | "delhi" | "beijing" | "moscow" | "kathmandu" | "berlin" | "bangkok" | "dubai"
  | "washington" | "ottawa" | "mexico" | "reykjavik" | "anchorage"
  | "canberra" | "wellington" | "capetown" | "perth"
  | "santiago" | "lima" | "rio" | "buenosaires"
  | "london" | "nairobi" | "chengdu"
  | "harare" | "lilongwe" | "maputo" | "antananarivo";

export interface City {
  id: CityId;
  name: string;
  country: string;
  /** GeoNames latitude / longitude in decimal degrees (north and east positive), rounded to 0.01°. */
  lat: number;
  lon: number;
  /** GeoNames id, so a reviewer can re-check the coordinates (cities added after GeoNames became unreachable carry `pcgn`). */
  geonames?: number;
  /** For cities whose coordinates come from a UK PCGN toponymic factfile: the factfile and its date. */
  pcgn?: string;
  /** IANA zone and its current standard offset from UTC in hours (5.5 = UTC+5:30). Daylight saving left out. */
  zone: string;
  utc: number;
}

export const CITIES: readonly City[] = [
  { id: "tokyo", name: "Tokyo", country: "Japan", lat: 35.69, lon: 139.69, geonames: 1850147, zone: "Asia/Tokyo", utc: 9 },
  { id: "delhi", name: "New Delhi", country: "India", lat: 28.62, lon: 77.21, geonames: 1261481, zone: "Asia/Kolkata", utc: 5.5 },
  { id: "beijing", name: "Beijing", country: "China", lat: 39.91, lon: 116.4, geonames: 1816670, zone: "Asia/Shanghai", utc: 8 },
  { id: "moscow", name: "Moscow", country: "Russia", lat: 55.75, lon: 37.62, geonames: 524901, zone: "Europe/Moscow", utc: 3 },
  { id: "kathmandu", name: "Kathmandu", country: "Nepal", lat: 27.7, lon: 85.32, geonames: 1283240, zone: "Asia/Kathmandu", utc: 5.75 },
  { id: "berlin", name: "Berlin", country: "Germany", lat: 52.52, lon: 13.41, geonames: 2950159, zone: "Europe/Berlin", utc: 1 },
  { id: "bangkok", name: "Bangkok", country: "Thailand", lat: 13.75, lon: 100.5, geonames: 1609350, zone: "Asia/Bangkok", utc: 7 },
  { id: "dubai", name: "Dubai", country: "United Arab Emirates", lat: 25.08, lon: 55.31, geonames: 292223, zone: "Asia/Dubai", utc: 4 },
  { id: "washington", name: "Washington, D.C.", country: "United States", lat: 38.9, lon: -77.04, geonames: 4140963, zone: "America/New_York", utc: -5 },
  { id: "ottawa", name: "Ottawa", country: "Canada", lat: 45.41, lon: -75.7, geonames: 6094817, zone: "America/Toronto", utc: -5 },
  { id: "mexico", name: "Mexico City", country: "Mexico", lat: 19.43, lon: -99.13, geonames: 3530597, zone: "America/Mexico_City", utc: -6 },
  { id: "reykjavik", name: "Reykjavík", country: "Iceland", lat: 64.14, lon: -21.9, geonames: 3413829, zone: "Atlantic/Reykjavik", utc: 0 },
  { id: "anchorage", name: "Anchorage", country: "United States", lat: 61.22, lon: -149.9, geonames: 5879400, zone: "America/Anchorage", utc: -9 },
  { id: "canberra", name: "Canberra", country: "Australia", lat: -35.28, lon: 149.13, geonames: 2172517, zone: "Australia/Sydney", utc: 10 },
  { id: "wellington", name: "Wellington", country: "New Zealand", lat: -41.29, lon: 174.78, geonames: 2179537, zone: "Pacific/Auckland", utc: 12 },
  { id: "capetown", name: "Cape Town", country: "South Africa", lat: -33.93, lon: 18.42, geonames: 3369157, zone: "Africa/Johannesburg", utc: 2 },
  { id: "perth", name: "Perth", country: "Australia", lat: -31.95, lon: 115.86, geonames: 2063523, zone: "Australia/Perth", utc: 8 },
  { id: "santiago", name: "Santiago", country: "Chile", lat: -33.46, lon: -70.65, geonames: 3871336, zone: "America/Santiago", utc: -4 },
  { id: "lima", name: "Lima", country: "Peru", lat: -12.04, lon: -77.03, geonames: 3936456, zone: "America/Lima", utc: -5 },
  { id: "rio", name: "Rio de Janeiro", country: "Brazil", lat: -22.91, lon: -43.18, geonames: 3451190, zone: "America/Sao_Paulo", utc: -3 },
  { id: "buenosaires", name: "Buenos Aires", country: "Argentina", lat: -34.61, lon: -58.38, geonames: 3435910, zone: "America/Argentina/Buenos_Aires", utc: -3 },
  { id: "london", name: "London", country: "United Kingdom", lat: 51.51, lon: -0.13, geonames: 2643743, zone: "Europe/London", utc: 0 },
  { id: "nairobi", name: "Nairobi", country: "Kenya", lat: -1.28, lon: 36.82, geonames: 184745, zone: "Africa/Nairobi", utc: 3 },
  // Chengdu (104°E) sits in the ideal UTC+7 strip but keeps China's one official time, UTC+8 (the time-zone strip map)
  { id: "chengdu", name: "Chengdu", country: "China", lat: 30.67, lon: 104.07, geonames: 1815286, zone: "Asia/Shanghai", utc: 8 },
  // More African coordinate cities (review M7): UK Permanent Committee on Geographical Names (PCGN) toponymic factfiles,
  // the capital's administrative-centre coordinates in degrees, minutes and seconds, converted to 0.01°; looked up
  // 2026-12-13. Zones from the IANA tz database (tzdata 2026e): no daylight saving in any of them.
  { id: "harare", name: "Harare", country: "Zimbabwe", lat: -17.82, lon: 31.04, pcgn: "Zimbabwe, Feb 2024: 17°49′04″S 31°02′41″E", zone: "Africa/Harare", utc: 2 },
  { id: "lilongwe", name: "Lilongwe", country: "Malawi", lat: -13.97, lon: 33.79, pcgn: "Malawi, Jul 2025: 13°58′01″S 33°47′14″E", zone: "Africa/Blantyre", utc: 2 },
  { id: "maputo", name: "Maputo", country: "Mozambique", lat: -25.97, lon: 32.58, pcgn: "Mozambique, Nov 2023 (rev. Nov 2026): 25°58′00″S 32°35′00″E", zone: "Africa/Maputo", utc: 2 },
  { id: "antananarivo", name: "Antananarivo", country: "Madagascar", lat: -18.92, lon: 47.52, pcgn: "Madagascar, Mar 2024: 18°55′00″S 47°31′00″E", zone: "Indian/Antananarivo", utc: 3 },
];
export const CITY_IDS = CITIES.map((c) => c.id);
export const city = (id: CityId | string): City => CITIES.find((c) => c.id === id) ?? CITIES[0]!;
export const cityAt = (i: number): City => CITIES[i] ?? CITIES[0]!;
export const cityIx = (id: CityId) => CITIES.findIndex((c) => c.id === id);
/** Whole degrees, as the game shows and asks them. */
export const shownLat = (c: City) => Math.round(c.lat);
export const shownLon = (c: City) => Math.round(c.lon);
/**
 * Cities whose coordinates make good reading items: at least 10° from the equator and the prime meridian (so a
 * hemisphere slip is a real, visible mistake) and latitude and longitude at least 5° apart (so swapping them gives a
 * different place). London, Nairobi and Chengdu are only used for time zones.
 */
export const COORD_CITIES: readonly CityId[] = CITIES.filter((c) => c.id !== "chengdu" && Math.abs(shownLat(c)) >= 10 && Math.abs(shownLon(c)) >= 10 && Math.abs(Math.abs(shownLat(c)) - Math.abs(shownLon(c))) >= 5).map((c) => c.id);
/** Cities whose zone uses a whole-hour standard offset. */
export const WHOLE_HOUR: readonly CityId[] = CITIES.filter((c) => Number.isInteger(c.utc) && c.id !== "chengdu").map((c) => c.id);

/** Pen pals: the Critter Crew and friends, staying in real cities (fictional people, so no city is tied to a face). */
export const PALS = ["Zuzu", "Hoot", "Rumble", "Puff", "Bobbo", "Snug", "Toggle", "Fenn"] as const;

// ---------------------------------------------------------------- areas

/** Real areas in km²: Africa and Greenland (Britannica), Brazil (IBGE, 2023), Australia (Geoscience Australia). */
export const AREA = {
  africa: 30_365_000,
  greenland: 2_166_086,
  brazil: 8_510_418,
  australia: 7_688_287,
} as const;
/** Millions of km², one decimal, as shown on screen. */
export const millions = (km2: number) => Math.round(km2 / 100_000) / 10;
/** About how many Greenlands cover Africa's area: 30.365 / 2.166 ≈ 14.0 (whole number accepted ±1). */
export const GREENLANDS_IN_AFRICA = Math.round(AREA.africa / AREA.greenland);
/**
 * "How many Greenlands?" pairs: places that a Mercator map draws smaller than (or about as big as) Greenland. The answer
 * is the ratio of the real areas; the tolerance covers both the shown one-decimal areas and the exact ones:
 *   Africa     30.4 ÷ 2.2 = 13.8; 30.365 ÷ 2.166 = 14.0 → 14, accepted 13–15
 *   Brazil      8.5 ÷ 2.2 = 3.86;  8.510 ÷ 2.166 = 3.93 → 4, accepted 3.5–4.5
 *   Australia   7.7 ÷ 2.2 = 3.5;   7.688 ÷ 2.166 = 3.55 → 3.5, accepted 3–4
 * `at` is where Greenland's true-size outline goes (lon, lat); `shape` the continent outline shaded on the map, if any.
 */
export interface RatioPair { id: string; name: string; area: number; value: number; tol: number; at: readonly [number, number]; shape: "africa" | "australia" | null; source: string }
export const RATIO_PAIRS: readonly RatioPair[] = [
  { id: "africa", name: "Africa", area: AREA.africa, value: GREENLANDS_IN_AFRICA, tol: 1, at: [20, 4], shape: "africa", source: "Britannica" },
  { id: "brazil", name: "Brazil", area: AREA.brazil, value: 4, tol: 0.5, at: [-52, -10], shape: null, source: "IBGE" },
  { id: "australia", name: "Australia", area: AREA.australia, value: 3.5, tol: 0.5, at: [134, -25], shape: "australia", source: "Geoscience Australia" },
];
export const ratioPair = (i: number) => RATIO_PAIRS[i] ?? RATIO_PAIRS[0]!;

// ---------------------------------------------------------------- migration (neutral; fictional or historical)

export type Factor = "push" | "pull" | "obstacle";
export const FACTORS: readonly Factor[] = ["push", "pull", "obstacle"];
export const FACTOR_NAME: Record<Factor, string> = { push: "Push", pull: "Pull", obstacle: "Obstacle" };
export const FACTOR_LONG: Record<Factor, string> = {
  push: "Push: a reason to leave the old place",
  pull: "Pull: a reason to go to the new place",
  obstacle: "Obstacle: makes the move harder",
};

/**
 * Names for the made-up movers. A name is drawn per item, independent of the story, so no name (and no culture a name
 * may suggest) is tied to one kind of move, a border crossing, a visa or a kind of work (review M6, unit-tested).
 * Story text says `{name}`; no pronouns, so any name fits any story.
 */
export const NAMES = ["Rana", "Tomás", "Mei", "Amara", "Leo", "Priya", "Kofi", "Sofia", "Hana", "Noah", "Aisha", "Mateo"] as const;
export const withName = (text: string, name: string) => text.replaceAll("{name}", name);

export interface MoveCard { id: string; text: string; factor: Factor }
export interface MoveStory {
  id: string;
  /** Who moved, from where to where (fictional people; real-world kinds of places, no named country). `{name}` is filled per item. */
  title: string;
  from: string;
  to: string;
  cards: readonly MoveCard[];
}
/**
 * Push/pull/obstacle cards (all made up). Each card names its place ("In the village…", "In the city…") or is plainly
 * about the move itself, so it belongs to exactly one bin: push = about the place they leave, pull = about the place
 * they go to, obstacle = something that makes the move itself harder (cost, paperwork, the journey, a new language).
 * Moves go in every direction (village to city, city to island, city to a farm town, a town to a city in the same
 * country, a home town to a university abroad) so no one kind of move is "the" migration. No conflict, disaster or
 * hardship imagery. Every story has at least one card of each kind, so any 4 or 5 of them can make a sort.
 */
export const STORIES: readonly MoveStory[] = [
  {
    id: "village", title: "{name}'s family moves from a fishing village to a coastal city", from: "the village", to: "the city",
    cards: [
      { id: "village-fish", text: "In the village, fewer fish are caught, so there is less work.", factor: "push" },
      { id: "village-school", text: "In the village, the school has closed.", factor: "push" },
      { id: "village-job", text: "In the city, {name}'s mom has been offered a job at the harbor office.", factor: "pull" },
      { id: "village-college", text: "In the city, there's a college course {name} wants to take.", factor: "pull" },
      { id: "village-cost", text: "The move itself costs a lot: a van and a deposit on an apartment.", factor: "obstacle" },
    ],
  },
  {
    id: "valley", title: "{name} moves from a mountain town to a farming valley", from: "the mountain town", to: "the valley",
    cards: [
      { id: "valley-mine", text: "In the mountain town, the mine is closing down.", factor: "push" },
      { id: "valley-winter", text: "In the mountain town, the long winters leave little work.", factor: "push" },
      { id: "valley-harvest", text: "In the valley, farms need workers for the harvest.", factor: "pull" },
      { id: "valley-sister", text: "In the valley, {name}'s sister can help with settling in.", factor: "pull" },
      { id: "valley-road", text: "The mountain road is closed by snow until spring.", factor: "obstacle" },
    ],
  },
  {
    id: "island", title: "{name}'s family moves from a big city to a small island town", from: "the city", to: "the island",
    cards: [
      { id: "island-rent", text: "In the city, their apartment has become too expensive.", factor: "push" },
      { id: "island-noise", text: "In the city, traffic noise keeps them awake at night.", factor: "push" },
      { id: "island-clinic", text: "On the island, the clinic needs a doctor, and {name}'s dad is one.", factor: "pull" },
      { id: "island-beach", text: "On the island, there's a quiet beach and a small school.", factor: "pull" },
      { id: "island-ferry", text: "The ferry to the island runs only twice a week.", factor: "obstacle" },
    ],
  },
  {
    id: "study", title: "{name} moves from a home town to a university city in another country", from: "the home town", to: "the university city",
    cards: [
      { id: "study-jobs", text: "In the home town, there are few jobs for young people.", factor: "push" },
      { id: "study-course", text: "In the home town, no college teaches the course {name} wants.", factor: "push" },
      { id: "study-place", text: "In the university city, a university has offered {name} a place.", factor: "pull" },
      { id: "study-cousin", text: "In the university city, {name}'s cousin has a spare room.", factor: "pull" },
      { id: "study-visa", text: "A student visa takes months of paperwork.", factor: "obstacle" },
      { id: "study-language", text: "Classes will be in a new language.", factor: "obstacle" },
    ],
  },
  {
    id: "orchard", title: "{name}'s family moves from a city to a small farm town", from: "the city", to: "the farm town",
    cards: [
      { id: "orchard-factory", text: "In the city, the factory where {name}'s mom worked has closed.", factor: "push" },
      { id: "orchard-small", text: "In the city, their apartment is too small for five people.", factor: "push" },
      { id: "orchard-grandparents", text: "In the farm town, {name}'s grandparents need help running their orchard.", factor: "pull" },
      { id: "orchard-houses", text: "In the farm town, houses cost less than in the city.", factor: "pull" },
      { id: "orchard-sell", text: "Selling the old apartment takes months.", factor: "obstacle" },
    ],
  },
  {
    id: "river", title: "{name} moves from a small town to a river city in the same country", from: "the small town", to: "the river city",
    cards: [
      { id: "river-ward", text: "In the small town, the hospital has closed its children's ward.", factor: "push" },
      { id: "river-quiet", text: "In the small town, there's little to do on weekends.", factor: "push" },
      { id: "river-nurses", text: "In the river city, a children's hospital needs nurses, and {name} is one.", factor: "pull" },
      { id: "river-friend", text: "In the river city, {name}'s best friend lives nearby.", factor: "pull" },
      { id: "river-boxes", text: "Packing up and moving a whole home takes three weekends.", factor: "obstacle" },
    ],
  },
];
export const storyAt = (i: number) => STORIES[i] ?? STORIES[0]!;
export const moveCard = (id: string): MoveCard | undefined => STORIES.flatMap((s) => s.cards).find((c) => c.id === id);

/**
 * "Choose every reason" letters (fictional, one per story family): three stated reasons and two facts from the same
 * letter that are not reasons for moving. The letter says "because" for each reason, so the right set is unambiguous.
 */
export interface ReasonLetter { id: string; letter: string; reasons: readonly { id: string; text: string }[]; facts: readonly { id: string; text: string }[] }
export const LETTERS: readonly ReasonLetter[] = [
  {
    id: "village",
    letter: "We moved to the city in March. We took the train. We moved because Mom got a job at the harbor, because the village school closed, and because I want to study at the college here.",
    reasons: [{ id: "r-job", text: "Mom got a job at the harbor" }, { id: "r-school", text: "The village school closed" }, { id: "r-college", text: "{name} wants to study at the college" }],
    facts: [{ id: "f-march", text: "They moved in March" }, { id: "f-train", text: "They took the train" }],
  },
  {
    id: "valley",
    letter: "I arrived in the valley on a Tuesday, by bus. I came because the mine at home closed, because the farms here need harvest workers, and because my sister lives here.",
    reasons: [{ id: "r-mine", text: "The mine at home closed" }, { id: "r-harvest", text: "The farms need harvest workers" }, { id: "r-sister", text: "{name}'s sister lives there" }],
    facts: [{ id: "f-tuesday", text: "{name} arrived on a Tuesday" }, { id: "f-bus", text: "{name} came by bus" }],
  },
  {
    id: "island",
    letter: "We crossed to the island on the morning ferry with two cats. We moved because our city apartment got too expensive, because Dad will work at the island clinic, and because the city noise kept us awake.",
    reasons: [{ id: "r-rent", text: "The city apartment got too expensive" }, { id: "r-clinic", text: "Dad will work at the island clinic" }, { id: "r-noise", text: "The city noise kept them awake" }],
    facts: [{ id: "f-ferry", text: "They took the morning ferry" }, { id: "f-cats", text: "They have two cats" }],
  },
  {
    id: "study",
    letter: "I flew here in September with one big suitcase. I came because the university offered me a place, because my home town has few jobs for young people, and because my cousin has a spare room here.",
    reasons: [{ id: "r-place", text: "The university offered {name} a place" }, { id: "r-jobs", text: "The home town has few jobs for young people" }, { id: "r-cousin", text: "{name}'s cousin has a spare room there" }],
    facts: [{ id: "f-september", text: "{name} flew in September" }, { id: "f-suitcase", text: "{name} brought one big suitcase" }],
  },
  {
    id: "orchard",
    letter: "We drove to the farm town in June, with our bikes on the roof. We moved because Mom's factory closed, because Grandma and Grandpa need help in their orchard, and because houses cost less here.",
    reasons: [{ id: "r-factory", text: "Mom's factory closed" }, { id: "r-orchard", text: "The grandparents need help in their orchard" }, { id: "r-houses", text: "Houses cost less in the farm town" }],
    facts: [{ id: "f-june", text: "They drove there in June" }, { id: "f-bikes", text: "Their bikes rode on the roof" }],
  },
  {
    id: "river",
    letter: "I moved to the river city in the fall, on a rainy Saturday. I came because the town hospital closed its children's ward, because the hospital here needs nurses like me, and because my best friend lives nearby.",
    reasons: [{ id: "r-ward", text: "The town hospital closed its children's ward" }, { id: "r-nurses", text: "The river city's hospital needs nurses" }, { id: "r-friend", text: "{name}'s best friend lives nearby" }],
    facts: [{ id: "f-fall", text: "{name} moved in the fall" }, { id: "f-saturday", text: "It was a rainy Saturday" }],
  },
];

/**
 * Historical factors (sourced; see the header and the world doc, all flagged for a historian): which kind of factor was
 * it for the people who moved? Britain's own move to the towns, Japanese emigration to Brazil and Caribbean migration
 * to Britain, so the set isn't only about the Global North, and no item is built on displacing Indigenous people.
 */
export interface HistoryFact { id: string; place: string; text: string; factor: Factor; source: string }
export const HISTORY: readonly HistoryFact[] = [
  { id: "machines", place: "Britain, 1800s", text: "Machines on farms meant fewer farm workers were needed in the villages.", factor: "push", source: "National Geographic Education" },
  { id: "factories", place: "Britain, 1800s", text: "New factories in the towns needed workers.", factor: "pull", source: "National Geographic Education" },
  { id: "japanHome", place: "Japan to Brazil, 1908", text: "Some emigrants said that at home in Japan, they could only just get by.", factor: "push", source: "National Diet Library of Japan" },
  { id: "japanCoffee", place: "Japan to Brazil, 1908", text: "In Brazil, coffee farms in São Paulo took the emigrants on as contract farm workers.", factor: "pull", source: "National Diet Library of Japan" },
  { id: "japanVoyage", place: "Japan to Brazil, 1908", text: "The first emigrant ship took about 50 days to sail from Japan to Brazil.", factor: "obstacle", source: "National Diet Library of Japan" },
  { id: "caribbeanJobs", place: "Caribbean to Britain, 1948", text: "Britain was short of workers, and many new arrivals took jobs in public transportation.", factor: "pull", source: "The National Archives (UK)" },
  { id: "caribbeanWork", place: "Caribbean to Britain, 1948", text: "In the Caribbean, British officials noted too few jobs for the number of people.", factor: "push", source: "The National Archives (UK)" },
];

// ---------------------------------------------------------------- trade web (fictional)

export type Part = "frame" | "chain" | "gears" | "lights" | "saddle" | "wheels";
export const PARTS: readonly Part[] = ["frame", "chain", "gears", "lights", "saddle", "wheels"];
export const PART_NAME: Record<Part, string> = { frame: "Frame", chain: "Chain", gears: "Gears", lights: "Lights", saddle: "Saddle", wheels: "Wheels" };
export type Region = "europe" | "africa" | "southAmerica" | "asia" | "australia";
export const REGION_NAME: Record<Region, string> = { europe: "Europe", africa: "Africa", southAmerica: "South America", asia: "Asia", australia: "Australia" };
export type Route = "atlantic" | "pacific" | "rail";
export const ROUTES: readonly Route[] = ["atlantic", "pacific", "rail"];
export const ROUTE_NAME: Record<Route, string> = { atlantic: "Atlantic sea route", pacific: "Pacific sea route", rail: "rail line" };
/**
 * Where the (fictional) Zip-9 factory is, per item (review M7: the web doesn't always end in Canada). Each site is on a
 * country's Atlantic-side coast with a real rail link from its Pacific side, so the same web fits all three: Canada's
 * cross-country rail, Mexico's Interoceanic Corridor (gob.mx) and the Panama Canal Railway (Logistics Cluster). Only the
 * rail line's existence is claimed; the factory, suppliers and their routes are made up and labelled so.
 */
export type Hub = "canada" | "mexico" | "panama";
export const HUBS: readonly Hub[] = ["canada", "mexico", "panama"];
export const HUB: Record<Hub, { country: string; coast: string; rail: string }> = {
  canada: { country: "Canada", coast: "Canada's Atlantic coast", rail: "Cross-Canada rail line" },
  mexico: { country: "Mexico", coast: "Mexico's Gulf coast", rail: "Cross-Mexico rail line" },
  panama: { country: "Panama", coast: "Panama's Caribbean coast", rail: "Cross-Panama rail line" },
};
export const hubAt = (i: number): Hub => HUBS[i] ?? "canada";
export const routeNameAt = (r: Route, hub: Hub) => (r === "rail" ? HUB[hub].rail : ROUTE_NAME[r]);
/**
 * The fictional Zip-9 bike is put together at a (fictional) factory on the hub's Atlantic-side coast. Parts from Europe,
 * Africa and South America come by the Atlantic sea route; parts from Asia and Australia cross the Pacific, then the
 * hub's rail line. The wheels are built at a (fictional) wheel workshop in South America from spokes made in Asia
 * (shipped across the Pacific to South America), then come by the Atlantic: so the wheels depend on the Pacific route
 * too. Every claim is about this made-up web only and is drawn on the board.
 */
export const ROUTES_OF: Record<Region, readonly Route[]> = {
  europe: ["atlantic"], africa: ["atlantic"], southAmerica: ["atlantic"], asia: ["pacific", "rail"], australia: ["pacific", "rail"],
};
/** The spokes' journey (Asia → the wheel workshop in South America) and the wheels' own journey. */
export const WHEEL_ROUTES: readonly Route[] = ["pacific", "atlantic"];
