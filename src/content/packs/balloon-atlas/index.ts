import type { ContentPack } from "../../types";

/**
 * Yonder's Balloon Atlas (ages 9–12), the Geography journey's stop after Postcard Trip (Postcard Port, host Yonder).
 * Plan: JOURNEYS_PLAN §4 G2 · curriculum docs/curriculum/geography.md §2 (spec skills) · world doc docs/worlds/balloon-atlas.md.
 *
 * Registers four spec skills from geography.md as written (ids, ages, prerequisites): geo.physical.landforms,
 * geo.physical.biomes, geo.place.landmarks and geo.culture.daily-life, with three new topics (geo.physical, geo.place,
 * geo.culture). The finale practises geo.world.equator, declared in library-geo (not redeclared here).
 *
 * Prerequisites point only at skills Postcard Trip teaches: biomes → geo.world.equator (ages 7–10, as the plan says),
 * landforms → geo.map.key, landmarks and daily-life → geo.world.continents. All are assumed by age for a 12–14 child, so a
 * 12-year-old can play on day one (unit-tested); a 9–11 child meets this world after Postcard Trip's equator levels.
 *
 * Shared ids (integration): picnic-map (JOURNEYS_PLAN G1, ages 3–5) plans `geo.place.weather`, so it may also declare the
 * topic `geo.place`; globe-workshop (G3) may declare geo.human / geo.coord topics only. Keep one declaration of
 * `geo.place`, in the lowest-age pack, at integration.
 */
const pack: ContentPack = {
  id: "balloon-atlas",
  title: "Yonder's Balloon Atlas (geography, ages 9–12)",
  topics: [
    { id: "geo.physical", subject: "geo", title: "Landforms, rivers and biomes", description: "Landforms seen from above, rivers from source to mouth, and biomes with their seasons and weather." },
    { id: "geo.place", subject: "geo", title: "Landmarks", description: "Famous natural and human-made landmarks on every continent." },
    { id: "geo.culture", subject: "geo", title: "Daily life and place", description: "How homes, food and daily life connect to the weather and land of a place, without generalising." },
  ],
  skills: [
    {
      id: "geo.physical.landforms",
      title: "Landforms and rivers",
      topic: "geo.physical",
      ages: [7, 10],
      prerequisites: ["geo.map.key"],
      objective: "Identify islands, peninsulas, bays, deltas, valleys, plateaus, mountains and plains, and follow a river downhill from its source to its mouth.",
    },
    {
      id: "geo.physical.biomes",
      title: "Biomes and seasons",
      topic: "geo.physical",
      ages: [8, 12],
      prerequisites: ["geo.world.equator"],
      objective: "Match biomes and their seasons to the clothing and gear they call for, including cold deserts, high mountains and the tundra in summer.",
    },
    {
      id: "geo.place.landmarks",
      title: "Landmarks of the world",
      topic: "geo.place",
      ages: [7, 11],
      prerequisites: ["geo.world.continents"],
      objective: "Match famous natural and human-made landmarks to their continent and country, with landmarks on every continent.",
    },
    {
      id: "geo.culture.daily-life",
      title: "Homes and food fit their place",
      topic: "geo.culture",
      ages: [7, 12],
      prerequisites: ["geo.world.continents"],
      objective: "Explain how homes and foods connect to the weather and land of a place, without assuming everyone in a country lives the same way.",
    },
  ],
  worlds: [
    {
      id: "balloon-atlas",
      subject: "geo",
      topic: "geo.physical",
      skills: ["geo.physical.biomes", "geo.physical.landforms", "geo.place.landmarks", "geo.culture.daily-life", "geo.world.equator"],
      ages: [9, 12],
      maxLevel: 7,
      title: "Yonder's Balloon Atlas",
      gameType: "world geography game",
      blurb: "Fly Zephy's balloon to Yonder's pen pals and fill an atlas, page by page.",
      parentDescription:
        "A world-geography game with five inner games and an atlas-page finale. From a hot-air balloon, children pack for a biome and its season (including cold deserts, high mountains near the equator and the tundra in summer), name landforms such as peninsulas, deltas and plateaus from above, put a river's course in order and work out which way real rivers flow (downhill to the sea, so the Nile flows north), place UNESCO World Heritage landmarks from every continent on their continent and country, and explain why many homes and foods fit the weather and land of their places, without assuming everyone in a country lives the same way. Every round ends with an atlas page: hemisphere, season and backpack for a city in July or January. Maps are simplified for learning and show no borders; wrong answers get a hint that names the likely mix-up, then a worked example.",
      characters: ["yonder", "ripple", "zephy", "hoot"],
      load: () => import("../../../games/balloon-atlas/BalloonAtlas"),
      loadDefinition: () => import("../../../games/balloon-atlas/definition").then((m) => m.balloonAtlas),
      voice: "src/games/balloon-atlas/voice.json",
    },
  ],
};

export default pack;
