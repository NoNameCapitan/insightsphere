# Air transports of the three armies and civil wrecks in the material style of fleet.py. One frame each, packed with the other props.
# blender -b -P tools/art/transport.py -- <rawdir with props.json> [name,name] [samples]
import sys, os, math, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge, fleet_common
from forge import *
from fleet_common import palette, seam

R = random.Random(5); Z = 2.4


def civil():
    palette('dawn')
    coat('cream', '#cdbf9c', ('#b9a985',), 'blob', .7, wear=.75, chip='#6d4329', dust=.75, grime=.95, rough=.55); coat('blue', '#4f6f86', (), wear=.7, chip='#6d4329', dust=.7, grime=.9, rough=.5); coat('burnt', '#33261f', ('#5a3a28', '#1d1815'), 'blob', .45, wear=.8, chip='#8a5230', dust=.5, rough=.9, bump=.5)
    coat('crimson', '#7d2b1d', (), wear=.7, chip='#5a3a28', dust=.5); coat('green', '#56613f', (), wear=.6, chip='#6d4329', dust=.5); coat('grey', '#5f7078', (), wear=.6, chip='#6d4329', dust=.5); coat('conc', '#8d887b', ('#7a7568',), 'blob', .4, wear=.2, bump=.6, dust=.5)


def bits(x, y, spread, n, mats=('conc', 'burnt'), size=.26):
    for _ in range(n):
        k = size * R.uniform(.4, 1.1); box(x + R.uniform(-1, 1) * spread, y + R.uniform(-1, 1) * spread, 0, k, k * R.uniform(.6, 1.2), k * .7, R.choice(mats), .03, rot=(R.uniform(-20, 20), R.uniform(-20, 20), R.uniform(0, 180)))


def duct(x, y, z, r, mat, ring='team', blades=5, n=36, lens=None):
    turned([(r * .84, -.62), (r * .96, -.60), (r * 1.03, -.1), (r * .99, .34), (r * .90, .42), (r * .84, .30), (r * .82, -.3)], mat, (x, y, z), n=n); turned([(r * 1.035, -.06), (r * 1.055, -.06), (r * 1.05, .10), (r * 1.03, .10)], ring, (x, y, z), n=n)
    cyl((x, y, z - .5), (x, y, z - .46), r * .84, 'void', n=n, b=0); cyl((x, y, z - .3), (x, y, z + .22), r * .20, 'steel', n=18, b=.03); turned([(r * .20, 0), (r * .14, .12), (.001, .17)], mat, (x, y, z + .2), n=16)
    for i in range(blades):
        a = i * 360 / blades + 11; q = math.radians(a); box(x + math.cos(q) * r * .52, y + math.sin(q) * r * .52, z - .02, r * .66, r * .17, .03, 'dark', .005, rot=(14, 0, a))
    for a in (45, 135): box(x, y, z - .36, r * 1.66, .09, .09, 'trim', .01, rot=(0, 0, a))
    for a in range(0, 360, 45): q = math.radians(a); box(x + math.cos(q) * r * .985, y + math.sin(q) * r * .985, z + .02, .05, .16, .22, 'trim', .008, rot=(0, 0, a))
    if lens: cyl((x, y, z - .66), (x, y, z - .62), r * .6, lens, n=26, b=0)


