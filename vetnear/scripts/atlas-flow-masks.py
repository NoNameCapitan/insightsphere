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
    img.save(ROOT / name, "WEBP", lossless=True, method=6)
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
    src = Image.open(ROOT / "care-hands-cut.webp").convert("RGBA")
    size = src.size
    rgba = np.asarray(src, dtype=np.float32)
    alpha = rgba[..., 3] / 255
    # The paw: forearm fur from the top right down to the toes in the palm.
    paw = polygon(size, [
        (291, 136), (330, 114), (380, 97), (400, 87), (430, 71), (470, 56), (510, 38), (560, 20), (600, 8), (648, 0),
        (640, 24), (624, 42), (616, 62), (600, 78), (562, 100), (540, 116), (520, 130), (472, 176), (440, 191),
        (420, 198), (380, 201), (340, 199), (300, 196), (286, 182),
    ], 0.8)
    # The fingers that curl up over the paw's side belong to the hand, in front.
    fingers = polygon(size, [(466, 178), (478, 150), (495, 137), (515, 130), (546, 128), (552, 142), (542, 158), (526, 172), (504, 188), (480, 202), (462, 204)], 0.8)
    # Everything above the palm's contour on the right is fur, whatever the outline missed.
    above = polygon(size, [(398, 0), (770, 0), (770, 150), (552, 122), (520, 126), (490, 134), (470, 140), (440, 110), (398, 92)], 0.8)
    paw = np.maximum(paw, above * (alpha > 0.02)) * (1 - fingers)
    # Under the paw, the palm: its hidden upper contour runs from the root of the
    # thumb down to the fingers. Fill it with palm paper and ink that contour.
    palm = polygon(size, [(288, 128), (330, 110), (395, 93), (440, 112), (472, 142), (472, 205), (288, 205)], 0.8)
    skin = rgba[205:240, 300:460][alpha[205:240, 300:460] > 0.95]
    tone = np.median(skin[:, :3], axis=0)
    rng = np.random.default_rng(7)
    grain = gaussian_filter(rng.normal(0, 1, alpha.shape), 0.7)[..., None] * 3.5
    hand = rgba.copy()
    fill = np.clip(tone[None, None, :] + grain, 0, 255)
    under = (paw > 0.02)[..., None]
    inside = palm[..., None]
    hand[..., :3] = np.where(under, fill * inside + hand[..., :3] * (1 - inside), hand[..., :3])
    hand[..., 3] = np.where(paw > 0.02, 255 * palm, hand[..., 3])
    contour = Image.new("L", size, 0)
    draw = ImageDraw.Draw(contour)
    draw.line([(300, 124), (340, 108), (395, 95), (438, 114), (470, 144)], fill=255, width=3, joint="curve")
    # Two palm creases, drawn as faint as the engraver's own.
    draw.line([(318, 150), (360, 140), (410, 138), (446, 150)], fill=110, width=2, joint="curve")
    draw.line([(330, 176), (372, 166), (420, 168)], fill=90, width=2, joint="curve")
    ink = gaussian_filter(np.asarray(contour, dtype=np.float32) / 255, 0.6)[..., None] * (paw > 0.02)[..., None]
    hand[..., :3] = hand[..., :3] * (1 - ink) + np.array([28, 47, 40]) * ink

    def write(name, layer, mask):
        out = layer.copy()
        out[..., 3] = out[..., 3] * mask
        Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), "RGBA").save(ROOT / name, "WEBP", quality=88, alpha_quality=100, method=6)
        print(name)

    write("care-hands-hand.webp", hand, np.ones(alpha.shape, np.float32))
    # Inside the palm the gaps between the toes were the panel showing through;
    # paint them the panel's ink so the palm under the paw never shows at rest.
    pawlayer = rgba.copy()
    gap = (palm * (1 - alpha))[..., None]
    pawlayer[..., :3] = pawlayer[..., :3] * (1 - gap) + np.array([17, 46, 41]) * gap
    pawlayer[..., 3] = 255 * np.maximum(alpha, palm)
    write("care-hands-paw.webp", pawlayer, paw)
    write("care-hands-fingers.webp", rgba, fingers)


if __name__ == "__main__":
    care_hands_layers()
    hero_animals()
    hero_bg()
    care_hands()
