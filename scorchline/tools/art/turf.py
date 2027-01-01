# Seamless ground seen by the game camera: grass, dry grass, bare soil, stony ground. Real blades and stones under the same sun as the models.
#   blender -b -P tools/art/turf.py -- <rawdir> [name] [samples] [side]
# A tile is a torus: whatever leaves one border comes back at the other one. pack.py turf puts the tiles into assets/materials/turf.webp.
import sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge
from forge import *

P = 40.0                     # map pixels per unit
SIDE = 512                   # map pixels per tile
W, D = SIDE / P, SIDE / P * 2  # the ground seen at thirty degrees: twice as deep as it is high on screen


def field(rng, n, lo, hi):
    """Periodic noise between two frequencies, zero mean and unit deviation."""
    f = np.fft.rfft2(rng.standard_normal((n, n))); ky = np.fft.fftfreq(n)[:, None] * n; kx = np.fft.rfftfreq(n)[None] * n; k = np.hypot(kx, ky); f *= ((k >= lo) & (k <= hi)) / np.maximum(k, 1) ** 1.1
    v = np.fft.irfft2(f, (n, n)); return (v - v.mean()) / v.std()


def at(f, x, y):
    n = len(f); return f[(np.floor(y / D * n).astype(int)) % n, (np.floor(x / W * n).astype(int)) % n]


def lin(h): return np.array(rgb(h)[:3], np.float32)


def wrap(x, y, reach):
    """Copies of everything that sticks out over a border."""
    out = []
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            a, b = x + i * W, y + j * D; keep = (a > -reach) & (a < W + reach) & (b > -reach * 2.5) & (b < D + reach); out.append((np.flatnonzero(keep), i * W, j * D))
    return out


def painted(name, rough=.9, spec=.15, through=0.0):
    n = forge.Net(name); a = n.N.new('ShaderNodeVertexColor'); a.layer_name = 'col'; n.L.new(a.outputs[0], n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value = rough; n.b.inputs['Specular IOR Level'].default_value = spec
    return n.m


def solid(name, verts, faces, colors, mat):
    me = bpy.data.meshes.new(name); k = faces.shape[1]; me.vertices.add(len(verts)); me.vertices.foreach_set('co', verts.astype(np.float32).ravel()); me.loops.add(faces.size); me.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
    me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(len(faces), dtype=np.int32) * k); me.polygons.foreach_set('loop_total', np.full(len(faces), k, np.int32)); me.update(calc_edges=True)
    c = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([colors, np.ones((len(colors), 1))], 1).astype(np.float32).ravel()); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def blades(rng, count, height, width, color, density=None, lean=.55, clump=7, mat=None, name='grass', spread=.055):
    """count blades gathered in small tufts that fan out. height and color are functions of place."""
    t = count // clump; cx, cy = rng.random(t) * W, rng.random(t) * D
    if density is not None: keep = rng.random(t) < density(cx, cy); cx, cy = cx[keep], cy[keep]; t = len(cx)
    x = np.repeat(cx, clump); y = np.repeat(cy, clump); n = len(x); a = rng.random(n) * 2 * np.pi; r = rng.random(n) ** .7 * spread; x = x + np.cos(a) * r; y = y + np.sin(a) * r
    h = height(x, y) * np.repeat(rng.uniform(.7, 1.3, t), clump) * rng.uniform(.55, 1.15, n); tilt = lean * (.25 + rng.random(n)) ; w = width * rng.uniform(.7, 1.3, n); col = color(x, y, rng, n)
    wind = .18; dx, dy = np.cos(a) * tilt + wind, np.sin(a) * tilt - wind * .4; f = rng.random(n) * np.pi; px, py = np.cos(f) * w, np.sin(f) * w
    V, C = [], []
    for s, k, thick, shade in ((0, 0, 1, .42), (.5, .30, .8, .85), (1, 1, .12, 1.25)):
        for q in (-1, 1): V.append(np.stack([x + dx * h * k + px * thick * q, y + dy * h * k + py * thick * q, h * (s - .22 * k * tilt)], 1)); C.append(col * shade)
    V, C = np.stack(V, 1), np.stack(C, 1); F = np.array([[0, 1, 3, 2], [2, 3, 5, 4]]); vs, cs, fs = [], [], []; base = 0
    for keep, i, j in wrap(x, y, .6):
        v = V[keep] + np.array([i, j, 0]); vs.append(v.reshape(-1, 3)); cs.append(C[keep].reshape(-1, 3)); fs.append((F[None] + (np.arange(len(keep)) * 6)[:, None, None]).reshape(-1, 4) + base); base += len(keep) * 6
    return solid(name, np.concatenate(vs), np.concatenate(fs), np.concatenate(cs), mat)


