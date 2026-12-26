import type { BoardProps } from "../../game/boards";
import { FaceArt, IdeaPic } from "./art";
import { IDEAS, isIdea, type Feel, type FriendId } from "./bank";
import { formOf, isFeel } from "./generator";
import { Critter, SceneFor } from "./Scenes";
import { Pick, useMissFocus, useReadOut } from "./parts";
import { cardsFor, useCommon, useFocusOnLoad, useSize } from "./shared";

/**
 * One-pick inner games: a scene (what happened) and three picture cards, each with a word label and a spoken name.
 * Feeling Faces · who has no scene: the three friends are the cards. Pre-readers hear every option: after the prompt
 * Snug reads the cards aloud (each gets a ring), and pressing and holding a card (or holding Space on it) names it
 * without choosing. A first miss gives the picked card a ✗; it dims and leaves the Tab order. The second miss shows the
 * worked model: every fitting card glows (a halo, never the focus outline) and only those can be pressed.
 */
const ART = (art: string | undefined) => (art ?? "").split("~");
export function optionLabel(text: string | undefined, art: string | undefined, form: string): string {
  const [k, id, face] = ART(art);
  if (k === "face") return `${text}. Choose ${text}`;
  if (k === "friend") return form === "who" && face ? `${text}, who has ${CLUE_WORDS[face as Feel] ?? "a face"}. Choose ${text}` : `${text}. Choose ${text}`;
  if (k === "idea" && id && isIdea(id)) return `${IDEAS[id].say.replace(/\.$/, "")}. Choose this idea`;
  return `${text ?? "Option"}. Choose it`;
}
const CLUE_WORDS: Record<Feel, string> = { happy: "a big smile", sad: "a tear", angry: "a frown and tight fists", scared: "wide eyes and hands up" };

function CardFace({ art, text, side }: { art: string | undefined; text: string | undefined; side: boolean }) {
  const [k, id, face] = ART(art);
  let pic: React.ReactNode = null;
  if (k === "face" && id && isFeel(id)) pic = <FaceArt feel={id} />;
  else if (k === "friend" && id) pic = <Critter friend={id as FriendId} face={face && isFeel(face) ? face : "content"} pose={face === "happy" ? "up" : face === "sad" ? "droop" : face === "angry" ? "fists" : face === "scared" ? "face" : "relaxed"} />;
  else if (k === "idea" && id && isIdea(id)) pic = <IdeaPic pic={IDEAS[id].pic} />;
  return (
    <span className={`sd-cardin ${side ? "is-side" : ""}`}>
      <span className="sd-card-pic" aria-hidden="true">{pic}</span>
      <span className="sd-card-word" aria-hidden="true">{text ?? ""}</span>
    </span>
  );
}

export function PickBoard({ st, act, say, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("pick needs a choice answer");
  const { options } = ex.answer;
  const form = formOf(ex);
  const { reducedMotion, celebrate, speaking } = useCommon(st);
  const root = useMissFocus(st);
  useFocusOnLoad(st, () => root.current, '[data-testid="choice"]:not(.is-out)');
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const sayOf = (id: string) => options.find((o) => o.id === id)?.say;
  const reading = useReadOut(st, options.map((o) => o.id), sayOf, speaking, say);
  const won = celebrate && st.lastAnswer !== null;
  const noScene = form === "who";
  const lay = cardsFor(options.length, bench.w - 12, bench.h - 12, 10, 230, noScene ? 220 : 200, noScene ? 0.62 : 0.45);
  // the words never crowd out the picture: sized from the card's short side and the longest label
  const longest = Math.max(...options.map((o) => (o.text ?? "").length));
  const wordPx = Math.round(Math.max(12, Math.min(18, Math.min(lay.w, lay.h) * (lay.side ? 0.2 : longest > 14 ? 0.12 : 0.145))));
  const groupLabel = form === "who" ? "Three friends" : options.every((o) => ART(o.art)[0] === "face") ? "Three face cards" : "Three idea cards";
  return (
    <div ref={root} className={`sd-board mode-pick form-${form} ${noScene ? "no-scene" : ""} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sd-board" data-form={form}>
      {!noScene && (
        <div className="sd-scene" data-sd-idle="" aria-hidden={form === "calm" ? undefined : "true"}>
          <SceneFor st={st} say={say} busy={busy} won={won} />
        </div>
      )}
      <div className="sd-bench" ref={benchRef} {...(noScene ? { "data-sd-idle": "" } : {})}>
        <div className="sd-cards" role="group" aria-label={groupLabel} style={{ gridTemplateColumns: `repeat(${lay.cols}, ${lay.w}px)`, ["--word" as string]: `${wordPx}px` }}>
          {options.map((o) => (
            <Pick
              key={o.id}
              st={st}
              act={act}
              id={o.id}
              className={`sd-card is-${ART(o.art)[0]}`}
              style={{ width: lay.w, height: lay.h }}
              label={optionLabel(o.text, o.art, form)}
              onHold={say && o.say ? () => void say(o.say!) : undefined}
              reading={reading === o.id}
              attrs={{ "data-art": o.art ?? "" }}
            >
              <CardFace art={o.art} text={o.text} side={lay.side} />
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
    </div>
  );
}
