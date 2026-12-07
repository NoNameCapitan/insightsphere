"""Prints the home engraving twice from one block (1.63): by day in ochre, by
night in pine.

The engraving uses four inks: the ochre field, the dark pine ink, the cream of
the bare paper and the leaf green. Every pixel of a plate is a mix of those
four, so the night edition is the same plate with the inks exchanged: nothing
is redrawn, and the edges keep their cut. Only the cat's eyes take the ochre,
as eyes do in lamplight.

In:   hero/bg.webp, hero/animals.webp        (scripts/atlas-hero-plates.py)
Out:  hero/print.webp, hero/print-night.webp  the still picture, without the
                                              astrolabe: the sky stays clear
                                              for the headline
      hero/bg-day.webp, hero/bg-night.webp    the city plate, its sky cleaned
      hero/animals-day.webp, animals-night    the animals, in either inking
      hero/grain-day.webp, grain-night.webp   a seamless 240 px tile of the
                                              field, for the sky around the plate
Each plate comes at 1100 px and 620 px (-sm). Dev-only: numpy, scipy, Pillow.
Run: python3 scripts/atlas-prints.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
HERO = ROOT / "public/atlas/hero"

# The inks of the block, sampled from the engraving, and what each becomes at night.
INKS = np.array([[251, 154, 5], [30, 51, 23], [251, 219, 158], [168, 165, 92]], np.float32)
NIGHT = np.array([[25, 60, 51], [7, 16, 13], [226, 211, 174], [92, 128, 100]], np.float32)
EYE = np.array([250, 176, 44], np.float32)
# The cat's eyes on the 1100 × 880 plate: centre, radii, tilt (as in heroPlate.ts).
EYES = [((799, 510), (31, 18), 0.0), ((931, 482), (27, 20), -0.2094)]


def unmix(rgb):
    """Share of each ink in every pixel (0..1, sums to 1)."""
    basis = np.concatenate([INKS, np.ones((4, 1), np.float32) * 255], 1).T
    flat = np.concatenate([rgb.reshape(-1, 3), np.full((rgb.size // 3, 1), 255, np.float32)], 1).T
    share = np.clip(np.linalg.solve(basis, flat).T, 0, None)
    share /= share.sum(1, keepdims=True)
    return share.reshape(*rgb.shape[:2], 4)


def ink_for_night(rgb):
    share = unmix(rgb)
    out = share @ NIGHT
    # Open field: WebP's colour blocks, invisible in ochre, would show in pine.
    # There the ink is laid flat and only the fine grain of the paper is kept.
    away = np.sqrt((((rgb - INKS[0]) ** 2) * np.array([0.6, 1, 0.3], np.float32)).sum(-1))
    flat = np.clip((54 - away) / 30, 0, 1)[..., None]
    tone = rgb.mean(-1)
    grain = np.clip(tone - nd.gaussian_filter(tone, 2.2), -9, 9)[..., None] * 0.55
    return np.clip(out * (1 - flat) + NIGHT[0] * flat + grain, 0, 255), share


def eye_mask(h, w):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    mask = np.zeros((h, w), np.float32)
    for (cx, cy), (rx, ry), tilt in EYES:
        ca, sa = np.cos(tilt), np.sin(tilt)
        u, v = (ca * (xx - cx) + sa * (yy - cy)) / rx, (-sa * (xx - cx) + ca * (yy - cy)) / ry
        mask = np.maximum(mask, 1 - np.clip((np.hypot(u, v) - 0.78) / 0.2, 0, 1))
    return mask


def clean_sky(bg):
    """Takes the last traces of the astrolabe's scale out of the open sky."""
    h, w, _ = bg.shape
    yy, xx = np.mgrid[0:h, 0:w]
    sky = (yy < 0.47 * h) & (xx < 0.86 * w)
    smooth = np.stack([nd.median_filter(bg[..., c], 45, mode="nearest") for c in range(3)], -1)
    odd = nd.binary_dilation((np.abs(bg - smooth).max(-1) > 16) & sky, iterations=4) & sky
    soft = nd.gaussian_filter(odd.astype(np.float32), 1.4)[..., None]
    grain = np.roll(bg - smooth, (0, 190), (0, 1))
    grain = np.where(np.abs(grain) > 12, 0, grain)
    print(f"sky: {odd.mean() * 100:.2f}% of the plate repainted")
    return bg * (1 - soft) + (smooth + grain) * soft


