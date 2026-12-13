import type { ContentPack } from "../../types";

/**
 * Yonder's Globe Workshop (ages 12–14), the oldest stop of the Geography journey (Postcard Port, host Yonder). Plan:
 * JOURNEYS_PLAN §4 G3 · curriculum docs/curriculum/geography.md (spec skills) · world doc docs/worlds/globe-workshop.md.
 * Coordinates from GeoNames and the UK PCGN factfiles, time zones from the IANA tz database (standard time; daylight
 * saving left out), areas from Britannica, IBGE and Geoscience Australia; pen pals are the Critter Crew; the movers in the
 * migration stories, the Zip-9 bike and its suppliers are made up.
 *
 * Registers five spec skills from geography.md as written (geo.coord.latlong, geo.coord.timezones,
 * geo.projection.distortion, geo.human.migration, geo.human.trade) with three new topics (geo.coord, geo.projection,
 * geo.human). Prerequisites point only at taught skills (no cross-world gate for a new 12–14 child, unit-tested):
 *   geo.coord.latlong → geo.world.equator (Postcard Trip, ages 7–10, assumed by age at 12; geography.md also lists
 *     math.add.within-100, which no pack registers, so it is left out)
 *   geo.coord.timezones, geo.projection.distortion → geo.coord.latlong (inside this world)
 *   geo.human.migration, geo.human.trade → geo.world.continents (Postcard Trip, assumed by age). geography.md also
 *     names geo.culture.daily-life and geo.country.capitals. Do NOT add geo.culture.daily-life as a prerequisite of
 *     geo.human.migration: Balloon Atlas registers it for ages 7–13, and the planner assumes a prerequisite by age only
 *     when its ages end at or below the child's (12), so it would lock Why People Move for a new 12-year-old. Any
 *     outside prerequisite must end at age 12 or below (unit-tested: a new 12-year-old can play every skill on day one).
 * Shared ids (integration): Balloon Atlas (G2, ages 9–12) may also need the topic geo.human or geo.coord; keep one
 * declaration, in the lowest-age pack.
 */
const pack: ContentPack = {
  id: "globe-workshop",
  title: "Yonder's Globe Workshop (geography, ages 12–14)",
  topics: [
    { id: "geo.coord", subject: "geo", title: "Latitude, longitude and time zones", description: "Reading and plotting coordinates, and working out the time in other time zones." },
    { id: "geo.projection", subject: "geo", title: "Map projections", description: "Why every flat map distorts size, shape or distance, and how to choose a map for a purpose." },
    { id: "geo.human", subject: "geo", title: "People and connections", description: "Why people move, and how places depend on each other through trade." },
  ],
  skills: [
    {
      id: "geo.coord.latlong",
      title: "Latitude and longitude",
      topic: "geo.coord",
      ages: [10, 13],
      prerequisites: ["geo.world.equator"],
      objective: "Read and plot latitude and longitude, including south and west, and work out how far apart two places are in latitude.",
    },
    {
      id: "geo.coord.timezones",
      title: "Time zones",
      topic: "geo.coord",
      ages: [11, 14],
      prerequisites: ["geo.coord.latlong"],
      objective: "Work out the time in another time zone from UTC offsets, and know that real zones follow borders, with exceptions such as half-hour offsets and one national zone.",
    },
    {
      id: "geo.projection.distortion",
      title: "Map projections and distortion",
      topic: "geo.projection",
      ages: [11, 14],
      prerequisites: ["geo.coord.latlong"],
      objective: "Explain why a flat map must stretch size, shape or distance, compare true sizes with a Mercator map, and choose a map for a purpose.",
    },
    {
      id: "geo.human.migration",
      title: "Why people move",
      topic: "geo.human",
      ages: [11, 14],
      prerequisites: ["geo.world.continents"],
      objective: "Explain migration with push factors, pull factors and obstacles, and recognize that people usually move for several reasons.",
    },
    {
      id: "geo.human.trade",
      title: "Trade and connections",
      topic: "geo.human",
      ages: [11, 14],
      prerequisites: ["geo.world.continents"],
      objective: "Describe how places depend on each other through trade: where a product's parts come from, and what happens when a route closes.",
    },
  ],
  worlds: [
    {
      id: "globe-workshop",
      subject: "geo",
      topic: "geo.coord",
      skills: ["geo.coord.latlong", "geo.coord.timezones", "geo.projection.distortion", "geo.human.migration", "geo.human.trade"],
      ages: [12, 14],
      maxLevel: 7,
      title: "Yonder's Globe Workshop",
      gameType: "maps, time zones and connections game",
      blurb: "Help Yonder make a flat world map for the island school, and find out why every flat map stretches the truth.",
      parentDescription:
        "A geography world with five inner games set in Yonder's map workshop. Children read and plot latitude and longitude on a gridded world map (south and west included) and work out how far apart places are; set a pen pal's clock and plan calls across real time zones, including half-hour zones and China's single official zone (standard time; daylight saving is left out); peel a globe that won't lie flat, compare Greenland's true size with Africa on a Mercator map and pick the right map for a job; sort push factors, pull factors and obstacles in neutral made-up and historical migration stories; and trace where a made-up bike's parts come from and what happens when a route closes. Every round ends at the World Desk, planning a pen-pal exchange. Coordinates come from GeoNames and the UK's Permanent Committee on Geographical Names, time zones from the IANA time-zone database, and areas from Britannica and national agencies. Wrong answers get a hint that names the likely mix-up, then a worked example.",
      characters: ["yonder", "gloop", "zephy", "budge"],
      load: () => import("../../../games/globe-workshop/GlobeWorkshop"),
      loadDefinition: () => import("../../../games/globe-workshop/definition").then((m) => m.globeWorkshop),
      voice: "src/games/globe-workshop/voice.json",
    },
  ],
};

export default pack;