def lifter_dawn():
    palette('dawn')
    prof = [(-5.4, 1.1), (-5.6, 2.5), (-4.0, 3.15), (3.2, 3.15), (4.9, 2.75), (6.1, 1.75), (5.9, .95), (4.6, .55), (-4.2, .55)]; slab(prof, 2.9, 'hull', .14, taper=lambda x, z: (1.45 - max(0, x - 3.2) * .17) * (1.0 - abs(z - 1.7) * .10))
    for x, l, z0, z1, w in ((5.35, .95, 1.98, 2.62, .86), (4.45, .95, 2.62, 3.05, .96)): loft([[(x + l * .48, -w * .72, z0), (x + l * .48, w * .72, z0), (x - l * .48, w, z0 + .06), (x - l * .48, -w, z0 + .06)], [(x + l * .05, -w * .62, z1), (x + l * .05, w * .62, z1), (x - l * .46, w * .8, z1 + .08), (x - l * .46, -w * .8, z1 + .08)]], 'glass', .02)
    S(lambda s: [loft([[(5.4, s * .95, 1.35), (4.5, s * 1.16, 1.35), (4.5, s * 1.16, 1.95), (5.1, s * 1.0, 1.95)], [(5.4, s * 1.0, 1.37), (4.5, s * 1.21, 1.37), (4.5, s * 1.21, 1.93), (5.1, s * 1.05, 1.93)]], 'glass', .01)])
    box(-.5, 0, 3.12, 6.0, 1.75, .22, 'hull2', .06, top=(.95, .85)); [grille(-2.4 + i * 1.5, 0, 3.34, 1.0, 1.1, 8, 'dark') for i in range(2)]; box(2.0, 0, 3.33, 1.1, 1.0, .10, 'team', .02); hatch(3.35, .35, 3.14, .27, 'hull2', 3); aerial(-1.0, -.6, 3.3, 1.5); aerial(-4.4, .4, 3.1, 1.2); box(-4.6, 0, 3.05, 1.2, 1.0, .42, 'hull2', .06, top=(.7, .7)); box(3.6, -.5, 3.12, .5, .4, .2, 'trim', .03)
    for s in (-1, 1):
        box(-.4, s * 1.50, 1.05, 4.4, .10, 1.35, 'hull2', .03); box(-.4, s * 1.56, 1.35, 3.0, .06, .42, 'team', .01); [box(-2.2 + i * .9, s * 1.57, 1.05, .10, .08, 1.35, 'trim', .01) for i in range(5)]; tube([(-4.9, s * 1.2, .35), (4.4, s * 1.2, .35), (4.9, s * 1.15, .62)], .10, 'trim'); [cyl((x, s * 1.2, .35), (x, s * 1.0, .85), .07, 'steel') for x in (-3.8, -1.2, 1.4, 3.8)]
        for x in (-3.25, 2.9): loft([[(x - .55, s * 1.3, 1.65), (x + .55, s * 1.3, 1.65), (x + .55, s * 1.3, 2.25), (x - .55, s * 1.3, 2.25)], [(x - .35, s * 2.15, 1.85), (x + .35, s * 2.15, 1.85), (x + .35, s * 2.15, 2.2), (x - .35, s * 2.15, 2.2)]], 'hull2', .04); duct(x, s * 3.42, 2.1, 1.46, 'hull'); cable([(x + .4, s * 1.45, 2.3), (x + .3, s * 1.9, 2.42), (x + .2, s * 2.2, 2.4)])
        loft([[(-4.3, s * 1.0, 3.0), (-5.5, s * 1.0, 3.0), (-5.5, s * 1.12, 3.0), (-4.3, s * 1.12, 3.0)], [(-5.6, s * 1.35, 4.75), (-6.4, s * 1.35, 4.75), (-6.4, s * 1.42, 4.75), (-5.6, s * 1.42, 4.75)]], 'hull', .02); box(-5.75, s * 1.36, 4.1, .75, .14, .5, 'team', .02, rot=(s * -12, -20, 0)); headlight(5.95, s * .55, 1.15, .13, False); smokes(3.9, s * 1.35, 1.9, s, 3)
    gun((5.6, 0, .95), (6.9, 0, .85), .07, 'dark'); ball(5.5, 0, .85, .34, 'dark')


