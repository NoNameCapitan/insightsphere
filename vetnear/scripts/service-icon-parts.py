"""Cuts the moving parts out of the service engravings (1.50), along their ink.

The icons are drawn with opaque dark outlines, so a part is found as the light
islands between the lines (seeded by a point inside each), and every outline
pixel goes to the nearest island. Where a part moves away, what lay under it
is filled from the object it belonged to, never left as a hole.

  service-pharmacy-base / -capsule   the bottle and the capsule that rolls out
  service-grooming-base / -blade     the scissors and the upper-left blade
  service-store-kibble-a / -b        two handfuls of kibble that hop in the bowl

Usage: python3 scripts/service-icon-parts.py   (dev-only: numpy, scipy, Pillow)
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent / "public/atlas"


def load(name):
    return np.asarray(Image.open(ROOT / f"service-{name}.webp").convert("RGBA"), dtype=np.float32)


def islands(rgba, threshold=95):
    lum = rgba[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)
    light = (lum > threshold) & (rgba[..., 3] > 128)
    lab, _ = nd.label(light)
    return lab


def part_of(rgba, seeds, threshold=95, region=None, reach=None):
    """Pixels (outline included) nearest to the light islands under the seeds,
    or to the islands lying (almost) wholly inside `region`."""
    lab = islands(rgba, threshold)
    ids = {int(lab[y, x]) for x, y in seeds} - {0}
    if region is not None:
        for i in set(np.unique(lab[region & (lab > 0)]).tolist()) - {0}:
            island = lab == i
            if (island & region).sum() >= 0.9 * island.sum():
                ids.add(i)
    dist, (iy, ix) = nd.distance_transform_edt(lab == 0, return_indices=True)
    nearest = lab[iy, ix]
    mask = np.isin(nearest, list(ids)) & (rgba[..., 3] > 8)
    if reach is not None:  # claim only the outline round the islands, not a neighbour's dark body
        mask &= dist <= reach
    return nd.binary_closing(mask, iterations=1) & (rgba[..., 3] > 8)


def fill_under(rgba, part, keep):
    """Base without the part: inside `keep` (the object behind), take the nearest
    pixel of that object; elsewhere, transparent."""
    base = rgba.copy()
    behind = keep & part
    source = (rgba[..., 3] > 128) & ~part
    _, (iy, ix) = nd.distance_transform_edt(~source, return_indices=True)
    base[behind] = rgba[iy, ix][behind]
    base[part & ~keep, 3] = 0
    return base


def largest(mask):
    lab, n = nd.label(mask)
    if n < 2:
        return mask
    return lab == 1 + int(np.argmax(nd.sum(mask, lab, range(1, n + 1))))


def clear_rim(base, part, keep):
    """The part's soft outer edge leaves with the part."""
    base = base.copy()
    rim = nd.binary_dilation(part, iterations=2) & ~keep
    base[rim, 3] = 0
    return base


def soften(mask, sigma=0.6):
    return np.clip(nd.gaussian_filter(mask.astype(np.float32), sigma) * 1.3, 0, 1)


def save(name, rgba):
    Image.fromarray(np.clip(rgba + 0.5, 0, 255).astype(np.uint8), "RGBA").save(ROOT / f"service-{name}.webp", "WEBP", quality=90, alpha_quality=100, method=6)
    print(name)


def layer(rgba, mask):
    out = rgba.copy()
    out[..., 3] = rgba[..., 3] * soften(mask)
    return out


def main():
    disk = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r  # noqa: E731

    # Pharmacy: the capsule lies against the bottle's lower right.
    ph = load("pharmacy")
    h, w = ph.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    capsule_box = (xx > 118) & (xx < 214) & (yy > 166) & (yy < 232)
    capsule = part_of(ph, [], threshold=110, region=capsule_box, reach=4.5) & capsule_box
    capsule = largest(nd.binary_opening(nd.binary_fill_holes(capsule), structure=disk(2)))
    capsule = nd.binary_dilation(capsule, iterations=1) & (ph[..., 3] > 8)
    # The bottle is symmetric: the corner the capsule hid is the mirror of the
    # corner it did not. Find its axis from the rows above the capsule.
    solid = ph[..., 3] > 128
    rows = [y for y in range(60, 150) if solid[y].any()]
    axis = np.mean([(np.nonzero(solid[y])[0].min() + np.nonzero(solid[y])[0].max()) / 2 for y in rows])
    mx = np.clip(np.round(2 * axis - xx).astype(int), 0, w - 1)
    mirrored = ph[yy, mx]
    bottle = (mirrored[..., 3] > 128) | (solid & ~capsule & (xx < axis))
    # The capsule keeps only its own outline: no flecks of the bottle's glass.
    core = part_of(ph, [], threshold=110, region=capsule_box, reach=0)
    inner_bottle = nd.binary_erosion(bottle, structure=disk(2)) & ~nd.binary_dilation(core, structure=disk(3))
    capsule = largest(capsule & ~inner_bottle)
    base = ph.copy()
    hidden = capsule & bottle & (xx > axis)
    # The glass edge comes from the mirror; inside, the liquid carries on from its left.
    inside = nd.binary_erosion(bottle, structure=disk(5))
    edge_part = hidden & ~inside
    base[edge_part] = mirrored[edge_part]
    source = solid & ~capsule & inside
    _, (iy, ix) = nd.distance_transform_edt(~source, return_indices=True)
    inner_part = hidden & inside
    base[inner_part] = ph[iy, ix][inner_part]
    base[capsule & ~hidden, 3] = 0
    save("pharmacy-base", clear_rim(base, capsule, bottle))
    save("pharmacy-capsule", layer(ph, capsule))

    # Grooming: the upper-left blade, down to the screw.
    gr = load("grooming")
    quadrant = (xx < 113) & (yy < 106)
    blade = part_of(gr, [(70, 40), (90, 70), (60, 25)], threshold=150) & quadrant
    rest = nd.binary_closing((gr[..., 3] > 128) & ~blade, structure=disk(4))
    save("grooming-base", clear_rim(fill_under(gr, blade, rest), blade, rest))
    save("grooming-blade", layer(gr, blade))

    # Store: kibble on top of the bowl, in two handfuls.
    st = load("store")
    lum = st[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)
    pile = (yy > 136) & (yy < 175) & (xx > 106) & (xx < 214)
    kibble = part_of(st, [], threshold=120, region=pile & (lum > 120))
    kibble &= nd.binary_dilation(pile, iterations=3)
    save("store-kibble-a", layer(st, kibble & (xx < 158)))
    save("store-kibble-b", layer(st, kibble & (xx >= 158)))


if __name__ == "__main__":
    main()
