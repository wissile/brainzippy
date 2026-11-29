import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OCEAN_MUSIC, islandMusicFor } from "../../src/audio/islandMusic";
import { registry } from "../../src/content/registry";
import { pathWorlds } from "../../src/paths/registry";

/** D-050: one music theme per journey island (scripts/gen_music.py → public/audio/music, map in src/audio/islandMusic.ts). */
const DIR = "public/audio/music";
const TRACK_BUDGET = 450 * 1024; // per loop (legacy loops were 270–400 KB)
const TOTAL_BUDGET = 6 * 1024 * 1024; // the whole music folder
const LEGACY = ["island"]; // Monster Island theme: onboarding and end of day

const file = (track: string) => `${DIR}/${track}.mp3`;
const variantOf = (track: string) => track.replace(/-a$/, "-b");

/** The `music: "<id>"` literal in a world's skin (the PWA build reads the same literal to cache the track). */
function worldTrack(worldId: string): string {
  const dir = `src/games/${worldId}`;
  const found = readdirSync(dir)
    .filter((f) => f.endsWith(".tsx"))
    .flatMap((f) => [...readFileSync(`${dir}/${f}`, "utf8").matchAll(/\bmusic:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]!));
  expect(found, `${worldId} names exactly one music track`).toHaveLength(1);
  return found[0]!;
}

const worlds = registry.worlds.map((w) => ({ id: w.id, journey: w.subject, track: worldTrack(w.id) }));

describe("island music (D-050)", () => {
  it("every world's track file exists and is within the size budget", () => {
    for (const w of worlds) {
      expect(existsSync(file(w.track)), `${w.id}: ${file(w.track)}`).toBe(true);
      expect(statSync(file(w.track)).size, `${w.id}: ${w.track}`).toBeLessThanOrEqual(TRACK_BUDGET);
    }
  });

  it("every world plays its own journey's theme (or that theme's B variant)", () => {
    for (const w of worlds) {
      const theme = islandMusicFor(w.journey);
      expect(theme, `${w.id}: journey ${w.journey} has a theme`).not.toBe(OCEAN_MUSIC);
      expect([theme, variantOf(theme)], w.id).toContain(w.track);
    }
  });

  it("every journey with a path has its own theme, and the map has the ocean theme", () => {
    const paths = registry.libraries.filter((l) => l.path);
    expect(paths.length).toBeGreaterThan(0);
    for (const l of paths) {
      const t = islandMusicFor(l.id);
      expect(t, l.id).not.toBe(OCEAN_MUSIC);
      expect(existsSync(file(t)), `${l.id}: ${file(t)}`).toBe(true);
    }
    expect(new Set(paths.map((l) => islandMusicFor(l.id))).size).toBe(paths.length);
    expect(islandMusicFor("no-such-journey")).toBe(OCEAN_MUSIC);
    expect(islandMusicFor("toString")).toBe(OCEAN_MUSIC);
    expect(existsSync(file(OCEAN_MUSIC))).toBe(true);
  });

  it("worlds in different journeys never share a track", () => {
    const journeysOf = new Map<string, Set<string>>();
    for (const w of worlds) journeysOf.set(w.track, (journeysOf.get(w.track) ?? new Set()).add(w.journey));
    for (const [track, js] of journeysOf) expect([...js], track).toHaveLength(1);
    expect(journeysOf.has(OCEAN_MUSIC)).toBe(false);
  });

  it("neighbouring stops on a path play different variants when the journey has two", () => {
    for (const l of registry.libraries.filter((x) => x.path)) {
      const theme = islandMusicFor(l.id);
      if (variantOf(theme) === theme || !existsSync(file(variantOf(theme)))) continue; // single-world journeys: one theme
      const trail = pathWorlds(l).map((w) => worldTrack(w.id));
      for (let i = 1; i < trail.length; i++) expect(trail[i], `${l.id} stop ${i}`).not.toBe(trail[i - 1]);
    }
  });

  it("the music folder holds only tracks in use, within the total budget", () => {
    const used = new Set([...worlds.map((w) => w.track), OCEAN_MUSIC, ...LEGACY, ...registry.libraries.map((l) => islandMusicFor(l.id))]);
    const files = readdirSync(DIR).filter((f) => f.endsWith(".mp3"));
    for (const f of files) expect(used.has(f.replace(/\.mp3$/, "")), `${f} is not used by any world, journey or the map`).toBe(true);
    const total = files.reduce((n, f) => n + statSync(`${DIR}/${f}`).size, 0);
    expect(total).toBeLessThanOrEqual(TOTAL_BUDGET);
  });
});
