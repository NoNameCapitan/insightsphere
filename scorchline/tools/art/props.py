# Battlefield scenery, wrecks, mission landmarks, supply crates and the transport aircraft.
# blender -b -P tools/art/props.py -- <rawdir> [name filter] [samples]
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
import vehicles_shared as V

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]; WANT = args[1] if len(args) > 1 else ''; SPP = int(args[2]) if len(args) > 2 else 24
os.makedirs(OUT, exist_ok=True); C = 3.03  # model units per map cell
R = random.Random(5)


def S(f):
    for s in (-1, 1): f(s)


def colors():
    paint('conc', '#a29b8b', rough=.95, metal=0, wear=.35, edge='#c9c2b0', grime=.75, second='#878070', bump=.35); paint('conc2', '#79736a', rough=.95, metal=0, wear=.3, grime=.8, second='#5d5850', bump=.35)
    paint('pave', '#7d776b', rough=.95, metal=0, wear=.3, edge='#a39c8b', grime=.8, second='#625c52', bump=.4); paint('pave2', '#5d584f', rough=.95, metal=0, wear=.3, edge='#8a8375', grime=.8, second='#48443d', bump=.4)
    paint('rust', '#8a4e2a', rough=.95, metal=.1, second='#5a3520', wear=.3, edge='#b27a4a', bump=.35); paint('burnt', '#3b3430', rough=.95, metal=.1, second='#5e402c', wear=.35, edge='#8a6a4c', grime=.7, bump=.35)
    paint('steel', '#8d8c86', metal=.6, rough=.45, wear=.6); paint('dark', '#3a3a38', metal=.4, rough=.5, wear=.5); paint('void', '#0c0c0b', wear=0, grime=0, bump=0)
    paint('blue', '#4a6b80', second='#6b5a44', wear=.7, edge='#93613a', grime=.7); paint('red', '#94432f', second='#6b3a28', wear=.7, edge='#c1927a', grime=.7); paint('olive', '#7c7a52', second='#5f5c40', wear=.7, edge='#93613a'); paint('cream', '#b8ab86', second='#94815c', wear=.7, edge='#93613a', grime=.8); paint('yellow', '#d8a02a', second='#a87820', wear=.6, edge='#5a4630')
    paint('wood', '#9a7548', rough=.95, metal=0, second='#7a5a36', wear=.4, edge='#c7a878', bump=.3); paint('rubber', '#2b2a28', rough=.9, metal=0, wear=.2); paint('brick', '#8a5b45', rough=.95, metal=0, second='#6d4a3a', wear=.3, edge='#b08a70', bump=.5); paint('glass', '#1a2f36', rough=.2, metal=.2, wear=0, grime=.2, bump=0); paint('green', '#5f8a54', second='#6d7c4c', wear=.5)
    glow('lamp', '#ffd98a', 3); glow('beacon', '#ff7a2a', 6); glow('heat', '#ff6a1c', 5)


def rubble(cx, cy, r, n, mats=('conc', 'conc2', 'brick'), size=.34, z=0):
    for i in range(n):
        a = R.random() * 6.28; d = r * math.sqrt(R.random()); k = size * (.35 + R.random()) * (1.25 - .6 * d / r)
        box(cx + math.cos(a) * d, cy + math.sin(a) * d, z - .03, k * 1.5, k, k * .8, R.choice(mats), .03, rot=(R.random() * 40 - 20, R.random() * 40 - 20, R.random() * 180), top=(.7 + R.random() * .3, .7))


def rebar(x, y, z, n=4, h=.9):
    for i in range(n): cyl((x + i * .16, y + R.random() * .1, z), (x + i * .16 + R.random() * .5 - .25, y + R.random() * .5 - .25, z + h * (.5 + R.random() * .5)), .028, 'rust', n=6, b=0)


