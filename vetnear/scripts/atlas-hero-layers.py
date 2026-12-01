"""Splits the home illustration (kyiv-companions.webp) into motion layers.

  bg.webp       — sky, Dnipro, hills, bridge; animals and dial painted out
  dial.webp     — the brass astrolabe arc (top-left), transparent around it
  animals.webp  — the dog and the cat, transparent around them

Composited in that order the three layers reproduce the original (mean pixel
difference < 1/255 per channel). Each comes in 1100 px and 620 px widths.
Dev-only tool: needs numpy, scipy and Pillow.  Run: python3 scripts/atlas-hero-layers.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public/atlas/kyiv-companions.webp"
OUT = ROOT / "public/atlas/hero"


def soft(mask, radius):
    return Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))


def main():
    src = Image.open(SRC).convert("RGB")
    im = np.asarray(src).astype(int)
    h, w, _ = im.shape
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    yy, xx = np.mgrid[0:h, 0:w]
    loose_sky = (r > 200) & (g > 120) & (g < 200) & (b < 110) & (r - b > 110)
    pure_sky = (r > 228) & (g > 128) & (g < 172) & (b < 40)

    # Animals: the big non-sky shape, minus the river bank on the left.
    non = nd.binary_opening(~loose_sky, iterations=1)
    lab, _ = nd.label(non)
    big = lab == lab[500, 700]
    bank = (yy > 480) & (xx < np.interp(yy, [480, 620, 880], [430, 440, 370]))
    animals = big & ~bank
    parts, count = nd.label(animals)
    sizes = nd.sum(animals, parts, range(1, count + 1))
    animals = parts == (int(np.argmax(sizes)) + 1)
    animals = nd.binary_closing(nd.binary_fill_holes(animals), iterations=1)

    # Dial: everything that is not pure sky above the dog's brow, top-left.
    brow = np.interp(xx, [0, 150, 320, 425, 470], [600, 240, 58, 0, -10])
    dial = (~pure_sky) & (xx < 470) & (yy < 340) & (yy < brow) & ~nd.binary_dilation(animals, iterations=3)
    dial = nd.binary_opening(dial, iterations=1)
    groups, gcount = nd.label(nd.binary_dilation(dial, iterations=3))
    gsizes = nd.sum(dial, groups, range(1, gcount + 1))
    dial = dial & np.isin(groups, [i + 1 for i, s in enumerate(gsizes) if s > 150])
    dial = nd.binary_closing(dial, iterations=2)

    # Background: paint the removed shapes over with clean sky texture (mirror-tiled).
    patch = im[0:140, 900:1040]
    tile = np.concatenate([patch, patch[:, ::-1]], axis=1)
    tile = np.concatenate([tile, tile[::-1]], axis=0)
    th, tw, _ = tile.shape
    sky_fill = np.tile(tile, (h // th + 2, w // tw + 2, 1))[:h, :w]
    remove = nd.binary_dilation(animals, iterations=3) | nd.binary_dilation(dial, iterations=6)
    blend = np.asarray(soft(remove, 3)).astype(float)[..., None] / 255
    bg = (im * (1 - blend) + sky_fill * blend).astype(np.uint8)

    animals_img = src.convert("RGBA"); animals_img.putalpha(soft(animals, 0.7))
    dial_img = src.convert("RGBA"); dial_img.putalpha(soft(dial, 0.9))
    layers = {"bg": Image.fromarray(bg), "dial": dial_img, "animals": animals_img}

    OUT.mkdir(parents=True, exist_ok=True)
    for name, img in layers.items():
        for width, suffix in ((1100, ""), (620, "-sm")):
            out = img if width == w else img.resize((width, round(h * width / w)), Image.LANCZOS)
            out.save(OUT / f"{name}{suffix}.webp", "WEBP", quality=82, method=6)

    comp = layers["bg"].convert("RGBA")
    comp.alpha_composite(dial_img)
    comp.alpha_composite(animals_img)
    diff = np.abs(np.asarray(comp.convert("RGB")).astype(int) - im).mean()
    print(f"recomposite mean difference: {diff:.2f}")


if __name__ == "__main__":
    main()