def lifter_legion():
    palette('legion')
    prof = [(-5.8, 1.2), (-6.1, 2.1), (-3.4, 3.35), (1.6, 3.25), (4.4, 2.45), (6.9, 1.35), (6.2, .95), (3.6, .5), (-4.4, .5)]; slab(prof, 2.6, 'hull', .08, taper=lambda x, z: max(.14, (1.32 - max(0, x - 1.6) * .20)) * (1.06 - abs(z - 1.6) * .20))
    loft([[(4.5, -.36, 2.44), (4.5, .36, 2.44), (2.7, .62, 3.0), (2.7, -.62, 3.0)], [(4.0, -.16, 2.74), (4.0, .16, 2.74), (2.5, .34, 3.34), (2.5, -.34, 3.34)]], 'glass', .02); box(5.35, 0, 2.02, .9, .34, .06, 'eye', .005, rot=(0, 24, 0))
    slab([(-4.4, 3.0), (-1.2, 4.0), (.6, 3.5), (.9, 3.2)], .55, 'hull2', .04); grille(-2.6, 0, 3.55, 1.5, .4, 6, 'dark'); [loft([[(x + .5, -.7, 3.18), (x + .5, .7, 3.18), (x - .3, .9, 3.2), (x - .3, -.9, 3.2)], [(x + .3, -.6, 3.42), (x + .3, .6, 3.42), (x - .35, .8, 3.38), (x - .35, -.8, 3.38)]], 'hull2', .03) for x in (-.2, 1.2)]; box(.5, 0, 3.42, .5, .9, .05, 'team', .01)
    for s in (-1, 1):
        box(-.7, s * 1.36, 1.0, 4.6, .08, 1.2, 'hull2', .02); [box(-2.5 + i * .9, s * 1.42, 1.1, .5, .05, .9, 'trim', .01, rot=(0, 20, 0)) for i in range(5)]; box(-.7, s * 1.43, 2.12, 4.2, .05, .12, 'team', .005); tube([(-4.6, s * 1.05, .3), (3.8, s * 1.05, .3), (4.6, s * .9, .7)], .11, 'dark'); [cyl((x, s * 1.05, .3), (x, s * .9, .85), .08, 'steel') for x in (-3.6, -.6, 2.6)]
        for x in (-3.5, 2.5): loft([[(x - .8, s * 1.1, 1.75), (x + .8, s * 1.1, 1.75), (x + .6, s * 1.1, 2.3), (x - .6, s * 1.1, 2.3)], [(x - .35, s * 2.1, 1.72), (x + .35, s * 2.1, 1.72), (x + .3, s * 2.1, 2.05), (x - .3, s * 2.1, 2.05)]], 'hull2', .03); duct(x, s * 3.35, 1.95, 1.42, 'hull', 'team', 4, 8, 'hot'); [loft([[(x + math.cos(math.radians(a)) * 1.40, s * 3.35 + math.sin(math.radians(a)) * 1.40 - .1, 1.75), (x + math.cos(math.radians(a)) * 1.40, s * 3.35 + math.sin(math.radians(a)) * 1.40 + .1, 1.75), (x + math.cos(math.radians(a)) * 1.40, s * 3.35 + math.sin(math.radians(a)) * 1.40 + .06, 2.2), (x + math.cos(math.radians(a)) * 1.40, s * 3.35 + math.sin(math.radians(a)) * 1.40 - .06, 2.2)], [(x + math.cos(math.radians(a)) * 1.95, s * 3.35 + math.sin(math.radians(a)) * 1.95 - .02, 1.98), (x + math.cos(math.radians(a)) * 1.95, s * 3.35 + math.sin(math.radians(a)) * 1.95 + .02, 1.98), (x + math.cos(math.radians(a)) * 1.95, s * 3.35 + math.sin(math.radians(a)) * 1.95 + .02, 2.02), (x + math.cos(math.radians(a)) * 1.95, s * 3.35 + math.sin(math.radians(a)) * 1.95 - .02, 2.02)]], 'team', .01) for a in (s * 90,)]
        loft([[(-3.9, s * .9, 2.8), (-5.4, s * .7, 2.5), (-5.4, s * .82, 2.5), (-3.9, s * 1.02, 2.8)], [(-6.5, s * 1.9, 4.9), (-7.1, s * 1.8, 4.9), (-7.1, s * 1.85, 4.9), (-6.5, s * 1.95, 4.9)]], 'team', .015); pipe([(-4.8, s * .55, 1.9), (-5.7, s * .6, 1.85), (-6.5, s * .62, 1.8)], .3, 'rust'); cyl((-6.42, s * .62, 1.8), (-6.40, s * .62, 1.8), .24, 'hot', b=0); headlight(5.6, s * .42, 1.45, .11, False)
        gun((4.0, s * .8, .95), (5.9, s * .74, .85), .06, 'dark', sleeve=False)


