import { createRng } from "../../engine/rng";
import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, GW_AGES, GW_MAX_LEVEL, SKILL, generateGlobeWorkshop, plotItem } from "./generator";

/**
 * Yonder's Globe Workshop — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored.
 * The oldest stop of the Geography journey (Postcard Port, host Yonder). Coordinates: GeoNames; time zones: IANA tz
 * (standard time, daylight saving left out); areas: Britannica. Pen pals are the Critter Crew; the Zip-9 bike and its
 * suppliers are made up. Pedagogy, level table and accuracy notes: docs/worlds/globe-workshop.md.
 *   geo.coord.latlong           Coordinate Dive (read and plot, S and W; degrees apart; how the lines run on a globe)
 *   geo.coord.timezones         Time-Zone Call (set a clock; when to call; real exceptions) and the World Desk finale
 *   geo.projection.distortion   Map Peel (the peel won't lie flat; Greenland's true size; pick a map for a job)
 *   geo.human.migration         Why People Move (push, pull or obstacle; every reason; history)
 *   geo.human.trade             Trade Web (crates to coordinates; a closed route; made where it's sold?)
 */
export const gwTutorial: Exercise = { ...plotItem(createRng(7), "gw-tutorial-plot", 7, [30, 60], true), difficulty: 1 };

export const globeWorkshop: GameDefinition = {
  id: "globe-workshop",
  title: "Yonder's Globe Workshop",
  mascot: "yonder",
  ages: GW_AGES,
  skillIds: [SKILL.latlong, SKILL.timezones, SKILL.distortion, SKILL.migration, SKILL.trade],
  learningObjective:
    "Read and plot latitude and longitude including south and west, work out local times from UTC offsets with real exceptions, explain why every flat map distorts size, shape or distance and choose a map for a purpose, sort the push and pull factors and obstacles behind migration, and trace how a product's parts depend on places and routes around the world.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Gloop (skin.helper.explainKey), and the round still reaches level + 3 for the path skip rule.
  progression: { roundLength: BAND, maxLevel: GW_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [gwTutorial],
  generate: generateGlobeWorkshop,
  achievement: { id: "globe-maker", title: "Globe Maker" },
};
