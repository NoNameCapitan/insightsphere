"""Prepares the 1.48 atlas engravings (Canva originals, 2272×1824) for the web.

Usage: python3 scripts/atlas-scenes.py <night-call> <lost-pet> <offline> <care-plate>
Writes public/atlas/scenes/<name>.webp (1200 px) and <name>-sm.webp (640 px).
Dev-only tool: needs Pillow.
"""
import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "public/atlas/scenes"
NAMES = ["night-call", "lost-pet", "offline", "care-plate"]


def main(paths):
    if len(paths) != len(NAMES):
        raise SystemExit(__doc__)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, src in zip(NAMES, paths):
        img = Image.open(src).convert("RGB")
        for width, suffix, quality in ((1100, "", 68), (600, "-sm", 66)):
            out = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
            out.save(OUT / f"{name}{suffix}.webp", "WEBP", quality=quality, method=6)
        print(name, img.size)


if __name__ == "__main__":
    main(sys.argv[1:])