def lifter_spectre():
    palette('spectre')
    out = mirror([(6.4, .25), (4.6, 1.35), (1.2, 1.75), (-3.6, 1.65), (-5.6, .9)]); loft([[(x * .86, y * .72, .75) for x, y in out], [(x, y, 1.75) for x, y in out], [(x * .93 - .1, y * .86, 2.6) for x, y in out], [(x * .66 - .5, y * .50, 3.15) for x, y in out]], 'hull', .05)
    loft([[(5.1, -.52, 2.30), (5.1, .52, 2.30), (2.6, .86, 2.86), (2.6, -.86, 2.86)], [(4.0, -.26, 2.98), (4.0, .26, 2.98), (2.3, .46, 3.40), (2.3, -.46, 3.40)]], 'glass', .02); turned([(.9, 0), (.95, .16), (.62, .34), (.001, .40)], 'hull2', (-1.2, 0, 3.08), n=30); turned([(.70, .30), (.76, .30), (.74, .36), (.70, .36)], 'eye', (-1.2, 0, 3.07), n=30); box(1.2, 0, 3.10, 1.1, .8, .06, 'team', .01)
    for s in (-1, 1):
        seam([(5.9, s * .5, 1.78), (4.55, s * 1.38, 1.78), (1.2, s * 1.79, 1.78), (-3.6, s * 1.69, 1.78), (-5.4, s * .98, 1.78)], .045); box(-.9, s * 1.60, 2.0, 3.4, .06, .3, 'team', .01, rot=(s * -14, 0, 0))
        for x in (-3.2, 2.7): loft([[(x - .5, s * 1.45, 1.6), (x + .5, s * 1.45, 1.6), (x + .4, s * 1.45, 2.1), (x - .4, s * 1.45, 2.1)], [(x - .25, s * 2.25, 1.75), (x + .25, s * 2.25, 1.75), (x + .2, s * 2.25, 2.0), (x - .2, s * 2.25, 2.0)]], 'hull2', .03); turned([(.95, -.34), (1.30, -.22), (1.42, .04), (1.28, .26), (.96, .30), (.86, .0)], 'hull', (x, s * 3.4, 1.9), n=40); turned([(1.425, -.02), (1.45, -.02), (1.45, .06), (1.425, .06)], 'eye', (x, s * 3.4, 1.9), n=40); cyl((x, s * 3.4, 1.72), (x, s * 3.4, 1.76), .9, 'void', n=30, b=0); turned([(.55, 0), (.60, .12), (.3, .26), (.001, .28)], 'hull2', (x, s * 3.4, 1.8), n=26); [box(x + math.cos(a) * .74, s * 3.4 + math.sin(a) * .74, 1.8, .42, .07, .2, 'trim', .01, rot=(0, 0, math.degrees(a))) for a in (.5, 1.55, 2.6, 3.64, 4.69, 5.74)]
        loft([[(-3.9, s * .8, 2.8), (-5.2, s * .6, 2.5), (-5.2, s * .7, 2.5), (-3.9, s * .92, 2.8)], [(-5.7, s * 1.5, 4.1), (-6.3, s * 1.45, 4.1), (-6.3, s * 1.49, 4.1), (-5.7, s * 1.54, 4.1)]], 'hull2', .015); tube([(-3.8, s * .95, .35), (3.4, s * .95, .35), (4.1, s * .8, .75)], .08, 'trim'); box(5.6, s * .55, 1.55, .3, .3, .08, 'lamp', .01)
    aerial(-3.4, .3, 2.95, 1.5, tip='eye'); aerial(-3.7, -.3, 2.9, 1.1)


