import type { ContentPack } from "../../types";

/**
 * Dabble's Wonder Fair (ages 5–8): the second stop of the Science journey (Fizz Lab, host Dabble; helper Rumble,
 * cameo Zuzu). The `sci.force` topic lives in packs/library-sci; this pack adds the topics `sci.wave`, `sci.matter`
 * and `sci.elec`, the spec skills `sci.force.push-pull`, `sci.wave.sound` (widened to 5–8) and `sci.matter.reversible`,
 * and the new skills `sci.wave.light` and `sci.elec.magnet-materials` (narrower than the curriculum's
 * `sci.elec.magnet`, which also covers poles).
 * Prerequisites: none here. `sci.matter.reversible` lists `sci.matter.properties` in the curriculum, but no world
 * teaches it yet (a prerequisite nobody teaches locks the world in the daily planner); the main agent links it, and
 * `sci.force.push-pull` → `sci.force.balanced`, at integration. If Splash Lab (3–5) merges first and also declares
 * `sci.force.push-pull` or the `sci.matter` topic, keep exactly one declaration (JOURNEYS_PLAN §9.6: the lower-age pack).
 * Metadata only — game code and data load lazily. Pedagogy: docs/worlds/wonder-fair.md.
 */
const pack: ContentPack = {
  id: "wonder-fair",
  title: "Science: Dabble's Wonder Fair (ages 5–8)",
  topics: [
    { id: "sci.wave", subject: "sci", title: "Sound and light", description: "Sound is made by vibrating things and has pitch; light travels in straight lines, makes shadows and passes through some materials." },
    { id: "sci.matter", subject: "sci", title: "Materials and changes", description: "Materials and their properties; changes that can be undone (melting, freezing) and changes that can't (cooking)." },
    { id: "sci.elec", subject: "sci", title: "Electricity and magnets", description: "Magnets and the materials they pull; later simple circuits, conductors and insulators." },
  ],
  skills: [
    {
      id: "sci.force.push-pull",
      title: "Pushes and pulls",
      topic: "sci.force",
      ages: [5, 7],
      prerequisites: [],
      objective: "Predict that a stronger push or pull makes a bigger change in motion, and that a heavier object needs a bigger push to move the same distance.",
    },
    {
      id: "sci.wave.sound",
      title: "Sound is vibration",
      topic: "sci.wave",
      ages: [5, 8],
      prerequisites: [],
      objective: "Link sound to vibration (something shaking), and predict higher or lower sounds from size, thickness, length and tightness.",
    },
    {
      id: "sci.wave.light",
      title: "Light and shadows",
      topic: "sci.wave",
      ages: [6, 8],
      prerequisites: [],
      objective: "Predict a shadow's shape and side from where the light comes from, and sort materials by whether they let all, some or no light through.",
    },
    {
      id: "sci.matter.reversible",
      title: "Changes that can be undone",
      topic: "sci.matter",
      ages: [6, 8],
      prerequisites: [],
      objective: "Tell reversible changes (melting, freezing) from changes that can't be undone (cooking), and predict that melted things set again when cooled.",
    },
    {
      // narrower than the curriculum's sci.elec.magnet (attraction AND repulsion, 3-PS2-3/4): this world teaches only
      // which materials a magnet pulls, so mastering it here must not mark poles as learned. Becomes a prerequisite of
      // sci.elec.magnet once a world teaches poles.
      id: "sci.elec.magnet-materials",
      title: "What magnets pull",
      topic: "sci.elec",
      ages: [7, 9],
      prerequisites: [],
      objective: "Predict which objects a magnet pulls: things made of iron or steel, not every metal.",
    },
  ],
  worlds: [
    {
      id: "wonder-fair",
      subject: "sci",
      topic: "sci.force",
      skills: ["sci.force.push-pull", "sci.wave.sound", "sci.wave.light", "sci.matter.reversible", "sci.elec.magnet-materials"],
      ages: [5, 8],
      maxLevel: 8,
      title: "Dabble's Wonder Fair",
      gameType: "science experiment game",
      blurb: "Help Dabble light up her travelling fair: race wagons, play drums, make shadows, freeze lollies and go magnet fishing!",
      parentDescription:
        "Five virtual experiment stalls at a fair for 5- to 8-year-olds. Children predict which wagon rolls farther (a bigger push, a higher ramp, a lighter load) and which needs a bigger push; spot what is vibrating to make a sound, and which drum, band or chime sounds higher or lower; predict a puppet's shadow and which side it falls on, and sort materials by how much light gets through; tell changes that can be undone (melting, freezing) from cooking; and choose the things a magnet picks up (iron and steel, not aluminium or copper). Each round ends with a Golden Ticket: two tests side by side, and the child picks the one change that made the difference. Every test is shown, so the game works with the sound off; answers are never timed, and hints explain the idea before a worked test. All experiments are on screen only. Small magnets are a swallowing hazard: any real magnet play needs a grown-up right there.",
      characters: ["dabble", "rumble", "zuzu"],
      load: () => import("../../../games/wonder-fair/WonderFair"),
      loadDefinition: () => import("../../../games/wonder-fair/definition").then((m) => m.wonderFair),
      voice: "src/games/wonder-fair/voice.json",
    },
  ],
};

export default pack;
