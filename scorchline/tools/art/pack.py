# Turn raw renders into game assets.
#   python3 tools/art/pack.py units <rawdir> assets/units        one webp per direction atlas
#   python3 tools/art/pack.py fleet <vehicles> <troops> [quality] trimmed sheets for assets/units and src/js/unit-frames.js
#   python3 tools/art/pack.py relief <rawdir>                      surface sheets for assets/relief
#   python3 tools/art/pack.py brush <rawdir>                       assets/props/brush.webp, src/js/brush-frames.js
#   python3 tools/art/pack.py turf <rawdir>                       assets/materials/turf.webp: grass, dry grass / soil, stony ground
#   python3 tools/art/pack.py cliff <rawdir>                      assets/materials/cliff.webp, src/js/cliff-frames.js
#   python3 tools/art/pack.py base <rawdir> [heads]                assets/buildings/<army>.webp, src/js/building-frames.js
#   python3 tools/art/pack.py props <rawdir>                     assets/props/scenery.webp and src/js/prop-frames.js
import sys, os, glob, json
import numpy as np
from PIL import Image

mode, src = sys.argv[1:3]


def image(f):
    a = np.load(f); a[a[..., 3] < 3] = 0
    return Image.fromarray(a, 'RGBA')


def shelf(frames, width):
    order = sorted(range(len(frames)), key=lambda i: -frames[i][0].shape[0]); x = y = row = 0; spots = [None] * len(frames)
    for i in order:
        h, w = frames[i][0].shape[:2]
        if x + w + 4 > width: x = 0; y += row + 4; row = 0
        spots[i] = (x + 2, y + 2); x += (w + 5) & ~1; row = max(row, (h + 1) & ~1)
    return spots, (y + row + 5) & ~1


def trimmed(a, ox, oy):
    a = a.copy(); a[a[..., 3] < 5] = 0; ys = np.flatnonzero(a[..., 3].any(1)); xs = np.flatnonzero(a[..., 3].any(0))
    if not len(ys): return a[:2, :2], 0, 0
    y0, y1, x0, x1 = ys[0], ys[-1] + 1, xs[0], xs[-1] + 1; return a[y0:y1, x0:x1], ox - x0, oy - y0


def calm(a, spread=14.0):
    # Cycles grain costs bytes and shimmers when a hull turns: average each pixel with its like neighbours.
    f = a[..., :3].astype(np.float32); al = a[..., 3:].astype(np.float32) / 255; total = f.copy(); weight = np.ones_like(al)
    for dy, dx in ((-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)):
        g = np.roll(f, (dy, dx), (0, 1)); k = np.exp(-((g - f) ** 2).sum(2, keepdims=True) / (6 * spread * spread) - (dx * dx + dy * dy) / 2) * np.roll(al, (dy, dx), (0, 1)); total += g * k; weight += k
    out = a.copy(); out[..., :3] = np.clip(total / weight + .5, 0, 255); return out


def steep(a):
    # Minerals: deeper green, glints kept, feet sinking into the shade of the soil.
    f = a[..., :3].astype(np.float32) / 255; l = f @ np.array([.3, .59, .11], np.float32); low = np.linspace(1.08, .62, len(a), dtype=np.float32)[:, None]
    k = (.66 + .42 * l + np.clip(l - .82, 0, 1))[..., None]; sat = l[..., None] + (f - l[..., None]) * 1.25
    out = a.copy(); out[..., :3] = np.clip(sat * k * low[..., None] * np.array([.95, 1.5, 1.12], np.float32) * 255, 0, 255); return out


def shade_of(a, soft=.45):
    # Coverage of a shadow becomes the alpha of a black picture; its edge is softened by about half a texel.
    a = a.astype(np.float32)
    for ax in (-1, -2): a = a * (1 - soft) + (np.roll(a, 1, ax) + np.roll(a, -1, ax)) * soft / 2
    return np.stack([np.zeros_like(a)] * 3 + [a], -1).clip(0, 255).astype(np.uint8)


