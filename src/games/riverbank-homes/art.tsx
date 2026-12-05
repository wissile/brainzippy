import { INK } from "../../characters/palette";
import { animalOf, foodOf, homeOf, kindOf, needOf, type Animal, type Family, type Food, type Home, type Need, type Scene, type Time } from "./generator";

/**
 * Original art for Ripple's Riverbank Homes. Critter Crew style: ink outlines, flat bright fills, soft white highlights.
 * One temperate riverbank: a duck, frog, rabbit, honeybee, barn owl, bat, red fox, beetle, butterfly, dragonfly,
 * trout, hedgehog and kingfisher, and their young. No prey is ever drawn (the fox's snacks are berries and a beetle), no hurt animals, and no
 * text in the art except the sticker rim. Pictures never carry a label that gives an answer away.
 */
export const RH = {
  sky: "#CFEFFF",
  skyLow: "#EAF8FF",
  hill: "#A8DC8C",
  hillDeep: "#7FC36A",
  grass: "#8FCB6A",
  grassDeep: "#5FA548",
  water: "#7CC8F0",
  waterDeep: "#4FA9DA",
  mud: "#B98B5E",
  bark: "#9C6B43",
  barkDeep: "#6E4A2C",
  reed: "#5E9E4A",
} as const;
const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const Eye = ({ x, y, r = 3.6 }: { x: number; y: number; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={INK} />
    <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
  </g>
);

// ---------------------------------------------------------------- animals (100 × 100 box, standing on y ≈ 92)

function AnimalShape({ animal }: { animal: Animal }) {
  switch (animal) {
    case "duck":
      return (
        <g>
          <path d="M22 84 L18 92 M30 84 L28 92 M62 84 L60 92 M70 84 L72 92" stroke="#F08A24" strokeWidth="5" strokeLinecap="round" />
          <path d="M10 56 C10 46 18 44 24 50 C34 44 60 44 72 52 C82 60 80 80 62 84 H30 C16 84 8 72 10 56 Z" fill="#B98455" {...S} />
          <path d="M28 58 C40 52 58 54 64 64 C56 74 38 74 28 66 Z" fill="#8C5E36" {...S} strokeWidth={3} />
          <path d="M44 62 L58 64 L54 70 L42 68 Z" fill="#4D7FD6" stroke={INK} strokeWidth="2.5" />
          <path d="M64 50 C62 34 70 24 80 26 C90 28 92 40 86 50 Z" fill="#A97345" {...S} />
          <path d="M84 34 L98 38 L86 44 Z" fill="#F08A24" {...S} strokeWidth={3} />
          <Eye x={80} y={34} />
          <path d="M70 32 L88 36" stroke="#6E4A2C" strokeWidth="2" opacity="0.7" />
        </g>
      );
    case "duckling":
      // a mallard duckling: dark brown above, yellow patches on the back, yellow face and belly, dark eye stripe
      return (
        <g>
          <path d="M36 84 L34 92 M56 84 L58 92" stroke="#F08A24" strokeWidth="5" strokeLinecap="round" />
          <path d="M20 66 C20 52 34 48 50 52 C62 56 66 70 60 80 C54 88 30 88 24 80 C20 76 20 70 20 66 Z" fill="#7A5634" {...S} />
          <path d="M28 80 C34 88 52 88 58 80 C54 72 34 72 28 80 Z" fill="#FFD43B" />
          <ellipse cx="31" cy="62" rx="5" ry="3.6" fill="#FFD43B" />
          <ellipse cx="45" cy="58" rx="5" ry="3.6" fill="#FFD43B" />
          <path d="M28 70 C36 66 46 68 50 74" fill="none" stroke="#5A3E25" strokeWidth="3" strokeLinecap="round" />
          <path d="M20 66 C20 52 34 48 50 52 C62 56 66 70 60 80 C54 88 30 88 24 80 C20 76 20 70 20 66 Z" fill="none" {...S} />
          <circle cx="62" cy="44" r="14" fill="#7A5634" {...S} />
          <path d="M49 47 C52 58 70 60 76 49 C70 46 58 45 49 47 Z" fill="#FFD43B" />
          <path d="M55 40 L75 39" stroke="#3E2A18" strokeWidth="3" strokeLinecap="round" />
          <circle cx="62" cy="44" r="14" fill="none" {...S} />
          <path d="M72 44 L84 47 L72 52 Z" fill="#8A6E52" {...S} strokeWidth={3} />
          <Eye x={64} y={40} r={3.2} />
          <path d="M56 30 Q58 24 62 28 Q64 22 66 30" fill="none" stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case "frog":
      return (
        <g>
          <path d="M12 84 C8 70 18 62 28 66 L34 84 Z M88 84 C92 70 82 62 72 66 L66 84 Z" fill="#3E9B4F" {...S} />
          <path d="M50 40 C74 40 86 54 86 70 C86 84 70 90 50 90 C30 90 14 84 14 70 C14 54 26 40 50 40 Z" fill="#5BC46A" {...S} />
          <path d="M32 72 C38 84 62 84 68 72 C62 80 38 80 32 72 Z" fill="#C8F0B8" />
          <circle cx="34" cy="40" r="11" fill="#5BC46A" {...S} />
          <circle cx="66" cy="40" r="11" fill="#5BC46A" {...S} />
          <circle cx="34" cy="40" r="6" fill="#fff" /><circle cx="66" cy="40" r="6" fill="#fff" />
          <Eye x={35} y={41} r={3.4} /><Eye x={65} y={41} r={3.4} />
          <path d="M36 60 Q50 68 64 60" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M30 88 L22 92 M40 88 L36 93 M60 88 L64 93 M70 88 L78 92" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "tadpole":
      return (
        <g>
          <path d="M52 56 C64 50 72 62 82 54 C88 50 92 46 96 48 C92 56 86 64 78 66 C68 70 60 64 52 64 Z" fill="#6B7A4C" {...S} strokeWidth={3.5} />
          <ellipse cx="38" cy="58" rx="22" ry="18" fill="#4E5D3A" {...S} />
          <path d="M26 50 C28 46 32 44 36 44" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="30" cy="56" r="5" fill="#fff" />
          <Eye x={30} y={56} r={2.8} />
          <path d="M22 66 Q26 68 30 66" fill="none" stroke="#C8D6A8" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case "rabbit":
      return (
        <g>
          <ellipse cx="62" cy="20" rx="6" ry="17" fill="#A68A6D" {...S} transform="rotate(-10 62 20)" />
          <ellipse cx="74" cy="22" rx="6" ry="17" fill="#A68A6D" {...S} transform="rotate(14 74 22)" />
          <ellipse cx="62" cy="21" rx="2.5" ry="11" fill="#F7B6C2" transform="rotate(-10 62 21)" />
          <path d="M14 70 C14 52 30 44 46 46 C62 48 70 62 68 76 C66 88 56 92 40 92 C24 92 14 84 14 70 Z" fill="#A68A6D" {...S} />
          <circle cx="15" cy="70" r="7" fill="#fff" {...S} strokeWidth={3} />
          <circle cx="68" cy="50" r="15" fill="#A68A6D" {...S} />
          <path d="M28 88 Q40 84 52 90" fill="none" stroke="#7E654C" strokeWidth="3" strokeLinecap="round" />
          <Eye x={72} y={46} />
          <circle cx="82" cy="54" r="2.8" fill="#F28CA0" />
          <path d="M82 54 L94 50 M82 56 L94 58" stroke={INK} strokeWidth="1.6" />
        </g>
      );
    case "bunny":
      return (
        <g>
          <ellipse cx="60" cy="40" rx="5" ry="12" fill="#C9AE8E" {...S} strokeWidth={3.5} transform="rotate(-14 60 40)" />
          <ellipse cx="70" cy="40" rx="5" ry="12" fill="#C9AE8E" {...S} strokeWidth={3.5} transform="rotate(12 70 40)" />
          <path d="M26 76 C26 64 36 58 48 60 C60 62 64 72 62 80 C60 88 52 92 42 92 C32 92 26 86 26 76 Z" fill="#C9AE8E" {...S} />
          <circle cx="27" cy="78" r="5.5" fill="#fff" {...S} strokeWidth={3} />
          <circle cx="64" cy="60" r="12" fill="#C9AE8E" {...S} />
          <Eye x={67} y={57} r={3.2} />
          <circle cx="75" cy="63" r="2.4" fill="#F28CA0" />
        </g>
      );
    case "bee":
      return (
        <g>
          <ellipse cx="44" cy="34" rx="14" ry="10" fill="#E7F7FF" fillOpacity="0.9" {...S} strokeWidth={3} transform="rotate(-20 44 34)" />
          <ellipse cx="62" cy="32" rx="14" ry="10" fill="#E7F7FF" fillOpacity="0.9" {...S} strokeWidth={3} transform="rotate(20 62 32)" />
          <path d="M86 58 L96 60 L86 64 Z" fill={INK} />
          <ellipse cx="56" cy="60" rx="30" ry="20" fill="#FFD43B" {...S} />
          <path d="M48 41 C44 50 44 70 48 79 M62 41 C58 50 58 70 62 79 M75 46 C72 54 72 66 75 74" fill="none" stroke={INK} strokeWidth="6" />
          <circle cx="24" cy="60" r="12" fill="#3B2F4A" {...S} />
          <Eye x={21} y={57} r={2.8} />
          <path d="M20 49 Q14 38 8 36 M28 48 Q28 38 24 32" fill="none" stroke={INK} strokeWidth="3" />
        </g>
      );
    case "owl":
      // a barn owl: golden back, white heart-shaped face (not Hoot)
      return (
        <g>
          <path d="M38 90 L34 96 M44 90 L44 96 M58 90 L56 96 M64 90 L66 96" stroke="#C9A27A" strokeWidth="4" strokeLinecap="round" />
          <path d="M50 14 C76 14 86 40 84 62 C82 82 68 92 50 92 C32 92 18 82 16 62 C14 40 24 14 50 14 Z" fill="#E6B873" {...S} />
          <path d="M22 54 C22 70 30 84 44 88 M78 54 C78 70 70 84 56 88" fill="none" stroke="#C99A55" strokeWidth="3" />
          {([[28, 66], [72, 66], [32, 78], [68, 78]] as [number, number][]).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill="#8C7A66" />)}
          <path d="M50 26 C58 18 76 22 74 40 C72 54 60 62 50 66 C40 62 28 54 26 40 C24 22 42 18 50 26 Z" fill="#FFF8EE" {...S} strokeWidth={3.5} />
          <path d="M50 66 C50 70 52 76 54 78 C56 76 58 70 58 66" fill="#FFF8EE" stroke="none" />
          <circle cx="40" cy="40" r="6" fill={INK} /><circle cx="60" cy="40" r="6" fill={INK} />
          <circle cx="42" cy="38" r="2" fill="#fff" /><circle cx="62" cy="38" r="2" fill="#fff" />
          <path d="M47 48 L53 48 L50 56 Z" fill="#E8C9A6" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    case "owlet":
      return (
        <g>
          <path d="M40 90 L38 95 M60 90 L62 95" stroke="#C9A27A" strokeWidth="4" strokeLinecap="round" />
          <path d="M50 34 C70 34 80 50 80 66 C80 82 68 92 50 92 C32 92 20 82 20 66 C20 50 30 34 50 34 Z" fill="#F1ECE4" {...S} />
          <path d="M30 70 q4 -4 8 0 M62 70 q4 -4 8 0 M44 80 q4 -4 8 0" fill="none" stroke="#C8BFB2" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M50 42 C56 38 68 42 66 54 C64 62 56 66 50 68 C44 66 36 62 34 54 C32 42 44 38 50 42 Z" fill="#FFFDF9" stroke="#B9AE9F" strokeWidth="2.5" />
          <circle cx="43" cy="52" r="5.5" fill={INK} /><circle cx="57" cy="52" r="5.5" fill={INK} />
          <circle cx="45" cy="50" r="1.8" fill="#fff" /><circle cx="59" cy="50" r="1.8" fill="#fff" />
          <path d="M48 58 L52 58 L50 63 Z" fill="#E8C9A6" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      );
    case "bat":
      // light grey-brown fur: the wings stay >= 3:1 against the moonlit night panel (#2c3e7a), the ink outline does the rest
      return (
        <g>
          <path d="M50 46 C40 36 22 32 6 40 C12 46 12 52 10 58 C18 54 24 56 28 62 C32 56 40 56 44 62 Z" fill="#A89384" {...S} />
          <path d="M50 46 C60 36 78 32 94 40 C88 46 88 52 90 58 C82 54 76 56 72 62 C68 56 60 56 56 62 Z" fill="#A89384" {...S} />
          <path d="M12 44 L28 58 M24 38 L38 58 M88 44 L72 58 M76 38 L62 58" stroke="#6E5A4E" strokeWidth="2" />
          <ellipse cx="50" cy="58" rx="11" ry="15" fill="#C2AE9E" {...S} />
          <path d="M42 40 L40 28 L47 36 Z M58 40 L60 28 L53 36 Z" fill="#C2AE9E" {...S} strokeWidth={3} />
          <circle cx="50" cy="44" r="9" fill="#C2AE9E" {...S} strokeWidth={3.5} />
          <Eye x={46} y={43} r={2.2} /><Eye x={54} y={43} r={2.2} />
          <path d="M47 49 Q50 51 53 49" fill="none" stroke={INK} strokeWidth="1.8" />
        </g>
      );
    case "fox":
      return (
        <g>
          <path d="M18 62 C4 58 2 44 10 38 C20 44 26 54 30 62 Z" fill="#E8762C" {...S} />
          <path d="M10 38 C6 42 4 48 6 52 C10 50 12 46 10 38 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M30 80 V92 M40 80 V92 M62 80 V92 M70 80 V92" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <path d="M22 64 C22 52 34 48 50 50 C62 52 72 54 74 64 C76 76 66 82 50 82 C34 82 22 78 22 64 Z" fill="#E8762C" {...S} />
          <path d="M60 52 L64 32 L72 44 Z M74 50 L84 32 L86 48 Z" fill="#E8762C" {...S} strokeWidth={3.5} />
          <path d="M64 38 L70 44 M82 38 L84 46" stroke={INK} strokeWidth="2" />
          <path d="M64 48 C70 42 84 42 88 50 L98 58 C94 62 86 64 80 64 C70 64 62 58 64 48 Z" fill="#E8762C" {...S} />
          <path d="M80 64 C86 64 94 62 98 58 C92 66 82 70 74 66 Z" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <path d="M60 66 C64 74 70 76 74 70" fill="#fff" stroke="none" />
          <circle cx="98" cy="57" r="3" fill={INK} />
          <Eye x={80} y={52} r={3} />
        </g>
      );
    case "cub":
      return (
        <g>
          <path d="M26 74 C12 74 10 62 16 56 C24 60 28 66 32 72 Z" fill="#C98A55" {...S} strokeWidth={3.5} />
          <path d="M16 56 C12 58 12 64 14 66 C18 64 18 60 16 56 Z" fill="#fff" stroke={INK} strokeWidth="2" />
          <path d="M38 84 V92 M48 84 V92 M60 84 V92 M68 84 V92" stroke="#4A3A33" strokeWidth="6" strokeLinecap="round" />
          <path d="M28 74 C28 64 38 60 50 62 C62 64 70 66 70 74 C70 84 62 88 50 88 C38 88 28 84 28 74 Z" fill="#C98A55" {...S} />
          <path d="M58 58 L60 42 L68 52 Z M70 56 L78 42 L80 56 Z" fill="#C98A55" {...S} strokeWidth={3.5} />
          <path d="M58 56 C62 50 76 50 80 58 L88 64 C84 68 78 70 72 70 C64 70 56 64 58 56 Z" fill="#C98A55" {...S} />
          <path d="M72 70 C78 70 84 68 88 64 C82 72 74 74 68 70 Z" fill="#fff" stroke={INK} strokeWidth="2" />
          <circle cx="88" cy="63" r="2.6" fill={INK} />
          <Eye x={72} y={59} r={2.8} />
        </g>
      );
    case "beetle":
      return (
        <g>
          <path d="M30 52 L14 44 M30 64 L12 66 M34 76 L20 88 M70 52 L86 44 M70 64 L88 66 M66 76 L80 88" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <circle cx="50" cy="28" r="11" fill="#22413A" {...S} />
          <path d="M44 20 Q38 10 32 10 M56 20 Q62 10 68 10" fill="none" stroke={INK} strokeWidth="3" />
          <path d="M50 34 C70 34 76 50 76 64 C76 80 64 90 50 90 C36 90 24 80 24 64 C24 50 30 34 50 34 Z" fill="#2F6B5E" {...S} />
          <path d="M50 36 V90" stroke={INK} strokeWidth="3" />
          <path d="M34 50 C36 44 40 40 44 40" fill="none" stroke="#9FE3CF" strokeWidth="4" strokeLinecap="round" />
          <Eye x={45} y={27} r={2.4} /><Eye x={55} y={27} r={2.4} />
        </g>
      );
    case "butterfly":
      return (
        <g>
          <path d="M48 46 C36 22 10 18 10 36 C10 50 26 54 46 52 Z" fill="#FF9F43" {...S} />
          <path d="M52 46 C64 22 90 18 90 36 C90 50 74 54 54 52 Z" fill="#FF9F43" {...S} />
          <path d="M46 54 C30 56 16 66 22 78 C28 88 42 80 48 62 Z" fill="#8E6CEF" {...S} />
          <path d="M54 54 C70 56 84 66 78 78 C72 88 58 80 52 62 Z" fill="#8E6CEF" {...S} />
          <circle cx="26" cy="36" r="5" fill="#FFF3BF" /><circle cx="74" cy="36" r="5" fill="#FFF3BF" />
          <circle cx="30" cy="72" r="3.5" fill="#FFF3BF" /><circle cx="70" cy="72" r="3.5" fill="#FFF3BF" />
          <ellipse cx="50" cy="56" rx="5" ry="20" fill="#3B2F4A" {...S} strokeWidth={3} />
          <path d="M48 38 Q42 26 36 24 M52 38 Q58 26 64 24" fill="none" stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case "caterpillar":
      return (
        <g>
          {([[18, 78], [30, 70], [42, 66], [54, 68], [66, 74]] as [number, number][]).map(([x, y], i) => (
            <g key={i}>
              <path d={`M${x - 3} ${y + 10} L${x - 4} ${y + 16} M${x + 3} ${y + 10} L${x + 4} ${y + 16}`} stroke={INK} strokeWidth="3" strokeLinecap="round" />
              <circle cx={x} cy={y} r="11" fill={i % 2 ? "#7ED957" : "#5FC24A"} {...S} strokeWidth={3.5} />
            </g>
          ))}
          <circle cx="80" cy="62" r="13" fill="#7ED957" {...S} />
          <Eye x={84} y={58} r={2.8} />
          <path d="M80 70 Q86 72 90 68" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M76 50 Q72 40 68 38 M84 50 Q88 40 92 38" fill="none" stroke={INK} strokeWidth="2.5" />
          <circle cx="68" cy="38" r="2.5" fill={INK} /><circle cx="92" cy="38" r="2.5" fill={INK} />
        </g>
      );
    case "dragonfly":
      return (
        <g>
          <ellipse cx="36" cy="36" rx="22" ry="8" fill="#E7F7FF" fillOpacity="0.9" {...S} strokeWidth={3} transform="rotate(-18 36 36)" />
          <ellipse cx="64" cy="36" rx="22" ry="8" fill="#E7F7FF" fillOpacity="0.9" {...S} strokeWidth={3} transform="rotate(18 64 36)" />
          <ellipse cx="34" cy="52" rx="20" ry="7" fill="#E7F7FF" fillOpacity="0.9" {...S} strokeWidth={3} transform="rotate(12 34 52)" />
          <ellipse cx="66" cy="52" rx="20" ry="7" fill="#E7F7FF" fillOpacity="0.9" {...S} strokeWidth={3} transform="rotate(-12 66 52)" />
          <path d="M50 52 V92" stroke={INK} strokeWidth="10" strokeLinecap="round" />
          <path d="M50 52 V92" stroke="#4D96FF" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="50" cy="44" rx="7" ry="10" fill="#4D96FF" {...S} strokeWidth={3} />
          <circle cx="44" cy="30" r="6" fill="#2E5FB8" {...S} strokeWidth={3} /><circle cx="56" cy="30" r="6" fill="#2E5FB8" {...S} strokeWidth={3} />
          <circle cx="45" cy="28" r="1.8" fill="#fff" /><circle cx="57" cy="28" r="1.8" fill="#fff" />
        </g>
      );
    case "trout":
      return (
        <g>
          <path d="M80 60 L96 46 L94 74 Z" fill="#A7B58A" {...S} />
          <path d="M8 60 C20 40 56 38 82 58 C56 80 20 80 8 60 Z" fill="#A7B58A" {...S} />
          <path d="M20 62 C40 56 60 58 76 62" fill="none" stroke="#F2A0A8" strokeWidth="6" strokeLinecap="round" />
          {([[34, 50], [46, 48], [58, 52], [40, 70], [54, 70], [66, 66]] as [number, number][]).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#5E6B47" />)}
          <path d="M40 46 L48 38 L56 48" fill="#8E9C72" {...S} strokeWidth={3} />
          <Eye x={20} y={56} r={3} />
        </g>
      );
    case "hedgehog":
      // a European hedgehog: a dome of light brown spines (>= 3:1 on the moonlit night panel), a pale pointed face, a black nose
      return (
        <g>
          <path d="M30 84 V92 M42 86 V93 M60 86 V93 M70 84 V92" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M12 80 L8 68 L18 66 L14 54 L26 56 L24 44 L36 47 L38 35 L48 42 L54 31 L60 42 L70 36 L70 48 L80 46 L76 58 L84 61 L78 70 L72 84 C52 90 30 90 12 80 Z" fill="#B08E6A" {...S} />
          <path d="M24 60 L30 52 M36 56 L42 46 M50 54 L54 44 M62 56 L66 47 M30 72 L36 64 M46 70 L50 61 M60 70 L64 61" stroke="#6E5238" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M66 60 C80 56 94 68 94 76 C92 84 78 88 66 82 C60 76 60 66 66 60 Z" fill="#E8D2B0" {...S} />
          <circle cx="94" cy="76" r="3.4" fill={INK} />
          <Eye x={80} y={68} r={2.8} />
          <path d="M74 60 Q78 54 82 58" fill="#D9BE98" stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case "kingfisher":
      // a kingfisher on a branch: bright blue back, orange chest, long dark bill
      return (
        <g>
          <path d="M8 84 Q50 78 92 84" fill="none" stroke={RH.barkDeep} strokeWidth="7" strokeLinecap="round" />
          <path d="M8 84 Q50 78 92 84" fill="none" stroke={RH.bark} strokeWidth="3" strokeLinecap="round" />
          <path d="M22 62 L6 76 L14 79 L30 68 Z" fill="#1E7FC2" {...S} strokeWidth={3} />
          <path d="M22 62 C24 46 44 38 58 42 C68 46 72 56 66 68 C58 80 32 80 22 62 Z" fill="#2B9BE0" {...S} />
          <path d="M40 74 C50 78 62 74 66 66 C64 58 58 56 52 58 C46 62 42 68 40 74 Z" fill="#F28A2E" />
          <path d="M28 58 C34 52 42 50 48 52" fill="none" stroke="#8FD3FF" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M22 62 C24 46 44 38 58 42 C68 46 72 56 66 68 C58 80 32 80 22 62 Z" fill="none" {...S} />
          <circle cx="62" cy="38" r="13" fill="#2B9BE0" {...S} />
          <ellipse cx="64" cy="44" rx="6" ry="4" fill="#F28A2E" />
          <ellipse cx="68" cy="48" rx="3.5" ry="2.4" fill="#fff" />
          <path d="M72 36 L97 41 L72 45 Z" fill="#2B2140" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <Eye x={64} y={35} r={3} />
          <path d="M46 78 L44 84 M54 78 L54 84" stroke="#F08A24" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
  }
}
export const AnimalArt = ({ animal }: { animal: Animal }) => (
  <svg viewBox="0 0 100 100" className={`rh-animal is-${animal}`} aria-hidden="true">
    <AnimalShape animal={animal} />
  </svg>
);

// ---------------------------------------------------------------- homes

function HomeShape({ home }: { home: Home }) {
  switch (home) {
    case "nest":
      // a mallard's nest: a bowl of grass and soft down on the ground, tucked in the grass near the water
      return (
        <g>
          {/* water and bank are filled edge to edge; only their top contours are inked, so no box edge shows when the
              picture sits in a bigger scene (the roll call's backdrop) */}
          <path d="M0 66 Q18 62 34 68 C30 78 30 88 34 96 H0 Z" fill={RH.water} />
          <path d="M0 66 Q18 62 34 68" fill="none" {...S} strokeWidth={3} />
          <path d="M6 76 Q14 73 22 76 M6 86 Q14 83 22 86" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          <path d="M26 96 C30 74 60 64 100 68 V96 Z" fill={RH.grass} />
          <path d="M26 96 C30 74 60 64 100 68" fill="none" {...S} strokeWidth={3} />
          {[44, 52, 78, 86, 92].map((x, i) => <path key={i} d={`M${x} 76 l-3 -14 M${x} 76 l2 -16 M${x} 76 l6 -12`} fill="none" stroke={RH.grassDeep} strokeWidth="2.5" strokeLinecap="round" />)}
          <path d="M38 78 C40 94 88 94 90 78 Z" fill="#C49A62" {...S} />
          <path d="M34 78 Q64 70 94 78" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M42 82 L56 88 M52 80 L68 89 M66 80 L80 88 M46 89 L62 84 M66 90 L84 82" stroke="#8C6A3E" strokeWidth="2.5" strokeLinecap="round" />
          {([[52, 77], [62, 75], [74, 76], [82, 78]] as [number, number][]).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.2" fill="#FFF8EE" stroke={INK} strokeWidth="1.6" />)}
        </g>
      );
    case "burrow":
      return (
        <g>
          <path d="M2 92 C8 52 30 34 52 34 C76 34 94 54 98 92 Z" fill={RH.grass} {...S} />
          <path d="M14 70 C20 58 26 52 34 48" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="5" strokeLinecap="round" />
          <path d="M30 92 C30 70 40 60 52 60 C64 60 74 70 74 92 Z" fill="#3A2A24" {...S} />
          <path d="M24 92 Q52 84 80 92" fill="none" stroke={RH.mud} strokeWidth="6" strokeLinecap="round" />
          {([[20, 40], [26, 36], [80, 44], [86, 40]] as [number, number][]).map(([x, y], i) => <path key={i} d={`M${x} ${y} l2 -8 l2 8`} fill="none" stroke={RH.grassDeep} strokeWidth="2.5" />)}
        </g>
      );
    case "pond":
      return (
        <g>
          <ellipse cx="50" cy="70" rx="46" ry="22" fill={RH.water} {...S} />
          <path d="M18 66 Q30 60 42 66 M58 76 Q70 70 82 76" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
          <path d="M60 64 C60 56 80 54 82 62 C84 70 66 72 60 64 Z M70 63 L80 58" fill="#5BC46A" {...S} strokeWidth={3} />
          {[12, 18, 24].map((x, i) => <path key={i} d={`M${x} 66 Q${x - 3} 40 ${x + 2} 18`} fill="none" stroke={RH.reed} strokeWidth="4" strokeLinecap="round" />)}
          <ellipse cx="17" cy="24" rx="3.5" ry="9" fill="#8C5E36" />
        </g>
      );
    case "hive":
      // a beekeeper's hive: two stacked wooden boxes on a stand, a roof, an entrance slot, honeycomb painted on the front
      return (
        <g>
          <path d="M6 94 H94" stroke={RH.grassDeep} strokeWidth="5" strokeLinecap="round" />
          <path d="M28 84 V94 M72 84 V94" stroke={RH.barkDeep} strokeWidth="6" strokeLinecap="round" />
          <rect x="18" y="78" width="64" height="7" rx="2" fill={RH.bark} {...S} strokeWidth={3} />
          <rect x="22" y="54" width="56" height="24" rx="3" fill="#F2C14E" {...S} />
          <rect x="22" y="32" width="56" height="22" rx="3" fill="#F7D06B" {...S} />
          <path d="M14 33 L50 14 L86 33 Z" fill="#C9733A" {...S} />
          <path d="M24 30 L50 17" stroke="#fff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
          <path d="M28 62 H38 M62 62 H72 M28 40 H38 M62 40 H72" stroke="#B8862A" strokeWidth="3" strokeLinecap="round" />
          {([[44, 43], [56, 43], [50, 50]] as [number, number][]).map(([x, y], i) => (
            <path key={i} d={`M${x - 6} ${y} l3 -5.2 h6 l3 5.2 l-3 5.2 h-6 Z`} fill="#FFE29A" stroke="#C98A12" strokeWidth="2" />
          ))}
          <rect x="38" y="70" width="24" height="5" rx="2.5" fill="#3A2A24" />
          <path d="M34 77 H66" stroke={RH.barkDeep} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "treehole":
      return (
        <g>
          <path d="M34 96 C38 70 36 44 38 30 H62 C64 44 62 70 66 96 Z" fill={RH.bark} {...S} />
          <path d="M8 34 C2 18 20 2 36 8 C44 -2 64 0 68 10 C86 6 98 22 90 36 C84 46 18 48 8 34 Z" fill="#6BCB77" {...S} />
          <path d="M20 26 C24 18 32 14 40 14" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="50" cy="56" rx="9" ry="12" fill="#2A1E1A" {...S} strokeWidth={3.5} />
          <path d="M42 76 Q46 72 44 64 M58 84 Q54 78 56 72" fill="none" stroke={RH.barkDeep} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case "log":
      return (
        <g>
          <path d="M4 92 Q50 86 96 92" fill="none" stroke={RH.grassDeep} strokeWidth="5" strokeLinecap="round" />
          <path d="M18 54 H80 C88 54 92 64 92 72 C92 80 88 90 80 90 H18 Z" fill="#A9692F" {...S} />
          <path d="M30 62 Q46 58 64 64 M28 80 Q48 76 70 82" fill="none" stroke="#7E4E22" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="18" cy="72" rx="12" ry="18" fill="#E2B27A" {...S} />
          <ellipse cx="18" cy="72" rx="6" ry="10" fill="none" stroke="#A9692F" strokeWidth="2.5" />
          <path d="M44 54 C50 46 60 46 66 54 Z" fill="#7BC46A" stroke={INK} strokeWidth="3" />
        </g>
      );
  }
}
export const HomeArt = ({ home }: { home: Home }) => (
  <svg viewBox="0 0 100 100" className={`rh-home is-${home}`} aria-hidden="true">
    <HomeShape home={home} />
  </svg>
);

// ---------------------------------------------------------------- food and plant needs

const Fly = () => (
  <g>
    <ellipse cx="40" cy="40" rx="14" ry="9" fill="#E7F7FF" fillOpacity="0.9" {...S} strokeWidth={3} transform="rotate(-25 40 40)" />
    <ellipse cx="60" cy="40" rx="14" ry="9" fill="#E7F7FF" fillOpacity="0.9" {...S} strokeWidth={3} transform="rotate(25 60 40)" />
    <ellipse cx="50" cy="60" rx="14" ry="18" fill="#5B6270" {...S} />
    <circle cx="50" cy="40" r="10" fill="#5B6270" {...S} strokeWidth={3.5} />
    <circle cx="45" cy="38" r="4" fill="#C44" /><circle cx="55" cy="38" r="4" fill="#C44" />
    <path d="M38 62 L28 70 M62 62 L72 70 M40 72 L32 82 M60 72 L68 82" stroke={INK} strokeWidth="3" strokeLinecap="round" />
  </g>
);
const Moth = () => (
  <g>
    <path d="M48 40 C34 26 12 30 10 46 C8 62 28 66 46 58 Z" fill="#A89A86" {...S} />
    <path d="M52 40 C66 26 88 30 90 46 C92 62 72 66 54 58 Z" fill="#A89A86" {...S} />
    <path d="M46 58 C32 66 26 80 36 84 C44 86 48 74 49 64 Z M54 58 C68 66 74 80 64 84 C56 86 52 74 51 64 Z" fill="#8E806C" {...S} strokeWidth={3} />
    <circle cx="28" cy="46" r="4" fill="#6E6252" /><circle cx="72" cy="46" r="4" fill="#6E6252" />
    <ellipse cx="50" cy="56" rx="6" ry="18" fill="#7A6D5B" {...S} strokeWidth={3} />
    <path d="M48 40 Q40 26 32 22 M52 40 Q60 26 68 22" fill="none" stroke={INK} strokeWidth="2.5" />
    <path d="M36 25 l-2 4 M40 29 l-3 3 M64 25 l2 4 M60 29 l3 3" stroke={INK} strokeWidth="1.8" />
  </g>
);
function FoodShape({ food }: { food: Food }) {
  switch (food) {
    case "grass":
      return (
        <g>
          <path d="M14 92 Q24 52 22 22 Q32 54 34 92 M30 92 Q40 40 50 12 Q50 52 52 92 M48 92 Q62 50 80 26 Q70 60 68 92 M64 92 Q78 64 92 52 Q82 74 82 92 Z" fill="#6BCB77" {...S} strokeWidth={3.5} />
          <path d="M8 92 H92" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "flower":
      return (
        <g>
          <path d="M50 54 Q46 74 50 94" fill="none" stroke={RH.reed} strokeWidth="5" strokeLinecap="round" />
          <path d="M50 78 C40 70 30 72 26 80 C36 84 44 82 50 78 Z" fill="#6BCB77" {...S} strokeWidth={3} />
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="50" cy="20" rx="12" ry="16" fill="#FF8FB1" {...S} strokeWidth={3.5} transform={`rotate(${a} 50 38)`} />)}
          <circle cx="50" cy="38" r="10" fill="#FFD43B" {...S} strokeWidth={3.5} />
        </g>
      );
    case "fly":
      return <Fly />;
    case "moth":
      return <Moth />;
    case "beetle":
      return <AnimalShape animal="beetle" />;
    case "berries":
      return (
        <g>
          <path d="M50 30 Q52 18 60 10" fill="none" stroke={RH.reed} strokeWidth="4" strokeLinecap="round" />
          <path d="M58 14 C70 6 84 12 86 22 C74 26 64 24 58 14 Z" fill="#6BCB77" {...S} strokeWidth={3} />
          {([[32, 50], [52, 46], [42, 64], [62, 62], [28, 72], [50, 80], [70, 78]] as [number, number][]).map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="11" fill="#4A2545" {...S} strokeWidth={3.5} />
              <circle cx={x - 3} cy={y - 3} r="2.6" fill="#B07AA8" />
            </g>
          ))}
        </g>
      );
    case "leaf":
      return (
        <g>
          <path d="M14 82 C10 40 44 12 90 12 C90 56 62 88 14 82 Z" fill="#6BCB77" {...S} />
          <path d="M8 92 L22 78 Q50 52 80 22" fill="none" stroke="#2E7D3A" strokeWidth="4" strokeLinecap="round" />
          <path d="M40 58 L36 40 M54 46 L64 54 M30 70 L48 72" stroke="#2E7D3A" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
  }
}
export const FoodArt = ({ food }: { food: Food }) => (
  <svg viewBox="0 0 100 100" className={`rh-food is-${food}`} aria-hidden="true">
    <FoodShape food={food} />
  </svg>
);

const SunShape = ({ cx = 50, cy = 50, r = 20 }: { cx?: number; cy?: number; r?: number }) => (
  <g>
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return <path key={i} d={`M${cx + Math.cos(a) * (r + 6)} ${cy + Math.sin(a) * (r + 6)} L${cx + Math.cos(a) * (r + 16)} ${cy + Math.sin(a) * (r + 16)}`} stroke={INK} strokeWidth="5" strokeLinecap="round" />;
    })}
    <circle cx={cx} cy={cy} r={r} fill="#FFD43B" {...S} />
    <path d={`M${cx - r * 0.5} ${cy - r * 0.2} q${r * 0.2} -${r * 0.4} ${r * 0.5} -${r * 0.4}`} fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
  </g>
);
function NeedShape({ need }: { need: Need }) {
  switch (need) {
    case "sun":
      return <SunShape r={22} />;
    case "water":
      return (
        <g>
          <path d="M24 46 Q8 46 10 32 Q12 20 28 22 Q32 6 52 8 Q68 4 76 18 Q94 18 92 34 Q90 46 74 46 Z" fill="#E7EEF8" {...S} />
          {([[30, 60], [50, 66], [70, 60], [40, 82], [62, 84]] as [number, number][]).map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 9} C${x + 6} ${y - 1} ${x + 6} ${y + 6} ${x} ${y + 6} C${x - 6} ${y + 6} ${x - 6} ${y - 1} ${x} ${y - 9} Z`} fill={RH.water} {...S} strokeWidth={3} />
          ))}
        </g>
      );
    case "cookie":
      return (
        <g>
          <circle cx="50" cy="52" r="34" fill="#D9A066" {...S} />
          {([[38, 40], [60, 38], [50, 56], [34, 62], [66, 62], [52, 74]] as [number, number][]).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.5" fill="#5A3A24" />)}
        </g>
      );
    case "ball":
      return (
        <g>
          <circle cx="50" cy="52" r="34" fill="#FF6B6B" {...S} />
          <path d="M18 42 Q50 58 82 42 M20 64 Q50 80 80 64" fill="none" stroke="#fff" strokeWidth="8" />
          <circle cx="50" cy="52" r="34" fill="none" stroke={INK} strokeWidth="4" />
        </g>
      );
  }
}
export const NeedArt = ({ need }: { need: Need }) => (
  <svg viewBox="0 0 100 100" className={`rh-need is-${need}`} aria-hidden="true">
    <NeedShape need={need} />
  </svg>
);

/** The day / night places: a sunny sky with the sun, a dark sky with the moon and stars. Never a word on them. */
export const TimeArt = ({ time }: { time: Time }) => (
  <svg viewBox="0 0 100 100" className={`rh-time is-${time}`} aria-hidden="true">
    {time === "day" ? (
      <SunShape cx={50} cy={46} r={20} />
    ) : (
      <g>
        <path d="M60 18 C40 20 28 36 30 54 C32 72 48 84 66 82 C52 76 44 64 44 50 C44 36 50 24 60 18 Z" fill="#FFF1A8" {...S} />
        {([[74, 30], [80, 58], [24, 24], [18, 70]] as [number, number][]).map(([x, y], i) => <path key={i} d={`M${x} ${y - 6} L${x + 2} ${y - 2} L${x + 6} ${y} L${x + 2} ${y + 2} L${x} ${y + 6} L${x - 2} ${y + 2} L${x - 6} ${y} L${x - 2} ${y - 2} Z`} fill="#FFF1A8" stroke={INK} strokeWidth="2" strokeLinejoin="round" />)}
      </g>
    )}
  </svg>
);

// ---------------------------------------------------------------- Gentle Explorer pictures (glyphs + small scenes)

const Hand = ({ x, y, s = 1, rot = 0 }: { x: number; y: number; s?: number; rot?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <path d="M-8 18 V-2 C-8 -8 -2 -8 -2 -2 V-12 C-2 -18 4 -18 4 -12 V-4 C4 -9 10 -9 10 -4 V2 C10 -2 16 -2 16 3 V14 C16 22 10 26 2 26 C-6 26 -10 22 -10 18 L-16 6 C-18 2 -12 -2 -8 4 Z" fill="#F6C8A0" {...S} strokeWidth={3} />
  </g>
);
const LookEye = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-16 0 Q0 -14 16 0 Q0 14 -16 0 Z" fill="#fff" {...S} strokeWidth={3} />
    <circle r="6" fill="#3B6FD6" stroke={INK} strokeWidth="2" /><circle r="2.6" fill={INK} /><circle cx="2" cy="-2" r="1.2" fill="#fff" />
  </g>
);
const House = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-12 0 L0 -11 L12 0 V12 H-12 Z" fill="#FFE8A3" {...S} strokeWidth={3} />
    <path d="M-15 1 L0 -13 L15 1" fill="none" stroke="#E2545B" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="-3" y="4" width="6" height="8" fill="#A9692F" stroke={INK} strokeWidth="2" />
  </g>
);
const Arrow = ({ d }: { d: string }) => <path d={d} fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeDasharray="1 6" />;
const Eggs = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="-9" cy="-4" rx="7" ry="9" fill="#F3F6E8" {...S} strokeWidth={2.5} />
    <ellipse cx="9" cy="-4" rx="7" ry="9" fill="#E6F2E0" {...S} strokeWidth={2.5} />
    <ellipse cx="0" cy="-8" rx="7" ry="9" fill="#F3F6E8" {...S} strokeWidth={2.5} />
    <path d="M-24 0 C-22 14 22 14 24 0 Z" fill="#C49A62" {...S} strokeWidth={3} />
    <path d="M-26 0 H26" stroke={INK} strokeWidth="4" strokeLinecap="round" />
  </g>
);
const Pond = ({ tadpoles = true }: { tadpoles?: boolean }) => (
  <g>
    <ellipse cx="54" cy="70" rx="42" ry="20" fill={RH.water} {...S} />
    {tadpoles && ([[40, 70], [58, 64], [66, 76]] as [number, number][]).map(([x, y], i) => (
      <g key={i}><circle cx={x} cy={y} r="4" fill="#4E5D3A" /><path d={`M${x + 3} ${y} q5 -3 9 0`} fill="none" stroke="#4E5D3A" strokeWidth="2.5" strokeLinecap="round" /></g>
    ))}
  </g>
);
const SmallFlower = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 0 V24" stroke={RH.reed} strokeWidth="4" strokeLinecap="round" />
    {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-9" rx="6" ry="8" fill="#FF8FB1" stroke={INK} strokeWidth="2.5" transform={`rotate(${a})`} />)}
    <circle r="5" fill="#FFD43B" stroke={INK} strokeWidth="2.5" />
  </g>
);
const Wrapper = ({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <path d="M-12 -7 H12 L16 -10 V10 L12 7 H-12 L-16 10 V-10 Z" fill="#8E6CEF" {...S} strokeWidth={3} />
    <path d="M-8 -2 H8 M-8 3 H4" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
  </g>
);
const Mini = ({ animal, x, y, s }: { animal: Animal; x: number; y: number; s: number }) => (
  <g transform={`translate(${x - 50 * s} ${y - 50 * s}) scale(${s})`}><AnimalShape animal={animal} /></g>
);

function KindShape({ scene, id }: { scene: Scene; id: string }) {
  const k = `${scene}.${id}`;
  switch (k) {
    case "eggs.look":
      return <g><Eggs x={68} y={76} s={0.95} /><LookEye x={22} y={24} /><Arrow d="M36 32 Q52 44 58 58" /></g>;
    case "eggs.take":
      return <g><ellipse cx="34" cy="50" rx="10" ry="13" fill="#F3F6E8" {...S} strokeWidth={3} /><Hand x={34} y={64} s={1.1} /><House x={78} y={30} /><Arrow d="M50 50 Q62 40 66 34" /></g>;
    case "eggs.touch":
      return <g><Eggs x={50} y={80} s={1.1} /><Hand x={52} y={42} s={1.1} rot={180} /></g>;
    case "log.back":
      return (
        <g>
          <path d="M8 90 H92" stroke={RH.grassDeep} strokeWidth="5" strokeLinecap="round" />
          <rect x="20" y="62" width="60" height="26" rx="13" fill="#A9692F" {...S} />
          <ellipse cx="24" cy="75" rx="7" ry="13" fill="#E2B27A" {...S} strokeWidth={3} />
          <path d="M34 50 Q50 24 70 46" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M64 40 L72 48 L74 38" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <Mini animal="beetle" x={86} y={84} s={0.18} />
        </g>
      );
    case "log.leave":
      return (
        <g>
          <path d="M8 90 H92" stroke={RH.grassDeep} strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="34" cy="86" rx="26" ry="6" fill="#6E4A2C" />
          <rect x="62" y="30" width="24" height="60" rx="12" fill="#A9692F" {...S} />
          <ellipse cx="74" cy="34" rx="12" ry="6" fill="#E2B27A" {...S} strokeWidth={3} />
          <Mini animal="beetle" x={26} y={80} s={0.2} /><Mini animal="beetle" x={44} y={82} s={0.18} />
        </g>
      );
    case "log.take":
      return <g><Mini animal="beetle" x={34} y={42} s={0.28} /><Hand x={34} y={64} s={1.1} /><House x={78} y={30} /><Arrow d="M50 50 Q62 40 66 34" /></g>;
    case "tadpoles.watch":
      return <g><Pond /><LookEye x={24} y={24} /><Arrow d="M38 32 Q50 42 52 54" /></g>;
    case "tadpoles.jar":
      return (
        <g>
          <path d="M18 34 H50 V80 C50 88 44 92 34 92 C24 92 18 88 18 80 Z" fill="#DDF3FF" fillOpacity="0.8" {...S} />
          <path d="M20 50 H48 V80 C48 86 42 90 34 90 C26 90 20 86 20 80 Z" fill={RH.water} />
          <rect x="15" y="26" width="38" height="10" rx="3" fill="#A9AFB8" {...S} strokeWidth={3} />
          {([[28, 64], [40, 74]] as [number, number][]).map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="3.5" fill="#4E5D3A" /><path d={`M${x + 3} ${y} q4 -3 8 0`} fill="none" stroke="#4E5D3A" strokeWidth="2.2" /></g>)}
          <House x={78} y={34} /><Arrow d="M56 54 Q64 44 68 40" />
        </g>
      );
    case "tadpoles.splash":
      return (
        <g>
          <Pond />
          <ellipse cx="50" cy="26" rx="12" ry="9" fill="#A9AFB8" {...S} />
          <path d="M50 40 V52" stroke={INK} strokeWidth="3" strokeDasharray="2 5" strokeLinecap="round" />
          <path d="M36 62 L30 52 M50 58 V46 M64 62 L70 52" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "bee.watch":
      return <g><SmallFlower x={66} y={66} s={1.2} /><Mini animal="bee" x={70} y={38} s={0.3} /><LookEye x={22} y={28} /><Arrow d="M36 34 Q46 36 54 40" /></g>;
    case "bee.catch":
      return <g><SmallFlower x={64} y={70} s={1.1} /><Mini animal="bee" x={64} y={40} s={0.32} /><Hand x={26} y={50} s={1.1} rot={70} /></g>;
    case "bee.pick":
      return (
        <g>
          <SmallFlower x={34} y={32} s={0.9} /><SmallFlower x={50} y={26} s={0.9} /><SmallFlower x={64} y={34} s={0.9} />
          <path d="M34 54 L48 72 M50 50 V72 M64 56 L52 72" stroke={RH.reed} strokeWidth="4" strokeLinecap="round" />
          <Hand x={50} y={74} s={1.1} />
        </g>
      );
    case "litter.bin":
      return (
        <g>
          <path d="M30 50 H70 L66 92 H34 Z" fill="#5BC46A" {...S} />
          <rect x="26" y="42" width="48" height="10" rx="4" fill="#3E9B4F" {...S} strokeWidth={3} />
          <path d="M42 60 V84 M50 60 V84 M58 60 V84" stroke="#2E7D3A" strokeWidth="3" strokeLinecap="round" />
          <Wrapper x={50} y={18} rot={-10} /><Arrow d="M50 30 V38" />
        </g>
      );
    case "litter.river":
      return (
        <g>
          <path d="M0 66 Q25 58 50 66 T100 66 V100 H0 Z" fill={RH.water} {...S} />
          <path d="M12 80 Q22 76 32 80 M60 84 Q70 80 80 84" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <Wrapper x={50} y={26} rot={20} /><Arrow d="M50 40 V56" />
        </g>
      );
    case "litter.grass":
      return (
        <g>
          <FoodShape food="grass" />
          <Wrapper x={52} y={82} rot={-8} />
        </g>
      );
    default:
      return <Eggs x={50} y={70} />;
  }
}
export const KindArt = ({ scene, id }: { scene: Scene; id: string }) => (
  <svg viewBox="0 0 100 100" className={`rh-kind is-${scene}-${id}`} aria-hidden="true">
    <KindShape scene={scene} id={id} />
  </svg>
);
/** The scene picture over the kind choices (what Ripple found). */
export function KindSceneArt({ scene }: { scene: Scene }) {
  return (
    <svg viewBox="0 0 100 100" className="rh-kind-scene" aria-hidden="true">
      {scene === "eggs" && <Eggs x={50} y={70} s={1.4} />}
      {scene === "log" && (
        <>
          <path d="M4 88 H96" stroke={RH.grassDeep} strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="42" cy="84" rx="30" ry="7" fill="#6E4A2C" stroke={INK} strokeWidth="3" />
          <Mini animal="beetle" x={30} y={81} s={0.2} /><Mini animal="beetle" x={50} y={83} s={0.18} />
          {/* lifted at its left end (it pivots on its right end), so the beetles' damp patch shows underneath */}
          <g transform="rotate(24 84 86)">
            <rect x="26" y="66" width="60" height="22" rx="11" fill="#A9692F" {...S} />
            <ellipse cx="30" cy="77" rx="7" ry="11" fill="#E2B27A" {...S} strokeWidth={3} />
          </g>
        </>
      )}
      {scene === "tadpoles" && <Pond />}
      {scene === "bee" && <><SmallFlower x={36} y={64} s={1.2} /><SmallFlower x={66} y={60} s={1.2} /><Mini animal="bee" x={52} y={30} s={0.34} /></>}
      {scene === "litter" && <><Wrapper x={50} y={56} rot={-8} /></>}
    </svg>
  );
}

/**
 * Snack Time, plant: a flower planted in a mound of soil on the bank. Drooping, its stem bends over and its head hangs
 * pale; with sunshine and water it stands up tall and bright. The stem always reaches the ground.
 */
export function PlantArt({ bloom }: { bloom: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={`rh-plant ${bloom ? "is-bloom" : "is-droop"}`} aria-hidden="true">
      {bloom ? (
        <g className="rh-plant-up">
          <path d="M50 86 Q47 66 50 44" fill="none" stroke={RH.reed} strokeWidth="5" strokeLinecap="round" />
          <path d="M50 70 C40 62 30 64 26 72 C36 76 44 74 50 70 Z" fill="#6BCB77" {...S} strokeWidth={3} />
          <path d="M50 62 C60 54 70 56 74 64 C64 68 56 66 50 62 Z" fill="#6BCB77" {...S} strokeWidth={3} />
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="50" cy="14" rx="10" ry="13" fill="#FF8FB1" {...S} strokeWidth={3.5} transform={`rotate(${a} 50 30)`} />)}
          <circle cx="50" cy="30" r="8.5" fill="#FFD43B" {...S} strokeWidth={3.5} />
        </g>
      ) : (
        <g className="rh-plant-down">
          <path d="M50 86 Q50 62 58 50 Q66 40 72 54" fill="none" stroke="#8FA86A" strokeWidth="5" strokeLinecap="round" />
          <path d="M50 74 C42 72 34 76 32 84 C40 84 46 80 50 74 Z" fill="#A9C48A" {...S} strokeWidth={3} />
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="72" cy="56" rx="7" ry="9" fill="#D9A7B6" {...S} strokeWidth={3} transform={`rotate(${a + 180} 72 66)`} />)}
          <circle cx="72" cy="66" r="6" fill="#E3CF8C" {...S} strokeWidth={3} />
        </g>
      )}
      <path d="M14 94 C22 80 78 80 86 94 Z" fill="#9C6B43" {...S} />
      <path d="M30 86 Q40 83 48 85 M58 85 Q66 83 72 86" fill="none" stroke="#6E4A2C" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M8 94 H92" stroke={RH.grassDeep} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- family homes for the roll call

/** The home behind a family at roll call: the nest by the water, the burrow, the fox's den in the bank, the tree hole. */
export function FamilyHomeArt({ family }: { family: Family }) {
  const home: Home = family === "duck" ? "nest" : family === "rabbit" ? "burrow" : family === "owl" ? "treehole" : "burrow";
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" className={`rh-famhome is-${family}`} aria-hidden="true">
      {family === "fox" ? (
        <g>
          <path d="M0 96 C6 50 30 30 56 30 C80 30 96 52 100 96 Z" fill="#C9935E" {...S} />
          <path d="M8 60 C20 38 40 32 60 34" fill="none" stroke={RH.grass} strokeWidth="10" strokeLinecap="round" />
          <path d="M34 96 C34 74 42 64 54 64 C66 64 74 74 74 96 Z" fill="#3A2A24" {...S} />
        </g>
      ) : (
        <HomeShape home={home} />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the raft, the river strip, the background

/** Ripple's raft: three lashed logs and a leaf sail (a group in a 120 × 90 box, so it can sit inside other art). */
function RaftShape({ withRipple = false }: { withRipple?: boolean }) {
  return (
    <g>
      <path d="M58 64 V14" stroke={RH.barkDeep} strokeWidth="5" strokeLinecap="round" />
      <path d="M60 14 C86 18 96 38 92 56 C78 50 66 44 60 40 Z" fill="#6BCB77" {...S} strokeWidth={3.5} />
      <path d="M62 22 Q76 34 88 52" fill="none" stroke="#2E7D3A" strokeWidth="2.5" />
      {withRipple && (
        <g>
          <circle cx="36" cy="50" r="15" fill="#8EE3C8" {...S} strokeWidth={3.5} />
          <ellipse cx="36" cy="54" rx="9" ry="7" fill="#FFF4DE" />
          <circle cx="31" cy="48" r="2.4" fill={INK} /><circle cx="41" cy="48" r="2.4" fill={INK} />
          <path d="M33 56 Q36 58 39 56" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <path d="M22 40 C26 30 40 28 48 36 Z" fill="#3E9B5F" stroke={INK} strokeWidth="3" />
        </g>
      )}
      {[64, 72, 80].map((y, i) => <rect key={y} x="8" y={y - 6} width="104" height="10" rx="5" fill={i % 2 ? "#C98A55" : "#E2A15F"} {...S} strokeWidth={3} />)}
      <path d="M28 56 V82 M92 56 V82" stroke="#7E4E22" strokeWidth="3" />
    </g>
  );
}
export function Raft({ withRipple = false }: { withRipple?: boolean }) {
  return (
    <svg viewBox="0 0 120 90" className="rh-raft" aria-hidden="true">
      <RaftShape withRipple={withRipple} />
    </svg>
  );
}

export function RainCloud({ raining = true }: { raining?: boolean }) {
  return (
    <svg viewBox="0 0 160 120" className="rh-cloud" aria-hidden="true">
      <path d="M36 70 Q10 70 12 48 Q14 30 38 32 Q44 8 74 10 Q98 4 110 24 Q140 22 142 48 Q144 70 118 70 Z" fill="#C7D3E6" {...S} />
      {raining && ([[40, 84], [64, 92], [88, 84], [112, 92], [52, 108], [100, 108]] as [number, number][]).map(([x, y], i) => (
        <path key={i} className="rh-drop" style={{ animationDelay: `${i * 0.15}s` }} d={`M${x} ${y - 8} C${x + 5} ${y - 1} ${x + 5} ${y + 4} ${x} ${y + 4} C${x - 5} ${y + 4} ${x - 5} ${y - 1} ${x} ${y - 8} Z`} fill="#4D96FF" stroke={INK} strokeWidth="2.5" />
      ))}
    </svg>
  );
}

export function RiverBackground() {
  return (
    <svg className="scene-bg bg rh-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="rh-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={RH.sky} />
          <stop offset="1" stopColor={RH.skyLow} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#rh-sky)" />
      <g className="rh-drift">
        <path d="M180 150 q-40 0 -36 -30 q6 -26 40 -20 q14 -34 56 -26 q30 -10 46 20 q40 0 38 30 q-2 26 -40 26 Z" fill="#fff" opacity="0.9" />
        <path d="M1240 110 q-34 0 -30 -26 q6 -22 34 -18 q12 -28 48 -22 q26 -8 40 18 q34 0 32 26 q-2 22 -34 22 Z" fill="#fff" opacity="0.9" />
      </g>
      <path d="M0 470 C200 380 420 400 640 440 C860 480 1080 360 1300 380 C1440 392 1540 420 1600 440 V900 H0 Z" fill={RH.hill} />
      <path d="M0 560 C260 500 520 540 800 560 C1080 580 1340 500 1600 540 V900 H0 Z" fill={RH.hillDeep} />
      {/* the winding river, from the hills down to the front */}
      <path d="M760 520 C820 560 700 600 760 650 C840 710 560 760 620 820 C660 860 600 900 600 900 H1040 C1040 900 960 860 1000 820 C1080 740 800 720 880 660 C940 610 840 580 900 530 Z" fill={RH.water} stroke={INK} strokeWidth="6" strokeOpacity="0.5" />
      <path d="M800 600 q30 -10 60 0 M700 760 q40 -12 80 0 M860 840 q36 -10 72 0" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
      {/* willow and alder trees */}
      <g transform="translate(260 380)">
        <path d="M40 260 C44 180 40 120 46 60 H70 C74 120 70 180 78 260 Z" fill={RH.bark} stroke={INK} strokeWidth="6" />
        <path d="M-40 120 C-60 40 20 -20 60 0 C110 -20 180 40 150 120 C140 160 -30 170 -40 120 Z" fill="#6BCB77" stroke={INK} strokeWidth="6" />
        {[-20, 10, 40, 80, 110, 140].map((x, i) => <path key={i} d={`M${x} 110 Q${x - 6} 170 ${x + 4} 220`} fill="none" stroke="#4DAF5E" strokeWidth="8" strokeLinecap="round" />)}
      </g>
      <g transform="translate(1260 360)">
        <path d="M50 280 C54 200 50 130 56 70 H78 C82 130 78 200 86 280 Z" fill={RH.bark} stroke={INK} strokeWidth="6" />
        <circle cx="66" cy="60" r="96" fill="#5FB86B" stroke={INK} strokeWidth="6" />
        <circle cx="30" cy="40" r="34" fill="#7ACB83" opacity="0.7" />
      </g>
      {/* reeds along the banks */}
      {[620, 650, 680, 1040, 1070, 1100, 1130].map((x, i) => (
        <g key={i} className="rh-sway" style={{ animationDelay: `${i * 0.4}s` }}>
          <path d={`M${x} 900 Q${x - 10} 780 ${x + 6} 700`} fill="none" stroke={RH.reed} strokeWidth="10" strokeLinecap="round" />
          <ellipse cx={x + 6} cy="712" rx="9" ry="26" fill="#8C5E36" stroke={INK} strokeWidth="4" />
        </g>
      ))}
      <path d="M0 900 V820 C120 800 260 820 400 840 C480 852 540 870 580 900 Z" fill={RH.grass} />
      <path d="M1600 900 V810 C1460 800 1300 820 1180 850 C1120 866 1080 884 1060 900 Z" fill={RH.grass} />
    </svg>
  );
}

// ---------------------------------------------------------------- sticker, prompt icon, basket stub

/** "Riverbank Helper" sticker: Ripple's raft with a leaf sail on a round river badge, a duckling riding along. */
export function RiverbankHelperSticker() {
  return (
    <svg viewBox="0 0 240 240" className="sticker-art" role="img" aria-label="Riverbank Helper sticker: Ripple's leaf-sail raft on the river with a duckling riding along">
      <circle cx="120" cy="120" r="114" fill="#2E8C6E" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="88" fill="#E6F9F2" stroke={INK} strokeWidth="4" />
      <path d="M34 140 Q76 124 120 140 T206 140 V170 Q120 214 34 170 Z" fill={RH.water} stroke={INK} strokeWidth="4" />
      <g transform="translate(60 66)"><RaftShape /></g>
      <g transform="translate(70 92) scale(0.4)"><AnimalShape animal="duckling" /></g>
      <path id="rh-arc" d="M14.7 132 A106 106 0 0 0 225.3 132" fill="none" />
      <text className="rh-sticker-text" fill="#fff"><textPath href="#rh-arc" startOffset="50%" textAnchor="middle">RIVERBANK HELPER</textPath></text>
    </svg>
  );
}

export function RiverIcon({ kind }: { kind: string }) {
  if (kind === "sun") return <TimeArt time="day" />;
  if (kind === "moon") return <TimeArt time="night" />;
  if (kind === "flower") return <FoodArt food="flower" />;
  if (kind === "homes") return <HomeArt home="nest" />;
  if (kind === "daynight") return <TimeArt time="night" />;
  if (kind === "families") return <AnimalArt animal="duckling" />;
  if (kind === "eggs" || kind === "log" || kind === "tadpoles" || kind === "litter") return <KindSceneArt scene={kind as Scene} />;
  return <AnimalArt animal={animalOf(`a~${kind}`)} />;
}
export function NoBasket() {
  return <span className="rh-no-basket" aria-hidden="true" />;
}

/** Art for any option key: animal, home, food, plant need, day/night place or a gentle-explorer picture. */
export function OptionArt({ art }: { art: string | undefined }) {
  switch ((art ?? "").split("~")[0]) {
    case "h":
      return <HomeArt home={homeOf(art)} />;
    case "f":
      return <FoodArt food={foodOf(art)} />;
    case "n":
      return <NeedArt need={needOf(art)} />;
    case "t":
      return <TimeArt time={(art ?? "").endsWith("night") ? "night" : "day"} />;
    case "k": {
      const k = kindOf(art);
      return <KindArt scene={k.scene} id={k.id} />;
    }
    default:
      return <AnimalArt animal={animalOf(art)} />;
  }
}
