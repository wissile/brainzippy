/**
 * Yonder's Globe Workshop — sourced facts (pure data, no React). Every figure here is cited in
 * docs/worlds/globe-workshop.md ("Accuracy notes", with access dates) and flagged there for expert review.
 *
 *   Coordinates   GeoNames geographical database (geonames.org, CC BY 4.0), one source for every city, looked up
 *                 2026-12-07. Stored to two decimals; the game shows and asks only whole degrees (`shownLat/Lon`).
 *   Time zones    IANA tz database (data.iana.org/time-zones/tzdb), current STANDARD offsets (STDOFF), looked up
 *                 2026-12-07. Daylight saving time is left out everywhere (the boards say so on screen).
 *   Areas         Encyclopaedia Britannica: Africa ≈ 30,365,000 km² (britannica.com/place/Africa); Greenland
 *                 2,166,086 km² (britannica.com/facts/Greenland). Looked up 2026-12-07.
 *   China         officially one time zone, Beijing Time (Britannica, "Which huge nation has only one time zone?",
 *                 2022); about 5,250 km from east to west (britannica.com/place/China).
 *   Migration     history: National Geographic Education, "Industrialization, Labor and Life" (updated 2023-10-19);
 *                 Britannica, "California Gold Rush"; UN DESA World Urbanization Prospects 2018 (55 % urban).
 *                 Push/pull/obstacle follows the textbook model (E. S. Lee, "A Theory of Migration", 1966).
 *   Trade web     the Zip-9 bike, its factory and all suppliers are FICTIONAL (labelled on screen).
 */

export type CityId =
  | "tokyo" | "delhi" | "beijing" | "moscow" | "kathmandu" | "berlin" | "bangkok" | "dubai"
  | "washington" | "ottawa" | "mexico" | "reykjavik" | "anchorage"
  | "canberra" | "wellington" | "capetown" | "perth"
  | "santiago" | "lima" | "rio" | "buenosaires"
  | "london" | "nairobi" | "chengdu";

