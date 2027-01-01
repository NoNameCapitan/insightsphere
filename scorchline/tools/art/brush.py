# Loose scenery that a battle knocks over: trees, poles, fences, drums, signs, sandbags. One frame each.
# blender -b -P tools/art/brush.py -- <rawdir> [name filter] [samples]
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge
from forge import *

W, H, PX2 = 330, 300, 30.0; OX, OY = 110, 250
R = random.Random(3)


def paints():
    coat('bark', '#5a4a3a', ('#3f342a', '#76624c'), 'blob', .3, rough=.95, wear=.1, dust=.3, bump=.9); coat('ash', '#8a8074', ('#5f564b',), 'blob', .3, rough=.95, wear=.1, dust=.2, bump=.9)
    coat('timber', '#75614a', ('#5b4a38',), 'blob', .25, rough=.95, wear=.25, chip='#a48d6b', bump=.5); plain('split', '#c49f68', .95, bump=.4)
    plain('leaf', '#557a2c', .75, spec=.25, grime=.2); plain('leaf2', '#76963a', .75, spec=.25, grime=.2); plain('leaf3', '#36592a', .8, spec=.2, grime=.2); plain('teal', '#3c7358', .75, spec=.25, grime=.2); plain('teal2', '#5f9468', .75, spec=.25, grime=.2); plain('teal3', '#2a5544', .8, spec=.2, grime=.2)
    plain('dry', '#8d7443', .9, spec=.1, grime=.2); plain('dry2', '#6c5a36', .9, spec=.1, grime=.2); plain('dry3', '#a88d55', .9, spec=.1, grime=.2)
    metal('steel', '#8c8a83', .4, .3); metal('rust', '#6d4a34', .7, .85); metal('dark', '#3b3b3a', .5, .12); plain('rubber', '#242220', .92, bump=.4); plain('glass', '#9fc4c9', .1, .1, spec=1)
    coat('red', '#84301c', ('#64291b',), 'blob', .5, wear=.7, chip='#5a3a28', dust=.45); coat('olive', '#5d6040', ('#4a4c33',), 'blob', .5, wear=.7, chip='#5a3a28', dust=.45); coat('white', '#d9d4c4', (), wear=.6, chip='#6d4a34', dust=.35)
    coat('yellow', '#cf9a26', (), wear=.6, chip='#5a3a28', dust=.4); coat('sack', '#8f7d57', ('#776846',), 'blob', .4, rough=.98, wear=.05, dust=.4, bump=.8); plain('soil', '#4a3d2c', 1, bump=.9); plain('char', '#1b1816', 1, bump=.8)


def rod(p, q, r, mat, r2=None, n=9): return cyl(p, q, r, mat, r2=r2, n=n, b=0)


def grow(p, d, l, r, depth, mat, tips, bend=.5):
    """One bough: a few crooked segments, then two or three thinner boughs."""
    for i in range(3):
        q = Vector([p[j] + d[j] * l / 3 for j in range(3)]); rod(p, q, r, mat, r2=r * .84); p = q; r *= .84
        d = (Vector(d) + Vector([R.uniform(-1, 1) * bend * .35 for _ in range(3)])).normalized()
    if depth <= 0: tips.append((Vector(p), Vector(d), r)); return
    for i in range(3 if depth > 1 else 2):
        a = R.random() * 6.283; side = Vector((math.cos(a), math.sin(a), .25)); grow(p, (Vector(d) * .8 + side * R.uniform(.45, .95)).normalized(), l * R.uniform(.55, .8), r * R.uniform(.55, .8), depth - 1, mat, tips, bend)


def leaves(c, r, n, mats, size=.115, flat=.75):
    """A clump of small tilted leaves, sorted into one mesh per paint."""
    for m in mats:
        v, f = [], []
        for i in range(n // len(mats)):
            a, b = R.random() * 6.283, R.uniform(-1, 1); k = r * R.random() ** .45; s = math.sqrt(1 - b * b); o = Vector((c[0] + math.cos(a) * s * k, c[1] + math.sin(a) * s * k, c[2] + b * k * flat))
            x = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.5, .5))).normalized() * size * R.uniform(.6, 1.3); y = x.cross(Vector((R.uniform(-1, 1), R.uniform(-1, 1), 1.4)).normalized()).normalized() * size * .6
            j = len(v); v += [tuple(o - x), tuple(o + y), tuple(o + x), tuple(o - y)]; f.append((j, j + 1, j + 2, j + 3))
        mesh(v, f, m, b=0)


