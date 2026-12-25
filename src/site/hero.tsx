/**
 * The landing page's hero: Monster Island at sea with the Critter Crew, the journey islands on the horizon and the
 * monster's boat. Original art in the Critter Crew style (flat islands like the app's ocean map, ink-outlined
 * characters). All motion is CSS (site.css, "hero" block) with a still reduced-motion path; client.js adds the
 * tap toy (critters jump, sparkles) and a small pointer parallax. Islands and scenery are decorative (aria-hidden);
 * the crew are real buttons ("Make Bobbo jump") so the toy works by keyboard and screen reader too.
 */
import type { CSSProperties, ReactNode } from "react";
import { Bobbo } from "../characters/Bobbo";
import { Gloop, Hoot, Puff, Rumble, Zuzu } from "../characters/Crew";
import { Monster, type MonsterConfig } from "../characters/Monster";
import type { IsleArt } from "./journeys";

const INK = "#2B2140";

/* ---------- islands (viewBox 200 × 130, flat style, no outlines: same family as src/paths/islands/art) ---------- */

const Base = () => (
  <>
    <ellipse cx="100" cy="88" rx="98" ry="36" fill="#C8EEFF" opacity=".75" />
    <path d="M16 84 C16 60 58 52 100 52 C146 52 186 60 186 82 C186 106 146 116 100 116 C56 116 16 108 16 84 Z" fill="#F7DFA0" />
    <path d="M28 78 C28 62 62 57 100 57 C140 57 174 63 174 78 C174 96 138 102 100 102 C62 102 28 96 28 78 Z" fill="#9BDB6F" />
    <path d="M40 92 C70 102 132 102 162 92" fill="none" stroke="#86C95C" strokeWidth="4" strokeLinecap="round" />
  </>
);
const Tree = ({ x, y, r = 11, c = "#4FB25A" }: { x: number; y: number; r?: number; c?: string }) => (
  <g>
    <rect x={x - 2.5} y={y - 2} width="5" height="12" rx="2" fill="#8A5A3B" />
    <circle cx={x} cy={y - r * 0.6} r={r} fill={c} />
    <circle cx={x - r * 0.35} cy={y - r * 0.95} r={r * 0.3} fill="#fff" opacity=".22" />
  </g>
);
const Sign = ({ x, y, t }: { x: number; y: number; t: string }) => (
  <g>
    <rect x={x - 1.5} y={y} width="3" height="16" fill="#8A5A3B" />
    <rect x={x - 9} y={y - 15} width="18" height="17" rx="3" fill="#fff" stroke={INK} strokeWidth="2" />
    <text x={x} y={y - 2} textAnchor="middle" fontFamily="'Baloo 2', sans-serif" fontWeight="800" fontSize="15" fill={INK}>{t}</text>
  </g>
);
const Block = ({ x, y, c }: { x: number; y: number; c: string }) => <rect x={x} y={y} width="11" height="11" rx="2" fill={c} stroke={INK} strokeWidth="1.6" />;

