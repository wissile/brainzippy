"""Original island illustrations for the ocean map and journey islands (docs/PATHS.md, D-041, D-049).

Writes src/paths/islands/art/<id>.svg (viewBox 480x300, flat style like Monster Island), home.svg, fog.svg and
src/paths/islands/islands.json: each island's stop band (a polyline in 0..1 island coordinates, checked here to stay
on grass and clear of trees, signs and buildings for 5..8 stops) and two character spots.

Every journey island has its own outline and one big landmark (D-049) so it is recognisable on the zoomed-out ocean,
where an island can be as small as ~120 px wide. Checks (the script fails on any problem):
  - stop bands and character spots (journey view, as before);
  - unique silhouettes: outline + landmark masks differ pairwise (IoU below SIL_MAX_IOU);
  - no overlaps: landmarks stay inside the picture and clear of each other and of the stop band;
  - plaque fits: the landmark stays above the band the ocean's name plaque covers, and each island name fits the
    narrowest plaque at the smallest font.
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


def blob(cx, cy, rx, ry, seed, amp=0.07, n=72, square=1.0, extra=None):
    rnd = random.Random(seed)
    harm = [(k, rnd.uniform(0.3, 1) * amp / k ** 0.6, rnd.uniform(0, 6.28)) for k in range(2, 7)]
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        r = 1 + sum(a * math.sin(k * t + p) for k, a, p in harm)
        if extra:
            r += extra(t)
        c, s = math.cos(t), math.sin(t)
        if square != 1.0:  # superellipse
            m = (abs(c) ** square + abs(s) ** square) ** (-1 / square)
            c, s = c * m, s * m
        pts.append((cx + rx * r * c, cy + ry * r * s))
    return pts


def scale(pts, f, cx=W / 2, cy=H / 2 + 6):
    return [(cx + (x - cx) * f, cy + (y - cy) * f) for x, y in pts]


def path(pts):
    n = len(pts)
    d = f"M{pts[0][0]:.1f} {pts[0][1]:.1f}"
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}"
    return d + "Z"


def inside(pts, x, y):
    c = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i - 1], pts[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


OBS = []


def tree(x, y, s=1.0, c="#5FAE5F", d="#4E9A50"):
    OBS.append((x, y + 6 * s, 22 * s, "tree"))
    return (f'<ellipse cx="{x}" cy="{y + 30 * s}" rx="{16 * s}" ry="{5 * s}" fill="{INK}" opacity="0.1"/>'
            f'<rect x="{x - 4 * s}" y="{y + 6 * s}" width="{8 * s}" height="{24 * s}" rx="{4 * s}" fill="#8B5A3C"/>'
            f'<circle cx="{x}" cy="{y}" r="{18 * s}" fill="{c}"/><circle cx="{x + 5 * s}" cy="{y + 5 * s}" r="{11 * s}" fill="{d}" opacity="0.5"/>'
            f'<circle cx="{x - 6 * s}" cy="{y - 6 * s}" r="{5 * s}" fill="#fff" opacity="0.25"/>')


def pine(x, y, s=1.0):
    OBS.append((x, y, 20 * s, "tree"))
    return (f'<ellipse cx="{x}" cy="{y + 26 * s}" rx="{13 * s}" ry="{4 * s}" fill="{INK}" opacity="0.1"/>'
            f'<rect x="{x - 3 * s}" y="{y + 14 * s}" width="{6 * s}" height="{12 * s}" fill="#8B5A3C"/>'
            f'<path d="M{x} {y - 26 * s} L{x + 16 * s} {y + 16 * s} L{x - 16 * s} {y + 16 * s}Z" fill="#3F8F4F"/>'
            f'<path d="M{x} {y - 26 * s} L{x + 16 * s} {y + 16 * s} L{x} {y + 16 * s}Z" fill="#2F7A40" opacity="0.6"/>')


def palm(x, y, s=1.0, flip=1):
    f = flip
    OBS.append((x, y + 12 * s, 22 * s, "tree"))
    return (f'<ellipse cx="{x}" cy="{y + 34 * s}" rx="{14 * s}" ry="{4 * s}" fill="{INK}" opacity="0.1"/>'
            f'<path d="M{x} {y + 34 * s} Q{x + 6 * f * s} {y + 14 * s} {x + 2 * f * s} {y - 4 * s}" stroke="#9A6A45" stroke-width="{6 * s}" fill="none" stroke-linecap="round"/>'
            + "".join(f'<path d="M{x + 2 * f * s} {y - 4 * s} Q{x + (2 + dx * 0.6) * f * s} {y + (dy - 10) * s} {x + (2 + dx) * f * s} {y + dy * s}" stroke="#4FA85A" stroke-width="{7 * s}" fill="none" stroke-linecap="round"/>'
                      for dx, dy in [(-20, 4), (20, 6), (-14, -14), (16, -12), (2, -20)])
            + f'<circle cx="{x + 2 * f * s}" cy="{y}" r="{3.5 * s}" fill="#8B5A3C"/>')


def cloud(x, y, s=1.0, o=0.95):
    return (f'<g opacity="{o}"><ellipse cx="{x}" cy="{y}" rx="{30 * s}" ry="{13 * s}" fill="#fff"/>'
            f'<circle cx="{x - 12 * s}" cy="{y - 8 * s}" r="{12 * s}" fill="#fff"/><circle cx="{x + 8 * s}" cy="{y - 12 * s}" r="{15 * s}" fill="#fff"/></g>')


def svg(body, w=W, h=H):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{body}</svg>'


def base(land_pts, grass, halo="#BDE8F7"):
    return (f'<path d="{path(scale(land_pts, 1.10))}" fill="{halo}" opacity="0.8"/>'
            f'<path d="{path(scale(land_pts, 1.03))}" fill="#F6E3A8"/>'
            f'<path d="{path(scale(land_pts, 0.995))}" fill="#EBD28E" opacity="0.6"/>'
            f'<path d="{path(scale(land_pts, 0.9))}" fill="{grass}"/>')


def clear_band(land, pad=0.88):
    return scale(land, pad)


def g(t, t0, w):
    """A bump of width w (radians) at angle t0 on the outline (0 = east, pi/2 = south), wrapping around."""
    d = (t - t0 + math.pi) % (2 * math.pi) - math.pi
    return math.exp(-((d / w) ** 2))


SIL = []  # landmark boxes (x0, y0, x1, y1) of the island being drawn: silhouette + overlap + plaque checks


def mark(x0, y0, x1, y1):
    SIL.append((x0, y0, x1, y1))
    return ""



islands = {}
obstacles = {}
landmarks = {}


def done(k, body, land):
    islands[k] = (svg(body), land)
    obstacles[k] = OBS[:]
    landmarks[k] = SIL[:]
    OBS.clear()
    SIL.clear()


def signpost(x, y, ch, color="#1F6B2B"):
    OBS.append((x, y - 10, 20, "sign"))
    return (f'<rect x="{x - 2}" y="{y - 4}" width="4" height="22" fill="#8B5A3C"/><rect x="{x - 14}" y="{y - 26}" width="28" height="24" rx="6" fill="#fff" stroke="{INK}" stroke-width="2.5"/>'
            f'<text x="{x}" y="{y - 8}" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="700" font-size="17" text-anchor="middle" fill="{color}">{ch}</text>')


def lantern(x, y):
    return (f'<rect x="{x - 2}" y="{y - 18}" width="4" height="30" fill="#5A4636"/><circle cx="{x}" cy="{y - 22}" r="11" fill="#FFE27A" opacity="0.5"/>'
            f'<rect x="{x - 6}" y="{y - 28}" width="12" height="12" rx="3" fill="#FFD43B" stroke="{INK}" stroke-width="2"/>')


# --- Word Woods (English): a C-shaped island round a bay, a forest rim and a giant open storybook
land = blob(240, 156, 196, 128, seed=3, amp=0.05, extra=lambda t: -0.46 * g(t, 0.85, 0.32) + 0.10 * g(t, 3.6, 0.5) + 0.06 * g(t, -1.2, 0.4))
b = base(land, "#9FD88E")
trees = [(70, 120, .9), (98, 92, 1), (140, 72, 1.1), (190, 58, 1), (240, 70, .9), (408, 112, .9), (86, 204, .9), (118, 236, 1)]
b += "".join(tree(x, y, s) for x, y, s in trees)
b += pine(160, 240, .9) + pine(250, 252, .8)
# the storybook: cover, two curved pages with lines, a ribbon (drawn at the top centre, shifted to the north-east hill)
t = ''
t += f'<path d="M172 98 L172 40 Q206 22 240 38 Q274 22 308 40 L308 98 Q274 84 240 100 Q206 84 172 98Z" fill="#5B3FC4" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
t += f'<path d="M180 90 L180 36 Q210 22 240 34 L240 94 Q210 80 180 90Z" fill="#fff" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
t += f'<path d="M300 90 L300 36 Q270 22 240 34 L240 94 Q270 80 300 90Z" fill="#FFF8E6" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
t += "".join(f'<path d="M{190} {48 + 10 * k} Q210 {40 + 10 * k} 232 {46 + 10 * k}" stroke="#B9AEDB" stroke-width="3" fill="none" stroke-linecap="round"/>' for k in range(4))
t += "".join(f'<path d="M{248} {46 + 10 * k} Q270 {40 + 10 * k} 290 {48 + 10 * k}" stroke="#E8C77E" stroke-width="3" fill="none" stroke-linecap="round"/>' for k in range(4))
t += f'<text x="264" y="66" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="700" font-size="22" text-anchor="middle" fill="#1F6B2B">Aa</text>'
t += f'<path d="M262 94 L262 112 L268 106 L274 112 L274 92" fill="#FF6B6B" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
b += f'<g transform="translate(64 0)">{t}</g>'
b += mark(236, 22, 372, 112)
b += lantern(186, 112) + lantern(150, 200)
b += signpost(196, 246, "A") + signpost(290, 240, "b")
done("word-woods", b, land)

# --- Number Hill (Maths): a peaked island (a bump to the north) with terraced hills and counting-block towers
land = blob(240, 168, 204, 110, seed=11, amp=0.04, extra=lambda t: 0.42 * max(0, -math.sin(t)) ** 6 + 0.1 * g(t, 0.5, 0.35) + 0.1 * g(t, 2.64, 0.35) - 0.18 * g(t, -0.55, 0.3) - 0.18 * g(t, -2.6, 0.3))
b = base(land, "#C9E59A")
for x, w, h, c in [(150, 110, 70, "#A9D47E"), (300, 140, 96, "#9ACB6E"), (390, 90, 56, "#B3D98A")]:
    y = 116
    b += f'<path d="M{x - w / 2} {y} Q{x} {y - h * 2} {x + w / 2} {y}Z" fill="{c}"/>'
    for k in (0.35, 0.6):
        b += f'<path d="M{x - w / 2 * (1 - k)} {y - h * k * 1.25} Q{x} {y - h * k * 1.25 - 6} {x + w / 2 * (1 - k)} {y - h * k * 1.25}" stroke="#86B85E" stroke-width="3" fill="none" stroke-linecap="round"/>'
b += f'<rect x="298" y="10" width="3" height="22" fill="{INK}"/><path d="M301 11 L320 17 L301 23Z" fill="#FF9F43"/>'
b += mark(232, 10, 368, 116)
cols = ["#FF9F43", "#FFD43B", "#2EC4B6", "#8E6CEF"]
# a big 1-2-3-4 staircase of counting blocks on the hillside
for i in range(4):
    for k in range(i + 1):
        b += f'<rect x="{160 + 24 * i}" y="{92 - 23 * k}" width="23" height="23" rx="4" fill="{cols[k]}" stroke="{INK}" stroke-width="2.5"/>'
b += mark(160, 23, 256, 115)
for bx, n in [(60, 1), (82, 2), (104, 3)]:
    for k in range(n):
        b += f'<rect x="{bx}" y="{232 - 20 * k}" width="19" height="19" rx="4" fill="{cols[k]}" stroke="{INK}" stroke-width="2"/>'
for bx, n in [(368, 3), (390, 2), (412, 1)]:
    for k in range(n):
        b += f'<rect x="{bx}" y="{236 - 20 * k}" width="19" height="19" rx="4" fill="{cols[k]}" stroke="{INK}" stroke-width="2"/>'
b += tree(70, 150, .8) + tree(420, 150, .8) + tree(230, 250, .7)
done("number-hill", b, land)

# --- Sky School (Pilot): a long thin island with a runway, a control tower, a hangar and a plane taking off
land = blob(240, 164, 222, 90, seed=21, amp=0.05)
b = base(land, "#B8E59C")
b += '<rect x="100" y="126" width="290" height="44" rx="22" fill="#8C93A8"/>'
b += "".join(f'<rect x="{x}" y="146" width="18" height="4" rx="2" fill="#fff"/>' for x in range(124, 370, 30))
b += f'<rect x="74" y="74" width="24" height="72" rx="3" fill="#E9EEF5" stroke="{INK}" stroke-width="2.5"/><rect x="64" y="54" width="44" height="24" rx="6" fill="#9DD6F5" stroke="{INK}" stroke-width="2.5"/><rect x="83" y="42" width="6" height="12" fill="{INK}"/><circle cx="86" cy="40" r="4" fill="#E5484D"/>'
b += mark(64, 36, 108, 146)
b += f'<path d="M318 122 Q356 62 394 122Z" fill="#E5484D" stroke="{INK}" stroke-width="2.5"/><rect x="342" y="100" width="28" height="22" rx="2" fill="#5A2730"/>'
b += mark(318, 62, 394, 122)
b += f'<rect x="420" y="98" width="3" height="40" fill="{INK}"/><path d="M423 100 L448 104 L446 112 L423 114Z" fill="#E5484D"/><path d="M430 101 L436 102 L436 113 L430 113Z" fill="#fff"/>'
# the plane climbing over the sea, with a dotted trail
b += f'<path d="M150 74 Q178 60 196 48" stroke="#fff" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round" fill="none"/>'
b += (f'<g transform="translate(232 34) rotate(-18)"><path d="M-36 0 Q-36 -9 -24 -9 L26 -9 Q40 -9 42 0 Q40 9 26 9 L-24 9 Q-36 9 -36 0Z" fill="#fff" stroke="{INK}" stroke-width="3"/>'
      f'<path d="M-4 -8 L8 -30 L18 -30 L12 -8Z M-4 8 L8 30 L18 30 L12 8Z" fill="#E5484D" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
      f'<path d="M-34 -6 L-40 -22 L-30 -22 L-24 -8Z" fill="#E5484D" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
      f'<circle cx="22" cy="-2" r="4" fill="#9DD6F5" stroke="{INK}" stroke-width="2"/><circle cx="10" cy="-2" r="4" fill="#9DD6F5" stroke="{INK}" stroke-width="2"/></g>')
b += mark(188, 4, 282, 66)
b += tree(130, 214, .8) + tree(360, 214, .8)
b += cloud(110, 30, .8) + cloud(400, 34, 1.0)
done("sky-school", b, land)

# --- Fizz Lab (Science): a three-lobed rocky island with a big bubbling volcano and crystals
land = blob(240, 160, 196, 118, seed=37, amp=0.06, extra=lambda t: 0.15 * math.cos(3 * (t + 0.35)) + 0.10 * g(t, -0.7, 0.4))
b = base(land, "#A9D78E", halo="#C3EAF7")
b += f'<path d="M292 132 L340 30 L380 30 L428 132Z" fill="#A0806A" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M340 30 L380 30 L368 54 L352 48Z" fill="#FF6B6B"/>'
b += f'<path d="M292 132 L340 30 L352 48 L322 132Z" fill="#8A6B57" opacity="0.6"/>'
b += f'<path d="M352 48 Q348 70 356 84 Q362 70 368 54Z" fill="#FF6B6B" opacity="0.9"/>'
for x, y, r, c in [(358, 26, 9, "#FF8FB1"), (378, 16, 7, "#8E6CEF"), (342, 14, 6, "#2EC4B6"), (364, 2, 5, "#FF8FB1")]:
    b += f'<circle cx="{x}" cy="{y + 8}" r="{r}" fill="{c}" stroke="{INK}" stroke-width="2"/>'
b += mark(292, 5, 428, 132)
# a round-bottom flask on the shore
b += f'<path d="M134 64 L134 84 Q112 94 116 112 Q122 128 146 128 Q170 128 176 112 Q180 94 158 84 L158 64Z" fill="#E6F7FF" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M118 106 Q146 98 174 106 Q172 124 146 124 Q120 124 118 106Z" fill="#2EC4B6"/><rect x="130" y="58" width="32" height="8" rx="3" fill="#B6A28C" stroke="{INK}" stroke-width="2"/>'
b += mark(112, 58, 180, 128)
for x, y in [(80, 200), (98, 214), (400, 220)]:
    b += f'<path d="M{x} {y} L{x + 7} {y - 22} L{x + 14} {y}Z" fill="#B79CFF" stroke="{INK}" stroke-width="2"/>'
b += tree(220, 76, .8) + tree(250, 250, .8) + tree(340, 236, .7)
done("fizz-lab", b, land)

# --- Code Garden (Coding): a square island with tidy garden beds and a giant </> code tile
land = blob(240, 160, 192, 118, seed=5, amp=0.02, square=6)
b = base(land, "#BCE384")
for x, y in [(70, 78), (300, 74), (360, 74), (80, 210), (330, 214), (390, 210)]:
    b += f'<rect x="{x}" y="{y}" width="50" height="34" rx="6" fill="#8DC45C"/>' + "".join(
        f'<rect x="{x + 6}" y="{y + 6 + 9 * k}" width="38" height="4" rx="2" fill="#6EA845"/>' for k in range(3))
b += f'<rect x="176" y="22" width="88" height="80" rx="14" fill="#FFD43B" stroke="{INK}" stroke-width="3.5"/><rect x="176" y="90" width="88" height="12" rx="6" fill="#E6B800"/>'
b += f'<path d="M204 44 L190 62 L204 80 M236 44 L250 62 L236 80 M226 40 L214 84" stroke="{INK}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
b += mark(176, 22, 264, 102)
for i, c in enumerate(["#2EC4B6", "#FF9F43", "#8E6CEF"]):  # arrow tiles leading to it
    x = 130 + 0 * i
    b += f'<rect x="{126}" y="{40 + 22 * i}" width="20" height="20" rx="4" fill="{c}" stroke="{INK}" stroke-width="2"/><path d="M131 {50 + 22 * i} L141 {50 + 22 * i} M137 {46 + 22 * i} L141 {50 + 22 * i} L137 {54 + 22 * i}" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
b += mark(126, 40, 146, 102)
b += tree(420, 140, .8) + tree(60, 150, .7)
done("code-garden", b, land)

# --- Wild Shore (Nature): a kidney-shaped island round a coral bay, tall palms and a turtle
land = blob(236, 156, 205, 116, seed=44, amp=0.06, extra=lambda t: -0.34 * g(t, 0.6, 0.3) + 0.14 * g(t, 3.9, 0.35) + 0.12 * g(t, 0.05, 0.16))
b = base(land, "#A6DC93", halo="#B5EFE0")
for x, y, s, c in [(392, 238, 1.0, "#FF8FB1"), (420, 222, .8, "#FF9F43"), (370, 256, .7, "#B79CFF")]:  # coral in the bay
    b += (f'<path d="M{x} {y + 18 * s} L{x} {y} M{x} {y + 8 * s} Q{x - 10 * s} {y + 4 * s} {x - 12 * s} {y - 8 * s} M{x} {y + 6 * s} Q{x + 10 * s} {y} {x + 12 * s} {y - 10 * s}" '
          f'stroke="{c}" stroke-width="{7 * s}" stroke-linecap="round" fill="none"/>')
b += mark(358, 212, 432, 274)
b += palm(80, 108, .9) + palm(126, 62, 1.25, -1) + palm(330, 50, 1.3) + palm(410, 110, .9, -1) + palm(100, 200, .9)
b += mark(100, 36, 150, 96) + mark(304, 24, 362, 84)
b += (f'<g transform="translate(230 70)"><ellipse rx="26" ry="18" fill="#5FAE5F" stroke="{INK}" stroke-width="2.5"/><path d="M-14 -8 L0 -14 L14 -8 L14 6 L0 12 L-14 6Z" fill="#4E9A50"/>'
      f'<circle cx="30" cy="-2" r="9" fill="#7CCB7C" stroke="{INK}" stroke-width="2.5"/><circle cx="33" cy="-4" r="2" fill="{INK}"/>'
      f'<ellipse cx="-18" cy="16" rx="8" ry="5" fill="#7CCB7C" stroke="{INK}" stroke-width="2"/><ellipse cx="18" cy="16" rx="8" ry="5" fill="#7CCB7C" stroke="{INK}" stroke-width="2"/></g>')
b += mark(204, 52, 270, 92)
done("wild-shore", b, land)

# --- Postcard Port (Geography): a hook-shaped harbour island, a striped lighthouse on the point, harbour houses, a globe
land = blob(226, 164, 192, 114, seed=52, amp=0.04, extra=lambda t: 0.36 * g(t, -0.62, 0.2) - 0.16 * g(t, 2.5, 0.25))
b = base(land, "#B4DE95")
# the lighthouse on the hook's point, with light beams
t = ''
t += f'<path d="M404 22 L376 6 L376 38Z M418 22 L446 6 L446 38Z" fill="#FFE27A" opacity="0.65"/>'
t += f'<path d="M398 96 L403 34 L419 34 L424 96Z" fill="#fff" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
t += "".join(f'<path d="M{399.5 + k * 0.6} {84 - 20 * k} L{422.5 - k * 0.6} {84 - 20 * k} L{421.8 - k * 0.6} {74 - 20 * k} L{400.2 + k * 0.6} {74 - 20 * k}Z" fill="#E5484D"/>' for k in range(3))
t += f'<rect x="401" y="18" width="20" height="16" rx="3" fill="#FFD43B" stroke="{INK}" stroke-width="2.5"/><path d="M398 18 L411 6 L424 18Z" fill="#E5484D" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
b += f'<g transform="translate(0 6)">{t}</g>'
b += mark(376, 10, 446, 102)
# harbour houses with pointed roofs
for i, (c, r) in enumerate([("#FFBE98", "#E5484D"), ("#9DD6F5", "#34557A"), ("#FFE27A", "#A8714A"), ("#B4E3C8", "#E5484D")]):
    x = 214 + 30 * i
    b += f'<rect x="{x}" y="{84 + (i % 2) * 4}" width="26" height="{30 - (i % 2) * 4}" fill="{c}" stroke="{INK}" stroke-width="2.5"/><path d="M{x - 3} {86 + (i % 2) * 4} L{x + 13} {68 + (i % 2) * 4} L{x + 29} {86 + (i % 2) * 4}Z" fill="{r}" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/><rect x="{x + 9}" y="{100}" width="8" height="14" rx="3" fill="{INK}" opacity="0.7"/>'
b += mark(211, 68, 333, 114)
# a globe on a stand
b += (f'<rect x="140" y="104" width="22" height="8" rx="3" fill="#8B5A3C" stroke="{INK}" stroke-width="2"/><rect x="149" y="92" width="4" height="14" fill="#8B5A3C"/>'
      f'<circle cx="151" cy="72" r="22" fill="#5BC0F0" stroke="{INK}" stroke-width="2.5"/><path d="M136 66 Q144 56 152 62 Q156 72 146 78 Q138 78 136 66Z M156 80 Q166 74 170 84 Q164 92 158 90Z" fill="#7CCB7C"/>'
      f'<path d="M126 72 A25 25 0 0 0 176 72" stroke="{INK}" stroke-width="2.5" fill="none"/>')
b += mark(126, 50, 176, 112)
b += f'<rect x="18" y="160" width="46" height="10" rx="3" fill="#B98A5E"/>' + "".join(f'<rect x="{x}" y="168" width="5" height="14" fill="#8B5A3C"/>' for x in (22, 40, 56))
b += tree(96, 128, .8) + tree(110, 226, .8) + tree(350, 236, .8)
done("postcard-port", b, land)

# --- Market Square (Money): a six-sided island with three striped market stalls and a coin fountain
land = blob(240, 160, 212, 122, seed=61, amp=0.02, extra=lambda t: math.cos(math.pi / 6) / math.cos(((t + math.pi / 6) % (math.pi / 3)) - math.pi / 6) - 1)
b = base(land, "#C2E39A")
for i, (c, goods) in enumerate([("#E5484D", "#FF9F43"), ("#2EC4B6", "#FFD43B"), ("#8E6CEF", "#FF8FB1")]):
    x = 156 + 64 * i
    b += f'<rect x="{x - 26}" y="84" width="52" height="26" rx="3" fill="#C9935F" stroke="{INK}" stroke-width="2.5"/>'
    b += "".join(f'<circle cx="{x - 16 + 11 * k}" cy="82" r="5.5" fill="{goods}" stroke="{INK}" stroke-width="1.5"/>' for k in range(4))
    b += f'<rect x="{x - 26}" y="52" width="4" height="34" fill="{INK}"/><rect x="{x + 22}" y="52" width="4" height="34" fill="{INK}"/>'
    b += f'<path d="M{x - 32} 56 L{x - 26} 36 L{x + 26} 36 L{x + 32} 56Z" fill="#fff" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
    b += "".join(f'<path d="M{x - 30 + 16 * k} 56 L{x - 25 + 13 * k} 36 L{x - 19 + 13 * k} 36 L{x - 22 + 16 * k} 56Z" fill="{c}"/>' for k in range(4))
    b += f'<path d="M{x - 32} 56 ' + "".join(f'Q{x - 28 + 16 * k} 66 {x - 24 + 16 * k} 56 ' for k in range(4)) + f'" fill="{c}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
b += mark(124, 34, 352, 110)
b += f'<path d="M110 30 Q240 52 370 30" stroke="{INK}" stroke-width="1.5" fill="none"/>' + "".join(
    f'<path d="M{124 + 22 * k} {33 + 6 * math.sin(k / 11 * math.pi) * 2.6} l6 12 l6 -12Z" fill="{["#FFD43B", "#E5484D", "#2EC4B6"][k % 3]}"/>' for k in range(12))
# a coin sign on a post
b += f'<rect x="402" y="96" width="4" height="40" fill="#8B5A3C"/><circle cx="404" cy="90" r="18" fill="#FFD43B" stroke="{INK}" stroke-width="3"/><circle cx="404" cy="90" r="11" fill="none" stroke="#E6B800" stroke-width="3"/>'
b += mark(386, 72, 422, 136)
b += tree(76, 130, .8) + tree(100, 222, .8) + tree(380, 224, .8)
done("market-square", b, land)

# --- Calm Cove (Feelings): a horseshoe island round a still pool, lily pads, a rainbow over the cove
land = blob(240, 160, 214, 128, seed=73, amp=0.04, extra=lambda t: -0.56 * g(t, -math.pi / 2, 0.34))
b = base(land, "#A9DDA0")
for k, c in enumerate(["#FF6B6B", "#FF9F43", "#FFD43B", "#6BCB77", "#5BC0F0", "#8E6CEF"]):
    r = 74 - 8 * k
    b += f'<path d="M{240 - r} 98 A{r} {r} 0 0 1 {240 + r} 98" stroke="{c}" stroke-width="8.5" fill="none"/>'
b += cloud(170, 96, .7) + cloud(312, 96, .7)
b += mark(160, 20, 324, 104)
b += "".join(f'<ellipse cx="{x}" cy="{y}" rx="9" ry="5" fill="#6BCB77" stroke="{INK}" stroke-width="1.5"/>' for x, y in [(222, 62), (258, 70)]) + '<circle cx="258" cy="68" r="3" fill="#FF8FB1"/>'
b += palm(92, 104, .9) + palm(390, 104, .9, -1)
b += "".join(f'<circle cx="{x}" cy="{y}" r="4" fill="{c}"/>' for x, y, c in [(140, 226, "#FF8FB1"), (152, 234, "#FFD43B"), (330, 228, "#FF8FB1"), (342, 220, "#B79CFF"), (364, 232, "#FFD43B")])
b += f'<path d="M236 236 C226 224 212 236 236 252 C260 236 246 224 236 236Z" fill="#FF8FB1" stroke="{INK}" stroke-width="2"/>'
b += tree(110, 214, .7) + tree(400, 206, .7)
done("calm-cove", b, land)

# --- Build Yard (Engineering): a blocky island with a dock basin cut into it, a tall crane lifting a girder, crates
land = blob(240, 162, 214, 106, seed=81, amp=0.02, square=3.6, extra=lambda t: -0.34 * g(t, 0.62, 0.16) + 0.10 * g(t, 3.3, 0.22))
b = base(land, "#C6DE9C")
b += f'<rect x="114" y="122" width="44" height="10" rx="2" fill="#7A7F8F"/>'
b += f'<path d="M124 122 L124 20 L146 20 L146 122" fill="none" stroke="#E9A93B" stroke-width="5"/>' + "".join(
    f'<path d="M124 {122 - 17 * k} L146 {105 - 17 * k} M146 {122 - 17 * k} L124 {105 - 17 * k}" stroke="#E9A93B" stroke-width="3"/>' for k in range(6))
b += f'<path d="M96 20 L300 20 L300 30 L96 30Z" fill="#FFD43B" stroke="{INK}" stroke-width="2.5"/>' + "".join(f'<path d="M{110 + 18 * k} 20 L{119 + 18 * k} 30" stroke="{INK}" stroke-width="1.5"/>' for k in range(10))
b += f'<rect x="98" y="30" width="24" height="18" fill="#7A7F8F" stroke="{INK}" stroke-width="2"/><rect x="128" y="8" width="16" height="14" rx="2" fill="#9DD6F5" stroke="{INK}" stroke-width="2"/>'
b += f'<path d="M262 30 L262 62" stroke="{INK}" stroke-width="2.5"/><path d="M256 62 L268 62 L262 70Z" fill="{INK}"/><rect x="226" y="70" width="72" height="12" rx="2" fill="#E5484D" stroke="{INK}" stroke-width="2.5"/>' + "".join(f'<circle cx="{236 + 13 * k}" cy="76" r="2.5" fill="#fff"/>' for k in range(5))
b += mark(96, 6, 302, 132)
for x, y, c in [(330, 96, "#C9935F"), (356, 96, "#B98A5E"), (343, 74, "#C9935F")]:
    b += f'<rect x="{x}" y="{y}" width="24" height="22" rx="2" fill="{c}" stroke="{INK}" stroke-width="2"/><path d="M{x} {y} L{x + 24} {y + 22} M{x + 24} {y} L{x} {y + 22}" stroke="{INK}" stroke-width="1.5" opacity="0.6"/>'
b += mark(330, 74, 380, 118)
for x in (84, 400):
    b += f'<path d="M{x - 8} 236 L{x} 214 L{x + 8} 236Z" fill="#FF9F43" stroke="{INK}" stroke-width="2"/><rect x="{x - 5}" y="224" width="10" height="4" fill="#fff"/>'
b += tree(70, 150, .7) + tree(410, 150, .7)
done("build-yard", b, land)

# --- Safety Lookout (Online safety): a rocky island with a peak to the north-west and a tall lookout tower with a shield flag
land = blob(240, 160, 222, 134, seed=83, amp=0.04, square=1.55, extra=lambda t: 0.08 * g(t, -2.1, 0.35) - 0.06 * g(t, 2.3, 0.3))
b = base(land, "#B2D99A")
b += f'<path d="M50 112 L84 44 L104 66 L126 34 L166 112Z" fill="#A79A8E" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M84 44 L94 56 L104 66 L126 34 L118 70 L96 80Z" fill="#fff" opacity="0.5"/>'
b += mark(50, 34, 166, 112)
t = ''
t += f'<path d="M332 120 L346 46 M392 120 L378 46 M336 98 L388 98 M340 72 L384 72 M336 98 L384 72 M388 98 L340 72" stroke="#8B5A3C" stroke-width="5" stroke-linecap="round"/>'
t += f'<rect x="336" y="26" width="52" height="24" rx="4" fill="#E8EAFA" stroke="{INK}" stroke-width="2.5"/><rect x="344" y="31" width="14" height="12" rx="2" fill="#9DD6F5"/><rect x="366" y="31" width="14" height="12" rx="2" fill="#9DD6F5"/>'
t += f'<path d="M330 28 L362 10 L394 28Z" fill="#4F5BD5" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/><rect x="361" y="-6" width="3" height="18" fill="{INK}"/>'
t += f'<path d="M364 -4 L386 -4 L386 6 Q386 14 375 18 Q364 14 364 6Z" fill="#4F5BD5" stroke="{INK}" stroke-width="2"/><path d="M369 5 L374 10 L381 1" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
b += f'<g transform="translate(0 10)">{t}</g>'
b += mark(330, 4, 394, 132)
b += "".join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r * 0.6}" fill="#A79A8E" stroke="{INK}" stroke-width="2"/>' for x, y, r in [(322, 122, 12), (404, 124, 10), (110, 226, 11)])
b += tree(220, 90, .8) + tree(418, 170, .7) + tree(150, 240, .7)
done("safety-lookout", b, land)


# --- Generic island (paths without their own island yet): meadow, a few trees and rocks
land = blob(240, 158, 200, 114, seed=17, amp=0.07)
b = base(land, "#A9DB91")
b += "".join(tree(x, y, s) for x, y, s in [(90, 100, .9), (140, 74, .8), (330, 70, .9), (390, 104, .8), (100, 214, .8), (380, 220, .8)])
b += f'<ellipse cx="240" cy="246" rx="24" ry="10" fill="#B6A28C"/><ellipse cx="236" cy="242" rx="14" ry="6" fill="#C9B79C"/>'
done("generic", b, land)

# --- Home islet (Monster Island): the monster's little house and a dock
land = blob(120, 80, 90, 46, seed=9, amp=0.05)
hb = (f'<path d="{path(scale(land, 1.12, 120, 82))}" fill="#BDE8F7" opacity="0.8"/><path d="{path(land)}" fill="#F6E3A8"/>'
      f'<path d="{path(scale(land, 0.75, 120, 82))}" fill="#A6DC93"/>'
      f'<rect x="180" y="86" width="56" height="10" rx="3" fill="#B98A5E"/>' + "".join(f'<rect x="{x}" y="94" width="5" height="14" fill="#8B5A3C"/>' for x in (186, 206, 226))
      + f'<rect x="96" y="58" width="42" height="34" rx="4" fill="#FFF4D6" stroke="{INK}" stroke-width="2.5"/><path d="M90 60 L117 36 L144 60Z" fill="#8E6CEF" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
      f'<rect x="111" y="72" width="12" height="20" rx="5" fill="#8B5A3C"/>' + palm(62, 44, .7))
OBS.clear()

# fog for islands still being built (D-049): a light veil and drifting clouds round the edges, so the island's own
# shape and landmark still show through (the ocean greys the art underneath)
fog = ('<ellipse cx="240" cy="160" rx="236" ry="140" fill="#fff" opacity="0.22"/>'
       + "".join(cloud(x, y, s, o) for x, y, s, o in [(58, 172, 1.6, .9), (428, 160, 1.5, .9), (118, 266, 1.4, .85), (368, 270, 1.4, .85), (246, 286, 1.1, .75), (300, 210, 0.8, .55)]))

grass = {k: scale(land, 0.84) for k, (s, land) in islands.items()}
obs = obstacles
extra = {  # (x, y, r) keep-out circles for stops, on top of the trees and signs recorded while drawing
 "word-woods": [(186, 108, 16), (150, 196, 16), (304, 64, 52), (332, 104, 10)],
 "number-hill": [(x, 105, 12) for x in range(100, 441, 20)] + [(80, 230, 30), (400, 230, 30)],  # hills: everything above y=116
 "sky-school": [(86, 100, 30), (356, 105, 30), (432, 112, 16)],
 "fizz-lab": [(360, 95, 45), (330, 120, 25), (395, 120, 25), (146, 100, 32), (90, 205, 20), (407, 210, 14)],
 "code-garden": [(95, 95, 28), (325, 91, 28), (385, 91, 28), (105, 227, 28), (355, 231, 28), (415, 227, 28), (220, 70, 40), (136, 80, 22)],
 "wild-shore": [(395, 240, 40), (236, 72, 34)],
 "postcard-port": [(410, 86, 22), (272, 98, 22), (230, 100, 20), (310, 100, 20), (151, 84, 28), (40, 172, 22)],
 "market-square": [(156, 92, 30), (220, 92, 30), (284, 92, 30), (404, 110, 22)],
 "calm-cove": [(240, 92, 44), (236, 242, 16)],
 "build-yard": [(135, 112, 22), (262, 76, 30), (355, 100, 28), (84, 228, 14), (400, 228, 14)],
 "safety-lookout": [(108, 92, 40), (362, 110, 34), (322, 122, 14), (404, 124, 12), (110, 226, 14)],
 "generic": [(240, 246, 24)],
}
lines = {
 "word-woods": [(108, 168), (160, 142), (215, 168), (268, 190), (318, 166), (366, 150)],
 "number-hill": [(104, 172), (160, 150), (220, 178), (280, 198), (338, 176), (382, 166)],
 "sky-school": [(124, 148), (378, 148)],
 "fizz-lab": [(112, 172), (170, 152), (230, 176), (290, 192), (342, 172), (378, 170)],
 "code-garden": [(102, 166), (160, 146), (220, 170), (280, 190), (334, 168), (372, 160)],
 "wild-shore": [(122, 162), (180, 142), (240, 166), (298, 186), (340, 160), (368, 140)],
 "postcard-port": [(104, 176), (160, 152), (220, 176), (280, 194), (334, 172), (370, 152)],
 "market-square": [(110, 168), (168, 146), (228, 170), (288, 186), (344, 166), (376, 152)],
 "calm-cove": [(104, 170), (160, 150), (220, 176), (280, 192), (336, 170), (376, 154)],
 "build-yard": [(104, 170), (160, 152), (220, 176), (280, 192), (330, 170), (366, 154)],
 "safety-lookout": [(104, 174), (160, 152), (220, 176), (280, 192), (334, 172), (380, 160)],
 "generic": [(110, 166), (168, 146), (228, 170), (288, 186), (344, 166), (376, 156)],
}
def inside(pts, x, y):
    c = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i - 1], pts[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c
def sample(line, n):
    seg = [math.dist(a, b) for a, b in zip(line, line[1:])]; L = sum(seg); out = []
    for i in range(n):
        d = L * i / (n - 1); j = 0
        while j < len(seg) - 1 and d > seg[j]: d -= seg[j]; j += 1
        t = d / seg[j]; a, b = line[j], line[j + 1]; out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out
# Geometry in art units, checked at the smallest journey stage (960 px wide = 2 px per unit; bigger stages only shrink
# the fixed-size pieces): stops of 56–88 px, the monster (~92 px) standing on the current stop, and the people
# (92 px art + name tag, 104 px wide) who stand on the island.
R = 16  # stop radius used against trees and the shore (the generator's spacing rule keeps stops 36+ apart)
PX = 2.0
MON_W, MON_H = 46 / 2 * 2, 48  # monster box, units (46 wide)
FIG_W, FIG_H = 52, 59  # person box, units

def stop_r(gap):
    return min(44 / PX, 0.43 * gap)

def circle_rect(cx, cy, r, x0, y0, x1, y1):
    nx, ny = max(x0, min(cx, x1)), max(y0, min(cy, y1))
    return math.hypot(cx - nx, cy - ny) < r

def rects_hit(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]

prefs = {  # where we'd like the host (first) and a friend (second) to stand; the nearest clear spot is used
 "word-woods": [(236, 128), (180, 236)],
 "number-hill": [(236, 150), (250, 250)],
 "sky-school": [(262, 136), (232, 230)],
 "fizz-lab": [(210, 128), (176, 236)],
 "code-garden": [(272, 130), (220, 246)],
 "wild-shore": [(262, 124), (176, 230)],
 "postcard-port": [(200, 134), (180, 240)],
 "market-square": [(240, 134), (180, 236)],
 "calm-cove": [(196, 128), (290, 236)],
 "build-yard": [(210, 132), (240, 238)],
 "safety-lookout": [(250, 134), (200, 238)],
 "generic": [(240, 128), (180, 236)],
}
problems = []
data = {}
for k, line in lines.items():
    # what the monster and people must not cover: the letter signs (meaningful, and look wrong half-hidden). Standing
    # in front of trees, hills, beds or buildings is fine (they are drawn in front of the art).
    solid = [o for o in obs[k] if len(o) > 3 and o[3] == "sign"]
    monsters, stopcircles = [], []
    for n in (5, 6, 7, 8):
        st = sample(line, n)
        gap = min(math.dist(a, b) for a, b in zip(st, st[1:]))
        if gap < 2 * R + 4:
            problems.append(f"{k}: {n} stops are only {gap:.0f} apart")
        r = stop_r(gap)
        for i, (x, y) in enumerate(st):
            ok = all(inside(grass[k], x + dx, y + dy) for dx, dy in [(R, 0), (-R, 0), (0, R), (0, -R)])
            hit = [o for o in obs[k] + extra[k] if math.dist((x, y), o[:2]) < R + o[2] - 4]
            if not ok or hit:
                problems.append(f"{k}: stop {i + 1}/{n} at ({x:.0f},{y:.0f}) {'leaves the grass' if not ok else 'hits ' + str(hit[0][:3])}")
            m = (x - MON_W / 2, y - r - MON_H + 6, x + MON_W / 2, y - r + 6)
            for o in solid:
                if circle_rect(o[0], o[1], o[2] - 4, *m):
                    problems.append(f"{k}: the monster on stop {i + 1}/{n} at ({x:.0f},{y:.0f}) hits {tuple(round(v) for v in o[:3])}")
            monsters.append(m)
            stopcircles.append((x, y, r))
    # people: the clear spot nearest each preferred position (grid search)
    def clear(x, y, taken):
        fig = (x - FIG_W / 2, y - FIG_H, x + FIG_W / 2, y)
        if not all(inside(grass[k], px_, py_) for px_, py_ in [(x - FIG_W / 2 + 6, y), (x + FIG_W / 2 - 6, y), (x, y - FIG_H / 2)]):
            return False
        if any(circle_rect(cx, cy, cr + 4, *fig) for cx, cy, cr in stopcircles):
            return False
        if any(circle_rect(o[0], o[1], o[2] - 4, *fig) for o in solid):
            return False
        if any(rects_hit(fig, m) for m in monsters) or any(rects_hit(fig, t) for t in taken):
            return False
        return True
    chosen, taken = [], []
    for px_, py_ in prefs[k]:
        best = None
        for gx in range(40, 441, 4):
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

# ---- D-049 checks for the zoomed-out ocean ------------------------------------------------------------------------
# Island names as children read them on the ocean plaques (Library.kidTitle); keep in sync with the library packs.
NAMES = {"word-woods": "Word Woods", "number-hill": "Number Hill", "sky-school": "Sky School", "fizz-lab": "Fizz Lab",
         "code-garden": "Code Garden", "wild-shore": "Wild Shore", "postcard-port": "Postcard Port", "market-square": "Market Square",
         "calm-cove": "Calm Cove", "build-yard": "Build Yard", "safety-lookout": "Safety Lookout"}
SIL_MAX_IOU = 0.55  # two islands' silhouettes (shoreline ring + landmarks) overlap at most this much (IoU); for scale,
                    # the same outline redrawn 3 % smaller scores 0.74 and 6 % smaller 0.54
PLAQUE_TOP = 0.82   # the ocean plaque covers the art below this share of its height (src/paths/islands/data.ts)
PLAQUE_MIN_W = 118  # narrowest plaque (px) at the review viewports (tests/unit/islands.test.ts checks the layout side)
PLAQUE_FONT = 12.5  # smallest plaque font (px); bold rounded display face ~0.56 em per character, 18 px padding
GW, GH = 96, 60     # silhouette raster


def mask(k):
    """The island's silhouette as a child sees it from afar: its shoreline ring (outline) plus its landmarks."""
    _svg, land = islands[k]
    outer, inner = scale(land, 1.06), scale(land, 0.86)
    cells = set()
    for j in range(GH):
        for i in range(GW):
            x, y = (i + 0.5) * W / GW, (j + 0.5) * H / GH
            if (inside(outer, x, y) and not inside(inner, x, y)) or any(x0 <= x <= x1 and y0 <= y <= y1 for x0, y0, x1, y1 in landmarks[k]):
                cells.add((i, j))
    return cells


