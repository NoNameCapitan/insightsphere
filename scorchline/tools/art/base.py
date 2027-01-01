# Buildings of the three armies: one frame each, plus turning heads, dishes, an open factory gate and wall joints.
#   blender -b -P tools/art/base.py -- <rawdir> [name filter] [samples]
# Axes: one cell is 4.277 units. The model stands 45 degrees to the camera, so +X is the wall on the lower right and -Y the wall on the lower left.
import sys, os, math, json, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge
from forge import *
from forge import box as B

Q = 3.0                                  # sheet pixels per game pixel
UNIT = 9.92                              # game pixels per unit, as for the vehicles
CELL = 42.426 / UNIT
FRAME = (240, 190, 120, 135)             # game window of one building: width, height, origin
SHADE = (330, 200, 110, 130)             # the same for its shadow
A = 'dawn'
R = random.Random(5)

LOOK = {
    'dawn': dict(wall='#c0a87c', tone='#a68e63', plate='#a8916a', trim='#4a4336', roof='#8c7f68', team='#f79a00', glass='#8fc4d6', lamp='#ffdf9a', eye='#ffb53a', chip='#6f5c3c'),
    'legion': dict(wall='#7d4436', tone='#63352b', plate='#4a4e57', trim='#25262a', roof='#3b3d42', team='#dc1219', glass='#d8743a', lamp='#ffc07a', eye='#ff3a1c', chip='#26201e'),
    'spectre': dict(wall='#a7b6c2', tone='#8ea1b0', plate='#7f95a6', trim='#2c3945', roof='#5d707f', team='#008fe0', glass='#5fd8f5', lamp='#c9f4ff', eye='#35d6ff', chip='#4b5a66'),
}