def bus():
    civil(); R.seed(3); prof = [(-3.05, .62), (-3.08, 2.2), (-2.85, 2.52), (2.75, 2.56), (3.02, 2.3), (3.12, 1.35), (3.12, .62)]
    slab(prof, 1.78, 'cream', .09); box(0, 0, .42, 5.7, 1.5, .24, 'shade', .02)
    for s in (-1, 1):
        for i in range(6): box(-2.42 + i * .90, s * .885, 1.45, .74, .05, .66, 'glass' if (i, s) not in ((1, 1), (4, 1), (2, -1)) else 'void', .02); box(-2.42 + i * .90, s * .905, 1.42, .80, .03, .05, 'trim', .005)
        box(0, s * .90, 1.02, 5.9, .04, .20, 'crimson', .01); box(0, s * .90, .66, 5.9, .04, .05, 'trim', .005); [box(x, s * .89, .62, 1.0, .05, .46, 'shade', .03, top=(.72, 1)) for x in (-1.95, 1.98)]
        for x in (-1.95, 1.98): tyre(x, s * .80, .40, .26, s, 'trim') if (x, s) != (1.98, -1) else cyl((x, s * .62, .30), (x, s * .84, .30), .2, 'dark')
        cyl((3.12, s * .62, .98), (3.16, s * .62, .98), .12, 'steel', b=0); box(-3.09, s * .7, .95, .04, .18, .3, 'crimson', .01)
    box(3.08, 0, 1.45, .06, 1.5, .78, 'glass', .02, rot=(0, -6, 0)); box(3.13, 0, 1.45, .05, .05, .8, 'cream', .01); box(3.15, 0, .60, .16, 1.75, .2, 'trim', .04); box(3.14, 0, .92, .03, .7, .16, 'dark', .01); [box(-1.7 + i * 1.6, 0, 2.52, .9, .95, .10, 'rust' if i == 1 else 'cream', .04) for i in range(3)]; box(-2.55, 0, 2.52, .4, 1.1, .14, 'trim', .03); tube([(-2.4, .6, 2.62), (2.4, .6, 2.66)], .025, 'steel'); tube([(-2.4, -.6, 2.62), (2.4, -.6, 2.66)], .025, 'steel')
    box(1.4, .92, .7, .75, .05, 1.55, 'shade', .01); bits(2.9, -1.4, .7, 12); bits(1.5, 1.5, .5, 5)


def car(paint, seed):
    def build():
        civil(); R.seed(seed); slab([(-1.42, .30), (-1.44, .66), (-1.0, .76), (1.38, .70), (1.46, .46), (1.40, .28)], 1.16, paint, .07); slab([(-1.02, .74), (-.62, 1.16), (.38, 1.17), (.82, .74)], 1.0, paint, .05, taper=lambda x, z: .53 - (z - .74) * .16)
        for s in (-1, 1): [box(x, s * .52, .80, l, .04, .28, 'void' if paint == 'burnt' else 'glass', .01, rot=(s * 9, 0, 0), top=(.8, 1)) for x, l in ((-.42, .58), (.22, .56))]; box(-.10, s * .59, .5, .03, .02, .3, 'shade', 0); box(.12, s * .60, .62, .14, .03, .03, 'steel', 0); [tyre(x, s * .50, .27, .17, s, 'trim') if paint != 'burnt' else cyl((x, s * .44, .22), (x, s * .58, .22), .19, 'rust') for x in (-.88, .92)]; box(1.44, s * .42, .52, .04, .22, .12, 'steel' if paint == 'burnt' else 'lamp', .01); box(-1.44, s * .42, .52, .04, .24, .10, 'crimson', .01)
        box(.62, 0, .80, .05, .86, .42, 'void' if paint == 'burnt' else 'glass', .01, rot=(0, -46, 0)); box(-.84, 0, .80, .05, .84, .42, 'void' if paint == 'burnt' else 'glass', .01, rot=(0, 44, 0)); box(1.46, 0, .32, .08, 1.12, .12, 'trim', .03); box(-1.46, 0, .32, .08, 1.12, .12, 'trim', .03); box(1.08, 0, .73, .62, .92, .04, paint, .02, rot=(0, -16 if paint == 'burnt' else 0, 0)); bits(1.4, .8, .4, 6, size=.16)
    return build