def bus():
    prism([(-3, .55), (-3, 2.35), (-2.7, 2.55), (2.75, 2.55), (3, 2.2), (3.05, .55)], 1.7, 'cream', .08); S(lambda s: [box(-2.35 + i * .92, s * .84, 1.5, .72, .08, .62, 'void', .02) for i in range(6)]); box(3.0, 0, 1.45, .1, 1.35, .72, 'void', .02); S(lambda s: box(0, s * .87, .95, 5.8, .05, .2, 'red', .01)); [box(-1.6 + i * 1.6, 0, 2.53, .8, .9, .08, 'rust', .03) for i in range(3)]
    for x in (-1.95, 1.95): S(lambda s: cyl((x, s * .62, .42), (x, s * .92, .42), .42 if (x, s) != (1.95, -1) else .3, 'rubber', n=18, b=.05))
    ROOT_ = bpy.data.objects['g']; ROOT_.rotation_euler = (0, math.radians(1.6), 0); rubble(2.8, -1.4, .9, 9)


def tower():
    legs = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for x, y in legs: cyl((x * 1.05, y * 1.05, 0), (x * .72, y * .72, 5.6), .1, 'rust', n=8); box(x * 1.05, y * 1.05, 0, .5, .5, .22, 'conc', .04)
    for z in (1.4, 2.9, 4.4):
        k = 1.05 - z * .06
        for i in range(4): a, b = legs[i], legs[(i + 1) % 4]; cyl((a[0] * k, a[1] * k, z), (b[0] * k, b[1] * k, z), .055, 'rust', n=6, b=0); cyl((a[0] * k, a[1] * k, z), (b[0] * (k - .09), b[1] * (k - .09), z + 1.45), .035, 'steel', n=6, b=0)
    cyl((0, 0, 5.55), (0, 0, 5.7), 1.62, 'dark', n=26); cyl((0, 0, 5.7), (0, 0, 7.6), 1.42, 'cream', n=28, b=.05); [cyl((0, 0, z), (0, 0, z + .09), 1.46, 'rust', n=28, b=.01) for z in (5.95, 6.6, 7.25)]; cyl((0, 0, 7.6), (0, 0, 8.25), 1.5, 'rust', r2=.15, n=28); cyl((0, 0, 0), (0, 0, 5.6), .16, 'steel', n=10); [cyl((math.cos(a) * 1.56, math.sin(a) * 1.56, 5.7), (math.cos(a) * 1.56, math.sin(a) * 1.56, 6.25), .025, 'steel', n=6, b=0) for a in [i * math.pi / 8 for i in range(16)]]
    S(lambda s: cyl((1.45, s * .16 - .4, 0), (1.45, s * .16 - .4, 7.6), .03, 'steel', n=6, b=0))


def kiosk():
    box(0, 0, 0, 2.5, 2.1, .18, 'conc', .04); box(0, 0, .18, 2.1, 1.7, 2.0, 'cream', .05); box(.1, 0, 2.18, 2.9, 2.3, .16, 'red', .05, rot=(0, 5, 0)); box(1.06, 0, .95, .08, 1.3, .75, 'void', .02); box(1.3, 0, .82, .6, 1.4, .07, 'wood', .02); box(0, -.87, .3, .7, .08, 1.45, 'void', .02); box(0, .87, 1.0, 1.0, .08, .6, 'glass', .02); box(-.5, 0, 2.3, .7, .7, .35, 'steel', .04); rubble(1.5, -1.0, .8, 8); S(lambda s: cyl((1.45, s * 1.0, .1), (1.45, s * 1.0, 2.1), .04, 'steel', n=6, b=0))


