import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../../app/AppContext";
import { audio } from "../../audio/AudioEngine";
import { islandMusicFor } from "../../audio/islandMusic";
import { VOICE_LINES } from "../../audio/voiceLines";
import { DEFAULT_MONSTER, Monster } from "../../characters/Monster";
import { Critter, hasCritterArt, hostOf } from "../../daily/critters";
import { setActiveStop } from "../../daily/store";
import { getCharacter } from "../../content/registry";
import { loadState } from "../../services/storage";
import type { LearningPath } from "../registry";
import { boatAt, childBand, currentPath, currentStop, preparePlay, setBoatAt, setPathPlay } from "../state";
import { useSpeakOnMount } from "../useSpeak";
import { artIdOf, phoneWindow, pinsOf, spotsOf, stopWindow, stopsForAge, trailKindFor, trailLine, trailPoints, ISLAND_ASPECT } from "./data";
import { trailArtUrl } from "./art";
import { useBoxSize } from "./hooks";
import { requestZoomOut } from "./camera";
import "./islands.css";

/** Journey island (D-041): the chosen path's island. `todayLeft` = rounds the child can still play today. */
export function JourneyIsland({ todayLeft }: { todayLeft: number }) {
  const { navigate } = useApp();
  const path = currentPath();
  useEffect(() => {
    if (!path) navigate("/map", { replace: true });
    else if (boatAt() !== path.id) setBoatAt(path.id); // arrived without a trip (e.g. after a path offer): the boat is here
  }, [path, navigate]);
  if (!path) return null;
  return <Island path={path} todayLeft={todayLeft} />;
}

