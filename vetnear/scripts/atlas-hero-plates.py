"""Cuts the home engraving (kyiv-companions.webp, 1100×880) into clean plates
for the living hero (1.50). Replaces atlas-hero-layers.py.

  hero/bg.webp       the city with nothing in front: paper with no ghosts of
                     fur, the Dnipro and the right bank carried on behind the
                     dog's chest, and the trees of the left bank behind the cat
  hero/animals.webp  the dog and the cat, keyed from the orange paper with a
                     soft matte so every thin strand keeps its own alpha
  hero/dial.webp     the brass astrolabe (unchanged cut, transparent around)
  hero/flow-fur.webp    how the fur may move (half size, RGBA, lossless):
                        RG the axis across each strand (cos 2θ, sin 2θ), so a
                        strand bends sideways and never shrinks; B how free the
                        strand is (tips most, faces never); A how far from the
                        root (the wave runs from root to tip)
  hero/flow-scene.webp  RGB, half size: R the Dnipro, G leaves (both banks),
                        B depth of the animals (muzzle nearest)

Stacked bg → dial → animals they give back the original. Because the plates
are clean, the scene may move them apart in depth without showing a seam.
Each plate comes at 1100 px and 620 px (-sm). Dev-only: numpy, scipy, Pillow.
Run: python3 scripts/atlas-hero-plates.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public/atlas/kyiv-companions.webp"
OUT = ROOT / "public/atlas/hero"
PREVIEW = Path("/tmp") / "vetnear-hero-plates"


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def main():
    src = Image.open(SRC).convert("RGB")
    im = np.asarray(src).astype(np.float32)
    h, w, _ = im.shape
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    yy, xx = np.mgrid[0:h, 0:w]

    # ── The paper. The orange sky is the key colour. Estimate it locally from
    #    clean sky only (normalised convolution), so nothing light leaks in.
    sky = (r > 200) & (g > 120) & (g < 200) & (b < 110) & (r - b > 110)
    pure = nd.binary_erosion((r > 226) & (g > 126) & (g < 176) & (b < 48), iterations=3).astype(np.float32)
    weight = nd.gaussian_filter(pure, 26)
    sky_local = nd.gaussian_filter(im * pure[..., None], (26, 26, 0)) / np.maximum(weight, 1e-4)[..., None]
    # Deep inside the animals there is no sky nearby: carry the nearest estimate in.
    weak = weight < 0.03
    _, (wy, wx) = nd.distance_transform_edt(weak, return_indices=True)
    sky_local = np.where(weak[..., None], sky_local[wy, wx], sky_local)
    dist = np.sqrt(((im - sky_local) ** 2).sum(-1))

    # ── Where the animals may be: the old big non-sky shape, grown enough to
    #    take in every loose strand, minus the left bank.
    non = nd.binary_opening(~sky, iterations=1)
    lab, _ = nd.label(non)
    big = lab == lab[500, 700]
    bank_edge = np.interp(yy, [480, 620, 880], [430, 440, 370])
    bank = (yy > 480) & (xx < bank_edge)
    body = big & ~bank
    parts, count = nd.label(body)
    sizes = nd.sum(body, parts, range(1, count + 1))
    body = nd.binary_fill_holes(parts == (int(np.argmax(sizes)) + 1))
    reach = nd.binary_dilation(body, iterations=26)

    # ── The trees on the right bank, behind the cat. Row by row from the right
    #    edge: green, or a thin light whisker crossing it, until the cat's rim.
    cream = (r > 192) & (g > 160) & (b > 92)
    disk = np.hypot(*np.mgrid[-3:4, -3:4]) <= 3
    cream_thick = nd.binary_opening(cream, structure=disk)
    whisker_px = cream & ~cream_thick
    # The cat's head ends at its light rim; the cat's stripes and the leaves are
    # the same dark green, so the rim is traced from the engraving (x at each y).
    rim_y = [370, 400, 430, 440, 450, 470, 490, 510, 525, 540, 560, 580, 600, 612, 625, 640, 652, 680]
    rim_x = [990, 990, 993, 1003, 1012, 1020, 1025, 1027, 1024, 1022, 1020, 1018, 1012, 1003, 1000, 998, 998, 998]
    edge = np.interp(np.arange(h), rim_y, rim_x)
    trees = (~sky) & (xx > edge[:, None] + 1) & (yy >= 372) & (yy < 657) & ~cream_thick
    trees = nd.binary_opening(nd.binary_closing(trees, iterations=2), iterations=1)
    # Keep only what is joined to the right edge of the picture.
    tl, _ = nd.label(trees)
    trees = np.isin(tl, list(set(np.unique(tl[:, -10:])) - {0}))
    # Whiskers over the leaves: light and neutral, where leaves are yellow-green.
    lum0 = im @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    candidates = (lum0 > 140) & (b > 0.6 * g) & trees
    wl, wn = nd.label(candidates, structure=np.ones((3, 3)))
    sizes_w = nd.sum(candidates, wl, range(1, wn + 1))
    long_ones = [i + 1 for i, n in enumerate(sizes_w) if n >= 30]  # whiskers are long lines; leaf flecks are not
    whiskers = nd.binary_dilation(np.isin(wl, long_ones), iterations=1) & trees
    trees_only = trees & ~whiskers
    # The cat's side of the rim, rim included, is the cat's.
    head = (xx <= edge[:, None] + 3) & (xx > 930) & (yy >= 372) & (yy < 657)
    trees_zone = nd.binary_dilation(trees_only, iterations=2) & ~head
    trees_soft = nd.gaussian_filter(trees_zone.astype(np.float32), 0.6) * (1 - nd.gaussian_filter(whiskers.astype(np.float32), 0.6))

    # ── Strand orientation (structure tensor), used to tell the dog's chest
    #    strands from the Dnipro's horizontal streaks where they overlap.
    lum = im @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    gx, gy = nd.sobel(lum, 1), nd.sobel(lum, 0)
    jxx, jxy, jyy = (nd.gaussian_filter(v, 3) for v in (gx * gx, gx * gy, gy * gy))
    grad_angle = 0.5 * np.arctan2(2 * jxy, jxx - jyy)          # across the strand
    coherence = np.sqrt((jxx - jyy) ** 2 + 4 * jxy ** 2) / (jxx + jyy + 1e-3)
    horizontal_streak = (np.abs(np.cos(grad_angle)) < 0.26) & (coherence > 0.45)

    # ── Animals matte: colour key against the local paper inside their reach.
    alpha = smoothstep(26, 78, dist) * reach
    river = (yy > 470) & (xx < bank_edge + 30)
    # Over the hills only light strands count (the hills are dark green too).
    keyed = (alpha > 0.25) & river & ~horizontal_streak & ((yy > 645) | cream)
    comps, _ = nd.label(keyed)
    strands = np.zeros_like(keyed)
    grow = nd.binary_dilation(body, iterations=2)
    for _ in range(4):  # strands broken by a gap still belong to the same lock
        ids = np.unique(comps[grow & keyed])
        strands = np.isin(comps, ids[ids > 0])
        grow = nd.binary_dilation(strands | body, iterations=5)
    strands_soft = nd.gaussian_filter(strands.astype(np.float32), 0.6)
    alpha = np.where(river & ~body, alpha * strands_soft, alpha)
    # Tips that broke away from their lock are lifted out of the city as well.
    loose = (smoothstep(26, 78, dist) > 0.12) & river & ~horizontal_streak & ~strands & nd.binary_dilation(body, iterations=45)
    alpha = np.where(body, np.maximum(alpha, nd.gaussian_filter(body.astype(np.float32), 0.6)), alpha)
    alpha = alpha * (1 - trees_soft)
    # The astrolabe stays out, and so does the brass tip of its pointer.
    dial_img = Image.open(OUT / "dial.webp").convert("RGBA")
    dial_a = np.asarray(dial_img, dtype=np.float32)[..., 3] / 255
    brass = (r > 110) & (g > 60) & (g < 160) & (b < 95) & (r - g > 38) & (xx < 365) & (yy < 115)
    alpha = alpha * (1 - smoothstep(0.05, 0.5, nd.maximum_filter(dial_a, 3))) * (1 - nd.binary_dilation(brass, iterations=2))
    alpha = np.clip(alpha, 0, 1)

    # ── The clean city. Paper texture wherever the animals or the dial were …
    patch = im[0:140, 900:1040]
    tile = np.concatenate([patch, patch[:, ::-1]], axis=1)
    tile = np.concatenate([tile, tile[::-1]], axis=0)
    th, tw, _ = tile.shape
    grain = np.tile(tile, (h // th + 2, w // tw + 2, 1))[:h, :w]
    grain = grain - nd.gaussian_filter(grain, (18, 18, 0)) + sky_local
    covered = nd.binary_dilation(alpha > 0.015, iterations=3) | nd.binary_dilation(dial_a > 0.05, iterations=6)
    covered = (covered | nd.binary_dilation(brass, iterations=4) | nd.binary_dilation(loose, iterations=2)) & ~trees_only
    covered |= head & ~sky
    covered = np.where(river, nd.binary_dilation(covered, iterations=2), covered)

    # … on the left bank, the hills, the bridge and the Dnipro carry on behind
    # the dog: first the strands are lifted out of the landscape, then each row
    # is mirrored about the line where the dog begins.
    clean = im.copy()
    strand_px = river & (alpha > 0.04)
    if strand_px.any():
        _, (sy, sx) = nd.distance_transform_edt(strand_px, return_indices=True)
        clean = np.where(strand_px[..., None], im[sy, sx], im)
    # Where the whiskers crossed the trees, the leaves close over the gap.
    if whiskers.any():
        _, (hy, hx) = nd.distance_transform_edt(~trees_only, return_indices=True)
        clean = np.where(whiskers[..., None], clean[hy, hx], clean)
    landscape = ~sky & (yy > 470)
    first_cover = np.where(covered.any(axis=1), covered.argmax(axis=1), w)
    mirror_x = np.clip(2 * first_cover[:, None] - xx - 1, 0, w - 1)
    band = (xx >= first_cover[:, None]) & (xx < first_cover[:, None] + 70)
    from_land = landscape[yy, mirror_x] & (yy > 470) & band
    fill = np.where(from_land[..., None], clean[yy, mirror_x], grain)
    # … and the trees behind the cat carry on to the left under its head.
    tree_left = np.where(trees_only.any(axis=1), trees_only.argmax(axis=1) + 4, w)
    tmirror = np.clip(2 * tree_left[:, None] - xx - 1, 0, w - 1)
    behind_cat = (xx < tree_left[:, None]) & (xx > tree_left[:, None] - 48) & trees[yy, tmirror]
    fill = np.where(behind_cat[..., None], clean[yy, tmirror], fill)
    # Inside the trees the leaves (whiskers already lifted out) are the fill.
    fill = np.where(trees[..., None], clean, fill)
    blend = nd.gaussian_filter(covered.astype(np.float32), 1.6)[..., None]
    bg = clean * (1 - blend) + fill * blend
    # Soften the mirror seam behind the cat's head so no hairline shows.
    seam = (np.abs(xx - tree_left[:, None]) <= 3) & (yy >= 372) & (yy < 657)
    bg = np.where(seam[..., None], nd.median_filter(bg, size=(5, 5, 1)), bg)

    # ── How the fur may move. The axis across each strand comes from the
    #    structure tensor, smoothed at the scale of a lock of fur.
    jxx2, jxy2, jyy2 = (nd.gaussian_filter(v, 3.5) for v in (gx * gx, gx * gy, gy * gy))
    across = 0.5 * np.arctan2(2 * jxy2, jxx2 - jyy2)
    coh = np.sqrt((jxx2 - jyy2) ** 2 + 4 * jxy2 ** 2) / (jxx2 + jyy2 + 1e-3)
    solid = alpha > 0.5
    depth_in = nd.distance_transform_edt(solid)                   # px from the silhouette
    tip = np.clip(1 - depth_in / 34, 0, 1) ** 1.15 * (alpha > 0.02)
    def poly(points, blur):
        img = Image.new("L", (w, h), 0)
        from PIL import ImageDraw
        ImageDraw.Draw(img).polygon(points, fill=255)
        return nd.gaussian_filter(np.asarray(img, dtype=np.float32) / 255, blur)
    def ell(cx, cy, rx, ry, blur):
        return nd.gaussian_filter((((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1).astype(np.float32), blur)
    shag = np.maximum.reduce([
        poly([(150, 330), (430, 330), (470, 470), (380, 520), (190, 420)], 14),   # beard
        poly([(330, 40), (640, 10), (760, 60), (620, 120), (420, 110)], 14),      # crown
        poly([(380, 380), (640, 330), (700, 600), (560, 880), (380, 880)], 18),   # neck, chest
        poly([(700, 610), (1000, 600), (1060, 760), (720, 760)], 16),             # the cat's ruff
    ])
    rigid = np.maximum.reduce([
        poly([(140, 215), (300, 160), (470, 95), (560, 100), (575, 190), (470, 300), (330, 345), (150, 335)], 16),
        ell(500, 145, 50, 40, 10), ell(865, 545, 150, 112, 14),
    ])
    nose = smoothstep(70, 125, np.hypot(xx - 192, yy - 283))
    ears = np.maximum(poly([(630, 340), (700, 330), (770, 420), (700, 480), (640, 470)], 8),
                      poly([(880, 265), (990, 270), (1012, 420), (900, 420)], 8))
    freedom = np.maximum(tip, shag * 0.34) * (0.35 + 0.65 * np.clip(coh, 0, 1))
    freedom = freedom * (1 - rigid) * nose * (1 - 0.8 * ears) * (alpha > 0.02)
    # Whiskers: thin, springy, and a little freer than fur.
    whisk = (lum > 175) & (alpha > 0.2) & ((xx > 600) & (yy > 520) & (yy < 700)) & ~nd.binary_opening(cream, structure=disk)
    freedom = np.maximum(freedom, nd.gaussian_filter(whisk.astype(np.float32), 1.2) * 0.9 * (1 - ell(865, 545, 120, 90, 8)))
    fur = np.dstack([0.5 + 0.5 * np.cos(2 * across), 0.5 + 0.5 * np.sin(2 * across),
                     np.clip(freedom, 0, 1), 0.5 + 0.5 * np.clip(depth_in / 60, 0, 1)])
    # Alpha carries data, so it never reaches 0: browsers keep decoded images
    # premultiplied and would lose the colour under a fully transparent pixel.

    # ── The scene: the Dnipro, the leaves of both banks, the animals' depth.
    water = poly([(0, 652), (440, 646), (428, 880), (0, 880)], 6)
    greenish = ((g > r * 0.85) & (r < 200)).astype(np.float32)
    left_hills = poly([(0, 495), (445, 545), (445, 645), (0, 645)], 2)
    bridge = poly([(22, 612), (108, 566), (132, 566), (220, 598), (308, 566), (342, 566), (450, 604), (450, 650), (22, 650)], 2)
    statue = poly([(55, 432), (106, 432), (106, 522), (55, 522)], 2)
    bgarr = np.asarray(plates_bg_rgb := bg, dtype=np.float32)
    green_bg = ((bgarr[..., 1] > bgarr[..., 0] * 0.85) & (bgarr[..., 0] < 200)).astype(np.float32)
    leaves = np.maximum(nd.gaussian_filter(greenish, 2.5) * left_hills * (1 - bridge) * (1 - statue),
                        nd.gaussian_filter(green_bg, 2.5) * nd.gaussian_filter((xx > 960).astype(np.float32) * (yy > 380) * (yy < 660), 3))
    # Depth: the dog's muzzle is nearest, then the cat's face, then the bodies.
    depth = 0.62 + 0.38 * np.maximum.reduce([
        ell(230, 290, 170, 120, 40), ell(870, 540, 160, 150, 40) * 0.75, ell(520, 220, 230, 200, 50) * 0.6,
    ])
    depth = nd.gaussian_filter(depth, 20)
    scene = np.dstack([water, np.clip(leaves * 1.4, 0, 1), depth])

    # Lossless: these are numbers, not pictures. Phones get a quarter size.
    for name, arr, mode in (("flow-fur", fur, "RGBA"), ("flow-scene", scene, "RGB")):
        img = Image.fromarray(np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8), mode)
        img.resize((w // 2, h // 2), Image.LANCZOS).save(OUT / f"{name}.webp", "WEBP", lossless=True, exact=True, method=6)  # exact: alpha here is data, keep RGB under it
        img.resize((w // 4, h // 4), Image.LANCZOS).save(OUT / f"{name}-sm.webp", "WEBP", lossless=True, exact=True, method=6)  # exact: alpha here is data, keep RGB under it

    animals = np.dstack([im, alpha * 255])
    plates = {
        "bg": Image.fromarray(np.clip(bg + 0.5, 0, 255).astype(np.uint8), "RGB"),
        "animals": Image.fromarray(np.clip(animals + 0.5, 0, 255).astype(np.uint8), "RGBA"),
    }
    for name, img in plates.items():
        for width, suffix in ((1100, ""), (620, "-sm")):
            out = img if width == w else img.resize((width, round(h * width / w)), Image.LANCZOS)
            out.save(OUT / f"{name}{suffix}.webp", "WEBP", quality=84, alpha_quality=100, method=6)

    comp = plates["bg"].convert("RGBA")
    comp.alpha_composite(dial_img)
    comp.alpha_composite(plates["animals"])
    diff = np.abs(np.asarray(comp.convert("RGB")).astype(np.float32) - im).mean()
    print(f"recomposite mean difference: {diff:.2f}")
    PREVIEW.mkdir(exist_ok=True)
    plates["bg"].save(PREVIEW / "bg.png")
    over = Image.new("RGBA", (w, h), (255, 255, 255, 255)); over.alpha_composite(plates["animals"]); over.convert("RGB").save(PREVIEW / "animals.png")
    np.save(PREVIEW / "alpha.npy", alpha)
    # Worst case of the 3D move: animals and city pulled apart in opposite directions.
    for name, (dx, dy) in {"apart-right": (9, -4), "apart-left": (-9, 4)}.items():
        shifted = plates["bg"].convert("RGBA").transform((w, h), Image.AFFINE, (1, 0, dx * 0.7, 0, 1, dy * 0.7), Image.BILINEAR)
        shifted.alpha_composite(dial_img)
        shifted.alpha_composite(plates["animals"].transform((w, h), Image.AFFINE, (1, 0, -dx, 0, 1, -dy), Image.BILINEAR))
        shifted.convert("RGB").save(PREVIEW / f"{name}.png")
    np.save(PREVIEW / "trees.npy", trees)
    np.save(PREVIEW / "angle.npy", grad_angle)
    np.save(PREVIEW / "coherence.npy", coherence)


if __name__ == "__main__":
    main()
