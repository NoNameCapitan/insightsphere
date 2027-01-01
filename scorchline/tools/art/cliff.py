# Cliffs and boulders for cells that nothing can cross. Columnar rock in the sun of the other art.
# blender -b -P tools/art/cliff.py -- <rawdir> [name filter] [samples]
# A tile spans four neighbouring cells: bit 1 is the cell itself, 2 is x+1, 4 is y+1, 8 is both. Three variants of each.
# cliff<mask><variant>.npy holds the rock, -top.npy the flat crown that the game covers with its own ground.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge, base
from forge import *

Q, UNIT, CELL = 2, 9.92, 42.426 / 9.92
FRAME = (92, 84, 46, 40); BOULDER = (92, 84, 46, 58)   # width, height, origin in game pixels
HIGH = 28 / 8.591                                        # 28 pixels on the screen
GRID = 4
R = random.Random(1)


def stone(name, deep, body, light, run=.10, vary=.14):
    """Rock that weathers in upright streaks: dark clefts, a warm body, pale faces where it broke."""
    n = forge.Net(name); col = n.mix(n.ramp(n.noise(3.4, 6, (1, 1, run * 1.6), .62, .7), .34, .56), rgb(deep), rgb(body)); col = n.mix(n.ramp(n.noise(2.7, 6, (1.3, 1.3, run * 2), .65, .8), .50, .68), col, rgb(light))
    col = n.mix(n.ramp(n.noise(15, 5), .56, .74, 0, .55), col, rgb(deep)); oi = n.N.new('ShaderNodeObjectInfo'); v = n.ramp(oi.outputs['Random'], 0, 1, 1 - vary, 1 + vary); cb = n.N.new('ShaderNodeCombineColor')
    for i in range(3): n.L.new(v, cb.inputs[i])
    col = n.mix(1.0, col, cb.outputs[0], 'MULTIPLY'); col = n.mix(n.math('MULTIPLY', n.ao(.5, 8), 1.35, True), col, rgb('#150a05')); col = n.mix(n.math('MULTIPLY', n.edge(.05), .55), col, rgb(light))
    n.link(col, n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value = .96; n.b.inputs['Specular IOR Level'].default_value = .15
    bp = n.N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = .13; n.L.new(n.noise(4.2, 7, (1, 1, run * 2), .66, .7), bp.inputs['Height']); n.L.new(bp.outputs[0], n.b.inputs['Normal'])


def paints():
    stone('rock', '#94481a', '#e8913f', '#ffdba0'); stone('rock2', '#7a3a14', '#cf7628', '#ffc07a'); stone('pale', '#a87d54', '#ecc797', '#fff0d2', .8); stone('scree', '#b06a30', '#f2a35a', '#ffdcA6', .8)
    plain('leaf', '#2f6a4c', .8, spec=.2, grime=.3); plain('leaf2', '#58935f', .8, spec=.2, grime=.3); plain('leaf3', '#23503c', .8, spec=.2, grime=.3)
    m = bpy.data.materials.new('hole'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); h = t.nodes.new('ShaderNodeHoldout'); t.links.new(h.outputs[0], o.inputs[0]); MATS['crown'] = m


def wave(u, v, k): return math.sin(6.2832 * (u + .13 * k)) * math.sin(6.2832 * (2 * v + .31 * k)) * .5 + math.sin(6.2832 * (2 * u - v + .17 * k)) * .3 + math.sin(6.2832 * (3 * v + 2 * u + .7 * k)) * .2


def field(mask, var):
    a, b, c, d = [(mask >> i) & 1 for i in range(4)]
    def f(u, v):
        q = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v; w = max(0, 1 - max(abs(u - .5), abs(v - .5)) * 2) * 2
        return q + wave(u, v, 0) * .035 + wave(u, v, var * 3 + 1) * .06 * min(1, w)
    return f


def seeds():
    """Column centres of a tile that repeats in both directions."""
    r = random.Random(41); return [((i + .5 + r.uniform(-.42, .42)) / GRID, (j + .5 + r.uniform(-.42, .42)) / GRID) for j in range(GRID) for i in range(GRID)]


def cell_of(p, pts):
    """The patch of ground nearer to p than to any other column."""
    poly = [(p[0] - .4, p[1] - .4), (p[0] + .4, p[1] - .4), (p[0] + .4, p[1] + .4), (p[0] - .4, p[1] + .4)]
    for q in pts:
        nx, ny = q[0] - p[0], q[1] - p[1]; l = nx * nx + ny * ny
        if l < 1e-9 or l > .5: continue
        c = nx * (p[0] + q[0]) / 2 + ny * (p[1] + q[1]) / 2; out = []
        for k in range(len(poly)):
            s, e = poly[k - 1], poly[k]; ds, de = nx * s[0] + ny * s[1] - c, nx * e[0] + ny * e[1] - c
            if ds <= 0: out.append(s)
            if ds * de < 0: t = ds / (ds - de); out.append((s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t))
        poly = out
    return poly


def rugged(o, strength, scale=.55, levels=3, name='crag'):
    """Break the smooth faces of a block. The pattern runs through the whole model, so neighbours fit each other."""
    t = bpy.data.textures.get(name) or bpy.data.textures.new(name, 'CLOUDS'); t.noise_scale = scale; t.noise_depth = 3; 
    if levels: m = o.modifiers.new('s', 'SUBSURF'); m.subdivision_type = 'SIMPLE'; m.render_levels = m.levels = levels
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.texture_coords = 'LOCAL'; d.strength = strength; d.mid_level = .5; return o


def column(p, poly, high, mat):
    """An upright block, a little thinner at the top, with one ledge somewhere on its side."""
    c = p; fused = R.random() < .7; k0, k1 = R.uniform(1.08, 1.2), R.uniform(1.0, 1.12) if fused else R.uniform(.86, .96); lean = (R.uniform(-.012, .012), R.uniform(-.012, .012)); cut = R.uniform(.35, .75); rings = []
    for z, k in ((-.3, k0), (high * cut, (k0 + k1) / 2 * 1.02), (high * cut + .05, (k0 + k1) / 2 * .93), (high, k1 * .9)):
        t = max(0, z / max(high, .01)); rings.append([((c[0] + (x - c[0]) * k * .97 + lean[0] * t) * CELL, -(c[1] + (y - c[1]) * k * .97 + lean[1] * t) * CELL, z + (R.uniform(-.22, .16) if z == high else 0)) for x, y in poly])
    rugged(rugged(loft(rings, mat, .05), .62, 1.1, 4), .26, .32, 0, 'grit')


def rubble(x, y, r, mat, z=0, flat=.7):
    """A broken stone: the hull of a handful of points."""
    import bmesh
    bm = bmesh.new()
    for i in range(15):
        a, b = R.random() * 6.283, R.uniform(-1, 1); s = math.sqrt(1 - b * b); k = r * R.uniform(.82, 1.08); bm.verts.new((x + math.cos(a) * s * k, y + math.sin(a) * s * k * R.uniform(.8, 1), z + b * k * flat + r * flat * .55))
    bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.verts.index_update(); v = [tuple(q.co) for q in bm.verts]; f = [tuple(q.index for q in g.verts) for g in bm.faces]; bm.free(); o = mesh(v, f, mat, r * .07, 2)
    if r > .8: rugged(o, .22, .5)


def shrub(x, y, z, r, n=150):
    """A low teal bush like those that hold on to a cliff."""
    for m in ('leaf', 'leaf2', 'leaf3'):
        v, f = [], []
        for i in range(n // 3):
            a, b = R.random() * 6.283, R.uniform(-.3, 1); k = r * R.random() ** .4; s = math.sqrt(1 - b * b); o = Vector((x + math.cos(a) * s * k, y + math.sin(a) * s * k, z + b * k * .75)); q = .11 * R.uniform(.7, 1.3)
            d = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.4, .4))).normalized() * q; e = d.cross(Vector((R.uniform(-1, 1), R.uniform(-1, 1), 1.4)).normalized()).normalized() * q * .7; j = len(v); v += [tuple(o - d), tuple(o + e), tuple(o + d), tuple(o - e)]; f.append((j, j + 1, j + 2, j + 3))
        mesh(v, f, m, b=0)


