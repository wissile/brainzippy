import type { Decor } from "./data";

/**
 * Friendly sea life and a compass rose for the open water of the ocean map (D-052): original flat drawings with the
 * BrainZippy ink line, placed by `seaDecor` where they never cover an island, a plaque or a route. Decorative only
 * (aria-hidden, no pointer events). The whale's spout and the fish bob gently; reduced motion: still.
 * Each creature is its own small SVG in an HTML wrapper, and only the wrappers move (transform/opacity): a moving
 * element inside the big route SVG would repaint the whole zoomed ocean every frame.
 */
const INK = "#2B2140";

function Compass() {
  return (
    <g className="sea-compass">
      <circle r="44" fill="#fff" opacity="0.55" stroke={INK} strokeWidth="3" />
      <circle r="34" fill="none" stroke={INK} strokeWidth="1.5" opacity="0.4" />
      <path d="M0 -40 L9 0 L0 40 L-9 0Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M0 -40 L9 0 L-9 0Z" fill="#E5484D" />
      <path d="M-40 0 L0 -7 L40 0 L0 7Z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" opacity="0.9" />
      <circle r="5" fill="#FFD43B" stroke={INK} strokeWidth="2" />
      <text y="-48" textAnchor="middle" fontFamily="Baloo 2, Nunito, sans-serif" fontWeight="800" fontSize="14" fill={INK}>N</text>
    </g>
  );
}

const SPOUT = <path d="M6 -30 Q2 -44 -8 -46 M6 -30 Q8 -46 18 -48 M6 -30 L6 -48" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />;

function Whale() {
  return (
    <g>
      <path d="M-44 4 Q-40 -26 0 -26 Q36 -26 40 2 Q44 18 20 20 L-26 20 Q-46 18 -44 4Z" fill="#6C8FD6" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M-40 10 Q-10 22 36 10 Q30 20 18 20 L-26 20 Q-40 18 -40 10Z" fill="#DCE6FA" />
      <path d="M38 0 Q50 -10 54 -20 Q56 -6 48 2 Q56 8 56 18 Q46 10 38 8Z" fill="#6C8FD6" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="-26" cy="-6" r="3.2" fill={INK} />
      <path d="M-34 4 Q-28 8 -22 4" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M-46 26 q8 -6 16 0 t16 0 M10 28 q8 -6 16 0" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
    </g>
  );
}

function Fish({ c = "#FF9F43" }: { c?: string }) {
  return (
    <g>
      <g transform="translate(-12 -6)">
        <path d="M-16 0 Q-6 -10 8 0 Q-6 10 -16 0Z M8 0 L18 -8 L16 0 L18 8Z" fill={c} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="-9" cy="-1.5" r="1.8" fill={INK} />
      </g>
      <g transform="translate(14 8) scale(0.75)">
        <path d="M-16 0 Q-6 -10 8 0 Q-6 10 -16 0Z M8 0 L18 -8 L16 0 L18 8Z" fill="#FFD43B" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="-9" cy="-1.5" r="2" fill={INK} />
      </g>
    </g>
  );
}

function Turtle() {
  return (
    <g>
      <ellipse cx="-14" cy="12" rx="8" ry="4.5" fill="#7CCB7C" stroke={INK} strokeWidth="2" />
      <ellipse cx="14" cy="12" rx="8" ry="4.5" fill="#7CCB7C" stroke={INK} strokeWidth="2" />
      <ellipse cx="-16" cy="-10" rx="8" ry="4.5" fill="#7CCB7C" stroke={INK} strokeWidth="2" transform="rotate(-25 -16 -10)" />
      <ellipse cx="16" cy="-10" rx="8" ry="4.5" fill="#7CCB7C" stroke={INK} strokeWidth="2" transform="rotate(25 16 -10)" />
      <ellipse rx="18" ry="14" fill="#5FAE5F" stroke={INK} strokeWidth="2.6" />
      <path d="M-9 -6 L0 -10 L9 -6 L9 5 L0 9 L-9 5Z" fill="#3F8F4F" />
      <circle cy="-19" r="6" fill="#7CCB7C" stroke={INK} strokeWidth="2.4" />
    </g>
  );
}

function Cloud() {
  return (
    <g opacity="0.92">
      <ellipse cx="0" cy="8" rx="44" ry="16" fill="#fff" />
      <circle cx="-16" cy="-2" r="16" fill="#fff" />
      <circle cx="10" cy="-8" r="20" fill="#fff" />
    </g>
  );
}

const ART: Record<Decor["kind"], { node: () => React.ReactNode; base: number }> = {
  compass: { node: () => <Compass />, base: 108 },
  whale: { node: () => <Whale />, base: 112 },
  fish: { node: () => <Fish />, base: 60 },
  turtle: { node: () => <Turtle />, base: 56 },
  cloud: { node: () => <Cloud />, base: 96 },
};

const MOVES: Partial<Record<Decor["kind"], string>> = { fish: "sea-fish", turtle: "sea-fish" };

export function SeaLife({ decor }: { decor: readonly Decor[] }) {
  return (
    <div className="sea-life" data-testid="sea-life" aria-hidden="true">
      {decor.map((d, i) => {
        const a = ART[d.kind];
        const box = `${-a.base / 2} ${-a.base / 2} ${a.base} ${a.base}`;
        return (
          <span key={`${d.kind}-${i}`} className={`sea-item sea-${d.kind}-wrap ${MOVES[d.kind] ?? ""}`} data-kind={d.kind} style={{ left: d.x - d.size / 2, top: d.y - d.size / 2, width: d.size, height: d.size }}>
            <svg viewBox={box} width={d.size} height={d.size}>{a.node()}</svg>
            {d.kind === "whale" && (
              <span className="sea-spout">
                <svg viewBox={box} width={d.size} height={d.size}>{SPOUT}</svg>
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
