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
        return "".join("M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in r) + "Z" for r in self.rings)

    def bbox(self):
        xs = [p[0] for p in self.outer]
        ys = [p[1] for p in self.outer]
        return min(xs), min(ys), max(xs), max(ys)


# ------------------------------------------------------------------------------------------- drawing helpers
OBS = []   # (x, y, r, kind) recorded while drawing props: stops keep clear of them
HERO = []  # hero boxes (x0, y0, x1, y1)
SIGNS = []


def tree(x, y, s=1.0, c="#5FAE5F", d="#4E9A50"):
    OBS.append((x, y + 6 * s, 22 * s, "tree"))
    return (f'<ellipse cx="{x + 4 * s}" cy="{y + 30 * s}" rx="{16 * s}" ry="{5 * s}" fill="{INK}" opacity="0.12"/>'
            f'<rect x="{x - 4 * s}" y="{y + 6 * s}" width="{8 * s}" height="{24 * s}" rx="{4 * s}" fill="#8B5A3C" stroke="{INK}" stroke-width="2"/>'
            f'<circle cx="{x}" cy="{y}" r="{18 * s}" fill="{c}" stroke="{INK}" stroke-width="2"/><circle cx="{x + 5 * s}" cy="{y + 5 * s}" r="{11 * s}" fill="{d}" opacity="0.5"/>'
            f'<circle cx="{x - 6 * s}" cy="{y - 6 * s}" r="{5 * s}" fill="#fff" opacity="0.3"/>')


def pine(x, y, s=1.0, c="#2F7A40"):
    OBS.append((x, y, 20 * s, "tree"))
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


def hero(x0, y0, x1, y1):
    HERO.append((x0, y0, x1, y1))
    return ""


def svg(body, w=W, h=H, defs=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{defs}{body}</svg>'


def shore(shape, sand="#F6E3A8", halo="#BDE8F7", lagoon=None):
    d = shape.d()
    out = f'<path d="{d}" fill="{halo}" fill-rule="evenodd" stroke="{halo}" stroke-width="40" stroke-linejoin="round" opacity="0.85"/>'
    if lagoon:
        out += "".join(f'<path d="M' + " L".join(f"{x:.1f} {y:.1f}" for x, y in h) + f'Z" fill="{lagoon}"/>' for h in shape.holes)
    out += f'<path d="{d}" fill="{sand}" fill-rule="evenodd" stroke="{INK}" stroke-width="26" stroke-linejoin="round"/>'
    out += f'<path d="{d}" fill="{sand}" fill-rule="evenodd" stroke="{sand}" stroke-width="19" stroke-linejoin="round"/>'
    # a lighter wet edge on the sand, light from the top-left
    out += f'<path d="{d}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" opacity="0.35" transform="translate(-2 -2)"/>'
    return out


RIM = "<!--rim-->"  # where the ground's fill ends and its props begin: the fog keeps the sand rim in colour


def ground(shape, grass, sand="#F6E3A8"):
    d = shape.d()
    return (f'<path d="{d}" fill="{grass}" fill-rule="evenodd"/>' + RIM
            + f'<path d="{d}" fill="none" stroke="{sand}" stroke-width="{2 * INSET}" stroke-linejoin="round"/>' + RIM)


islands = {}   # id -> dict(shape, shore, ground, hero, line, prefs, extra, accent)


def done(k, shape, shore_svg, ground_svg, hero_svg, line, prefs, extra=()):
    islands[k] = dict(shape=shape, shore=shore_svg, ground=ground_svg, hero=hero_svg, line=line, prefs=prefs, extra=list(extra),
                      obs=OBS[:], heroes=HERO[:], signs=SIGNS[:])
    OBS.clear()
    HERO.clear()
    SIGNS.clear()


# ------------------------------------------------------------------------------------------- the islands
# --- Word Woods (English): a crescent round a bay to the north-east, a dark pine rim and a giant open storybook
sh = Shape(resample(carve(ellipse_pts(236, 152, 212, 122), 384, 44, 104)))
gr = ground(sh, "#9FD88E")
gr += "".join(pine(x, y, s, "#245E33") for x, y, s in [(62, 140, 1.0), (66, 214, 1.0), (122, 236, .95), (176, 256, .85), (300, 254, .85), (360, 238, .9)])
gr += signpost(214, 250, "A") + signpost(258, 252, "b")
hx, hy = 186, 80  # book centre
hb = (f'<g transform="translate({hx} {hy}) scale(1.35)">'
      f'<path d="M-66 30 L-66 -28 Q-33 -46 0 -30 Q33 -46 66 -28 L66 30 Q33 16 0 32 Q-33 16 -66 30Z" fill="#5B3FC4" stroke="{INK}" stroke-width="{HS / 1.35:.2f}" stroke-linejoin="round"/>'
      f'<path d="M-58 22 L-58 -32 Q-29 -46 0 -34 L0 26 Q-29 12 -58 22Z" fill="#fff" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
      f'<path d="M58 22 L58 -32 Q29 -46 0 -34 L0 26 Q29 12 58 22Z" fill="#FFF8E6" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
      + "".join(f'<path d="M-50 {-22 + 10 * k} Q-28 {-30 + 10 * k} -8 {-24 + 10 * k}" stroke="#B9AEDB" stroke-width="3" fill="none" stroke-linecap="round"/>' for k in range(4))
      + f'<text x="29" y="-2" font-family="Baloo 2, Nunito, Arial Rounded MT Bold, Arial, sans-serif" font-weight="800" font-size="24" text-anchor="middle" fill="#1F6B2B">Aa</text>'
      f'<path d="M22 24 L22 42 L28 36 L34 42 L34 22" fill="#FF6B6B" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/></g>')
hb += hero(hx - 92, hy - 62, hx + 92, hy + 56)
done("word-woods", sh, shore(sh), gr, hb,
     [(96, 176), (150, 190), (206, 200), (262, 204), (318, 198), (372, 184)], [(300, 150), (130, 150)],
     extra=[(214, 240, 18), (258, 242, 18)])

# --- Sky School (Pilot): a long thin ribbon island, a runway down its length, a big plane flying over it
sh = Shape(resample(ellipse_pts(240, 182, 220, 78, sq=2.6)))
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
hb += hero(158, 8, 344, 140)
done("sky-school", sh, shore(sh), gr, hb, [(104, 184), (358, 184)], [(52, 206), (410, 214)])

# --- Number Hill (Maths): stepped terraces rising to the north, a giant counting-block staircase
# a staircase of terraces climbing from the south-east to a high cliff in the north-west
tiers = [(W - x, y) for x, y in [(36, 268), (36, 204), (118, 204), (118, 148), (206, 148), (206, 92), (294, 92), (294, 38), (444, 38), (444, 268)]][::-1]
sh = Shape(resample(round_corners(tiers, 14)))
gr = ground(sh, "#C9E59A")
for y0, x0, x1 in [(204, 48, 432), (148, 48, 350), (92, 48, 262)]:  # terrace steps (a darker band at each cliff)
    gr += f'<path d="M{x0} {y0} L{x1} {y0}" stroke="#9ACB6E" stroke-width="7" stroke-linecap="round"/><path d="M{x0} {y0 + 4} L{x1} {y0 + 4}" stroke="{INK}" stroke-width="1.6" opacity="0.25" stroke-linecap="round"/>'
cols = ["#FF9F43", "#FFD43B", "#2EC4B6", "#8E6CEF", "#FF6B6B"]
hb = ""
B, X0, Y0 = 34, 64, 178  # block size, left edge, base line
for i, n in enumerate([1, 2, 3, 4, 3]):
    for k in range(n):
        hb += f'<rect x="{X0 + B * i}" y="{Y0 - B * (k + 1)}" width="{B}" height="{B}" rx="5" fill="{cols[k]}" stroke="{INK}" stroke-width="{HS}"/>'
        hb += f'<rect x="{X0 + B * i + 5}" y="{Y0 - B * (k + 1) + 5}" width="{B * 0.35:.0f}" height="4" rx="2" fill="#fff" opacity="0.5"/>'
hb += f'<rect x="{X0 + 3 * B + 14}" y="{Y0 - 4 * B - 28}" width="3" height="26" fill="{INK}"/><path d="M{X0 + 3 * B + 17} {Y0 - 4 * B - 27} L{X0 + 3 * B + 36} {Y0 - 4 * B - 21} L{X0 + 3 * B + 17} {Y0 - 4 * B - 15}Z" fill="#FF9F43" stroke="{INK}" stroke-width="2"/>'
hb += hero(X0 - 4, Y0 - 4 * B - 30, X0 + 5 * B + 4, Y0 + 3)
done("number-hill", sh, shore(sh), gr, hb, [(W - x, y) for x, y in [(70, 238), (124, 236), (178, 230), (232, 220), (290, 214), (348, 216), (404, 222)]][::-1], [(320, 180), (390, 180)],
     extra=[])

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
sh = Shape(resample(smooth(o2, 2)))
gr = ground(sh, "#A9D78E")
gr += f'<path d="M210 38 L270 38" stroke="#2EC4B6" stroke-width="10" stroke-linecap="round" opacity="0.6"/>'
for x, y in [(400, 206), (414, 214)]:
    gr += f'<path d="M{x} {y} L{x + 7} {y - 22} L{x + 14} {y}Z" fill="#B79CFF" stroke="{INK}" stroke-width="2"/>'
gr += tree(110, 140, .75) + tree(372, 140, .75)
hb = (f'<path d="M226 52 L226 92 Q160 104 156 146 Q156 196 240 196 Q324 196 324 146 Q320 104 254 92 L254 52Z" fill="#E6F7FF" stroke="{INK}" stroke-width="{HS}" stroke-linejoin="round"/>'
      f'<path d="M160 140 Q240 124 320 140 Q322 192 240 192 Q158 192 160 140Z" fill="#2EC4B6"/>'
      f'<path d="M180 120 Q172 138 178 156" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.8"/>'
      f'<rect x="218" y="40" width="44" height="14" rx="4" fill="#B6A28C" stroke="{INK}" stroke-width="{HS}"/>'
      + "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{INK}" stroke-width="2.5"/>' for x, y, r, c in [(300, 44, 7, "#2EC4B6"), (314, 28, 5, "#FF8FB1"), (302, 15, 5.5, "#8E6CEF"), (256, 168, 6, "#fff"), (220, 176, 4.5, "#fff"), (282, 154, 4, "#fff")])
      + '')
hb += hero(152, 8, 328, 200)
done("fizz-lab", sh, shore(sh), gr, hb, [(90, 210), (140, 226), (195, 236), (240, 238), (285, 236), (340, 226), (390, 210)], [(110, 180), (380, 180)],
     extra=[(414, 200, 14)])

# --- Code Garden (Coding): a hard square island, grid paths, a giant </> tile
sh = Shape(resample(ellipse_pts(240, 152, 196, 120, sq=10)))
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
done("code-garden", sh, shore(sh), gr, hb, [(72, 196), (132, 200), (192, 204), (252, 206), (312, 204), (372, 200), (408, 196)], [(80, 150), (400, 150)])

# --- Wild Shore (Nature): a long curved crescent round a coral reef to the north, a big sea turtle swimming in the reef
sh = Shape(resample(carve(ellipse_pts(240, 150, 216, 124), 240, -46, 182)))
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
done("wild-shore", sh, shore(sh, "#F3E0A0", "#B5EFE0"), gr, hb, [(62, 170), (108, 206), (166, 228), (240, 236), (314, 228), (372, 206), (418, 170)], [(150, 190), (330, 190)])

# --- Postcard Port (Geography): a long hook with a breakwater, a giant globe, a small lighthouse on the point
sh = Shape(resample(ribbon([(86, 214), (150, 224), (264, 222), (356, 196), (410, 140), (414, 86), (384, 52)], (112, 72))))
gr = ground(sh, "#B4DE95")
gr += "".join(f'<ellipse cx="{x}" cy="{y}" rx="9" ry="7" fill="#A79A8E" stroke="{INK}" stroke-width="2"/>' for x, y in [(352, 36), (330, 40), (308, 46), (286, 52), (264, 60)])  # breakwater
gr += (f'<path d="M376 40 L380 6 L390 6 L394 40Z" fill="#fff" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M377.5 28 L392.5 28 L392 18 L378 18Z" fill="#E5484D"/>'
       f'<rect x="378" y="0" width="14" height="8" rx="2" fill="#FFD43B" stroke="{INK}" stroke-width="2"/>')
for i, c in enumerate(["#FFBE98", "#9DD6F5", "#FFE27A"]):  # harbour houses
    x = 300 + 26 * i
    gr += f'<rect x="{x + 40}" y="{98 - 14 * i}" width="22" height="22" fill="{c}" stroke="{INK}" stroke-width="2"/><path d="M{x + 37} {100 - 14 * i} L{x + 51} {86 - 14 * i} L{x + 65} {100 - 14 * i}Z" fill="#E5484D" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
gr += f'<rect x="22" y="198" width="34" height="9" rx="3" fill="#B98A5E" stroke="{INK}" stroke-width="1.5"/>'
hx, hy = 186, 100
hb = (f'<rect x="{hx - 34}" y="{hy + 82}" width="68" height="16" rx="6" fill="#8B5A3C" stroke="{INK}" stroke-width="{HS}"/><rect x="{hx - 5}" y="{hy + 62}" width="10" height="22" fill="#8B5A3C" stroke="{INK}" stroke-width="3"/>'
      f'<circle cx="{hx}" cy="{hy}" r="72" fill="#5BC0F0" stroke="{INK}" stroke-width="{HS}"/>'
      f'<path d="M{hx - 44} {hy - 20} Q{hx - 26} {hy - 50} {hx - 4} {hy - 34} Q{hx + 4} {hy - 8} {hx - 22} {hy + 6} Q{hx - 40} {hy + 4} {hx - 44} {hy - 20}Z M{hx + 12} {hy + 16} Q{hx + 40} {hy + 2} {hx + 50} {hy + 26} Q{hx + 36} {hy + 50} {hx + 20} {hy + 42}Z M{hx + 18} {hy - 46} Q{hx + 40} {hy - 50} {hx + 50} {hy - 28} Q{hx + 34} {hy - 22} {hx + 18} {hy - 46}Z" fill="#7CCB7C" stroke="{INK}" stroke-width="2"/>'
      f'<path d="M{hx - 66} {hy} Q{hx} {hy + 22} {hx + 66} {hy}" stroke="#fff" stroke-width="2.5" fill="none" opacity="0.6"/>'
      f'<path d="M{hx - 82} {hy + 10} A84 84 0 0 0 {hx + 82} {hy + 10}" stroke="{INK}" stroke-width="{HS}" fill="none" stroke-linecap="round"/>'
      f'<circle cx="{hx - 24}" cy="{hy - 28}" r="10" fill="#fff" opacity="0.35"/>')
hb += hero(hx - 88, hy - 76, hx + 88, hy + 100)
done("postcard-port", sh, shore(sh), gr, hb, [(120, 240), (168, 247), (218, 246), (266, 240), (316, 222), (366, 190)], [(412, 110), (54, 214)])

# --- Market Square (Money): a hard hexagon, warm paving in the middle, three striped market stalls, a coin stack
hexo = [(240 + 222 * math.cos(math.pi / 3 * i), 154 + 126 * math.sin(math.pi / 3 * i)) for i in range(6)]
sh = Shape(resample(round_corners(hexo, 10)))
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
done("market-square", sh, shore(sh), gr, hb, [(84, 180), (136, 198), (190, 210), (240, 214), (290, 210), (344, 198), (396, 180)], [(100, 140), (380, 228)])

# --- Calm Cove (Feelings): a ring round a heart-shaped teal lagoon with lily pads
outer = resample(ellipse_pts(240, 148, 196, 126, sq=2.3))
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
done("calm-cove", sh, shore(sh, lagoon="#4FD1C5"), gr, hb, [(82, 172), (110, 212), (160, 238), (220, 250), (284, 248), (340, 234), (378, 208), (398, 172)], [(90, 120), (390, 120)])

# --- Build Yard (Engineering): a rectangle with a notched dock to the north-east, a concrete quay, a tall crane
yard = [(36, 150), (214, 150), (214, 40), (444, 40), (444, 262), (36, 262)]  # an L: the dock basin cuts out the north-west
sh = Shape(resample(round_corners(yard, 12)))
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
done("build-yard", sh, shore(sh, quay, "#D5E6EE"), gr, hb, [(72, 210), (128, 222), (188, 228), (248, 230), (308, 228), (364, 220), (410, 208)], [(120, 200), (260, 120)])

# --- Safety Lookout (Online safety): a twin-peaked rock with a stone rim and a big shield with a keyhole
sh = Shape(resample(ellipse_pts(240, 172, 222, 100, sq=1.5, extra=lambda t: 0.85 * g(t, -2.08, 0.26) + 0.85 * g(t, -1.06, 0.26))))
stone = "#D3CCC2"
gr = ground(sh, "#B2D99A", stone)
gr += "".join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r * 0.6}" fill="#A79A8E" stroke="{INK}" stroke-width="2"/>' for x, y, r in [(128, 64, 11), (352, 64, 11), (70, 220, 10), (410, 220, 10)])
gr += tree(100, 150, .7) + tree(380, 150, .7)
hx, hy = 240, 98
hb = (f'<path d="M{hx - 84} {hy - 64} Q{hx} {hy - 80} {hx + 84} {hy - 64} L{hx + 84} {hy - 4} Q{hx + 84} {hy + 52} {hx} {hy + 80} Q{hx - 84} {hy + 52} {hx - 84} {hy - 4}Z" fill="#4F5BD5" stroke="{INK}" stroke-width="{HS}" stroke-linejoin="round"/>'
      f'<path d="M{hx - 70} {hy - 52} Q{hx} {hy - 66} {hx + 70} {hy - 52} L{hx + 70} {hy - 6} Q{hx + 70} {hy + 42} {hx} {hy + 66} Q{hx - 70} {hy + 42} {hx - 70} {hy - 6}Z" fill="none" stroke="#9BA4F0" stroke-width="4"/>'
      f'<circle cx="{hx}" cy="{hy - 6}" r="17" fill="#FFD43B" stroke="{INK}" stroke-width="4"/><path d="M{hx - 9} {hy + 4} L{hx + 9} {hy + 4} L{hx + 6} {hy + 40} L{hx - 6} {hy + 40}Z" fill="#FFD43B" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
      f'<circle cx="{hx}" cy="{hy - 6}" r="8" fill="{INK}"/><path d="M{hx - 3} {hy} L{hx + 3} {hy} L{hx + 2} {hy + 18} L{hx - 2} {hy + 18}Z" fill="{INK}"/>')
hb += hero(hx - 92, hy - 80, hx + 92, hy + 84)
done("safety-lookout", sh, shore(sh, stone, "#CFE6F2"), gr, hb, [(84, 200), (134, 218), (186, 228), (240, 232), (294, 228), (346, 218), (396, 200)], [(110, 120), (370, 120)])

# --- Generic island (a path without its own island yet)
sh = Shape(resample(ellipse_pts(240, 158, 200, 114, extra=lambda t: 0.06 * math.sin(3 * t + 1))))
gr = ground(sh, "#A9DB91") + "".join(tree(x, y, s) for x, y, s in [(90, 100, .9), (140, 74, .8), (330, 70, .9), (390, 104, .8)])
done("generic", sh, shore(sh), gr, "", [(110, 166), (168, 146), (228, 170), (288, 186), (344, 166), (376, 156)], [(240, 128), (180, 236)])

# --- Home islet (Monster Island, 240x160): the monster's house, two horn rocks, a dock and a flag
home = Shape(resample(ellipse_pts(116, 92, 84, 44, extra=lambda t: 0.5 * g(t, -2.2, 0.25) + 0.5 * g(t, -0.95, 0.25))))
hb = shore(home) + ground(home, "#A6DC93")
hb += (f'<path d="M58 70 Q50 40 64 26 Q70 48 78 66Z M152 66 Q162 40 176 30 Q174 54 168 70Z" fill="#8E6CEF" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
       f'<rect x="188" y="94" width="48" height="10" rx="3" fill="#B98A5E" stroke="{INK}" stroke-width="2"/>' + "".join(f'<rect x="{x}" y="102" width="5" height="14" fill="#8B5A3C"/>' for x in (194, 212, 228))
       + f'<rect x="94" y="74" width="44" height="34" rx="4" fill="#FFF4D6" stroke="{INK}" stroke-width="3"/><path d="M88 76 L116 50 L144 76Z" fill="#8E6CEF" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
       f'<rect x="110" y="88" width="12" height="20" rx="5" fill="#8B5A3C" stroke="{INK}" stroke-width="2"/>'
       f'<rect x="140" y="30" width="3" height="36" fill="{INK}"/><path d="M143 32 L166 38 L143 46Z" fill="#FFD43B" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>')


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


FOG_DEFS = ('<defs><filter id="grey" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.12"/></filter>'
            '<filter id="half" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.5"/></filter></defs>')


def fog_svg(k):
    isl = islands[k]
    clouds = "".join(cloud(x, y, 0.85, 0.88) for x, y in isl["fog"])
    fill, rim, props = isl["ground"].split(RIM)
    return svg(isl["shore"] + f'<g filter="url(#grey)">{fill}</g>{rim}<g filter="url(#grey)" opacity="0.9">{props}</g><g filter="url(#half)">{isl["hero"]}</g>' + clouds, defs=FOG_DEFS)


for k in islands:
    islands[k]["fog"] = fog_points(k)


# ------------------------------------------------------------------------------------------- journey checks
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
        t = d / seg[j]
        a, b = line[j], line[j + 1]
        out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


R = 16
PX = 2.0
MON_W, MON_H = 46, 48
FIG_W, FIG_H = 52, 59


def stop_r(gap):
    return min(44 / PX, 0.43 * gap)


def circle_rect(cx, cy, r, x0, y0, x1, y1):
    nx, ny = max(x0, min(cx, x1)), max(y0, min(cy, y1))
    return math.hypot(cx - nx, cy - ny) < r


def rects_hit(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


problems = []
data = {}
for k, isl in islands.items():
    sh, line = isl["shape"], isl["line"]
    obs = isl["obs"] + [(x, y, r, "extra") for x, y, r in isl["extra"]]
    monsters, stopcircles = [], []
    for n in (5, 6, 7, 8):
        st = sample(line, n)
        gap = min(math.dist(a, b) for a, b in zip(st, st[1:]))
        if gap < 2 * R + 4:
            problems.append(f"{k}: {n} stops are only {gap:.0f} apart")
        r = stop_r(gap)
        for i, (x, y) in enumerate(st):
            if not sh.ground(x, y, R - 4):
                problems.append(f"{k}: stop {i + 1}/{n} at ({x:.0f},{y:.0f}) leaves the ground")
            hit = [o for o in obs if math.dist((x, y), o[:2]) < R + o[2] - 4]
            hit += [h for h in isl["heroes"] if circle_rect(x, y, R - 2, *h)]
            if hit:
                problems.append(f"{k}: stop {i + 1}/{n} at ({x:.0f},{y:.0f}) hits {tuple(round(v) for v in hit[0][:4] if isinstance(v, (int, float)))}")
            m = (x - MON_W / 2, y - r - MON_H + 6, x + MON_W / 2, y - r + 6)
            for sx, sy, sr in isl["signs"]:
                if circle_rect(sx, sy, sr - 4, *m):
                    problems.append(f"{k}: the monster on stop {i + 1}/{n} hits a sign")
            monsters.append(m)
            stopcircles.append((x, y, r))

    def clear(x, y, taken):
        fig = (x - FIG_W / 2, y - FIG_H, x + FIG_W / 2, y)
        if not all(sh.ground(px_, py_) for px_, py_ in [(x - FIG_W / 2 + 6, y), (x + FIG_W / 2 - 6, y), (x, y - FIG_H / 2)]):
            return False
        if any(circle_rect(cx, cy, cr + 4, *fig) for cx, cy, cr in stopcircles):
            return False
        if any(circle_rect(sx, sy, sr - 4, *fig) for sx, sy, sr in isl["signs"]):
            return False
        if any(rects_hit(fig, m) for m in monsters) or any(rects_hit(fig, t) for t in taken):
            return False
        return True

    chosen, taken = [], []
    for px_, py_ in isl["prefs"]:
        best = None
        for gx in range(30, 451, 4):
            for gy in range(60, 291, 4):
                if clear(gx, gy, taken):
                    d = math.hypot(gx - px_, gy - py_)
                    if best is None or d < best[0]:
                        best = (d, gx, gy)
        if best is None:
            problems.append(f"{k}: no clear spot for a character near {(px_, py_)}")
            continue
        chosen.append((best[1], best[2]))
        taken.append((best[1] - FIG_W / 2, best[2] - FIG_H, best[1] + FIG_W / 2, best[2]))
    data[k] = {"line": [[round(x / W, 4), round(y / H, 4)] for x, y in line], "spots": [[round(x / W, 4), round(y / H, 4)] for x, y in chosen]}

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
    if x0 < 15 or y0 < 15 or x1 > W - 15 or (y1 + 9.5) > H * PLAQUE_LINE + 2:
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
    open(os.path.join(ART, f"{k}.svg"), "w").write(svg(isl["shore"] + isl["ground"] + isl["hero"]) + "\n")
    if k != "generic":
        open(os.path.join(ART, f"{k}-fog.svg"), "w").write(fog_svg(k) + "\n")
open(os.path.join(ART, "home.svg"), "w").write(svg(hb, 240, 160) + "\n")
if os.path.exists(os.path.join(ART, "fog.svg")):
    os.remove(os.path.join(ART, "fog.svg"))
json.dump(data, open(os.path.join(ROOT, "src", "paths", "islands", "islands.json"), "w"), indent=1)
print(f"wrote {len(islands)} islands (+ fog variants) + home to {os.path.relpath(ART, ROOT)}")