def stones(rng, count, size, color, mat, name='stones', power=3.2, sink=.35):
    """Angular stones: squashed, turned and dented octahedra."""
    x, y = rng.random(count) * W, rng.random(count) * D; s = size * (.25 + .95 * rng.random(count) ** power); O = np.array([[1, 0, 0], [.35, .9, 0], [-.7, .7, 0], [-1, -.1, 0], [-.4, -.9, 0], [.6, -.75, 0], [.3, .2, .75], [-.35, -.15, .7]])
    F = np.array([[0, 1, 6], [1, 2, 6], [2, 7, 6], [2, 3, 7], [3, 4, 7], [4, 5, 7], [5, 6, 7], [5, 0, 6]]); a = rng.random(count) * 6.283; c, n = np.cos(a), np.sin(a); J = O[None] * (1 + rng.uniform(-.28, .28, (count, 8, 1))) * np.stack([s, s * rng.uniform(.6, 1, count), s * rng.uniform(.5, .95, count)], 1)[:, None]
    V = np.stack([J[..., 0] * c[:, None] - J[..., 1] * n[:, None] + x[:, None], J[..., 0] * n[:, None] + J[..., 1] * c[:, None] + y[:, None], J[..., 2] - s[:, None] * sink * .3], -1); C = np.repeat(color(x, y, rng, count)[:, None], 8, 1); vs, cs, fs = [], [], []; base = 0
    for keep, i, j in wrap(x, y, size * 1.5): vs.append((V[keep] + np.array([i, j, 0])).reshape(-1, 3)); cs.append(C[keep].reshape(-1, 3)); fs.append((F[None] + (np.arange(len(keep)) * 8)[:, None, None]).reshape(-1, 3) + base); base += len(keep) * 8
    return solid(name, np.concatenate(vs), np.concatenate(fs), np.concatenate(cs), mat)


def soil(rng, n, bump, color, mat):
    """The bare ground itself: a fine height field, cracked and lumpy."""
    N = 420; g = np.linspace(-.2, 1.2, N); X, Y = np.meshgrid(g * W, g * D); Z = bump(X, Y); V = np.stack([X, Y, Z], -1).reshape(-1, 3); C = color(X.ravel(), Y.ravel()); i = np.arange(N * N).reshape(N, N)
    F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); return solid('soil', V, F, C, mat)


def blend(a, b, k): k = np.clip(k, 0, 1)[:, None]; return a * (1 - k) + b * k


