"""Original island illustrations for the ocean map and journey islands (docs/PATHS.md, D-041, D-049).

Writes src/paths/islands/art/<id>.svg (viewBox 480x300, flat style), <id>-fog.svg (the same island "still being built":
coloured shore and outline, greyed ground, half-grey landmark, clouds over the middle), home.svg and
src/paths/islands/islands.json: each island's stop band (a polyline in 0..1 island coordinates) and two character spots.

Every journey island has its own outline and ONE big hero landmark (D-049, art-direction review) so it reads on the
zoomed-out ocean, where an island can be ~120 px wide:
  Word Woods   crescent, bay to the north-east, giant storybook, dark pine rim
  Sky School   long thin ribbon, runway, a big plane overhead
  Number Hill  stepped terraces, a counting-block staircase
  Fizz Lab     flask-shaped (round body, narrow neck to the north), a giant bubbling flask, teal
  Code Garden  hard square, grid paths, a giant </> tile
  Wild Shore   curved crescent round a coral reef to the north, a big sea turtle
  Postcard Port long hook with a breakwater, a giant globe, small lighthouse
  Market Square hard hexagon, warm paving, three striped stalls, coin stack
  Calm Cove    ring round a heart-shaped lagoon, lily pads
  Build Yard   rectangle with a notched dock, concrete quay, hazard stripes, a tall crane
  Safety Lookout twin-peaked rock, stone rim, a big shield with a keyhole
Shorelines are drawn with stroke offsets: halo, a 3.5-unit ink rim, sand (or quay/stone), then the ground inset 8 units.
Light comes from the top-left.

Checks (the script fails on any problem):
  - stop bands for 5..8 stops on the ground, clear of trees, signs and landmarks; the monster on a stop clear of signs;
    two character spots on the ground, clear of stops and the monster (as before);
  - unique outlines: filled outlines AND shoreline rings, cropped above the ocean plaque line, compared at phone
    resolution: pairwise IoU below OUTLINE_MAX_IOU / RING_MAX_IOU;
  - one hero per island, at least 40 % of the island's width, inside the picture, above the plaque line, drawn with a
    >= 5-unit outline;
  - fog keeps the shape: every fog cloud sits over the ground, at least its own radius from the shore;
  - every island name fits the narrowest plaque on at most two lines at 13 px.
Run: python3 scripts/gen_islands.py   (standard library only; deterministic)
"""
import json
import itertools
import math
import os
import random

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
ART = os.path.join(ROOT, "src", "paths", "islands", "art")

W, H = 480, 300
INK = "#2B2140"
HS = 5.5           # hero outline width (units): holds at ~150 px
INSET = 8          # ground inset from the land edge (units)
PLAQUE_LINE = 0.95  # the ocean plaque starts here (share of the picture height); src/paths/islands/data.ts
# Islands are drawn in local 480x300 units and placed in the picture at scale S (D-053): the margin holds the cliff,
# the turquoise shallows and little satellite islets. islands.json and every check use picture coordinates.
S, TX, TY = 0.88, 29, 6
CLIFF = 16         # cliff (side thickness) under the coast, local units
to_pic = lambda x, y: (TX + S * x, TY + S * y)


# ------------------------------------------------------------------------------------------- geometry
def ellipse_pts(cx, cy, rx, ry, n=180, sq=2.0, extra=None):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        if sq != 2.0:
            m = (abs(c) ** sq + abs(s) ** sq) ** (-1 / sq)
            c, s = c * m, s * m
        r = 1 + (extra(t) if extra else 0)
        pts.append((cx + rx * r * c, cy + ry * r * s))
    return pts


def g(t, t0, w):
    d = (t - t0 + math.pi) % (2 * math.pi) - math.pi
    return math.exp(-((d / w) ** 2))


def carve(pts, cx, cy, r):
    """Push outline points that fall inside a circle out to its rim: a round bay."""
    out = []
    for x, y in pts:
        d = math.hypot(x - cx, y - cy)
        if d < r:
            k = r / (d or 1)
            x, y = cx + (x - cx) * k, cy + (y - cy) * k
        out.append((x, y))
    return out


def resample(pts, step=4.0, closed=True):
    src = pts + [pts[0]] if closed else pts
    out = []
    for a, b in zip(src, src[1:]):
        n = max(1, int(math.dist(a, b) / step))
        out += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return out


def simplify(pts, tol=0.35):
    """Douglas-Peucker on a closed ring (drawing only; the checks use the exact outline)."""
    if len(pts) < 8:
        return pts

    def dp(a, b):
        if b - a < 2:
            return [pts[a]]
        (x0, y0), (x1, y1) = pts[a], pts[b % len(pts)]
        best, k = -1.0, a
        for i in range(a + 1, b):
            dd = seg_dist(pts[i][0], pts[i][1], (x0, y0), (x1, y1))
            if dd > best:
                best, k = dd, i
        if best <= tol:
            return [pts[a]]
        return dp(a, k) + dp(k, b)

    h = len(pts) // 2
    return dp(0, h) + dp(h, len(pts))


def smooth(pts, k=2, closed=True):
    """Chaikin corner cutting: rounds corners of a hand-drawn polygon."""
    for _ in range(k):
        src = pts + [pts[0]] if closed else pts
        nxt = []
        for a, b in zip(src, src[1:]):
            nxt += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        pts = nxt
    return pts


