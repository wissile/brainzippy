import { CityPin, GridLabels, GridMap } from "../art";
import { city } from "../data";
import { MAP, MAP_H, mx, my } from "../logic";
import { MapFrame } from "./shared";

/**
 * The gridded world map with supplier / pen-pal pins as real buttons (tap, drop target, keyboard). Pins carry letters
 * only (lettered west to east), so a pin never tells which crate or letter belongs to it. Pin buttons are kept fully
 * inside the map at the edges (the dot itself stays on its city).
 */
export interface PinSpec { id: string; letter: string; label: string; state: "" | "is-ready" | "is-filled" | "is-ok" | "is-model"; tags: string[] }
export function PinMap({ pins, onPin, disabled, label, extra, home }: {
  pins: readonly PinSpec[]; onPin: (id: string) => void; disabled: (id: string) => boolean; label: string; extra?: React.ReactNode; home?: { cityId: string; text: string } | null;
}) {
  const W = MAP.w, H = MAP_H;
  // grid labels a pin button would cover are left out (QA 12: "120°E" and "60°W" sat under pins). A pin button is 44 px,
  // up to ~26 viewBox units from its city on the smallest maps; a label runs ~45 units right of its line.
  const at = pins.map((pn) => { const c = city(pn.id.slice(4)); return { x: mx(c.lon), y: my(c.lat) }; });
  const PIN = 27;
  const lons = [-120, -60, 0, 60, 120].filter((lo) => !at.some((q) => q.x + PIN > mx(lo) && q.x - PIN < mx(lo) + 48 && q.y + PIN > H - 20));
  const lats = [60, 30, 0, -30].filter((la) => !at.some((q) => q.x - PIN < (la === 0 ? 84 : 44) && Math.abs(q.y - (my(la) - 8)) < PIN + 8));
  return (
    <MapFrame w={W} h={H} label={label} svg={<>
      <GridMap id="pins" />
      {home && <CityPin c={city(home.cityId)} label={home.text} tone="brass" big />}
      {pins.map((pn) => {
        const c = city(pn.id.slice(4));
        return <circle key={pn.id} cx={mx(c.lon)} cy={my(c.lat)} r="2.6" fill="#22384F" aria-hidden="true" />;
      })}
      <GridLabels lats={lats} lons={lons} />
      {extra}
    </>}>
      {pins.map((pn) => {
        const c = city(pn.id.slice(4));
        const off = disabled(pn.id);
        return (
          <button
            key={pn.id}
            type="button"
            className={`gw-pinbtn ${pn.state}`}
            data-testid="gw-pin"
            data-value={pn.id}
            data-drop={pn.id}
            style={{ left: `clamp(28px, ${(mx(c.lon) / W) * 100}%, calc(100% - 28px))`, top: `clamp(28px, ${(my(c.lat) / H) * 100}%, calc(100% - 28px))` }}
            aria-label={pn.label}
            aria-disabled={off} tabIndex={off ? -1 : undefined}
            onClick={() => !off && onPin(pn.id)}
          >
            <span className="gw-pin-letter" aria-hidden="true">{pn.letter}</span>
            {pn.tags.length > 0 && <span className="gw-pin-tags" aria-hidden="true">{pn.tags.join(" ")}</span>}
          </button>
        );
      })}
    </MapFrame>
  );
}