function Island({ path, todayLeft }: { path: LearningPath; todayLeft: number }) {
  const { navigate } = useApp();
  const st = loadState();
  const monster = st.profile.monster ?? DEFAULT_MONSTER;
  const { world, index, level } = currentStop(path);
  const n = stopsForAge(childBand(st.ageBand));
  // stops behind the current one: only levels of this world the child really played on the path (no ticks for skipped ones)
  const played = st.paths.by[path.id]?.w === world.id ? (st.paths.by[path.id]?.n ?? 0) : 0;
  const stops = stopWindow(path, { index, level }, n, todayLeft, Math.min(2, played, level));
  const artId = artIdOf(path.id);
  // stage: the island keeps its aspect; it never gets so small that stops (64 px up to age 8, 56 px for 9+) crowd,
  // so on phones it scrolls (sideways, and on short landscape phones down) and starts centred on the trail
  const wrap = useRef<HTMLDivElement>(null);
  const size = useBoxSize(wrap);
  const want = n <= 7 ? 64 : 56;
  // a phone shows only part of the stage: its own trail (portrait: rows; short landscape: one waving row) fits in that
  // part at the zoom scripts/gen_islands.py checked it at; the camera crops the landmark, never the trail
  const kind = trailKindFor(artId, size.w, size.h, stops.length);
  const phone = phoneWindow(artId, kind);
  const pts = trailPoints(artId, stops.length, kind);
  const line = trailLine(artId, stops.length, kind);
  const pins = pinsOf(artId, stops.length, kind); // where each stop's PLAY pin goes: U above (D below, R/L beside)
  const here = stops.findIndex((x) => x.state === "here");
  const atEnd = index === path.worlds.length - 1 && level >= world.maxLevel;
  const friendId = path.worlds.map((w) => hostOf(w)).find((h) => h !== path.host && hasCritterArt(h)) ?? null;
  const spots = spotsOf(artId, kind);
  const minGap = Math.min(...pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i]!.x, (p.y - pts[i]!.y) / ISLAND_ASPECT)), 0.2);
  // ≥ 960 px: scripts/gen_islands.py checks stops, pins and people against the island at that size (2 px per unit)
  const minW = Math.max(960, Math.ceil(want / 0.86 / minGap));
  const stageW = !size.w ? 0 : phone ? Math.max(phone.stage, size.w) : Math.max(minW, Math.min(size.w, size.h * ISLAND_ASPECT));
  const stageH = stageW / ISLAND_ASPECT;
  const stop = want;
  // centre the glowing stop once the stage is laid out (it can report 0×0 for a frame after mounting), and again on
  // size changes, until the child scrolls or taps themselves
  const userMoved = useRef(false);
  const stage = useRef<HTMLDivElement>(null);
  const centreRef = useRef<() => void>(() => {});
  const [lead, setLead] = useState(0); // short landscape trails: a left margin that keeps the trail clear of the plaque
  centreRef.current = () => {
    const el = wrap.current;
    const p = pts[here];
    if (!el || !p || !stageW || userMoved.current) return;
    const maxL = el.scrollWidth - el.clientWidth, maxT = el.scrollHeight - el.clientHeight;
    const clamp = (v: number, m: number) => Math.max(0, Math.min(m, v));
    if (phone) {
      const [x0, x1, y0, y1] = phone.win;
      // the island plaque floats over the top of the island: portrait trails are centred in the clear part below it;
      // short landscape trails sit bottom-right, clear of the plaque in the top-left corner
      const plaque = el.parentElement?.querySelector(".journey-plaque")?.getBoundingClientRect();
      const top = plaque ? Math.max(0, plaque.bottom - el.getBoundingClientRect().top) : 0;
      if (kind === "tall") {
        el.scrollLeft = clamp(((x0 + x1) / 2) * stageW - el.clientWidth / 2, maxL);
        el.scrollTop = clamp(((y0 + y1) / 2) * stageH - (top + el.clientHeight) / 2, maxT);
      } else {
        // right end clear of the edge; where the screen has room, the left end also clear of the plaque (an 863 ×
        // 360 phone, right-aligned, slid the first stop's pin under it). If the stage cannot scroll far enough left
        // for that, it is nudged right instead (`lead`, a left margin), as far as the right end still fits.
        const right = plaque ? Math.max(0, plaque.right - el.getBoundingClientRect().left) + 8 : 0;
        const fitR = el.clientWidth - 6 - x1 * stageW, needL = right - x0 * stageW; // with no scroll
        const nudge = fitR >= needL && needL > 0 ? Math.round((needL + fitR) / 2) : 0;
        if (nudge !== lead) { setLead(nudge); return; } // centred again once the margin is laid out
        const slRight = x1 * stageW + lead - (el.clientWidth - 6), slLeft = x0 * stageW + lead - right;
        el.scrollLeft = clamp(slRight <= slLeft ? (slRight + slLeft) / 2 : slRight, maxL);
        el.scrollTop = clamp(y1 * stageH - (el.clientHeight - 4), maxT);
      }
      return;
    }
    el.scrollLeft = clamp(p.x * stageW - el.clientWidth / 2, maxL);
    el.scrollTop = clamp(p.y * stageH - el.clientHeight / 2, maxT);
  };
  useLayoutEffect(() => centreRef.current(), [stageW, size.w, size.h, kind, lead]);
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => centreRef.current());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const stop = () => (userMoved.current = true);
    // keyboard focus: always bring the focused stop or character fully into view (WCAG 2.4.11)
    const onFocus = (e: FocusEvent) => {
      userMoved.current = true;
      const t = e.target as HTMLElement;
      // only keyboard focus: a tap focuses its target too, and scrolling then would move the button away between
      // pointerdown and pointerup, so the tap would never click
      if (!t.matches(":focus-visible")) return;
      const b = t.getBoundingClientRect(), w = el.getBoundingClientRect();
      const ring = 10; // the focus ring (outline + offset) must show too
      if (b.left - ring < w.left || b.right + ring > w.right) el.scrollLeft += b.left + b.width / 2 - (w.left + w.width / 2);
      if (b.top - ring < w.top || b.bottom + ring > w.bottom) el.scrollTop += b.top + b.height / 2 - (w.top + w.height / 2);
    };
    el.addEventListener("pointerdown", stop);
    el.addEventListener("wheel", stop, { passive: true });
    el.addEventListener("focusin", onFocus);
    return () => { el.removeEventListener("pointerdown", stop); el.removeEventListener("wheel", stop); el.removeEventListener("focusin", onFocus); };
  }, []);

  const moved = useRef(false);
  useEffect(() => void audio.playMusic(islandMusicFor(path.id)), [path.id]);
  useSpeakOnMount(() => [{ id: path.line, vars: { host: path.hostName } }, { id: atEnd ? "path.view.end" : "path.view.play" }], () => moved.current);
  useLayoutEffect(() => document.getElementById("path-title")?.focus({ preventScroll: true }), []);
  const [hop, setHop] = useState<string | null>(null);

  const speak = (id: string, vars?: Record<string, string>) => {
    moved.current = true;
    if (VOICE_LINES[id]) void audio.speak(id, vars, { interrupt: true });
  };
  const play = () => {
    moved.current = true;
    audio.play("whoosh");
    const id = preparePlay(path);
    setActiveStop(null); // like Explore: the round lights the first matching stop on today's trail
    setPathPlay(id);
    navigate(`/play/${id}`);
  };
  const replay = (worldId: string) => {
    moved.current = true;
    audio.play("whoosh");
    setActiveStop(null);
    setPathPlay(null); // replays that game at its stored level (the game's own level, not the stop's); "back" returns here via /map
    navigate(`/play/${worldId}`);
  };
  const talk = (who: string, line: string, vars?: Record<string, string>) => {
    audio.play("tap");
    setHop(who);
    window.setTimeout(() => setHop((h) => (h === who ? null : h)), 700);
    speak(line, vars);
  };
  const back = () => {
    moved.current = true;
    audio.play("tap");
    requestZoomOut(path.id);
    navigate("/map");
  };
  const hear = () => {
    audio.play("tap");
    speak(path.line, { host: path.hostName });
  };

  // the dashed trail is the whole smooth curve; the stops sit on it (its ends are the first and last stops)
  const trail = line.map((p) => `${(p.x * 480).toFixed(1)},${(p.y * 300).toFixed(1)}`).join(" ");
  const hostSpot = spots[0] ?? null, friendSpot = spots[1] ?? null;
  const friendName = friendId ? (getCharacter(friendId)?.name ?? friendId) : "";

  return (
    <section className={`journey trail-${kind}`} style={{ ["--lib-main" as string]: path.library.theme.main, ["--lib-deep" as string]: path.library.theme.deep }} data-testid="path-view" data-trail={kind} data-path={path.id} data-world={world.id} data-level={level} aria-labelledby="path-title">
      <header className="journey-plaque">
        <button type="button" className="journey-back" data-testid="island-back" aria-label="Back to the ocean" onClick={back}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5 L4 11 L10 17 M4.5 11 H15 Q20 11 20 16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="journey-hear" data-testid="path-hear" aria-label={`Hear: ${path.title}`} onClick={hear}>
          <span aria-hidden="true"><Critter id={path.host} color={path.library.theme.main} /></span>
        </button>
        <div className="journey-plaque-text">
          <span className="journey-island-name">{path.library.kidTitle}</span>
          <h2 id="path-title" data-testid="path-title" tabIndex={-1}>{path.title}</h2>
        </div>
      </header>
      <div className="journey-wrap" ref={wrap}>
        <div className="journey-stage" ref={stage} style={{ width: stageW, height: stageH, ["--stop" as string]: `${stop}px`, ...(kind === "short" && lead ? { marginLeft: lead } : {}) }}>
          <img className="journey-art" src={trailArtUrl(artId, kind)} alt="" draggable={false} />
          <svg className="journey-trail" viewBox="0 0 480 300" preserveAspectRatio="none" aria-hidden="true">
            <polyline className="trail-edge" points={trail} />
            <polyline className="trail-sand" points={trail} />
            <polyline className="trail-shadow" points={trail} />
            <polyline className="trail-dash" points={trail} />
          </svg>
          <ol className="journey-stops" aria-label={`${path.library.kidTitle}: ${stops.length} stops`}>
            {stops.map((s, i) => {
              const p = pts[i]!;
              const label = `Stop ${i + 1}: ${s.world.title}, level ${s.level + 1}${s.last ? ", the last stop" : ""}`;
              const common = { left: `${p.x * 100}%`, top: `${p.y * 100}%` };
              return (
                <li key={`${s.world.id}-${s.level}`} className={`journey-stop ${s.state} ${s.last ? "last" : ""}`} style={common} data-state={s.state} data-world={s.world.id} data-level={s.level} aria-current={s.state === "here" ? "step" : undefined}>
                  <button
                    type="button"
                    data-testid={s.state === "here" ? "path-play" : `path-stop-${i}`}
                    data-index={i}
                    aria-label={s.state === "here" ? `Play ${s.world.title}, level ${s.level + 1}` : s.state === "done" ? `Stop ${i + 1}: ${s.world.title}, done. Play this game again` : `${label}, ${s.state === "today" ? "coming up today" : "another day"}`}
                    onClick={() => (s.state === "here" ? play() : s.state === "done" ? replay(s.world.id) : speak(s.state === "today" ? "island.stop.wait" : "island.stop.later"))}
                  >
                    {s.state === "here" ? (
                      <span className="journey-stop-monster" aria-hidden="true" data-testid="journey-monster"><Monster config={monster} state="greeting" size={84} label="" /></span>
                    ) : s.state === "done" ? (
                      <span className="journey-stop-critter" aria-hidden="true"><Critter id={hostOf(s.world)} color={path.library.theme.main} /></span>
                    ) : (
                      <span className="journey-ring" aria-hidden="true" />
                    )}
                    {s.state === "here" && (
                      <span className={`journey-pin pin-${pins[i] ?? "U"}`} aria-hidden="true" data-testid="journey-pin"><b>PLAY</b><i /></span>
                    )}
                  </button>
                  {s.state === "done" && (
                    <span className="journey-badge done" aria-hidden="true">
                      <svg viewBox="0 0 24 24"><path d="M5 12.5 L10 17 L19 7" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                  )}
                  {s.last && s.state !== "done" && (
                    <span className="journey-badge star" aria-hidden="true">
                      <svg viewBox="0 0 24 24"><path d="M12 2.5 L14.8 8.6 L21.4 9.3 L16.4 13.7 L17.9 20.3 L12 16.9 L6.1 20.3 L7.6 13.7 L2.6 9.3 L9.2 8.6 Z" fill="currentColor" /></svg>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          {/* zero-size anchors at the spot: the button's real box is where it is drawn, so focus scrolls it fully into view */}
          {hostSpot && (
            <span className="journey-person-anchor" style={{ left: `${hostSpot.x * 100}%`, top: `${hostSpot.y * 100}%` }}>
              <button type="button" className={`journey-person ${hop === path.host ? "hop" : ""}`} data-testid="journey-host" aria-label={`Talk to ${path.hostName}`} onClick={() => talk(path.host, `lib.${path.id}.pitch`)}>
                <span className="journey-person-art" aria-hidden="true"><Critter id={path.host} color={path.library.theme.main} /></span>
                <span className="journey-person-name" aria-hidden="true">{path.hostName}</span>
              </button>
            </span>
          )}
          {friendId && friendSpot && (
            <span className="journey-person-anchor" style={{ left: `${friendSpot.x * 100}%`, top: `${friendSpot.y * 100}%` }}>
              <button type="button" className={`journey-person ${hop === friendId ? "hop" : ""}`} data-testid="journey-friend" aria-label={`Talk to ${friendName}`} onClick={() => talk(friendId, "island.friend", { name: friendName })}>
                <span className="journey-person-art" aria-hidden="true"><Critter id={friendId} /></span>
                <span className="journey-person-name" aria-hidden="true">{friendName}</span>
              </button>
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
