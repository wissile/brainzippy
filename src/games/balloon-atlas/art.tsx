import { memo, useSyncExternalStore } from "react";
import { Yonder } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { CONTINENTS, CONTINENT_NAME, type ContinentId, LAND, MAP_H, MAP_W, type LonLat, parallel, pathOf, project, worldOutline } from "../postcard-trip/geo";
import type { Biome, Compass, GearId } from "./data";

/**
 * Yonder's Balloon Atlas — original SVG art. Every landing is a postcard seen from the balloon basket (a wicker rim
 * and ropes frame the bottom of each scene). Places and buildings only: no people, no costumes. Landmarks are simple
 * daylight drawings. World outlines come from Postcard Trip's hand-typed, equal-area map (../postcard-trip/geo.ts).
 * Palette: Yonder's brown #A8714A, sand #E9C98B, sea #4FA3E3, land #8CCB5E, snow #F4F8FF, ink #2B2140.
 */
export const INK = "#2B2140";
const SEA = "#4FA3E3";
const SEA_DK = "#2F7FC0";
const SAND = "#E9C98B";
const GRASS = "#8CCB5E";
const SNOW = "#F4F8FF";
const ROCK = "#9A8C7A";
const BROWN = "#A8714A";

// ------------------------------------------------------------------------------------------------ the atlas built this round
/** Pages filled this round (exercise id → page key), shared by the board's atlas chip and the outro's spread. */
let pages: readonly { id: string; key: string; label: string }[] = [];
const listeners = new Set<() => void>();
export const atlasStore = {
  add(id: string, key: string, label: string) {
    if (pages.some((x) => x.id === id)) return;
    pages = [...pages, { id, key, label }];
    for (const l of listeners) l();
  },
  reset() {
    if (!pages.length) return;
    pages = [];
    for (const l of listeners) l();
  },
  get: () => pages,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
export const useAtlasPages = () => useSyncExternalStore(atlasStore.subscribe, atlasStore.get, atlasStore.get);

// ------------------------------------------------------------------------------------------------ background
export function SkyBackground({ balloon = false }: { balloon?: boolean }) {
  return (
    <svg className="scene-bg ya-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="ya-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7EC8F2" />
          <stop offset="0.6" stopColor="#CFEAFB" />
          <stop offset="1" stopColor="#FCEFD9" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#ya-sky)" />
      <g className="ya-cloud" fill="#fff" opacity="0.9"><ellipse cx="260" cy="150" rx="130" ry="34" /><ellipse cx="320" cy="126" rx="70" ry="38" /><ellipse cx="200" cy="138" rx="50" ry="26" /></g>
      <g className="ya-cloud c2" fill="#fff" opacity="0.8"><ellipse cx="1300" cy="110" rx="140" ry="36" /><ellipse cx="1230" cy="92" rx="70" ry="34" /></g>
      <g className="ya-cloud c3" fill="#fff" opacity="0.7"><ellipse cx="820" cy="250" rx="110" ry="26" /><ellipse cx="870" cy="232" rx="54" ry="24" /></g>
      {/* far land far below: patchwork fields, a river and the sea */}
      <path d="M0 690 C220 660 460 700 700 676 C960 650 1200 690 1600 664 V900 H0 Z" fill="#B9DD9B" />
      <path d="M0 760 C300 735 600 770 900 748 C1180 728 1400 760 1600 742 V900 H0 Z" fill="#9CCF7E" />
      <path d="M1180 900 C1200 820 1290 780 1360 760 C1440 740 1520 724 1600 720 V900 Z" fill={SEA} opacity="0.85" />
      <path d="M380 900 C420 830 520 800 640 790 C760 780 860 760 960 740" fill="none" stroke={SEA} strokeWidth="10" opacity="0.7" />
      <g opacity="0.55" fill="none" stroke="#7FB463" strokeWidth="3"><path d="M100 820 L300 808 M120 860 L340 846 M640 840 L860 826" /></g>
      {/* Zephy's balloon, far off */}
      {balloon && <g transform="translate(1380 230) scale(0.8)" opacity="0.9"><BalloonShape /></g>}
    </svg>
  );
}

export function BalloonShape({ stripes = [BROWN, "#F5EAE2"] }: { stripes?: readonly string[] }) {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <path d="M0 -120 C70 -120 104 -60 92 -12 C82 26 34 52 18 72 H-18 C-34 52 -82 26 -92 -12 C-104 -60 -70 -120 0 -120 Z" fill={stripes[1]} />
      <path d="M0 -120 C30 -120 44 -60 38 -12 C34 26 14 52 8 72 H-8 C-14 52 -34 26 -38 -12 C-44 -60 -30 -120 0 -120 Z" fill={stripes[0]} />
      <path d="M-18 72 L-22 104 M18 72 L22 104" fill="none" />
      <rect x="-26" y="100" width="52" height="34" rx="6" fill="#C98A5C" />
      <path d="M-26 112 H26 M-26 122 H26" fill="none" strokeWidth="3" />
    </g>
  );
}

// ------------------------------------------------------------------------------------------------ postcard frame + basket rim
/** The basket rim, ropes and the postcard's stamp: what makes every landing "seen from the balloon". */
export function BasketFrame({ stamp = true }: { stamp?: boolean }) {
  return (
    <g className="ya-frame" aria-hidden="true">
      <path d="M0 214 Q200 202 400 214 V236 H0 Z" fill="#B87D4B" stroke={INK} strokeWidth="2.5" />
      <path d="M0 222 Q200 211 400 222 M0 230 Q200 220 400 230" fill="none" stroke="#7E512F" strokeWidth="1.6" />
      <path d="M14 214 L40 0 M386 214 L360 0" stroke="#7E512F" strokeWidth="2.4" fill="none" opacity="0.85" />
      {stamp && (
        <g transform="translate(352 10)">
          <rect width="38" height="44" rx="3" fill="#fff" stroke={INK} strokeWidth="1.6" strokeDasharray="3 2" />
          <circle cx="19" cy="20" r="11" fill={SEA} stroke={INK} strokeWidth="1.4" />
          <path d="M12 18 C15 13 21 13 24 17 C22 22 26 26 22 28 C17 27 14 24 12 18 Z" fill={GRASS} stroke={INK} strokeWidth="1" />
          <path d="M8 38 H30" stroke={INK} strokeWidth="1.4" />
        </g>
      )}
    </g>
  );
}

