import { memo } from "react";
import { INK } from "../../characters/palette";
import { CompassRose } from "../postcard-trip/art";
import { CONTINENTS, LAND, type LonLat, pathOf as eePath, worldOutline as eeOutline } from "../postcard-trip/geo";
import { type City, type Part, PART_NAME, REGION_NAME, type Region, type Route, shownLat, shownLon } from "./data";
import { MAP, MAP_H, MERC, MERC_H, mercX, mercY, mx, my, ortho } from "./logic";

/**
 * Yonder's Globe Workshop — original SVG art. A calm cartographer's workshop for ages 12–14: drafting-table paper,
 * deep navy, brass and Yonder's warm brown, with the Critter Crew ink outline. The world maps reuse Postcard Trip's
 * hand-typed simplified coastlines (src/games/postcard-trip/geo.ts; no country borders, no disputed lines) and its
 * compass rose, re-projected here: plate carrée for coordinates, Mercator for the true-size table, orthographic for
 * the globe, Equal Earth (Postcard Trip's own projection) for the equal-area map. No real map tiles, brands or people.
 */
export const GW = {
  paper: "#F7F1E3",
  paperDeep: "#E9DFC6",
  sea: "#BFDDF0",
  seaDeep: "#8CC0E0",
  land: "#E2D3A8",
  landEdge: "#9C8A5E",
  grid: "#7E97AD",
  gridBold: "#3D5A73",
  navy: "#22384F",
  brass: "#C9952B",
  brassLight: "#F2D27A",
  wood: "#A8714A",
  woodDeep: "#7E512F",
  red: "#B23A30",
  green: "#2E7D4F",
  blue: "#2F6FC4",
  orange: "#D9822B",
  ink: INK,
} as const;
const S = { stroke: INK, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

// ---------------------------------------------------------------- the coordinate map (plate carrée)

const eqPath = (ring: readonly LonLat[]) => ring.map(([lo, la], i) => `${i ? "L" : "M"}${mx(lo).toFixed(1)},${my(la).toFixed(1)}`).join("") + "Z";
const EQ_LAND = CONTINENTS.flatMap((c) => LAND[c].map(eqPath)).join("");
const LAT_LINES = [70, 60, 50, 40, 30, 20, 10, 0, -10, -20, -30, -40, -50];
const LON_LINES = Array.from({ length: 35 }, (_, i) => -170 + i * 10);
export const MAP_VIEW = `0 0 ${MAP.w} ${MAP_H.toFixed(1)}`;

/** The gridded world map (no labels: those go in `GridLabels`, drawn last with a paper halo so they're never under a pin). */
export const GridMap = memo(function GridMap({ id = "gw" }: { id?: string }) {
  return (
    <g className="gw-gridmap" aria-hidden="true">
      <defs><clipPath id={`${id}-clip`}><rect width={MAP.w} height={MAP_H} /></clipPath></defs>
      <rect width={MAP.w} height={MAP_H} fill={GW.sea} />
      <g clipPath={`url(#${id}-clip)`}>
        <path d={EQ_LAND} fill={GW.land} stroke={GW.landEdge} strokeWidth="0.9" strokeLinejoin="round" />
        {LAT_LINES.map((la) => <line key={`la${la}`} x1="0" x2={MAP.w} y1={my(la)} y2={my(la)} stroke={la === 0 ? GW.red : la % 30 === 0 ? GW.gridBold : GW.grid} strokeWidth={la === 0 ? 1.8 : la % 30 === 0 ? 0.9 : 0.45} strokeDasharray={la % 30 === 0 ? undefined : "2 2"} />)}
        {LON_LINES.map((lo) => <line key={`lo${lo}`} y1="0" y2={MAP_H} x1={mx(lo)} x2={mx(lo)} stroke={lo === 0 ? GW.red : lo % 30 === 0 ? GW.gridBold : GW.grid} strokeWidth={lo === 0 ? 1.8 : lo % 30 === 0 ? 0.9 : 0.45} strokeDasharray={lo % 30 === 0 ? undefined : "2 2"} />)}
      </g>
      <rect width={MAP.w} height={MAP_H} fill="none" stroke={INK} strokeWidth="2" />
    </g>
  );
});
/** Grid labels every 30° (latitude on the left edge, longitude along the bottom), with a paper halo. */
export function GridLabels({ lats = [60, 30, 0, -30], lons = [-120, -60, 0, 60, 120] }: { lats?: readonly number[]; lons?: readonly number[] }) {
  return (
    <g className="gw-gridlabels" aria-hidden="true">
      {lats.map((la) => <text key={la} x="4" y={my(la) - 3} className="gw-svg-tick gw-halo">{la === 0 ? "0° equator" : `${Math.abs(la)}°${la > 0 ? "N" : "S"}`}</text>)}
      {lons.map((lo) => <text key={lo} x={mx(lo) + 3} y={MAP_H - 5} className="gw-svg-tick gw-halo">{lo === 0 ? "0°" : `${Math.abs(lo)}°${lo > 0 ? "E" : "W"}`}</text>)}
    </g>
  );
}
/** A city pin (not a control: the interactive pin buttons are HTML laid over the map). */
export function CityPin({ c, label, tone = "navy", big = false, below = false }: { c: City; label?: string; tone?: "navy" | "brass" | "green" | "red"; big?: boolean; below?: boolean }) {
  const x = mx(c.lon), y = my(c.lat);
  const fill = { navy: GW.navy, brass: GW.brass, green: GW.green, red: GW.red }[tone];
  return (
    <g className="gw-citypin" aria-hidden="true">
      <circle cx={x} cy={y} r={big ? 5 : 4} fill={fill} stroke="#fff" strokeWidth="1.6" />
      {label && (() => {
        const end = x + 8 + label.length * 8.2 > MAP.w; // ~8.2 units per character at 14.5px: flip to the left near the edge
        return <text x={x + (end ? -7 : 7)} y={y + (below || y < 20 ? 16 : -6)} textAnchor={end ? "end" : "start"} className="gw-svg-pill gw-halo">{label}</text>;
      })()}
    </g>
  );
}
/** The survey flag (drawn at the flag's current grid point). */
export function Flag({ lat, lon, ghost = false }: { lat: number; lon: number; ghost?: boolean }) {
  const x = mx(lon), y = my(lat);
  return (
    <g className={`gw-flag-art ${ghost ? "is-ghost" : ""}`} aria-hidden="true" transform={`translate(${x} ${y})`}>
      <circle r="3.2" fill={ghost ? "none" : INK} stroke={ghost ? GW.brass : "none"} strokeWidth="1.5" />
      <path d="M0 0 V-17" stroke={INK} strokeWidth="1.8" />
      <path d="M0 -17 L12 -13 L0 -9 Z" fill={ghost ? GW.brassLight : GW.red} {...S} strokeWidth="1.2" opacity={ghost ? 0.85 : 1} />
    </g>
  );
}

// ---------------------------------------------------------------- the globe (orthographic)

function orthoRing(ring: readonly LonLat[], lon0: number, lat0: number, r: number): string | null {
  const pts = ring.map((pt) => ortho(pt, lon0, lat0, r));
  if (!pts.some((q) => q[2])) return null;
  return pts.map(([x, y, v], i) => {
    const k = v ? 1 : r / Math.max(1e-6, Math.hypot(x, y)); // hidden points are pushed to the rim
    return `${i ? "L" : "M"}${(x * k).toFixed(1)},${(y * k).toFixed(1)}`;
  }).join("") + "Z";
}
function orthoLine(pts: readonly LonLat[], lon0: number, lat0: number, r: number): string {
  let d = "", pen = false;
  for (const pt of pts) {
    const [x, y, v] = ortho(pt, lon0, lat0, r);
    if (v) { d += `${pen ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; pen = true; } else pen = false;
  }
  return d;
}
/** The workshop globe: land, lines of latitude and longitude every 15° (equator and prime meridian bold). */
export function Globe({ lon0, lat0 = 20, r = 90, highlight = null }: { lon0: number; lat0?: number; r?: number; highlight?: "lon" | "lat" | null }) {
  const lons = Array.from({ length: 24 }, (_, i) => -180 + i * 15);
  const lats = [-75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75];
  const land = CONTINENTS.flatMap((c) => LAND[c].map((ring) => orthoRing(ring, lon0, lat0, r))).filter(Boolean).join("");
  return (
    <g className="gw-globe" aria-hidden="true">
      <circle r={r} fill={GW.sea} />
      <path d={land} fill={GW.land} stroke={GW.landEdge} strokeWidth="0.9" />
      {lons.map((lo) => <path key={`m${lo}`} d={orthoLine(Array.from({ length: 37 }, (_, i) => [lo, -90 + i * 5] as const), lon0, lat0, r)} fill="none" stroke={lo === 0 ? GW.red : highlight === "lon" ? GW.blue : GW.gridBold} strokeWidth={lo === 0 ? 2 : highlight === "lon" ? 1.6 : 0.8} />)}
      {lats.map((la) => <path key={`p${la}`} d={orthoLine(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, la] as const), lon0, lat0, r)} fill="none" stroke={la === 0 ? GW.red : highlight === "lat" ? GW.orange : GW.gridBold} strokeWidth={la === 0 ? 2 : highlight === "lat" ? 1.6 : 0.8} />)}
      <circle r={r} fill="none" stroke={INK} strokeWidth="3" />
      <ellipse cx={-r * 0.35} cy={-r * 0.45} rx={r * 0.28} ry={r * 0.14} fill="#fff" opacity="0.25" transform={`rotate(-30 ${-r * 0.35} ${-r * 0.45})`} />
    </g>
  );
}
/** The brass stand behind the globe. */
export function GlobeStand({ r = 90 }: { r?: number }) {
  return (
    <g aria-hidden="true">
      <path d={`M${-r - 10} 0 A${r + 10} ${r + 10} 0 0 1 ${r + 10} 0`} fill="none" stroke={GW.brass} strokeWidth="7" transform="rotate(-23.4)" />
      <path d={`M0 ${r + 10} V${r + 32} M-34 ${r + 36} H34`} stroke={GW.woodDeep} strokeWidth="9" strokeLinecap="round" />
    </g>
  );
}

// ---------------------------------------------------------------- the orange-peel map (12 gores)

/**
 * The globe's map cut into 12 gores. t = 0: the gores wrap the sphere (seen from the front); t = 1: they lie flat on
 * the table, touching only along the equator, so gaps open toward the poles.
 */
export function Peel({ t, w = 400, h = 236 }: { t: number; w?: number; h?: number }) {
  const n = 12, cy = h / 2 + 6, half = h * 0.4;
  const gw = (w - 40) / n;
  const flatX = (i: number) => 20 + gw * (i + 0.5);
  const r = half;
  const gores = Array.from({ length: n }, (_, i) => {
    const th = ((i + 0.5) / n) * 2 * Math.PI - Math.PI; // gore centre longitude
    const front = Math.cos(th);
    const sx = w / 2 + r * Math.sin(th);
    const x = sx + (flatX(i) - sx) * t;
    const width = (gw / 2) * (t + (1 - t) * Math.max(0.05, front));
    const vis = t > 0.25 || front > 0;
    const d = `M${x},${cy - half} C${x + width * 1.3},${cy - half * 0.45} ${x + width * 1.3},${cy + half * 0.45} ${x},${cy + half} C${x - width * 1.3},${cy + half * 0.45} ${x - width * 1.3},${cy - half * 0.45} ${x},${cy - half}Z`;
    return { i, d, x, vis, front };
  }).sort((a, b) => a.front - b.front);
  const gOp = Math.min(1, t * 3);
  return (
    <g className="gw-peel" aria-hidden="true">
      {t < 0.34 && <g transform={`translate(${w / 2} ${cy})`} opacity={1 - t * 3}><Globe lon0={10} lat0={10} r={r} /></g>}
      <g opacity={gOp}>
      {gores.filter((g) => g.vis).map((g) => (
        <g key={g.i}>
          <path d={g.d} fill={g.i % 3 === 1 ? GW.land : GW.sea} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1={g.x} x2={g.x} y1={cy - half + 6} y2={cy + half - 6} stroke={GW.gridBold} strokeWidth="0.7" strokeDasharray="2 2" />
        </g>
      ))}
      </g>
      {t > 0.6 && <line x1="16" x2={w - 16} y1={cy} y2={cy} stroke={GW.red} strokeWidth="1.8" />}
    </g>
  );
}

// ---------------------------------------------------------------- Mercator and equal-area maps

const mercPath = (ring: readonly LonLat[]) => ring.map(([lo, la], i) => `${i ? "L" : "M"}${mercX(lo).toFixed(1)},${mercY(la).toFixed(1)}`).join("") + "Z";
export const mercRingPath = mercPath;
const MERC_LAND = CONTINENTS.flatMap((c) => LAND[c].map(mercPath)).join("");
export const GREENLAND = LAND.na[1]!;
export const AFRICA = LAND.africa[0]!;
export const MERC_VIEW = `0 0 ${MAP.w} ${MERC_H.toFixed(1)}`;
export const AUSTRALIA = LAND.australia[0]!;
/** The Mercator map with Greenland and a comparison continent picked out (Africa by default: both look about the same size here). */
export const MercatorMap = memo(function MercatorMap({ circles = false, pick = "africa" }: { circles?: boolean; pick?: "africa" | "australia" | null }) {
  return (
    <g aria-hidden="true">
      <rect width={MAP.w} height={MERC_H} fill={GW.sea} />
      <path d={MERC_LAND} fill={GW.land} stroke={GW.landEdge} strokeWidth="0.9" />
      <path d={mercPath(GREENLAND)} fill="#F2C6A0" stroke={INK} strokeWidth="1.5" />
      {pick && <path d={mercPath(pick === "africa" ? AFRICA : AUSTRALIA)} fill="#F2C6A0" stroke={INK} strokeWidth="1.5" />}
      {[60, 30, 0, -30].map((la) => <line key={la} x1="0" x2={MAP.w} y1={mercY(la)} y2={mercY(la)} stroke={la === 0 ? GW.red : GW.gridBold} strokeWidth={la === 0 ? 1.6 : 0.7} strokeDasharray={la === 0 ? undefined : "3 3"} />)}
      {circles && [0, 40, 70].map((la) => <TissotCircle key={la} lat={la} lon={-145} />)}
      <rect width={MAP.w} height={MERC_H} fill="none" stroke={INK} strokeWidth="2" />
    </g>
  );
});
/** A circle of the same real size (radius 8° of latitude) drawn on the Mercator map: it grows toward the poles. */
function TissotCircle({ lat, lon }: { lat: number; lon: number }) {
  const ring: [number, number][] = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * 2 * Math.PI, rr = 8;
    const la = lat + rr * Math.sin(a);
    return [lon + (rr * Math.cos(a)) / Math.cos((la * Math.PI) / 180), la];
  });
  return <path d={mercPath(ring)} fill={GW.brass} fillOpacity="0.7" stroke={INK} strokeWidth="1.4" />;
}
/** Equal Earth (Postcard Trip's equal-area projection), for the "which map" thumbnails. */
const EE_LAND = CONTINENTS.flatMap((c) => LAND[c].map(eePath)).join("");
export function MapThumb({ kind }: { kind: "globe" | "mercator" | "equal" }) {
  if (kind === "globe") return <svg viewBox="-60 -60 120 120" className="gw-thumb" aria-hidden="true"><Globe lon0={10} lat0={15} r={52} /></svg>;
  if (kind === "mercator") return <svg viewBox={`0 0 ${MAP.w} ${MERC_H.toFixed(0)}`} className="gw-thumb" aria-hidden="true"><MercatorMap /></svg>;
  return (
    <svg viewBox="-4 -4 549 271" className="gw-thumb" aria-hidden="true">
      <path d={eeOutline()} fill={GW.sea} stroke={INK} strokeWidth="5" />
      <path d={EE_LAND} fill={GW.land} stroke={GW.landEdge} strokeWidth="1.5" />
    </svg>
  );
}

// ---------------------------------------------------------------- clocks

/** A 24-hour dial: 00 at the top, the hand turning clockwise; quarter-hour ticks. Not a control (the board adds one). */
export function Dial24({ value, r = 70, tone = "navy", window: win = null }: { value: number | null; r?: number; tone?: "navy" | "brass"; window?: readonly [number, number] | null }) {
  const ang = (h: number) => (h / 24) * 2 * Math.PI;
  const pt = (h: number, rr: number) => [rr * Math.sin(ang(h)), -rr * Math.cos(ang(h))] as const;
  const arc = (a: number, b: number, rr: number) => {
    const [x1, y1] = pt(a, rr), [x2, y2] = pt(b, rr);
    return `M${x1},${y1} A${rr} ${rr} 0 ${b - a > 12 ? 1 : 0} 1 ${x2},${y2}`;
  };
  return (
    <g className="gw-dial" aria-hidden="true">
      {/* night (18:00–06:00) shaded so the dial reads as a day */}
      <path d={`${arc(18, 30, r - 4)}`} fill="none" stroke="#C7D3E3" strokeWidth="8" />
      <circle r={r} fill="#FFFDF7" stroke={INK} strokeWidth="3" />
      <path d={arc(18, 30, r - 7)} fill="none" stroke="#D5DEEB" strokeWidth="12" />
      {win && <path d={arc(win[0], win[1], r - 7)} fill="none" stroke={GW.green} strokeWidth="12" />}
      {Array.from({ length: 96 }, (_, i) => {
        const [x1, y1] = pt(i / 4, r - 2), [x2, y2] = pt(i / 4, r - (i % 4 === 0 ? 12 : 6));
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={i % 4 === 0 ? 1.6 : 0.8} />;
      })}
      {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => {
        const [x, y] = pt(h, r - 24);
        return <text key={h} x={x} y={y + 5} textAnchor="middle" className="gw-svg-tick">{String(h).padStart(2, "0")}</text>;
      })}
      {value !== null && (() => {
        // the hand stops inside the ring of numerals (it used to cross them: "18" was hidden under it, QA 18); a pointer in
        // the tick ring, outside the numerals, shows the exact time
        const c = tone === "brass" ? GW.brass : GW.navy;
        const [x, y] = pt(value, r - 38);
        const [px, py] = pt(value, r - 15), [qx, qy] = pt(value, r - 3);
        return <><line x1="0" y1="0" x2={x} y2={y} stroke={c} strokeWidth="5" strokeLinecap="round" /><line x1={px} y1={py} x2={qx} y2={qy} stroke={c} strokeWidth="5" strokeLinecap="round" /></>;
      })()}
      <circle r="5" fill={INK} />
    </g>
  );
}

// ---------------------------------------------------------------- the time-zone strip map

export interface StripCity { name: string; lon: number; utc: string; china?: boolean; mark?: boolean }
/**
 * Ideal 15° strips from 52.5°E to 142.5°E (UTC+4 … UTC+9, centred on multiples of 15°) above a row of real clocks
 * (standard time) at the cities' longitudes. No country outlines are drawn (so no border is ever claimed).
 */
export function StripMap({ cities, reveal }: { cities: readonly StripCity[]; reveal: boolean }) {
  const x = (lon: number) => 10 + ((lon - 45) / 105) * 380;
  const strips = Array.from({ length: 6 }, (_, i) => 52.5 + i * 15);
  const china = cities.filter((c) => c.china);
  return (
    <g aria-hidden="true">
      <rect width="400" height="236" rx="14" fill={GW.paper} />
      <text x="10" y="20" className="gw-svg-small gw-halo">Ideal 15° strips</text>
      {strips.map((lo, i) => (
        <g key={lo}>
          <rect x={x(lo)} y="28" width={x(lo + 15) - x(lo)} height="44" fill={i % 2 ? "#DCE8F4" : "#EEF3F9"} stroke={GW.gridBold} strokeWidth="1" />
          <text x={(x(lo) + x(lo + 15)) / 2} y="56" textAnchor="middle" className="gw-svg-small">+{4 + i}</text>
        </g>
      ))}
      <text x="10" y="96" className="gw-svg-small gw-halo">Real clocks (standard time)</text>
      <line x1="10" x2="390" y1="150" y2="150" stroke={INK} strokeWidth="2" />
      {china.length > 1 && (
        <g>
          <path d={`M${x(china[0]!.lon) - 6},200 V208 H${x(china.at(-1)!.lon) + 6} V200`} fill="none" stroke={GW.red} strokeWidth="2" />
          <text x={(x(china[0]!.lon) + x(china.at(-1)!.lon)) / 2} y="226" textAnchor="middle" className="gw-svg-small gw-halo">China</text>
        </g>
      )}
      {cities.map((c, i) => {
        const cx = x(c.lon), up = i % 2 === 0;
        return (
          <g key={c.name}>
            <line x1={cx} x2={cx} y1="72" y2="150" stroke={GW.grid} strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={cx} cy="150" r="5" fill={c.mark && reveal ? GW.brass : GW.navy} stroke="#fff" strokeWidth="1.5" />
            <text x={cx} y={up ? 137 : 170} textAnchor="middle" className="gw-svg-pill gw-halo">{c.name}</text>
            <text x={cx} y={up ? 117 : 190} textAnchor="middle" className="gw-svg-strong gw-halo">{c.utc}</text>
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------- the trade web (fictional Zip-9 bike)

const ROUTE_Y: Record<Route, number> = { atlantic: 62, pacific: 150, rail: 150 };
/** Parts on the left, the route boxes in the middle, the factory on the right. Late parts and the closed route are marked. */
export function TradeWeb({ parts, regions, closed, late, country = "Canada" }: { parts: readonly Part[]; regions: Partial<Record<Part, Region>>; closed: Route | null; late: readonly Part[]; country?: string }) {
  const rowY = (i: number) => 47 + i * Math.min(38, 170 / Math.max(1, parts.length - 1));
  const box = (r: Route, x: number, w: number, label: string) => (
    <g>
      <rect x={x} y={ROUTE_Y[r] - 22} width={w} height="44" rx="8" fill={closed === r ? "#FBE6E2" : "#EEF3F9"} stroke={closed === r ? GW.red : INK} strokeWidth="2" strokeDasharray={closed === r ? "5 3" : undefined} />
      <text x={x + w / 2} y={ROUTE_Y[r] - 5} textAnchor="middle" className="gw-svg-pill">{label}</text>
      <text x={x + w / 2} y={ROUTE_Y[r] + 15} textAnchor="middle" className="gw-svg-tick">{closed === r ? "✗ closed" : "open"}</text>
    </g>
  );
  const wheelsY = parts.includes("wheels") ? rowY(parts.indexOf("wheels")) : null;
  return (
    <g aria-hidden="true">
      <rect width="400" height="236" rx="14" fill={GW.paper} />
      <text x="10" y="17" className="gw-svg-tick gw-halo">Zip-9 bike (made up) · suppliers are made up</text>
      {parts.map((pt, i) => {
        const y = rowY(i);
        const reg = regions[pt];
        const r: Route = pt === "wheels" || !(reg === "asia" || reg === "australia") ? "atlantic" : "pacific";
        return <path key={pt} d={`M118,${y} C140,${y} 140,${ROUTE_Y[r]} 162,${ROUTE_Y[r]}`} fill="none" stroke={r === "atlantic" ? GW.blue : GW.orange} strokeWidth="2.2" />;
      })}
      {wheelsY !== null && <>
        <path d={`M162,${ROUTE_Y.pacific + 8} C140,${ROUTE_Y.pacific + 8} 140,${wheelsY + 8} 118,${wheelsY + 8}`} fill="none" stroke={GW.orange} strokeWidth="2" strokeDasharray="5 3" />
      </>}
      {parts.map((pt, i) => {
        const y = rowY(i);
        const isLate = late.includes(pt);
        return (
          <g key={pt}>
            <rect x="6" y={y - 19} width="112" height="38" rx="7" fill={isLate ? "#FFF3C9" : "#fff"} stroke={INK} strokeWidth="1.6" />
            <text x="12" y={y - 5} className="gw-svg-pill">{isLate ? "⏱ " : ""}{PART_NAME[pt]}</text>
            <text x="12" y={y + 15} className="gw-svg-tick">{pt === "wheels" ? "S. America" : REGION_NAME[regions[pt]!]}</text>
          </g>
        );
      })}
      {box("atlantic", 162, 120, "Atlantic sea")}
      {box("pacific", 162, 80, "Pacific sea")}
      {box("rail", 246, 64, "Rail line")}
      {wheelsY !== null && <text x="164" y={ROUTE_Y.pacific + 42} className="gw-svg-tick gw-halo">- - spokes from Asia</text>}
      <path d={`M242,${ROUTE_Y.pacific} H246`} stroke={INK} strokeWidth="2" />
      <path d={`M282,${ROUTE_Y.atlantic} C302,${ROUTE_Y.atlantic} 302,110 318,110 M310,${ROUTE_Y.rail} C314,${ROUTE_Y.rail} 312,118 318,118`} fill="none" stroke={INK} strokeWidth="2" />
      <rect x="318" y="84" width="76" height="60" rx="8" fill={GW.brassLight} stroke={INK} strokeWidth="2" />
      <text x="356" y="106" textAnchor="middle" className="gw-svg-pill">Factory</text>
      <text x="356" y="127" textAnchor="middle" className="gw-svg-tick">{country}</text>
      <text x="356" y="160" textAnchor="middle" className="gw-svg-tick gw-halo">→ shop</text>
    </g>
  );
}

// ---------------------------------------------------------------- the journey (why people move)

/** Old place → the journey → new place: the backdrop for the push / obstacle / pull bins. */
export function JourneyStrip() {
  return (
    <svg className="gw-journey" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
      <rect width="400" height="60" fill={GW.paper} />
      <path d="M0 44 C80 30 120 52 200 40 C280 28 320 50 400 38 V60 H0 Z" fill="#D9E8C6" />
      <path d="M30 40 C120 20 280 56 370 34" fill="none" stroke={GW.woodDeep} strokeWidth="3" strokeDasharray="7 5" />
      <path d="M362 26 L376 34 L362 42" fill="none" stroke={GW.woodDeep} strokeWidth="3" />
    </svg>
  );
}

// ---------------------------------------------------------------- the workshop (background), sticker, objects

export function WorkshopBackground() {
  return (
    <svg className="gw-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="900" fill="#E9E2D0" />
      <rect width="1600" height="640" fill="#DCD3BC" />
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={i * 190 - 40} y="0" width="2" height="640" fill="#CFC5AB" />)}
      {/* wall maps */}
      <g transform="translate(90 90)">
        <rect width="420" height="230" rx="6" fill={GW.paper} {...S} strokeWidth="5" />
        <svg x="14" y="14" width="392" height="202" viewBox={MAP_VIEW} preserveAspectRatio="none"><GridMap id="bgmap" /></svg>
      </g>
      <g transform="translate(1180 80)">
        <circle cx="80" cy="80" r="72" fill="#FFFDF7" {...S} strokeWidth="5" />
        <path d="M80 80 L80 30 M80 80 L118 96" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <circle cx="200" cy="80" r="56" fill="#FFFDF7" {...S} strokeWidth="5" />
        <path d="M200 80 L200 40 M200 80 L170 70" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <circle cx="290" cy="80" r="44" fill="#FFFDF7" {...S} strokeWidth="5" />
        <path d="M290 80 L304 50 M290 80 L310 92" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      </g>
      {/* shelf with rolled maps */}
      <rect x="1120" y="300" width="400" height="18" fill={GW.woodDeep} {...S} strokeWidth="4" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={1140 + i * 70} y={232} width="40" height="68" rx="18" fill={[GW.brassLight, "#E9C9A6", GW.sea, "#E2D3A8", "#F2C6A0"][i]} {...S} strokeWidth="4" />)}
      {/* the workbench */}
      <rect x="0" y="640" width="1600" height="260" fill={GW.wood} />
      <rect x="0" y="640" width="1600" height="22" fill={GW.woodDeep} />
      {/* the big globe on its stand */}
      <g transform="translate(760 420)">
        <GlobeStand r={150} />
        <Globe lon0={-20} lat0={18} r={150} />
      </g>
      <g transform="translate(1340 690) scale(1.2)" opacity="0.9"><CompassRose size={120} /></g>
    </svg>
  );
}

export function GlobeMakerSticker() {
  return (
    <svg className="gw-sticker" viewBox="0 0 200 200" role="img" aria-label="Globe Maker badge: a globe opening into a flat map, with a brass compass rose">
      <circle cx="100" cy="100" r="92" fill="#fff" stroke={INK} strokeWidth="6" />
      <circle cx="100" cy="100" r="78" fill={GW.navy} stroke={INK} strokeWidth="4" />
      <g transform="translate(100 86)"><Globe lon0={20} lat0={20} r={46} /></g>
      <g transform="translate(46 140)">
        {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${9 + i * 18} 0 C${18 + i * 18} 9 ${18 + i * 18} 18 ${9 + i * 18} 27 C${i * 18} 18 ${i * 18} 9 ${9 + i * 18} 0 Z`} fill={i % 2 ? GW.land : GW.sea} stroke={INK} strokeWidth="2.5" />)}
      </g>
    </svg>
  );
}
export function NoBasket() {
  return <span className="gw-nobasket" aria-hidden="true" />;
}
/** Prompt icons per inner game (objectKind), drawn for a small square. */
export function GwObject({ kind }: { kind: string }) {
  switch (kind) {
    case "zone": return (
      // a plain clock face (the full 24-hour dial's numerals were 3 px at icon size, QA 18)
      <svg viewBox="0 0 64 64" className="gw-icon" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="#FFFDF7" stroke={INK} strokeWidth="4" />
        <path d="M32 9 V15 M55 32 H49 M32 55 V49 M9 32 H15" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M32 32 L32 18 M32 32 L42 38" stroke={GW.navy} strokeWidth="4" strokeLinecap="round" />
        <circle cx="32" cy="32" r="3" fill={INK} />
      </svg>
    );
    case "peel": return (
      <svg viewBox="0 0 64 64" className="gw-icon" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <path key={i} d={`M${11 + i * 14} 6 C${19 + i * 14} 22 ${19 + i * 14} 42 ${11 + i * 14} 58 C${3 + i * 14} 42 ${3 + i * 14} 22 ${11 + i * 14} 6 Z`} fill={i % 2 ? GW.land : GW.sea} stroke={INK} strokeWidth="3" />)}
        <path d="M2 32 H62" stroke={GW.red} strokeWidth="3" />
      </svg>
    );
    case "move": return (
      <svg viewBox="0 0 64 64" className="gw-icon" aria-hidden="true">
        <rect x="4" y="30" width="16" height="16" fill={GW.land} stroke={INK} strokeWidth="3" /><path d="M2 32 L12 22 L22 32" fill={GW.red} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <rect x="44" y="30" width="16" height="16" fill={GW.land} stroke={INK} strokeWidth="3" /><path d="M42 32 L52 22 L62 32" fill={GW.blue} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M18 54 C28 60 38 60 46 54" fill="none" stroke={GW.woodDeep} strokeWidth="3" strokeDasharray="4 3" /><path d="M42 50 L47 54 L42 58" fill="none" stroke={GW.woodDeep} strokeWidth="3" />
      </svg>
    );
    case "trade": return <svg viewBox="0 0 64 64" className="gw-icon" aria-hidden="true"><circle cx="18" cy="44" r="12" fill="none" stroke={INK} strokeWidth="4" /><circle cx="46" cy="44" r="12" fill="none" stroke={INK} strokeWidth="4" /><path d="M18 44 L28 24 H42 L46 44 M28 24 L24 16" fill="none" stroke={GW.red} strokeWidth="4" strokeLinejoin="round" /></svg>;
    case "desk": case "dive":
    default: return <svg viewBox="-60 -60 120 120" className="gw-icon" aria-hidden="true"><Globe lon0={0} lat0={20} r={54} /></svg>;
  }
}
export const cityShown = (c: City) => `${Math.abs(shownLat(c))}°${shownLat(c) > 0 ? "N" : "S"}, ${Math.abs(shownLon(c))}°${shownLon(c) > 0 ? "E" : "W"}`;
export { MERC };
