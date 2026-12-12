import { createRng } from "../../engine/rng";
import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, SKILL, YA_AGES, YA_MAX_LEVEL, generateBalloonAtlas, packItem } from "./generator";

/**
 * Yonder's Balloon Atlas — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored.
 * The Geography journey's 9–12 stop (Postcard Port, host Yonder), after Postcard Trip. Pedagogy, level table, sources
 * and review flags: docs/worlds/balloon-atlas.md.
 *   geo.physical.biomes      Backpack Packer (pack for a biome and season; leave out the useless; rainforest continents)
 *   geo.physical.landforms   Landform Lookout (landforms from the basket) and River Run (source to mouth; which way a river flows)
 *   geo.place.landmarks      Landmark Stickers (landmark → continent → country, three per continent)
 *   geo.culture.daily-life   Pen-Pal Table (why homes and foods fit a place)
 *   geo.world.equator        Atlas Page, the finale (hemisphere + season + backpack)
 *   geo.world.continents     Landmark Stickers at levels 3–4, where the sticker names its country (country → continent)
 */
const tut = packItem(createRng(7), "sahara", "base", 2, 3, "ya-tutorial-pack", 7, true);
export const yaTutorial: Exercise = { ...tut, params: { ...tut.params, lv: 0 }, difficulty: 1 };

export const balloonAtlas: GameDefinition = {
  id: "balloon-atlas",
  title: "Yonder's Balloon Atlas",
  mascot: "yonder",
  ages: YA_AGES,
  skillIds: [SKILL.biomes, SKILL.landforms, SKILL.landmarks, SKILL.daily, SKILL.equator, SKILL.continents],
  learningObjective:
    "Read the Earth from a balloon: pack for a biome and its season, name landforms from above, follow rivers downhill from source to mouth, place landmarks on their continents and countries, explain how homes and foods fit their places, and use hemisphere and season to fill an atlas page.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Ripple (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: YA_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [yaTutorial],
  generate: generateBalloonAtlas,
  achievement: { id: "atlas-maker", title: "Atlas Maker" },
};