const ISLE_DETAIL: Record<IsleArt, ReactNode> = {
  woods: (
    <>
      <Tree x={46} y={78} /><Tree x={66} y={66} r={12} c="#5CC064" /><Tree x={150} y={70} r={12} /><Tree x={160} y={86} r={10} c="#5CC064" />
      <Tree x={118} y={64} r={10} c="#43A34E" /><Tree x={58} y={92} r={9} c="#43A34E" />
      <path d="M84 70 L92 54 L100 70 Z" fill="#3E9A48" />
      <Sign x={92} y={80} t="A" /><Sign x={134} y={86} t="b" />
    </>
  ),
  hill: (
    <>
      <path d="M38 84 Q62 44 86 84 Z" fill="#8ED46A" /><path d="M116 84 Q144 48 172 84 Z" fill="#8ED46A" />
      <path d="M62 86 Q100 14 138 86 Z" fill="#78C858" />
      <path d="M76 66 Q100 58 124 66" fill="none" stroke="#9BDB6F" strokeWidth="3" strokeLinecap="round" />
      <g className="isle-flag"><path d="M100 30 V10" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /><path d="M101 10 L116 15 L101 20 Z" fill="#FF9F43" /></g>
      <Block x={44} y={86} c="#FF9F43" /><Block x={56} y={86} c="#FFD43B" /><Block x={50} y={75} c="#2EC4B6" />
      <Block x={142} y={88} c="#FFD43B" /><Block x={154} y={88} c="#FF9F43" />
    </>
  ),
  sky: (
    <>
      <g transform="rotate(-6 100 82)">
        <rect x="42" y="74" width="112" height="15" rx="4" fill="#8F8AA6" />
        <path d="M52 81.5 H64 M76 81.5 H88 M100 81.5 H112 M124 81.5 H136" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <rect x="150" y="46" width="11" height="34" rx="2" fill="#fff" stroke={INK} strokeWidth="2" />
      <rect x="144" y="34" width="23" height="14" rx="4" fill="#4D96FF" stroke={INK} strokeWidth="2" />
      <path d="M40 92 V64" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <g className="isle-sock"><path d="M41 64 L60 68 L60 76 L41 74 Z" fill="#E5484D" /><path d="M48 65.5 V75 M54 66.8 V75.6" stroke="#fff" strokeWidth="3" /></g>
      <g className="isle-plane">
        <path d="M78 26 Q100 20 122 26 Q100 32 78 26 Z" fill="#fff" stroke={INK} strokeWidth="2" />
        <path d="M96 24 L90 12 L98 12 L106 24 Z M96 28 L90 40 L98 40 L106 28 Z" fill="#FFD43B" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M80 26 L74 18 L80 18 L86 24 Z" fill="#E5484D" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
    </>
  ),
  fizz: (
    <>
      <path d="M70 84 L92 28 L110 28 L134 84 Z" fill="#A9785A" />
      <path d="M92 28 L110 28 L104 44 Q100 48 96 44 Z" fill="#FF8FB1" />
      <path d="M84 50 L78 66 M118 52 L124 68" stroke="#8E6346" strokeWidth="3" strokeLinecap="round" />
      <g className="isle-bubbles">
        <circle className="bub b1" cx="100" cy="22" r="5" fill="#FF8FB1" stroke={INK} strokeWidth="1.5" />
        <circle className="bub b2" cx="92" cy="14" r="4" fill="#2EC4B6" stroke={INK} strokeWidth="1.5" />
        <circle className="bub b3" cx="108" cy="10" r="3.5" fill="#8E6CEF" stroke={INK} strokeWidth="1.5" />
      </g>
      <path d="M46 88 L52 72 L58 88 Z M56 90 L60 80 L64 90 Z" fill="#B49CFF" />
      <path d="M150 90 L156 74 L162 90 Z" fill="#B49CFF" />
      <ellipse cx="148" cy="72" rx="12" ry="6" fill="#B9A58F" />
      <Tree x={40} y={76} r={8} />
    </>
  ),
  code: (
    <>
      {[48, 74, 120, 146].map((x) => (
        <g key={x}>
          <rect x={x - 11} y="66" width="22" height="28" rx="5" fill="#6DBE4B" />
          <path d={`M${x - 6} 73 H${x + 6} M${x - 6} 80 H${x + 6} M${x - 6} 87 H${x + 6}`} stroke="#A6E07F" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <path d="M97 92 V62" stroke="#8A5A3B" strokeWidth="3" />
      <rect x="84" y="40" width="26" height="24" rx="5" fill="#FFD43B" stroke={INK} strokeWidth="2.2" />
      <path d="M93 46 L88 52 L93 58 M101 46 L106 52 L101 58" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="160" cy="62" r="4" fill="#FF8FB1" /><circle cx="38" cy="60" r="4" fill="#FFD43B" />
    </>
  ),
  shore: (
    <>
      <path d="M150 88 Q146 64 156 46" fill="none" stroke="#8A5A3B" strokeWidth="5" strokeLinecap="round" />
      <path d="M156 46 Q140 38 130 46 M156 46 Q170 34 182 42 M156 46 Q150 30 160 24 M156 46 Q172 50 176 60" fill="none" stroke="#4FB25A" strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="62" cy="84" rx="14" ry="8" fill="#B9A58F" /><ellipse cx="80" cy="90" rx="8" ry="5" fill="#CDBBA5" />
      {/* live since D-055: a rock pool, a sea turtle and a shell instead of the fog */}
      <ellipse cx="96" cy="78" rx="26" ry="10" fill="#5FB8E6" stroke="#2B2140" strokeWidth="3" />
      <ellipse cx="90" cy="76" rx="7" ry="2.5" fill="#BFE8FA" />
      <g stroke="#2B2140" strokeWidth="3" strokeLinejoin="round">
        <ellipse cx="122" cy="70" rx="7" ry="4" fill="#7CC36A" />
        <ellipse cx="108" cy="64" rx="15" ry="11" fill="#3E9A5A" />
        <path d="M100 60 L108 56 L116 60 M100 68 L108 72 L116 68" fill="none" strokeWidth="2.5" />
      </g>
      <path d="M50 70 q8 -12 16 0 z" fill="#F7A9A0" stroke="#2B2140" strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  port: (
    <>
      {/* live since D-056: Postcard Port's wooden pier, a little boat, a signpost and Yonder's balloon */}
      <path d="M120 96 H176" stroke="#8A5A3B" strokeWidth="6" strokeLinecap="round" />
      <path d="M130 96 V108 M150 96 V108 M170 96 V108" stroke="#6B4024" strokeWidth="4" strokeLinecap="round" />
      <path d="M150 112 L182 112 L176 122 Q166 125 156 122 Z" fill="#E5484D" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M58 92 V64" stroke="#8A5A3B" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M44 66 H70 L76 71 L70 76 H44 Z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M72 80 H46 L40 85 L46 90 H72 Z" fill="#FFD43B" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <Tree x={92} y={80} r={10} c="#5CC064" />
      <g className="isle-plane">
        <path d="M126 18 C110 18 104 32 110 42 L120 54 H132 L142 42 C148 32 142 18 126 18 Z" fill="#A8714A" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M126 18 C120 26 120 44 126 54 M126 18 C132 26 132 44 126 54" fill="none" stroke="#F5EAE2" strokeWidth="2" />
        <path d="M121 54 L122 60 M131 54 L130 60" stroke={INK} strokeWidth="1.6" />
        <rect x="119" y="60" width="14" height="9" rx="2" fill="#8A5A3B" stroke={INK} strokeWidth="1.8" />
      </g>
    </>
  ),
  yard: (
    <>
      {/* live since D-057: Build Yard's block tower (wide at the bottom), a crane lifting a block, and a gear */}
      <rect x="40" y="76" width="36" height="16" rx="3" fill="#E5484D" stroke={INK} strokeWidth="2.2" />
      <rect x="45" y="62" width="26" height="14" rx="3" fill="#FFD43B" stroke={INK} strokeWidth="2.2" />
      <rect x="51" y="50" width="14" height="12" rx="3" fill="#4D96FF" stroke={INK} strokeWidth="2.2" />
      <path d="M128 92 V34 H136 V92 Z" fill="#F08C2E" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M128 46 L136 56 M136 56 L128 66 M128 66 L136 76 M136 76 L128 86" stroke={INK} strokeWidth="1.5" />
      <path d="M120 34 H176 V40 H120 Z" fill="#F08C2E" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect x="138" y="42" width="12" height="10" rx="2" fill="#BFE8FA" stroke={INK} strokeWidth="1.8" />
      <rect x="114" y="34" width="8" height="10" rx="1.5" fill="#8A5A3B" stroke={INK} strokeWidth="1.6" />
      <path d="M168 40 V58" stroke={INK} strokeWidth="1.6" />
      <rect x="160" y="58" width="16" height="13" rx="2.5" fill="#5CC064" stroke={INK} strokeWidth="2" />
      <rect x="122" y="90" width="20" height="5" rx="2" fill="#8A5A3B" />
      <g transform="translate(98 80)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="-3.5" y="-15" width="7" height="7" rx="1.5" fill="#B9A58F" stroke={INK} strokeWidth="1.8" transform={`rotate(${a})`} />)}
        <circle r="11" fill="#B9A58F" stroke={INK} strokeWidth="2.2" />
        <circle r="3.5" fill="#fff" stroke={INK} strokeWidth="1.8" />
      </g>
    </>
  ),
  market: (
    <>
      {/* live since D-058: Market Square's striped stall, a saving jar with a play coin going in, and an orchard tree */}
      <path d="M38 92 V58 M92 92 V58" stroke="#8A5A3B" strokeWidth="4" strokeLinecap="round" />
      <rect x="40" y="74" width="50" height="18" rx="3" fill="#C98B5A" stroke={INK} strokeWidth="2.2" />
      <circle cx="54" cy="70" r="5" fill="#E5484D" stroke={INK} strokeWidth="1.8" />
      <circle cx="66" cy="70" r="5" fill="#FFD43B" stroke={INK} strokeWidth="1.8" />
      <circle cx="78" cy="70" r="5" fill="#5CC064" stroke={INK} strokeWidth="1.8" />
      <path d="M32 58 L36 44 H94 L98 58 Z" fill="#fff" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M46 44 L44 58 H56 L57 44 Z M68 44 L69 58 H81 L79 44 Z" fill="#E9A93B" />
      <path d="M32 58 L36 44 H94 L98 58 Z" fill="none" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M118 64 H142 V90 Q142 94 138 94 H122 Q118 94 118 90 Z" fill="#BFE8FA" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="116" y="58" width="28" height="7" rx="2" fill="#8A5A3B" stroke={INK} strokeWidth="2" />
      <path d="M124 61.5 H136" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="130" cy="88" rx="8" ry="3" fill="#E9A93B" stroke={INK} strokeWidth="1.6" />
      <ellipse cx="128" cy="83" rx="8" ry="3" fill="#E9A93B" stroke={INK} strokeWidth="1.6" />
      <circle cx="130" cy="47" r="7" fill="#E9A93B" stroke={INK} strokeWidth="2" />
      <circle cx="130" cy="47" r="3" fill="none" stroke="#FCF1DC" strokeWidth="1.6" />
      <path d="M130 30 V36 M124 32 L126 37 M136 32 L134 37" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      <Tree x={164} y={76} r={11} c="#5CC064" />
      <circle cx="160" cy="72" r="2.6" fill="#E5484D" /><circle cx="169" cy="76" r="2.6" fill="#E5484D" />
    </>
  ),
  generic: (
    <>
      <Tree x={60} y={74} /><Tree x={140} y={72} r={12} /><Tree x={110} y={86} r={9} c="#5CC064" />
    </>
  ),
};

export function Isle({ art, className = "" }: { art: IsleArt; className?: string }) {
  return (
    <svg className={`isle-art ${className}`} viewBox="0 0 200 130" width="200" height="130" aria-hidden="true" focusable="false">
      <Base />
      {ISLE_DETAIL[art]}
    </svg>
  );
}

/* ---------- scenery ---------- */

const Cloud = ({ className }: { className: string }) => (
  <svg className={`cloud ${className}`} viewBox="0 0 120 56" width="120" height="56" aria-hidden="true" focusable="false">
    <path d="M18 48 C4 48 4 30 18 30 C18 16 38 10 48 22 C54 6 82 6 86 24 C102 20 114 34 104 48 Z" fill="#fff" />
    <path d="M22 48 H102" stroke="#DDF1FF" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

const Sun = () => (
  <svg className="sun" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true" focusable="false">
    <g className="sun-rays" stroke="#FFE27A" strokeWidth="7" strokeLinecap="round">
      {Array.from({ length: 10 }, (_, i) => <path key={i} d="M60 10 V22" transform={`rotate(${i * 36} 60 60)`} />)}
    </g>
    <circle cx="60" cy="60" r="28" fill="#FFD43B" />
    <circle cx="50" cy="50" r="8" fill="#fff" opacity=".35" />
  </svg>
);

const BOAT_MONSTER: MonsterConfig = { body: "bean", color: "yellow", eyes: "two", mouth: "laugh", arms: "wave", top: "ears" };
export function MonsterBoat() {
  return (
    <span className="mboat" aria-hidden="true">
      <span className="mboat-rock">
        <svg className="mboat-sail" viewBox="0 0 120 100" width="120" height="100" focusable="false">
          <path d="M78 6 V66" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M82 10 L82 60 L114 58 Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M78 6 L95 11 L78 16 Z" fill="#FF8FB1" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <span className="mboat-monster"><Monster config={BOAT_MONSTER} size="100%" label="" /></span>
        <svg className="mboat-hull" viewBox="0 0 120 100" width="120" height="100" focusable="false">
          <path d="M6 62 L114 62 L101 86 Q60 97 19 86 Z" fill="#4D96FF" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M14 72 L106 72" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
          <circle cx="34" cy="80" r="3" fill="#fff" /><circle cx="60" cy="82" r="3" fill="#fff" /><circle cx="86" cy="80" r="3" fill="#fff" />
        </svg>
      </span>
      <svg className="mboat-wake" viewBox="0 0 120 20" width="120" height="20" focusable="false">
        <path d="M4 10 q8 -7 16 0 M100 10 q8 -7 16 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** Monster Island (home): the crew stand on it. viewBox 680 × 200. */
const HomeIsle = () => (
  <svg className="home-isle" viewBox="0 0 680 200" width="680" height="200" aria-hidden="true" focusable="false">
    <ellipse cx="340" cy="132" rx="336" ry="62" fill="#C8EEFF" opacity=".8" />
    <path d="M30 120 C30 70 170 48 340 48 C520 48 650 70 650 118 C650 166 520 186 340 186 C160 186 30 168 30 120 Z" fill="#F7DFA0" />
    <path d="M58 108 C58 72 184 58 340 58 C500 58 622 74 622 106 C622 146 500 160 340 160 C180 160 58 146 58 108 Z" fill="#9BDB6F" />
    <path d="M100 136 C200 156 480 156 580 136" fill="none" stroke="#86C95C" strokeWidth="6" strokeLinecap="round" />
    <path d="M150 168 q14 -8 28 0 M470 172 q14 -8 28 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".7" />
    <circle cx="120" cy="100" r="5" fill="#FF8FB1" /><circle cx="134" cy="112" r="4" fill="#FFD43B" /><circle cx="560" cy="96" r="5" fill="#FFD43B" /><circle cx="574" cy="108" r="4" fill="#FF8FB1" />
  </svg>
);

const Palm = () => (
  <svg className="home-palm" viewBox="0 0 120 170" width="120" height="170" aria-hidden="true" focusable="false">
    <path d="M60 168 Q52 110 70 56" fill="none" stroke="#8A5A3B" strokeWidth="9" strokeLinecap="round" />
    <path d="M60 168 Q52 110 70 56" fill="none" stroke="#A8714A" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
    <g className="palm-leaves" fill="none" stroke="#4FB25A" strokeWidth="11" strokeLinecap="round">
      <path d="M70 56 Q44 40 18 56" /><path d="M70 56 Q96 34 116 50" /><path d="M70 56 Q62 26 78 8" /><path d="M70 56 Q100 62 106 84" /><path d="M70 56 Q40 64 34 88" />
    </g>
    <circle cx="66" cy="62" r="6" fill="#8A5A3B" /><circle cx="76" cy="62" r="6" fill="#8A5A3B" />
  </svg>
);

const House = () => (
  <svg className="home-house" viewBox="0 0 100 100" width="100" height="100" aria-hidden="true" focusable="false">
    <rect x="18" y="44" width="64" height="50" rx="6" fill="#FFF6DA" stroke={INK} strokeWidth="4" />
    <path d="M8 50 L50 12 L92 50 Z" fill="#8E6CEF" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    <rect x="40" y="62" width="20" height="32" rx="8" fill="#A8714A" stroke={INK} strokeWidth="3.5" />
    <circle cx="50" cy="34" r="6" fill="#FFD43B" stroke={INK} strokeWidth="3" />
  </svg>
);

/* ---------- the crew (tap toy) ---------- */

const CREW = [
  { id: "zuzu", name: "Zuzu", art: <Zuzu size="100%" /> },
  { id: "hoot", name: "Hoot", art: <Hoot size="100%" /> },
  { id: "bobbo", name: "Bobbo", art: <Bobbo state="idle" size="100%" /> },
  { id: "rumble", name: "Rumble", art: <Rumble size="100%" /> },
  { id: "gloop", name: "Gloop", art: <Gloop size="100%" /> },
  { id: "puff", name: "Puff", art: <Puff size="100%" /> },
] as const;

export function CrewStage() {
  return (
    <div className="stage" data-stage="">
      <Palm />
      <House />
      <HomeIsle />
      {CREW.map((c) => (
        <button key={c.id} type="button" className={`crew crew-${c.id}`} data-critter={c.id} aria-label={`Make ${c.name} jump`}>
          <span className="crew-hop">
            <span className="crew-bob">{c.art}</span>
          </span>
        </button>
      ))}
      <p className="crew-say" data-say="" aria-live="polite">Let's play!</p>
    </div>
  );
}

/** Sky, clouds and sun behind the hero copy; the sea band with the journey islands and the boat sits below. */
export function HeroSky() {
  return (
    <div className="hero-sky" aria-hidden="true">
      <Sun />
      <span className="drift d1"><Cloud className="c1" /></span>
      <span className="drift d2"><Cloud className="c2" /></span>
      <span className="drift d3"><Cloud className="c3" /></span>
    </div>
  );
}

/** The sea band. Each live journey island links to its card below ("Number Hill journey"); the fog island is decoration. */
export function HeroSea({ isles }: { isles: readonly { art: IsleArt; name: string; href?: string }[] }) {
  return (
    <div className="hero-sea">
      <span className="wave w1" aria-hidden="true" />
      <span className="wave w2" aria-hidden="true" />
      <span className="wave w3" aria-hidden="true" />
      {/* Columns are fixed from the server-known count, so the first islands don't move when the rest of the
          HTML streams in (layout shift). */}
      <ul className="isles" style={{ "--n": isles.length, "--n5": Math.min(isles.length, 5), "--n3": Math.min(isles.length, 3) } as CSSProperties}>
        {isles.map((i, n) => (
          <li key={i.name} className={`isle isle-${n + 1}${i.href ? "" : " isle-soon"}`} aria-hidden={i.href ? undefined : "true"}>
            {i.href ? (
              <a className="isle-link" href={i.href} aria-label={`${i.name} journey`}>
                <Isle art={i.art} />
                <span className="isle-name">{i.name}</span>
              </a>
            ) : (
              <>
                <Isle art={i.art} />
                <span className="isle-name">{i.name}</span>
              </>
            )}
          </li>
        ))}
      </ul>
      <MonsterBoat />
    </div>
  );
}

/* ---------- small icons for the grown-up sections (24 × 24 grid, ink outline) ---------- */

const ICONS: Record<string, ReactNode> = {
  noads: <><rect x="3" y="6" width="18" height="12" rx="3" fill="#FFD43B" /><path d="M4 20 L20 4" /></>,
  guest: <><circle cx="12" cy="8" r="4" fill="#8FD3FF" /><path d="M4 21 C4 15 20 15 20 21 Z" fill="#8FD3FF" /></>,
  device: <><rect x="5" y="2.5" width="14" height="19" rx="3" fill="#FFF6DA" /><path d="M12 15.5 C9 13.5 8 12 8 10.6 C8 9.2 9.2 8.3 10.3 8.3 C11.1 8.3 11.7 8.8 12 9.4 C12.3 8.8 12.9 8.3 13.7 8.3 C14.8 8.3 16 9.2 16 10.6 C16 12 15 13.5 12 15.5 Z" fill="#FF8FB1" /></>,
  voice: <><path d="M4 9 H8 L13 5 V19 L8 15 H4 Z" fill="#6BCB77" /><path d="M16 9 Q18 12 16 15 M18.5 6.5 Q22 12 18.5 17.5" fill="none" /></>,
  hands: <><rect x="3" y="7" width="18" height="11" rx="3" fill="#FFF6DA" /><path d="M7 11 H8 M11 11 H13 M16 11 H17 M8 14.5 H16" /></>,
  hint: <><path d="M12 3 C7.5 3 5.5 6.5 5.5 9.2 C5.5 12 7.5 13.5 8.5 15 V17 H15.5 V15 C16.5 13.5 18.5 12 18.5 9.2 C18.5 6.5 16.5 3 12 3 Z" fill="#FFD43B" /><path d="M9.5 20.5 H14.5" /></>,
  nochat: <><path d="M4 5 H20 V15 H11 L6 19 V15 H4 Z" fill="#8FD3FF" /><path d="M4 20 L20 4" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="3" fill="#B49CFF" /><path d="M8 10 V7.5 C8 3.5 16 3.5 16 7.5 V10" fill="none" /></>,
  star: <path d="M12 3 L14.6 8.6 L20.6 9.3 L16.1 13.4 L17.4 19.4 L12 16.3 L6.6 19.4 L7.9 13.4 L3.4 9.3 L9.4 8.6 Z" fill="#FFD43B" />,
  book: <><path d="M3 5 C6 4 9 4 12 6 C15 4 18 4 21 5 V19 C18 18 15 18 12 20 C9 18 6 18 3 19 Z" fill="#FFF6DA" /><path d="M12 6 V20" /></>,
  hand: <path d="M9 12 V5 C9 3.8 11 3.8 11 5 V11 V4 C11 2.8 13 2.8 13 4 V11 V5 C13 3.8 15 3.8 15 5 V12 V8 C15 6.8 17 6.8 17 8 V14 C17 18 15 21 11.5 21 C9 21 7.5 19.8 6.4 18 L4.3 14.4 C3.7 13.3 5.1 12.4 6 13.2 L9 16 Z" fill="#FFD199" />,
  chat: <><path d="M4 5 H20 V15 H11 L6 19 V15 H4 Z" fill="#fff" /><path d="M8 10 H16" /></>,
};
export type IconId = keyof typeof ICONS;

export function Icon({ id }: { id: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="40" height="40" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {ICONS[id]}
    </svg>
  );
}