// ------------------------------------------------------------------------------------------------ biome landings
const Sun = ({ x, y, r = 16, c = "#FFD43B" }: { x: number; y: number; r?: number; c?: string }) => <circle cx={x} cy={y} r={r} fill={c} stroke={INK} strokeWidth="2" />;
export const BiomeScene = memo(function BiomeScene({ biome }: { biome: Biome }) {
  return (
    <svg className="ya-scene-svg" viewBox="0 0 400 236" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {biome === "hotdesert" && (
        <g>
          <rect width="400" height="236" fill="#FBE3A6" />
          <Sun x={300} y={44} r={22} />
          <path d="M0 120 C60 96 120 104 170 126 C220 104 300 92 400 116 V236 H0 Z" fill="#F0C46E" stroke={INK} strokeWidth="2" />
          <path d="M0 160 C80 134 150 140 220 166 C280 146 350 140 400 156 V236 H0 Z" fill="#E7AE52" stroke={INK} strokeWidth="2" />
          <path d="M40 200 C120 176 200 180 280 204 C320 192 370 188 400 196 V236 H0 V206 Z" fill="#D9973E" stroke={INK} strokeWidth="2" />
          <path d="M150 128 C162 118 176 118 186 126" fill="none" stroke="#C98A3C" strokeWidth="2" />
          <path d="M90 172 q6 -10 12 0 q6 -10 12 0" fill="none" stroke="#B5762C" strokeWidth="2" />
        </g>
      )}
      {biome === "rainforest" && (
        <g>
          <rect width="400" height="236" fill="#BFE3C8" />
          <path d="M0 80 C40 50 80 60 100 80 C130 50 170 54 190 78 C220 48 270 50 290 76 C320 50 370 54 400 74 V236 H0 Z" fill="#3E8E4E" stroke={INK} strokeWidth="2" />
          <path d="M0 120 C30 96 70 100 90 118 C120 92 160 96 180 120 C210 94 250 96 274 120 C300 96 350 98 400 116 V236 H0 Z" fill="#4FA65A" stroke={INK} strokeWidth="2" />
          <path d="M0 170 C40 148 80 150 110 168 C150 146 200 150 230 172 C270 150 330 150 400 166 V236 H0 Z" fill="#2E7A44" stroke={INK} strokeWidth="2" />
          <path d="M120 236 C150 210 190 200 230 196 C270 192 300 178 330 160" fill="none" stroke={SEA} strokeWidth="9" />
          <g fill="#fff" opacity="0.55"><ellipse cx="90" cy="100" rx="60" ry="8" /><ellipse cx="300" cy="140" rx="70" ry="8" /></g>
          <g stroke="#8FB6C8" strokeWidth="2" opacity="0.8">{[30, 70, 150, 210, 260, 340].map((x) => <path key={x} d={`M${x} 10 l-6 18`} />)}</g>
        </g>
      )}
      {biome === "tundrawinter" && (
        <g>
          <rect width="400" height="236" fill="#3B4F7A" />
          <rect y="70" width="400" height="60" fill="#6E7FA8" />
          <Sun x={80} y={120} r={14} c="#FFB36B" />
          <path d="M0 116 C80 108 160 120 240 112 C300 106 360 114 400 110 V236 H0 Z" fill={SNOW} stroke={INK} strokeWidth="2" />
          <path d="M0 160 C90 150 180 168 270 156 C330 150 370 158 400 154" fill="none" stroke="#BFD0E8" strokeWidth="3" />
          <path d="M40 196 C120 186 200 200 300 190" fill="none" stroke="#BFD0E8" strokeWidth="3" />
          <g fill="#fff">{[[40, 30], [120, 50], [210, 24], [290, 60], [350, 34], [170, 80], [60, 90]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="2.4" />)}</g>
          <g stroke="#fff" strokeWidth="2" opacity="0.8"><path d="M200 140 l60 -6 M230 170 l80 -8" /></g>
        </g>
      )}
      {biome === "colddesert" && (
        <g>
          <rect width="400" height="236" fill="#DCE6EE" />
          <Sun x={320} y={50} r={14} c="#FFF1C2" />
          <path d="M0 108 L60 82 L110 100 L170 74 L240 102 L310 80 L400 100 V236 H0 Z" fill="#A99C86" stroke={INK} strokeWidth="2" />
          <path d="M60 82 L74 88 L50 92 Z M170 74 L186 82 L160 84 Z M310 80 L326 87 L300 89 Z" fill={SNOW} stroke={INK} strokeWidth="1.2" />
          <path d="M0 128 C100 120 200 130 300 122 C340 120 370 124 400 122 V236 H0 Z" fill="#C8B48E" stroke={INK} strokeWidth="2" />
          <g fill={SNOW} stroke={INK} strokeWidth="1.2">
            <ellipse cx="70" cy="170" rx="30" ry="6" /><ellipse cx="230" cy="150" rx="22" ry="5" /><ellipse cx="320" cy="190" rx="36" ry="6" /><ellipse cx="150" cy="196" rx="18" ry="4" />
          </g>
          <g stroke="#8C7A5A" strokeWidth="2">{[40, 110, 190, 260, 360].map((x, i) => <path key={x} d={`M${x} ${150 + (i % 3) * 18} v-6 m-3 2 l3 -4 l3 4`} fill="none" />)}</g>
        </g>
      )}
      {biome === "mountaintop" && (
        <g>
          <rect width="400" height="236" fill="#5FA8E8" />
          <Sun x={340} y={40} r={18} />
          <g fill="#fff" opacity="0.95"><ellipse cx="80" cy="170" rx="110" ry="22" /><ellipse cx="330" cy="176" rx="120" ry="24" /></g>
          <path d="M20 236 L150 70 C170 60 230 60 250 70 L380 236 Z" fill="#7A6A5C" stroke={INK} strokeWidth="2.4" />
          <path d="M150 70 C170 60 230 60 250 70 L280 108 C260 100 250 112 232 102 C214 114 196 98 180 110 C166 100 150 112 124 104 Z" fill={SNOW} stroke={INK} strokeWidth="2" />
          <path d="M60 236 C100 200 140 196 180 206 M240 210 C280 196 320 204 350 236" fill="none" stroke="#5E5046" strokeWidth="2" />
          <g fill="#fff" opacity="0.9"><ellipse cx="60" cy="210" rx="80" ry="14" /><ellipse cx="350" cy="214" rx="70" ry="12" /></g>
        </g>
      )}
      {biome === "tundrasummer" && (
        <g>
          <rect width="400" height="236" fill="#CFE3EE" />
          <Sun x={60} y={44} r={14} c="#FFE9A8" />
          <path d="M0 96 C100 88 200 98 300 90 C340 88 370 92 400 90 V236 H0 Z" fill="#9BAE6C" stroke={INK} strokeWidth="2" />
          <g fill={SEA} stroke={INK} strokeWidth="1.6">
            <ellipse cx="90" cy="140" rx="40" ry="10" /><ellipse cx="250" cy="122" rx="30" ry="8" /><ellipse cx="320" cy="170" rx="46" ry="11" /><ellipse cx="160" cy="186" rx="34" ry="8" />
          </g>
          <g fill="#6F8A46">{[30, 140, 200, 280, 370, 60, 230].map((x, i) => <circle key={x} cx={x} cy={110 + (i * 23) % 90} r="6" />)}</g>
          <g fill={INK}>{Array.from({ length: 22 }, (_, i) => <circle key={i} cx={40 + ((i * 53) % 330)} cy={34 + ((i * 37) % 70)} r="1.6" />)}</g>
        </g>
      )}
      <BasketFrame />
    </svg>
  );
});

