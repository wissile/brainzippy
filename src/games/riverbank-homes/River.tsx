import { HomeArt, Raft } from "./art";
import type { Home } from "./generator";

/**
 * The river journey (round progress): a winding river with one bend per item; Ripple's raft floats one bend downstream
 * for every solved item, and the family at each bend it has passed is home (its home lights up and waves).
 * Decorative (aria-hidden) with a short sr-only line; never a control, so it can never cover one.
 */
const BEND_HOMES: readonly Home[] = ["nest", "burrow", "pond", "hive", "treehole", "log", "nest", "burrow"];

export function RiverTrail({ done, total }: { done: number; total: number }) {
  const n = Math.max(1, total);
  const at = Math.min(done, n);
  const x = (i: number) => 4 + (92 * i) / n;
  return (
    <div className="rh-trail" data-testid="river-trail" data-done={at} data-total={n}>
      <svg className="rh-trail-river" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
        <path d={`M0 10 ${Array.from({ length: n }, (_, i) => `Q${x(i) + 46 / n} ${i % 2 ? 2 : 18} ${x(i + 1)} 10`).join(" ")} L100 10`} fill="none" stroke="#4FA9DA" strokeWidth="7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d={`M0 10 ${Array.from({ length: n }, (_, i) => `Q${x(i) + 46 / n} ${i % 2 ? 2 : 18} ${x(i + 1)} 10`).join(" ")} L100 10`} fill="none" stroke="#BDE8FF" strokeWidth="2" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={`rh-bend ${i < at ? "is-home" : ""}`} style={{ left: `${x(i + 1)}%` }} aria-hidden="true">
          <HomeArt home={BEND_HOMES[i % BEND_HOMES.length]!} />
        </span>
      ))}
      <span className="rh-trail-raft" style={{ left: `${x(at)}%` }} aria-hidden="true"><Raft withRipple /></span>
      <span className="sr-only">{`Ripple's raft: bend ${at} of ${n}.`}</span>
    </div>
  );
}