def drop_strays(animals):
    """Specks of the astrolabe's scale that stayed on the animals' plate, away from the fur."""
    label, count = nd.label(animals[..., 3] > 12, structure=np.ones((3, 3)))
    size = np.bincount(label.ravel(), minlength=count + 1)
    centre = nd.center_of_mass(np.ones_like(label), label, range(1, count + 1))
    gone = [i + 1 for i, (y, x) in enumerate(centre) if size[i + 1] < 420 and y < 60 and x < 440]
    mask = nd.binary_dilation(np.isin(label, gone), iterations=3)
    print(f"strays: {len(gone)} specks removed")
    return np.concatenate([animals[..., :3], np.where(mask, 0, animals[..., 3])[..., None]], -1)


def tile(bg, size=240):
    """A seamless tile of the field: the same patch, shifted by half and cross-faded at the seams."""
    patch = bg[40:40 + size, 560:560 + size]
    even = patch - nd.gaussian_filter(patch, (40, 40, 0), mode="wrap") + patch.mean((0, 1))
    moved = np.roll(even, (size // 2, size // 2), (0, 1))
    ramp = np.abs(np.linspace(-1, 1, size, dtype=np.float32))
    edge = np.clip((np.maximum(ramp[None], ramp[:, None]) - 0.6) / 0.4, 0, 1)[..., None]
    return even * (1 - edge) + moved * edge


def save(name, array, quality=82):
    mode = "RGBA" if array.shape[-1] == 4 else "RGB"
    image = Image.fromarray(np.clip(array + 0.5, 0, 255).astype(np.uint8), mode)
    for width, suffix in ((1100, ""), (620, "-sm")):
        out = image if width == 1100 else image.resize((620, 496), Image.LANCZOS)
        path = HERO / f"{name}{suffix}.webp"
        out.save(path, "WEBP", quality=quality, alpha_quality=100, method=6)
        print(f"{path.name:24} {path.stat().st_size / 1024:6.1f} KB")


def main():
    bg = clean_sky(np.asarray(Image.open(HERO / "bg.webp").convert("RGB")).astype(np.float32))
    animals = drop_strays(np.asarray(Image.open(HERO / "animals.webp").convert("RGBA")).astype(np.float32))
    alpha = animals[..., 3:] / 255

    bg_night, _ = ink_for_night(bg)
    fur_night, share = ink_for_night(animals[..., :3])
    # Eye-shine: the iris (leaf and cream inside the eye) takes the ochre; the pupil stays ink.
    shine = (eye_mask(*bg.shape[:2]) * np.clip((share[..., 3] + share[..., 2] + share[..., 0]) * 1.15 - 0.1, 0, 1))[..., None]
    fur_night = fur_night * (1 - shine) + EYE * shine

    save("bg-day", bg)
    save("bg-night", bg_night)
    save("animals-day", animals, 84)
    save("animals-night", np.concatenate([fur_night, animals[..., 3:]], -1), 84)
    save("print", animals[..., :3] * alpha + bg * (1 - alpha))
    save("print-night", fur_night * alpha + bg_night * (1 - alpha))

    for name, plate in (("grain-day", bg), ("grain-night", bg_night)):
        path = HERO / f"{name}.webp"
        patch = tile(plate)
        Image.fromarray(np.clip(patch + 0.5, 0, 255).astype(np.uint8), "RGB").save(path, "WEBP", quality=88, method=6)
        print(f"{path.name:24} {path.stat().st_size / 1024:6.1f} KB  mean rgb {patch.mean((0, 1)).round(1)}")


if __name__ == "__main__":
    main()