// ------------------------------------------------------------------------------------------------ gear icons
export function GearIcon({ id }: { id: GearId }) {
  const s = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 40 40" className="ya-gear" aria-hidden="true">
      {id === "sunhat" && <g {...s}><ellipse cx="20" cy="25" rx="17" ry="6" fill="#F2D27A" /><path d="M11 24 C11 12 29 12 29 24 Z" fill="#F7E3A1" /><path d="M11 21 H29" stroke="#E5484D" strokeWidth="3" /></g>}
      {id === "water" && <g {...s}><rect x="13" y="10" width="14" height="25" rx="4" fill="#9FD3F5" /><rect x="15" y="5" width="10" height="6" rx="1.5" fill="#4F7CC4" /><path d="M13 22 H27" fill="none" /></g>}
      {id === "sleeves" && <g {...s}><path d="M13 7 L20 10 L27 7 L37 15 L33 34 L29 33 L28 18 L27 36 H13 L12 18 L11 33 L7 34 L3 15 Z" fill="#F6F0E2" /></g>}
      {id === "parka" && <g {...s}><path d="M12 9 C14 3 26 3 28 9 L36 16 L33 36 H7 L4 16 Z" fill="#E5484D" /><path d="M12 9 C15 14 25 14 28 9" fill="#fff" /><path d="M20 14 V36 M8 24 H32" fill="none" strokeWidth="1.6" /></g>}
      {id === "mitts" && <g {...s}><path d="M14 34 V16 C14 8 28 8 28 16 V34 Z" fill="#7C5CFF" /><path d="M14 20 C8 18 7 26 14 27" fill="#7C5CFF" /><rect x="13" y="30" width="16" height="6" rx="2" fill="#fff" /></g>}
      {id === "woollyhat" && <g {...s}><path d="M8 28 C8 12 32 12 32 28 Z" fill="#2EC4B6" /><rect x="6" y="26" width="28" height="8" rx="3" fill="#F6F0E2" /><circle cx="20" cy="9" r="4" fill="#F6F0E2" /></g>}
      {id === "snowshoes" && <g {...s}><ellipse cx="14" cy="20" rx="7" ry="15" fill="#C98A5C" /><ellipse cx="27" cy="20" rx="7" ry="15" fill="#C98A5C" /><path d="M9 14 H19 M9 22 H19 M22 14 H32 M22 22 H32" fill="none" strokeWidth="1.4" /></g>}
      {id === "goggles" && <g {...s}><path d="M3 18 H37" fill="none" strokeWidth="3" /><rect x="7" y="12" width="26" height="14" rx="7" fill="#FFB36B" /><path d="M20 15 V24" fill="none" /></g>}
      {id === "poncho" && <g {...s}><path d="M20 4 C14 4 13 10 13 12 L3 34 H37 L27 12 C27 10 26 4 20 4 Z" fill="#FFD43B" /><circle cx="20" cy="11" r="3.5" fill="#fff" /></g>}
      {id === "repellent" && <g {...s}><rect x="12" y="12" width="16" height="24" rx="3" fill="#8CCB5E" /><rect x="16" y="5" width="8" height="8" rx="2" fill="#fff" /><path d="M26 7 h6 M27 4 l5 -2 M27 10 l5 2" fill="none" strokeWidth="1.6" /><path d="M15 24 l10 0" /></g>}
      {id === "quickdry" && <g {...s}><path d="M12 7 L20 10 L28 7 L36 13 L32 19 L28 17 V35 H12 V17 L8 19 L4 13 Z" fill="#7CB4F0" /><path d="M18 22 q2 -4 4 0 q0 3 -2 3 q-2 0 -2 -3 Z" fill="#fff" strokeWidth="1.4" /></g>}
      {id === "boots" && <g {...s}><path d="M12 4 H24 V26 L35 30 V36 H12 Z" fill="#2E7A44" /><path d="M12 30 H35" fill="none" /></g>}
      {id === "net" && <g {...s}><ellipse cx="20" cy="12" rx="15" ry="4" fill="#C9B07A" /><path d="M14 11 C14 4 26 4 26 11" fill="#E3CC92" /><path d="M6 13 L9 34 H31 L34 13" fill="none" strokeDasharray="2 2" /><path d="M10 20 H30 M9 27 H31" fill="none" strokeWidth="1" /></g>}
      {id === "shorts" && <g {...s}><path d="M6 6 H26 L28 26 H18 L16 15 L14 26 H4 Z" fill="#FF8FB1" /><ellipse cx="31" cy="31" rx="6" ry="4" fill="#C98A5C" /><path d="M28 28 L31 33 L34 28" fill="none" strokeWidth="1.6" /></g>}
      {id === "iceaxe" && <g {...s}><path d="M14 36 L26 8" fill="none" strokeWidth="3.4" stroke="#7E512F" /><path d="M14 10 C20 6 30 6 36 12 L26 12 Z" fill="#B9C3CC" /><path d="M26 8 L20 4" fill="none" /></g>}
      {id === "sunglasses" && <g {...s}><path d="M3 15 H37" fill="none" /><circle cx="12" cy="20" r="7" fill={INK} /><circle cx="28" cy="20" r="7" fill={INK} /><path d="M19 18 H21" fill="none" /></g>}
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ Landform Lookout: the panorama
const LAND_D = "M0 0 L322 0 C318 30 316 46 300 58 C282 70 262 78 262 100 C262 116 282 124 312 138 C336 146 366 150 382 160 C390 170 378 182 352 180 C326 178 306 176 296 184 L288 194 C280 214 268 224 248 236 L0 236 Z";
export const LandformPanorama = memo(function LandformPanorama({ layout = 0 }: { layout?: number }) {
  const mirror = layout % 2 === 1 ? "matrix(-1 0 0 1 400 0)" : undefined;
  return (
    <svg className="ya-scene-svg ya-panorama" viewBox="0 0 400 236" preserveAspectRatio="xMidYMid meet" aria-hidden="true" data-layout={layout}>
      <g transform={mirror}>{layout >= 2 ? <PanoramaB /> : <PanoramaA />}</g>
    </svg>
  );
});
function PanoramaA() {
  return (
    <>
      <rect width="400" height="236" fill={SEA} />
      <g stroke="#fff" strokeWidth="1.4" opacity="0.5" fill="none"><path d="M340 120 q8 -4 16 0 M350 210 q8 -4 16 0 M332 70 q8 -4 16 0 M380 100 q6 -3 12 0" /></g>
      <path d={LAND_D} fill={GRASS} stroke={INK} strokeWidth="2.4" />
      <g fill="none" stroke="#6FAE4A" strokeWidth="1.6" opacity="0.9"><path d="M140 150 L200 146 M150 186 L230 180 M130 210 L210 204 M200 200 L250 196" /></g>
      <path d="M0 236 V176 L22 156 L44 180 L64 168 L92 200 L100 236 Z" fill="#7FA06A" stroke={INK} strokeWidth="2" />
      <path d="M0 110 L0 70 L22 50 L52 18 L80 54 L104 34 L126 70 L112 92 L98 104 L60 96 L36 110 Z" fill={ROCK} stroke={INK} strokeWidth="2.2" />
      <path d="M42 30 L52 18 L64 34 L56 30 L50 36 Z M96 42 L104 34 L112 46 L104 44 Z" fill={SNOW} stroke={INK} strokeWidth="1.4" />
      <path d="M118 74 L128 44 H176 L188 76 Z" fill="#C59A6A" stroke={INK} strokeWidth="2.2" />
      <path d="M128 44 H176 L172 52 H132 Z" fill="#D9B88E" stroke={INK} strokeWidth="1.4" />
      <path d="M134 54 V72 M150 54 V74 M166 54 V72" stroke="#9C7448" strokeWidth="1.4" />
      <path d="M60 64 C64 84 70 104 76 124 C82 142 100 154 128 160 C156 166 160 176 190 178 C222 180 230 168 252 176 C268 182 276 190 282 198" fill="none" stroke={SEA} strokeWidth="5" strokeLinecap="round" />
      <path d="M276 190 C292 190 308 198 314 212 C312 224 300 230 286 230 C270 228 262 220 266 206 Z" fill={SAND} stroke={INK} strokeWidth="2" />
      <path d="M282 198 L274 224 M282 198 L290 228 M282 198 L306 220 M282 198 L310 206" fill="none" stroke={SEA} strokeWidth="2.4" />
      <ellipse cx="366" cy="42" rx="26" ry="15" fill={GRASS} stroke={INK} strokeWidth="2.2" />
      <path d="M356 40 L362 30 L368 40 Z" fill="#3E8E4E" stroke={INK} strokeWidth="1.2" />
      <g fill="#3E8E4E" stroke={INK} strokeWidth="1">{[[212, 128], [226, 136], [240, 122], [330, 166], [20, 140], [114, 130]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="5" />)}</g>
      <g stroke={INK} strokeWidth="1" fill="#F6F0E2"><rect x="196" y="156" width="8" height="7" /><rect x="207" y="158" width="7" height="6" /></g>
    </>
  );
}
/** Panorama B: the coast runs along the bottom (bay on one side, peninsula on the other), mountains and hills above. */
function PanoramaB() {
  return (
    <>
      <rect width="400" height="236" fill={SEA} />
      <g stroke="#fff" strokeWidth="1.4" opacity="0.5" fill="none"><path d="M40 214 q8 -4 16 0 M220 222 q8 -4 16 0 M300 232 q8 -4 16 0 M380 226 q6 -3 12 0" /></g>
      <path d="M0 0 H400 V176 C380 179 356 174 344 180 C338 196 340 214 330 224 C318 230 306 224 302 210 C298 196 300 186 290 180 C260 176 220 182 200 180 C170 178 140 182 112 178 C100 168 96 150 70 146 C46 142 30 154 24 172 C20 180 10 182 0 182 Z" fill={GRASS} stroke={INK} strokeWidth="2.4" />
      <g fill="none" stroke="#6FAE4A" strokeWidth="1.6" opacity="0.9"><path d="M100 118 L170 114 M96 150 L176 146 M120 166 L190 162" /></g>
      <path d="M196 100 L214 64 L236 46 L254 70 L262 100 L240 106 L210 106 Z" fill="#7FA06A" stroke={INK} strokeWidth="2" />
      <path d="M262 100 L282 62 L300 36 L318 58 L332 18 L350 46 L372 28 L400 58 V112 L380 106 L340 98 L300 106 Z" fill={ROCK} stroke={INK} strokeWidth="2.2" />
      <path d="M324 30 L332 18 L342 32 L334 28 Z M292 46 L300 36 L308 48 L300 44 Z M366 36 L372 28 L380 40 L372 36 Z" fill={SNOW} stroke={INK} strokeWidth="1.4" />
      <path d="M40 76 L50 40 H104 L114 76 Z" fill="#C59A6A" stroke={INK} strokeWidth="2.2" />
      <path d="M50 40 H104 L101 48 H53 Z" fill="#D9B88E" stroke={INK} strokeWidth="1.4" />
      <path d="M60 50 V74 M77 50 V76 M94 50 V74" stroke="#9C7448" strokeWidth="1.4" />
      <path d="M318 62 C300 80 276 92 264 108 C250 126 222 128 196 132 C168 136 150 150 160 168 C166 178 172 184 176 192" fill="none" stroke={SEA} strokeWidth="5" strokeLinecap="round" />
      <path d="M160 184 C176 180 196 184 204 196 C206 212 192 222 176 222 C160 220 150 212 152 200 Z" fill={SAND} stroke={INK} strokeWidth="2" />
      <path d="M176 192 L164 216 M176 192 L178 220 M176 192 L196 212 M176 192 L202 200" fill="none" stroke={SEA} strokeWidth="2.4" />
      <ellipse cx="252" cy="214" rx="24" ry="12" fill={GRASS} stroke={INK} strokeWidth="2.2" />
      <path d="M244 212 L250 202 L256 212 Z" fill="#3E8E4E" stroke={INK} strokeWidth="1.2" />
      <g fill="#3E8E4E" stroke={INK} strokeWidth="1">{[[130, 96], [150, 102], [30, 110], [220, 150], [318, 160], [16, 128]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="5" />)}</g>
      <g stroke={INK} strokeWidth="1" fill="#F6F0E2"><rect x="100" y="128" width="8" height="7" /><rect x="111" y="130" width="7" height="6" /></g>
    </>
  );
}

// ------------------------------------------------------------------------------------------------ River Run
/** Where the four steps sit on the river scene (viewBox 400 × 236), source to mouth. */
export const RIVER_SLOT_AT: readonly (readonly [number, number])[] = [[64, 36], [150, 120], [250, 144], [326, 186]];
export const RiverScene = memo(function RiverScene() {
  return (
    <svg className="ya-scene-svg" viewBox="0 0 400 236" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect width="400" height="236" fill="#CFEAFB" />
      <path d="M0 236 V120 L40 60 L70 20 L104 64 L140 40 L180 96 L200 120 C260 140 300 150 340 164 L300 236 Z" fill={GRASS} stroke={INK} strokeWidth="2" />
      <path d="M0 140 L40 60 L70 20 L104 64 L140 40 L176 92 L120 110 L60 130 Z" fill={ROCK} stroke={INK} strokeWidth="2" />
      <path d="M60 32 L70 20 L80 34 L72 30 Z M132 50 L140 40 L148 52 L140 48 Z" fill={SNOW} stroke={INK} strokeWidth="1.2" />
      <path d="M300 236 L340 164 C360 158 380 160 400 156 V236 Z" fill={SEA} stroke={INK} strokeWidth="2" />
      <path d="M66 30 C70 54 90 70 110 88 C132 108 150 122 180 134 C214 148 250 140 282 160 C306 174 320 182 338 194" fill="none" stroke={SEA_DK} strokeWidth="6" strokeLinecap="round" />
      <path d="M326 186 C338 182 352 190 360 204 C350 214 334 214 324 206 Z" fill={SAND} stroke={INK} strokeWidth="1.4" />
      <text x="394" y="228" textAnchor="end" className="ya-svg-label is-big ya-halo">Sea</text>
      <text x="6" y="228" className="ya-svg-label is-big ya-halo">A typical river (simplified)</text>
    </svg>
  );
});

/** A schematic map of a real river: high ground at its source end, the sea at its mouth end, north up. */
export function RiverMap({ flows, high, sea, name, arrows = false }: { flows: Compass; high: string; sea: string; name: string; arrows?: boolean }) {
  const vertical = flows === "n" || flows === "s";
  // draw the "flows north" or "flows east" layout, mirrored for south / west (a mirror keeps the 400 × 236 frame)
  const mirror = flows === "s" ? "matrix(1 0 0 -1 0 236)" : flows === "w" ? "matrix(-1 0 0 1 400 0)" : undefined;
  const seaLabel = ({ n: [200, 26], s: [200, 226], e: [394, 22], w: [6, 22] } as const)[flows];
  const highLabel = ({ n: [200, 228], s: [200, 22], e: [8, 226], w: [392, 226] } as const)[flows];
  const seaAnchor = flows === "e" ? "end" : flows === "w" ? "start" : "middle";
  const highAnchor = flows === "e" ? "start" : flows === "w" ? "end" : "middle";
  return (
    <svg className="ya-scene-svg ya-diagram" viewBox="0 0 400 236" preserveAspectRatio="xMidYMid meet" aria-hidden="true" data-testid="ya-rivermap">
      <rect width="400" height="236" fill="#E9F1DC" />
      <g transform={mirror}>
        {vertical ? (
          <>
            <path d="M0 0 H400 V40 C330 52 260 34 200 46 C140 58 70 40 0 52 Z" fill={SEA} stroke={INK} strokeWidth="2" />
            <g fill={ROCK} stroke={INK} strokeWidth="1.8">{[70, 120, 170, 230, 280, 330].map((x, i) => <path key={x} d={`M${x - 24} 212 L${x} ${180 - (i % 2) * 8} L${x + 24} 212 Z`} />)}</g>
            <path d="M200 196 C170 170 236 150 204 124 C176 100 228 84 206 60 C198 52 200 48 200 44" fill="none" stroke={SEA_DK} strokeWidth="5" strokeLinecap="round" />
            {arrows && <g fill="#fff" stroke={INK} strokeWidth="1.4" className="ya-flow-arrows">{[[205, 150], [207, 92]].map(([x, y]) => <path key={y} d={`M${x! - 9} ${y! + 9} L${x} ${y! - 7} L${x! + 9} ${y! + 9} Z`} />)}</g>}
          </>
        ) : (
          <>
            <path d="M400 0 V236 H350 C340 180 362 140 344 118 C328 90 356 50 344 0 Z" fill={SEA} stroke={INK} strokeWidth="2" />
            <g fill={ROCK} stroke={INK} strokeWidth="1.8">{[60, 110, 160, 200].map((y, i) => <path key={y} d={`M${12 + (i % 2) * 14} ${y + 20} L${42 + (i % 2) * 14} ${y - 22} L${72 + (i % 2) * 14} ${y + 20} Z`} />)}</g>
            <path d="M80 130 C120 100 150 160 190 130 C230 100 260 150 300 124 C320 112 334 118 346 118" fill="none" stroke={SEA_DK} strokeWidth="5" strokeLinecap="round" />
            {arrows && <g fill="#fff" stroke={INK} strokeWidth="1.4" className="ya-flow-arrows">{[[150, 140], [262, 132]].map(([x, y]) => <path key={x} d={`M${x! - 9} ${y! - 9} L${x! + 7} ${y} L${x! - 9} ${y! + 9} Z`} />)}</g>}
          </>
        )}
      </g>
      <text x={seaLabel[0]} y={seaLabel[1]} textAnchor={seaAnchor} className="ya-svg-label ya-halo">{sea}</text>
      <text x={highLabel[0]} y={highLabel[1]} textAnchor={highAnchor} className="ya-svg-label ya-halo">{high}</text>
      <g transform={`translate(${flows === "e" ? 300 : flows === "w" ? 100 : 362} ${flows === "s" ? 70 : flows === "n" ? 160 : 170})`}>
        <circle r="17" fill="#fff" stroke={INK} strokeWidth="1.8" />
        <path d="M0 -13 L6 5 L0 1 L-6 5 Z" fill="#E5484D" stroke={INK} strokeWidth="1.2" />
        <text y="-21" textAnchor="middle" className="ya-svg-label is-big ya-halo">N</text>
      </g>
      {(() => {
        const nm = name.replace(/^the /, "The ");
        const at = { n: [[8, 80, "start"], [392, 80, "end"]], s: [[8, 166, "start"], [392, 166, "end"]], e: [[8, 26, "start"], [392, 228, "end"]], w: [[392, 26, "end"], [8, 228, "start"]] }[flows] as [number, number, "start" | "end"][];
        return <>
          <text x={at[0]![0]} y={at[0]![1]} textAnchor={at[0]![2]} className="ya-svg-label is-big ya-halo">{nm}</text>
          <text x={at[1]![0]} y={at[1]![1]} textAnchor={at[1]![2]} className="ya-svg-label ya-halo">simplified map</text>
        </>;
      })()}
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ world map (rainforest, atlas page)
const CONT_FILL: Record<ContinentId, string> = { na: "#F2D27A", sa: "#9ED06E", europe: "#C6A8E8", africa: "#F2B07A", asia: "#EE9AA3", australia: "#7FD1C4", antarctica: SNOW };
const LAND_PATH = Object.fromEntries(CONTINENTS.map((c) => [c, LAND[c].map(pathOf).join("")])) as Record<ContinentId, string>;
const OUTLINE = worldOutline();
const LABEL_AT: Record<ContinentId, LonLat> = { na: [-104, 48], sa: [-60, -14], europe: [20, 54], africa: [20, 6], asia: [92, 50], australia: [134, -26], antarctica: [20, -80] };
/** Equal-area world map with the equator (and optionally the tropics), continent labels and a pin. */
export function WorldMap({ pin, tropics = false, labels = false, glow = [], dim = [] }: { pin?: LonLat | null; tropics?: boolean; labels?: boolean; glow?: readonly string[]; dim?: readonly string[] }) {
  const pinXY = pin ? project(pin) : null;
  const [, tN] = project([0, 23.44]);
  const [, tS] = project([0, -23.44]);
  return (
    <svg className="ya-world ya-diagram" viewBox={`-4 -34 ${MAP_W + 8} ${MAP_H + 38}`} aria-hidden="true" data-testid="ya-worldmap">
      <defs><clipPath id="ya-world-clip"><path d={OUTLINE} /></clipPath></defs>
      <path d={OUTLINE} fill="#9FD3F5" stroke={INK} strokeWidth="2.4" />
      <g clipPath="url(#ya-world-clip)">
        {tropics && <rect x="0" y={tN} width={MAP_W} height={tS - tN} fill="#FFE08A" opacity="0.55" />}
        {CONTINENTS.map((c) => <path key={c} d={LAND_PATH[c]} fill={CONT_FILL[c]} stroke={INK} strokeWidth="1.4" className={`${glow.includes(c) ? "is-model" : ""} ${dim.includes(c) ? "is-dim" : ""}`} />)}
        {tropics && [23.44, -23.44].map((lat) => <path key={lat} d={parallel(lat)} stroke={INK} strokeWidth="1.4" strokeDasharray="5 4" fill="none" />)}
        <path d={parallel(0)} stroke="#C2272D" strokeWidth="2.6" fill="none" />
      </g>
      <text x={MAP_W - 6} y={project([0, 0])[1] - 12} textAnchor="end" className="ya-svg-map is-big ya-halo">Equator</text>
      {tropics && <text x="8" y={tN - 5} className="ya-svg-map ya-halo">Tropics</text>}
      {labels && CONTINENTS.map((c) => {
        const [x, y] = project(LABEL_AT[c]);
        return <text key={c} x={x} y={y} textAnchor="middle" className="ya-svg-map ya-halo">{CONTINENT_NAME[c]}</text>;
      })}
      {pinXY && (
        <g transform={`translate(${pinXY[0]} ${pinXY[1]})`} className="ya-pin">
          <path d="M0 0 C-10 -14 -10 -26 0 -28 C10 -26 10 -14 0 0 Z" fill="#E5484D" stroke={INK} strokeWidth="2" />
          <circle cy="-19" r="4" fill="#fff" />
        </g>
      )}
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ landmark stickers
export function LandmarkArt({ id }: { id: string }) {
  const s = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 80 60" className="ya-lm" aria-hidden="true">
      <rect width="80" height="60" rx="6" fill={id === "erebus" || id === "vinson" || id === "dryvalleys" ? "#DDEBF7" : "#CFEAFB"} />
      {id === "kilimanjaro" && <g {...s}><path d="M2 58 L30 22 H50 L78 58 Z" fill="#8B7A62" /><path d="M30 22 H50 L56 30 C50 28 46 32 40 29 C34 32 30 28 24 30 Z" fill={SNOW} /><path d="M0 58 H80" /></g>}
      {id === "namib" && <g {...s}><rect y="48" width="80" height="12" fill={SEA} /><path d="M0 50 C14 26 26 26 36 50 C46 20 60 22 72 50 L80 50 V52 H0 Z" fill="#D9663A" /><path d="M36 50 C42 34 48 30 54 30" fill="none" stroke="#A9441F" /></g>}
      {id === "zimbabwe" && <g {...s}><path d="M4 54 C10 30 70 30 76 54 Z" fill="#B9A58A" /><path d="M8 54 C14 38 66 38 72 54" fill="none" /><path d="M48 54 V30 C48 26 56 26 56 30 V54 Z" fill="#A89478" /><path d="M10 46 H70 M14 40 H66" fill="none" strokeWidth="1" /></g>}
      {id === "halong" && <g {...s}><rect y="40" width="80" height="20" fill={SEA} /><path d="M8 44 C8 24 18 20 20 44 Z M26 44 C24 14 40 14 38 44 Z M48 44 C48 28 58 26 58 44 Z M64 44 C64 20 76 22 74 44 Z" fill="#5F8F5A" /></g>}
      {id === "angkor" && <g {...s}><rect y="50" width="80" height="10" fill={SEA} /><path d="M10 50 V40 H70 V50 Z" fill="#B8A07C" /><path d="M36 40 L40 10 L44 40 Z M20 40 L23 22 L26 40 Z M54 40 L57 22 L60 40 Z M12 40 L14 28 L16 40 Z M64 40 L66 28 L68 40 Z" fill="#A88E68" /></g>}
      {id === "petra" && <g {...s}><path d="M0 0 H80 V60 H0 Z" fill="#E7A08A" /><path d="M20 58 V28 H60 V58 Z" fill="#D88A72" /><path d="M18 28 L40 14 L62 28 Z" fill="#D88A72" /><path d="M26 58 V34 M34 58 V34 M46 58 V34 M54 58 V34" fill="none" /><rect x="36" y="44" width="8" height="14" fill="#7A3F30" /></g>}
      {id === "dolomites" && <g {...s}><path d="M0 58 L10 30 L16 40 L24 12 L32 34 L40 18 L48 38 L56 14 L64 36 L72 26 L80 58 Z" fill="#E6DCC8" /><path d="M0 58 H80" /><path d="M0 58 C20 50 60 50 80 58" fill={GRASS} /></g>}
      {id === "stonehenge" && <g {...s}><rect y="48" width="80" height="12" fill={GRASS} /><path d="M8 50 V30 H14 V50 Z M22 50 V30 H28 V50 Z M6 30 H30 V25 H6 Z M40 50 V28 H46 V50 Z M54 50 V28 H60 V50 Z M38 28 H62 V23 H38 Z M68 50 V34 H74 V50 Z" fill="#A9A49A" /></g>}
      {id === "acropolis" && <g {...s}><path d="M0 60 L8 44 C20 38 60 38 72 44 L80 60 Z" fill="#B9A58A" /><path d="M18 40 V26 H62 V40 Z" fill="#F1EADB" /><path d="M16 26 L40 16 L64 26 Z" fill="#F1EADB" /><path d="M24 40 V27 M32 40 V27 M40 40 V27 M48 40 V27 M56 40 V27" fill="none" /></g>}
      {id === "yellowstone" && <g {...s}><rect y="46" width="80" height="14" fill="#C9B07A" /><ellipse cx="40" cy="48" rx="14" ry="4" fill="#4FC1C6" /><path d="M36 46 C30 30 34 14 40 6 C46 14 50 30 44 46 Z" fill="#fff" /><path d="M20 46 C18 36 26 32 24 46 M58 46 C58 38 64 36 62 46" fill="#fff" strokeWidth="1.2" /></g>}
      {id === "teotihuacan" && <g {...s}><rect y="52" width="80" height="8" fill="#C9B07A" /><path d="M10 52 H70 L64 42 H16 Z M18 42 H62 L56 32 H24 Z M26 32 H54 L50 22 H30 Z M32 22 H48 L45 16 H35 Z" fill="#B79A72" /></g>}
      {id === "liberty" && <g {...s}><rect y="50" width="80" height="10" fill={SEA} /><path d="M32 50 V42 H48 V50 Z" fill="#B9A58A" /><path d="M35 42 C34 30 36 24 40 22 C44 24 46 30 45 42 Z" fill="#7FC6A4" /><circle cx="40" cy="19" r="3.5" fill="#7FC6A4" /><path d="M36 17 L34 13 M40 15 V11 M44 17 L46 13" fill="none" /><path d="M44 26 L50 12" fill="none" strokeWidth="2.4" /><path d="M49 12 L51 7 L53 12 Z" fill="#FFB36B" /></g>}
      {id === "angelfalls" && <g {...s}><path d="M0 60 V22 C10 16 50 16 56 22 V60 Z" fill="#7A6A5C" /><path d="M0 22 C10 16 50 16 56 22" fill="#3E8E4E" /><path d="M42 22 V56" stroke="#fff" strokeWidth="4" /><path d="M56 60 C62 50 72 50 80 54 V60 Z" fill="#3E8E4E" /></g>}
      {id === "nazca" && <g {...s}><rect width="80" height="60" rx="6" fill="#D9B07A" /><path d="M14 44 L40 30 L66 44 M40 30 V14 M30 20 C30 12 40 10 44 16 C48 22 40 26 36 22" fill="none" stroke="#7A5A30" strokeWidth="2" /></g>}
      {id === "sugarloaf" && <g {...s}><rect y="44" width="80" height="16" fill={SEA} /><path d="M30 46 C30 20 36 8 46 8 C56 8 60 24 60 46 Z" fill="#8C8A84" /><path d="M8 46 C10 34 22 32 26 46 Z" fill="#5F8F5A" /></g>}
      {id === "uluru" && <g {...s}><rect y="44" width="80" height="16" fill="#E2A06A" /><path d="M8 46 C10 30 20 26 40 26 C60 26 70 30 72 46 Z" fill="#C2552E" /><path d="M24 32 V44 M36 28 V44 M52 30 V44" fill="none" stroke="#9A3E1E" strokeWidth="1" /></g>}
      {id === "purnululu" && <g {...s}><rect y="48" width="80" height="12" fill="#C9B07A" /><path d="M4 50 C6 30 26 30 28 50 Z M26 50 C28 26 52 26 54 50 Z M52 50 C54 34 74 34 76 50 Z" fill="#E08A3A" /><path d="M8 42 H24 M6 46 H26 M30 38 H50 M28 44 H52 M56 44 H72" fill="none" stroke={INK} strokeWidth="2.4" /></g>}
      {id === "exhibition" && <g {...s}><rect y="50" width="80" height="10" fill={GRASS} /><path d="M10 50 V32 H70 V50 Z" fill="#E9D8BE" /><path d="M28 32 C28 16 52 16 52 32 Z" fill="#C98A5C" /><path d="M40 18 V12" fill="none" /><path d="M18 50 V38 M26 50 V38 M54 50 V38 M62 50 V38" fill="none" /></g>}
      {id === "erebus" && <g {...s}><rect y="46" width="80" height="14" fill={SNOW} /><path d="M6 48 L34 16 H46 L74 48 Z" fill="#8F8F9A" /><path d="M34 16 H46 L54 26 C48 24 44 28 40 25 C36 28 32 24 26 26 Z" fill={SNOW} /><path d="M40 14 C34 8 42 4 38 0" fill="none" stroke="#B8B8C4" strokeWidth="3" /></g>}
      {id === "vinson" && <g {...s}><path d="M0 58 L18 24 L28 36 L44 10 L60 34 L68 26 L80 58 Z" fill={SNOW} /><path d="M18 24 L22 40 M44 10 L46 34" fill="none" strokeWidth="1" /></g>}
      {id === "dryvalleys" && <g {...s}><path d="M0 30 L20 22 L30 34 V60 H0 Z M80 28 L60 20 L50 34 V60 H80 Z" fill={SNOW} /><path d="M30 34 C36 44 44 44 50 34 V60 H30 Z" fill="#A08A6A" /></g>}
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ Pen-Pal Table scenes (places and buildings only)
const Roof = (d: string, fill = "#C98A5C") => <path d={d} fill={fill} stroke={INK} strokeWidth="2" strokeLinejoin="round" />;
export const PenPalScene = memo(function PenPalScene({ scene, flood = false }: { scene: string; flood?: boolean }) {
  return (
    <svg className="ya-scene-svg" viewBox="0 0 400 236" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {scene === "stilts" && (
        <g>
          <rect width="400" height="236" fill="#CFEAFB" />
          <g className="ya-lake" style={{ transform: flood ? "translateY(-46px)" : undefined }}>
            <rect y="140" width="400" height="160" fill={SEA} />
            <path d="M0 150 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#fff" strokeWidth="2" opacity="0.6" />
          </g>
          {[[60, 1], [190, 0.9], [310, 1.05]].map(([x, k]) => (
            <g key={x} transform={`translate(${x} 60) scale(${k})`}>
              <g stroke={INK} strokeWidth="2">{[6, 30, 54].map((dx) => <path key={dx} d={`M${dx} 50 V130`} />)}</g>
              <rect x="0" y="34" width="60" height="22" fill="#D7B98A" stroke={INK} strokeWidth="2" />
              {Roof("M-6 36 L30 6 L66 36 Z")}
              <rect x="24" y="40" width="12" height="16" fill="#7E512F" stroke={INK} strokeWidth="1.6" />
            </g>
          ))}
        </g>
      )}
      {scene === "earth" && (
        <g>
          <rect width="400" height="236" fill="#FBE3A6" />
          <Sun x={340} y={40} r={18} />
          <rect y="160" width="400" height="76" fill="#E7AE52" />
          {[[40, 70], [150, 90], [260, 60]].map(([x, h]) => (
            <g key={x}>
              <path d={`M${x} 172 V${172 - h!} H${x! + 90} V172 Z`} fill="#C98A5C" stroke={INK} strokeWidth="2.4" />
              <path d={`M${x} ${172 - h!} h10 v-8 h10 v8 h10 v-8 h10 v8 h10 v-8 h10 v8 h10 v-8 h10 v8 h10`} fill="#C98A5C" stroke={INK} strokeWidth="2" />
              <rect x={x! + 38} y={172 - h! + 22} width="12" height="10" fill="#5A3A22" stroke={INK} strokeWidth="1.4" />
              <rect x={x! + 36} y={146} width="18" height="26" rx="8" fill="#5A3A22" stroke={INK} strokeWidth="1.6" />
            </g>
          ))}
          <path d="M60 190 h80" stroke="#B5762C" strokeWidth="2" />
        </g>
      )}
      {scene === "steeproof" && (
        <g>
          <rect width="400" height="236" fill="#DCE6EE" />
          <path d="M0 120 L80 40 L160 110 L240 30 L330 100 L400 60 V236 H0 Z" fill="#B7C7D6" stroke={INK} strokeWidth="2" />
          <rect y="170" width="400" height="66" fill={SNOW} />
          {[[50, 1], [210, 1.1]].map(([x, k]) => (
            <g key={x} transform={`translate(${x} 70) scale(${k})`}>
              <rect x="10" y="80" width="100" height="44" fill="#C59A6A" stroke={INK} strokeWidth="2" />
              {Roof("M0 84 L60 0 L120 84 Z", "#C9A55A")}
              <path d="M60 0 L44 22 L76 22 Z" fill={SNOW} stroke={INK} strokeWidth="1.4" />
              <path d="M20 84 L60 30 L100 84" fill="none" stroke="#A88A44" strokeWidth="1.4" />
              <rect x="50" y="96" width="20" height="16" fill="#F6F0E2" stroke={INK} strokeWidth="1.6" />
            </g>
          ))}
          <g fill="#fff">{[[30, 30], [120, 60], [200, 20], [300, 50], [370, 30], [260, 90]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="3" />)}</g>
        </g>
      )}
      {scene === "whitewalls" && (
        <g>
          <rect width="400" height="236" fill="#9AD8FF" />
          <Sun x={60} y={40} r={18} />
          <rect y="170" width="400" height="66" fill={SEA} />
          <path d="M0 236 V120 C80 100 220 96 400 130 V236 Z" fill="#D9C9A8" stroke={INK} strokeWidth="2" />
          {[[60, 110], [130, 100], [200, 96], [270, 104], [330, 116], [100, 140], [240, 136]].map(([x, y]) => (
            <g key={`${x}-${y}`}><rect x={x} y={y} width="46" height="34" fill="#fff" stroke={INK} strokeWidth="2" /><rect x={x! + 18} y={y! + 14} width="10" height="20" fill="#2F6FC4" stroke={INK} strokeWidth="1.4" /></g>
          ))}
          <path d="M210 96 C210 80 236 80 236 96 Z" fill="#2F6FC4" stroke={INK} strokeWidth="2" />
        </g>
      )}
      {scene === "windtower" && (
        <g>
          <rect width="400" height="236" fill="#FBE3A6" />
          <Sun x={340} y={36} r={16} />
          <rect y="170" width="400" height="66" fill="#E7AE52" />
          {[[40, 70], [170, 80], [290, 64]].map(([x, h]) => (
            <g key={x}>
              <rect x={x} y={172 - h!} width="90" height={h} fill="#D9A968" stroke={INK} strokeWidth="2" />
              <rect x={x! + 30} y={172 - h! - 70} width="26" height="70" fill="#D9A968" stroke={INK} strokeWidth="2" />
              {[0, 1, 2].map((i) => <rect key={i} x={x! + 33 + i * 7} y={172 - h! - 62} width="4" height="22" fill="#7E512F" />)}
            </g>
          ))}
          <g fill="none" stroke="#7FB4D8" strokeWidth="2.4" strokeLinecap="round"><path d="M10 50 q20 -8 40 0 t40 0" /><path d="M200 40 q20 -8 40 0 t40 0" /></g>
        </g>
      )}
      {scene === "insulated" && (
        <g>
          <rect width="400" height="236" fill="#2E3E66" />
          <g fill="#fff">{[[40, 30], [120, 50], [210, 24], [290, 60], [350, 34]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="2.4" />)}</g>
          <path d="M0 170 C100 160 300 166 400 160 V236 H0 Z" fill={SNOW} stroke={INK} strokeWidth="2" />
          {[[60, 1], [230, 1.1]].map(([x, k]) => (
            <g key={x} transform={`translate(${x} 80) scale(${k})`}>
              <rect x="0" y="40" width="110" height="60" fill="#B04A3A" stroke={INK} strokeWidth="3" />
              {Roof("M-8 44 L55 4 L118 44 Z", "#4A4A5A")}
              <path d="M-8 44 L55 4 L118 44" fill="none" stroke={SNOW} strokeWidth="5" />
              {[14, 66].map((wx) => (
                <g key={wx}><rect x={wx} y="56" width="30" height="24" fill="#FFE08A" stroke={INK} strokeWidth="2" /><path d={`M${wx + 10} 56 V80 M${wx + 20} 56 V80`} stroke={INK} strokeWidth="1.4" /></g>
              ))}
            </g>
          ))}
        </g>
      )}
      {scene === "rice" && (
        <g>
          <rect width="400" height="236" fill="#CFEAFB" />
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <path d={`M0 ${70 + i * 42} H400 V${112 + i * 42} H0 Z`} fill={i % 2 ? "#9FD3C9" : "#A9DCC0"} stroke={INK} strokeWidth="2" />
              {Array.from({ length: 16 }, (_, j) => <path key={j} d={`M${14 + j * 25} ${100 + i * 42} l-3 -12 M${14 + j * 25} ${100 + i * 42} l3 -12`} stroke="#3E8E4E" strokeWidth="2" />)}
            </g>
          ))}
          <path d="M0 70 C100 60 300 64 400 66 V0 H0 Z" fill="#CFEAFB" />
          <path d="M0 64 L60 40 L120 60 L200 36 L280 58 L340 44 L400 60 V72 H0 Z" fill="#5F8F5A" stroke={INK} strokeWidth="2" />
        </g>
      )}
      {scene === "dates" && (
        <g>
          <rect width="400" height="236" fill="#FBE3A6" />
          <Sun x={60} y={40} r={18} />
          <path d="M0 150 C100 136 300 140 400 146 V236 H0 Z" fill="#E7AE52" stroke={INK} strokeWidth="2" />
          <ellipse cx="200" cy="176" rx="90" ry="16" fill={SEA} stroke={INK} strokeWidth="2" />
          {[[120, 150], [200, 140], [280, 152], [330, 160]].map(([x, y]) => (
            <g key={x} stroke={INK} strokeWidth="2">
              <path d={`M${x} ${y} C${x! - 4} ${y! - 40} ${x! + 4} ${y! - 70} ${x} ${y! - 90}`} fill="none" stroke="#8B6A44" strokeWidth="6" />
              <path d={`M${x} ${y! - 90} C${x! - 30} ${y! - 100} ${x! - 44} ${y! - 80} ${x! - 50} ${y! - 70} M${x} ${y! - 90} C${x! + 30} ${y! - 100} ${x! + 44} ${y! - 80} ${x! + 50} ${y! - 70} M${x} ${y! - 90} C${x! - 10} ${y! - 110} ${x! - 30} ${y! - 112} ${x! - 36} ${y! - 106} M${x} ${y! - 90} C${x! + 10} ${y! - 110} ${x! + 30} ${y! - 112} ${x! + 36} ${y! - 106}`} fill="none" stroke="#3E8E4E" strokeWidth="5" />
              <g fill="#8B4A2A" strokeWidth="1">{[-6, 0, 6].map((d) => <circle key={d} cx={x! + d} cy={y! - 82} r="3.4" />)}</g>
            </g>
          ))}
        </g>
      )}
      {scene === "fish" && (
        <g>
          <rect width="400" height="236" fill="#BFD8EA" />
          <path d="M0 110 L60 50 L110 90 L170 30 L230 96 L270 80 L290 120 H0 Z" fill="#6F8A7A" stroke={INK} strokeWidth="2" />
          <rect y="118" width="400" height="118" fill={SEA_DK} />
          <g fill="#E8E2D2" stroke={INK} strokeWidth="2">
            <rect x="40" y="96" width="40" height="24" /><rect x="90" y="100" width="34" height="20" fill="#B04A3A" /><rect x="132" y="98" width="36" height="22" fill="#F2D27A" />
          </g>
          <g transform="translate(260 120)" stroke={INK} strokeWidth="2"><path d="M0 0 H90 L76 22 H12 Z" fill="#B04A3A" /><path d="M30 0 V-30 H50 V0" fill="#fff" /></g>
          <g fill="#C9D6DC" stroke={INK} strokeWidth="1.6">{[[80, 180], [180, 200], [300, 190]].map(([x, y]) => <path key={x} d={`M${x} ${y} c12 -10 28 -10 36 0 c-8 10 -24 10 -36 0 Z M${x! + 36} ${y} l10 -7 v14 Z`} />)}</g>
        </g>
      )}
      {scene === "quinoa" && (
        <g>
          <rect width="400" height="236" fill="#9AD8FF" />
          <path d="M0 120 L80 30 L150 90 L230 20 L320 96 L400 50 V236 H0 Z" fill="#9A8C7A" stroke={INK} strokeWidth="2" />
          <path d="M70 40 L80 30 L92 44 Z M220 30 L230 20 L242 34 Z" fill={SNOW} stroke={INK} strokeWidth="1.2" />
          <path d="M0 150 C100 140 300 146 400 140 V236 H0 Z" fill="#B7A46A" stroke={INK} strokeWidth="2" />
          {Array.from({ length: 14 }, (_, j) => (
            <g key={j} stroke={INK} strokeWidth="1.4"><path d={`M${20 + j * 28} 210 V180`} stroke="#6F8A46" strokeWidth="2.4" /><ellipse cx={20 + j * 28} cy="176" rx="7" ry="11" fill={j % 3 ? "#D96A3A" : "#E8B04A"} /></g>
          ))}
        </g>
      )}
      {scene === "maple" && (
        <g>
          <rect width="400" height="236" fill="#DCEBF5" />
          <path d="M0 180 C100 170 300 176 400 170 V236 H0 Z" fill={SNOW} stroke={INK} strokeWidth="2" />
          {[[70, 1], [180, 1.15], [300, 1]].map(([x, k]) => (
            <g key={x} transform={`translate(${x} 0) scale(${k} 1)`} stroke={INK} strokeWidth="2">
              <path d="M0 190 V70" stroke="#6E4A2C" strokeWidth="9" />
              <path d="M0 110 L-30 70 M0 96 L28 62 M0 80 L-16 50 M0 74 L14 44" stroke="#6E4A2C" strokeWidth="4" fill="none" />
              <rect x="2" y="130" width="12" height="16" rx="2" fill="#B9C3CC" />
            </g>
          ))}
          <g transform="translate(330 150)" stroke={INK} strokeWidth="2"><rect width="50" height="30" fill="#B04A3A" /><path d="M-4 2 L25 -18 L54 2 Z" fill="#6E4A2C" /><path d="M30 -24 c-4 -8 4 -10 0 -18" fill="none" stroke="#fff" strokeWidth="3" /></g>
        </g>
      )}
      {scene === "piles" && (
        <g>
          <rect width="400" height="236" fill="#CFE3EE" />
          <rect y="150" width="400" height="86" fill="#4A86B8" />
          <path d="M0 150 H400" stroke={INK} strokeWidth="2" />
          {[40, 110, 180, 250, 320].map((x, i) => (
            <g key={x} stroke={INK} strokeWidth="2">
              <path d={`M${x} 150 V${60 - (i % 2) * 10} l25 -22 l25 22 V150 Z`} fill={["#B04A3A", "#6E4A2C", "#2F6F6A", "#C98A5C", "#4A4A5A"][i]} />
              {[0, 1, 2].map((r) => <rect key={r} x={x + 14} y={72 + r * 24 - (i % 2) * 10} width="22" height="14" fill="#F6F0E2" />)}
            </g>
          ))}
          <g stroke="#7E512F" strokeWidth="3" opacity="0.8">{[50, 70, 120, 140, 190, 210, 260, 280, 330, 350].map((x) => <path key={x} d={`M${x} 160 V230`} strokeDasharray="6 5" />)}</g>
        </g>
      )}
      {scene === "mound" && (
        <g>
          <rect width="400" height="236" fill="#CFEAFB" />
          <rect y="130" width="400" height="106" fill={SEA} />
          <path d="M60 150 C100 104 300 104 340 150 Z" fill="#A8885A" stroke={INK} strokeWidth="2" />
          {[130, 230].map((x) => (
            <g key={x} stroke={INK} strokeWidth="2"><rect x={x} y="96" width="56" height="30" fill="#D7B98A" />{Roof(`M${x - 6} 98 L${x + 28} 70 L${x + 62} 98 Z`, "#9AA4AE")}</g>
          ))}
          <path d="M0 140 q20 -6 40 0 t40 0 M320 156 q20 -6 40 0 t40 0" fill="none" stroke="#fff" strokeWidth="2" opacity="0.6" />
        </g>
      )}
      {scene === "shutters" && (
        <g>
          <rect width="400" height="236" fill="#9AD8FF" />
          <rect y="176" width="400" height="60" fill={SEA} />
          {[50, 220].map((x, i) => (
            <g key={x} stroke={INK} strokeWidth="2">
              <rect x={x} y="80" width="130" height="90" fill={i ? "#FFE08A" : "#9ED06E"} />
              {Roof(`M${x - 8} 84 L${x + 65} 40 L${x + 138} 84 Z`, "#F6F0E2")}
              {[0, 1].map((w) => <g key={w}><rect x={x + 16 + w * 62} y="100" width="36" height="40" fill="#7C8A96" /><path d={`M${x + 16 + w * 62} 108 h36 M${x + 16 + w * 62} 116 h36 M${x + 16 + w * 62} 124 h36 M${x + 16 + w * 62} 132 h36`} strokeWidth="1.2" /></g>)}
            </g>
          ))}
          <g fill="none" stroke="#3E8E4E" strokeWidth="4"><path d="M200 176 C196 130 204 100 196 70 M196 70 c-20 -8 -30 4 -36 10 M196 70 c20 -8 30 4 36 10" /></g>
        </g>
      )}
      {scene === "posts" && (
        <g>
          <rect width="400" height="236" fill="#BFD0E8" />
          <path d="M0 160 C100 152 300 158 400 152 V236 H0 Z" fill={SNOW} stroke={INK} strokeWidth="2" />
          {[50, 220].map((x) => (
            <g key={x} stroke={INK} strokeWidth="2">
              {[0, 1, 2, 3].map((k) => <path key={k} d={`M${x + 10 + k * 36} 156 V128`} strokeWidth="4" stroke="#6E4A2C" />)}
              <rect x={x} y="80" width="130" height="48" fill="#5F8FB0" />
              {Roof(`M${x - 6} 82 L${x + 65} 54 L${x + 136} 82 Z`, "#4A4A5A")}
              <rect x={x + 54} y="96" width="22" height="18" fill="#FFE08A" />
            </g>
          ))}
          <path d="M0 196 C100 190 300 196 400 190" stroke="#BFD0E8" strokeWidth="3" fill="none" />
        </g>
      )}
      {scene === "tea" && (
        <g>
          <rect width="400" height="236" fill="#CFEAFB" />
          <g fill="#fff" opacity="0.85"><ellipse cx="90" cy="40" rx="70" ry="14" /><ellipse cx="300" cy="56" rx="80" ry="14" /></g>
          {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M0 ${100 + i * 28} C100 ${88 + i * 28} 300 ${112 + i * 28} 400 ${96 + i * 28} V236 H0 Z`} fill={i % 2 ? "#4FA65A" : "#3E8E4E"} stroke={INK} strokeWidth="1.6" />)}
          <g fill="#2E7A44">{Array.from({ length: 24 }, (_, j) => <circle key={j} cx={10 + (j % 12) * 34} cy={112 + Math.floor(j / 12) * 56} r="7" />)}</g>
        </g>
      )}
      {scene === "cocoa" && (
        <g>
          <rect width="400" height="236" fill="#BFE3C8" />
          <path d="M0 200 H400 V236 H0 Z" fill="#7A5A3A" />
          {[80, 220, 340].map((x) => (
            <g key={x} stroke={INK} strokeWidth="2">
              <path d={`M${x} 200 V90`} stroke="#6E4A2C" strokeWidth="9" />
              <ellipse cx={x} cy="70" rx="64" ry="38" fill="#3E8E4E" />
              {[-1, 1].map((d) => <ellipse key={d} cx={x + d * 10} cy="140" rx="7" ry="13" fill={d > 0 ? "#E8B04A" : "#C2552E"} />)}
            </g>
          ))}
        </g>
      )}
      {scene === "olives" && (
        <g>
          <rect width="400" height="236" fill="#9AD8FF" />
          <Sun x={340} y={40} r={16} />
          <path d="M0 140 C100 130 300 136 400 128 V236 H0 Z" fill="#D9C08A" stroke={INK} strokeWidth="2" />
          {[[60, 150], [160, 170], [260, 150], [350, 176], [110, 206], [220, 210]].map(([x, y]) => (
            <g key={`${x}-${y}`} stroke={INK} strokeWidth="1.6">
              <path d={`M${x} ${y} V${y! - 24}`} stroke="#6E4A2C" strokeWidth="5" />
              <ellipse cx={x} cy={y! - 34} rx="28" ry="16" fill="#8FA36A" />
            </g>
          ))}
        </g>
      )}
      {scene === "cattle" && (
        <g>
          <rect width="400" height="236" fill="#CFEAFB" />
          <path d="M0 110 C100 104 300 108 400 104 V236 H0 Z" fill="#B7D47A" stroke={INK} strokeWidth="2" />
          <g fill="none" stroke="#8FB45A" strokeWidth="1.6">{Array.from({ length: 12 }, (_, j) => <path key={j} d={`M${20 + j * 32} ${140 + (j % 3) * 30} l-3 -8 M${20 + j * 32} ${140 + (j % 3) * 30} l3 -8`} />)}</g>
          {[[90, 160], [230, 190], [320, 150]].map(([x, y]) => (
            <g key={x} stroke={INK} strokeWidth="1.8">
              <rect x={x} y={y} width="46" height="22" rx="8" fill="#8B5A3A" />
              <rect x={x! + 40} y={y! - 6} width="16" height="16" rx="5" fill="#8B5A3A" />
              <path d={`M${x! + 6} ${y! + 22} v12 M${x! + 38} ${y! + 22} v12`} strokeWidth="3" />
            </g>
          ))}
        </g>
      )}
      {scene === "coconut" && (
        <g>
          <rect width="400" height="236" fill="#9AD8FF" />
          <rect y="170" width="400" height="66" fill={SEA} />
          <path d="M0 176 C120 160 260 168 400 156 V190 C260 196 120 192 0 200 Z" fill={SAND} stroke={INK} strokeWidth="2" />
          {[[90, 176], [190, 168], [300, 162]].map(([x, y]) => (
            <g key={x} stroke={INK} strokeWidth="2">
              <path d={`M${x} ${y} C${x! + 8} ${y! - 50} ${x! + 4} ${y! - 90} ${x! + 14} ${y! - 120}`} fill="none" stroke="#8B6A44" strokeWidth="7" />
              <path d={`M${x! + 14} ${y! - 120} c-30 -6 -44 8 -50 18 M${x! + 14} ${y! - 120} c30 -6 44 8 50 18 M${x! + 14} ${y! - 120} c-10 -24 -30 -26 -38 -20 M${x! + 14} ${y! - 120} c10 -24 30 -26 38 -20`} fill="none" stroke="#3E8E4E" strokeWidth="5" />
              <g fill="#7A5A30" strokeWidth="1"><circle cx={x! + 10} cy={y! - 112} r="5" /><circle cx={x! + 19} cy={y! - 110} r="5" /></g>
            </g>
          ))}
        </g>
      )}
      <BasketFrame />
    </svg>
  );
});

/** Small home pictures for the "which home fits" options (reuse the scenes, cropped). */
export const HomeThumb = ({ home }: { home: string }) => (
  <span className="ya-thumb" aria-hidden="true"><PenPalScene scene={home} /></span>
);

// ------------------------------------------------------------------------------------------------ reward, mascot, misc
export function AtlasSticker() {
  return (
    <svg viewBox="0 0 200 200" className="ya-sticker" role="img" aria-label="Atlas Maker badge: an open atlas with a hot-air balloon and a compass">
      <circle cx="100" cy="100" r="92" fill="#F5EAE2" stroke={INK} strokeWidth="6" />
      <circle cx="100" cy="100" r="78" fill="none" stroke={BROWN} strokeWidth="4" strokeDasharray="6 6" />
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M30 128 L100 112 L170 128 L170 156 L100 142 L30 156 Z" fill="#fff" />
        <path d="M100 112 V142" fill="none" />
        <path d="M44 136 C58 130 74 132 86 136 M114 136 C128 130 144 132 158 136" fill="none" stroke={SEA} strokeWidth="4" />
      </g>
      <g transform="translate(100 78) scale(0.42)"><BalloonShape /></g>
      <g transform="translate(152 58)"><circle r="18" fill="#fff" stroke={INK} strokeWidth="4" /><path d="M0 -13 L5 3 L0 0 L-5 3 Z" fill="#E5484D" stroke={INK} strokeWidth="2" /></g>
    </svg>
  );
}
export const NoBasket = () => <div className="ya-nobasket" aria-hidden="true" />;
/** Restrained motion for ages 9–12: calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
export function YonderMascot({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) {
  return <Yonder state={calm(state)} talking={talking} size={size} />;
}
/** Prompt icon (ObjectArt): a tiny atlas page. */
export function YaObject({ kind }: { kind: string }) {
  return (
    <svg viewBox="0 0 40 40" className="ya-icon" aria-hidden="true" data-kind={kind}>
      <path d="M4 10 L20 6 L36 10 V34 L20 30 L4 34 Z" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M20 6 V30" stroke={INK} strokeWidth="2" />
      <circle cx="12" cy="18" r="4" fill={SEA} stroke={INK} strokeWidth="1.4" />
      <path d="M24 16 h8 M24 21 h8 M24 26 h6" stroke={INK} strokeWidth="1.6" />
    </svg>
  );
}

/** A page thumbnail for the atlas chip. */
export function PageThumb({ k }: { k: string }) {
  const fill = k.startsWith("biome:") ? "#F2D27A" : k.startsWith("lm:") ? "#C6A8E8" : k.startsWith("river") ? "#9FD3F5" : k.startsWith("home") ? "#F2B07A" : k === "landform" ? "#9ED06E" : "#7FD1C4";
  return (
    <svg viewBox="0 0 30 38" className="ya-pagethumb" aria-hidden="true">
      <rect x="1.5" y="1.5" width="27" height="35" rx="3" fill="#fff" stroke={INK} strokeWidth="2" />
      <rect x="5" y="5" width="20" height="16" rx="2" fill={fill} stroke={INK} strokeWidth="1.2" />
      <path d="M6 26 h18 M6 31 h12" stroke={INK} strokeWidth="1.6" />
    </svg>
  );
}
/** The real picture of an atlas page (outro spread): the landing's postcard, sticker, river map or world map. */
export function PageArt({ k }: { k: string }) {
  const [kind, rest = ""] = k.split(":");
  if (kind === "biome") return <BiomeScene biome={(rest === "rainforest" ? "rainforest" : rest) as Biome} />;
  if (kind === "home") return <PenPalScene scene={rest} />;
  if (kind === "lm") return <LandmarkArt id={rest} />;
  if (kind === "landform") return <LandformPanorama layout={Number(rest) || 0} />;
  if (kind === "atlas") return <WorldMap pin={null} />;
  return <RiverScene />;
}
/** Four landing postcards (the story's opening: pen pals in every kind of place). */
export function PostcardFan() {
  const kinds: Biome[] = ["hotdesert", "rainforest", "mountaintop", "tundrawinter"];
  return (
    <div className="ya-fan" aria-hidden="true">
      {kinds.map((k, i) => <span key={k} className={`ya-fan-card c${i}`}><BiomeScene biome={k} /></span>)}
    </div>
  );
}

/** The outro's atlas spread: this round's pages, side by side. */
export function AtlasSpread() {
  const list = useAtlasPages();
  return (
    <div className="ya-spread" data-testid="ya-spread" role="img" aria-label={`Yonder's atlas: ${list.length} new pages this trip${list.length ? `: ${list.map((x) => x.label).join(", ")}` : ""}`}>
      <div className="ya-spread-book">
        {list.map((x) => (
          <span key={x.id} className="ya-spread-page"><span className="ya-spread-art"><PageArt k={x.key} /></span><span className="ya-spread-label">{x.label}</span></span>
        ))}
      </div>
    </div>
  );
}
