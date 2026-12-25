/**
 * The learning journeys (live library paths, D-034) as the landing page shows them: island name, journey title,
 * host and the ages the published games cover. Derived from the registry and the catalog, so a journey appears
 * here the day its path goes live and its ages can never drift from the games.
 */
import { registry } from "../content";
import { LIBRARIES_NOW, type SiteLibrary } from "./catalog";

/** Island art drawn for the landing page (src/site/hero.tsx). Libraries without their own island use "generic". */
export type IsleArt = "woods" | "hill" | "sky" | "fizz" | "code" | "shore" | "port" | "yard" | "market" | "generic";
const ART: Record<string, IsleArt> = { english: "woods", math: "hill", pilot: "sky", sci: "fizz", cs: "code", nature: "shore", geo: "port", engr: "yard", money: "market" };
export const isleArt = (libraryId: string): IsleArt => ART[libraryId] ?? "generic";

export interface Journey {
  lib: SiteLibrary;
  /** "Learn English with Sarah". */
  title: string;
  /** Youngest and oldest age the library's published games cover. */
  ages: readonly [number, number];
  art: IsleArt;
}

const span = (lib: SiteLibrary): readonly [number, number] => [Math.min(...lib.games.map((g) => g.ages[0])), Math.max(...lib.games.map((g) => g.ages[1]))];
const pathOf = (id: string) => registry.libraries.find((l) => l.id === id)?.path;

/** Live journeys in the registry's shelf order. */
export const JOURNEYS: readonly Journey[] = registry.libraries
  .filter((l) => l.path?.live)
  .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
  .flatMap((l) => {
    const lib = LIBRARIES_NOW.find((x) => x.id === l.id);
    return lib ? [{ lib, title: l.path!.title.replace("{host}", lib.hostName), ages: span(lib), art: isleArt(l.id) }] : [];
  });

/** Live libraries whose journey isn't open yet: their games are playable from Explore. */
export const MORE_LIBRARIES: readonly SiteLibrary[] = LIBRARIES_NOW.filter((l) => !pathOf(l.id)?.live);

/** The next journey (shown in fog on the ocean map), if any. */
export const SOON = registry.libraries.find((l) => l.path?.soon && !l.path.live);