def turf(kind):
    rng = np.random.default_rng(dict(grass=11, dry=23, soil=37, stony=51)[kind]); big = field(rng, 256, 1, 4); mid = field(rng, 256, 4, 14); fine = field(rng, 512, 20, 120); leaf = painted('leaf', .7, .2); earth = painted('earth', .95, .1); rock = painted('rock', .8, .25)
    lush = kind == 'grass'; green, olive, pale, straw, dark = (lin('#7f8a30'), lin('#949745'), lin('#c0bf76'), lin('#d0c490'), lin('#56632a')) if lush else (lin('#a39a48'), lin('#b9a654'), lin('#dcc77a'), lin('#e6d193'), lin('#7c7234'))
    brown, sand, deep = lin('#8b6c40'), lin('#b3925c'), lin('#4c3a22')
    def grass(x, y, r, n):
        k = at(mid, x, y) * .5 + at(big, x, y) * .35 + r.normal(0, .55, n); c = blend(green, olive, k * .5 + .5); c = blend(c, pale, k - .75); c = blend(c, dark, -k - .8); pick = (r.random(n) < (.05 if lush else .22))[:, None]; return np.where(pick, straw, c) * r.uniform(.8, 1.2, n)[:, None]
    if kind in ('grass', 'dry'):
        soil(rng, 0, lambda x, y: at(fine, x, y) * .010, lambda x, y: blend(lin('#5c6328') if lush else lin('#93793f'), lin('#6f7034') if lush else lin('#a88a4c'), at(mid, x, y) * .4 + .4), earth)
        low = lambda x, y: np.clip(.120 + at(mid, x, y) * .022, .07, .20)
        blades(rng, 520000 if lush else 420000, low, .0095, grass, lambda x, y: np.clip(.95 + at(mid, x, y) * .12, .5, 1), .9, 8, leaf)
        # Separate tufts: bright crowns with a dark foot, the mark of this ground.
        crown = lambda k: lambda x, y, r, n: blend(pale * k, straw * k, r.random(n) * .7) * r.uniform(.85, 1.25, n)[:, None]
        blades(rng, 760 * 64, lambda x, y: np.clip(.30 + at(mid, x, y) * .05, .18, .42), .013, crown(1.2), lambda x, y: np.clip(.55 + at(big, x, y) * .3, .1, 1), 1.05, 64, leaf, 'tufts', .13)
        blades(rng, 520 * 70, lambda x, y: np.clip(.28 + at(mid, x, y) * .05, .18, .4), .013, lambda x, y, r, n: blend(dark * 1.25, green, r.random(n)) * r.uniform(.8, 1.2, n)[:, None], lambda x, y: np.clip(.55 - at(big, x, y) * .3, .1, 1), .95, 70, leaf, 'shade', .15)
    elif kind == 'soil':
        soil(rng, 0, lambda x, y: at(fine, x, y) * .008 + at(mid, x, y) * .012, lambda x, y: blend(brown, sand, at(mid, x, y) * .16 + at(big, x, y) * .08 + .55 + at(fine, x, y) * .16), earth)
        stones(rng, 9000, .035, lambda x, y, r, n: blend(sand, brown, r.random(n)) * r.uniform(.75, 1.25, n)[:, None], rock); stones(rng, 700, .10, lambda x, y, r, n: blend(lin('#a58d63'), lin('#7d6c50'), r.random(n)), rock, 'big', 4)
        blades(rng, 15000, lambda x, y: np.full(len(x), .15), .009, lambda x, y, r, n: blend(olive, straw, r.random(n) * 1.1), lambda x, y: np.clip(at(mid, x, y) * .55 - .25, 0, 1), .8, 13, leaf)
    else:
        soil(rng, 0, lambda x, y: at(fine, x, y) * .012 + at(mid, x, y) * .02, lambda x, y: blend(deep * 1.5, brown, at(mid, x, y) * .3 + .6), earth)
        tone = lambda x, y, r, n: blend(lin('#b09061'), lin('#86735a'), r.random(n)) * r.uniform(.75, 1.2, n)[:, None]
        stones(rng, 15000, .05, tone, rock, power=2.4); stones(rng, 2400, .15, tone, rock, 'mid', 2.6); stones(rng, 150, .34, tone, rock, 'big', 2.2, .5)
        blades(rng, 7000, lambda x, y: np.full(len(x), .15), .009, lambda x, y, r, n: blend(olive, straw, r.random(n) * 1.1), lambda x, y: np.clip(at(mid, x, y) * .5 - .3, 0, 1), .8, 13, leaf)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; want = args[1].split(',') if len(args) > 1 and args[1] else ['grass', 'dry', 'soil', 'stony']; spp = int(args[2]) if len(args) > 2 else 24; side = int(args[3]) if len(args) > 3 else SIDE * 2; os.makedirs(out, exist_ok=True)
    for kind in want:
        reset(spp); s = bpy.context.scene; s.render.film_transparent = False; group('turf'); turf(kind); cam = s.camera; cam.rotation_euler = (math.radians(60), 0, 0); c = Vector((W / 2, D / 2, 0)); cam.location = c + Vector((0, -math.cos(math.radians(30)), math.sin(math.radians(30)))) * 60; cam.data.clip_end = 200
        cam.data.ortho_scale = W; cam.data.shift_x = cam.data.shift_y = 0; s.render.resolution_x = s.render.resolution_y = side; a = shot(); np.save(os.path.join(out, kind + '.npy'), (np.clip(a[..., :3], 0, 1) * 255 + .5).astype(np.uint8)); print('DONE', kind, (a[..., :3].mean((0, 1)) * 255).round(), flush=True)


if __name__ == '__main__': main()