def resize(a, k):
    f = a.astype(np.float32); f[..., :3] *= f[..., 3:] / 255; h, w = a.shape[:2]; n = (round(w * k), round(h * k)); f = np.dstack([np.asarray(Image.fromarray(f[..., i]).resize(n, Image.LANCZOS)) for i in range(4)]); al = f[..., 3:].clip(0, 255); f[..., :3] = f[..., :3] / np.maximum(al, 1) * 255; return np.dstack([f[..., :3], al]).clip(0, 255).astype(np.uint8)


def sheet_of(job):
    name, parts, q = job; frames = []; index = {}
    for part, (a, ox, oy) in parts.items():
        a = np.load(a); cast = name.endswith('-cast')
        if cast: a = shade_of(a)
        index[part] = (len(frames), len(a) if a.ndim == 4 else a.shape[0] * a.shape[1]); frames += [trimmed(f, ox, oy) for f in a.reshape(-1, *a.shape[-3:])]
    need = sum((f[0].shape[0] + 4) * (f[0].shape[1] + 4) for f in frames); width = int(min(4096, max(512, (need * 1.06) ** .5))) & ~3; spots, height = shelf(frames, width)
    sheet = np.zeros((height, width, 4), np.uint8)
    for (f, _, _), (x, y) in zip(frames, spots): sheet[y:y + f.shape[0], x:x + f.shape[1]] = f
    out = f'assets/units/{name}.webp'; Image.fromarray(sheet if cast else calm(sheet), 'RGBA').save(out, quality=1 if cast else q, method=5, alpha_quality=40 if cast else 70)
    return name, os.path.getsize(out), width * height, {'parts': {part: [v if isinstance(v, int) else round(float(v), 1) for i in range(s, s + n) for v in (*map(int, spots[i]), int(frames[i][0].shape[1]), int(frames[i][0].shape[0]), frames[i][1], frames[i][2])] for part, (s, n) in index.items()}}