def crown(f, edge=.655, n=44):
    """The level top as a fine grid; each square stays when its centre lies well inside."""
    v, q, at = [], [], {}
    def node(i, j):
        if (i, j) not in at: at[i, j] = len(v); v.append((i / n * CELL, -j / n * CELL, HIGH))
        return at[i, j]
    for j in range(-1, n + 1):
        for i in range(-1, n + 1):
            a, b = (i + .5) / n, (j + .5) / n
            if f(min(1, max(0, a)), min(1, max(0, b))) + math.sin(a * 37.7) * math.sin(b * 31.4 + 1) * .03 > edge: q.append((node(i, j), node(i, j + 1), node(i + 1, j + 1), node(i + 1, j)))
    if q: mesh(v, q, 'crown', b=0)
    return bool(q)


def cliff(mask, var):
    def build():
        R.seed(mask * 17 + var * 101); f = field(mask, var); pts = seeds(); wide = [(x + i, y + j) for x, y in pts for i in (-1, 0, 1) for j in (-1, 0, 1)]
        for p in pts:
            v = f(*p); poly = cell_of(p, wide)
            if v > .84: continue   # hidden under the crown; drawn, it would print its sides on the next tile
            if v > .5:
                near = min(1, (v - .5) / .15); step = .45 + .35 * (.5 + .5 * math.sin(p[0] * 19 + p[1] * 13 + var * 2)) + R.uniform(-.12, .15); h = HIGH * min(1.04, step + (1 - step) * near ** .6 + R.uniform(-.05, .07) * near)
                column(p, poly, h if v < .68 else HIGH * .96, 'rock' if R.random() < .72 else 'rock2')
                if .58 < v < .74 and R.random() < .22: rubble(p[0] * CELL, -p[1] * CELL, R.uniform(.22, .48), 'pale' if R.random() < .6 else 'scree', HIGH * .97)
            elif v > .26:
                for i in range(3):
                    if R.random() > (v - .16) * 1.7: continue
                    x, y = (p[0] + R.uniform(-.1, .1)) * CELL, -(p[1] + R.uniform(-.1, .1)) * CELL
                    if R.random() < .16: shrub(x, y, .1, R.uniform(.4, .62))
                    else: rubble(x, y, .14 + .5 * R.random() ** 1.8, 'pale' if R.random() < .3 else 'scree')
        crown(f)
    return build


