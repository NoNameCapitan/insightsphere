"""Motion maps for the living scenes (1.51): night call (/help), lost way (404)
and the care plate (/care). Each engraving (1100×883) gets two half-size maps:

  scenes/<name>-flow.webp  RGBA: RG the axis across each strand of fur or
                           feather (cos 2θ, sin 2θ) from the structure tensor;
                           B how free it is to bend (faces and eyes never);
                           A light that may twinkle (moon, stars), as 0.5 + 0.5·v
  scenes/<name>-map.webp   RGBA: R water, G leaves, B depth (0 far … 1 near),
                           A clouds, as 0.5 + 0.5·v

The regions below are drawn over the engraving by hand; every edge is
feathered, so weights fade out and no line ever tears. The shader is in
src/components/living/livingScene.ts. Dev-only: numpy, scipy, Pillow.
Run: python3 scripts/atlas-living-scenes.py [--preview DIR]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent / "public/atlas/scenes"
W, H = 1100, 883


def poly(points, blur=6):
    img = Image.new("L", (W, H), 0)
    ImageDraw.Draw(img).polygon(points, fill=255)
    return nd.gaussian_filter(np.asarray(img, np.float32) / 255, blur)


def ell(cx, cy, rx, ry, blur=6):
    yy, xx = np.mgrid[0:H, 0:W]
    return nd.gaussian_filter(((((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2) <= 1).astype(np.float32), blur)


def rect(x0, y0, x1, y1, blur=6):
    return poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], blur)


def union(*masks):
    return np.clip(np.maximum.reduce(masks), 0, 1)


def strands(rgb):
    lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    gx, gy = nd.sobel(lum, 1), nd.sobel(lum, 0)
    jxx, jxy, jyy = (nd.gaussian_filter(v, 3.2) for v in (gx * gx, gx * gy, gy * gy))
    across = 0.5 * np.arctan2(2 * jxy, jxx - jyy)
    coh = np.sqrt((jxx - jyy) ** 2 + 4 * jxy ** 2) / (jxx + jyy + 1e-3)
    return across, np.clip(coh, 0, 1)


def green(rgb):
    r, g = rgb[..., 0], rgb[..., 1]
    return nd.gaussian_filter(((g > r * 0.82) & (r < 190)).astype(np.float32), 2)


def night_call(rgb):
    yy, xx = np.mgrid[0:H, 0:W]
    view = poly([(275, 300), (300, 120), (380, 40), (520, 14), (700, 14), (800, 60), (860, 160), (868, 300), (868, 440), (275, 440)], 4)
    sky = view * (yy < 300)
    lavra = poly([(270, 330), (270, 290), (420, 285), (500, 270), (540, 240), (575, 170), (588, 96), (606, 96), (622, 170), (640, 228),
                  (690, 188), (712, 176), (735, 200), (760, 228), (790, 246), (868, 246), (868, 340)], 5)
    clouds = sky * (1 - ell(400, 90, 40, 40, 4)) * (1 - lavra) * np.clip((285 - yy) / 30, 0, 1)
    water = rect(282, 348, 862, 436, 4) * (1 - ell(410, 428, 26, 52, 3))   # not the bottle on the sill
    # The ink here is green everywhere, so leaves are the bands of bushes only:
    # the near bank on the left and the tree line under the Lavra.
    leaves = union(rect(284, 336, 388, 438, 4), rect(548, 338, 864, 386, 4)) * 0.75 * view
    light = union(ell(400, 90, 34, 40, 3) * 0.9, ell(483, 62, 12, 12, 2), ell(513, 123, 12, 12, 2), ell(667, 88, 12, 12, 2))
    fur = union(poly([(545, 470), (650, 440), (780, 450), (860, 520), (850, 620), (780, 700), (600, 700), (540, 600)], 10),  # head, ears
                poly([(800, 700), (1080, 690), (1090, 850), (790, 850)], 8) * 0.9)                                         # the blanket's fringe
    rigid = union(ell(700, 585, 75, 55, 10), ell(710, 640, 45, 40, 8))                                              # eyes, nose
    depth = 0.15 + 0.0 * xx
    depth = np.where(view > 0.5, 0.08, depth)
    depth = np.maximum(depth, rect(0, 0, 270, 883, 0) * 0.62)                       # left curtain and post
    depth = np.maximum(depth, rect(870, 0, 1100, 470, 0) * 0.62)                    # right post
    depth = np.maximum(depth, rect(190, 440, 870, 560, 0) * 0.45)                   # the sill, bowl and bottle
    depth = np.maximum(depth, rect(0, 560, 1100, 883, 0) * (0.55 + 0.25 * (yy - 560) / 323))  # the table
    depth = np.maximum(depth, poly([(440, 620), (520, 470), (760, 400), (1090, 380), (1095, 860), (760, 830), (450, 720)], 0) * 0.85)  # dog under blanket
    depth = np.maximum(depth, poly([(20, 600), (120, 510), (230, 540), (300, 640), (460, 660), (450, 760), (300, 800), (20, 760)], 0) * 0.95)  # telephone
    return dict(fur=fur, rigid=rigid, light=light, water=water, leaves=leaves, clouds=clouds, depth=nd.gaussian_filter(depth, 14))


def lost_way(rgb):
    yy, xx = np.mgrid[0:H, 0:W]
    sky = poly([(300, 0), (1100, 0), (1100, 380), (600, 470), (300, 380)], 6)
    post = rect(700, 0, 830, 590, 4) + poly([(575, 80), (940, 140), (940, 330), (680, 330)], 4)
    tree_l = poly([(0, 0), (370, 0), (380, 330), (200, 440), (0, 450)], 6)
    tree_r = poly([(790, 0), (1100, 0), (1100, 360), (950, 330), (800, 100)], 6)
    puppy = poly([(180, 360), (260, 200), (390, 110), (520, 150), (660, 250), (730, 330), (640, 430), (600, 560), (420, 700), (200, 700)], 8)
    high = np.clip((330 - yy) / 60, 0, 1)                                       # only the sky, never the town
    clouds = np.clip(sky * high * (1 - np.clip(post, 0, 1)) * (1 - puppy) * (1 - np.maximum(tree_l, tree_r)), 0, 1)
    fallen = union(ell(70, 745, 60, 38, 4), ell(870, 672, 55, 25, 4), ell(950, 745, 60, 32, 4), ell(1040, 815, 60, 38, 4), ell(190, 845, 70, 36, 4))
    leaves = np.clip(((tree_l + tree_r) * green(rgb) * 1.3 + fallen * 0.7) * (1 - puppy), 0, 1)
    fur = union(poly([(190, 380), (260, 220), (390, 130), (520, 170), (650, 260), (720, 330), (640, 420), (600, 560), (420, 690), (200, 690)], 10),
                poly([(10, 620), (120, 590), (260, 600), (260, 700), (20, 710)], 8))       # the tail
    rigid = union(ell(500, 430, 55, 40, 8), ell(585, 455, 35, 30, 8), ell(527, 565, 45, 35, 8))  # eyes, nose
    depth = 0.1 + 0.0 * xx
    depth = np.maximum(depth, rect(0, 380, 1100, 883, 0) * (0.3 + 0.6 * np.clip((yy - 540) / 343, 0, 1)))  # the square, nearer as it comes down
    depth = np.maximum(depth, np.clip(post, 0, 1) * 0.4)
    depth = np.maximum(depth, np.maximum(tree_l, tree_r) * 0.55)
    depth = np.maximum(depth, poly([(180, 360), (390, 120), (720, 320), (620, 560), (420, 700), (10, 720), (10, 610)], 0) * 0.82)  # puppy
    depth = np.maximum(depth, ell(577, 700, 190, 115, 0) * 0.95)                    # compass
    return dict(fur=fur, rigid=rigid, light=np.zeros((H, W), np.float32), water=np.zeros((H, W), np.float32),
                leaves=leaves, clouds=clouds, depth=nd.gaussian_filter(depth, 14))


def care_plate(rgb):
    yy, xx = np.mgrid[0:H, 0:W]
    ovals = [(300, 230, 130, 185), (790, 225, 130, 185), (305, 640, 130, 185), (790, 640, 130, 185)]
    inside = union(*(ell(cx, cy, rx, ry, 3) for cx, cy, rx, ry in ovals))
    frames = union(*(ell(cx, cy, rx + 32, ry + 32, 3) for cx, cy, rx, ry in ovals))
    leaves = np.clip(green(rgb) * (1 - frames) * 1.3, 0, 1) * rect(52, 52, 1048, 831, 6)   # not the outer border
    water = ell(305, 760, 120, 40, 4) * inside
    fur = union(poly([(205, 300), (260, 200), (330, 160), (310, 95), (340, 90), (370, 170), (410, 200), (420, 300), (380, 360), (220, 360)], 8),  # rabbit
                ell(790, 650, 110, 72, 8),                                                                                               # guinea pig
                poly([(700, 300), (760, 140), (830, 110), (850, 170), (800, 320), (720, 380)], 8) * 0.7)                                # budgie
    rigid = union(ell(370, 190, 16, 14, 4), ell(405, 215, 14, 12, 4), ell(830, 120, 20, 18, 4), ell(765, 635, 15, 15, 4), ell(720, 680, 18, 16, 4), ell(410, 575, 20, 15, 4))
    depth = 0.45 + 0.0 * xx
    depth = np.where(inside > 0.5, 0.12, depth)
    depth = np.maximum(depth, (frames - inside).clip(0, 1) * 0.75)
    depth = np.maximum(depth, leaves * 0.62)
    depth = np.maximum(depth, inside * fur * 0.3)                                # the animals stand a little forward of their paper
    return dict(fur=fur, rigid=rigid, light=np.zeros((H, W), np.float32), water=water, leaves=leaves,
                clouds=np.zeros((H, W), np.float32), depth=nd.gaussian_filter(depth, 10))


SCENES = {"night-call": night_call, "lost-way": lost_way, "care-plate": care_plate}


def build(name, preview=None):
    rgb = np.asarray(Image.open(ROOT / f"{name}.webp").convert("RGB"), np.float32)
    across, coh = strands(rgb)
    m = SCENES[name](rgb)
    freedom = m["fur"] * (1 - m["rigid"]) * (0.3 + 0.7 * coh)
    # Alpha carries data, so it never reaches 0 (stored as 0.5 + 0.5·v): browsers
    # keep decoded images premultiplied and would lose the colour under it.
    flow = np.dstack([0.5 + 0.5 * np.cos(2 * across), 0.5 + 0.5 * np.sin(2 * across), np.clip(freedom, 0, 1), 0.5 + 0.5 * np.clip(m["light"], 0, 1)])
    scene = np.dstack([m["water"], m["leaves"], m["depth"], 0.5 + 0.5 * np.clip(m["clouds"], 0, 1)])
    for suffix, arr in (("flow", flow), ("map", scene)):
        img = Image.fromarray(np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8), "RGBA").resize((W // 2, H // 2), Image.LANCZOS)
        img.save(ROOT / f"{name}-{suffix}.webp", "WEBP", lossless=True, exact=True, method=6)  # exact: alpha here is data, keep RGB under it
    print(name)
    if preview:
        base = Image.fromarray(rgb.astype(np.uint8))
        for label, layer in (("fur", freedom), ("water+leaves+clouds", np.dstack([m["water"], m["leaves"], m["clouds"]])), ("depth", m["depth"])):
            lay = layer if layer.ndim == 3 else np.dstack([layer, layer * 0.2, layer * 0.2])
            over = Image.fromarray(np.clip(lay * 255, 0, 255).astype(np.uint8))
            Image.blend(base, over, 0.55).save(Path(preview) / f"{name}-{label}.png")


if __name__ == "__main__":
    preview = sys.argv[sys.argv.index("--preview") + 1] if "--preview" in sys.argv else None
    for scene in SCENES:
        build(scene, preview)