def tree(seed, mat='bark', leaf=None, h=2.9, r=.2, depth=3, n=520):
    def build():
        R.seed(seed); tips = []; grow(Vector((0, 0, -.05)), Vector((.05, .02, 1)), h, r, depth, mat, tips)
        for i in range(5): a = i * 1.26 + .3; rod((0, 0, .28), (math.cos(a) * .55, math.sin(a) * .55, -.05), r * .7, mat, r2=.03)
        if leaf:
            for p, d, _ in tips: leaves(p + d * .1, R.uniform(.55, .95), n * 2 // max(1, len(tips) // 6), leaf)
        else:
            for p, d, q in tips: rod(p, p + d * R.uniform(.4, .8), q, mat, r2=.008)
    return build


def bush(seed, mats, r=.7):
    def build():
        R.seed(seed)
        for i in range(9): a = R.random() * 6.283; rod((0, 0, 0), (math.cos(a) * r * .9, math.sin(a) * r * .9, r * R.uniform(.6, 1.3)), .035, 'bark', r2=.01)
        for i in range(5): a = R.random() * 6.283; k = r * .5; leaves((math.cos(a) * k, math.sin(a) * k, r * R.uniform(.45, .85)), r * .62, 460, mats, .09)
    return build


def stump():
    R.seed(5); turned([(.36, 0), (.25, .18), (.21, .5)], 'bark', n=11, smooth=False); cyl((0, 0, .46), (0, 0, .53), .19, 'split', n=11, b=0)
    for i in range(6): a = i * 1.05; rod((0, 0, .2), (math.cos(a) * .7, math.sin(a) * .7, -.04), .13, 'bark', r2=.03); box(math.cos(a) * .1, math.sin(a) * .1, .5, .06, .05, R.uniform(.12, .42), 'split', 0, rot=(R.uniform(-9, 9), R.uniform(-9, 9), 30 * i), top=(.2, .3))


def pole(lamp=False):
    def build():
        rod((0, 0, -.05), (0, 0, 7.0), .13, 'timber', r2=.09, n=11); box(0, 0, 6.35, .14, 1.9, .15, 'timber', .02); box(0, 0, 5.75, .13, 1.4, .13, 'timber', .02)
        S(lambda s: rod((0, 0, 5.5), (0, s * .8, 6.35), .025, 'rust'))
        for y in (-.82, -.45, .45, .82): cyl((0, y, 6.5), (0, y, 6.72), .055, 'glass', n=10, b=.02)
        for y in (-.58, .58): cyl((0, y, 5.88), (0, y, 6.08), .05, 'glass', n=10, b=.02)
        cyl((.24, 0, 4.4), (.24, 0, 5.2), .23, 'steel', n=16, b=.04); box(.12, 0, 4.7, .2, .2, .12, 'rust'); turned([(.5, -.05), (.34, .08), (.14, .2)], 'soil', n=12, smooth=False)
        cable([(0, -.82, 6.66), (.3, -.9, 5.2), (.45, -1.0, 3.6)], .016)
    return build


def polestump():
    rod((0, 0, -.05), (0, 0, .75), .13, 'timber', r2=.125, n=11); turned([(.5, -.05), (.34, .08), (.14, .2)], 'soil', n=12, smooth=False)
    for i in range(7): a = i * .9; box(math.cos(a) * .06, math.sin(a) * .06, .7, .05, .045, R.uniform(.12, .5), 'split', 0, rot=(R.uniform(-10, 10), R.uniform(-10, 10), i * 40), top=(.2, .3))


def fence(along):
    def build():
        g = 3.0
        def P(u, z): return (u, 0, z) if along == 'x' else (0, u, z)
        for u in (-g / 2, 0, g / 2): rod(P(u, 0), P(u, 1.75), .05, 'steel'); rod(P(u, 1.7), P(u, 2.0) if along == 'z' else (P(u, 1.95)[0] + (.0 if along == 'x' else .16), P(u, 1.95)[1] + (.16 if along == 'x' else 0), 1.95), .035, 'steel')
        for z in (.12, 1.7): rod(P(-g / 2, z), P(g / 2, z), .03, 'steel')
        for i in range(-13, 13):
            for s in (1, -1):
                a = i * .24; u0, u1 = a, a + s * 1.55; z0, z1 = .14, 1.68
                if s < 0: u0, u1 = a + 1.55, a
                lo, hi = -g / 2, g / 2; t0 = 0; t1 = 1
                for k, (n, d) in enumerate((((lo - u0), (u1 - u0)), ((u0 - hi), (u0 - u1)))):
                    if d > 0: t0 = max(t0, n / d)
                    else: t1 = min(t1, n / d)
                if t0 < t1: rod(P(u0 + (u1 - u0) * t0, z0 + (z1 - z0) * t0), P(u0 + (u1 - u0) * t1, z0 + (z1 - z0) * t1), .011, 'steel', n=4)
        for k in (.06, .12): rod((P(-g / 2, 1.8)[0] + (k if along == 'y' else 0), P(-g / 2, 1.8)[1] + (k if along == 'x' else 0), 1.76 + k), (P(g / 2, 1.8)[0] + (k if along == 'y' else 0), P(g / 2, 1.8)[1] + (k if along == 'x' else 0), 1.76 + k), .012, 'rust', n=4)
    return build


def drum(x, y, mat, z=0, lie=None):
    if lie is not None:
        d = Vector((math.cos(lie), math.sin(lie), 0)) * .46; p, q = Vector((x, y, .31)) - d, Vector((x, y, .31)) + d
    else: p, q = Vector((x, y, z)), Vector((x, y, z + .92))
    cyl(p, q, .3, mat, n=22, b=.03); [cyl(p + (q - p) * k, p + (q - p) * (k + .035), .322, mat, n=22, b=.01) for k in (.02, .31, .64, .94)]
    if lie is None: cyl((x + .14, y, z + .92), (x + .14, y, z + .95), .05, 'dark', n=10, b=0)


def drums():
    for x, y, m in ((0, 0, 'red'), (.66, .08, 'red'), (.3, -.58, 'red'), (-.38, -.55, 'olive'), (-.62, .12, 'red')): drum(x, y, m)
    drum(.05, .02, 'red', .95); drum(.2, .78, 'olive', lie=.5); box(-.1, -.1, -.02, 2.0, 1.8, .1, 'timber', .02)


def drumsburnt():
    for x, y, a in ((.1, .1, .4), (-.6, -.3, 1.9), (.6, -.5, 2.8)): drum(x, y, 'char', lie=a)
    turned([(1.1, -.06), (.7, .03), (.01, .05)], 'char', n=14, smooth=False)


def sign():
    S(lambda s: rod((0, s * .5, 0), (0, s * .5, 1.9), .045, 'steel')); box(.05, 0, 1.05, .05, 1.5, .85, 'yellow', .02); box(.08, 0, 1.2, .03, 1.2, .12, 'dark', 0); box(.08, 0, 1.52, .03, .8, .12, 'dark', 0)


def sandbags():
    R.seed(4)
    for row, n in ((0, 6), (1, 5), (2, 3)):
        for i in range(n):
            a = (i - (n - 1) / 2) * .27; x, y = math.cos(a) * 1.7 - 1.45, math.sin(a) * 1.7
            ball(x, y, .13 + row * .2, .29, 'sack', (.62, 1.0, .42)).rotation_euler = (0, 0, a + R.uniform(-.1, .1))


def bagsflat():
    R.seed(8)
    for i in range(9): ball(R.uniform(-.9, .7), R.uniform(-1.2, 1.2), .08, .29, 'sack', (.7, 1.0, .26)).rotation_euler = (0, 0, R.uniform(0, 3))


def tyres():
    R.seed(9)
    for x, y, n in ((0, 0, 4), (.8, .1, 3), (.35, -.72, 2)):
        for k in range(n): turned([(.22, 0), (.38, .0), (.41, .06), (.41, .17), (.38, .23), (.22, .23)], 'rubber', at=(x + R.uniform(-.05, .05), y + R.uniform(-.05, .05), k * .24), n=20)


def gem_paint(name, deep, body, light, power):
    """Clouded mineral: dark inside, lit from the root, with sharp glossy facets."""
    n = forge.Net(name); fog = n.ramp(n.noise(2.6, 6), .5, .95); low = n.ramp(n.z(), .1, 1.5)
    col = n.mix(low, rgb(body), rgb(deep)); col = n.mix(fog, col, rgb(light)); n.link(col, n.b.inputs['Base Color'])
    n.b.inputs['Roughness'].default_value = .13; n.b.inputs['Specular IOR Level'].default_value = 1; n.b.inputs['Coat Weight'].default_value = .25; n.b.inputs['Coat Roughness'].default_value = .05
    n.link(n.mix(low, rgb(light), rgb(deep)), n.b.inputs['Emission Color']); n.b.inputs['Emission Strength'].default_value = power


def shard(at, lean, l, r, mat):
    """A six-sided prism with a chisel point, slightly thicker above the root."""
    p = Vector(at); d = Vector((lean[0], lean[1], 1)).normalized(); q = p + d * l * .72; cyl(p - d * .15, q, r * .82, mat, r2=r, n=6, b=.012, smooth=False)
    cyl(q, p + d * l + Vector((R.uniform(-.3, .3) * r, R.uniform(-.3, .3) * r, 0)), r, mat, r2=r * .1, n=6, b=.012, smooth=False)


def gems(seed, n, h, spread):
    def build():
        R.seed(seed); gem_paint('gem', '#04240f', '#0a5c22', '#2fc254', .16); gem_paint('gem2', '#021a0c', '#07431b', '#1f9c44', .08)
        for i in range(n):
            a = i * 2.4 + R.uniform(-.4, .4); k = spread * (i / n) ** .7; l = h * (1 - .62 * i / n) * R.uniform(.85, 1.12); shard((math.cos(a) * k, math.sin(a) * k, .02), (math.cos(a) * (.12 + k * .62), math.sin(a) * (.12 + k * .62)), l, l * R.uniform(.125, .17) + .035, 'gem' if i % 3 else 'gem2')
        for i in range(22): a = R.random() * 6.283; k = spread * R.uniform(.5, 1.45); g = R.uniform(.06, .17); box(math.cos(a) * k, math.sin(a) * k, g * .2, g * 1.6, g * 1.2, g, 'gem2' if i % 3 == 0 else 'soil', .015, rot=(R.uniform(-30, 30), R.uniform(-30, 30), R.uniform(0, 180)))
    return build


ITEMS = dict(gemA=gems(71, 11, 2.0, .78), gemB=gems(83, 9, 1.7, .85), gemC=gems(97, 13, 1.45, .95), gemD=gems(105, 7, 2.3, .6), treeA=tree(11, 'bark', ('leaf', 'leaf2', 'leaf3')), treeB=tree(24, 'bark', ('leaf2', 'leaf', 'leaf3'), h=2.5, r=.17), treeC=tree(31, 'ash', None, h=2.7, r=.19), treeD=tree(47, 'bark', None, h=2.3, r=.17), treeE=tree(52, 'bark', ('dry', 'dry2', 'dry3'), h=2.4, r=.17, n=260),
             treeF=tree(61, 'bark', ('leaf2', 'leaf', 'leaf3'), h=2.6, r=.18), treeG=tree(77, 'bark', ('leaf', 'leaf3', 'leaf2'), h=2.2, r=.17), bushD=bush(14, ('teal', 'teal2', 'teal3'), .6), bushA=bush(3, ('teal', 'teal2', 'leaf3')), bushB=bush(6, ('dry', 'dry2', 'dry3'), .6), bushC=bush(9, ('dry3', 'leaf2', 'dry'), .5), stump=stump, pole=pole(), polestump=polestump,
             fenceX=fence('x'), fenceY=fence('x'), drums=drums, drumsburnt=drumsburnt, sign=sign, sandbags=sandbags, sandbagsB=sandbags, bagsflat=bagsflat, tyres=tyres)
TURN = dict(pole=28, fenceX=40, fenceY=140, sign=50, sandbags=40, sandbagsB=220, drums=30)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; want = args[1] if len(args) > 1 else ''; spp = int(args[2]) if len(args) > 2 else 24; os.makedirs(out, exist_ok=True)
    forge.FW, forge.FH, forge.PX, forge.ORIGIN = W, H, PX2, (OX, OY)
    for name, build in ITEMS.items():
        if want not in name: continue
        px = PX2 * (1.9 if name.startswith('gem') else 1); forge.PX = px # minerals are drawn larger, so they get more pixels
        reset(spp); paints_root = group(name); paints(); forge.ROOT = paints_root; build(); frame(W, H, (OX, OY), px); atlas(paints_root, os.path.join(out, name + '.npy'), 360, [TURN.get(name, 0)]); np.save(os.path.join(out, name + '-cast.npy'), umbra(triangles(), (230, 150), (55, 105), px / 2)[None]); print('DONE', name, flush=True)


main()