if mode == 'fleet':
    from multiprocessing import Pool
    groups = {}; q = int(sys.argv[4]) if len(sys.argv) > 4 else 77
    for f in sorted(glob.glob(os.path.join(src, '*.npy'))):
        army, kind, part = os.path.basename(f)[:-4].split('-', 2); cast = part.endswith('-cast'); groups.setdefault(army + '-' + kind + ('-cast' if cast else ''), {})[part[:-5] if cast else part] = (f, 84, 92) if cast else (f, 168, 212.8)
    for f in sorted(glob.glob(os.path.join(sys.argv[3], '*.npy'))):
        if '.part' not in f and '.tmp' not in f and '.shade' not in f: groups[os.path.basename(f)[:-4]] = {'all': (f, 40, 52) if f.endswith('-cast.npy') else (f, 92, 122)}
    os.makedirs('assets/units', exist_ok=True)
    with Pool(3) as pool: done = pool.map(sheet_of, [(n, p, q) for n, p in groups.items()], 1)
    table = {n: t for n, _, _, t in done}; total = sum(d[1] for d in done); area = sum(d[2] for d in done)
    text = json.dumps(table, separators=(',', ':')).replace('.0,', ',').replace('.0]', ']')
    open('src/js/unit-frames.js', 'w').write('/* Generated by tools/art/pack.py: x, y, width, height, ground point x, y of every frame. */\nwindow.UNIT_FRAMES=' + text + ';\n')
    print('fleet', len(groups), 'sheets', total // 1024, 'KB', round(area / 1e6, 1), 'Mpx, table', len(text) // 1024, 'KB')
elif mode == 'relief':
    # Surface sheets follow the frame table of the colour sheets at half size. Four grey planes in one picture:
    # normal x, normal y / surface code, coverage. Grey keeps full detail, colour channels of a lossy file do not.
    text = open('src/js/unit-frames.js').read(); table = json.loads(text[text.index('=') + 1:].rstrip().rstrip(';')); os.makedirs('assets/relief', exist_ok=True); total = 0
    for name, sheet in table.items():
        if name.endswith('-cast'): continue
        w, h = Image.open(f'assets/units/{name}.webp').size; w //= 2; h //= 2; out = np.zeros((h, w, 4), np.float32)
        for part, v in sheet['parts'].items():
            army, kind = name.split('-', 1); a = np.load(os.path.join(src, name + ('' if part == 'all' else '-' + part) + '.npy')); a = a.reshape(-1, *a.shape[-3:]).astype(np.float32); ox, oy = (92, 122) if part == 'all' else (168, 212.8)
            for i in range(len(v) // 6):
                x, y, fw, fh, gx, gy = v[i * 6:i * 6 + 6]; f = np.pad(a[i], ((4, 4), (4, 4), (0, 0))); x0, y0 = (ox - gx) / 2, (oy - gy) / 2; ix, iy = int(np.floor(x0 + 1e-3)), int(np.floor(y0 + 1e-3)); f[..., :3] *= f[..., 3:] / 255
                if x0 - ix > .3: f = (f + np.roll(f, -1, 1)) / 2
                if y0 - iy > .3: f = (f + np.roll(f, -1, 0)) / 2
                hh, ww = min(h - y // 2, (fh + 1) // 2), min(w - x // 2, (fw + 1) // 2); c = f[iy + 4:iy + 4 + hh, ix + 4:ix + 4 + ww]; out[y // 2:y // 2 + c.shape[0], x // 2:x // 2 + c.shape[1]] = c
        al = out[..., 3:]; c = out[..., :3]; solid = al > 24; rgb = np.where(solid, c / np.maximum(al, 1) * 255, 0); mask = solid.astype(np.float32)
        for _ in range(3):  # bleed the surface outward so filtering never reads an empty texel
            s_ = sum(np.roll(rgb * mask, d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0))); m_ = sum(np.roll(mask, d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0))); grow = (mask == 0) & (m_ > 0); rgb = np.where(grow, s_ / np.maximum(m_, 1), rgb); mask = np.where(grow, 1, mask)
        rgb = np.where(mask > 0, rgb, np.array([128, 230, 90], np.float32)); q = np.clip(np.vstack([np.hstack([rgb[..., 0], rgb[..., 1]]), np.hstack([rgb[..., 2], al[..., 0]])]) + .5, 0, 255).astype(np.uint8)
        f = f'assets/relief/{name}.webp'; Image.fromarray(q, 'L').save(f, quality=62, method=5); total += os.path.getsize(f)
    print('relief', len(table), 'sheets', total // 1024, 'KB')
elif mode == 'brush':
    names = [os.path.basename(f)[:-4] for f in sorted(glob.glob(os.path.join(src, '*.npy')))]; frames = [trimmed(shade_of(np.load(os.path.join(src, n + '.npy'))[0]), 55, 105) if n.endswith('-cast') else trimmed(np.load(os.path.join(src, n + '.npy'))[0], 110, 250) for n in names]
    frames = [(steep(f), x, y) if n.startswith('gem') and not n.endswith('-cast') else (f, x, y) for n, (f, x, y) in zip(names, frames)]
    spots, height = shelf(frames, 1024); sheet = np.zeros((height, 1024, 4), np.uint8)
    for (f, _, _), (x, y) in zip(frames, spots): sheet[y:y + f.shape[0], x:x + f.shape[1]] = f
    out = 'assets/props/brush.webp'; Image.fromarray(sheet, 'RGBA').save(out, quality=87, method=6, alpha_quality=90)
    table = {n: [*map(int, spots[i]), int(frames[i][0].shape[1]), int(frames[i][0].shape[0]), int(frames[i][1]), int(frames[i][2])] for i, n in enumerate(names)}
    open('src/js/brush-frames.js', 'w').write('/* Generated by tools/art/pack.py: x, y, width, height, ground point x, y. */\nwindow.BRUSH_FRAMES=' + json.dumps(table, separators=(',', ':')) + ';\n'); print('brush', sheet.shape, os.path.getsize(out) // 1024, 'KB')
elif mode == 'cliff':
    names = sorted(os.path.basename(f)[:-4] for f in glob.glob(os.path.join(src, '*.npy'))); pics = {}
    rock = np.concatenate([a[a[..., 3] > 250][:, :3] for a in (np.load(os.path.join(src, n + '.npy')) for n in names if n.startswith('cliff') and not n.endswith('-top'))]).astype(np.float32)
    warm = rock[rock[:, 0] > rock[:, 1] + 4]; gain = np.array([160, 107, 61], np.float32) / warm.mean(0); print('rock', warm.mean(0).round(), 'gain', gain.round(2))
    for n in names:
        a = np.load(os.path.join(src, n + '.npy'))
        if n.endswith('-top'): pics[n] = trimmed(np.dstack([np.zeros((*a.shape, 3), np.uint8), a]), 92, 80)
        elif n.endswith('-cast'): pics[n] = trimmed(shade_of(a), 46, 58)
        else:
            f = a[..., :3].astype(np.float32); k = (f[..., 0] > f[..., 1] + 4)[..., None]; f = np.where(k, f * gain, f * 1.15); m = f.mean(-1, keepdims=True); f = m + (f - m) * np.where(k, 1.02, 1.05); a[..., :3] = np.clip(np.where(k, (f - 100) * 1.08 + 98, f), 0, 255); pics[n] = trimmed(calm(a, 10), 92, 80 if n.startswith('cliff') else 116)
    keys = list(pics); frames = [pics[k] for k in keys]; spots, height = shelf(frames, 1536); sheet = np.zeros((height, 1536, 4), np.uint8)
    for (f, _, _), (x, y) in zip(frames, spots): sheet[y:y + f.shape[0], x:x + f.shape[1]] = f
    Image.fromarray(sheet, 'RGBA').save('assets/materials/cliff.webp', quality=84, method=6, alpha_quality=90)
    open('src/js/cliff-frames.js', 'w').write('/* Generated by tools/art/pack.py: x, y, width, height, ground point x, y. */\nwindow.CLIFF_FRAMES=' + json.dumps({k: [int(spots[i][0]), int(spots[i][1]), frames[i][0].shape[1], frames[i][0].shape[0], int(frames[i][1]), int(frames[i][2])] for i, k in enumerate(keys)}, separators=(',', ':')) + ';\n')
    print('cliff', sheet.shape, os.path.getsize('assets/materials/cliff.webp') // 1024, 'KB')


elif mode == 'base':
    # One sheet per army. A frame is x, y, width, height, ground point x, y; the scale says how many pixels make a game pixel.
    dirs = [src] + sys.argv[3:]; table = {}; total = 0; os.makedirs('assets/buildings', exist_ok=True); OX, OY, SX, SY = 120, 135, 110, 130
    for army in ('dawn', 'legion', 'spectre'):
        files = {}
        for d in dirs:
            for f in sorted(glob.glob(os.path.join(d, army + '-*.npy'))): files[os.path.basename(f)[:-4].split('-', 1)[1]] = f
        frames, names, scale = [], [], {}
        for name, f in files.items():
            a = np.load(f); cast = name.endswith('-cast'); fine = not cast and not name.startswith('wall') and not name.endswith('head'); k = 1 if cast else 3 if fine else 2
            if cast: a = shade_of(a)
            else:
                raw = a.shape[2] / 240; a = np.stack([calm(v, 9) for v in a]); a = a if abs(raw - k) < .01 else np.stack([resize(v, k / raw) for v in a])
            scale[name] = k; frames += [trimmed(v, (SX if cast else OX) * k, (SY if cast else OY) * k) for v in a]; names += [name] * len(a)
        need = sum((f[0].shape[0] + 4) * (f[0].shape[1] + 4) for f in frames); width = int(min(3072, max(1024, (need * 1.05) ** .5))) & ~3; spots, height = shelf(frames, width); sheet = np.zeros((height, width, 4), np.uint8); own = table[army] = {}
        for (f, ox, oy), (x, y), name in zip(frames, spots, names): sheet[y:y + f.shape[0], x:x + f.shape[1]] = f; own.setdefault(name, [scale[name]]).extend([int(x), int(y), f.shape[1], f.shape[0], int(ox), int(oy)])
        out = f'assets/buildings/{army}.webp'; Image.fromarray(sheet, 'RGBA').save(out, quality=84, method=6, alpha_quality=80); total += os.path.getsize(out); print(army, sheet.shape, len(frames), os.path.getsize(out) // 1024, 'KB')
    open('src/js/building-frames.js', 'w').write('/* Generated by tools/art/pack.py: pixels per game pixel, then x, y, width, height, ground point x, y of every frame. */\nwindow.BUILDING_FRAMES=' + json.dumps(table, separators=(',', ':')) + ';\n'); print('base', total // 1024, 'KB')
elif mode == 'turf':
    # Each tile gets a fixed tone curve (shade, middle, light), so that the painter can shift a whole theatre by its average.
    TONES = dict(grass=((54, 64, 16), (125, 131, 56), (196, 196, 116), 29), dry=((74, 68, 28), (150, 141, 78), (214, 202, 140), 27), soil=((84, 62, 40), (160, 132, 92), (206, 180, 138), 15), stony=((62, 52, 40), (141, 121, 92), (206, 190, 160), 22))
    sheet = []
    for name, (dark, mid, light, sd) in TONES.items():
        a = np.load(os.path.join(src, name + '.npy')).astype(np.float32); w = np.array([.3, .59, .11], np.float32); l = a @ w; n = np.clip((l - l.mean()) / l.std(), -3, 3.2); lm = float(np.array(mid) @ w); ld = float(np.array(dark) @ w); lh = float(np.array(light) @ w); t = lm + n * sd
        k = np.clip((t - ld) / (lm - ld), 0, 1)[..., None]; h = np.clip((t - lm) / (lh - lm), 0, 1)[..., None]; c = np.array(dark) * (1 - k) + np.array(mid) * k; c = c * (1 - h) + np.array(light) * h; own = a * (t / np.maximum(l, 1))[..., None]; own -= own.reshape(-1, 3).mean(0) - np.array(mid); c = c * .68 + own * .32; c += (np.array(mid) - c.reshape(-1, 3).mean(0))
        sheet.append(np.clip(c + .5, 0, 255).astype(np.uint8)); print(name, c.reshape(-1, 3).mean(0).round(), round(float((c @ w).std()), 1))
    sheet = np.vstack([np.hstack(sheet[:2]), np.hstack(sheet[2:])]); out = 'assets/materials/turf.webp'; Image.fromarray(sheet).save(out, quality=80, method=6); print('turf', sheet.shape, os.path.getsize(out) // 1024, 'KB')
elif mode == 'units':
    dst = sys.argv[3]; os.makedirs(dst, exist_ok=True); total = 0
    for f in sorted(glob.glob(os.path.join(src, '*.npy'))):
        out = os.path.join(dst, os.path.basename(f)[:-4] + '.webp'); image(f).save(out, quality=84, method=6, alpha_quality=88); total += os.path.getsize(out)
    print('units', total // 1024, 'KB')
else:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    meta = json.load(open(os.path.join(src, 'props.json'))); items = []
    for name, (ox, oy, z) in meta.items():
        im = image(os.path.join(src, 'prop-' + name + '.npy')); box = im.getbbox(); items.append((name, im.crop(box), ox * z - box[0], oy * z - box[1], z))
    items.sort(key=lambda i: -i[1].height); W = 1024; x = y = row = 0; spots = {}
    for name, im, ox, oy, z in items:
        if x + im.width > W: x = 0; y += row + 2; row = 0
        spots[name] = (x, y); x += im.width + 2; row = max(row, im.height)
    sheet = Image.new('RGBA', (W, y + row)); frames = {}
    for name, im, ox, oy, z in items: sheet.paste(im, spots[name]); frames[name] = [*spots[name], im.width, im.height, round(ox, 1), round(oy, 1), z]
    os.makedirs('assets/props', exist_ok=True); sheet.save('assets/props/scenery.webp', quality=86, method=6, alpha_quality=90)
    open('src/js/prop-frames.js', 'w').write('/* Generated by tools/art/pack.py: x, y, width, height, origin x, origin y, pixels per game pixel. */\nwindow.PROP_FRAMES=' + json.dumps(frames, separators=(',', ':')) + ';\n')
    print('props', sheet.size, os.path.getsize('assets/props/scenery.webp') // 1024, 'KB')
