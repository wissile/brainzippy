import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../../app/AppContext";
import { audio } from "../../audio/AudioEngine";
import { OCEAN_MUSIC } from "../../audio/islandMusic";
import { VOICE_LINES } from "../../audio/voiceLines";
import { DEFAULT_MONSTER } from "../../characters/Monster";
import { Critter } from "../../daily/critters";
import { loadState } from "../../services/storage";
import { visiblePaths } from "../flags";
import { allPaths, type LearningPath } from "../registry";
import { boatAt, currentPath, hasSailedTo, pickPath, setBoatAt } from "../state";
import { useSpeakOnMount } from "../useSpeak";
import { Boat } from "./Boat";
import { takeZoomOut } from "./camera";
import { type ArrowDir, type Box, type Pt, alongRoute, artIdOf, boatWidth, cameraOn, cameraPath, dockOf, journeyProgress, nearestInDirection, oceanLayout, roundRoute, routeD, routeLength, sailMs, seaDecor, seaRoute, unionBox } from "./data";
import { artUrl, fogArtUrl, homeUrl, liteArtUrl } from "./art";
import { SeaLife } from "./SeaLife";
import { useBoxSize } from "./hooks";
import "./islands.css";

type Item = { id: string; kind: "home" } | { id: string; kind: "live" | "fog"; path: LearningPath };
type Phase = { at: "idle" } | { at: "sail"; to: string; ms: number; route: Pt[] } | { at: "fade"; to: string };

const HOME = "home";
const BOAT_ASPECT = 0.83;
const ARROWS: Record<string, "left" | "right" | "up" | "down"> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };

/**
 * The zoomed-out ocean (D-049): the child's home once onboarding is done. Every journey island at once (live ones
 * sailable, the rest fogged "still being built"), Monster Island (home, today's games) in the middle, the child's boat
 * at the island it is at, and progress on every plaque. Never scrolls: `oceanLayout` fits all islands into the box.
 * Tap an island → the camera zooms towards it while the boat sails there, rocking on little waves, then the island
 * view opens (Skip ends it, Escape calls it off; reduced motion: a short cross-fade). Back on an island zooms out.
 */
