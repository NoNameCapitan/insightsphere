"""Paints the motion masks for the living engravings (1.49).

Each mask is an RGB image registered with its engraving, at half resolution:
  R = fur    (strand tips move most; faces, eyes and noses never move)
  G = water  (the Dnipro's slow current)
  B = leaves (wind in the trees; the bridge and the statue stay put)
The shader in src/components/living/livingPlate.ts reads these weights.

Usage: python3 scripts/atlas-flow-masks.py
Writes public/atlas/hero/flow-bg.webp, public/atlas/hero/flow-animals.webp
and public/atlas/care-hands-flow.webp, and cuts the hand-and-paw engraving
into three registered layers (care-hands-hand/paw/fingers.webp): the hand
with the palm under the paw filled in, the paw alone, and the fingers that
close over it. Stacked at rest they give back the original picture.
Dev-only tool: needs Pillow, NumPy, SciPy.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.ndimage import distance_transform_edt, gaussian_filter

ROOT = Path(__file__).resolve().parent.parent / "public/atlas"


def polygon(size, points, blur=0.0):
    """A filled polygon as a float mask (0..1), optionally feathered."""
    img = Image.new("L", size, 0)
    ImageDraw.Draw(img).polygon(points, fill=255)
    mask = np.asarray(img, dtype=np.float32) / 255
    return gaussian_filter(mask, blur) if blur else mask


def ellipse(size, cx, cy, rx, ry, blur=0.0):
    img = Image.new("L", size, 0)
    ImageDraw.Draw(img).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    mask = np.asarray(img, dtype=np.float32) / 255
    return gaussian_filter(mask, blur) if blur else mask


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def edge_fur(alpha, reach):
    """Weight that peaks at the silhouette (strand tips) and fades inwards."""
    solid = alpha > 0.5
    depth = distance_transform_edt(solid)
    return np.clip(1 - depth / reach, 0, 1) ** 1.2 * (alpha > 0.02)


def save(name, r, g, b):
    h, w = r.shape
    rgb = np.stack([r, g, b], axis=-1)
    rgb = gaussian_filter(rgb, (1.6, 1.6, 0))
    img = Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    img = img.resize((w // 2, h // 2), Image.LANCZOS)
    img.save(ROOT / name, "WEBP", lossless=True, exact=True, method=6)  # exact: alpha here is data, keep RGB under it
    print(name, img.size)


def hero_animals():
    src = Image.open(ROOT / "hero/animals.webp").convert("RGBA")
    size = src.size  # 1100×880
    rgba = np.asarray(src, dtype=np.float32) / 255
    alpha = rgba[..., 3]
    zero = np.zeros(alpha.shape, np.float32)

    # The trees on the right bank, cut into this layer behind the cat.
    trees = polygon(size, [(1040, 398), (1100, 392), (1100, 656), (1026, 656), (1018, 560), (1034, 470)], 3)
    leaves = trees * alpha

    fur = edge_fur(alpha, 26)
    # The shaggy parts also breathe inside the silhouette, more gently.
    shag = np.maximum.reduce([
        polygon(size, [(150, 330), (430, 330), (470, 470), (380, 520), (190, 420)], 14),  # beard
        polygon(size, [(330, 40), (640, 10), (760, 60), (620, 120), (420, 110)], 14),     # crown
        polygon(size, [(380, 380), (640, 330), (700, 600), (560, 880), (380, 880)], 18),  # neck, chest
        polygon(size, [(700, 610), (1000, 600), (1060, 760), (720, 760)], 16),            # cat's ruff
    ])
    fur = np.maximum(fur, shag * 0.38)
    # Never move a face: muzzle, eyes, nose and mouth stay exactly as engraved.
    keep = np.maximum.reduce([
        polygon(size, [(140, 215), (300, 160), (470, 95), (560, 100), (575, 190), (470, 300), (330, 345), (150, 335)], 16),
        ellipse(size, 500, 145, 50, 40, 10),
        ellipse(size, 865, 545, 150, 112, 14),
    ])
    yy, xx = np.mgrid[0:size[1], 0:size[0]]
    nose = smoothstep(70, 125, np.hypot(xx - 192, yy - 283))
    ears = np.maximum(
        polygon(size, [(630, 340), (700, 330), (770, 420), (700, 480), (640, 470)], 8),
        polygon(size, [(880, 265), (990, 270), (1012, 420), (900, 420)], 8),
    )
    fur = fur * (1 - keep) * nose * (1 - 0.85 * ears) * (1 - trees)
    save("hero/flow-animals.webp", fur, zero, leaves)


def hero_bg():
    src = Image.open(ROOT / "hero/bg.webp").convert("RGB")
    size = src.size
    rgb = np.asarray(src, dtype=np.float32)
    r, g = rgb[..., 0], rgb[..., 1]
    zero = np.zeros(r.shape, np.float32)

    water = polygon(size, [(0, 652), (440, 646), (428, 880), (0, 880)], 6)
    # Fade the river out under the dog's chest, where the layer above covers it.
    green = ((g > r * 0.85) & (r < 200)).astype(np.float32)
    hills = polygon(size, [(0, 495), (445, 545), (445, 645), (0, 645)], 2)
    bridge = polygon(size, [(22, 612), (108, 566), (132, 566), (220, 598), (308, 566), (342, 566), (450, 604), (450, 650), (22, 650)], 2)
    statue = polygon(size, [(55, 432), (106, 432), (106, 522), (55, 522)], 2)
    leaves = gaussian_filter(green, 2.5) * hills * (1 - bridge) * (1 - statue)
    save("hero/flow-bg.webp", zero, water, np.clip(leaves * 1.4, 0, 1))


def care_hands():
    src = Image.open(ROOT / "care-hands-cut.webp").convert("RGBA")
    size = src.size  # 770×305
    alpha = np.asarray(src, dtype=np.float32)[..., 3] / 255
    zero = np.zeros(alpha.shape, np.float32)
    paw = polygon(size, [(398, 62), (520, 20), (660, 0), (660, 85), (560, 112), (470, 126), (398, 128)], 8)
    claws = polygon(size, [(280, 120), (440, 120), (440, 210), (280, 210)], 10)
    fur = np.maximum(edge_fur(alpha, 18), 0.3) * paw * (1 - claws) * (alpha > 0.02)
    save("care-hands-flow.webp", fur, zero, zero)


def care_hands_layers():
    """Cut the hand-and-paw engraving along its own ink.

    In this cut-out the ink lines are transparent: the panel shows through
    them. So the hand, the paw and the two fingers that curl round the paw are
    separate islands of the picture, and each layer follows its real contour.
    The palm hidden under the paw is drawn in the same manner: cream skin with
    its lines cut out of it. A fourth layer, the paw's shadow, fills the gaps
    between the toes with the panel's ink, as in the original, and fades in only
    once the paw rests in the hand. Stacked at rest the four give back the
    original picture on the panel.
    """
    src = Image.open(ROOT / "care-hands-cut.webp").convert("RGBA")
    w, h = src.size
    rgba = np.asarray(src, dtype=np.float32)
    alpha = rgba[..., 3] / 255
    solid = alpha > 0.5
    lab, n = nd.label(solid)
    objects = nd.find_objects(lab)
    sizes = nd.sum(solid, lab, range(1, n + 1))
    paw_id = lab[60, 560]
    finger_ids = [i + 1 for i, sl in enumerate(objects) if sl[1].start > 400 and 900 < sizes[i] < 3000]
    # Tiny islands (a stray hair, a fleck) go with whichever big piece is nearest.
    big = {paw_id, *finger_ids} | {i + 1 for i in range(n) if sizes[i] > 3000}
    _, (ny, nx) = nd.distance_transform_edt(~np.isin(lab, list(big)), return_indices=True)
    owner = np.where(np.isin(lab, list(big)), lab, lab[ny, nx]) * (alpha > 0.02)
    paw = owner == paw_id
    fingers = np.isin(owner, finger_ids)
    hand = (owner > 0) & ~paw & ~fingers

    yy, xx = np.mgrid[0:h, 0:w]
    disk = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r  # noqa: E731
    paw_shape = nd.binary_fill_holes(nd.binary_closing(np.pad(paw, 8), structure=disk(4)))[8:-8, 8:-8]
    # The palm under the paw. Its upper edge, hidden by the paw, runs from the
    # root of the thumb down to the root of the fingers.
    top = np.interp(xx, [300, 380, 420, 455, 482, 490], [0, 100, 108, 122, 141, 999])
    # The palm is what the hand encloses: thumb, heel and fingers, closed at the
    # top by the palm's hidden edge, a smooth curve from the root of the thumb
    # to the root of the fingers.
    t = np.linspace(0, 1, 60)
    p0, p1, p2 = np.array([378.0, 96.0]), np.array([440.0, 100.0]), np.array([484.0, 146.0])
    curve = [tuple((1 - u) ** 2 * p0 + 2 * (1 - u) * u * p1 + u ** 2 * p2) for u in t]
    edge_img = Image.new("L", (w, h), 0)
    ImageDraw.Draw(edge_img).line(curve, fill=255, width=4)
    barrier = hand | fingers | (np.asarray(edge_img) > 0)
    holes, count = nd.label(nd.binary_fill_holes(barrier) & ~barrier)
    biggest = 1 + int(np.argmax(nd.sum(holes > 0, holes, range(1, count + 1))))
    palm = nd.binary_dilation(holes == biggest, structure=disk(2)) & ~(hand | fingers)  # the pocket, up to the hand's own edges
    # Where the palm meets nothing (above it, the paw's fur over open air), its
    # edge is drawn as the engraving draws every edge: a cut line, 2 px wide.
    outside = ~(palm | hand | fingers)
    rim = nd.binary_dilation(outside, structure=disk(2)) & palm
    palm_soft = np.clip(nd.gaussian_filter((palm & ~rim).astype(np.float32), 0.6) * 1.2, 0, 1)

    # Drawing the palm: skin, then its lines cut out of it (they show the panel).
    tone = np.array([250, 223, 170], np.float32)
    rng = np.random.default_rng(11)
    grain = nd.gaussian_filter(rng.normal(0, 1, (h, w)), 0.8)[..., None] * 4
    skin = tone + grain
    # Shading as the engraver did it along every edge of this hand: short
    # tapered strokes from the edge inwards, close together where the palm
    # cups under the thumb, sparser towards the fingers.
    S = 4
    marks = Image.new("L", (w * S, h * S), 0)
    md = ImageDraw.Draw(marks)
    pts = np.array(curve)
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    spacing = 4.6
    for d in np.arange(3, seg[-1] - 3, spacing):
        i = np.searchsorted(seg, d)
        x, y = np.interp(d, seg, pts[:, 0]), np.interp(d, seg, pts[:, 1])
        tx, ty = pts[min(i, len(pts) - 1)] - pts[max(i - 1, 0)]
        n = np.array([-ty, tx]) / (np.hypot(tx, ty) + 1e-6)
        if n[1] < 0:
            n = -n                                            # inwards, into the palm
        where = d / seg[-1]
        length = (7 + 7 * (1 - where)) * (0.75 + 0.5 * rng.random())
        width = 1.5 - 0.5 * where
        lean = np.array([n[1], -n[0]]) * 0.25                    # strokes lean with the curve
        dirv = n + lean
        dirv /= np.hypot(*dirv)
        start = np.array([x, y]) + n * 1.5
        tip = start + dirv * length
        side = np.array([-dirv[1], dirv[0]]) * width / 2
        md.polygon([tuple((start + side) * S), tuple((start - side) * S), tuple(tip * S)], fill=255)
    marks = np.asarray(marks.resize((w, h), Image.LANCZOS), np.float32) / 255
    cut = marks * palm
    # The palm's own lines: the curve round the thumb and two creases, tapered.
    lines = Image.new("L", (w * 4, h * 4), 0)
    draw = ImageDraw.Draw(lines)
    def stroke(points, width):
        pts = [(x * 4, y * 4) for x, y in points]
        for i, ((x0, y0), (x1, y1)) in enumerate(zip(pts, pts[1:])):
            t = (i + 0.5) / (len(pts) - 1)
            draw.line([(x0, y0), (x1, y1)], fill=255, width=max(1, int(round(4 * width * np.sin(np.pi * (0.08 + 0.84 * t))))), joint="curve")
    stroke([(316, 197), (326, 182), (340, 166), (358, 152), (382, 142), (408, 137), (428, 136)], 1.5)
    stroke([(336, 189), (362, 178), (394, 170), (426, 165), (456, 163)], 1.2)
    stroke([(380, 199), (408, 192), (438, 187), (464, 184)], 1.0)
    lines = lines.resize((w, h), Image.LANCZOS)
    cut = np.maximum(cut, np.asarray(lines, np.float32) / 255)
    under = palm & ~hand & ~fingers
    hand_layer = rgba.copy()
    hand_layer[..., :3] = np.where(under[..., None], skin, hand_layer[..., :3])
    hand_alpha = np.where(hand | under, np.maximum(alpha * hand, palm_soft * (1 - cut * under)), 0)
    hand_alpha = np.where(hand, alpha, hand_alpha)
    hand_layer[..., 3] = hand_alpha * 255

    # The paw's shadow in the palm: the panel's ink between the toes and round
    # the paw, exactly where the original showed the panel; a soft fall-off below.
    ink = np.array([17, 46, 41], np.float32)
    # Where the original showed the panel inside the palm (between the toes,
    # round the paw), the shadow puts the panel's ink back.
    gaps = palm * (1 - alpha)
    drop = nd.shift(nd.gaussian_filter(paw_shape.astype(np.float32), 5), (5, 3), order=1) * palm * 0.3
    shadow_a = np.clip(np.maximum(gaps, drop), 0, 1)
    shadow = np.dstack([np.broadcast_to(ink, (h, w, 3)), shadow_a * 255])

    def write(name, layer):
        Image.fromarray(np.clip(layer + 0.5, 0, 255).astype(np.uint8), "RGBA").save(ROOT / name, "WEBP", quality=90, alpha_quality=100, method=6)
        print(name)

    paw_layer = rgba.copy(); paw_layer[..., 3] = alpha * paw * 255
    fingers_layer = rgba.copy(); fingers_layer[..., 3] = alpha * fingers * 255
    write("care-hands-hand.webp", hand_layer)
    write("care-hands-shadow.webp", shadow)
    write("care-hands-paw.webp", paw_layer)
    write("care-hands-fingers.webp", fingers_layer)


if __name__ == "__main__":
    care_hands_layers()
    care_hands()