def round_corners(pts, r=12, n=6):
    """A hard polygon with every corner rounded by a radius-r arc (keeps long straight coasts straight)."""
    out = []
    m = len(pts)
    for i in range(m):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % m]
        d1, d2 = math.dist(p0, p1), math.dist(p1, p2)
        k1, k2 = min(r, d1 / 2) / d1, min(r, d2 / 2) / d2
        a = (p1[0] + (p0[0] - p1[0]) * k1, p1[1] + (p0[1] - p1[1]) * k1)
        b = (p1[0] + (p2[0] - p1[0]) * k2, p1[1] + (p2[1] - p1[1]) * k2)
        for j in range(n + 1):
            t = j / n
            out.append(((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * p1[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * p1[1] + t * t * b[1]))
    return out


def ribbon(spine, widths, n=80):
    """A thick curved band along a spine (hook shapes): left offset, round tip, right offset back, round tail."""
    sp = [spine[0]] + smooth(resample(spine, 6, closed=False), 3, closed=False) + [spine[-1]]
    m = len(sp)
    wid = [widths[0] + (widths[1] - widths[0]) * i / (m - 1) for i in range(m)]
    left, right = [], []
    for i, (x, y) in enumerate(sp):
        a, b = sp[max(0, i - 1)], sp[min(m - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        left.append((x + nx * wid[i] / 2, y + ny * wid[i] / 2))
        right.append((x - nx * wid[i] / 2, y - ny * wid[i] / 2))

    def cap(c, r, a0):
        return [(c[0] + r * math.cos(a0 + math.pi * k / 10), c[1] + r * math.sin(a0 + math.pi * k / 10)) for k in range(1, 10)]

    def ang(i, j):
        return math.atan2(sp[j][1] - sp[i][1], sp[j][0] - sp[i][0])

    tip = cap(sp[-1], wid[-1] / 2, ang(m - 2, m - 1) - math.pi / 2)
    tail = cap(sp[0], wid[0] / 2, ang(1, 0) - math.pi / 2)
    return left + tip[::-1] + right[::-1] + tail[::-1]


def roughen(pts, amp, seed, l1=130.0, l2=58.0):
    """An organic coast: push each outline point along its normal by two slow waves (amp units). Keeps big features."""
    if amp <= 0:
        return pts
    rnd = random.Random(seed)
    p1, p2 = rnd.uniform(0, 6.28), rnd.uniform(0, 6.28)
    m = len(pts)
    out, s = [], 0.0
    for i in range(m):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % m]
        s += math.dist(a, b)
        dx, dy = c[0] - a[0], c[1] - a[1]
        L = math.hypot(dx, dy) or 1
        nx, ny = dy / L, -dx / L
        o = amp * (0.62 * math.sin(2 * math.pi * s / l1 + p1) + 0.38 * math.sin(2 * math.pi * s / l2 + p2))
        out.append((b[0] + nx * o, b[1] + ny * o))
    return out


def heart(cx, cy, w, h, n=90):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x = 16 * math.sin(t) ** 3
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((cx + x / 32 * w, cy + (y + 2) / 30 * h))
    return pts


def inside_poly(pts, x, y):
    c = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i - 1], pts[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def seg_dist(px, py, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L))
    return math.hypot(px - a[0] - t * dx, py - a[1] - t * dy)


class Shape:
    def __init__(self, outer, holes=()):
        self.outer = outer
        self.holes = list(holes)
        self.rings = [outer] + self.holes
        self._edge = {}

    def inside(self, x, y):
        return inside_poly(self.outer, x, y) and not any(inside_poly(h, x, y) for h in self.holes)

    def edge(self, x, y):
        key = (round(x, 1), round(y, 1))
        hit = self._edge.get(key)
        if hit is None:
            hit = self._edge[key] = min(seg_dist(x, y, r[i - 1], r[i]) for r in self.rings for i in range(len(r)))
        return hit

    def ground(self, x, y, pad=0.0):
        """On the ground (land inset by INSET) with `pad` to spare."""
        return self.inside(x, y) and self.edge(x, y) >= INSET + pad

    def d(self):
        # the drawn outline is simplified (0.35 units, under a pixel at any ocean zoom): an outline with thousands of
        # points, stroked six times, made the zoomed ocean rasterise for over a second per frame on tablets
        return "".join("M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in simplify(r)) + "Z" for r in self.rings)

    def bbox(self):
        xs = [p[0] for p in self.outer]
        ys = [p[1] for p in self.outer]
        return min(xs), min(ys), max(xs), max(ys)


def sample(line, n):
    seg = [math.dist(a, b) for a, b in zip(line, line[1:])]
    L = sum(seg)
    out = []
    for i in range(n):
        d = L * i / (n - 1)
        j = 0
        while j < len(seg) - 1 and d > seg[j]:
            d -= seg[j]
            j += 1
        t = d / seg[j] if seg[j] else 0
        a, b = line[j], line[j + 1]
        out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def circle_rect(cx, cy, r, x0, y0, x1, y1):
    nx, ny = max(x0, min(cx, x1)), max(y0, min(cy, y1))
    return math.hypot(cx - nx, cy - ny) < r


R = 16
PX = 2.0 * S          # stage px per local unit on the smallest journey stage (960 px wide)
MON_W, MON_H = 92 / PX, 96 / PX      # the monster standing above the current stop
FIG_W, FIG_H = 92 / PX, 104 / PX     # a person (80 px art + name tag; islands.css .journey-person)
PIN = (-44 / PX, 52 / PX, 44 / PX, 6 / PX)  # PLAY pin directly above the current stop: x ±44 px, y 6..52 px above its top
ROW = 2 * R + PIN[1] + 10  # vertical spacing between the passes of a winding trail (a pin never reaches the pass above)


def monster_box(x, y, r, side):
    """The monster stands beside the current stop (R = right, L = left), feet level with the stop's bottom."""
    if side == "R":
        return (x + r + 1, y + r - MON_H, x + r + 1 + MON_W, y + r)
    return (x - r - 1 - MON_W, y + r - MON_H, x - r - 1, y + r)


PIN_SMALL = (-32 / PX, 40 / PX, 32 / PX, 6 / PX)  # the compact pin of the portrait (tall) trail (.journey.tall)


def pin_box(x, y, r, d="U", PIN=PIN):
    """The PLAY pin: directly above the current stop (U), or below it (D) where the trail climbs and a stop sits above."""
    if d == "D":
        return (x + PIN[0], y + r + PIN[3], x + PIN[2], y + r + PIN[1])
    h = (PIN[1] - PIN[3]) / 2  # beside the stop (R/L): last resort
    if d == "R":
        return (x + r + PIN[3], y - h, x + r + PIN[3] + (PIN[2] - PIN[0]), y + h)
    if d == "L":
        return (x - r - PIN[3] - (PIN[2] - PIN[0]), y - h, x - r - PIN[3], y + h)
    return (x + PIN[0], y - r - PIN[1], x + PIN[2], y - r - PIN[3])


# ------------------------------------------------------------------------------------------- drawing helpers
OBS = []   # (x, y, r, kind) recorded while drawing props: stops keep clear of them
HERO = []  # hero boxes (x0, y0, x1, y1)
SIGNS = []
DET = []   # (x, y, r) of small detail props: on the ground, clear of stops and the hero (checked)


PROP_N = [0]


def movable(kind, x, y, r, svg_):
    """A prop the trail may displace: recorded with an id, its markup wrapped in markers so it can be pruned."""
    PROP_N[0] += 1
    n = PROP_N[0]
    OBS.append((x, y, r, kind, n))
    return f"<!--o{n}-->{svg_}<!--/o{n}-->"


def tree(x, y, s=1.0, c="#5FAE5F", d="#4E9A50"):
    return movable("tree", x, y + 6 * s, 22 * s, tree_svg(x, y, s, c, d))


def tree_svg(x, y, s, c, d):
    return (f'<ellipse cx="{x + 4 * s}" cy="{y + 30 * s}" rx="{16 * s}" ry="{5 * s}" fill="{INK}" opacity="0.12"/>'
            f'<rect x="{x - 4 * s}" y="{y + 6 * s}" width="{8 * s}" height="{24 * s}" rx="{4 * s}" fill="#8B5A3C" stroke="{INK}" stroke-width="2"/>'
            f'<circle cx="{x}" cy="{y}" r="{18 * s}" fill="{c}" stroke="{INK}" stroke-width="2"/><circle cx="{x + 5 * s}" cy="{y + 5 * s}" r="{11 * s}" fill="{d}" opacity="0.5"/>'
            f'<circle cx="{x - 6 * s}" cy="{y - 6 * s}" r="{5 * s}" fill="#fff" opacity="0.3"/>')


def pine(x, y, s=1.0, c="#2F7A40"):
    return movable("tree", x, y, 20 * s, pine_svg(x, y, s, c))


def pine_svg(x, y, s, c):
    return (f'<ellipse cx="{x + 3 * s}" cy="{y + 26 * s}" rx="{13 * s}" ry="{4 * s}" fill="{INK}" opacity="0.12"/>'
            f'<rect x="{x - 3 * s}" y="{y + 14 * s}" width="{6 * s}" height="{12 * s}" fill="#8B5A3C" stroke="{INK}" stroke-width="2"/>'
            f'<path d="M{x} {y - 26 * s} L{x + 16 * s} {y + 16 * s} L{x - 16 * s} {y + 16 * s}Z" fill="{c}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
            f'<path d="M{x} {y - 26 * s} L{x - 16 * s} {y + 16 * s} L{x - 4 * s} {y + 16 * s}Z" fill="#fff" opacity="0.15"/>')


def cloud(x, y, s=1.0, o=0.95):
    return (f'<g opacity="{o}"><ellipse cx="{x}" cy="{y}" rx="{30 * s}" ry="{13 * s}" fill="#fff"/>'
            f'<circle cx="{x - 12 * s}" cy="{y - 8 * s}" r="{12 * s}" fill="#fff"/><circle cx="{x + 8 * s}" cy="{y - 12 * s}" r="{15 * s}" fill="#fff"/></g>')


def signpost(x, y, ch, color="#1F6B2B"):
    SIGNS.append((x, y - 10, 20))
    return (f'<rect x="{x - 2}" y="{y - 4}" width="4" height="22" fill="#8B5A3C" stroke="{INK}" stroke-width="1.5"/><rect x="{x - 14}" y="{y - 26}" width="28" height="24" rx="6" fill="#fff" stroke="{INK}" stroke-width="2.5"/>'
            f'<text x="{x}" y="{y - 8}" font-family="Baloo 2, Nunito, Arial Rounded MT Bold, Arial, sans-serif" font-weight="800" font-size="17" text-anchor="middle" fill="{color}">{ch}</text>')


# ---- small detail props (D-053): registered in DET (checked: on the ground, clear of stops and the hero) and OBS
def det(x, y, r, svg_):
    DET.append((x, y, r))
    return movable("detail", x, y, r, svg_)


def bush(x, y, s=1.0, c="#4FA85A"):
    return det(x, y, 12 * s, f'<g stroke="{INK}" stroke-width="1.8"><circle cx="{x - 7 * s}" cy="{y + 2 * s}" r="{7 * s}" fill="{c}"/><circle cx="{x + 7 * s}" cy="{y + 2 * s}" r="{7 * s}" fill="{c}"/>'
                                    f'<circle cx="{x}" cy="{y - 4 * s}" r="{8.5 * s}" fill="{c}"/></g><circle cx="{x - 3 * s}" cy="{y - 7 * s}" r="{2.6 * s}" fill="#fff" opacity="0.35"/>')


def rock(x, y, s=1.0, c="#B7AEA4"):
    return det(x, y, 9 * s, f'<path d="M{x - 10 * s} {y + 4 * s} Q{x - 9 * s} {y - 7 * s} {x - 1 * s} {y - 8 * s} Q{x + 9 * s} {y - 7 * s} {x + 10 * s} {y + 4 * s}Z" fill="{c}" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round"/>'
                                   f'<path d="M{x - 5 * s} {y - 4 * s} Q{x - 2 * s} {y - 6 * s} {x + 1 * s} {y - 6 * s}" stroke="#fff" stroke-width="1.6" opacity="0.5" fill="none" stroke-linecap="round"/>')


def flowers(x, y, cols=("#FF8FB1", "#FFD43B", "#B79CFF")):
    return det(x, y, 8, "".join(f'<circle cx="{x + dx}" cy="{y + dy}" r="2.8" fill="{c}" stroke="{INK}" stroke-width="0.9"/>' for (dx, dy), c in zip([(-5, 1), (0, -4), (5, 2), (1, 4)], cols * 2)))


def pond(x, y, rx, ry, c="#7FD6E8"):
    return det(x, y, max(rx, ry), f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}" stroke="{INK}" stroke-width="2"/><ellipse cx="{x - rx * 0.3}" cy="{y - ry * 0.35}" rx="{rx * 0.35}" ry="{ry * 0.2}" fill="#fff" opacity="0.5"/>')


def lamp(x, y):
    return det(x, y - 10, 8, f'<rect x="{x - 1.6}" y="{y - 22}" width="3.2" height="24" fill="#5A4636"/><circle cx="{x}" cy="{y - 25}" r="8" fill="#FFE27A" opacity="0.45"/><rect x="{x - 5}" y="{y - 30}" width="10" height="10" rx="2.5" fill="#FFD43B" stroke="{INK}" stroke-width="1.8"/>')


def books(x, y):
    cols = ["#E5484D", "#5B3FC4", "#2EC4B6"]
    return det(x, y - 6, 10, "".join(f'<rect x="{x - 9 + (k % 2) * 2}" y="{y - 6 * (k + 1)}" width="18" height="6" rx="1.5" fill="{cols[k]}" stroke="{INK}" stroke-width="1.5"/>' for k in range(3)))


def crate(x, y, c="#C9935F"):
    return det(x, y - 8, 10, f'<rect x="{x - 9}" y="{y - 17}" width="18" height="17" rx="2" fill="{c}" stroke="{INK}" stroke-width="1.8"/><path d="M{x - 9} {y - 17} L{x + 9} {y} M{x + 9} {y - 17} L{x - 9} {y}" stroke="{INK}" stroke-width="1.2" opacity="0.5"/>')


def shell(x, y, c="#FFBE98"):
    return det(x, y, 6, f'<path d="M{x - 6} {y + 3} Q{x} {y - 9} {x + 6} {y + 3}Z" fill="{c}" stroke="{INK}" stroke-width="1.4"/><path d="M{x} {y + 3} L{x} {y - 4} M{x - 3} {y + 3} L{x - 2} {y - 2} M{x + 3} {y + 3} L{x + 2} {y - 2}" stroke="{INK}" stroke-width="0.8" opacity="0.5"/>')


def starfish(x, y, c="#FF9F43"):
    pts = " ".join(f"{x + (7 if i % 2 == 0 else 3) * math.cos(-math.pi / 2 + i * math.pi / 5):.1f},{y + (7 if i % 2 == 0 else 3) * math.sin(-math.pi / 2 + i * math.pi / 5):.1f}" for i in range(10))
    return det(x, y, 7, f'<polygon points="{pts}" fill="{c}" stroke="{INK}" stroke-width="1.3" stroke-linejoin="round"/>')


def islet(x, y, rx, ry, kind="grass", seed=0):
    """A little satellite islet (local units), drawn as its own chunky tile: shallows, cliff, beach, a bush or rocks."""
    pts = roughen(resample(ellipse_pts(x, y, rx, ry, n=48)), min(rx, ry) * 0.12, seed, 30, 14)
    d = "M" + " L".join(f"{px:.1f} {py:.1f}" for px, py in pts) + "Z"
    if kind == "rocks":
        return (f'<ellipse cx="{x}" cy="{y + 6}" rx="{rx + 10}" ry="{ry + 7}" fill="{SHALLOW}" opacity="0.9"/>'
                f'<path d="M{x - rx} {y + 5} Q{x - rx * 0.9} {y - ry * 1.3} {x - rx * 0.1} {y - ry * 1.4} Q{x + rx * 0.4} {y - ry * 1.1} {x + rx * 0.3} {y - ry * 0.2} Q{x + rx} {y - ry * 0.9} {x + rx} {y + 5}Z" fill="#B7AEA4" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
                f'<path d="M{x - rx * 0.6} {y - ry * 0.6} Q{x - rx * 0.4} {y - ry * 1.1} {x - rx * 0.05} {y - ry * 1.15}" stroke="#fff" stroke-width="2" opacity="0.5" fill="none" stroke-linecap="round"/>')
    top = "#A6DC93" if kind == "grass" else "#F6E3A8"
    out = (f'<path d="{d}" fill="{SHALLOW}" stroke="{SHALLOW}" stroke-width="18" stroke-linejoin="round" opacity="0.95" transform="translate(0 3)"/>'
           f'<path d="{d}" fill="#C08B55" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round" transform="translate(0 6)"/>'
           f'<path d="{d}" fill="#F6E3A8" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round"/>')
    if kind == "grass":
        out += f'<ellipse cx="{x}" cy="{y - ry * 0.1}" rx="{rx * 0.7}" ry="{ry * 0.62}" fill="{top}"/>'
        out += f'<g stroke="{INK}" stroke-width="1.6"><circle cx="{x - 4}" cy="{y - 2}" r="{min(rx, ry) * 0.38}" fill="#4FA85A"/><circle cx="{x + 5}" cy="{y}" r="{min(rx, ry) * 0.3}" fill="#5FAE5F"/></g>'
    return out


def hero(x0, y0, x1, y1):
    HERO.append((x0, y0, x1, y1))
    return ""


def svg(body, w=W, h=H, defs=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{defs}{body}</svg>'


SHALLOW, SHALLOW_OUT = "#8FE3D9", "#C2F0EA"


def shore(shape, sand="#F6E3A8", halo=None, lagoon=None, cliff="#C08B55"):
    """The island as a chunky tile (D-053): turquoise shallows, a cliff side under the south-facing coast, the beach
    with its ink rim and a wet edge. `halo` tints the shallows (None = turquoise)."""
    d = shape.d()
    sh_in = halo or SHALLOW
    out = (f'<path d="{d}" fill="{SHALLOW_OUT}" fill-rule="evenodd" stroke="{SHALLOW_OUT}" stroke-width="64" stroke-linejoin="round" opacity="0.6" transform="translate(0 {CLIFF / 2})"/>'
           f'<path d="{d}" fill="{sh_in}" fill-rule="evenodd" stroke="{sh_in}" stroke-width="42" stroke-linejoin="round" opacity="0.95" transform="translate(0 {CLIFF / 2})"/>')
    if lagoon:
        out += "".join(f'<path d="M' + " L".join(f"{x:.1f} {y:.1f}" for x, y in h) + f'Z" fill="{lagoon}"/>' for h in shape.holes)
    # the cliff: the coast shifted down, with its own ink rim, and a darker strata line
    out += (f'<g transform="translate(0 {CLIFF})"><path d="{d}" fill="{cliff}" fill-rule="evenodd" stroke="{INK}" stroke-width="26" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="{cliff}" fill-rule="evenodd" stroke="{cliff}" stroke-width="19" stroke-linejoin="round"/></g>'
            f'<path d="{d}" fill="none" stroke="#7A5232" stroke-width="10" stroke-linejoin="round" opacity="0.35" transform="translate(0 {CLIFF * 0.75})"/>'
            f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round" opacity="0.25" transform="translate(0 {CLIFF * 0.45})"/>')
    out += f'<path d="{d}" fill="{sand}" fill-rule="evenodd" stroke="{INK}" stroke-width="26" stroke-linejoin="round"/>'
    out += f'<path d="{d}" fill="{sand}" fill-rule="evenodd" stroke="{sand}" stroke-width="19" stroke-linejoin="round"/>'
    # a lighter wet edge on the sand, light from the top-left
    out += f'<path d="{d}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" opacity="0.4" transform="translate(-2 -2)"/>'
    return out


RIM = "<!--rim-->"  # where the ground's fill ends and its props begin: the fog keeps the sand rim in colour


def ground(shape, grass, sand="#F6E3A8"):
    d = shape.d()
    # top light: a soft highlight from the top-left over the ground (the gradient lives in the picture's defs)
    return (f'<path d="{d}" fill="{grass}" fill-rule="evenodd"/><path d="{d}" fill="url(#toplight)" fill-rule="evenodd"/>' + RIM
            + f'<path d="{d}" fill="none" stroke="{sand}" stroke-width="{2 * INSET}" stroke-linejoin="round"/>' + RIM)


islands = {}   # id -> dict(shape, shore, ground, hero, line, prefs, extra, accent)


def fill_clusters(k, shape, line, n=24, seed=0):
    """Richness without clutter (D-053): small bush/tree/rock clusters on free ground only: clear of every stop, the
    monster and PLAY pin above any stop, the hero, signs and other props. Deterministic; goes into the detail layer."""
    r_stop = 22
    stops = band_stops(islands[k])
    boxes = [pin_box(x, y, r_stop) for x, y in stops]
    taken = [(o[0], o[1], o[2]) for o in OBS] + [(x, y, r) for x, y, r in DET] + [(x, y, r + 6) for x, y, r in SIGNS]
    cand = []
    for gy in range(20, 290, 6):
        for gx in range(20, 470, 6):
            if not shape.ground(gx, gy, 14):
                continue
            if any(math.dist((gx, gy), p) < r_stop + 20 for p in stops):
                continue
            if any(circle_rect(gx, gy, 16, *b) for b in boxes) or any(circle_rect(gx, gy, 28, *h) for h in HERO):
                continue
            if any(math.dist((gx, gy), t[:2]) < t[2] + 18 for t in taken):
                continue
            cand.append((gx, gy))
    rnd = random.Random(f"{k}-{seed}")
    out, picked = "", []
    while cand and len(picked) < n:
        c = rnd.choice(cand) if not picked else max(cand, key=lambda q: min(math.dist(q, p) for p in picked) + rnd.uniform(0, 8))
        picked.append(c)
        cand = [q for q in cand if math.dist(q, c) > 26]
        x, y = c
        kind = rnd.choice(["bushes", "bushes", "trees", "trees", "grove", "rocks", "flowers"])
        if kind == "bushes":
            out += bush(x - 7, y + 2, rnd.uniform(0.6, 0.85)) + bush(x + 8, y - 2, rnd.uniform(0.5, 0.7))
        elif kind == "trees":
            out += tree(x - 6, y - 10, rnd.uniform(0.45, 0.6)) + bush(x + 9, y + 4, 0.55)
        elif kind == "grove":
            out += tree(x - 9, y - 8, 0.5) + tree(x + 8, y - 12, 0.58) + tree(x, y - 2, 0.42)
        elif kind == "flowers":
            out += flowers(x - 5, y) + flowers(x + 6, y + 4)
        else:
            out += rock(x - 5, y + 2, 0.8) + rock(x + 7, y + 4, 0.55)
    return out


HERO_PARTS = {  # the landmark's real footprint where its box is mostly open ground (the trail may pass under a crane's jib)
    "build-yard": [(180, 22, 420, 52), (204, 22, 260, 174), (324, 90, 420, 112)],
}


def done(k, shape, shore_svg, ground_svg, hero_svg, line, prefs, extra=(), detail="", islets=()):
    """detail: small themed props (dropped in the -lite picture used on small screens); islets: satellite islets/rocks."""
    islands[k] = dict(shape=shape, shore=shore_svg, ground=ground_svg, hero=hero_svg, line=line, prefs=prefs, extra=list(extra),
                      obs=OBS[:], heroes=HERO[:], parts=HERO_PARTS.get(k, HERO[:]), signs=SIGNS[:], detail=detail, dets=DET[:], islets=list(islets))
    OBS.clear()
    HERO.clear()
    SIGNS.clear()
    DET.clear()


# ------------------------------------------------------------------------------------------- the islands
# --- Word Woods (English): a crescent round a bay to the north-east, a dark pine rim and a giant open storybook
sh = Shape(resample(roughen(resample(carve(ellipse_pts(236, 152, 212, 122), 384, 44, 104)), 6, 11)))
gr = ground(sh, "#9FD88E")
gr += "".join(pine(x, y, s, "#245E33") for x, y, s in [(62, 140, 1.0), (66, 214, 1.0), (122, 236, .95), (176, 256, .85), (300, 254, .85), (360, 238, .9)])
gr += signpost(82, 250, "A") + signpost(350, 248, "b")
hx, hy = 186, 80  # book centre
hb = (f'<g transform="translate({hx} {hy}) scale(1.35)">'
      f'<path d="M-66 30 L-66 -28 Q-33 -46 0 -30 Q33 -46 66 -28 L66 30 Q33 16 0 32 Q-33 16 -66 30Z" fill="#5B3FC4" stroke="{INK}" stroke-width="{HS / 1.35:.2f}" stroke-linejoin="round"/>'
      f'<path d="M-58 22 L-58 -32 Q-29 -46 0 -34 L0 26 Q-29 12 -58 22Z" fill="#fff" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
      f'<path d="M58 22 L58 -32 Q29 -46 0 -34 L0 26 Q29 12 58 22Z" fill="#FFF8E6" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
      + "".join(f'<path d="M-50 {-22 + 10 * k} Q-28 {-30 + 10 * k} -8 {-24 + 10 * k}" stroke="#B9AEDB" stroke-width="3" fill="none" stroke-linecap="round"/>' for k in range(4))
      + f'<text x="29" y="-2" font-family="Baloo 2, Nunito, Arial Rounded MT Bold, Arial, sans-serif" font-weight="800" font-size="24" text-anchor="middle" fill="#1F6B2B">Aa</text>'
      f'<path d="M22 24 L22 42 L28 36 L34 42 L34 22" fill="#FF6B6B" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/></g>')
hb += hero(hx - 92, hy - 62, hx + 92, hy + 56)
dt = books(300, 152) + books(206, 152) + lamp(348, 160) + bush(404, 168, .8) + flowers(150, 150) + pond(262, 160, 12, 7) + rock(70, 104, .8)
done("word-woods", sh, shore(sh), gr, hb,
     [(96, 176), (150, 190), (206, 200), (262, 204), (318, 198), (372, 184)], [(300, 150), (130, 150)],
     extra=[], detail=dt, islets=[(406, 62, 24, 14, "grass"), (24, 30, 14, 10, "rocks"), (456, 258, 13, 9, "rocks")])

# --- Sky School (Pilot): a long thin ribbon island, a runway down its length, a big plane flying over it
sh = Shape(resample(roughen(resample(ellipse_pts(240, 182, 220, 78, sq=2.6)), 4, 12)))
gr = ground(sh, "#B8E59C")
gr += f'<rect x="96" y="164" width="296" height="40" rx="20" fill="#8C93A8" stroke="{INK}" stroke-width="2.5"/>'
gr += "".join(f'<rect x="{x}" y="182" width="18" height="4" rx="2" fill="#fff"/>' for x in range(120, 372, 30))
gr += f'<rect x="64" y="150" width="20" height="44" rx="3" fill="#E9EEF5" stroke="{INK}" stroke-width="2.5"/><rect x="56" y="134" width="36" height="20" rx="5" fill="#9DD6F5" stroke="{INK}" stroke-width="2.5"/>'
gr += f'<path d="M396 160 Q420 130 444 160Z" fill="#E5484D" stroke="{INK}" stroke-width="2.5"/><rect x="410" y="146" width="20" height="14" rx="2" fill="#5A2730"/>'
gr += tree(156, 226, .7) + tree(330, 228, .7)
hb = (f'<path d="M96 110 Q130 96 160 86" stroke="#fff" stroke-width="5" stroke-dasharray="2 11" stroke-linecap="round" fill="none"/>'
      f'<g transform="translate(250 72) rotate(-10) scale(1.75)">'
      f'<path d="M-48 0 Q-48 -10 -34 -10 L30 -10 Q48 -10 50 0 Q48 10 30 10 L-34 10 Q-48 10 -48 0Z" fill="#fff" stroke="{INK}" stroke-width="{HS / 1.75:.2f}"/>'
      f'<path d="M-6 -9 L8 -36 L20 -36 L14 -9Z M-6 9 L8 36 L20 36 L14 9Z" fill="#E5484D" stroke="{INK}" stroke-width="{HS / 1.75:.2f}" stroke-linejoin="round"/>'
      f'<path d="M-44 -7 L-50 -26 L-38 -26 L-30 -9Z" fill="#E5484D" stroke="{INK}" stroke-width="{HS / 1.75:.2f}" stroke-linejoin="round"/>'
      + "".join(f'<circle cx="{cx}" cy="-2" r="4" fill="#9DD6F5" stroke="{INK}" stroke-width="1.6"/>' for cx in (34, 22, 10, -2))
      + '</g>')
hb += hero(158, 8, 344, 130)
dt = det(430, 196, 8, f'<rect x="428" y="176" width="3" height="24" fill="{INK}"/><path d="M431 178 L450 182 L448 190 L431 192Z" fill="#FF9F43" stroke="{INK}" stroke-width="1.5"/><path d="M437 179 L441 180 L441 191 L437 191Z" fill="#fff"/>') + "".join(det(x, 214, 5, f'<path d="M{x - 5} 218 L{x} 206 L{x + 5} 218Z" fill="#FF9F43" stroke="{INK}" stroke-width="1.4"/>') for x in (96, 392)) + bush(206, 240, .8) + flowers(266, 238) + rock(60, 210, .8)
done("sky-school", sh, shore(sh), gr, hb, [(104, 184), (358, 184)], [(52, 206), (410, 214)], detail=dt, islets=[(58, 52, 22, 13, "grass"), (444, 74, 13, 9, "rocks"), (40, 280, 12, 8, "rocks")])

# --- Number Hill (Maths): stepped terraces rising to the north, a giant counting-block staircase
# a staircase of terraces climbing from the south-east to a high cliff in the north-west
tiers = [(W - x, y) for x, y in [(36, 268), (36, 204), (118, 204), (118, 148), (206, 148), (206, 92), (294, 92), (294, 38), (444, 38), (444, 268)]][::-1]
sh = Shape(resample(roughen(resample(round_corners(tiers, 14)), 1.5, 13)))
gr = ground(sh, "#C9E59A")
for y0, x0, x1 in [(204, 48, 432), (148, 48, 350), (92, 48, 262)]:  # terrace steps (a darker band at each cliff)
    gr += f'<path d="M{x0} {y0} L{x1} {y0}" stroke="#9ACB6E" stroke-width="7" stroke-linecap="round"/><path d="M{x0} {y0 + 4} L{x1} {y0 + 4}" stroke="{INK}" stroke-width="1.6" opacity="0.25" stroke-linecap="round"/>'
cols = ["#FF9F43", "#FFD43B", "#2EC4B6", "#8E6CEF", "#FF6B6B"]
hb = ""
B, X0, Y0 = 28, 60, 150  # block size, left edge, base line
for i, n in enumerate([1, 2, 3, 4, 3, 2]):
    for k in range(n):
        hb += f'<rect x="{X0 + B * i}" y="{Y0 - B * (k + 1)}" width="{B}" height="{B}" rx="5" fill="{cols[k]}" stroke="{INK}" stroke-width="{HS}"/>'
        hb += f'<rect x="{X0 + B * i + 5}" y="{Y0 - B * (k + 1) + 5}" width="{B * 0.35:.0f}" height="4" rx="2" fill="#fff" opacity="0.5"/>'
hb += f'<rect x="{X0 + 3 * B + 14}" y="{Y0 - 4 * B - 28}" width="3" height="26" fill="{INK}"/><path d="M{X0 + 3 * B + 17} {Y0 - 4 * B - 27} L{X0 + 3 * B + 36} {Y0 - 4 * B - 21} L{X0 + 3 * B + 17} {Y0 - 4 * B - 15}Z" fill="#FF9F43" stroke="{INK}" stroke-width="2"/>'
hb += hero(X0 - 4, Y0 - 4 * B - 30, X0 + 6 * B + 4, Y0 + 3)
dt = det(306, 176, 20, f'<rect x="286" y="160" width="40" height="30" rx="3" fill="#C9935F" stroke="{INK}" stroke-width="2"/>' + "".join(f'<path d="M290 {166 + 8 * r} L322 {166 + 8 * r}" stroke="{INK}" stroke-width="1.2"/>' + "".join(f'<circle cx="{294 + 6 * b + (r % 2) * 3}" cy="{166 + 8 * r}" r="2.8" fill="{["#FF6B6B", "#FFD43B", "#2EC4B6"][r]}" stroke="{INK}" stroke-width="0.8"/>' for b in range(3)) for r in range(3))) + flowers(254, 122) + bush(424, 214, .8) + rock(46, 248, .8) + det(226, 196, 10, "".join(f'<rect x="{218 + 9 * i}" y="{188 + (i % 2) * 2}" width="9" height="9" rx="2" fill="{["#FF9F43", "#2EC4B6", "#8E6CEF"][i]}" stroke="{INK}" stroke-width="1.2"/>' for i in range(3)))
done("number-hill", sh, shore(sh), gr, hb, [(W - x, y) for x, y in [(70, 238), (124, 236), (178, 230), (232, 220), (290, 214), (348, 216), (404, 222)]][::-1], [(320, 180), (390, 180)],
     extra=[], detail=dt, islets=[(404, 62, 24, 14, "grass"), (446, 150, 13, 9, "rocks")])

# --- Fizz Lab (Science): a flask-shaped island (round body, narrow neck to the north), a giant bubbling flask, teal
# the body is an ellipse; the upper arc between x 200..280 is replaced by a neck with a lip reaching y 22
outline = resample(ellipse_pts(240, 180, 206, 94))
neckpts = [(206, 100), (210, 56), (196, 40), (198, 24), (282, 24), (284, 40), (270, 56), (274, 100)]
o2 = []
inserted = False
for x, y in outline:
    if y < 150 and 200 < x < 280:
        if not inserted:
            o2 += neckpts[::-1] if x > 240 else neckpts
            inserted = True
        continue
    o2.append((x, y))
sh = Shape(resample(roughen(resample(smooth(o2, 2)), 4, 14)))
gr = ground(sh, "#A9D78E")
gr += f'<path d="M210 38 L270 38" stroke="#2EC4B6" stroke-width="10" stroke-linecap="round" opacity="0.6"/>'
for x, y in [(400, 206), (414, 214)]:
    gr += f'<path d="M{x} {y} L{x + 7} {y - 22} L{x + 14} {y}Z" fill="#B79CFF" stroke="{INK}" stroke-width="2"/>'
gr += tree(110, 140, .75) + tree(372, 140, .75)
hb = '<g transform="translate(0 9.4) scale(1 0.82)">' + (f'<path d="M226 52 L226 92 Q160 104 156 146 Q156 196 240 196 Q324 196 324 146 Q320 104 254 92 L254 52Z" fill="#E6F7FF" stroke="{INK}" stroke-width="{HS}" stroke-linejoin="round"/>'
      f'<path d="M160 140 Q240 124 320 140 Q322 192 240 192 Q158 192 160 140Z" fill="#2EC4B6"/>'
      f'<path d="M180 120 Q172 138 178 156" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.8"/>'
      f'<rect x="218" y="40" width="44" height="14" rx="4" fill="#B6A28C" stroke="{INK}" stroke-width="{HS}"/>'
      + "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{INK}" stroke-width="2.5"/>' for x, y, r, c in [(300, 44, 7, "#2EC4B6"), (314, 28, 5, "#FF8FB1"), (302, 15, 5.5, "#8E6CEF"), (256, 168, 6, "#fff"), (220, 176, 4.5, "#fff"), (282, 154, 4, "#fff")])
      + '') + '</g>'
hb += hero(152, 8, 328, 172)
dt = det(100, 176, 12, f'<rect x="88" y="182" width="24" height="5" rx="2" fill="#B6A28C" stroke="{INK}" stroke-width="1.4"/>' + "".join(f'<rect x="{90 + 7 * i}" y="168" width="5" height="16" rx="2.5" fill="#E6F7FF" stroke="{INK}" stroke-width="1.2"/><rect x="{90 + 7 * i}" y="{176 - 2 * i}" width="5" height="{8 + 2 * i}" rx="2.5" fill="{["#FF8FB1", "#2EC4B6", "#FFD43B"][i]}"/>' for i in range(3))) + "".join(det(x, y, r + 1, f'<circle cx="{x}" cy="{y}" r="{r}" fill="#E6F7FF" stroke="{INK}" stroke-width="1.2" opacity="0.9"/>') for x, y, r in [(356, 180, 4), (364, 170, 3), (350, 166, 2.5)]) + rock(62, 200, .8) + bush(424, 176, .7)
done("fizz-lab", sh, shore(sh), gr, hb, [(90, 210), (140, 226), (195, 236), (240, 238), (285, 236), (340, 226), (390, 210)], [(110, 180), (380, 180)],
     extra=[(414, 200, 14)], detail=dt, islets=[(66, 60, 22, 13, "grass"), (424, 62, 13, 9, "rocks"), (456, 270, 12, 8, "rocks")])

# --- Code Garden (Coding): a hard square island, grid paths, a giant </> tile
sh = Shape(resample(roughen(resample(ellipse_pts(240, 152, 196, 120, sq=10)), 1.2, 15)))
gr = ground(sh, "#BCE384")
for x in (120, 200, 280, 360):
    gr += f'<path d="M{x} 46 L{x} 262" stroke="#E7F2C8" stroke-width="9" stroke-linecap="round"/>'
for y in (110, 170, 230):
    gr += f'<path d="M60 {y} L420 {y}" stroke="#E7F2C8" stroke-width="9" stroke-linecap="round"/>'
for x, y in [(64, 52), (366, 52), (64, 240), (366, 240)]:
    gr += f'<rect x="{x}" y="{y}" width="50" height="20" rx="5" fill="#8DC45C" stroke="{INK}" stroke-width="1.5"/>'
hb = (f'<rect x="146" y="22" width="188" height="104" rx="18" fill="#FFD43B" stroke="{INK}" stroke-width="{HS}"/><rect x="149" y="108" width="182" height="15" rx="7" fill="#E6B800"/>'
      f'<path d="M206 46 L178 72 L206 98 M274 46 L302 72 L274 98 M254 40 L226 104" stroke="{INK}" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
hb += hero(143, 19, 337, 129)
dt = "".join(det(x, y, 9, f'<rect x="{x - 8}" y="{y - 8}" width="16" height="16" rx="3" fill="#E7F2C8" stroke="{INK}" stroke-width="1.5"/><text x="{x}" y="{y + 4.5}" font-family="Baloo 2, Nunito, Arial Rounded MT Bold, Arial, sans-serif" font-weight="800" font-size="12" text-anchor="middle" fill="#46650E">{t}</text>') for x, y, t in [(80, 130, "1"), (400, 130, "0"), (240, 250, "{}")]) + flowers(130, 244) + flowers(350, 246)
done("code-garden", sh, shore(sh), gr, hb, [(72, 196), (132, 200), (192, 204), (252, 206), (312, 204), (372, 200), (408, 196)], [(80, 150), (400, 150)], detail=dt, islets=[(6, 22, 12, 8, "rocks"), (470, 272, 12, 8, "rocks")])

# --- Wild Shore (Nature): a long curved crescent round a coral reef to the north, a big sea turtle swimming in the reef
sh = Shape(resample(roughen(resample(carve(ellipse_pts(240, 150, 216, 124), 240, -46, 182)), 6, 16)))
gr = ground(sh, "#A6DC93", "#F3E0A0")
gr += tree(70, 108, .8) + tree(410, 108, .8)
gr += "".join(f'<circle cx="{x}" cy="{y}" r="5" fill="#FF8FB1" stroke="{INK}" stroke-width="1.5"/>' for x, y in [(120, 230), (360, 230)])
hb = ""
for x, y, s, c in [(150, 70, 1.2, "#FF8FB1"), (330, 66, 1.2, "#FF9F43"), (178, 40, .9, "#B79CFF"), (304, 38, .9, "#FF8FB1")]:  # coral in the reef
    hb += (f'<path d="M{x} {y + 18 * s} L{x} {y} M{x} {y + 8 * s} Q{x - 10 * s} {y + 4 * s} {x - 12 * s} {y - 8 * s} M{x} {y + 6 * s} Q{x + 10 * s} {y} {x + 12 * s} {y - 10 * s}" '
           f'stroke="{INK}" stroke-width="{10 * s}" stroke-linecap="round" fill="none"/>'
           f'<path d="M{x} {y + 18 * s} L{x} {y} M{x} {y + 8 * s} Q{x - 10 * s} {y + 4 * s} {x - 12 * s} {y - 8 * s} M{x} {y + 6 * s} Q{x + 10 * s} {y} {x + 12 * s} {y - 10 * s}" '
           f'stroke="{c}" stroke-width="{6 * s}" stroke-linecap="round" fill="none"/>')
hb += (f'<g transform="translate(240 84) scale(1.95)">'
       f'<ellipse cx="-20" cy="16" rx="11" ry="6" fill="#7CCB7C" stroke="{INK}" stroke-width="2"/><ellipse cx="20" cy="16" rx="11" ry="6" fill="#7CCB7C" stroke="{INK}" stroke-width="2"/>'
       f'<ellipse cx="-22" cy="-14" rx="12" ry="6" fill="#7CCB7C" stroke="{INK}" stroke-width="2" transform="rotate(-25 -22 -14)"/><ellipse cx="22" cy="-14" rx="12" ry="6" fill="#7CCB7C" stroke="{INK}" stroke-width="2" transform="rotate(25 22 -14)"/>'
       f'<ellipse rx="27" ry="20" fill="#5FAE5F" stroke="{INK}" stroke-width="{HS / 1.95:.2f}"/><path d="M-14 -9 L0 -15 L14 -9 L14 7 L0 13 L-14 7Z" fill="#3F8F4F" stroke="#2F7A40" stroke-width="1"/>'
       f'<circle cx="0" cy="-27" r="9" fill="#7CCB7C" stroke="{INK}" stroke-width="{HS / 1.95:.2f}"/><circle cx="-3.5" cy="-30" r="1.8" fill="{INK}"/><circle cx="3.5" cy="-30" r="1.8" fill="{INK}"/></g>')
hb += hero(130, 10, 350, 130)
dt = shell(200, 258) + starfish(300, 258) + bush(150, 178, .8) + bush(330, 184, .8) + rock(240, 196, .8) + shell(120, 246, "#FF8FB1")
done("wild-shore", sh, shore(sh, "#F3E0A0", "#B5EFE0"), gr, hb, [(92, 196), (144, 222), (200, 236), (256, 238), (312, 228), (362, 206)], [(60, 160), (300, 250)], detail=dt, islets=[(30, 272, 12, 8, "rocks"), (452, 270, 20, 12, "grass")])

# --- Postcard Port (Geography): a long hook with a breakwater, a giant globe, a small lighthouse on the point
sh = Shape(resample(roughen(resample(ribbon([(86, 214), (150, 224), (264, 222), (356, 196), (410, 140), (414, 86), (384, 52)], (112, 72))), 4, 17)))
gr = ground(sh, "#B4DE95")
gr += "".join(f'<ellipse cx="{x}" cy="{y}" rx="9" ry="7" fill="#A79A8E" stroke="{INK}" stroke-width="2"/>' for x, y in [(352, 36), (330, 40), (308, 46), (286, 52), (264, 60)])  # breakwater
gr += (f'<path d="M376 40 L380 6 L390 6 L394 40Z" fill="#fff" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M377.5 28 L392.5 28 L392 18 L378 18Z" fill="#E5484D"/>'
       f'<rect x="378" y="0" width="14" height="8" rx="2" fill="#FFD43B" stroke="{INK}" stroke-width="2"/>')
for i, c in enumerate(["#FFBE98", "#9DD6F5", "#FFE27A"]):  # harbour houses
    x = 300 + 26 * i
    gr += f'<rect x="{x + 40}" y="{98 - 14 * i}" width="22" height="22" fill="{c}" stroke="{INK}" stroke-width="2"/><path d="M{x + 37} {100 - 14 * i} L{x + 51} {86 - 14 * i} L{x + 65} {100 - 14 * i}Z" fill="#E5484D" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
gr += f'<rect x="22" y="198" width="34" height="9" rx="3" fill="#B98A5E" stroke="{INK}" stroke-width="1.5"/>'
hx, hy = 186, 84
hb = (f'<rect x="{hx - 34}" y="{hy + 82}" width="68" height="16" rx="6" fill="#8B5A3C" stroke="{INK}" stroke-width="{HS}"/><rect x="{hx - 5}" y="{hy + 62}" width="10" height="22" fill="#8B5A3C" stroke="{INK}" stroke-width="3"/>'
      f'<circle cx="{hx}" cy="{hy}" r="66" fill="#5BC0F0" stroke="{INK}" stroke-width="{HS}"/>'
      f'<path d="M{hx - 44} {hy - 20} Q{hx - 26} {hy - 50} {hx - 4} {hy - 34} Q{hx + 4} {hy - 8} {hx - 22} {hy + 6} Q{hx - 40} {hy + 4} {hx - 44} {hy - 20}Z M{hx + 12} {hy + 16} Q{hx + 40} {hy + 2} {hx + 50} {hy + 26} Q{hx + 36} {hy + 50} {hx + 20} {hy + 42}Z M{hx + 18} {hy - 46} Q{hx + 40} {hy - 50} {hx + 50} {hy - 28} Q{hx + 34} {hy - 22} {hx + 18} {hy - 46}Z" fill="#7CCB7C" stroke="{INK}" stroke-width="2"/>'
      f'<path d="M{hx - 66} {hy} Q{hx} {hy + 22} {hx + 66} {hy}" stroke="#fff" stroke-width="2.5" fill="none" opacity="0.6"/>'
      f'<path d="M{hx - 76} {hy + 10} A78 78 0 0 0 {hx + 76} {hy + 10}" stroke="{INK}" stroke-width="{HS}" fill="none" stroke-linecap="round"/>'
      f'<circle cx="{hx - 24}" cy="{hy - 28}" r="10" fill="#fff" opacity="0.35"/>')
hb += hero(hx - 84, hy - 72, hx + 84, hy + 98)
dt = crate(300, 184) + crate(318, 184, "#B98A5E") + det(62, 238, 8, f'<rect x="60" y="230" width="3" height="16" fill="#8B5A3C"/><rect x="54" y="222" width="16" height="11" rx="3" fill="#4F5BD5" stroke="{INK}" stroke-width="1.5"/>') + bush(70, 196, .7)
done("postcard-port", sh, shore(sh), gr, hb, [(120, 240), (168, 247), (218, 246), (266, 240), (316, 222), (366, 190)], [(412, 110), (54, 214)], detail=dt, islets=[(40, 56, 22, 13, "grass"), (452, 262, 13, 9, "rocks")])

# --- Market Square (Money): a hard hexagon, warm paving in the middle, three striped market stalls, a coin stack
hexo = [(240 + 222 * math.cos(math.pi / 3 * i), 154 + 126 * math.sin(math.pi / 3 * i)) for i in range(6)]
sh = Shape(resample(roughen(resample(round_corners(hexo, 10)), 2, 18)))
gr = ground(sh, "#C2E39A")
gr += f'<ellipse cx="240" cy="200" rx="160" ry="50" fill="#E9C9A0" stroke="{INK}" stroke-width="2" opacity="0.95"/>'
gr += "".join(f'<path d="M{110 + 26 * k} 182 L{120 + 26 * k} 222" stroke="#D5AF82" stroke-width="2"/>' for k in range(10))
gr += tree(86, 122, .7) + tree(394, 122, .7)
for x, y in [(150, 250)]:  # coin stack
    gr += "".join(f'<ellipse cx="{x}" cy="{y - 9 * k}" rx="20" ry="8" fill="#FFD43B" stroke="{INK}" stroke-width="2.5"/>' for k in range(5))
OBS.append((150, 236, 22, "coins"))
hb = ""
for i, (c, goods) in enumerate([("#E5484D", "#FF9F43"), ("#2EC4B6", "#FFD43B"), ("#8E6CEF", "#FF8FB1")]):
    x = 162 + 78 * i
    hb += f'<rect x="{x - 32}" y="96" width="64" height="32" rx="4" fill="#C9935F" stroke="{INK}" stroke-width="{HS}"/>'
    hb += "".join(f'<circle cx="{x - 20 + 13 * k}" cy="94" r="6.5" fill="{goods}" stroke="{INK}" stroke-width="2"/>' for k in range(4))
    hb += f'<rect x="{x - 32}" y="56" width="5" height="42" fill="{INK}"/><rect x="{x + 27}" y="56" width="5" height="42" fill="{INK}"/>'
    hb += f'<path d="M{x - 40} 62 L{x - 32} 32 L{x + 32} 32 L{x + 40} 62Z" fill="#fff" stroke="{INK}" stroke-width="{HS}" stroke-linejoin="round"/>'
    hb += "".join(f'<path d="M{x - 37 + 20 * k} 61 L{x - 30 + 16 * k} 34 L{x - 22 + 16 * k} 34 L{x - 27 + 20 * k} 61Z" fill="{c}"/>' for k in range(4))
hb += hero(120, 28, 360, 130)
dt = det(330, 250, 9, f'<path d="M322 258 Q320 242 330 240 Q340 242 338 258Z" fill="#E9D7A6" stroke="{INK}" stroke-width="1.5"/>') + crate(290, 256, "#B98A5E") + flowers(200, 250)
done("market-square", sh, shore(sh), gr, hb, [(84, 180), (136, 198), (190, 210), (240, 214), (290, 210), (344, 198), (396, 180)], [(100, 140), (380, 228)], detail=dt, islets=[(36, 40, 20, 12, "grass"), (446, 262, 13, 9, "rocks"), (446, 40, 11, 8, "rocks")])

# --- Calm Cove (Feelings): a ring round a heart-shaped teal lagoon with lily pads
outer = resample(roughen(resample(ellipse_pts(240, 148, 196, 126, sq=2.3)), 5, 19))
lag = resample(heart(240, 110, 196, 150))
sh = Shape(outer, [lag])
gr = ground(sh, "#A9DDA0")
gr += "".join(f'<circle cx="{x}" cy="{y}" r="4" fill="{c}" stroke="{INK}" stroke-width="1"/>' for x, y, c in [(70, 140, "#FF8FB1"), (82, 152, "#FFD43B"), (402, 140, "#FF8FB1"), (414, 128, "#B79CFF")])
gr += tree(64, 196, .7) + tree(418, 196, .7)
hb = (f'<path d="M' + " L".join(f"{x:.1f} {y:.1f}" for x, y in lag) + f'Z" fill="none" stroke="{INK}" stroke-width="{HS}" stroke-linejoin="round"/>'
      + "".join(f'<g transform="translate({x} {y})"><path d="M0 0 L13 -4 A14 10 0 1 1 13 4Z" fill="#6BCB77" stroke="{INK}" stroke-width="2"/></g>' for x, y in [(200, 90), (270, 106), (236, 140)])
      + f'<circle cx="276" cy="102" r="5" fill="#FF8FB1" stroke="{INK}" stroke-width="1.5"/><path d="M180 70 Q190 64 200 70" stroke="#fff" stroke-width="3" fill="none" opacity="0.7" stroke-linecap="round"/>')
lx = [p[0] for p in lag]
ly = [p[1] for p in lag]
hb += hero(min(lx) - 4, min(ly) - 4, max(lx) + 4, max(ly) + 4)
dt = det(110, 84, 12, f'<rect x="98" y="80" width="24" height="5" rx="2" fill="#B98A5E" stroke="{INK}" stroke-width="1.5"/><rect x="100" y="85" width="3" height="8" fill="#8B5A3C"/><rect x="117" y="85" width="3" height="8" fill="#8B5A3C"/><rect x="98" y="72" width="24" height="4" rx="2" fill="#B98A5E" stroke="{INK}" stroke-width="1.2"/>') + bush(378, 84, .8)
done("calm-cove", sh, shore(sh, lagoon="#4FD1C5"), gr, hb, [(96, 194), (128, 222), (176, 240), (236, 246), (296, 244), (348, 230), (382, 202)], [(76, 150), (404, 150)], detail=dt, islets=[(20, 20, 13, 9, "rocks"), (456, 264, 20, 12, "grass")])

# --- Build Yard (Engineering): a rectangle with a notched dock to the north-east, a concrete quay, a tall crane
yard = [(36, 150), (214, 150), (214, 40), (444, 40), (444, 262), (36, 262)]  # an L: the dock basin cuts out the north-west
sh = Shape(resample(roughen(resample(round_corners(yard, 12)), 1.2, 20)))
quay = "#C9CED6"
gr = ground(sh, "#C6DE9C", quay)
gr += "".join(f'<path d="M{48 + 12 * k} 142 l8 0 l-6 10 l-8 0Z" fill="{["#FFD43B", INK][k % 2]}"/>' for k in range(14))  # hazard stripes along the dock
gr += "".join(f'<path d="M206 {50 + 12 * k} l0 8 l10 -6 l0 -8Z" fill="{["#FFD43B", INK][k % 2]}"/>' for k in range(8))
for x, y, c in [(370, 140, "#C9935F"), (396, 140, "#B98A5E"), (383, 118, "#C9935F")]:
    gr += f'<rect x="{x}" y="{y}" width="24" height="22" rx="2" fill="{c}" stroke="{INK}" stroke-width="2"/><path d="M{x} {y} L{x + 24} {y + 22} M{x + 24} {y} L{x} {y + 22}" stroke="{INK}" stroke-width="1.5" opacity="0.6"/>'
OBS.append((395, 140, 26, "crates"))
for x in (70, 410):
    gr += f'<path d="M{x - 8} 246 L{x} 224 L{x + 8} 246Z" fill="#FF9F43" stroke="{INK}" stroke-width="2"/><rect x="{x - 5}" y="234" width="10" height="4" fill="#fff"/>'
hb = f'<g transform="translate(110 22)">' + (f'<rect x="96" y="140" width="52" height="12" rx="2" fill="#7A7F8F" stroke="{INK}" stroke-width="3"/>'
      f'<path d="M108 140 L108 26 L136 26 L136 140" fill="none" stroke="{INK}" stroke-width="{HS + 3}"/><path d="M108 140 L108 26 L136 26 L136 140" fill="none" stroke="#E9A93B" stroke-width="{HS - 1}"/>'
      + "".join(f'<path d="M108 {140 - 19 * k} L136 {121 - 19 * k} M136 {140 - 19 * k} L108 {121 - 19 * k}" stroke="#E9A93B" stroke-width="3.5"/>' for k in range(6))
      + f'<path d="M72 14 L300 14 L300 28 L72 28Z" fill="#FFD43B" stroke="{INK}" stroke-width="{HS}" stroke-linejoin="round"/>'
      + "".join(f'<path d="M{88 + 20 * k} 14 L{98 + 20 * k} 28" stroke="{INK}" stroke-width="2"/>' for k in range(10))
      + f'<rect x="74" y="28" width="26" height="20" fill="#7A7F8F" stroke="{INK}" stroke-width="3"/><rect x="114" y="2" width="18" height="12" rx="2" fill="#9DD6F5" stroke="{INK}" stroke-width="2.5"/>'
      f'<path d="M262 28 L262 62" stroke="{INK}" stroke-width="3"/><path d="M255 62 L269 62 L262 71Z" fill="{INK}"/>'
      f'<rect x="216" y="72" width="92" height="16" rx="2" fill="#E5484D" stroke="{INK}" stroke-width="{HS - 1}"/>' + "".join(f'<circle cx="{228 + 17 * k}" cy="80" r="3" fill="#fff"/>' for k in range(5))) + '</g>'
hb += hero(180, 22, 420, 174)
dt = det(120, 182, 18, "".join(f'<rect x="{104 + (k % 2) * 4}" y="{186 - 6 * k}" width="30" height="5" rx="1" fill="#E5484D" stroke="{INK}" stroke-width="1.2"/>' for k in range(3))) + "".join(det(x, 192, 8, f'<rect x="{x - 6}" y="180" width="12" height="16" rx="3" fill="#4F5BD5" stroke="{INK}" stroke-width="1.5"/><path d="M{x - 6} 186 L{x + 6} 186" stroke="#fff" stroke-width="1.5"/>') for x in (292, 308)) + bush(432, 70, .7)
done("build-yard", sh, shore(sh, quay, "#D5E6EE"), gr, hb, [(72, 210), (128, 222), (188, 228), (248, 230), (308, 228), (364, 220), (410, 208)], [(120, 200), (260, 120)], detail=dt, islets=[(112, 88, 24, 14, "grass"), (470, 282, 12, 8, "rocks")])

# --- Safety Lookout (Online safety): a twin-peaked rock with a stone rim and a big shield with a keyhole
sh = Shape(resample(roughen(resample(ellipse_pts(240, 172, 222, 100, sq=1.5, extra=lambda t: 0.85 * g(t, -2.08, 0.26) + 0.85 * g(t, -1.06, 0.26))), 6, 21)))
stone = "#D3CCC2"
gr = ground(sh, "#B2D99A", stone)
gr += "".join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r * 0.6}" fill="#A79A8E" stroke="{INK}" stroke-width="2"/>' for x, y, r in [(128, 64, 11), (352, 64, 11), (70, 220, 10), (410, 220, 10)])
gr += tree(100, 150, .7) + tree(380, 150, .7)
hx, hy = 240, 86
hb = (f'<path d="M{hx - 84} {hy - 64} Q{hx} {hy - 80} {hx + 84} {hy - 64} L{hx + 84} {hy - 4} Q{hx + 84} {hy + 40} {hx} {hy + 64} Q{hx - 84} {hy + 40} {hx - 84} {hy - 4}Z" fill="#4F5BD5" stroke="{INK}" stroke-width="{HS}" stroke-linejoin="round"/>'
      f'<path d="M{hx - 70} {hy - 52} Q{hx} {hy - 66} {hx + 70} {hy - 52} L{hx + 70} {hy - 6} Q{hx + 70} {hy + 32} {hx} {hy + 52} Q{hx - 70} {hy + 32} {hx - 70} {hy - 6}Z" fill="none" stroke="#9BA4F0" stroke-width="4"/>'
      f'<circle cx="{hx}" cy="{hy - 6}" r="17" fill="#FFD43B" stroke="{INK}" stroke-width="4"/><path d="M{hx - 9} {hy + 4} L{hx + 9} {hy + 4} L{hx + 6} {hy + 34} L{hx - 6} {hy + 34}Z" fill="#FFD43B" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
      f'<circle cx="{hx}" cy="{hy - 6}" r="8" fill="{INK}"/><path d="M{hx - 3} {hy} L{hx + 3} {hy} L{hx + 2} {hy + 18} L{hx - 2} {hy + 18}Z" fill="{INK}"/>')
hb += hero(hx - 92, hy - 80, hx + 92, hy + 68)
dt = det(430, 190, 9, f'<rect x="428" y="186" width="3" height="14" fill="#8B5A3C"/><rect x="420" y="174" width="20" height="14" rx="3" fill="#FFD43B" stroke="{INK}" stroke-width="1.5"/><path d="M426 174 Q430 166 434 174" stroke="{INK}" stroke-width="2" fill="none"/>') + bush(300, 252, .7)
done("safety-lookout", sh, shore(sh, stone, "#CFE6F2"), gr, hb, [(84, 200), (134, 218), (186, 228), (240, 232), (294, 228), (346, 218), (396, 200)], [(110, 120), (370, 120)], detail=dt, islets=[(30, 272, 13, 9, "rocks"), (452, 268, 20, 12, "grass")])

# --- Generic island (a path without its own island yet)
sh = Shape(resample(ellipse_pts(240, 150, 214, 128, extra=lambda t: 0.05 * math.sin(3 * t + 1))))
gr = ground(sh, "#A9DB91") + "".join(tree(x, y, s) for x, y, s in [(90, 100, .9), (140, 74, .8), (330, 70, .9), (390, 104, .8)])
done("generic", sh, shore(sh), gr, "", [(110, 196), (168, 180), (228, 200), (288, 212), (344, 196), (376, 186)], [(130, 120), (330, 120)])

# --- Home islet (Monster Island, 240x160): the monster's house, two horn rocks, a dock and a flag
home = Shape(resample(ellipse_pts(116, 92, 84, 44, extra=lambda t: 0.5 * g(t, -2.2, 0.25) + 0.5 * g(t, -0.95, 0.25))))
hb = shore(home) + ground(home, "#A6DC93")
hb += (f'<path d="M58 70 Q50 40 64 26 Q70 48 78 66Z M152 66 Q162 40 176 30 Q174 54 168 70Z" fill="#8E6CEF" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
       f'<rect x="188" y="94" width="48" height="10" rx="3" fill="#B98A5E" stroke="{INK}" stroke-width="2"/>' + "".join(f'<rect x="{x}" y="102" width="5" height="14" fill="#8B5A3C"/>' for x in (194, 212, 228))
       + f'<rect x="94" y="74" width="44" height="34" rx="4" fill="#FFF4D6" stroke="{INK}" stroke-width="3"/><path d="M88 76 L116 50 L144 76Z" fill="#8E6CEF" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
       f'<rect x="110" y="88" width="12" height="20" rx="5" fill="#8B5A3C" stroke="{INK}" stroke-width="2"/>'
       f'<rect x="140" y="30" width="3" height="36" fill="{INK}"/><path d="M143 32 L166 38 L143 46Z" fill="#FFD43B" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>')



# ------------------------------------------------------------------------------------------- second pass (D-053)
# Once every island is drawn: a winding trail across the free ground (it zig-zags in passes from the south-west and
# ends near the landmark), then the life around it: a hut with a footpath to the trail, a pond, a stream with a
# bridge where it crosses the trail, and many small clusters, all clear of the stops, the monster and the PLAY pin.

def hut(x, y, roof="#E5484D"):
    return det(x, y - 8, 15, f'<ellipse cx="{x + 3}" cy="{y + 1}" rx="16" ry="4" fill="{INK}" opacity="0.12"/><rect x="{x - 11}" y="{y - 16}" width="22" height="17" rx="2" fill="#FFF4D6" stroke="{INK}" stroke-width="1.8"/>'
                              f'<path d="M{x - 15} {y - 14} L{x} {y - 28} L{x + 15} {y - 14}Z" fill="{roof}" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round"/><rect x="{x - 3}" y="{y - 9}" width="6" height="10" rx="2" fill="#8B5A3C"/>')


PIN_OVER_HERO_OK = {"calm-cove"}  # its hero is a lagoon: a PLAY pin over the water hides nothing


def auto_trail(k, isl):
    """A trail that winds round the landmark: up one side of the island, along its widest free run below the hero, and
    up the other side (a U), smoothed. Free = on the ground, clear of signs, trees and big props and of the hero (with
    room for the PLAY pin above a stop). Small detail props are moved instead (the checks list any under a stop)."""
    sh = isl["shape"]
    obs = [o for o in isl["obs"] if o[3] not in ("detail", "tree")] + [(x, y, r, "extra") for x, y, r in isl["extra"]]
    below = 0 if k in PIN_OVER_HERO_OK else PIN[1] + 2  # room for the PLAY pin above each stop under the landmark
    heroes = [(h[0] - R - 14, h[1] - R, h[2] + R + 14, h[3] + R + below) for h in isl["heroes"]]  # room for a pin (±25) beside the hero too

    def free(x, y):
        if not sh.ground(x, y, R - 2):
            return False
        if any(math.dist((x, y), o[:2]) < R + o[2] - 2 for o in obs) or any(math.dist((x, y), (sx, sy)) < R + sr for sx, sy, sr in isl["signs"]):
            return False
        if any(x0 < x < x1 and y0 < y < y1 for x0, y0, x1, y1 in heroes):
            return False
        return to_pic(0, y - R - PIN[1])[1] >= 2

    def run_at(y):
        best, cur = (0, 0, 0), None
        for x in range(10, 472, 4):
            if free(x, y):
                cur = (cur[0], x) if cur else (x, x)
                if cur[1] - cur[0] > best[0]:
                    best = (cur[1] - cur[0], cur[0], cur[1])
            else:
                cur = None
        return best

    def seg_free(a, b):
        n = max(1, int(math.dist(a, b) / 4))
        return all(free(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n) for t in range(n + 1))

    # the bottom pass: the LOWEST run at least 3/4 as long as the widest, so the trail spans the island and climbs
    runs = [(y,) + run_at(y) for y in range(290, 120, -4)]
    widest = max((r_[1] for r_ in runs), default=0)
    pick = next((r_ for r_ in runs if r_[1] >= 0.75 * widest), (0, 0, 0, 0))
    yb, ln, x0, x1 = pick[0], pick[1], pick[2] + 8, pick[3] - 8
    if ln < 120:
        return None

    def climb(xs):
        """From the bottom run, the side leg that climbs highest (clear all the way)."""
        top = None
        for x in xs:
            y = yb
            while y - 4 > 20 and seg_free((x, yb), (x, y - 4)):
                y -= 4
            if top is None or y < top[1]:
                top = (x, y)
        return top

    left = climb([x for x in range(int(x0) - 48, int(x0) + 64, 8) if free(x, yb)])
    right = climb([x for x in range(int(x1) + 48, int(x1) - 64, -8) if free(x, yb)])
    pts = []
    if left and yb - left[1] >= 40 and left[0] <= x0 + 12:
        pts += [(left[0], left[1] + 34), (left[0], yb - 24)]
        x0 = max(x0, left[0] + 24)
    # the bottom pass waves gently (as high as the free ground allows) instead of running straight
    nseg = max(2, int((x1 - x0) / 70))
    wave = [(x0 + (x1 - x0) * i / nseg, yb) for i in range(nseg + 1)]
    for i in range(1, nseg, 2):
        for amp in (48, 40, 32, 24, -22, 16, -14, 0):
            cand = (wave[i][0], yb - amp)
            if seg_free(wave[i - 1], cand) and seg_free(cand, wave[i + 1]):
                wave[i] = cand
                break
    pts += wave
    if right and yb - right[1] >= 40 and right[0] >= pts[-1][0] - 12:
        pts += [(right[0], yb - 24), (right[0], right[1] + 34)]
    best_pts = cur = pts
    for _ in range(4):
        nxt = [cur[0]]
        for a, b in zip(cur, cur[1:]):
            nxt += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        nxt.append(cur[-1])
        if not all(seg_free(a, b) for a, b in zip(nxt, nxt[1:])):
            break
        best_pts = cur = nxt
    out = []
    for x, y in best_pts:
        p_ = (round(x, 1), round(y, 1))
        if not out or math.dist(out[-1], p_) > 0.5:
            out.append(p_)
    return out


# ---- the serpentine trail (D-053 follow-up): the stops wind across the island's lower land in rows joined by U-bends
TALL_WIN = 0.40   # share of the picture width a portrait phone shows of the 960 px journey stage (390 px phones and up)
WIDE_ROWS = (0.55, 0.80)
WIDE_WINDOW = {"sky-school": (92, 388)}  # leave the ribbon island's two ends to the host and the friend               # target heights (share of the picture) of the wide serpentine's two passes


def serpentine(k, isl, r_=R, row=ROW, pin_up=PIN[1], window=None, rows=(2,), targets=WIDE_ROWS, need=0.0, accept=None, inset=0):
    """Rows of trail joined by U-bends (right, left, right...), first row left to right, on the free lower land.
    Free = on the ground, clear of the hero (with room for a PLAY pin), signs and big props, inside `window` (local x).
    Returns (score, points) of the best layout that `accept` (the band checks) takes, or None."""
    sh = isl["shape"]
    obs = [o for o in isl["obs"] if o[3] not in ("detail", "tree")] + [(x, y, r, "extra") for x, y, r in isl["extra"]]
    # the first pass may run right under the landmark: its stops show the PLAY pin below (between the passes)
    heroes = [(h[0] - r_ - 6, h[1] - r_, h[2] + r_ + 6, h[3] + r_ + 2) for h in isl["parts"]]
    xa, xb = window or (6, 474)
    cache = {}

    def free(x, y):
        key = (round(x), round(y))
        v = cache.get(key)
        if v is None:
            v = (xa + r_ <= x <= xb - r_ and sh.ground(x, y, r_ - 2)
                 and not any(math.dist((x, y), o[:2]) < r_ + o[2] - 2 for o in obs)
                 and not any(math.dist((x, y), (sx, sy)) < r_ + sr for sx, sy, sr in isl["signs"])
                 and not any(x0 < x < x1 and y0 < y < y1 for x0, y0, x1, y1 in heroes)
                 and to_pic(0, y - r_ - pin_up)[1] >= 0.22 * H)  # stops and pins stay clear of the island plaque (top)
            cache[key] = v
        return v

    def runs(y):
        out, cur = [], None
        for x in range(int(xa), int(xb) + 1, 4):
            if free(x, y):
                cur = [cur[0], x] if cur else [x, x]
            elif cur:
                out.append(tuple(cur))
                cur = None
        if cur:
            out.append(tuple(cur))
        return [r for r in out if r[1] - r[0] >= 40]

    def seg_free(a, b):
        n = max(1, int(math.dist(a, b) / 3))
        return all(free(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n) for t in range(n + 1))

    def arc_pts(x, y0, y1, side):
        rb, ym = (y1 - y0) / 2, (y0 + y1) / 2
        return [(x + side * rb * math.sin(math.pi * i / 12), ym - rb * math.cos(math.pi * i / 12)) for i in range(13)]

    def finish(pts):
        # gentle waves along the rows (a hand-drawn path, not a ruler), then smooth into one curve
        wavy = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            if abs(a[1] - b[1]) < 0.5 and abs(a[0] - b[0]) > 70:
                n = max(2, int(abs(b[0] - a[0]) / 36))
                for j in range(1, n):
                    x = a[0] + (b[0] - a[0]) * j / n
                    cand = (x, a[1] + 7 * math.sin(math.pi * j / n * 2))
                    wavy.append(cand if seg_free(wavy[-1], cand) and free(*cand) else (x, a[1]))
            wavy.append(b)
        cur = best_pts = wavy
        for _ in range(4):
            nxt = [cur[0]]
            for a, b in zip(cur, cur[1:]):
                nxt += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
            nxt.append(cur[-1])
            if not all(free(*q) for q in nxt):
                break
            best_pts = cur = nxt
        out = []
        for x, y in best_pts:
            p_ = (round(x, 1), round(y, 1))
            if not out or math.dist(out[-1], p_) > 1.5:
                out.append(p_)
        return out

    RUNS = {y: runs(y) for y in range(40, 296, 4)}
    for nrow in rows:
        cands = []
        for y0 in range(40, 296, 4):
            for gaps in itertools.product(range(int(row) + 1, int(row) + 34, 8), repeat=nrow - 1):
                ys = [y0]
                for gp in gaps:
                    ys.append(ys[-1] + gp - gp % 4)
                if ys[-1] > 292 or any(not RUNS.get(y) for y in ys):
                    continue
                for combo in itertools.product(*[RUNS[y] for y in ys]):
                    # bends: between row i and i+1 on the right (i even) or left; pull each bend in until it is free
                    pts, ok = [], True
                    ends = [[a + 4, b - 4] for a, b in combo]
                    bends = []
                    for i in range(nrow - 1):
                        side = 1 if i % 2 == 0 else -1
                        rb = (ys[i + 1] - ys[i]) / 2
                        if side > 0:
                            xs = range(int(min(ends[i][1], ends[i + 1][1]) - rb), int(max(ends[i][0], ends[i + 1][0]) + 40), -6)
                        else:
                            xs = range(int(max(ends[i][0], ends[i + 1][0]) + rb), int(min(ends[i][1], ends[i + 1][1]) - 40), 6)
                        hit = next((x - side * inset for x in xs if all(free(*q) for q in arc_pts(x - side * inset, ys[i], ys[i + 1], side))), None)
                        if hit is None:
                            ok = False
                            break
                        bends.append((hit, side))
                    if not ok:
                        continue
                    # each row runs between its bends (or its run's end): first row from the left
                    for i, y in enumerate(ys):
                        left = bends[i - 1][0] if i > 0 and bends[i - 1][1] < 0 else ends[i][0]
                        right = bends[i - 1][0] if i > 0 and bends[i - 1][1] > 0 else ends[i][1]
                        if i < nrow - 1:
                            if bends[i][1] > 0:
                                right = bends[i][0]
                            else:
                                left = bends[i][0]
                        if right - left < (60 if i in (0, nrow - 1) else 30):
                            ok = False
                            break
                        go_right = i % 2 == 0
                        row_pts = [(left, y), (right, y)] if go_right else [(right, y), (left, y)]
                        if not seg_free(*row_pts):
                            ok = False
                            break
                        pts += row_pts
                        if i < nrow - 1:
                            pts += arc_pts(bends[i][0], y, ys[i + 1], bends[i][1])[1:-1]
                    if not ok:
                        continue
                    length = sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
                    if length < need:
                        continue
                    fy = [to_pic(0, y)[1] / H for y in ys]
                    dev = sum(abs(f - t) for f, t in zip(fy, targets)) if targets else 0
                    score = length - 600 * dev - 120 * (nrow - rows[0])
                    cands.append((score, pts))
        cands.sort(key=lambda c: -c[0])
        for sc, pts in cands[:400]:
            out = finish(pts)
            if accept is None or accept(out):
                return sc, out
    return None


def loop_trail(k, isl, need=0.0, window=None, accept=None):
    """Where the landmark sits too low for two passes beneath it: the trail loops round it, down the land on one side,
    along the bottom and up the other side (a U with tall legs; inside a narrow `window`, an L with one tall leg).
    Returns points or None."""
    sh = isl["shape"]
    obs = [o for o in isl["obs"] if o[3] not in ("detail", "tree")] + [(x, y, r, "extra") for x, y, r in isl["extra"]]
    pad = -2 if k in PIN_OVER_HERO_OK else 6
    heroes = [(h[0] - R - pad, h[1] - R, h[2] + R + pad, h[3] + R + 2) for h in isl["parts"]]
    xa, xb = window or (6, 474)
    cache = {}

    def free(x, y):
        key = (round(x), round(y))
        v = cache.get(key)
        if v is None:
            v = cache[key] = (xa + R <= x <= xb - R and sh.ground(x, y, R - 2) and not any(math.dist((x, y), o[:2]) < R + o[2] - 2 for o in obs)
                              and not any(math.dist((x, y), (sx, sy)) < R + sr for sx, sy, sr in isl["signs"])
                              and not any(x0 < x < x1 and y0 < y < y1 for x0, y0, x1, y1 in heroes) and to_pic(0, y - R - PIN[1])[1] >= 0.22 * H)
        return v

    def seg_free(a, b):
        n = max(1, int(math.dist(a, b) / 3))
        return all(free(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n) for t in range(n + 1))

    def climb(x, yb, d):
        """A leg up from (x, yb): straight up, or leaning outwards (d = -1 left, +1 right; at most 45 degrees) along
        a slanting coast. Returns its points, bottom first."""
        pts_, y = [(x, yb)], yb
        while y - 4 > 20:
            nxt = next((x + d * dx for dx in (0, 4) if free(x + d * dx, y - 4)), None)
            if nxt is None:
                break
            x, y = nxt, y - 4
            pts_.append((x, y))
        return pts_

    rc = 22
    cands = []
    for yb in range(292, 150, -4):
        xs = [x for x in range(int(xa), int(xb) + 1, 4) if free(x, yb)]
        runs, cur = [], None
        for x in xs:
            cur = [cur[0], x] if cur and x - cur[1] <= 4 else [x, x]
            if not runs or runs[-1][0] != cur[0]:
                runs.append(cur)
            else:
                runs[-1] = cur
        for a, b in runs:
            if b - a < 100:
                continue
            lefts = [climb(x, yb, -1) for x in range(a, min(b, a + 64), 6)] + [None]
            rights = [climb(x, yb, 1) for x in range(b, a + 100, -6)] + [None]
            for lg in lefts:
                for rg in rights:
                    xl, xr = (lg[0][0] if lg else None), (rg[0][0] if rg else None)
                    tl, tr = (lg[-1][1] if lg else yb), (rg[-1][1] if rg else yb)
                    x0_, x1_ = xl if xl is not None else a, xr if xr is not None else b
                    if x1_ - x0_ < 100:
                        continue
                    legs = [(xl, tl), (xr, tr)]
                    if any(x_ is not None and yb - t_ < rc + 34 for x_, t_ in legs):
                        continue
                    pts = []
                    if lg:  # the left leg, top first, joined to the bottom pass by a rounded corner
                        up = [q for q in lg if q[1] <= yb - rc][::-1]
                        pts += up[:1] + up[1:-1:3] + [(xl, yb - rc), (xl + rc * 0.3, yb - rc * 0.3), (xl + rc, yb)]
                    else:
                        pts.append((a, yb))
                    s0, s1 = (xl + rc if xl is not None else a), (xr - rc if xr is not None else b)
                    n = max(2, int((s1 - s0) / 36))
                    pts += [(s0 + (s1 - s0) * j / n, yb - 6 * math.sin(math.pi * j / n)) for j in range(1, n)]
                    if rg:
                        up = [q for q in rg if q[1] <= yb - rc]
                        pts += [(xr - rc, yb), (xr - rc * 0.3, yb - rc * 0.3), (xr, yb - rc)] + up[1:-1:3] + up[-1:]
                    else:
                        pts.append((b, yb))
                    top = min(t_ for x_, t_ in legs if x_ is not None) if any(x_ is not None for x_, _ in legs) else yb
                    spread = (to_pic(0, yb)[1] - to_pic(0, top)[1]) / H
                    if spread < 0.2:
                        continue
                    length = sum(math.dist(p_, q_) for p_, q_ in zip(pts, pts[1:]))
                    if length < need or not all(seg_free(p_, q_) for p_, q_ in zip(pts, pts[1:])):
                        continue
                    score = length + 400 * spread + (80 if xl is not None and xr is not None else 0)
                    cands.append((score, pts))
    cands.sort(key=lambda c: -c[0])
    for sc, pts in cands[:400]:
        cur = out = pts
        for _ in range(4):
            nxt = [cur[0]]
            for a_, b_ in zip(cur, cur[1:]):
                nxt += [(0.75 * a_[0] + 0.25 * b_[0], 0.75 * a_[1] + 0.25 * b_[1]), (0.25 * a_[0] + 0.75 * b_[0], 0.25 * a_[1] + 0.75 * b_[1])]
            nxt.append(cur[-1])
            if not all(free(*q) for q in nxt):
                break
            out = cur = nxt
        res = []
        for x, y in out:
            p_ = (round(x, 1), round(y, 1))
            if not res or math.dist(res[-1], p_) > 1.5:
                res.append(p_)
        if accept is None or accept(res):
            return sc, res
    return None


def tall_band(k, isl):
    """The portrait-phone trail: a serpentine inside a window TALL_WIN of the picture wide (the part of the 960 px stage
    a portrait phone shows at 64 px stops), more rows where that window is narrow. Returns (points, (x0, x1) local)."""
    wl = TALL_WIN * W / S
    need = 7 * (2 * R + 2) * 1.05
    best = None
    for cpic in range(int(0.23 * W) + 4, int(0.77 * W) - 3, 12):
        cx = (cpic - TX) / S
        win = (cx - wl / 2, cx + wl / 2)
        ok = lambda pts: not check_band(k, isl, pts, (5, 6, 7, 8), "tall", window=win, pin_dims=PIN_SMALL, movable_ok=True)[3]
        res = (serpentine(k, isl, window=win, rows=(2, 3, 4), targets=None, need=need, accept=ok)
               or serpentine(k, isl, window=win, rows=(2, 3, 4), targets=None, need=need, accept=ok, inset=24)
               or loop_trail(k, isl, need, win, accept=ok))
        if res and (best is None or res[0] > best[0]):
            best = (res[0], res[1], win)
    return (best[1], best[2]) if best else None


def stop_fraction():
    """The point along the trail farthest from every stop for 5..8 stops (where a stream may cross it)."""
    fr = [i / (m - 1) for m in (5, 6, 7, 8) for i in range(m)]
    return max((f / 100 for f in range(30, 71)), key=lambda f: min(abs(f - q) for q in fr))


def life(k, isl):
    """The hut, its footpath, a pond, a stream with a bridge and the clusters (the detail layer)."""
    sh, line = isl["shape"], isl["line"]
    OBS[:] = isl["obs"] + [(x, y, r, "extra") for x, y, r in isl["extra"]]
    DET[:] = isl["dets"]
    SIGNS[:] = isl["signs"]
    HERO[:] = isl["heroes"]
    out = ""
    r_stop = 22
    stops = band_stops(isl)
    boxes = [pin_box(x, y, r_stop) for x, y in stops]

    def spot(pad, away):
        for gy in range(30, 280, 6):
            for gx in range(30, 456, 6):
                if not sh.ground(gx, gy, pad) or any(math.dist((gx, gy), p) < r_stop + away for p in stops):
                    continue
                if any(circle_rect(gx, gy, pad, *b) for b in boxes) or any(circle_rect(gx, gy, pad + 12, *h) for h in HERO):
                    continue
                if any(math.dist((gx, gy), o[:2]) < o[2] + pad for o in OBS) or any(math.dist((gx, gy), (sx, sy)) < sr + pad for sx, sy, sr in SIGNS):
                    continue
                yield gx, gy

    # a stream crossing the trail (with a bridge), where the trail is farthest from every stop
    seg = [math.dist(a, b) for a, b in zip(line, line[1:])]
    L = sum(seg)
    d, j = stop_fraction() * L, 0
    while j < len(seg) - 1 and d > seg[j]:
        d -= seg[j]
        j += 1
    a, b = line[j], line[j + 1]
    t = d / (seg[j] or 1)
    cx, cy = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
    tx, ty = (b[0] - a[0]) / (seg[j] or 1), (b[1] - a[1]) / (seg[j] or 1)
    nx_, ny_ = -ty, tx
    arms = []
    # the stream never runs under a stop of any trail, and crosses a trail only at its bridge
    lines_ = [line] + ([isl["tall"][0]] if isl.get("tall") else [])
    near_line = lambda x, y: any(math.dist((x, y), q) < 9 for ln in lines_ for q in ln)
    blocked = any(math.dist((cx, cy), p) < R + 18 for p in stops)
    for sgn in (1, -1):
        arm = []
        for st in range(1, 0 if blocked else 60):
            px_, py_ = cx + sgn * nx_ * st * 4, cy + sgn * ny_ * st * 4
            if not sh.ground(px_, py_, 2) or any(circle_rect(px_, py_, 6, *h) for h in HERO) or any(math.dist((px_, py_), o[:2]) < o[2] for o in OBS if o[3] != "detail"):
                break
            if any(math.dist((px_, py_), p) < R + 8 for p in stops) or (st * 4 > 22 and near_line(px_, py_)):
                break
            arm.append((px_ + math.sin(st * 0.7) * 3 * nx_ * 0 + math.sin(st * 0.6) * 3 * tx, py_ + math.sin(st * 0.6) * 3 * ty))
        arms.append(arm)
    stream = arms[1][::-1] + [(cx, cy)] + arms[0]
    if len(stream) > 12 and math.dist(stream[0], stream[-1]) > 50:
        dpath = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in stream)
        out += (f'<path d="{dpath}" fill="none" stroke="{INK}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>'
                f'<path d="{dpath}" fill="none" stroke="#7FD6E8" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>'
                f'<path d="{dpath}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="4 9" opacity="0.7"/>')
        ang = math.degrees(math.atan2(ty, tx))
        out += (f'<g transform="translate({cx:.1f} {cy:.1f}) rotate({ang:.1f})"><rect x="-15" y="-9" width="30" height="18" rx="3" fill="#C9935F" stroke="{INK}" stroke-width="2"/>'
                + "".join(f'<path d="M{x} -9 L{x} 9" stroke="{INK}" stroke-width="1.2" opacity="0.5"/>' for x in (-8, -1, 6))
                + f'<path d="M-15 -9 L15 -9 M-15 9 L15 9" stroke="#8B5A3C" stroke-width="3"/></g>')
        for x, y in stream[::3]:
            OBS.append((x, y, 7, "stream"))
    else:
        # no room for a bridge between the stops: a creek runs in from the shore to a pond, clear of every trail
        x0, y0, x1, y1 = sh.bbox()
        mid = ((x0 + x1) / 2, (y0 + y1) / 2)
        best = None
        ring = sh.outer
        for i in range(0, len(ring), 6):
            bx, by = ring[i]
            dx, dy = mid[0] - bx, mid[1] - by
            ln = math.hypot(dx, dy) or 1
            dx, dy = dx / ln, dy / ln
            pts_ = []
            for st in range(3, 40):
                px_ = bx + dx * st * 4 + math.sin(st * 0.6) * 3 * -dy
                py_ = by + dy * st * 4 + math.sin(st * 0.6) * 3 * dx
                if not sh.ground(px_, py_, 1) and st > 4:
                    break
                if any(circle_rect(px_, py_, 10, *h) for h in HERO) or any(math.dist((px_, py_), o[:2]) < o[2] + 4 for o in OBS if o[3] != "detail"):
                    break
                if any(math.dist((px_, py_), p) < R + 16 for p in stops) or any(math.dist((px_, py_), q) < 20 for ln_ in lines_ for q in ln_):
                    break
                if any(math.dist((px_, py_), (sx, sy)) < sr + 8 for sx, sy, sr in SIGNS) or any(abs(px_ - q[0]) < 48 and q[1] - 84 < py_ < q[1] + 14 for q in isl["prefs"]):
                    break  # (and leaves the host's and the friend's places free)
                pts_.append((px_, py_))
            if len(pts_) >= 10 and (best is None or len(pts_) > len(best)):
                best = pts_
        if best:
            stream = [ring[0]] and best
            dpath = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in stream)
            out += (f'<path d="{dpath}" fill="none" stroke="{INK}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>'
                    f'<path d="{dpath}" fill="none" stroke="#7FD6E8" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>'
                    f'<path d="{dpath}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="4 9" opacity="0.7"/>')
            ex, ey = stream[-1]
            out += f'<ellipse cx="{ex:.1f}" cy="{ey:.1f}" rx="12" ry="7.5" fill="#7FD6E8" stroke="{INK}" stroke-width="2"/><ellipse cx="{ex - 4:.1f}" cy="{ey - 2.5:.1f}" rx="4" ry="1.5" fill="#fff" opacity="0.5"/>'
            for x, y in stream[::3]:
                OBS.append((x, y, 7, "stream"))
            OBS.append((ex, ey, 13, "stream"))
    # a hut near the trail's end with a footpath to it, and a pond
    end = line[-1]
    huts = sorted(spot(16, 34), key=lambda p: math.dist(p, end))
    if huts:
        hx, hy = huts[0]
        near = min(line, key=lambda p: math.dist(p, (hx, hy)))
        mx, my = (hx + near[0]) / 2 + 8, (hy + near[1]) / 2 - 6
        fp = f"M{hx:.1f} {hy:.1f} Q{mx:.1f} {my:.1f} {near[0]:.1f} {near[1]:.1f}"
        out += f'<path d="{fp}" fill="none" stroke="#E9D7A6" stroke-width="7" stroke-linecap="round" opacity="0.95"/><path d="{fp}" fill="none" stroke="#C9B48A" stroke-width="1.4" stroke-dasharray="2 5" stroke-linecap="round"/>'
        out += hut(hx, hy, rnd_roof(k))
    ponds = list(spot(16, 30))
    if ponds:
        px_, py_ = ponds[len(ponds) // 2]
        out += pond(px_, py_, 13, 8)
    out += fill_clusters(k, sh, line)
    isl["detail"] += out
    isl["obs"] = [o for o in OBS if o[3] != "extra"]
    isl["dets"] = DET[:]
    OBS.clear()
    DET.clear()
    SIGNS.clear()
    HERO.clear()


rnd_roof = lambda k: ["#E5484D", "#5B3FC4", "#2EC4B6", "#FF9F43"][sum(map(ord, k)) % 4]

def stop_r(gap):
    """A stop's radius (local units) on the 960 px stage: 64 px (JourneyIsland.tsx), less where stops are close."""
    return min(32 / PX + 0.5, 0.43 * gap)


def rects_hit(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


SPREAD_MIN = 0.2  # a trail of 5+ stops winds: its stops span at least this share of the picture height


def check_band(k, isl, line, ns, label, window=None, spread=True, pin_dims=PIN, movable_ok=False):
    """Stops on the ground, apart, clear of props and the landmark; a PLAY pin with room round each (U, D, R, L);
    (5+ stops) a real vertical spread. Returns ({n: pin sides}, pin boxes, stop circles, problems)."""
    sh = isl["shape"]
    obs = [o for o in isl["obs"] if not (movable_ok and o[3] in ("tree", "detail"))] + [(x, y, r, "extra") for x, y, r in isl["extra"]]
    monsters, stopcircles, sides, problems = [], [], {}, []
    for n in ns:
        st = sample(line, n)
        gap = min(math.dist(a, b) for a, b in zip(st, st[1:]))
        if gap < 2 * R + 2:
            problems.append(f"{k} ({label}): {n} stops are only {gap:.0f} apart")
        for i, p in enumerate(st):
            for q in st[i + 2:]:
                if math.dist(p, q) < 2 * R + 2:
                    problems.append(f"{k} ({label}): stops {p} and {q} of {n} touch across the bend")
        ys = [to_pic(0, y)[1] / H for _, y in st]
        if spread and n >= 5 and max(ys) - min(ys) < SPREAD_MIN:
            problems.append(f"{k} ({label}): {n} stops span only {max(ys) - min(ys):.2f} of the height (< {SPREAD_MIN})")
        r = stop_r(gap)
        for i, (x, y) in enumerate(st):
            if not sh.ground(x, y, R - 4):
                problems.append(f"{k} ({label}): stop {i + 1}/{n} at ({x:.0f},{y:.0f}) leaves the ground")
            if window and not (window[0] + R - 2 <= x <= window[1] - R + 2):
                problems.append(f"{k} ({label}): stop {i + 1}/{n} at ({x:.0f},{y:.0f}) leaves the phone's window")
            if to_pic(0, y - R)[1] < 0.22 * H:
                problems.append(f"{k} ({label}): stop {i + 1}/{n} at ({x:.0f},{y:.0f}) runs under the island plaque")
            hit = [o for o in obs if o[3] != "stream" and math.dist((x, y), o[:2]) < R + o[2] - 4]
            if hit:
                problems.append(f"{k} ({label}): stop {i + 1}/{n} at ({x:.0f},{y:.0f}) hits {tuple(round(v) for v in hit[0][:4] if isinstance(v, (int, float)))}")
            if any(circle_rect(x, y, R - 2, *h) for h in isl["parts"]):
                problems.append(f"{k} ({label}): stop {i + 1}/{n} touches the landmark")
            pin, side = None, None
            for d_ in "UDRL":
                pb = pin_box(x, y, r, d_, pin_dims)
                if any(j != i and circle_rect(ox, oy, r - 2, *pb) for j, (ox, oy) in enumerate(st)):
                    continue
                if any(circle_rect(sx, sy, sr - 4, *pb) for sx, sy, sr in isl["signs"]):
                    continue
                if k not in PIN_OVER_HERO_OK and any(rects_hit(pb, h) for h in isl["parts"]):
                    continue
                if to_pic(0, pb[1])[1] < 0.2 * H or to_pic(0, pb[3])[1] > H or to_pic(pb[0], 0)[0] < 0 or to_pic(pb[2], 0)[0] > W:
                    continue
                if window and (pb[0] < window[0] - 4 or pb[2] > window[1] + 4):
                    continue
                pin, side = pb, d_
                break
            if pin is None:
                problems.append(f"{k} ({label}): no room for the PLAY pin round stop {i + 1}/{n}")
                pin, side = pin_box(x, y, r), "U"
            sides.setdefault(str(n), []).append(side)
            monsters.append(pin)
            stopcircles.append((x, y, r))
    return {n_: "".join(v) for n_, v in sides.items()}, monsters, stopcircles, problems


def band_stops(isl):
    """Every stop position any band can show: the serpentine and the tall band with 5..8 stops, the arc with 2..4."""
    out = [p for m in (5, 6, 7, 8) for p in sample(isl["line"], m)]
    if isl.get("tall"):
        out += [p for m in (5, 6, 7, 8) for p in sample(isl["tall"][0], m)]
    if isl.get("arc"):
        out += [p for m in (2, 3, 4) for p in sample(isl["arc"], m)]
    return out


def prune(isl):
    """Remove trees and small props that the trail now runs over (under a stop, the monster beside it or its pin)."""
    import re
    r_stop = 22
    stops = band_stops(isl)
    boxes = [pin_box(x, y, r_stop) for x, y in stops]
    gone = set()
    for o in isl["obs"]:
        if len(o) < 5 or o[3] not in ("tree", "detail"):
            continue
        x, y, r = o[0], o[1], o[2]
        if any(math.dist((x, y), p) < R + r + 2 for p in stops) or any(circle_rect(x, y, r * 0.8, *b) for b in boxes):
            gone.add(o[4])
    for n in gone:
        pat = re.compile(f"<!--o{n}-->.*?<!--/o{n}-->", re.S)
        isl["ground"] = pat.sub("", isl["ground"])
        isl["detail"] = pat.sub("", isl["detail"])
    isl["obs"] = [o for o in isl["obs"] if not (len(o) >= 5 and o[4] in gone)]
    keep = {(o[0], o[1]) for o in isl["obs"]}
    isl["dets"] = [d for d in isl["dets"] if (d[0], d[1]) in keep]


TRAIL_HINTS = {  # hand-drawn where the automatic trail cannot wind: Calm Cove's U round its heart lagoon
    "postcard-port": [(146, 246), (196, 248), (248, 244), (298, 232), (342, 210), (376, 178), (398, 138), (404, 100)],
    "wild-shore": [(98, 144), (98, 163), (103, 192), (125, 206), (148, 199), (180, 184), (213, 178), (246, 186), (279, 202), (312, 211), (345, 214), (380, 210)],
    "calm-cove": [(84, 168), (106, 214), (164, 242), (240, 250), (316, 242), (374, 214), (396, 168)],
}

PRE = []  # problems found while laying the trails (reported with the checks)
for k, isl in islands.items():
    trail = TRAIL_HINTS.get(k) or auto_trail(k, isl)
    isl["arc"] = trail if trail and sum(math.dist(a, b) for a, b in zip(trail, trail[1:])) >= 260 else isl["line"]
    ok_wide = lambda pts: not check_band(k, isl, pts, (5, 6, 7, 8), "trail", movable_ok=True)[3]
    wide = serpentine(k, isl, window=WIDE_WINDOW.get(k), need=7 * (2 * R + 4) * 1.1, accept=ok_wide)
    if not wide:
        wide = loop_trail(k, isl, need=7 * (2 * R + 4) * 1.1, accept=ok_wide)
    if not wide and k in TRAIL_HINTS:
        wide = (0, TRAIL_HINTS[k])
    if wide:
        isl["line"] = wide[1]
    else:
        PRE.append(f"{k}: no room for a serpentine trail")
        isl["line"] = isl["arc"]
    isl["tall"] = tall_band(k, isl)
    # no tall band (Postcard Port's diagonal strip, Calm Cove's ring round its lagoon): phones scroll the wide one
    if os.environ.get("BZ_BANDS_ONLY"):
        sp = lambda ln: max(to_pic(0, y)[1] for _, y in ln) / H - min(to_pic(0, y)[1] for _, y in ln) / H
        print(k, "wide", bool(wide), f"spread {sp(isl['line']):.2f}", "tall", bool(isl["tall"]), isl["tall"] and f"rows-spread {sp(isl['tall'][0]):.2f} win {isl['tall'][1][0]:.0f}-{isl['tall'][1][1]:.0f}", flush=True)
        continue
    prune(isl)
    if k != "generic":
        life(k, isl)
if os.environ.get("BZ_BANDS_ONLY"):
    raise SystemExit(0)

# ------------------------------------------------------------------------------------------- fog variants
def fog_points(k, n=5):
    """Cloud spots over the ground, away from the shore, spread out (farthest-point), avoiding the hero's centre."""
    isl = islands[k]
    sh = isl["shape"]
    cand = []
    for gy in range(30, 280, 10):
        for gx in range(30, 460, 10):
            if sh.ground(gx, gy, 30):
                cand.append((gx, gy))
    rnd = random.Random(k)
    hx = [((h[0] + h[2]) / 2, (h[1] + h[3]) / 2) for h in isl["heroes"]]
    cand = [c for c in cand if all(math.dist(c, h) > 40 for h in hx)] or cand
    if not cand:
        return []
    pts = [rnd.choice(cand)]
    while len(pts) < n:
        pts.append(max(cand, key=lambda c: min(math.dist(c, p) for p in pts)))
    return pts


FOG_DEFS = ('<defs><filter id="grey" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.55"/></filter>'
            '<filter id="half" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.5"/></filter></defs>')


TOPLIGHT = ('<radialGradient id="toplight" cx="0.3" cy="0.18" r="0.85"><stop offset="0" stop-color="#fff" stop-opacity="0.32"/>'
            '<stop offset="0.55" stop-color="#fff" stop-opacity="0.08"/><stop offset="1" stop-color="#2B2140" stop-opacity="0.08"/></radialGradient>')


def islets_svg(k):
    return "".join(islet(*i[:4], kind=i[4], seed=hash(k) % 1000 + n) for n, i in enumerate(islands[k]["islets"]))


def picture(k, mode="full"):
    """full: every detail (journey island, big ocean islands); lite: no small props (ocean islands on phones);
    fog: the lite picture still being built (coloured coast, greyed ground, half-grey hero, clouds over the middle)."""
    isl = islands[k]
    fill, rim, props = isl["ground"].split(RIM)
    if mode == "fog":
        clouds = "".join(cloud(x, y, 0.8, 0.82) for x, y in isl["fog"][:3])
        body = (f'<g filter="url(#grey)">{islets_svg(k)}</g>' + isl["shore"] + f'<g filter="url(#grey)">{fill}</g>{rim}<g filter="url(#grey)" opacity="0.9">{props}</g>'
                f'<g filter="url(#half)">{isl["hero"]}</g>' + clouds)
        defs = FOG_DEFS.replace("</defs>", TOPLIGHT + "</defs>")
    else:
        body = islets_svg(k) + isl["shore"] + fill + rim + props + (isl["detail"] if mode == "full" else "") + isl["hero"]
        defs = f"<defs>{TOPLIGHT}</defs>"
    return svg(f'<g transform="translate({TX} {TY}) scale({S})">{body}</g>', defs=defs)


for k in islands:
    islands[k]["fog"] = fog_points(k)


# ------------------------------------------------------------------------------------------- journey checks



problems = list(PRE)
data = {}
for k, isl in islands.items():
    sh, line = isl["shape"], isl["line"]
    sides, monsters, stopcircles, pr = check_band(k, isl, line, (5, 6, 7, 8), "trail")
    arc_sides, m2, c2, pr2 = check_band(k, isl, isl["arc"], (2, 3, 4), "arc", spread=False)
    monsters, stopcircles, problems = monsters + m2, stopcircles + c2, problems + pr + pr2
    tall = isl.get("tall")
    if tall:
        tall_sides, m3, c3, pr3 = check_band(k, isl, tall[0], (5, 6, 7, 8), "tall", window=tall[1], pin_dims=PIN_SMALL)
        problems += pr3

    def spots_for(monsters, stopcircles, scale=1.0):
        """The host and a friend near their preferred spots, clear of every stop, PLAY pin and each other."""
        fw, fh = FIG_W * scale, FIG_H * scale

        def clear(x, y, taken):
            fig = (x - fw / 2, y - fh, x + fw / 2, y)
            if not all(sh.ground(px_, py_) for px_, py_ in [(x - fw / 2 + 6, y), (x + fw / 2 - 6, y), (x, y - fh / 2)]):
                return False
            if any(circle_rect(cx, cy, cr + 4, *fig) for cx, cy, cr in stopcircles):
                return False
            if any(circle_rect(sx, sy, sr - 4, *fig) for sx, sy, sr in isl["signs"]):
                return False
            if any(rects_hit(fig, m) for m in monsters) or any(rects_hit(fig, t) for t in taken):
                return False
            if any(o[3] == "stream" and circle_rect(o[0], o[1], o[2], *fig) for o in isl["obs"]):
                return False  # nobody stands in the creek
            return True

        chosen, taken, missing = [], [], []
        for px_, py_ in isl["prefs"]:
            best = None
            for gx in range(30, 451, 4):
                for gy in range(60, 291, 4):
                    if clear(gx, gy, taken):
                        d = math.hypot(gx - px_, gy - py_)
                        if best is None or d < best[0]:
                            best = (d, gx, gy)
            if best is None:
                missing.append((px_, py_))
                continue
            chosen.append((best[1], best[2]))
            taken.append((best[1] - fw / 2, best[2] - fh, best[1] + fw / 2, best[2]))
        return chosen, missing

    chosen, missing = spots_for(monsters, stopcircles)
    problems += [f"{k}: no clear spot for a character near {m}" for m in missing]
    if tall:
        tall_spots, tmiss = spots_for(m3, c3)
        problems += [f"{k} (tall): no clear spot for a character near {m}" for m in tmiss]
    # small detail props: on the ground, never on the hero, above the plaque line
    for dx_, dy_, dr in isl["dets"]:
        if not sh.inside(dx_, dy_):
            problems.append(f"{k}: a detail prop at ({dx_:.0f},{dy_:.0f}) is off the island")
        if any(circle_rect(dx_, dy_, dr - 2, *h) for h in isl["heroes"]):
            problems.append(f"{k}: a detail prop at ({dx_:.0f},{dy_:.0f}) covers the hero")
    # satellite islets: clear of the island, inside the picture, above the plaque, away from the boat's dock and route
    for ix, iy, irx, iry, kind in isl["islets"]:
        if min(sh.edge(ix + irx * math.cos(a), iy + iry * math.sin(a)) for a in [i * math.pi / 8 for i in range(16)]) < 22 or sh.inside(ix, iy):
            problems.append(f"{k}: islet at ({ix},{iy}) touches the island")
        (px0, py0), (px1, py1) = to_pic(ix - irx - 10, iy - iry - 8), to_pic(ix + irx + 10, iy + iry + 14)
        if px0 < 0 or py0 < 0 or px1 > W or py1 > H * PLAQUE_LINE:
            problems.append(f"{k}: islet at ({ix},{iy}) leaves the picture or runs under the plaque")
        cx_, cy_ = to_pic(ix, iy)
        if cx_ < 0.34 * W and 0.42 * H < cy_ < 0.8 * H:
            problems.append(f"{k}: islet at ({ix},{iy}) sits where the boat docks (west, middle)")
    pic = lambda pts: [[round(to_pic(x, y)[0] / W, 4), round(to_pic(x, y)[1] / H, 4)] for x, y in pts]
    data[k] = {"line": pic(line), "spots": pic(chosen), "pins": sides, "arc": {"line": pic(isl["arc"]), "pins": arc_sides}}
    if tall:
        data[k]["tall"] = {"line": pic(tall[0]), "pins": tall_sides, "spots": pic(tall_spots), "win": [round(to_pic(tall[1][0], 0)[0] / W, 4), round(to_pic(tall[1][1], 0)[0] / W, 4)]}

# ------------------------------------------------------------------------------------------- ocean checks (D-049)
NAMES = {"word-woods": "Word Woods", "number-hill": "Number Hill", "sky-school": "Sky School", "fizz-lab": "Fizz Lab",
         "code-garden": "Code Garden", "wild-shore": "Wild Shore", "postcard-port": "Postcard Port", "market-square": "Market Square",
         "calm-cove": "Calm Cove", "build-yard": "Build Yard", "safety-lookout": "Safety Lookout"}
OUTLINE_MIN_DIFF = 0.12  # filled outlines (land vs water, what a child sees from afar, above the plaque line) must differ on
                         # at least this share of the picture; for scale, the same outline redrawn 6 % smaller differs on ~5 %
RING_MAX_IOU = 0.45      # shoreline rings: where the coast actually runs
LONGEST_NAME, LONGEST_WORD = 14, 8  # src/paths/islands/data.ts OCEAN.longestName / longestWord (13 px minimum, two lines)
GW, GH = 64, 40         # ~ phone resolution for a 150 px island

journeys = [k for k in islands if k != "generic"]


def masks(k):
    sh = islands[k]["shape"]
    fill, ring, water = set(), set(), set()
    for j in range(GH):
        for i in range(GW):
            x, y = (i + 0.5) * W / GW, (j + 0.5) * H / GH
            if y > H * PLAQUE_LINE:
                continue
            e = sh.edge(x, y)
            inn = sh.inside(x, y)
            if inn or e < 10:
                fill.add((i, j))
            if e < 12:
                ring.add((i, j))
            if not inn and e >= 10:
                water.add((i, j))
    return fill, ring, water


M = {k: masks(k) for k in journeys}
CROP = GW * sum(1 for j in range(GH) if (j + 0.5) * H / GH <= H * PLAQUE_LINE)
iou = lambda a, b: len(a & b) / max(1, len(a | b))
for i, a in enumerate(journeys):
    for b in journeys[i + 1:]:
        diff = len(M[a][0] ^ M[b][0]) / CROP
        r = iou(M[a][1], M[b][1])
        if os.environ.get("BZ_ISLANDS_IOU"):
            print(f"diff {diff:.3f} ring {r:.2f}  {a} / {b}")
        if diff < OUTLINE_MIN_DIFF:
            problems.append(f"outlines too alike: {a} and {b} (they differ on {diff:.1%} of the picture < {OUTLINE_MIN_DIFF:.0%})")
        if r > RING_MAX_IOU:
            problems.append(f"coastlines too alike: {a} and {b} (ring IoU {r:.2f} > {RING_MAX_IOU})")

for k in journeys:
    isl = islands[k]
    x0, y0, x1, y1 = isl["shape"].bbox()
    (cx0, cy0), (cx1, cy1) = to_pic(x0 - 13, y0 - 13), to_pic(x1 + 13, y1 + 13 + CLIFF)
    if cx0 < 0 or cy0 < 0 or cx1 > W or cy1 > H * PLAQUE_LINE + 2:
        problems.append(f"{k}: the coast {tuple(round(v) for v in (x0, y0, x1, y1))} leaves the picture or runs under the plaque")
    heroes = isl["heroes"]
    if len(heroes) != 1:
        problems.append(f"{k}: needs exactly one hero landmark, has {len(heroes)}")
    for hx0, hy0, hx1, hy1 in heroes:
        if hx1 - hx0 < 0.4 * (x1 - x0):
            problems.append(f"{k}: hero is {hx1 - hx0:.0f} wide, under 40 % of the island ({0.4 * (x1 - x0):.0f})")
        if hx0 < 0 or hy0 < 0 or hx1 > W or hy1 > H * PLAQUE_LINE:
            problems.append(f"{k}: hero {(hx0, hy0, hx1, hy1)} leaves the picture or runs under the plaque")
    if f'stroke-width="{HS}"' not in isl["hero"] and f"{HS / 1.35:.2f}" not in isl["hero"] and f"{HS / 1.75:.2f}" not in isl["hero"] and f"{HS / 1.9:.2f}" not in isl["hero"] and f"{HS / 1.95:.2f}" not in isl["hero"] and f'stroke-width="{HS + 3}"' not in isl["hero"]:
        problems.append(f"{k}: hero has no {HS}-unit outline")
    for cx, cy in isl["fog"]:
        if not isl["shape"].ground(cx, cy, 26):
            problems.append(f"{k}: a fog cloud at ({cx},{cy}) covers the shore")
    if len(isl["fog"]) < 3:
        problems.append(f"{k}: too little room for fog clouds over the ground")
    if k in NAMES:  # the layout reserves room for LONGEST_NAME characters on one line or LONGEST_WORD on each of two
        if len(NAMES[k]) > LONGEST_NAME or max(len(w) for w in NAMES[k].split()) > LONGEST_WORD:
            problems.append(f"{k}: '{NAMES[k]}' is longer than the plaque allows ({LONGEST_NAME} characters, {LONGEST_WORD} per word)")

if problems and not os.environ.get("BZ_ISLANDS_DRAFT"):
    raise SystemExit("island layout problems:\n  " + "\n  ".join(problems))
if problems:
    print("DRAFT (not valid):\n  " + "\n  ".join(problems))

os.makedirs(ART, exist_ok=True)
for k, isl in islands.items():
    open(os.path.join(ART, f"{k}.svg"), "w").write(picture(k) + "\n")
    if k != "generic":
        open(os.path.join(ART, f"{k}-lite.svg"), "w").write(picture(k, "lite") + "\n")
        open(os.path.join(ART, f"{k}-fog.svg"), "w").write(picture(k, "fog") + "\n")
open(os.path.join(ART, "home.svg"), "w").write(svg(f'<g transform="translate(16 2) scale(0.86)">{hb}</g>', 240, 160, defs=f"<defs>{TOPLIGHT}</defs>") + "\n")
if os.path.exists(os.path.join(ART, "fog.svg")):
    os.remove(os.path.join(ART, "fog.svg"))
json.dump(data, open(os.path.join(ROOT, "src", "paths", "islands", "islands.json"), "w"), indent=1)
print(f"wrote {len(islands)} islands (+ fog variants) + home to {os.path.relpath(ART, ROOT)}")