def masonry(name, base, tone, kind, chip):
    """Wall skin: poured panels (dawn), brick courses (legion) or riveted steel sheets (spectre). Courses follow both visible faces."""
    n = Net(name); geo = n.N.new('ShaderNodeSeparateXYZ'); n.L.new(n.p, geo.inputs[0]); x, y, z = geo.outputs; v = n.N.new('ShaderNodeCombineXYZ'); n.L.new(n.math('ADD', x, y), v.inputs[0]); n.L.new(z, v.inputs[1])
    b = n.N.new('ShaderNodeTexBrick'); n.L.new(v.outputs[0], b.inputs['Vector']); b.inputs['Scale'].default_value = 1
    w, h, m, off = dict(dawn=(1.9, 1.15, .035, .0), legion=(.52, .21, .026, .5), spectre=(1.3, 1.9, .028, .0))[kind]; b.offset = off; b.inputs['Brick Width'].default_value = w; b.inputs['Row Height'].default_value = h; b.inputs['Mortar Size'].default_value = m; b.inputs['Mortar Smooth'].default_value = .1
    b.inputs['Color1'].default_value = rgb(base); b.inputs['Color2'].default_value = rgb(tone); b.inputs['Mortar'].default_value = [c * (.30 if kind != 'legion' else .55) for c in rgb(tone)[:3]] + [1]; flat = n.ramp(n.up(), .6, .8); col = n.mix(flat, b.outputs[0], rgb(base))
    streak = n.math('MULTIPLY', n.ramp(n.noise(1.6, 5, (2.6, 2.6, .22)), .52, .74), .34); col = n.mix(streak, col, rgb('#1d1a14')); low = n.math('MULTIPLY', n.ramp(z, 1.3, .1), .34); col = n.mix(low, col, rgb('#4b4030'))
    col = n.mix(n.math('MULTIPLY', n.ao(.5), 1.1, True), col, rgb('#08080a')); e = n.edge(.05); col = n.mix(n.math('MULTIPLY', e, .36, True), col, rgb('#efe9da')); col = n.mix(n.math('MULTIPLY', n.math('MULTIPLY', e, n.ramp(n.noise(4, 5), .5, .62)), .6, True), col, rgb(chip))
    n.link(col, n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value = .82 if kind != 'spectre' else .42; n.b.inputs['Metallic'].default_value = .25 if kind == 'spectre' else 0


def hazard(name, a, b):
    n = Net(name); geo = n.N.new('ShaderNodeSeparateXYZ'); n.L.new(n.p, geo.inputs[0]); x, y, z = geo.outputs; s = n.math('ADD', n.math('ADD', x, y), z); k = n.math('PINGPONG', s, .30); col = n.mix(n.ramp(k, .145, .155), rgb(a), rgb(b)); col = n.mix(n.math('MULTIPLY', n.ramp(n.noise(5, 5), .52, .68), .6), col, rgb('#4f4a40')); n.link(col, n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value = .7


def paint(army):
    global A; A = army; c = LOOK[army]; metal_ = .2 if army != 'dawn' else 0
    masonry('wall', c['wall'], c['tone'], army, c['chip'])
    coat('plate', c['plate'], rough=.45, metal=metal_, wear=.7, chip=c['chip'], grime=.4, dust=.1); coat('trim', c['trim'], rough=.5, wear=.6, chip='#8d8779', grime=.25, dust=.1); coat('roof', c['roof'], rough=.85, wear=.35, chip='#2a2824', grime=.5, dust=0)
    coat('team', c['team'], rough=.34, wear=.45, grime=.22, dust=.03, vary=.04, edge='#fff0e0'); coat('slab', '#a39d8e' if army != 'legion' else '#8a867c', rough=.95, wear=.3, chip='#5d594f', grime=.45, dust=.3, vary=.02)
    hazard('hazard', '#e0a21c', '#1b1b1a'); plain('void', '#030303', 1, spec=0, grime=0); plain('deep', '#15161a', .9); metal('dark', '#3a3b3e', .42, .08, dust=.06); metal('steel', '#a9abb0', .32, .08, dust=.06); metal('rust', '#7b5a42', .55, .4, dust=.1); metal('brass', '#a8813f', .4, .1, dust=.08); metal('pipe', '#8d8f93' if army != 'dawn' else '#9a8c6d', .4, .18, dust=.1)
    plain('glass', c['glass'], .08, .2, grime=.1, spec=1); plain('rubber', '#1c1b1b', .85); plain('canvas', '#7d7650' if army == 'dawn' else '#4a4542' if army == 'legion' else '#5a6a72', .95, bump=.4); plain('sack', '#a08d62', .98, bump=.6); plain('wood', '#8a6236', .8); plain('white', '#d9d6cc', .6)
    glow('lamp', c['lamp'], 2.0); glow('window', dict(dawn='#ffc861', legion='#ff9a3c', spectre='#8fe2ff')[army], .95); glow('eye', c['eye'], 3.6); glow('hot', '#ff7a2a', 3.6); glow('ore', '#1f8f2c', .22); glow('arc', '#5fd0ff' if army != 'legion' else '#ff5a2a', 1.25); MATS['hull'] = MATS['hull2'] = MATS['plate']; MATS['track'] = MATS['dark']


# ---------------------------------------------------------------- parts
def ring(x, y, z, lx, ly, t, h, mat, b=.03):
    for s in (1, -1): B(x + s * (lx - t) / 2, y, z, t, ly, h, mat, b); B(x, y + s * (ly - t) / 2, z, lx - t * 2, t, h, mat, b)


def pad(n, m=None, mat='slab'):
    """Concrete apron with a painted border and drain joints."""
    lx, ly = n * CELL - .35, (m or n) * CELL - .35; B(0, 0, 0, lx, ly, .22, mat, .06); ring(0, 0, .215, lx - .28, ly - .28, .10, .018, 'team', 0)
    k = max(2, int(lx / 2.1))
    for i in range(1, k): B(-lx / 2 + lx * i / k, 0, .216, .035, ly - .2, .01, 'deep', 0); B(0, -ly / 2 + ly * i / k, .216, lx - .2, .035, .01, 'deep', 0)
    for sx in (1, -1):
        for sy in (1, -1): B(sx * (lx / 2 - .33), sy * (ly / 2 - .33), .2, .42, .42, .16, 'trim', .03); B(sx * (lx / 2 - .33), sy * (ly / 2 - .33), .36, .16, .16, .1, 'lamp', .02)


def body(x, y, z, lx, ly, h, mat='wall', lid=True):
    """The main volume in the manner of each army. Returns the height of its roof deck."""
    if A == 'dawn':
        t = (1 - .5 / lx, 1 - .5 / ly); B(x, y, z, lx, ly, h, mat, .06, top=t); B(x, y, z, lx + .24, ly + .24, .34, 'trim', .05, top=(.97, .97))
        for s in (1, -1):
            for q in (1, -1): B(x + s * (lx / 2 - .28), y + q * (ly / 2 - .28), z, .78, .78, h * .96, 'plate', .05, top=(.74, .74), shift=(-s * .18, -q * .18))
        w, d = lx * t[0], ly * t[1]; ring(x, y, z + h - .05, w + .22, d + .22, .26, .36, 'trim')
    elif A == 'legion':
        B(x, y, z, lx, ly, h, mat, .03); B(x, y, z, lx + .22, ly + .22, .42, 'trim', .04)
        for i in range(max(2, round(lx / 1.7)) + 1): u = -lx / 2 + lx * i / max(2, round(lx / 1.7)); B(x + u, y - ly / 2 - .05, z, .26, .2, h + .1, 'plate', .03)
        for i in range(max(2, round(ly / 1.7)) + 1): u = -ly / 2 + ly * i / max(2, round(ly / 1.7)); B(x + lx / 2 + .05, y + u, z, .2, .26, h + .1, 'plate', .03)
        w, d = lx, ly; ring(x, y, z + h - .1, w + .34, d + .34, .34, .30, 'plate'); ring(x, y, z + h + .18, w + .18, d + .18, .24, .22, 'trim')
    else:
        c = .55; out = lambda e: [(x + lx / 2 + e, y - ly / 2 + c), (x + lx / 2 + e, y + ly / 2 - c), (x + lx / 2 - c, y + ly / 2 + e), (x - lx / 2 + c, y + ly / 2 + e), (x - lx / 2 - e, y + ly / 2 - c), (x - lx / 2 - e, y - ly / 2 + c), (x - lx / 2 + c, y - ly / 2 - e), (x + lx / 2 - c, y - ly / 2 - e)]
        plan(out(0), z, z + h, mat, .05); plan(out(.12), z, z + .30, 'trim', .04); plan(out(.10), z + h - .30, z + h + .06, 'plate', .04); plan(out(.03), z + h * .62, z + h * .62 + .10, 'eye', 0); w, d = lx, ly
    if h > 1.7:
        for k, u in enumerate((-.36, .30)):
            px, py = x + lx * u, y + ly * u; o = .09 if A == 'legion' else .07; cyl((px, y - ly / 2 - o, z), (px, y - ly / 2 - o + (.2 if A == 'dawn' else 0), z + h), .07, 'pipe', n=8, b=0); cyl((x + lx / 2 + o, py, z), (x + lx / 2 + o - (.2 if A == 'dawn' else 0), py, z + h), .07, 'pipe', n=8, b=0)
        B(x + lx * .44, y - ly / 2 - .1, z + h * .66, .5, .26, .36, 'plate', .03); B(x + lx / 2 + .1, y - ly * .44, z + h * .5, .26, .5, .5, 'plate', .03); B(x - lx * .46, y - ly / 2 - .07, z + h * .30, .36, .16, .55, 'trim', .02); B(x + lx / 2 + .07, y + ly * .46, z + h * .28, .16, .36, .55, 'trim', .02)
    if lid: B(x, y, z + h - .02, w - .5 if A != 'spectre' else w - 1.0, d - .5 if A != 'spectre' else d - 1.0, .13, 'roof', .02)
    return z + h + .10


def panels(x, y, z, lx, ly, nx=2, ny=1, gap=.16, h=.10, mat='team'):
    """Army colour on a roof: raised plates with seams between them."""
    w, d = lx / nx, ly / ny
    for i in range(nx):
        for j in range(ny):
            a, b = x - lx / 2 + w * (i + .5), y - ly / 2 + d * (j + .5); B(a, b, z, w - gap * .35, d - gap * .35, h * .45, 'trim', .02); B(a, b, z, w - gap, d - gap, h, mat, .04)
            if w > 1.5 and d > 1.5:
                if (i + j) % 2: B(a + w * .18, b - d * .16, z + h, .62, .5, .24, 'plate', .03); B(a + w * .18, b - d * .16, z + h + .24, .46, .34, .03, 'deep', 0)
                else: B(a - w * .2, b + d * .2, z + h - .01, .5, .5, .05, 'trim', .02); cyl((a + w * .2, b - d * .22, z + h), (a + w * .2, b - d * .22, z + h + .34), .10, 'steel', n=10, b=.02)
                B(a, b, z + h - .005, w - gap * 3, .05, .02, 'trim', 0); bolts([(a + p * (w / 2 - gap), b + q * (d / 2 - gap), z + h) for p in (1, -1) for q in (1, -1)], .035)


def shield(x, y, z, lx, ly, h, face, mat='team'):
    """A slab of army colour hung on a visible wall, bolted at the corners."""
    if face == 'x': B(x, y, z, .12, ly, h, mat, .04); pts = [(x + .07, y + a * (ly / 2 - .14), z + b) for a in (1, -1) for b in (.14, h - .14)]; bolts(pts, .035, 'steel', (1, 0, 0))
    else: B(x, y, z, lx, .12, h, mat, .04); pts = [(x + a * (lx / 2 - .14), y - .07, z + b) for a in (1, -1) for b in (.14, h - .14)]; bolts(pts, .035, 'steel', (0, -1, 0))


def panes(x, y, z, span, face, n=5, h=.42, lit='window', w=.62):
    """A row of windows in a dark frame, some of them lit."""
    step = span / n
    if face == 'x': B(x, y, z - .07, .10, span, h + .14, 'trim', .02)
    else: B(x, y, z - .07, span, .10, h + .14, 'trim', .02)
    for i in range(n):
        u = -span / 2 + step * (i + .5); m = lit if (i * 7 + int(z * 3)) % 3 else 'glass'
        if face == 'x': B(x + .05, y + u, z, .05, step * w, h, m, .01)
        else: B(x + u, y - .05, z, step * w, .05, h, m, .01)


def gate(x, y, z, w, h, face, opened=False, stripes=True):
    """Roller door in a heavy frame. Opened: only the dark bay is left."""
    def P(u, d, zz, lu, ld, lz, m, b=.03): B(x + d, y + u, zz, ld, lu, lz, m, b) if face == 'x' else B(x + u, y - d, zz, lu, ld, lz, m, b)
    P(0, .0, z, w + .5, .24, h + .34, 'trim'); P(0, .06, z, w, .24, h, 'void', 0)
    for s in (1, -1): P(s * (w / 2 + .17), .16, z, .22, .22, h + .16, 'hazard' if stripes else 'plate')
    P(0, .2, z + h + .06, w + .7, .34, .30, 'plate'); P(0, .30, z + h + .12, w * .5, .2, .12, 'lamp', .02)
    if not opened:
        k = max(4, round(h / .28))
        for i in range(k): P(0, .17, z + h * i / k, w - .06, .07, h / k - .035, 'steel' if A != 'legion' else 'plate', .02)
        P(0, .22, z + h * .44, w * .62, .05, h * .2, 'team', .02)


def stack(x, y, z, h, r, mat=None, bands=2, mouth='void'):
    """Chimney with a flare, rings of army colour and a dark throat. Returns the top."""
    mat = mat or ('wall' if A != 'spectre' else 'plate'); t = .78; turned([(r * 1.35, 0), (r * 1.3, .35), (r * 1.06, .5), (r * t, h - .3), (r * t * 1.16, h - .24), (r * t * 1.16, h), (r * t * .8, h), (r * t * .78, h - .5)], mat, (x, y, z), n=24)
    cyl((x, y, z + h - .22), (x, y, z + h - .12), r * t * .8, mouth, n=20, b=0)
    for i in range(bands): a = h * (.90 - i * .15); k = r * (1.06 + (t - 1.06) * (a / h)); cyl((x, y, z + a - .34), (x, y, z + a), k * 1.07, 'team', r2=k * 1.05, n=24, b=.02)
    for i in range(3): a = h * (.2 + i * .2); k = r * (1.06 + (t - 1.06) * (a / h)); cyl((x, y, z + a), (x, y, z + a + .09), k * 1.07, 'trim', n=24, b=.01)
    ladder(x + r * .62, y - r * .62, z + .5, h - 1.1); return z + h


def ladder(x, y, z, h):
    for s in (1, -1): cyl((x + s * .1, y + s * .1, z), (x + s * .1, y + s * .1, z + h), .022, 'dark', n=5, b=0)
    for i in range(int(h / .26)): cyl((x - .1, y - .1, z + .1 + i * .26), (x + .1, y + .1, z + .1 + i * .26), .016, 'dark', n=4, b=0)


def vat(x, y, z, r, h, band=True, cap='dome'):
    """Storage tank: welded rings, a domed lid with a hatch and a rail."""
    m = dict(dawn='plate', legion='plate', spectre='wall')[A]; cyl((x, y, z), (x, y, z + .25), r * 1.06, 'trim', n=36, b=.03); cyl((x, y, z + .2), (x, y, z + h), r, m, n=40, b=.03)
    for i in range(1, 4): cyl((x, y, z + h * i / 4), (x, y, z + h * i / 4 + .07), r * 1.015, 'trim', n=40, b=.01)
    if band: cyl((x, y, z + h * .54), (x, y, z + h * .80), r * 1.022, 'team', n=40, b=.02)
    if cap == 'dome': turned([(r, 0), (r * .96, r * .16), (r * .72, r * .34), (r * .34, r * .44), (.001, r * .47)], m, (x, y, z + h), n=36); cyl((x, y, z + h + r * .40), (x, y, z + h + r * .62), r * .2, 'trim', n=16, b=.03); [cyl((x + math.cos(a) * r * .9, y + math.sin(a) * r * .9, z + h), (x + math.cos(a) * r * .9, y + math.sin(a) * r * .9, z + h + .55), .024, 'steel', n=5, b=0) for a in [i * .5236 for i in range(12)]]; tube([(x + math.cos(i * .2618) * r * .9, y + math.sin(i * .2618) * r * .9, z + h + .55) for i in range(25)], .024, 'steel')
    ladder(x + r * .74, y - r * .74, z + .2, h); return z + h


def rail(pts, h=.5):
    for (ax, ay, az), (bx, by, bz) in zip(pts, pts[1:]):
        k = max(1, round(math.hypot(bx - ax, by - ay) / .8)); [cyl((ax + (bx - ax) * i / k, ay + (by - ay) * i / k, az), (ax + (bx - ax) * i / k, ay + (by - ay) * i / k, az + h), .022, 'steel', n=5, b=0) for i in range(k + 1)]
        for q in (.5, 1): cyl((ax, ay, az + h * q), (bx, by, bz + h * q), .02, 'steel', n=5, b=0)


def lattice(x, y, z, h, w, t=.55, mat='dark', r=.05):
    """Square mast of angle iron that narrows upward."""
    k = max(2, round(h / (w * 1.1))); lv = [(z + h * i / k, w / 2 * (1 + (t - 1) * i / k)) for i in range(k + 1)]; C = [(1, 1), (1, -1), (-1, -1), (-1, 1)]
    for (a, p), (b, q) in zip(lv, lv[1:]):
        for i in range(4): c, d = C[i], C[(i + 1) % 4]; cyl((x + c[0] * p, y + c[1] * p, a), (x + c[0] * q, y + c[1] * q, b), r, mat, n=5, b=0); cyl((x + c[0] * p, y + c[1] * p, a), (x + d[0] * q, y + d[1] * q, b), r * .6, mat, n=4, b=0); cyl((x + c[0] * q, y + c[1] * q, b), (x + d[0] * q, y + d[1] * q, b), r * .6, mat, n=4, b=0)


def units_ac(x, y, z, n=2, along='x'):
    for i in range(n): u = i * 1.05; xx, yy = (x + u, y) if along == 'x' else (x, y + u); B(xx, yy, z, .84, .84, .5, 'plate', .04); fan(xx, yy, z + .5, .30, 'trim')


def crates(x, y, z, seed=3):
    R.seed(seed)
    for i in range(5): a, b = R.uniform(-.8, .8), R.uniform(-.6, .6); s = R.uniform(.42, .68); B(x + a, y + b, z, s, s, s * .8, ('wood', 'plate', 'canvas')[i % 3], .03, rot=(0, 0, R.uniform(-14, 14)))
    cyl((x + 1.0, y - .2, z), (x + 1.0, y - .2, z + .72), .23, 'team', n=16, b=.03); cyl((x + 1.0, y + .34, z), (x + 1.0, y + .34, z + .72), .23, 'rust', n=16, b=.03)


def emblem(x, y, z, r, face):
    """The sign of the army on a round plate."""
    d = Vector((1, 0, 0)) if face == 'x' else Vector((0, -1, 0)) if face == 'y' else Vector((0, 0, 1)); u = Vector((0, 1, 0)) if face == 'x' else Vector((1, 0, 0)); v = d.cross(u) * (1 if face == 'z' else -1); v = Vector((0, 0, 1)) if face != 'z' else Vector((0, 1, 0)); o = Vector((x, y, z)); cyl(o, o + d * .12, r, 'trim', n=32, b=.02); cyl(o + d * .1, o + d * .16, r * .86, 'white' if A != 'legion' else 'team', n=32, b=.01)
    def poly(pts, m): mesh([tuple(o + d * .165 + u * a * r + v * b * r) for a, b in pts] + [tuple(o + d * .21 + u * a * r + v * b * r) for a, b in pts], [tuple(range(len(pts))), tuple(reversed(range(len(pts), 2 * len(pts))))] + [(i, (i + 1) % len(pts), (i + 1) % len(pts) + len(pts), i + len(pts)) for i in range(len(pts))], m, b=0)
    if A == 'dawn': cyl(o + d * .15, o + d * .2, r * .34, 'team', n=24, b=0); [poly([(math.cos(a - .14) * .44, math.sin(a - .14) * .44), (math.cos(a + .14) * .44, math.sin(a + .14) * .44), (math.cos(a) * .76, math.sin(a) * .76)], 'team') for a in [i * .7854 for i in range(8)]]
    elif A == 'legion': [poly([(u - .13, -.52), (u + .13, -.52), (u + .13, t), (u, t + .20), (u - .13, t)], 'white') for u, t in ((-.42, .12), (0, .46), (.42, .12))]  # three furnace spikes
    else: poly([(-.66, -.1), (-.1, .62), (.1, .62), (-.34, -.1)], 'team'); poly([(.66, .1), (.1, -.62), (-.1, -.62), (.34, .1)], 'team')


def pennant(x, y, z, h=3.0):
    cyl((x, y, z), (x, y, z + h), .045, 'steel', n=7, b=0); ball(x, y, z + h, .08, 'brass'); v, f = [], []
    for i in range(9): u = i / 8; w = math.sin(u * 5.2) * .16 * u; v += [(x + u * 1.5, y + w, z + h - .12 - u * .12), (x + u * 1.5, y + w, z + h - 1.0 - u * .05)]
    for i in range(8): f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    mesh(v, f, 'team', b=0)


def crown(x, y, z, lx, ly, seed=1):
    """What sits on a roof: army plates, machines, skylights."""
    if A == 'dawn': panels(x, y, z, lx - .7, ly - .7, max(1, round(lx / 2.6)), max(1, round(ly / 2.6)), .22, .10)
    elif A == 'legion':
        k = max(1, round(lx / 2.4)); w = lx / k
        for i in range(k):
            u = x - lx / 2 + w * i; slab([(u + .12, z), (u + w - .12, z), (u + w - .16, z + .16), (u + .30, z + .95), (u + .12, z + .95)], ly - .5, 'team', .03, y); m = max(3, round(ly / .9)); tilt = math.degrees(math.atan2(.79, w - .46)); cx = u + .30 + (w - .46) / 2
            for j in range(m + 1): B(cx, y - (ly - .7) / 2 + (ly - .7) * j / m, z + .56, (w - .5) / math.cos(math.radians(tilt)), .07, .07, 'trim', .01, rot=(0, tilt, 0))
            B(cx - w * .08, y - ly * .18, z + .60, .62, .9, .08, 'trim', .02, rot=(0, tilt, 0)); B(cx - w * .08, y - ly * .18, z + .64, .48, .74, .08, 'window', .01, rot=(0, tilt, 0)); B(cx + w * .1, y + ly * .24, z + .44, .5, .6, .30, 'plate', .04); fan(cx + w * .1, y + ly * .24, z + .74, .2, 'trim')
    else: panels(x, y, z, lx - 1.2, ly - 1.2, max(1, round(lx / 2.8)), max(1, round(ly / 2.8)), .2, .14)


def dish(r, mat='plate'):
    """A radar mirror that looks along +x from the origin."""
    with within((0, 0, 0), (0, 72, 0)):
        turned([(.001, 0), (r * .4, r * .05), (r * .75, r * .19), (r, r * .37), (r * 1.03, r * .37), (r * .75, r * .12), (.001, -.08)], mat, n=40)
        turned([(r * .96, r * .345), (r * 1.05, r * .345), (r * 1.05, r * .41), (r * .96, r * .41)], 'team', n=40); [cyl((math.cos(a) * r * .62, math.sin(a) * r * .62, r * .13), (0, 0, r * .86), .035, 'dark', n=6, b=0) for a in (0, 2.09, 4.19)]
        cyl((0, 0, r * .74), (0, 0, r * .98), .15, 'trim', n=14, b=.02); ball(0, 0, r * 1.0, .1, 'eye')
        for i in range(8): a = i * .7854; cyl((math.cos(a) * r * .12, math.sin(a) * r * .12, r * .03), (math.cos(a) * r * .95, math.sin(a) * r * .95, r * .345), .025, 'trim', n=4, b=0)


# ---------------------------------------------------------------- buildings
def hq():
    pad(3); z = body(.5, .5, .2, 8.6, 8.4, 2.7); crown(1.9, 2.4, z, 5.2, 4.0)
    z2 = body(-1.2, 1.2, z - .1, 4.6, 5.4, 2.0); panes(1.13, 1.2, z + .75, 4.2, 'x', 6); panes(-1.2, -1.53, z + .75, 3.6, 'y', 5); crown(-1.2, 1.2, z2, 3.8, 4.6)
    zt = body(-2.2, 2.6, z2 - .1, 2.5, 2.5, 1.9); panes(-.92, 2.6, z2 + .9, 2.1, 'x', 4, .5); panes(-2.2, 1.32, z2 + .9, 2.1, 'y', 4, .5); panels(-2.2, 2.6, zt, 1.9, 1.9, 1, 1)
    lattice(-2.2, 2.6, zt, 2.6, .8); [cyl((-2.2, 2.6, zt + 1.0 + i * .6), (-2.2 + .9 - i * .2, 2.6, zt + 1.2 + i * .6), .03, 'steel', n=5, b=0) for i in range(3)]; ball(-2.2, 2.6, zt + 2.7, .13, 'eye')
    gate(2.2, -3.72, .2, 2.5, 1.7, 'y'); gate(4.82, -1.2, .2, 2.2, 1.7, 'x'); shield(4.86, 2.4, .9, 0, 2.6, 1.5, 'x'); shield(-1.7, -3.78, .9, 2.8, 0, 1.5, 'y'); emblem(4.92, 2.4, 1.65, .62, 'x'); emblem(-1.7, -3.84, 1.65, .62, 'y')
    units_ac(3.0, -1.6, z, 2); units_ac(3.9, 3.2, z, 1); pipe([(4.2, -2.9, z), (4.2, -2.9, z + .7), (4.9, -2.9, z + .7), (4.9, -2.9, .3)], .13, 'pipe'); pipe([(4.5, -2.5, z), (4.5, -2.5, z + .5), (5.05, -2.5, z + .5), (5.05, -2.5, .3)], .10, 'pipe')
    pennant(4.3, 4.1, z, 2.6); crates(-4.6, -4.7, .22, 4); rail([(-3.2, -3.4, z), (4.2, -3.4, z)]); aerial(-3.9, 4.1, z, 3.2, -.2)
    if A == 'legion': stack(3.6, 4.6, .2, 7.0, .55, 'wall', 2, 'hot')
    if A == 'spectre': cyl((2.0, 2.4, z + .1), (2.0, 2.4, z + .4), 1.25, 'trim', n=32, b=.04); ball(2.0, 2.4, z + .35, 1.1, 'glass', (1, 1, .62))
    if A == 'dawn': [ball(-4.5 + .55 * i, -5.3, .42 + .26 * (i % 2 == 0) * 0, .30, 'sack', (1, .6, .45)) for i in range(5)]


def power():
    pad(2)
    if A == 'spectre':
        z = body(0, .6, .2, 6.6, 5.0, 1.5); panels(-2.2, .6, z, 1.4, 3.6, 1, 2); panels(2.2, .6, z, 1.4, 3.6, 1, 2)
        turned([(1.75, 0), (1.9, .2), (1.55, .5), (1.5, .9), (1.72, 1.1), (1.72, 1.35), (1.2, 1.4)], 'plate', (0, .6, z), n=36); ball(0, .6, z + 2.2, 1.35, 'arc')
        for i in range(6): a = i * 1.0472 + .5; tube([(math.cos(a) * 1.7, .6 + math.sin(a) * 1.7, z + 1.1), (math.cos(a) * 1.85, .6 + math.sin(a) * 1.85, z + 2.2), (math.cos(a) * 1.2, .6 + math.sin(a) * 1.2, z + 3.3), (0, .6, z + 3.75)], .12, 'team', 8)
        cyl((0, .6, z + 3.5), (0, .6, z + 3.95), .42, 'trim', n=20, b=.03); ball(0, .6, z + 4.05, .2, 'eye')
        for s in (-1, 1): vat(s * 2.2, -2.9, .2, .72, 1.7)
        gate(0, -1.95, .2, 1.8, 1.1, 'y')
    else:
        z = body(.5, 1.3, .2, 6.2, 3.8, 2.1); crown(1.0, 1.3, z, 4.6, 3.2); panes(3.66, 1.3, .95, 2.8, 'x', 4); gate(-.9, -.68, .2, 1.5, 1.3, 'y'); shield(2.0, -.66, .75, 1.9, 0, 1.1, 'y'); emblem(2.0, -.72, 1.3, .44, 'y')
        for i, x in enumerate((-2.55, -.35)):
            if A == 'dawn': stack(x, 2.6, .2, 6.2 - i * .5, .62)
            else: stack(x, 2.7, .2, 7.2 - i * .7, .66, 'wall', 2, 'hot')
        for i in range(2):
            x = -2.0 + i * 2.5; cyl((x, -2.5, .2), (x, -2.5, .5), 1.05, 'trim', n=28, b=.03); cyl((x, -2.5, .45), (x, -2.5, 1.55), .92, 'plate', n=32, b=.04); cyl((x, -2.5, .9), (x, -2.5, 1.25), .945, 'team', n=32, b=.01); ball(x, -2.5, 1.5, .86, 'glass' if A == 'dawn' else 'plate', (1, 1, .5)); cyl((x, -2.5, 1.86), (x, -2.5, 2.02), .34, 'hot' if A == 'legion' else 'trim', n=18, b=.02); pipe([(x, -1.7, 1.2), (x, -1.1, 1.2), (x, -.6, 1.2)], .15, 'pipe', False)
        for i in range(3): x = 2.35 + i * .0; y = -3.2 + i * .85; B(3.0, y, .2, 1.1, .62, 1.0, 'plate', .04); [cyl((2.72 + k * .28, y, 1.2), (2.72 + k * .28, y, 1.65), .07, 'brass', n=8, b=.01) for k in range(3)]
        tube([(3.0, -3.2, 1.7), (3.0, -2.35, 1.75), (3.0, -1.5, 1.7), (3.0, -.6, 2.0)], .025, 'dark', 5)


def refinery():
    pad(3); z = body(-1.2, 2.6, .2, 6.0, 5.2, 2.5); crown(-1.2, 2.6, z, 5.0, 4.4); panes(-2.9, -.05, 1.3, 2.0, 'y', 3); gate(.4, -.02, .2, 1.9, 1.5, 'y')
    for i, (x, y) in enumerate(((3.9, 4.0), (3.9, 1.0))): vat(x, y, .2, 1.38, 3.9 - i * .5)
    vat(-4.3, -1.6, .2, 1.15, 2.6)
    stack(-3.2, 4.4, .2, 8.2, .52, None, 2, 'hot' if A == 'legion' else 'void'); stack(-1.4, 4.6, .2, 7.0, .46, None, 2, 'hot' if A == 'legion' else 'void')
    # Unloading bay: a striped apron, a hopper full of crystal and a conveyor to the hall.
    B(2.4, -3.4, .22, 5.6, 4.0, .05, 'deep', 0); ring(2.4, -3.4, .27, 5.6, 4.0, .28, .03, 'hazard', 0); B(-2.6, -3.9, .2, 2.5, 2.1, 1.15, 'plate', .05, top=(1.1, 1.1)); B(-2.6, -3.9, 1.1, 2.3, 1.9, .30, 'void', 0)
    R.seed(6); [B(-2.6 + R.uniform(-.85, .85), -3.9 + R.uniform(-.65, .65), 1.2, .34, .3, R.uniform(.3, .62), 'ore', .03, rot=(R.uniform(-25, 25), R.uniform(-25, 25), R.uniform(0, 90)), top=(.5, .5)) for _ in range(22)]; shield(-2.6, -4.98, .42, 2.0, 0, .62, 'y')
    with within((-2.2, -2.9, 1.5), (0, 0, 64)): B(1.5, 0, 0, 3.6, .7, .22, 'trim', .03, rot=(0, -16, 0)); B(1.5, 0, .2, 3.4, .5, .05, 'rubber', 0, rot=(0, -16, 0))
    pipe([(3.9, 2.4, 2.6), (3.2, 2.4, 2.9), (1.8, 2.4, 2.9)], .2, 'pipe', False); pipe([(3.9, -.3, .8), (3.9, -.9, .8), (1.9, -.9, .8), (1.9, -.2, .8)], .16, 'pipe', False); pipe([(3.0, 4.0, 3.2), (1.9, 4.0, 3.5), (1.5, 4.0, 2.8)], .17, 'brass', False); pipe([(-4.3, -.5, 1.8), (-4.3, .2, 1.8), (-3.6, .6, 1.8)], .17, 'pipe', False)
    rail([(-4.0, .2, z), (1.6, .2, z), (1.6, 4.9, z)]); units_ac(.6, 4.3, z + .1, 1); pennant(1.3, .5, z, 2.0)


def barracks():
    pad(2); z = body(.2, .9, .2, 6.9, 4.6, 2.0)
    if A == 'dawn': crown(.2, .9, z, 6.4, 4.2); [B(-3.0 + i * 1.3, -2.1, 1.75, 1.15, 1.25, .07, 'canvas', .02, rot=(14, 0, 0)) for i in range(2)]
    elif A == 'legion': slab([(-2.4, z), (2.4, z), (0, z + 1.5)], 7.2, 'team', .04)
    else: crown(.2, .9, z, 6.4, 4.2); ball(-1.6, .9, z + .1, 1.0, 'glass', (1, 1, .5))
    gate(1.7, -1.43, .2, 1.7, 1.45, 'y'); panes(-1.5, -1.42, 1.05, 2.7, 'y', 4); panes(3.68, .9, 1.05, 3.4, 'x', 5)
    B(1.7, -2.5, .2, 2.0, 1.1, .12, 'trim', .03); B(1.7, -3.4, .2, 1.5, .9, .05, 'deep', 0); pennant(3.4, -3.4, .2, 3.9)
    R.seed(4)
    for row in range(3):
        for i in range(6 - row): ball(-3.3 + i * .56 + row * .28, -3.45, .34 + row * .24, .31, 'sack', (.98, .62, .45))
    lattice(-3.0, 2.3, z - .2, 2.0, .9, .8); B(-3.0, 2.3, z + 1.8, 1.5, 1.5, .12, 'trim', .02); ring(-3.0, 2.3, z + 1.9, 1.5, 1.5, .08, .45, 'plate'); S(lambda s: cyl((-3.0 + s * .6, 2.3 - .6, z + 1.9), (-3.0 + s * .6, 2.3 - .6, z + 2.9), .04, 'dark', n=5, b=0)); B(-3.0, 2.3, z + 2.9, 1.8, 1.8, .14, 'team', .03, top=(.5, .5)); crates(3.0, -2.2, .22, 8); units_ac(2.6, 2.3, z, 1)


def factory(opened=False):
    pad(3); z = body(.2, 1.6, .2, 10.2, 7.2, 3.3); crown(.2, 1.9, z, 9.6, 5.6)
    gate(-1.5, -2.06, .2, 4.7, 2.7, 'y', opened); shield(3.3, -2.05, .8, 2.3, 0, 1.8, 'y'); emblem(3.3, -2.11, 1.7, .68, 'y'); panes(5.37, 1.6, 2.2, 5.8, 'x', 8); gate(5.34, 3.4, .2, 1.7, 1.3, 'x', False, False); shield(5.38, -.2, .5, 0, 2.6, 1.2, 'x')
    B(-1.5, -3.9, .22, 4.9, 3.2, .05, 'deep', 0); S(lambda s: B(-1.5 + s * 2.3, -3.9, .26, .28, 3.2, .03, 'hazard', 0)); [B(-1.5, -2.9 - i * .8, .27, 2.4, .16, .02, 'team', 0) for i in range(3)]
    # Overhead crane on the apron and the machines of the yard.
    lattice(4.6, -4.4, .2, 4.6, .9, .85, 'dark', .06); B(4.6, -4.4, 4.7, 1.1, 1.1, .5, 'team', .04); B(2.9, -4.4, 4.95, 5.4, .38, .34, 'team', .03); B(5.9, -4.4, 4.7, .9, .7, .5, 'trim', .04); cyl((1.0, -4.4, 4.9), (1.0, -4.4, 3.2), .03, 'dark', n=5, b=0); B(1.0, -4.4, 2.9, .5, .4, .32, 'hazard', .03)
    stack(-4.3, 4.3, z - .6, 3.9, .44, None, 1, 'hot' if A == 'legion' else 'void'); stack(-3.0, 4.5, z - .6, 3.2, .38, None, 1, 'hot' if A == 'legion' else 'void'); crates(4.9, -2.9, .22, 2); pipe([(5.3, -1.7, .3), (5.3, -1.7, 2.9), (4.6, -1.7, 3.6)], .15, 'pipe', False); B(-4.7, -4.4, .2, 1.1, 1.5, 1.0, 'plate', .04); fan(-4.7, -4.4, 1.2, .42, 'trim'); units_ac(3.4, 4.3, z + .1, 1)


def factory_open(): factory(True)


def radar():
    pad(2); z = body(.3, .5, .2, 6.2, 5.2, 1.9); panels(-1.9, .5, z, 1.5, 3.9, 1, 2); panels(2.4, 2.0, z, 1.5, 1.5, 1, 1); panes(3.46, .5, 1.0, 3.8, 'x', 6); gate(1.6, -2.13, .2, 1.4, 1.25, 'y'); panes(-1.1, -2.13, 1.05, 2.6, 'y', 4)
    turned([(1.6, 0), (1.45, .3), (1.05, .5), (.95, 1.3), (1.15, 1.45), (1.15, 1.7), (.9, 1.75)], 'plate', (.3, .5, z), n=28); cyl((.3, .5, z + .7), (.3, .5, z + 1.1), 1.03, 'team', n=28, b=.01)
    lattice(-2.9, 2.6, z - .2, 4.4, .7, .4); ball(-2.9, 2.6, z + 4.3, .12, 'eye'); [cyl((-2.9 - .5, 2.6, z + 1.6 + i * .8), (-2.9 + .5, 2.6, z + 1.6 + i * .8), .03, 'steel', n=5, b=0) for i in range(3)]; crates(-2.8, -3.0, .22, 9); units_ac(2.0, -1.0, z, 1); aerial(3.0, 2.8, z, 2.4, .2)


def radar_head():
    cyl((0, 0, 0), (0, 0, .34), .78, 'trim', n=28, b=.03); S(lambda s: loft([[(-.34, s * .62, .2), (.34, s * .62, .2), (.34, s * .44, .2), (-.34, s * .44, .2)], [(-.22, s * .62, 1.95), (.12, s * .62, 1.95), (.12, s * .44, 1.95), (-.22, s * .44, 1.95)]], 'plate', .03)); cyl((-.05, -.72, 1.75), (-.05, .72, 1.75), .17, 'dark', n=16, b=.02); B(-.55, 0, 1.15, .7, .8, .95, 'team', .05)
    with within((.10, 0, 1.75)): dish(2.3)


def lab():
    pad(2); z = body(0, .6, .2, 6.6, 5.4, 1.8); panels(2.3, .6, z, 1.5, 4.0, 1, 2); panes(3.36, .6, 1.0, 3.8, 'x', 6); gate(1.5, -2.14, .2, 1.5, 1.2, 'y'); panes(-1.3, -2.14, 1.0, 2.5, 'y', 4)
    if A == 'legion':
        turned([(2.0, 0), (2.0, .7), (1.7, 1.0), (1.5, 2.4), (1.75, 2.6), (1.75, 2.9), (.9, 3.2), (.5, 4.4), (.001, 4.6)], 'plate', (-.7, .8, z), n=8, smooth=False); cyl((-.7, .8, z + 1.3), (-.7, .8, z + 2.0), 1.68, 'team', n=8, b=.02, smooth=False); [cyl((-.7 + math.cos(a) * 1.9, .8 + math.sin(a) * 1.9, z), (-.7 + math.cos(a) * 1.9, .8 + math.sin(a) * 1.9, z + 2.9), .14, 'brass', n=10, b=.02) for a in [i * .7854 + .39 for i in range(8)]]; ball(-.7, .8, z + 4.7, .34, 'hot')
    else:
        turned([(2.1, 0), (2.15, .25), (1.95, .4), (1.95, .9)], 'plate', (-.7, .8, z), n=36); cyl((-.7, .8, z + .45), (-.7, .8, z + .8), 2.0, 'team', n=36, b=.01); ball(-.7, .8, z + .85, 1.85, 'glass' if A == 'spectre' else 'wall', (1, 1, .86))
        for i in range(8): a = i * .7854; tube([(-.7 + math.cos(a) * 1.9 * math.cos(t), .8 + math.sin(a) * 1.9 * math.cos(t), z + .85 + 1.9 * .86 * math.sin(t)) for t in [k * .26 for k in range(7)]], .06, 'team' if A == 'dawn' else 'trim', 6)
        cyl((-.7, .8, z + 2.3), (-.7, .8, z + 2.9), .42, 'trim', n=20, b=.03); cyl((-.7, .8, z + 2.9), (-.7, .8, z + 4.4), .08, 'steel', n=8, b=0); ball(-.7, .8, z + 4.5, .2, 'eye')
    for i in range(2): vat(-2.7 + i * 1.7, -3.0, .2, .62, 1.3, True); pipe([(-2.7, -2.5, .9), (-2.7, -2.1, 1.0)], .1, 'pipe', False); crates(2.9, -3.1, .22, 12); aerial(3.0, 2.9, z, 2.8, .25); units_ac(2.2, 3.0, z + .1, 1)


def airfield():
    pad(3); B(1.5, -1.2, .22, 8.6, 8.6, .05, 'deep', 0); ring(1.5, -1.2, .27, 8.6, 8.6, .26, .03, 'team', 0); tube([(1.5 + math.cos(i * .1309) * 2.9, -1.2 + math.sin(i * .1309) * 2.9, .29) for i in range(49)], .11, 'white', 6)
    S(lambda s: B(1.5 + s * .9, -1.2, .27, .36, 2.8, .04, 'white', 0)); B(1.5, -1.2, .27, 1.8, .36, .04, 'white', 0); [B(1.5 + sx * 3.9, -1.2 + sy * 3.9, .27, .3, .3, .2, 'eye', .03) for sx in (-1, 0, 1) for sy in (-1, 0, 1) if sx or sy]
    z = body(-.8, 4.4, .2, 9.0, 2.9, 1.9); crown(-.8, 4.4, z, 8.4, 2.3); panes(-2.6, 2.92, 1.0, 3.6, 'y', 6); gate(1.6, 2.94, .2, 2.4, 1.4, 'y')
    zt = body(-4.5, 1.6, .2, 2.4, 2.4, 4.4); cyl((-4.5, 1.6, zt - .1), (-4.5, 1.6, zt + .25), 1.75, 'trim', n=8, b=.03, smooth=False); turned([(1.5, 0), (1.85, 1.0), (1.85, 1.1), (.001, 1.1)], 'glass', (-4.5, 1.6, zt + .2), n=8, smooth=False)
    for i in range(8): a = i * .7854 + .0; cyl((-4.5 + math.cos(a) * 1.5, 1.6 + math.sin(a) * 1.5, zt + .2), (-4.5 + math.cos(a) * 1.86, 1.6 + math.sin(a) * 1.86, zt + 1.25), .06, 'trim', n=5, b=0)
    cyl((-4.5, 1.6, zt + 1.28), (-4.5, 1.6, zt + 1.55), 2.05, 'team', r2=1.5, n=8, b=.04, smooth=False); aerial(-4.3, 1.8, zt + 1.5, 2.2, .1); ball(-4.9, 1.3, zt + 1.7, .15, 'eye'); shield(-3.27, 1.6, 1.3, 0, 1.5, 1.7, 'x'); emblem(-3.2, 1.6, 2.3, .55, 'x'); vat(-4.6, -2.0, .2, .85, 1.6); vat(-4.6, -4.2, .2, .85, 1.6); crates(5.0, 4.3, .22, 7); pennant(4.5, 5.3, .2, 3.2)


def turret_head():
    """The moving part, looking along +x."""
    cyl((0, 0, 0), (0, 0, .28), 1.15, 'trim', n=28, b=.03)
    if A == 'dawn':
        loft([[(x, y, .25) for x, y in mirror([(1.25, .55), (.6, 1.05), (-1.05, 1.0), (-1.3, .5)])], [(x, y, 1.2) for x, y in mirror([(.75, .42), (.3, .75), (-.85, .72), (-1.05, .4)])]], 'plate', .05); B(-.2, 0, 1.19, 1.0, 1.1, .07, 'team', .03); S(lambda s: gun((.9, s * .32, .78), (4.0, s * .32, .78), .11, 'dark')); S(lambda s: B(.05, s * .93, .5, 1.1, .1, .5, 'team', .03)); hatch(-.5, 0, 1.24, .3)
    elif A == 'legion':
        loft([[(x, y, .25) for x, y in mirror([(1.3, .7), (.5, 1.25), (-1.3, 1.1)])], [(x, y, 1.45) for x, y in mirror([(.45, .6), (.1, .8), (-1.1, .8)])]], 'plate', .05); gun((.8, 0, .9), (4.2, 0, .9), .20, 'dark'); S(lambda s: gun((.7, s * .62, .62), (3.0, s * .62, .62), .09, 'dark')); B(-.45, 0, 1.44, 1.0, 1.2, .08, 'team', .03); S(lambda s: B(-.3, s * 1.1, .45, 1.1, .12, .6, 'team', .03)); stack(-1.0, .5, 1.2, .9, .12, 'dark', 0, 'hot')
    else:
        turned([(1.2, 0), (1.25, .3), (.95, .95), (.4, 1.25), (.001, 1.3)], 'plate', (0, 0, .25), n=28); S(lambda s: loft([[(.2, s * .5, .5), (3.3, s * .42, .62), (3.3, s * .42, .74), (.2, s * .5, 1.05)], [(.2, s * .85, .5), (3.3, s * .56, .62), (3.3, s * .56, .74), (.2, s * .85, 1.05)]], 'team', .03)); cyl((.6, 0, .85), (3.1, 0, .72), .10, 'eye', r2=.05, n=10, b=0); ball(-.2, 0, 1.35, .32, 'eye', (1, 1, .6))


def turret():
    B(0, 0, 0, CELL - .5, CELL - .5, .18, 'slab', .05); z = .15
    if A == 'legion': z = body(0, 0, .15, 2.9, 2.9, 1.15)
    elif A == 'dawn': turned([(1.95, 0), (1.85, .5), (1.5, 1.2), (1.35, 1.25)], 'wall', (0, 0, .15), n=8, smooth=False); z = 1.4; R.seed(2); [ball(math.cos(a) * 1.95, math.sin(a) * 1.95, .36, .30, 'sack', (1, .7, .5)) for a in [i * .52 - 2.9 for i in range(8)]]
    else: turned([(1.9, 0), (1.9, .25), (1.45, .45), (1.35, 1.1), (1.5, 1.25)], 'plate', (0, 0, .15), n=32); z = 1.4; cyl((0, 0, .8), (0, 0, .95), 1.45, 'eye', n=32, b=0)
    for a in (-.785, -2.356, .785, 2.356): x, y = math.cos(a) * 1.72, math.sin(a) * 1.72; B(x, y, .15, .62, .62, 1.0, 'team', .05, top=(.6, .6), shift=(-x * .12, -y * .12))
    cyl((0, 0, z - .1), (0, 0, z + .04), 1.2, 'trim', n=28, b=.02)


TURRET_Z = 1.42


def coil():
    B(0, 0, 0, CELL - .5, CELL - .5, .18, 'slab', .05); z = body(0, 0, .15, 2.9, 2.9, 1.0); panels(0, 0, z, 2.3, 2.3, 1, 1)
    for a in (.785, 2.356, 3.927, 5.498): x, y = math.cos(a), math.sin(a); tube([(x * 1.5, y * 1.5, .9), (x * 1.15, y * 1.15, 2.2), (x * .55, y * .55, 3.4)], .13, 'trim', 8)
    cyl((0, 0, z), (0, 0, z + 3.6), .34, 'plate', n=20, b=.02); [turned([(.34, 0), (.95 - i * .09, .05), (.98 - i * .09, .14), (.95 - i * .09, .23), (.34, .28)], 'team' if i % 2 == 0 else 'brass', (0, 0, z + .5 + i * .58), n=28) for i in range(5)]
    cyl((0, 0, z + 3.5), (0, 0, z + 3.8), .5, 'trim', n=20, b=.03); ball(0, 0, z + 4.3, .62, 'arc'); S(lambda s: shield(0, -1.52, .45, 1.1, 0, .55, 'y') if s > 0 else shield(1.52, 0, .45, 0, 1.1, .55, 'x'))


def joint(mask):
    """Wall piece: a post and an arm towards each neighbour. Bits: +x, +y(map), -x, -y(map)."""
    def build():
        h = 1.75; B(0, 0, 0, 1.5, 1.5, .24, 'trim', .04); B(0, 0, .1, 1.18, 1.18, h + .22, 'plate', .06, top=(.86, .86)); B(0, 0, h + .30, .86, .86, .12, 'team', .03); L = CELL / 2
        for bit, dx, dy in ((1, 1, 0), (2, 0, -1), (4, -1, 0), (8, 0, 1)):
            if not mask & bit: continue
            x, y = dx * L / 2, dy * L / 2; lx, ly = (L, .74) if dx else (.74, L); B(x, y, 0, lx + .0, ly + .0, h, 'wall', .0); B(x, y, h, lx if dx else ly * 0 + .92, ly if dy else .92, .16, 'trim', .02); B(x, y, 0, lx if dx else .96, ly if dy else .96, .26, 'trim', .02)
            if dx: B(x, -.40, h * .52, L * .62, .07, h * .32, 'team', .02)
            else: B(.40, y, h * .52, .07, L * .62, h * .32, 'team', .02)
    return build


ITEMS = dict(hq=hq, power=power, refinery=refinery, barracks=barracks, factory=factory, factoryopen=factory_open, radar=radar, lab=lab, airfield=airfield, turret=turret, coil=coil, **{'wall%d' % m: joint(m) for m in range(16)})
TURNING = dict(radarhead=(radar_head, 24), turrethead=(turret_head, 32))


def stand(tilt=30):
    a = math.radians(tilt); o = forge.scene.camera; o.rotation_euler = (math.pi / 2 - a, 0, 0); o.location = (0, -40 * math.cos(a), 40 * math.sin(a)); forge.TILT = (math.sin(a), math.cos(a))


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; want = args[1].split(',') if len(args) > 1 and args[1] else ['']; spp = int(args[2]) if len(args) > 2 else 32; k = float(args[3]) if len(args) > 3 else Q; os.makedirs(out, exist_ok=True)
    fw, fh, ox, oy = FRAME; forge.FW, forge.FH, forge.PX, forge.ORIGIN, forge.SS = int(fw * k), int(fh * k), UNIT * k, (ox * k, oy * k), 1
    for army in LOOK:
        for name, build in [*ITEMS.items(), *TURNING.items()]:
            full = army + '-' + name; path = os.path.join(out, full + '.npy')
            if not any(w in full for w in want) or os.path.exists(path): continue
            turning = isinstance(build, tuple); reset(spp); stand(); frame(forge.FW, forge.FH, forge.ORIGIN, forge.PX); forge.scene.cycles.filter_width = 1.15; root = group(full); forge.ROOT = root; paint(army); (build[0] if turning else build)(); dirs = build[1] if turning else 1; frames, shadows = [], []
            for i in range(dirs):
                root.rotation_euler = (0, 0, -math.pi / 4 if not turning else -2 * math.pi * i / dirs); bpy.context.view_layer.update(); crop(); frames.append((np.clip(rim(crisp(shrink(shot(), 1), .8), .9, (.010, .010, .012)), 0, 1) * 255 + .5).astype(np.uint8))
                tri = triangles()
                if turning: tri[..., 2] += (TURRET_Z if name == 'turrethead' else 3.9)
                w, h, sx, sy = SHADE; shadows.append(umbra(tri, (w, h), (sx, sy), UNIT, .5))
            np.save(path, np.stack(frames)); np.save(os.path.join(out, full + '-cast.npy'), np.stack(shadows)); print('DONE', full, flush=True)


if __name__ == '__main__': main()
