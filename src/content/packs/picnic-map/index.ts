import type { ContentPack } from "../../types";

/**
 * Yonder's Picnic Map (ages 3–5): the first stop of the Geography journey ("Explore the world with Yonder", Postcard
 * Port). Host Yonder and helper Zephy (packs/library-hosts), cameo Bobbo (core-math). Metadata only. Pedagogy:
 * docs/worlds/picnic-map.md. Hands off to postcard-trip (5–9): compass directions, map keys and grids.
 *
 * Topic added here: `geo.place` (the spec topic in docs/curriculum/geography.md, "places and their features"), which
 * no pack declared yet; this is the lowest-age world to teach it (balloon-atlas will add `geo.place.landmarks`).
 * Topics reused: `geo.map`, `geo.world` (library-geo). New skills: `geo.map.position`, `geo.map.view`,
 * `geo.map.route`, `geo.world.land-water`, `geo.place.weather`. No prerequisites: nothing earlier in the journey
 * teaches these skills, so the daily planner never locks the journey's first stop.
 *
 * Shared ids (integration): balloon-atlas (9–12) will also use the `geo.place` topic; per the journeys plan the
 * lower-age pack (this one) keeps the declaration and the other references it. The main agent may also want
 * postcard-trip's `geo.map.directions` to list `geo.map.route` as a prerequisite once both are merged.
 */
const pack: ContentPack = {
  id: "picnic-map",
  title: "Geography: Yonder's Picnic Map (ages 3–5)",
  topics: [
    { id: "geo.place", subject: "geo", title: "Places and their features", description: "What places are like: their weather, and the natural and human-made landmarks that make each place special." },
  ],
  skills: [
    {
      id: "geo.map.position",
      title: "Position words",
      topic: "geo.map",
      ages: [3, 5],
      prerequisites: [],
      objective: "Use position words to find and place things: on, under, next to, behind and in front of (landmarks, not left and right).",
    },
    {
      id: "geo.map.view",
      title: "A bird's-eye view",
      topic: "geo.map",
      ages: [3, 6],
      prerequisites: [],
      objective: "Match things seen from the ground to how they look from up high, and find places on a simple map seen from above.",
    },
    {
      id: "geo.map.route",
      title: "Picture routes",
      topic: "geo.map",
      ages: [4, 6],
      prerequisites: [],
      objective: "Follow a route on a picture map and put the landmarks it passes in order.",
    },
    {
      id: "geo.world.land-water",
      title: "Land, water and sky",
      topic: "geo.world",
      ages: [3, 5],
      prerequisites: [],
      objective: "Tell whether things travel on land, on water or in the sky, and that some animals go to more than one place.",
    },
    {
      id: "geo.place.weather",
      title: "Dress for the weather",
      topic: "geo.place",
      ages: [3, 6],
      prerequisites: [],
      objective: "Recognise sunny, rainy, snowy and windy weather and choose what to wear for it.",
    },
  ],
  worlds: [
    {
      id: "picnic-map",
      subject: "geo",
      topic: "geo.map",
      skills: ["geo.map.position", "geo.map.view", "geo.map.route", "geo.world.land-water", "geo.place.weather"],
      ages: [3, 5],
      maxLevel: 7,
      title: "Yonder's Picnic Map",
      gameType: "early map skills game",
      blurb: "Find Bobbo's picnic things with Yonder, and make a map of the park!",
      parentDescription:
        "The wind blew Bobbo's picnic things all over Puddle Park, a made-up park, and every thing found goes back on his picnic blanket. Five small games for 3- to 5-year-olds: put things on, under, next to, behind or in front of park objects (no left and right yet); match a slide, tree or pond seen from the ground to how it looks from up high, as Zephy sees it flying overhead; follow footprints on a picture map and put the places passed in order; sort things that go on land, on water or in the sky (a penguin has wings but swims and waddles; a duck walks, swims and flies); and choose clothes for sun, rain, snow and cold wind. Each round ends with the child making a picnic map from spoken clues, with a switch between the ground view and the view from the sky. Everything is spoken and picture-based and nothing is timed; a wrong answer brings a clue, and a second one shows the answer. Simplified for young children: \"where it goes\" means where it travels (planes also roll along runways). The game never asks where your child lives.",
      characters: ["yonder", "zephy", "bobbo"],
      load: () => import("../../../games/picnic-map/PicnicMap"),
      loadDefinition: () => import("../../../games/picnic-map/definition").then((m) => m.picnicMap),
      voice: "src/games/picnic-map/voice.json",
    },
  ],
};

export default pack;