def boulders(seed):
    def build():
        R.seed(seed * 37 + 5); n = 1 + seed % 4
        for i in range(n): a = i * 2.4 + seed; d = 0 if i == 0 else R.uniform(.9, 1.35); r = R.uniform(1.15, 1.5) * (1 if i == 0 else R.uniform(.45, .7)); rubble(math.cos(a) * d, math.sin(a) * d, r, 'pale', flat=R.uniform(.62, 1.05))
        for i in range(9): a = R.random() * 6.283; d = R.uniform(1.2, 2.0); rubble(math.cos(a) * d, math.sin(a) * d, R.uniform(.10, .30), 'scree' if i % 3 else 'pale')
        if seed % 3 == 1: shrub(1.35, -.5, .1, .5)
    return build


def scree(seed):
    def build():
        R.seed(seed * 53 + 9)
        for i in range(30 if seed % 4 != 3 else 8): a = R.random() * 6.283; d = 2.6 * R.random() ** .7; rubble(math.cos(a) * d, math.sin(a) * d * .9, .07 + .26 * R.random() ** 2.2, 'scree' if R.random() < .8 else 'pale', -.03, .5)
        for i in range((1, 0, 2, 3)[seed % 4]): a = R.random() * 6.283; d = R.uniform(.4, 2.2); shrub(math.cos(a) * d, math.sin(a) * d, .05, R.uniform(.3, .55), 110)
    return build


ITEMS = {**{f'cliff{m}{"abc"[v]}': (cliff(m, v), FRAME) for m in range(1, 16) for v in range(3)}, **{f'boulder{"abcdefgh"[i]}': (boulders(i), BOULDER) for i in range(8)}, **{f'scree{"abcdefgh"[i]}': (scree(i), BOULDER) for i in range(8)}}


def flat(name, power):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission' if power else 'ShaderNodeHoldout'); t.links.new(e.outputs[0], o.inputs[0]); return m


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; want = args[1].split(',') if len(args) > 1 and args[1] else ['']; spp = int(args[2]) if len(args) > 2 else 28; os.makedirs(out, exist_ok=True)
    for name, (build, fr) in ITEMS.items():
        path = os.path.join(out, name + '.npy')
        if not any(w in name for w in want) or os.path.exists(path): continue
        w, h, ox, oy = fr; forge.FW, forge.FH, forge.PX, forge.ORIGIN, forge.SS = w * Q, h * Q, UNIT * Q, (ox * Q, oy * Q), 1
        reset(spp); base.stand(); frame(forge.FW, forge.FH, forge.ORIGIN, forge.PX); forge.scene.cycles.filter_width = 1.1; root = group(name); forge.ROOT = root; paints(); build(); root.rotation_euler = (0, 0, -math.pi / 4); bpy.context.view_layer.update(); crop()
        rock = (np.clip(rim(crisp(shrink(shot(), 1), .7), .35, (.05, .03, .02)), 0, 1) * 255 + .5).astype(np.uint8)
        if name.startswith('cliff'):
            white, hole = flat('white', 1), flat('hole2', 0)
            for o in forge.scene.objects:
                if o.type == 'MESH':
                    for s in o.material_slots: s.material = white if s.material and s.material.name.startswith('hole') else hole
            forge.scene.cycles.samples = 16; np.save(path[:-4] + '-top.npy', (np.clip(shrink(shot(), 1)[..., 3], 0, 1) * 255 + .5).astype(np.uint8))
        else: w2, h2 = 120, 100; np.save(path[:-4] + '-cast.npy', umbra(triangles(), (w2, h2), (46, 58), UNIT, .5))
        np.save(path, rock); print('DONE', name, flush=True)


if __name__ == '__main__': main()