def containers():
    civil(); R.seed(6)
    def one(x, y, z, yaw, mat):
        with within((x, y, z), (0, 0, yaw)):
            box(0, 0, .06, 5.2, 2.05, 2.05, mat, .03); [box(-2.42 + i * .27, s * 1.03, .22, .13, .07, 1.72, mat, .01) for i in range(19) for s in (-1, 1)]; [box(-2.4 + i * .30, 0, 2.10, .14, 1.9, .05, mat, .01) for i in range(17)]
            for a in (-1, 1):
                for b in (-1, 1): box(a * 2.56, b * .98, 0, .14, .14, 2.16, 'trim', .01); [box(a * 2.56, b * .98, h, .22, .22, .16, 'dark', .02) for h in (0, 2.02)]
            [cyl((2.66, q, .2), (2.66, q, 1.95), .03, 'steel', n=8, b=0) for q in (-.6, -.25, .25, .6)]; box(2.62, 0, .12, .04, .03, 1.9, 'shade', 0); box(1.1, 1.08, 1.25, 1.3, .02, .5, 'cream', 0)
    one(0, -1.1, 0, 0, 'crimson'); one(.35, 1.35, 0, 3, 'grey'); one(-.15, -.55, 2.2, -5, 'green'); bits(3.1, 1.6, .5, 7)


NAMES = {'lifterD': (lifter_dawn, 270, 190, 135, 118), 'lifterL': (lifter_legion, 280, 190, 145, 118), 'lifterS': (lifter_spectre, 270, 190, 135, 118), 'bus': (bus, 136, 88, 55, 56), 'carA': (car('burnt', 1), 70, 48, 29, 28), 'carB': (car('blue', 2), 70, 48, 29, 28), 'containers': (containers, 146, 116, 60, 72)}


def clear(a):
    """Keep the cast shadow, drop the faint shade of the open sky that would fill the whole frame."""
    dark = a[..., :3].max(-1) < .055; al = a[..., 3]; a = a.copy(); a[..., 3] = np.where(dark & (al < .9), np.clip((al - .30) * 1.5, 0, .5), al); return a


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; want = args[1].split(',') if len(args) > 1 and args[1] else list(NAMES); spp = int(args[2]) if len(args) > 2 else 48
    meta = json.load(open(os.path.join(out, 'props.json')))
    for name in want:
        build, w, h, ox, oy = NAMES[name]; w, h = (w, h) if name.startswith('lifter') else (w + oy * .8, h + oy * .3); W, H = round(w * Z), round(h * Z); forge.FW, forge.FH, forge.PX, forge.ORIGIN = W, H, 14 * Z, (ox * Z, oy * Z)
        reset(spp); root = group('g'); forge.ROOT = root; build(); lean = 1.6 if name == 'bus' else 0
        if not name.startswith('lifter'): ground_shadow()
        frame(W, H, (ox * Z, oy * Z), 14 * Z); root.rotation_euler = (0, math.radians(lean), math.radians(-45)); crop(False) if name.startswith('lifter') else None; a = clear(finish(shrink(shot()))); np.save(os.path.join(out, 'prop-' + name + '.npy'), (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); meta[name] = [ox, oy, Z]; print('DONE', name, flush=True)
    json.dump(meta, open(os.path.join(out, 'props.json'), 'w'))


main()
