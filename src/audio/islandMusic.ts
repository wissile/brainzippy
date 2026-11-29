/**
 * One music theme per journey island (D-050). Tracks are original loops from scripts/gen_music.py
 * (public/audio/music/<id>.mp3). A journey with several worlds also has a "-b" variant of its theme
 * (same instruments, different key, tune and groove); its worlds alternate A/B in age order, so
 * neighbouring stops on a path differ and worlds in different journeys never share a loop.
 * Each world names its track as a string literal in its skin (`music: "<id>"`), which the PWA build
 * reads to cache it; tests/unit/island-music.test.ts checks those literals against this map.
 */

/** The island (ocean) map's theme. */
export const OCEAN_MUSIC: string = "ocean";

const JOURNEY_MUSIC: Readonly<Record<string, string>> = {
  english: "word-woods-a", // Word Woods: fingerpicking and a woodwind tune
  pilot: "sky-school-a", // Sky School: airy lydian celesta over wind
  math: "number-hill-a", // Number Hill: bouncy marimba
  sci: "fizz-lab-a", // Fizz Lab: vibraphone and bubbles
  cs: "code-garden-a", // Code Garden: soft chiptune arps
  nature: "wild-shore", // Wild Shore: electric-piano ripples, droplets, waves
  geo: "postcard-port", // Postcard Port: accordion travel waltz
  money: "market-square", // Market Square: cheerful street band
  sel: "calm-cove", // Calm Cove: slow, soft harp and celesta
  engr: "build-yard", // Build Yard: syncopated marimba, knocks and clanks
  cyber: "safety-lookout", // Safety Lookout: steady, confident horn
};

/** The theme of a journey (library id); unknown journeys get the ocean theme. */
export function islandMusicFor(libraryId: string): string {
  return Object.hasOwn(JOURNEY_MUSIC, libraryId) ? JOURNEY_MUSIC[libraryId]! : OCEAN_MUSIC;
}