export interface City {
  id: CityId;
  name: string;
  country: string;
  /** GeoNames latitude / longitude in decimal degrees (north and east positive), rounded to 0.01°. */
  lat: number;
  lon: number;
  /** GeoNames id, so a reviewer can re-check the coordinates. */
  geonames: number;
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

// ---------------------------------------------------------------- areas (Britannica)

export const AREA = {
  africa: 30_365_000,
  greenland: 2_166_086,
} as const;
/** Millions of km², one decimal, as shown on screen. */
export const millions = (km2: number) => Math.round(km2 / 100_000) / 10;
/** About how many Greenlands cover Africa's area: 30.365 / 2.166 ≈ 14.0 (whole number accepted ±1). */
export const GREENLANDS_IN_AFRICA = Math.round(AREA.africa / AREA.greenland);

// ---------------------------------------------------------------- migration (neutral; fictional or historical)

export type Factor = "push" | "pull" | "obstacle";
export const FACTORS: readonly Factor[] = ["push", "pull", "obstacle"];
export const FACTOR_NAME: Record<Factor, string> = { push: "Push", pull: "Pull", obstacle: "Obstacle" };
export const FACTOR_LONG: Record<Factor, string> = {
  push: "Push: a reason to leave the old place",
  pull: "Pull: a reason to go to the new place",
  obstacle: "Obstacle: makes the move harder",
};

export interface MoveCard { id: string; text: string; factor: Factor }
export interface MoveStory {
  id: string;
  /** Who moved, from where to where (fictional people; real-world kinds of places, no named country). */
  title: string;
  from: string;
  to: string;
  fictional: boolean;
  cards: readonly MoveCard[];
}
/**
 * Push/pull/obstacle cards. Each card names its place ("In the village…", "In the city…") or is plainly about the
 * journey, so it belongs to exactly one bin: push = about the place they leave, pull = about the place they go to,
 * obstacle = something that makes the move itself harder (cost, paperwork, journey, language). Moves go in every
 * direction (village to city, city to island, town to town abroad) so no one kind of move is "the" migration.
 */
export const STORIES: readonly MoveStory[] = [
  {
    id: "rana", title: "Rana's family moves from a fishing village to a coastal city", from: "the village", to: "the city", fictional: true,
    cards: [
      { id: "rana-fish", text: "In the village, fewer fish are caught, so there is less work.", factor: "push" },
      { id: "rana-school", text: "In the village, the school has closed.", factor: "push" },
      { id: "rana-job", text: "In the city, Rana's mum has been offered a job at the harbour office.", factor: "pull" },
      { id: "rana-college", text: "In the city, there's a college course Rana wants to take.", factor: "pull" },
      { id: "rana-cost", text: "The move itself costs a lot: a van and a deposit on a flat.", factor: "obstacle" },
    ],
  },
  {
    id: "tomas", title: "Tomás moves from a mountain town to a farming valley in another country", from: "the mountain town", to: "the valley", fictional: true,
    cards: [
      { id: "tomas-mine", text: "In the mountain town, the mine is closing down.", factor: "push" },
      { id: "tomas-winter", text: "In the mountain town, the long winters leave little work.", factor: "push" },
      { id: "tomas-harvest", text: "In the valley, farms need workers for the harvest.", factor: "pull" },
      { id: "tomas-sister", text: "In the valley, his sister can help him settle in.", factor: "pull" },
      { id: "tomas-visa", text: "He needs a work visa, and the paperwork takes months.", factor: "obstacle" },
      { id: "tomas-language", text: "He'll need to learn a new language.", factor: "obstacle" },
    ],
  },
  {
    id: "mei", title: "Mei's family moves from a big city to a small island town", from: "the city", to: "the island", fictional: true,
    cards: [
      { id: "mei-rent", text: "In the city, their flat has become too expensive.", factor: "push" },
      { id: "mei-noise", text: "In the city, traffic noise keeps them awake at night.", factor: "push" },
      { id: "mei-clinic", text: "On the island, the clinic needs a doctor, and Mei's dad is one.", factor: "pull" },
      { id: "mei-beach", text: "On the island, there's a quiet beach and a small school.", factor: "pull" },
      { id: "mei-ferry", text: "The ferry to the island runs only twice a week.", factor: "obstacle" },
    ],
  },
  {
    id: "britain", title: "Britain, 1800s: many people move from villages to factory towns", from: "the villages", to: "the towns", fictional: false,
    cards: [
      { id: "britain-machines", text: "In the villages, machines on farms meant fewer farm workers were needed.", factor: "push" },
      { id: "britain-factories", text: "In the towns, new factories needed workers.", factor: "pull" },
    ],
  },
];
export const storyById = (id: string) => STORIES.find((s) => s.id === id) ?? STORIES[0]!;
export const moveCard = (id: string): MoveCard | undefined => STORIES.flatMap((s) => s.cards).find((c) => c.id === id);
/** Stories for sorting (with at least one card of each of push and pull). */
export const SORT_STORIES = STORIES.filter((s) => s.fictional).map((s) => s.id);

/**
 * "Tick every reason" letters (fictional): three stated reasons and two facts from the same letter that are not
 * reasons for moving. The letter says "because" for each reason, so the right set is unambiguous.
 */
export interface ReasonLetter { id: string; who: string; letter: string; reasons: readonly { id: string; text: string }[]; facts: readonly { id: string; text: string }[] }
export const LETTERS: readonly ReasonLetter[] = [
  {
    id: "rana", who: "Rana",
    letter: "We moved to the city in March. We took the train. We moved because Mum got a job at the harbour, because the village school closed, and because I want to study at the college here.",
    reasons: [{ id: "r-job", text: "Mum got a job at the harbour" }, { id: "r-school", text: "The village school closed" }, { id: "r-college", text: "Rana wants to study at the college" }],
    facts: [{ id: "f-march", text: "They moved in March" }, { id: "f-train", text: "They took the train" }],
  },
  {
    id: "tomas", who: "Tomás",
    letter: "I arrived in the valley on a Tuesday, by bus. I came because the mine at home closed, because the farms here need harvest workers, and because my sister lives here.",
    reasons: [{ id: "r-mine", text: "The mine at home closed" }, { id: "r-harvest", text: "The farms need harvest workers" }, { id: "r-sister", text: "His sister lives there" }],
    facts: [{ id: "f-tuesday", text: "He arrived on a Tuesday" }, { id: "f-bus", text: "He came by bus" }],
  },
  {
    id: "mei", who: "Mei",
    letter: "We crossed to the island on the morning ferry with two cats. We moved because our city flat got too expensive, because Dad will work at the island clinic, and because the city noise kept us awake.",
    reasons: [{ id: "r-rent", text: "The city flat got too expensive" }, { id: "r-clinic", text: "Dad will work at the island clinic" }, { id: "r-noise", text: "The city noise kept them awake" }],
    facts: [{ id: "f-ferry", text: "They took the morning ferry" }, { id: "f-cats", text: "They have two cats" }],
  },
];

/** Historical factors (sourced; see the header): which kind of factor was it for the people who moved? */
export interface HistoryFact { id: string; place: string; text: string; factor: Factor; source: string }
export const HISTORY: readonly HistoryFact[] = [
  { id: "machines", place: "Britain, 1800s", text: "Machines on farms meant fewer farm workers were needed in the villages.", factor: "push", source: "National Geographic Education" },
  { id: "factories", place: "Britain, 1800s", text: "New factories in the towns needed workers.", factor: "pull", source: "National Geographic Education" },
  { id: "gold", place: "California, 1848", text: "Gold was found at Sutter's Mill; more than 300,000 people came during the Gold Rush.", factor: "pull", source: "Britannica" },
];

// ---------------------------------------------------------------- trade web (fictional)

export type Part = "frame" | "chain" | "gears" | "lights" | "saddle" | "wheels";
export const PARTS: readonly Part[] = ["frame", "chain", "gears", "lights", "saddle", "wheels"];
export const PART_NAME: Record<Part, string> = { frame: "Frame", chain: "Chain", gears: "Gears", lights: "Lights", saddle: "Saddle", wheels: "Wheels" };
export type Region = "europe" | "africa" | "southAmerica" | "asia" | "australia";
export const REGION_NAME: Record<Region, string> = { europe: "Europe", africa: "Africa", southAmerica: "South America", asia: "Asia", australia: "Australia" };
export type Route = "atlantic" | "pacific" | "rail";
export const ROUTES: readonly Route[] = ["atlantic", "pacific", "rail"];
export const ROUTE_NAME: Record<Route, string> = { atlantic: "Atlantic sea route", pacific: "Pacific sea route", rail: "Cross-Canada rail line" };
/**
 * The fictional Zip-9 bike is put together at a (fictional) factory on Canada's Atlantic coast. Parts from Europe,
 * Africa and South America come by the Atlantic sea route; parts from Asia and Australia cross the Pacific, then the
 * cross-Canada rail line. The wheels are built at a (fictional) wheel workshop in South America from spokes made in
 * Asia (shipped across the Pacific to South America), then come by the Atlantic: so the wheels depend on the Pacific
 * route too. Every claim is about this made-up web only and is drawn on the board.
 */
export const ROUTES_OF: Record<Region, readonly Route[]> = {
  europe: ["atlantic"], africa: ["atlantic"], southAmerica: ["atlantic"], asia: ["pacific", "rail"], australia: ["pacific", "rail"],
};
/** The spokes' journey (Asia → the wheel workshop in South America) and the wheels' own journey. */
export const WHEEL_ROUTES: readonly Route[] = ["pacific", "atlantic"];