/** `today`: the current trail's progress; `extra` = a "keep playing" bonus trail after the daily goal (D-052). */
export function OceanMap({ today }: { today: { done: number; limit: number; extra?: boolean } }) {
  const { navigate, reducedMotion: reduce } = useApp();
  const st = loadState();
  const monster = st.profile.monster ?? DEFAULT_MONSTER;
  const live = visiblePaths();
  const items: Item[] = [
    { id: HOME, kind: "home" },
    ...live.map((path) => ({ id: path.id, kind: "live" as const, path })),
    ...allPaths().filter((p) => !live.some((q) => q.id === p.id)).map((path) => ({ id: path.id, kind: "fog" as const, path })),
  ];
  const at = boatAt(live);
  const cur = currentPath(live)?.id ?? null;
  const levels = st.progress.levels ?? {};
  const firstEver = st.progress.roundsCompleted === 0 && today.done === 0;

  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const boat = useRef<HTMLSpanElement>(null);
  const size = useBoxSize(wrap);
  const [phase, setPhase] = useState<Phase>({ at: "idle" });
  // the ocean keeps its pre-trip size during a trip (the caption band may change height mid-ride: no island may jump,
  // and the routes are not recomputed under a moving boat)
  const frozen = useRef(size);
  if (phase.at === "idle") frozen.current = size;
  const box = frozen.current;
  const fogKey = items.filter((i) => i.kind === "fog").map((i) => i.id).join(",");
  const idKey = items.map((i) => i.id).join(",");
  // fogged journeys are drawn a little smaller, in their own staggered rows (D-053); one layout object per size, so
  // its water grid (data.ts) is built once and shared by every route
  // each plaque measured by its own name (one line where it fits)
  const nameKey = items.map((i) => (i.kind === "home" ? "Monster Island" : i.path.library.kidTitle)).join("|");
  const layout = useMemo(() => {
    const ids = idKey.split(","), titles = nameKey.split("|");
    const names = Object.fromEntries(ids.map((id, i) => [id, titles[i] ?? ""]));
    return oceanLayout(ids, box.w, box.h, HOME, fogKey ? fogKey.split(",") : [], names);
  }, [idKey, fogKey, nameKey, box.w, box.h]);
  const slot = (id: string) => layout.slots.find((s) => s.id === id);
  const bw = boatWidth(layout.island);
  const bh = bw * BOAT_ASPECT;
  const dockAt = (id: string) => {
    const s = slot(id);
    return s ? dockOf(s.art, bw / 2) : { x: 0, y: 0 };
  };
  const docked = dockAt(at);
  const boatXY = (p: { x: number; y: number }, face = 1) => `translate(${p.x - bw / 2}px, ${p.y - bh / 2}px) scaleX(${face})`;
  // D-053: dashed sea routes from Monster Island to every journey island (fogged ones faint), along the channels
  // between the islands; a trip follows its own route, highlighted
  const routeOf = (from: string, to: string): Pt[] => roundRoute(seaRoute(layout, from, to), layout.gap);
  const { network, decor } = useMemo(() => {
    // narrow phones: only the routes you can sail (the faint routes to islands still being built would crowd the water)
    const fogRoutes = layout.w >= 600;
    const network = layout.slots
      .filter((s) => s.id !== HOME && (fogRoutes || !fogKey.split(",").includes(s.id)))
      .map((s) => ({ id: s.id, fog: fogKey.split(",").includes(s.id), pts: routeOf(HOME, s.id) }))
      .map((r) => ({ ...r, d: routeD(r.pts) }));
    return { network, decor: seaDecor(layout, network.map((r) => alongRoute(r.pts, 60))) };
  }, [layout.w, layout.h, fogKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // small islands show the lite picture (no tiny props); bigger ones every detail
  const pic = (id: string) => (layout.island >= 200 ? artUrl(artIdOf(id)) : liteArtUrl(artIdOf(id)));

  const [fog, setFog] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const moved = useRef(false);
  const timers = useRef<number[]>([]);
  const anims = useRef<Animation[]>([]);
  const clearMotion = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    anims.current.forEach((a) => a.cancel());
    anims.current = [];
  };
  useEffect(() => () => clearMotion(), []);
  useEffect(() => void audio.playMusic(OCEAN_MUSIC), []);
  useSpeakOnMount(() => [{ id: firstEver ? "ocean.first" : "ocean.hello" }], () => moved.current);

  const item = (id: string) => items.find((i) => i.id === id);
  const nameOf = (id: string) => {
    const it = item(id);
    return !it || it.kind === "home" ? "Monster Island" : it.path.library.kidTitle;
  };
  const focusIsland = (id: string | null) => window.setTimeout(() => document.querySelector<HTMLElement>(`[data-island="${id}"]`)?.focus({ preventScroll: true }), 0);

  // ------------------------------------------------------------------ arriving, sailing, skipping, calling it off
  const arrive = (to: string) => {
    clearMotion();
    if (to === HOME) {
      setBoatAt(HOME);
      navigate("/today");
      return;
    }
    const it = item(to);
    if (!it || it.kind !== "live") return;
    pickPath(it.path);
    setBoatAt(to);
    navigate("/path");
  };

  const sail = (to: string) => {
    if (phase.at !== "idle") return;
    moved.current = true;
    setFog(null);
    audio.play("whoosh");
    // the caption (and voice) follow the trip at once: never a stale "which island?" or a fog line during the ride
    if (VOICE_LINES["ocean.sail"]) void audio.speak("ocean.sail", { island: nameOf(to) }, { interrupt: true });
    if (reduce) {
      // reduced motion: a short cross-fade, no ride, no rocking
      setPhase({ at: "fade", to });
      timers.current.push(window.setTimeout(() => arrive(to), 220));
      return;
    }
    const route = to === at ? [docked, docked] : routeOf(at, to);
    const ms = to === at ? 900 : sailMs(routeLength(route), !hasSailedTo(to));
    setPhase({ at: "sail", to, ms, route });
    timers.current.push(window.setTimeout(() => arrive(to), ms + 80));
    // keyboard and screen-reader users: focus moves to Skip and the trip is announced
    window.setTimeout(() => document.querySelector<HTMLElement>('[data-testid="ocean-skip"]')?.focus({ preventScroll: true }), 0);
  };

  // start the camera and the boat once the trip is on screen (transforms only, so the compositor can run them)
  useLayoutEffect(() => {
    if (phase.at !== "sail") return;
    const s = slot(phase.to);
    if (!s || !stage.current) return;
    // the boat follows the dashed route (not a straight line), turning to face where it is going
    const pts = phase.to === at ? [docked, docked] : alongRoute(phase.route, 40);
    let face = 1;
    const faces = pts.map((_, i) => {
      const n = pts[Math.min(pts.length - 1, i + 1)]!, q = pts[Math.max(0, i - 1)]!;
      const dx = n.x - q.x;
      if (Math.abs(dx) > 2) face = dx < 0 ? -1 : 1;
      return face;
    });
    // end framed on the island AND its docked boat (both fully in view, the island near the middle, room for Skip)
    const end = dockAt(phase.to);
    const frame = unionBox(s.art, { x: end.x - bw / 2, y: end.y - bh / 2, w: bw, h: bh });
    const cams = cameraPath(pts.length > 2 ? pts : [docked, docked, docked], frame, layout.w, layout.h, 16, bw / 2, 0.8);
    const camAnim = stage.current.animate?.(cams.map((c) => ({ transform: `translate(${c.x}px, ${c.y}px) scale(${c.k})` })), { duration: phase.ms, easing: "linear", fill: "forwards" });
    const boatAnim = boat.current?.animate?.(pts.map((p, i) => ({ transform: boatXY(p, faces[i]) })), { duration: phase.ms, easing: "linear", fill: "forwards" });
    anims.current = [camAnim, boatAnim].filter((x): x is Animation => !!x);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const skip = () => {
    if (phase.at !== "idle") arrive(phase.to);
  };
  const callOff = () => {
    if (phase.at === "idle") return;
    const to = phase.to;
    clearMotion();
    setPhase({ at: "idle" });
    focusIsland(to);
  };

  // back from an island: open zoomed in on it, then zoom out to the whole ocean
  const zoomFrom = useRef<string | null | undefined>(undefined);
  if (zoomFrom.current === undefined) zoomFrom.current = takeZoomOut();
  useLayoutEffect(() => {
    const from = zoomFrom.current;
    if (!from || !size.w || !stage.current) return;
    zoomFrom.current = null;
    const s = slot(from);
    if (s && !reduce) {
      const d = dockOf(s.art, bw / 2);
      const cam = cameraOn(unionBox(s.art, { x: d.x - bw / 2, y: d.y - bh / 2, w: bw, h: bh }), layout.w, layout.h, 4, 0.8);
      const a = stage.current.animate?.(
        [{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})` }, { transform: "translate(0px, 0px) scale(1)" }],
        { duration: 700, easing: "cubic-bezier(.4,0,.2,1)" },
      );
      if (a) anims.current.push(a);
    }
    focusIsland(from);
  }, [size.w]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (zoomFrom.current) return;
    document.getElementById("ocean-title")?.focus({ preventScroll: true });
  }, []);

  // ------------------------------------------------------------------ choosing
  const fogRun = useRef(0);
  const choose = (id: string) => {
    if (phase.at !== "idle") return;
    const it = item(id);
    if (!it) return;
    if (it.kind === "fog") {
      moved.current = true;
      audio.play("tap");
      setFog(id);
      setShake(id);
      const run = ++fogRun.current;
      timers.current.push(window.setTimeout(() => run === fogRun.current && setShake(null), 650));
      if (VOICE_LINES["ocean.soon"]) void audio.speak("ocean.soon", undefined, { interrupt: true });
      return;
    }
    sail(id);
  };
  const closeFog = () => {
    const id = fog;
    setFog(null);
    focusIsland(id);
  };

  // keys: arrows move between islands, Escape closes the fog card or calls off a trip
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (phase.at !== "idle") callOff();
      else if (fog) closeFog();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // re-bound every render: reads the current phase and card
  const lastMove = useRef<{ from: string; to: string; dir: ArrowDir } | null>(null); // ↓ then ↑ comes straight back
  const onArrow = (e: React.KeyboardEvent) => {
    const dir = ARROWS[e.key];
    const from = (e.target as HTMLElement).closest<HTMLElement>("[data-island]")?.dataset.island;
    if (!dir || !from) return;
    const next = nearestInDirection(layout.slots, from, dir, lastMove.current);
    e.preventDefault();
    lastMove.current = next ? { from, to: next, dir } : null;
    if (next) document.querySelector<HTMLElement>(`[data-island="${next}"]`)?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (fog) document.querySelector<HTMLElement>('[data-testid="ocean-card-close"]')?.focus({ preventScroll: true });
  }, [fog]);

  // ------------------------------------------------------------------ drawing
  const moving = phase.at === "sail";
  const px = (b: Box, o: Box = { x: 0, y: 0, w: 0, h: 0 }) => ({ left: b.x - o.x, top: b.y - o.y, width: b.w, height: b.h });
  const target = phase.at !== "idle" ? nameOf(phase.to) : "";
  const fogItem = fog ? item(fog) : undefined;
  // the fog card never covers the island it talks about: beside it on wide screens, above or below it on tall ones
  const cardSide = (b?: Box) => {
    if (!b) return "bottom";
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    return layout.w > layout.h * 1.1 ? (cx < layout.w / 2 ? "right" : "left") : cy > layout.h / 2 ? "top" : "bottom";
  };
  const fontVar = { ["--fs" as string]: `${layout.font}px` };
  const tripD = phase.at === "sail" && phase.to !== at ? routeD(phase.route) : "";

  return (
    <section className={`ocean ${moving ? "is-moving" : ""} ${phase.at === "fade" ? "is-fading" : ""}`} data-testid="path-picker" data-boat={at} data-phase={phase.at} aria-labelledby="ocean-title">
      <h2 id="ocean-title" className="sr-only" tabIndex={-1}>Choose an island</h2>
      <div className="ocean-wrap" ref={wrap}>
        <div className="ocean-stage" ref={stage} style={{ width: layout.w, height: layout.h }} inert={moving || undefined} onKeyDown={onArrow} data-cols={layout.cols} data-rows={layout.rows}>
          <SeaLife decor={decor} />
          <svg className="ocean-sea" width={layout.w} height={layout.h} viewBox={`0 0 ${layout.w} ${layout.h}`} aria-hidden="true" data-testid="ocean-routes">
            {network.map((r) => <path key={r.id} className={`ocean-route ${r.fog ? "fog" : ""}`} d={r.d} data-route={r.id} />)}
            {tripD && <path className="ocean-route trip-shadow" d={tripD} />}
            {tripD && <path className="ocean-route trip" d={tripD} data-testid="ocean-trip" />}
          </svg>
          {layout.slots.map((s) => {
            const it = item(s.id)!;
            const here = at === s.id;
            if (it.kind === "home") {
              const label = `Monster Island: ${today.extra ? "bonus trail" : "today's games"}, ${today.done} of ${today.limit} played.${here ? " Your boat is here." : ""} ${here ? "Go ashore" : "Sail home"}`;
              return (
                <button key={s.id} type="button" className={`ocean-island ocean-home ${firstEver ? "start-here" : ""} ${here ? "here" : ""}`} style={px(s.box)} data-island={HOME} data-testid="ocean-home" aria-label={label} onClick={() => choose(HOME)}>
                  <span className="ocean-art" style={px(s.art, s.box)}><img src={homeUrl} alt="" draggable={false} /></span>
                  <span className={`ocean-plaque lines-${s.lines}`} style={{ ...px(s.plaque, s.box), ...fontVar }} aria-hidden="true">
                    <b>Monster Island</b>
                    <span className={`ocean-dots ${today.extra ? "bonus" : ""}`} data-extra={today.extra ? "true" : "false"}>{today.extra && <i className="plus">+</i>}{Array.from({ length: today.limit }, (_, i) => <i key={i} className={i < today.done ? "on" : ""} />)}</span>
                  </span>
                </button>
              );
            }
            const lib = it.path.library;
            if (it.kind === "fog") {
              return (
                <button key={s.id} type="button" className={`ocean-island fog ${shake === s.id ? "shake" : ""} ${fog === s.id ? "on" : ""}`} style={px(s.box)} data-island={s.id} data-testid={`path-card-${s.id}`} data-kind="fog" aria-label={`${lib.kidTitle}: still being built`} onClick={() => choose(s.id)}>
                  <span className="ocean-art" style={px(s.art, s.box)}>
                    <img src={fogArtUrl(artIdOf(s.id))} alt="" draggable={false} />
                    {/* a small badge: words on roomy islands, the hammer alone on small ones (the plaque and label say the rest) */}
                    <span className={`ocean-building ${s.art.w < 150 ? "icon" : ""}`} aria-hidden="true">
                      <svg viewBox="0 0 24 24"><path d="M4 20 L13 11 M11 7 L17 13 L20 10 L14 4 Z" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      {s.art.w >= 150 && "Being built"}
                    </span>
                  </span>
                  <span className={`ocean-plaque lines-${s.lines} name-only`} style={{ ...px(s.plaque, s.box), ...fontVar }} aria-hidden="true">
                    <b>{lib.kidTitle}</b>
                  </span>
                </button>
              );
            }
            const prog = journeyProgress(it.path, st.paths.by[s.id]?.w, levels);
            const mine = cur === s.id;
            const label = `${lib.kidTitle}: ${it.path.title}. ${prog ? `Stop ${prog.at} of ${prog.total}.` : "Not started yet."}${mine ? " Your journey." : ""}${here ? " Your boat is here." : ""} ${here ? "Go ashore" : "Sail there"}`;
            return (
              <button key={s.id} type="button" className={`ocean-island live ${mine ? "mine" : ""} ${here ? "here" : ""}`} style={{ ...px(s.box), ["--lib-main" as string]: lib.theme.main, ["--lib-deep" as string]: lib.theme.deep }} data-island={s.id} data-testid={`path-card-${s.id}`} data-kind="live" aria-label={label} onClick={() => choose(s.id)}>
                <span className="ocean-art" style={px(s.art, s.box)}><img src={pic(s.id)} alt="" draggable={false} /></span>
                <span className={`ocean-plaque lines-${s.lines}`} style={{ ...px(s.plaque, s.box), ...fontVar }} aria-hidden="true">
                  {mine && (
                    <span className="ocean-flag" title="">
                      <svg viewBox="0 0 24 24"><path d="M6 21 V3" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><path d="M7 4 L19 8 L7 12 Z" fill="var(--lib-main)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
                    </span>
                  )}
                  <b>{lib.kidTitle}</b>
                  <span className="ocean-bar" data-testid={`ocean-progress-${s.id}`} data-at={prog?.at ?? 0} data-total={prog?.total ?? 0}>
                    <i style={{ width: `${prog ? Math.max(6, (100 * prog.at) / prog.total) : 0}%` }} />
                  </span>
                </span>
              </button>
            );
          })}
          <span ref={boat} className="ocean-boat" style={{ width: bw, height: bh, transform: boatXY(docked) }} data-testid={moving ? "ocean-boat-sailing" : "ocean-boat"} aria-hidden="true">
            <span className="boat-face">
              <span className="boat-rock"><Boat monster={monster} /></span>
            </span>
            <svg className="boat-waves" viewBox="0 0 120 30"><path d="M4 18 q8 -8 16 0 t16 0 M84 20 q8 -8 16 0 t16 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></svg>
          </span>
        </div>
      </div>

      {fogItem && fogItem.kind === "fog" && (
        <div className={`ocean-card side-${cardSide(slot(fogItem.id)?.box)}`} role="dialog" aria-labelledby="ocean-card-title" aria-describedby="ocean-card-text" data-testid="ocean-card" data-island={fogItem.id}>
          <div className="ocean-card-head">
            <span className="ocean-card-host" aria-hidden="true"><Critter id={fogItem.path.host} color={fogItem.path.library.theme.main} /></span>
            <div>
              <h3 id="ocean-card-title">{fogItem.path.library.kidTitle}</h3>
              <p className="ocean-card-journey">Still being built</p>
            </div>
          </div>
          <p className="ocean-card-blurb" id="ocean-card-text">This island is still being built. Come back soon!</p>
          <div className="ocean-card-actions">
            <button type="button" className="ocean-btn primary" data-testid="ocean-card-close" onClick={closeFog}>OK</button>
          </div>
        </div>
      )}

      {moving && (
        <button type="button" className="ocean-skip ocean-btn" data-testid="ocean-skip" aria-label={`Skip the boat trip to ${target}`} onClick={skip}>Skip</button>
      )}
      <p className="sr-only" role="status" aria-live="polite" data-testid="ocean-status">{phase.at !== "idle" ? `Sailing to ${target}` : ""}</p>
    </section>
  );
}