def shelter():
    plan([(-1.9, -1.5), (1.9, -1.5), (1.9, 1.5), (-1.9, 1.5)], 0, 1.35, 'conc', .08, .84); box(0, 0, 1.33, 2.7, 2.1, .16, 'conc2', .05); box(1.72, 0, .35, .4, 1.4, .5, 'void', .02, rot=(0, -13, 0)); box(1.95, 0, .82, .35, 1.7, .14, 'conc2', .03); box(0, -1.4, .15, .8, .3, .95, 'void', .02, rot=(-13, 0, 0)); cyl((-.8, .4, 1.4), (-.8, .4, 2.0), .13, 'rust', n=10); cyl((-.8, .4, 2.0), (-.8, .4, 2.12), .24, 'rust', n=10)
    for i in range(9): box(2.35 + (i % 2) * .12, -1.0 + (i % 5) * .5, (i // 5) * .24, .32, .48, .24, 'wood', .1)
    rubble(-1.7, -1.4, .7, 7); box(.4, .5, 1.48, .8, .5, .28, 'olive', .04)


def car(mat, seed):
    R.seed(seed); prism([(-1.35, .3), (-1.35, .72), (-.95, .8), (-.6, 1.18), (.35, 1.18), (.75, .78), (1.4, .66), (1.4, .3)], 1.1, mat, .05); S(lambda s: (box(-.12, s * .54, .82, .85, .06, .27, 'void', .01), [cyl((x, s * .42, .26), (x, s * .6, .26), .26, 'rubber', n=14, b=.03) for x in (-.88, .9)])); box(.55, 0, .82, .08, .85, .3, 'void', .01, rot=(0, -40, 0)); box(1.05, 0, .7, .6, .85, .05, 'burnt', .02, rot=(0, 7, 0)); rubble(1.2, .7, .5, 5, size=.18)


def carA(): car('burnt', 1)
def carB(): car('blue', 2)


def containers():
    def unit(x, y, z, mat, rot=0):
        o = box(x, y, z, 5.2, 2.05, 2.05, mat, .04, rot=(0, 0, rot))
        for i in range(17):
            for s in (-1, 1): q = box(x, y, z + .12, .13, .05, 1.8, mat, .01, rot=(0, 0, rot)); a = math.radians(rot); dx, dy = -2.4 + i * .3, s * 1.04; q.location = (x + dx * math.cos(a) - dy * math.sin(a), y + dx * math.sin(a) + dy * math.cos(a), z + .12)
        for i in range(12): a = math.radians(rot); dx = -2.3 + i * .42; q = box(x + dx * math.cos(a), y + dx * math.sin(a), z + 2.04, .16, 1.8, .04, mat, .01, rot=(0, 0, rot))
        a = math.radians(rot); q = box(x + 2.6 * math.cos(a), y + 2.6 * math.sin(a), z + .15, .06, 1.75, 1.7, 'dark', .02, rot=(0, 0, rot)); [box(x + 2.64 * math.cos(a) - k * math.sin(a), y + 2.64 * math.sin(a) + k * math.cos(a), z + .15, .05, .05, 1.7, 'steel', .01, rot=(0, 0, rot)) for k in (-.45, .45)]
    unit(0, -1.15, 0, 'red'); unit(.2, 1.2, 0, 'blue', 4); unit(-.3, -.9, 2.08, 'olive', -6)


def pipes():
    for z, n in ((0, 5), (1, 4), (2, 3)):
        for i in range(n): y = (i - (n - 1) / 2) * .82; h = .4 + z * .7; cyl((-2.4 + R.random() * .3, y, h), (2.4 + R.random() * .3, y, h), .4, 'conc' if (i + z) % 3 else 'rust', n=20, b=.03); cyl((2.35, y, h), (2.75, y, h), .3, 'void', n=18, b=0)
    [box(x, 0, 0, .2, 4.4, .16, 'wood', .02) for x in (-1.5, 1.5)]


def barriers():
    for i in range(3):
        o = prism([(-.95, 0), (-.95, 1.0), (.95, 1.0), (.95, 0)], .8, 'conc', .04, slope=lambda z: .42 if z < .3 else .16); o.location = (-1.1 + i * .3, -2.1 + i * 2.05, 0); o.rotation_euler = (0, 0, math.radians(84 + i * 7)); b = box(-1.1 + i * .3 + .2, -2.1 + i * 2.05, .55, .05, 1.2, .2, 'yellow', .01, rot=(0, -9, -6 + i * 7))
    rubble(.3, -.9, .7, 9); [cyl((.9, .6 + i * .6, 0), (.9, .6 + i * .6, .85), .3, ('red', 'blue')[i], n=16) for i in range(2)]


def crates():
    def cr(x, y, z, k, r): box(x, y, z, k, k, k, 'wood', .03, rot=(0, 0, r)); [box(x, y, z + h * k, k * 1.05, k * 1.05, k * .1, 'wood', .02, rot=(0, 0, r)) for h in (.02, .45, .9)]
    cr(-.7, -.6, 0, 1.2, 4); cr(.7, -.5, 0, 1.1, -8); cr(-.1, .8, 0, 1.2, 14); cr(-.3, -.5, 1.22, 1.0, 22); [cyl((1.2 + (i % 2) * .62, .7 + (i // 2) * .62, 0), (1.2 + (i % 2) * .62, .7 + (i // 2) * .62, .95), .29, ('olive', 'red', 'olive')[i], n=16) for i in range(3)]


def pylon():
    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): cyl((x * .95, y * .95, 0), (x * .22, y * .22, 7.6), .075, 'steel', n=6, b=0); box(x * .95, y * .95, 0, .42, .42, .2, 'conc', .03)
    q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for j in range(7):
        z0, z1 = j * 1.08, (j + 1) * 1.08; k0, k1 = .95 - z0 * .096, .95 - z1 * .096
        for i in range(4): a, b = q[i], q[(i + 1) % 4]; cyl((a[0] * k0, a[1] * k0, z0), (b[0] * k1, b[1] * k1, z1), .035, 'steel', n=5, b=0); cyl((a[0] * k1, a[1] * k1, z1), (b[0] * k1, b[1] * k1, z1), .035, 'steel', n=5, b=0)
    for z, w in ((5.6, 2.1), (7.0, 1.6)):
        cyl((0, -w, z), (0, w, z), .08, 'steel', n=6, b=0); S(lambda s: (cyl((0, s * w, z), (0, 0, z + .7), .04, 'steel', n=5, b=0), [cyl((0, s * w * .93, z - .14 - i * .15), (0, s * w * .93, z - .24 - i * .15), .11, 'green', n=10, b=.01) for i in range(4)]))


def wall():
    box(-1.4, 0, 0, .34, 4.2, 2.5, 'brick', .04, top=(1, .8), shift=(0, -.3)); box(.4, -2.0, 0, 3.4, .34, 1.6, 'brick', .04, top=(.6, 1), shift=(-.6, 0)); S(lambda s: box(-1.2, s * .95 - .2, .8, .3, .75, .95, 'void', .02)); box(-1.4, -.4, 2.4, .45, 3.2, .16, 'conc', .03); rubble(.1, .2, 1.7, 34); rebar(.9, -1.9, 1.3); rebar(-1.5, 1.4, 2.0, 3)


def debris(): rubble(0, 0, 1.75, 44, ('conc', 'conc2', 'burnt', 'rust')); box(.2, .1, .1, 2.6, .24, .24, 'rust', .03, rot=(14, -16, 32)); box(-.5, .5, .25, 2.0, 1.1, .18, 'conc', .04, rot=(10, 22, -20)); rebar(-.7, .3, .4, 5); rebar(.6, -.6, .2, 3)


def guard():
    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): cyl((x * .85, y * .85, 0), (x * .7, y * .7, 3.7), .1, 'wood', n=8)
    for z in (.9, 2.3): [cyl((a * .82, b * .82, z), (c * .75, d * .75, z + 1.2), .05, 'wood', n=6, b=0) for a, b, c, d in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1))]
    box(0, 0, 3.6, 2.1, 2.1, .14, 'wood', .03); [box(*p, 3.74, *q, .72, 'olive', .03) for p, q in (((1.0, 0), (.08, 2.0)), ((-1.0, 0), (.08, 2.0)), ((0, 1.0), (2.0, .08)), ((0, -1.0), (2.0, .08)))]; [cyl((x * .95, y * .95, 3.7), (x * .95, y * .95, 5.3), .06, 'wood', n=6) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; plan([(-1.3, -1.3), (1.3, -1.3), (1.3, 1.3), (-1.3, 1.3)], 5.3, 5.85, 'rust', .04, .25); box(1.0, .4, 4.5, .4, .3, .26, 'dark', .03); cyl((1.2, .4, 4.62), (1.26, .4, 4.62), .12, 'lamp', n=12, b=0)


def wagon():
    S(lambda s: (box(0, s * .72, .5, 7.4, .16, .3, 'dark', .02), [cyl((x, s * .6, .42), (x, s * .78, .42), .42, 'steel', n=18, b=.02) for x in (-2.9, -2.0, 2.0, 2.9)])); box(0, 0, .8, 7.5, 2.0, .2, 'dark', .03); box(0, 0, 1.0, 7.3, 2.1, 1.75, 'rust', .05); S(lambda s: [box(-3.4 + i * .85, s * 1.08, 1.0, .13, .1, 1.75, 'burnt', .01) for i in range(9)]); box(0, 0, 2.74, 6.9, 1.7, .05, 'void', .01); [box(-3 + R.random() * 6, -.6 + R.random() * 1.2, 2.55, .7, .55, .35, R.choice(('burnt', 'conc2')), .06, rot=(R.random() * 50, R.random() * 50, R.random() * 90)) for i in range(26)]; S(lambda s: box(s * 3.95, 0, .75, .4, .3, .24, 'steel', .03)); S(lambda s: box(1.2, s * 1.13, 1.5, 1.6, .04, .6, 'yellow', .01))


def grid():
    box(0, 0, 0, 6.4, 4.4, .16, 'conc', .04)
    for x in (-2.0, 0, 2.0):
        box(x, 0, .16, 1.4, 2.2, 1.7, 'olive', .06); S(lambda s: [box(x - .55 + i * .22, s * 1.22, .3, .09, .3, 1.4, 'steel', .01) for i in range(6)]); [(cyl((x, y, 1.86), (x, y, 2.9), .09, 'steel', n=8), [cyl((x, y, 1.95 + k * .2), (x, y, 2.04 + k * .2), .2, 'brick', n=14, b=.01) for k in range(4)]) for y in (-.6, 0, .6)]; box(x, -1.4, .7, .5, .06, .4, 'yellow', .01)
    S(lambda s: (cyl((-3.0, s * 1.9, .1), (-3.0, s * 1.9, 4.0), .1, 'steel', n=8), cyl((3.0, s * 1.9, .1), (3.0, s * 1.9, 4.0), .1, 'steel', n=8), cyl((-3.0, s * 1.9, 3.9), (3.0, s * 1.9, 3.9), .09, 'steel', n=8))); [cyl((x, -1.9, 3.9), (x, 1.9, 3.9), .06, 'steel', n=6, b=0) for x in (-2, 0, 2)]


def furnace():
    box(0, 0, 0, 6.2, 4.2, .3, 'conc2', .05); box(-.6, 0, .3, 3.6, 3.0, 2.5, 'brick', .06, top=(.92, .92)); box(1.28, 0, .5, .2, 1.4, 1.1, 'heat', .02); box(1.35, 0, 1.6, .5, 1.9, .3, 'steel', .04); S(lambda s: box(1.35, s * .85, .3, .4, .3, 1.4, 'steel', .04))
    for x, y, h, r in ((-1.7, -.8, 8.2, .52), (-1.7, .8, 6.8, .52), (-.2, .7, 5.0, .38)): cyl((x, y, 2.6), (x, y, h), r, 'brick', r2=r * .74, n=20); [cyl((x, y, h * k), (x, y, h * k + .14), r * (1.1 - .25 * k), 'steel', n=20, b=.01) for k in (.5, .72, .96)]; cyl((x, y, h), (x, y, h + .03), r * .55, 'void', n=16, b=0)
    cyl((.2, -.9, 2.6), (.2, -.9, 3.9), .55, 'rust', n=18); cyl((.2, -.9, 3.6), (-1.6, -.8, 4.6), .16, 'rust', n=10); cyl((2.4, -1.2, .3), (2.4, -1.2, 2.2), .55, 'steel', n=18); rubble(2.3, 1.3, .8, 10, ('burnt', 'conc2'))


def gantry():
    S(lambda s: (box(0, s * 3.0, 0, 1.6, 1.0, .4, 'conc', .05), [cyl((x, s * 3.0, .4), (x * .5, s * 2.8, 5.6), .16, 'yellow', n=10) for x in (-.65, .65)], [cyl((-.6 + k * .1, s * (2.98 - k * .03), 1.0 + k * 1.1), (.6 - k * .1, s * (2.95 - k * .03), 1.9 + k * 1.1), .07, 'steel', n=6, b=0) for k in range(4)]))
    S(lambda s: box(s * .38, 0, 5.5, .2, 7.4, .5, 'yellow', .03)); [box(0, -3.4 + i * .85, 5.55, .8, .1, .35, 'dark', .01) for i in range(9)]; box(0, .9, 5.95, 1.1, 1.0, .55, 'steel', .05); S(lambda s: cyl((s * .15, .9, 3.0), (s * .15, .9, 5.9), .025, 'dark', n=5, b=0)); box(0, .9, 2.6, .8, .5, .4, 'steel', .05); box(0, .9, 1.3, 3.0, 1.0, 1.25, 'rust', .05); S(lambda s: cyl((s * 1.1, .9, 2.5), (0, .9, 3.0), .03, 'dark', n=5, b=0)); box(0, -3.45, 5.95, .3, .3, .2, 'beacon', .03)


def bonus():
    box(0, 0, 0, 1.55, 1.55, 1.3, 'wood', .04); [box(x, y, 0, .22, .22, 1.36, 'yellow', .03) for x in (-.72, .72) for y in (-.72, .72)]; [box(0, y, z, 1.6, .14, .18, 'yellow', .02) for y in (-.74, .74) for z in (0, 1.16)]; [box(x, 0, z, .14, 1.6, .18, 'yellow', .02) for x in (-.74, .74) for z in (0, 1.16)]; box(0, 0, 1.29, .8, .8, .05, 'cream', .01); box(0, 0, 1.33, .56, .16, .03, 'red', 0); box(0, 0, 1.33, .16, .56, .03, 'red', 0)


def tankwreck():
    V.palette('dawn'); colors()
    for k in ('hull', 'hull2', 'trim', 'team', 'track', 'canvas'): MATS[k] = MATS['burnt']
    V.tank_body('dawn'); base = [o for o in bpy.data.objects if o.parent]; use(group('t')); V.tank_turret('dawn'); V.tank_barrel('dawn'); t = bpy.data.objects['t']; t.rotation_euler = (math.radians(9), math.radians(-8), math.radians(-38)); t.location = (.5, .25, -.28); t.parent = bpy.data.objects['g']; rubble(-2.6, 1.9, .8, 7, ('burnt', 'rust'))


def lamp_post(): box(0, 0, 0, .5, .5, .25, 'conc', .04); cyl((0, 0, .2), (0, 0, 5.4), .08, 'steel', n=8); cyl((0, 0, 5.4), (1.1, 0, 5.75), .06, 'steel', n=8); box(1.2, 0, 5.62, .6, .26, .14, 'dark', .03); box(1.22, 0, 5.58, .42, .18, .04, 'lamp', 0)


def billboard():
    S(lambda s: cyl((0, s * 1.5, 0), (0, s * 1.5, 3.9), .13, 'rust', n=8)); box(.1, 0, 1.9, .14, 4.4, 2.1, 'cream', .03); box(.2, -.5, 2.1, .04, 2.6, 1.6, 'red', .01); box(.22, .1, 2.4, .04, 1.0, .9, 'yellow', .01, rot=(12, 0, 0)); box(.22, 1.55, 2.1, .05, 1.0, 1.0, 'void', .01, rot=(20, 0, 0)); S(lambda s: cyl((-1.3, s * 1.5, 0), (0, s * 1.5, 2.6), .07, 'rust', n=6)); rubble(.6, 1.4, .8, 10)


def fuel():
    S(lambda s: (cyl((-1.9, s * 1.05, 1.25), (1.9, s * 1.05, 1.25), .92, 'cream' if s > 0 else 'olive', n=26, b=.12), [box(x, s * 1.05, 0, .25, 1.5, .8, 'conc', .04) for x in (-1.3, 1.3)], [cyl((x, s * 1.05, 1.25), (x + .1, s * 1.05, 1.25), .95, 'rust', n=26, b=.01) for x in (-1.1, 0, 1.0)], cyl((.4, s * 1.05, 2.1), (.4, s * 1.05, 2.4), .22, 'steel', n=12))); cyl((2.1, -1.05, 1.0), (2.1, 1.05, 1.0), .1, 'red', n=8); cyl((2.1, 0, 0), (2.1, 0, 1.0), .1, 'red', n=8)


def slab(size):
    def build():
        w = (size + .3) * C; box(0, 0, -.05, w, w, .2, 'pave2', .05); k = max(2, round(size * 1.5)); q = w / k
        for i in range(k):
            for j in range(k):
                x, y = -w / 2 + (i + .5) * q, -w / 2 + (j + .5) * q; box(x, y, .1, q - .1, q - .1, .13 + R.random() * .02, 'pave' if (i * 7 + j * 3 + size) % 4 else 'pave2', .03)
        for i in range(int(w / .8)):
            t = -w / 2 + .4 + i * .8
            if i % 2: box(t, -w / 2 + .12, .22, .55, .16, .05, 'yellow', .01); box(w / 2 - .12, t, .22, .16, .55, .05, 'yellow', .01)
        for x in (-1, 1): box(x * (w / 2 - .25), w / 2 - .25 if x < 0 else -w / 2 + .25, .1, .4, .4, .5, 'steel', .05)
        rubble(-w / 2, w / 2 - .3, .5, 4, ('conc2',), .2); rubble(w / 2, -w / 4, .4, 4, ('conc2',), .2)
    return build


def lifter(army):
    # Four ducted fans around a cargo spine. It is drawn in flight, so it carries no ground shadow of its own.
    def build():
        V.palette(army)
        if army == 'dawn':
            prism([(-5.2, .9), (-5.4, 2.6), (-3.8, 3.3), (3.4, 3.3), (5.4, 2.5), (6.2, 1.5), (5.6, .8), (-4.4, .5)], 2.7, 'hull', .16, slope=lambda z: 1.05 - abs(z - 1.7) * .13)
            prism([(4.1, 3.0), (5.35, 2.5), (6.05, 1.65), (5.2, 1.6), (4.0, 2.5)], 1.9, 'eye', .04); box(-.4, 0, 3.24, 5.6, 1.5, .22, 'hull2', .06); box(-.4, 0, 3.44, 4.4, .5, .12, 'team', .03)
            S(lambda s: [(cyl((x, s * 3.35, 1.7), (x, s * 3.35, 2.75), 1.55, 'hull', r2=1.42, n=30, b=.08), cyl((x, s * 3.35, 2.74), (x, s * 3.35, 2.8), 1.24, 'dark', n=30, b=0), cyl((x, s * 3.35, 2.4), (x, s * 3.35, 3.0), .3, 'hull2', n=14, b=.05), [box(x, s * 3.35, 2.84, 2.36, .14, .04, 'steel', .01, rot=(0, 0, i * 1.047)) for i in range(3)], box(x, s * 1.75, 1.9, .9, 1.0, .5, 'hull2', .06)) for x in (-3.2, 2.9)])
            S(lambda s: (box(-.2, s * 1.42, 1.1, 3.6, .08, 1.3, 'team', .02), box(-.2, s * 1.5, .2, 5.0, .25, .3, 'dark', .04))); S(lambda s: prism([(-4.6, 3.0), (-6.4, 4.9), (-5.6, 4.9), (-3.9, 3.1)], .18, 'team', .03, s * 1.1))
        else:
            prism([(-5.6, 1.0), (-6.0, 2.2), (-3.2, 3.5), (2.2, 3.4), (6.6, 1.7), (6.0, 1.0), (3.6, .5), (-4.4, .5)], 2.5, 'hull', .1, slope=lambda z: 1.08 - abs(z - 1.6) * .2)
            prism([(3.0, 3.1), (5.4, 2.18), (5.2, 1.98), (2.8, 2.85)], 1.1, 'eye', .03); prism([(-3.8, 3.3), (-1.0, 4.3), (.2, 3.4)], .5, 'hull2', .05)
            S(lambda s: [(cyl((x, s * 3.3, 1.5), (x, s * 3.3, 2.6), 1.45, 'hull2', r2=1.5, n=8, b=.06, smooth=False), cyl((x, s * 3.3, 2.6), (x, s * 3.3, 2.66), 1.18, 'dark', n=24, b=0), cyl((x, s * 3.3, 2.3), (x, s * 3.3, 2.95), .34, 'team', n=8, b=.04, smooth=False), [box(x, s * 3.3, 2.72, 2.24, .16, .04, 'steel', .01, rot=(0, 0, i * 1.047 + .3)) for i in range(3)], plan([(x - .7, s * 1.0), (x + .7, s * 1.0), (x + .4, s * 2.2), (x - .4, s * 2.2)], 1.8, 2.3, 'hull2', .05)) for x in (-3.4, 2.6)])
            S(lambda s: (prism([(-4.6, 2.8), (-7.0, 4.6), (-6.3, 4.6), (-3.4, 3.1)], .16, 'team', .02, s * 1.2), plan([(4.8, s * .9), (1.6, s * 1.35), (1.2, s * 2.0), (4.2, s * 1.3)], 1.5, 1.75, 'team', .03), box(-.6, s * 1.5, .2, 5.0, .22, .3, 'dark', .03)))
    return build


# slab, lifter and the vehicles of transport.py are no longer taken from here.
# name: (builder, frame width, height, origin x, origin y) in game pixels
ITEMS = {'lifterD': (lifter('dawn'), 270, 190, 135, 118), 'lifterL': (lifter('legion'), 270, 190, 135, 118), 'slab1': (slab(1), 92, 56, 46, 28), 'slab2': (slab(2), 152, 86, 76, 43), 'slab3': (slab(3), 212, 116, 106, 58), 'bus': (bus, 110, 84, 55, 56), 'tower': (tower, 96, 150, 44, 122), 'kiosk': (kiosk, 88, 76, 42, 50), 'shelter': (shelter, 100, 74, 48, 46), 'carA': (carA, 60, 44, 29, 28), 'carB': (carB, 60, 44, 29, 28), 'containers': (containers, 124, 112, 60, 72), 'pipes': (pipes, 110, 84, 54, 52), 'barriers': (barriers, 96, 74, 48, 44), 'crates': (crates, 76, 66, 36, 42), 'pylon': (pylon, 92, 136, 44, 114), 'wall': (wall, 104, 88, 52, 56), 'debris': (debris, 92, 62, 46, 38), 'guard': (guard, 76, 112, 34, 90), 'wagon': (wagon, 136, 106, 68, 66), 'grid': (grid, 152, 122, 74, 74), 'furnace': (furnace, 148, 166, 72, 118), 'gantry': (gantry, 140, 148, 68, 104), 'bonus': (bonus, 48, 46, 23, 31), 'tankwreck': (tankwreck, 124, 90, 62, 56), 'lamp': (lamp_post, 50, 96, 20, 86), 'billboard': (billboard, 104, 96, 50, 72), 'fuel': (fuel, 104, 80, 52, 54)}
Z = 1.6
import json
json.dump({k: [v[3], v[4], Z] for k, v in ITEMS.items()}, open(os.path.join(OUT, 'props.json'), 'w'))
for name, (build, w, h, ox, oy) in ITEMS.items():
    if WANT and name not in WANT.split(','): continue
    R.seed(sum(map(ord, name))); reset(SPP, tilt=.5); colors(); root = group('g'); build(); tilt = root.rotation_euler.copy()
    root.rotation_euler = (tilt.x, tilt.y, math.radians(-45)); None if name.startswith('lifter') else ground_shadow(); W, H = round((w + oy * .95) * Z), round((h + oy * .3) * Z); frame(W, H, (ox * Z, oy * Z), 14 * Z)  # room for the long shadow
    a = clean_shadow(shrink(shot())); save(outline(a, .5), os.path.join(OUT, 'prop-' + name + '.npy')); print('DONE', name, flush=True)