journeys = [k for k in islands if k != "generic"]
masks = {k: mask(k) for k in journeys}
for i, a in enumerate(journeys):
    if a not in NAMES:
        problems.append(f"{a}: no plaque name in NAMES")
    if not landmarks[a]:
        problems.append(f"{a}: no landmark (mark() at least one)")
    for bk in journeys[i + 1:]:
        iou = len(masks[a] & masks[bk]) / len(masks[a] | masks[bk])
        if os.environ.get("BZ_ISLANDS_IOU"):
            print(f"{iou:.2f} {a} {bk}")
        if iou > SIL_MAX_IOU:
            problems.append(f"silhouettes too alike: {a} and {bk} (IoU {iou:.2f} > {SIL_MAX_IOU})")
for k in journeys:
    lm = landmarks[k]
    for x0, y0, x1, y1 in lm:  # inside the picture (the halo may touch the edge; landmarks must not be cut off)
        if x0 < 2 or y0 < 2 or x1 > W - 2 or y1 > H - 2:
            problems.append(f"{k}: landmark {(x0, y0, x1, y1)} leaves the picture")
        if y1 > H * PLAQUE_TOP:
            if not any(b2[3] <= H * PLAQUE_TOP for b2 in lm):
                problems.append(f"{k}: every landmark reaches under the ocean plaque (y > {H * PLAQUE_TOP:.0f})")
    for i, p in enumerate(lm):
        for q in lm[i + 1:]:
            if p[0] < q[0] and q[0] < p[2] and p[1] < q[3] and q[1] < p[3] and not (p[0] <= q[0] and p[1] <= q[1] and p[2] >= q[2] and p[3] >= q[3]):
                if min(p[2], q[2]) - max(p[0], q[0]) > 6 and min(p[3], q[3]) - max(p[1], q[1]) > 6:
                    problems.append(f"{k}: landmarks {p} and {q} overlap")
    # landmarks never sit on the stop band (n = 5..8 stops, radius R)
    for n in (5, 8):
        for x, y in sample(lines[k], n):
            for x0, y0, x1, y1 in lm:
                if circle_rect(x, y, R - 2, x0, y0, x1, y1):
                    problems.append(f"{k}: stop at ({x:.0f},{y:.0f}) for {n} stops sits on landmark {(x0, y0, x1, y1)}")
    if k in NAMES:
        need = len(NAMES[k]) * 0.56 * PLAQUE_FONT + 18
        if need > PLAQUE_MIN_W:
            problems.append(f"{k}: name '{NAMES[k]}' needs {need:.0f} px, the narrowest plaque is {PLAQUE_MIN_W} px")
if problems and not os.environ.get("BZ_ISLANDS_DRAFT"):
    raise SystemExit("island layout problems:\n  " + "\n  ".join(problems))
if problems:
    print("DRAFT (not valid):\n  " + "\n  ".join(problems))

os.makedirs(ART, exist_ok=True)
for k, (s, _land) in islands.items():
    open(os.path.join(ART, f"{k}.svg"), "w").write(s + "\n")
open(os.path.join(ART, "home.svg"), "w").write(svg(hb, 240, 160) + "\n")
open(os.path.join(ART, "fog.svg"), "w").write(svg(fog) + "\n")
json.dump(data, open(os.path.join(ROOT, "src", "paths", "islands", "islands.json"), "w"), indent=1)
print(f"wrote {len(islands)} islands + home + fog to {os.path.relpath(ART, ROOT)}")
