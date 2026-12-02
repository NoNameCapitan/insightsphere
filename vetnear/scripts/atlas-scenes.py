"""Prepares the 1.48 atlas engravings (Canva originals, 2272×1824) for the web.

Usage: python3 scripts/atlas-scenes.py name=path [name=path ...]
  e.g. night-call=… lost-pet=… offline=… care-plate=… lost-way=…
Writes public/atlas/scenes/<name>.webp (1100 px) and <name>-sm.webp (600 px).
Dev-only tool: needs Pillow.
"""
import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "public/atlas/scenes"
NAMES = {"night-call", "lost-pet", "offline", "care-plate", "lost-way"}


def main(args):
    pairs = [arg.split("=", 1) for arg in args]
    if not pairs or any(len(pair) != 2 or pair[0] not in NAMES for pair in pairs):
        raise SystemExit(__doc__)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, src in pairs:
        img = Image.open(src).convert("RGB")
        for width, suffix, quality in ((1100, "", 68), (600, "-sm", 66)):
            out = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
            out.save(OUT / f"{name}{suffix}.webp", "WEBP", quality=quality, method=6)
        print(name, img.size)


if __name__ == "__main__":
    main(sys.argv[1:])
