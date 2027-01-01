# The machines of 22.0, one pair per army. fleet.py and relief.py take the parts from here.
from fleet_common import *

LIVERY.update({
    'dawn-bastion-body': dict(bands=[(1.20, 1.62, -3.5, -1.6)], roof=[(-1.30, 1.10, 1.62, 2.20)]), 'dawn-bastion-turret': dict(bands=[(1.80, 2.16, -2.2, .7)], roof=[(-1.25, -.55, 0, 1.5)]),
    'dawn-sapphire-body': dict(bands=[(1.34, 1.66, -3.2, 1.0)], roof=[(1.55, 1.95, 0, 1.8)]), 'dawn-sapphire-turret': dict(bands=[(1.8, 2.2, -1.2, 1.2)]),
    'legion-cinder-body': dict(bands=[(.98, 1.34, -2.8, 2.0)], roof=[(1.20, 1.60, 0, 1.2)]), 'legion-cinder-turret': dict(bands=[(1.9, 2.3, -1.6, .4)]),
    'legion-squall-body': dict(bands=[(1.02, 1.36, -3.6, 1.6)], roof=[(1.20, 1.55, 0, 1.6)]), 'legion-squall-turret': dict(bands=[(2.2, 2.6, -2.6, 1.0)]),
    'spectre-longshot-body': dict(bands=[(.62, .98, -3.6, 3.6)], roof=[(1.2, 1.7, .3, 1.6)]), 'spectre-longshot-turret': dict(bands=[(1.52, 1.88, -2.4, 1.6)]),
    'spectre-surge-body': dict(bands=[(.66, 1.02, -3, 3)], roof=[(1.35, 1.75, 0, 1.7)]), 'spectre-surge-turret': dict(bands=[(1.62, 1.9, -2, 2)]),
})


def amber(): glow('amber', '#ffae3c', 1.25)


# ================================================================ BASTION: a wall on tracks, the front is half of its weight
def dawn_bastion_body():
    slab([(-3.35, .66), (-3.40, 1.42), (1.55, 1.50), (3.10, 1.18), (3.55, .88), (3.05, .44), (-3.0, .46)], 2.9, 'hull', .06)
    slab([(-3.40, 1.20), (-3.44, 1.54), (1.45, 1.62), (3.12, 1.30), (3.06, 1.16), (1.60, 1.26)], 4.34, 'hull', .05)
    S(lambda s: running_gear(s * 1.76, -3.35, 3.35, s, w=.80, wheels=8, r=.31, rise=.38))
    # The glacis: three separate thick plates with a gap behind them, spare links on top.
    with within((2.52, 0, 1.36), (0, 17, 0)):
        for y in (-1.34, 0, 1.34): box(.06, y, .02, 1.62, 1.28, .22, 'hull2', .05); bolts([(x, y + q, .25) for x in (-.56, .66) for q in (-.5, .5)], r=.035)
        for i in range(6): box(.50, -1.55 + i * .62, .24, .30, .50, .12, 'track', .02)
    for s in (-1, 1):
        for i in range(6):
            x = 2.66 - i * 1.04; thick = i < 4
            with within((x, s * 2.28, 1.44), (s * (6 if thick else 3), 0, 0)):
                box(0, 0, -.92 if thick else -.80, .98, .24 if thick else .09, .92 if thick else .80, 'team' if i == 5 else 'hull', .04); bolts([(u, s * (.12 if thick else .05), v) for u in (-.36, .36) for v in (-.16, -.66)], r=.032, up=(0, s, 0))
                if thick: box(0, s * .15, -.62, .62, .10, .44, 'hull2', .03)
        box(3.42, s * 1.76, .82, .12, .84, .36, 'rubber', .02, rot=(0, -14, 0)); headlight(3.30, s * 1.16, 1.36); headlight(3.30, s * .88, 1.36, .08); bin_(-2.72, s * 1.88, 1.54, 1.05, .52, .36, 'hull2'); bin_(-1.48, s * 1.88, 1.56, .9, .5, .30, 'hull')
        cyl((3.20, s * .70, .72), (3.48, s * .70, .70), .09, 'dark')
    fan(-2.42, -.72, 1.54, .50); fan(-2.42, .72, 1.54, .50); grille(-1.48, 0, 1.56, .50, 2.3, 6); grille(-3.18, 0, 1.54, .30, 2.0, 5)
    box(-3.46, 0, .92, .12, 2.1, .48, 'dark', .02); [box(-3.54, y * .34, .94, .05, .08, .44, 'steel', .01) for y in range(-2, 3)]; [pipe([(-3.3, s * 1.30, 1.10), (-3.7, s * 1.34, 1.14), (-3.86, s * 1.36, 1.36)], .13) for s in (-1, 1)]
    hatch(1.52, -.55, 1.58, .30, 'hull2', 4); cable([(-.9, 1.62, 1.66), (.4, 1.70, 1.68), (1.3, 1.56, 1.66)]); shovel(-.2, -1.72, 1.64, 1.3); roll(-3.28, 0, 1.72, 2.2, .18)


def dawn_bastion_turret():
    amber()
    out = mirror([(1.95, 0), (1.88, .74), (1.15, 1.52), (-1.10, 1.68), (-2.20, 1.40)])
    loft([[(x * .88, y * .88, 1.66) for x, y in out], [(x, y, 2.00) for x, y in out], [(x * .86 - .12, y * .82, 2.72) for x, y in out]], 'hull', .06); turned([(1.34, 0), (1.34, .12)], 'shade', (0, 0, 1.60), n=32)
    def cheek(s):
        # Bolted cheeks stand proud of the turret: the front of this machine is meant to be looked at.
        loft([[(2.24, s * .46, 1.84), (1.34, s * 1.74, 1.84), (.86, s * 1.66, 1.84), (1.50, s * .46, 1.84)], [(2.20, s * .46, 2.10), (1.30, s * 1.72, 2.10), (.82, s * 1.64, 2.10), (1.46, s * .46, 2.10)], [(1.56, s * .46, 2.70), (.92, s * 1.36, 2.70), (.66, s * 1.32, 2.70), (1.20, s * .46, 2.70)]], 'hull2', .05)
        for i in range(4): box(.34 - i * .58, s * (1.66 + i * .012), 1.84, .54, .20, .58, 'hull' if i != 3 else 'team', .04, rot=(s * 9, 0, s * 4))
        smokes(-1.10, s * 1.52, 2.44, s, 5)
        # Repair emitter: a caged lamp on a short post.
        cyl((-1.45, s * .88, 2.66), (-1.45, s * .88, 3.00), .10, 'dark', n=12); turned([(.24, 0), (.27, .05), (.24, .24), (.10, .32), (.001, .32)], 'amber', (-1.45, s * .88, 2.98), n=18); turned([(.29, 0), (.31, .03), (.29, .07), (.25, .05)], 'team', (-1.45, s * .88, 2.96), n=18)
        for k in range(4): a = k * math.pi / 2 + .4; tube([(-1.45 + math.cos(a) * .29, s * .88 + math.sin(a) * .29, 3.0), (-1.45 + math.cos(a) * .27, s * .88 + math.sin(a) * .27, 3.24), (-1.45, s * .88, 3.38)], .022, 'dark')
    S(cheek)
    # Short thick howitzer with a heavy mantlet.
    box(1.72, 0, 1.92, .80, 1.10, .66, 'hull2', .08, top=(.82, .86)); cyl((1.9, 0, 2.24), (2.55, 0, 2.26), .32, 'hull2'); cyl((2.5, 0, 2.26), (4.15, 0, 2.30), .225, 'hull', r2=.205); [cyl((x, 0, 2.262 + (x - 2.5) * .024), (x + .09, 0, 2.262 + (x - 2.5) * .024), .262, 'dark') for x in (2.75, 3.25)]
    cyl((4.10, 0, 2.30), (4.66, 0, 2.31), .30, 'dark', b=.04); [box(4.20 + i * .19, 0, 2.21, .09, .64, .18, 'void', 0) for i in range(2)]; cyl((4.655, 0, 2.31), (4.675, 0, 2.31), .165, 'void', b=0)
    hatch(-.30, -.66, 2.70, .36, 'hull2', 7); hatch(-.30, .66, 2.70, .34, 'hull2', 0); machinegun(.06, .72, 2.76, 1.2, 12, 'hull2'); scope(.72, -.72, 2.68, .44, .42, .28, 'hull2'); decal_bar(-.92, 0, 2.725, .18, 1.9)
    bin_(-2.42, 0, 1.86, .46, 2.3, .52, 'canvas', 4); [tube([(-2.1, s * 1.36, z), (-2.78, s * 1.26, z)], .024, 'dark') for s in (-1, 1) for z in (1.9, 2.3)]; tube([(-2.78, 1.26, 2.3), (-2.78, -1.26, 2.3)], .024, 'dark'); aerial(-1.8, -1.12, 2.66, 1.9, -.45); aerial(-1.8, 1.12, 2.66, 1.4, -.3)


# ================================================================ SAPPHIRE: workshop on tracks with a welding arm
def dawn_sapphire_body():
    slab([(-3.0, .62), (-3.05, 1.24), (1.10, 1.28), (2.75, 1.28), (3.10, .92), (2.72, .46), (-2.7, .46)], 2.4, 'hull', .05); slab([(-3.05, 1.10), (-3.08, 1.32), (2.62, 1.36), (2.95, 1.16), (2.8, 1.06)], 3.56, 'hull2', .04)
    S(lambda s: running_gear(s * 1.50, -2.95, 2.95, s, w=.60, wheels=6, r=.33, rise=.36, drive='front'))
    # Crew cab in front, open workshop bed behind it.
    loft([[(2.62, -1.20, 1.34), (2.62, 1.20, 1.34), (1.05, 1.34, 1.34), (1.05, -1.34, 1.34)], [(2.30, -1.12, 1.92), (2.30, 1.12, 1.92), (1.05, 1.26, 1.92), (1.05, -1.26, 1.92)], [(1.92, -1.02, 2.42), (1.92, 1.02, 2.42), (1.10, 1.10, 2.42), (1.10, -1.10, 2.42)]], 'hull', .05)
    for y in (-.56, .56): box(2.30, y, 2.02, .06, .84, .32, 'glass', .01, rot=(0, -38, 0)); box(2.60, y, 1.52, .08, .62, .16, 'dark', .01, rot=(0, -30, 0))
    for s in (-1, 1):
        box(1.55, s * 1.24, 1.98, .56, .05, .30, 'glass', .01, rot=(s * 9, 0, 0)); headlight(2.94, s * .98, 1.28); box(2.98, s * 1.50, .76, .10, .62, .34, 'rubber', .02, rot=(0, -14, 0))
        for i in range(4): bin_(.48 - i * .82, s * 1.50, 1.34, .74, .48, .44, 'hull' if i % 2 else 'hull2')
        cyl((-2.95, s * .55, .86), (-3.28, s * .55, .80), .08, 'dark'); loft([[(-.1, s * 1.80, 1.02), (-.1, s * 1.80, 1.28), (-1.6, s * 1.80, 1.28), (-1.6, s * 1.80, 1.02)], [(-.1, s * 1.86, 1.02), (-.1, s * 1.86, 1.28), (-1.6, s * 1.86, 1.28), (-1.6, s * 1.86, 1.02)]], 'team', .01)
    # Gas bottles, cable drum, generator, folded outriggers and a dozer blade.
    for i, m in enumerate(('team', 'hull2', 'team', 'steel')): cyl((-2.72, -.72 + i * .30, 1.38), (-2.72, -.72 + i * .30, 2.24), .125, m, n=16, b=.03); cyl((-2.72, -.72 + i * .30, 2.24), (-2.72, -.72 + i * .30, 2.36), .05, 'dark', n=8)
    box(-2.60, -.28, 1.72, .40, 1.34, .06, 'dark', .01); cyl((-1.98, .62, 1.72), (-1.98, 1.10, 1.72), .34, 'dark', n=24); cyl((-1.98, .56, 1.72), (-1.98, .62, 1.72), .42, 'hull2', n=24); cyl((-1.98, 1.10, 1.72), (-1.98, 1.16, 1.72), .42, 'hull2', n=24); box(-1.96, -.70, 1.36, .62, .82, .52, 'hull2', .05); grille(-1.96, -.70, 1.88, .46, .6, 5)
    loft([[(3.10, -1.86, .22), (3.10, 1.86, .22), (3.24, 1.86, .92), (3.24, -1.86, .92)], [(3.24, -1.86, .18), (3.24, 1.86, .18), (3.34, 1.86, .96), (3.34, -1.86, .96)]], 'hull2', .03); [box(3.38, y, .20, .03, .46, .72, 'team' if i % 2 else 'dark', 0) for i, y in enumerate((-1.60, -1.14, -.68, -.22, .24, .70, 1.16, 1.62))]; S(lambda s: cyl((2.5, s * 1.0, .70), (3.15, s * 1.1, .56), .09, 'steel'))
    hatch(1.50, -.45, 2.42, .26, 'hull2', 0); cyl((1.30, .55, 2.42), (1.30, .55, 2.56), .10, 'dark'); amber(); ball(1.30, .55, 2.62, .11, 'amber'); aerial(1.12, 1.0, 2.40, 1.5, -.3)


def dawn_sapphire_turret():
    # A crane column: it turns to the patient, the torch at its tip is lit.
    turned([(.56, 0), (.56, .12), (.44, .18), (.44, .46), (.34, .52)], 'hull2', (-.72, 0, 1.34), n=26); box(-.74, 0, 1.80, .92, .74, .44, 'hull', .06); box(-1.20, 0, 1.84, .34, .62, .40, 'team', .04); box(-.44, .40, 1.86, .40, .26, .40, 'hull2', .03); box(-.24, .40, 2.02, .03, .20, .18, 'glass', .01)
    a0, a1, a2 = Vector((-.50, 0, 2.20)), Vector((1.00, 0, 3.46)), Vector((2.72, 0, 2.72))
    for s in (-1, 1): loft([[(a0.x, s * .22, a0.z - .14), (a0.x, s * .22, a0.z + .16), (a1.x, s * .14, a1.z + .10), (a1.x, s * .14, a1.z - .10)], [(a0.x, s * .14, a0.z - .14), (a0.x, s * .14, a0.z + .16), (a1.x, s * .07, a1.z + .10), (a1.x, s * .07, a1.z - .10)]], 'hull2', .02)
    for t in (.25, .5, .75): p = a0.lerp(a1, t); cyl((p.x, -.18, p.z), (p.x, .18, p.z), .05, 'steel', n=8, b=0)
    cyl((a1.x, -.20, a1.z), (a1.x, .20, a1.z), .16, 'dark'); loft([[(a1.x, -.12, a1.z - .10), (a1.x, .12, a1.z - .10), (a1.x, .12, a1.z + .12), (a1.x, -.12, a1.z + .12)], [(a2.x, -.08, a2.z - .07), (a2.x, .08, a2.z - .07), (a2.x, .08, a2.z + .08), (a2.x, -.08, a2.z + .08)]], 'team', .02)
    cyl((-.1, 0, 2.22), (.52, 0, 2.98), .075, 'steel'); cyl((1.25, 0, 3.24), (2.0, 0, 2.96), .05, 'steel'); tube([(-.9, .2, 2.24), (-.2, .30, 2.86), (1.0, .20, 3.62), (2.1, .12, 3.10), (2.74, .05, 2.66)], .035, 'dark')
    cyl((a2.x, 0, a2.z), (2.86, 0, 2.36), .085, 'dark'); cyl((2.86, 0, 2.36), (2.90, 0, 2.20), .05, 'steel'); ball(2.91, 0, 2.15, .085, 'hot'); box(2.66, 0, 2.52, .30, .34, .10, 'hull2', .02); [cyl((2.62, s * .22, 2.50), (2.66, s * .22, 2.14), .035, 'steel', n=8) for s in (-1, 1)]


# ================================================================ CINDER: a fast car that carries nothing but fire
def legion_cinder_body():
    slab([(-2.45, .74), (-2.55, 1.18), (-1.3, 1.36), (.55, 1.34), (2.45, .92), (2.72, .70), (2.1, .46), (-2.1, .46)], 1.7, 'hull', .05, taper=lambda x, z: .88 if x < 2 else .56)
    for s in (-1, 1):
        tyre(1.62, s * 1.18, .62, .50, s, 'trim', lugs=16, hub=.48); pod(-1.42, s * 1.18, s, 2.2, 1.18, .62); cyl((1.62, s * .5, .7), (1.62, s * 1.0, .62), .09, 'steel')
        loft([[(.95, s * .92, 1.24), (2.25, s * .92, 1.18), (2.25, s * 1.46, 1.18), (.95, s * 1.46, 1.24)], [(1.10, s * .96, 1.36), (2.10, s * .96, 1.30), (2.10, s * 1.42, 1.30), (1.10, s * 1.42, 1.36)]], 'hull2', .02); loft([[(2.30, s * .28, .60), (2.30, s * .70, .60), (2.30, s * .70, .88), (2.30, s * .28, .88)], [(3.12, s * .44, .56), (3.12, s * .54, .56), (3.12, s * .54, .64), (3.12, s * .44, .64)]], 'steel', .012)
        box(2.16, s * .42, 1.00, .12, .32, .06, 'eye', .005, rot=(0, 24, 0)); pipe([(-.6, s * .74, 1.30), (-1.2, s * .86, 1.62), (-2.0, s * .92, 1.80), (-2.5, s * .94, 2.06)], .095, 'rust'); box(-2.52, s * .94, 2.0, .02, .10, .08, 'hot', 0)
        # Pressurised mixture, painted as a warning.
        cyl((-2.30, s * .44, 1.60), (-.62, s * .44, 1.60), .30, 'team', n=24, b=.06); [cyl((x, s * .44, 1.60), (x + .07, s * .44, 1.60), .325, 'dark', n=24) for x in (-2.0, -1.45, -.9)]; ball(-2.30, s * .44, 1.60, .26, 'team', (.6, 1, 1)); ball(-.62, s * .44, 1.60, .26, 'team', (.6, 1, 1))
    loft([[(1.45, -.52, 1.12), (1.45, .52, 1.12), (.40, .60, 1.34), (.40, -.60, 1.34)], [(.95, -.40, 1.56), (.95, .40, 1.56), (.40, .46, 1.66), (.40, -.46, 1.66)]], 'trim', .03); box(1.22, 0, 1.34, .05, .74, .14, 'eye', .005, rot=(0, -50, 0)); grille(-2.45, 0, 1.18, .3, .8, 4, 'steel'); [box(-2.62, y, .86, .05, .2, .18, 'hot', 0) for y in (-.3, .3)]


def legion_cinder_turret():
    turned([(.50, 0), (.50, .12), (.36, .16)], 'dark', (.02, 0, 1.42), n=24); box(-.05, 0, 1.56, .95, .84, .42, 'trim', .05); loft([[(.35, -.62, 1.62), (.35, .62, 1.62), (.35, .54, 2.34), (.35, -.54, 2.34)], [(.44, -.62, 1.62), (.44, .62, 1.62), (.44, .54, 2.34), (.44, -.54, 2.34)]], 'hull', .015)
    for s in (-1, 1):
        # Two short mortars with flared, glowing mouths.
        with within((.15, s * .33, 2.02), (0, -24, 0)):
            cyl((-.75, 0, 0), (.85, 0, 0), .19, 'hull2', n=20); turned([(.19, 0), (.20, .10), (.27, .42), (.23, .44), (.16, .12)], 'dark', (.82, 0, 0), (1, 0, 0), 22); cyl((.92, 0, 0), (.94, 0, 0), .15, 'hot', n=18, b=0); [cyl((x, 0, 0), (x + .07, 0, 0), .23, 'steel', n=18) for x in (-.5, .0, .5)]; box(-.55, 0, .16, .34, .18, .16, 'team', .02)
        tube([(-.45, s * .33, 1.78), (-.80, s * .46, 1.60), (-.95, s * .44, 1.66)], .05, 'rust'); cyl((1.02, s * .08, 2.16), (1.20, s * .08, 2.24), .03, 'steel', n=8); ball(1.22, s * .08, 2.25, .045, 'hot')
    box(-.42, 0, 1.96, .34, .30, .22, 'hull2', .03); box(-.24, 0, 2.06, .03, .2, .08, 'eye', .005); aerial(-.5, .30, 1.96, 1.2, -.3, 'eye')


# ================================================================ SQUALL: bare rails and eight rockets in the open
def legion_squall_body():
    slab([(-3.35, .78), (-3.40, 1.16), (1.05, 1.18), (1.20, 1.18), (1.20, .60), (-3.2, .60)], 1.5, 'hull2', .04); slab([(1.0, .72), (1.0, 2.10), (1.75, 2.16), (2.50, 1.74), (3.05, 1.18), (3.20, .82), (2.9, .54), (1.2, .54)], 2.3, 'hull', .05, taper=lambda x, z: 1.18 if z < 1.5 else .98)
    for s in (-1, 1):
        for x in (2.15, -.35, -1.55, -2.75): tyre(x, s * 1.28, .58, .50, s, 'trim', lugs=16, hub=.50); cyl((x, s * .6, .68), (x, s * 1.05, .58), .09, 'steel')
        loft([[(1.45, s * 1.06, 1.20), (2.85, s * 1.06, 1.10), (2.85, s * 1.56, 1.10), (1.45, s * 1.56, 1.20)], [(1.60, s * 1.08, 1.32), (2.70, s * 1.08, 1.22), (2.70, s * 1.52, 1.22), (1.60, s * 1.52, 1.32)]], 'hull2', .02); box(-1.55, s * 1.28, 1.22, 3.5, .52, .07, 'hull', .02); box(-1.0, s * 1.57, .92, 1.1, .05, .26, 'team', .01)
        loft([[(2.9, s * .35, .60), (2.9, s * .9, .60), (2.9, s * .9, .96), (2.9, s * .35, .96)], [(3.78, s * .58, .58), (3.78, s * .68, .58), (3.78, s * .68, .68), (3.78, s * .58, .68)]], 'steel', .012); box(2.72, s * .62, 1.46, .10, .5, .08, 'eye', .005, rot=(0, 42, 0)); pipe([(.85, s * .96, 1.1), (.85, s * 1.02, 1.9), (.70, s * 1.04, 2.6)], .10); cyl((-3.3, s * .9, .9), (-3.5, s * 1.25, .14), .07, 'steel'); cyl((-3.5, s * 1.25, .05), (-3.5, s * 1.25, .14), .20, 'dark')
    for y in (-.5, .5): box(2.16, y, 1.86, .05, .80, .24, 'glass', .01, rot=(0, -60, 0))
    hatch(1.42, 0, 2.12, .26, 'hull2', 3); grille(-3.1, 0, 1.18, .4, 1.1, 5, 'steel')


def legion_squall_turret():
    turned([(.72, 0), (.72, .14), (.54, .20)], 'trim', (-1.35, 0, 1.24), n=28)
    for s in (-1, 1): loft([[(-2.0, s * .74, 1.42), (-.8, s * .74, 1.42), (-1.1, s * .74, 2.26), (-1.6, s * .74, 2.26)], [(-2.0, s * .86, 1.42), (-.8, s * .86, 1.42), (-1.1, s * .86, 2.26), (-1.6, s * .86, 2.26)]], 'hull2', .03); cyl((-.75, s * .5, 1.46), (.15, s * .5, 2.34), .06, 'steel')
    with within((-1.35, 0, 2.20), (0, -24, 0)):
        for x in (-1.05, .15, 1.35): box(x, 0, -.10, .12, 2.15, .12, 'trim', .01); box(x, 0, .52, .10, 2.15, .08, 'trim', .01)
        for s in (-1, 1): box(.15, s * 1.08, -.10, 2.7, .08, .72, 'hull', .02); box(-.5, s * 1.13, .10, .9, .03, .34, 'team', 0)
        for lane in range(4):
            y = (lane - 1.5) * .50
            for z in (.16, .72):
                box(.20, y, z - .17, 3.1, .08, .05, 'steel', .005); cyl((-1.25, y, z), (1.75, y, z), .145, 'hull2', n=18, b=.01); cyl((1.75, y, z), (2.32, y, z), .145, 'team', n=18, b=0, r2=.012); cyl((1.55, y, z), (1.68, y, z), .15, 'steel', n=18, b=0); cyl((-1.38, y, z), (-1.25, y, z), .11, 'dark', n=14, r2=.145); cyl((-1.39, y, z), (-1.375, y, z), .08, 'hot', n=12, b=0)
                for k in range(4): a = k * 90 + 45; box(-1.05, y + math.cos(math.radians(a)) * .19, z + math.sin(math.radians(a)) * .19 - .01, .36, .16, .02, 'team', 0, rot=(a, 0, 0))
    scope(-.72, -1.02, 2.0, .34, .28, .40, 'hull2', 'eye'); aerial(-1.9, .9, 2.2, 1.4, -.4, 'eye')


# ================================================================ LONGSHOT: everything is built round one long gun
def spectre_longshot_body():
    out = mirror([(3.45, .42), (2.85, 1.30), (.6, 1.62), (-2.9, 1.62), (-3.5, 1.10)]); loft([[(x * .97, y * .94, .40) for x, y in out], [(x, y, .78) for x, y in out], [(x * .86 - .06, y * .72, 1.30) for x, y in out]], 'hull', .035)
    S(lambda s: running_gear(s * 1.18, -3.15, 3.05, s, w=.50, wheels=8, r=.23, rise=.16, mat='trim'))
    for s in (-1, 1):
        seam([(2.80, s * 1.28, .84), (.6, s * 1.64, .84), (-2.88, s * 1.64, .84)], .026); box(2.96, s * .80, .84, .08, .46, .06, 'lamp', 0, rot=(0, 20, s * 42)); [box(x, s * 1.66, .44, .96, .05, .34, 'hull2' if i % 2 else 'hull', .015) for i, x in enumerate((-2.35, -1.33, -.31, .71))]
        # Folding stabilisers: the platform sits on them when it takes aim.
        for x, d in ((2.05, 1), (-2.35, -1)): loft([[(x - .26, s * 1.45, .90), (x + .26, s * 1.45, .90), (x + .26, s * 1.45, 1.14), (x - .26, s * 1.45, 1.14)], [(x + d * .30 - .16, s * 2.30, .30), (x + d * .30 + .16, s * 2.30, .30), (x + d * .30 + .16, s * 2.30, .46), (x + d * .30 - .16, s * 2.30, .46)]], 'trim', .02); cyl((x + d * .30, s * 2.28, .03), (x + d * .30, s * 2.28, .34), .10, 'steel'); cyl((x + d * .30, s * 2.28, 0), (x + d * .30, s * 2.28, .06), .26, 'hull2', n=18)
    plan(mirror([(2.62, .2), (2.2, .52), (1.45, .52)]), 1.10, 1.34, 'glass', .03); grille(-2.6, 0, 1.28, .8, 1.3, 8); decal_bar(1.05, 0, 1.31, .12, 1.7); [box(-3.42, y, .86, .05, .4, .05, 'eye', 0) for y in (-.5, .5)]


def spectre_longshot_turret():
    turned([(.92, 0), (.92, .14)], 'shade', (-.55, 0, 1.28), n=30); out = mirror([(.55, .34), (.0, .86), (-1.95, .92), (-2.55, .52)]); loft([[(x, y, 1.42) for x, y in out], [(x, y, 1.72) for x, y in out], [(x * .80 - .24, y * .58, 2.22) for x, y in out]], 'hull', .035)
    for s in (-1, 1):
        box(-1.1, s * .90, 1.56, 1.5, .04, .06, 'eye', 0); [cyl((-2.15 + i * .30, s * .56, 1.98 + i * .004), (-2.03 + i * .30, s * .56, 1.984 + i * .004), .20, 'team' if i == 2 else 'hull2', n=18) for i in range(4)]; cyl((-2.3, s * .56, 1.98), (-.9, s * .56, 2.0), .13, 'trim')
    with within((-.45, 0, 1.96), (0, -2.5, 0)):
        loft([[(-.5, -.34, -.28), (-.5, .34, -.28), (-.5, .28, .30), (-.5, -.28, .30)], [(1.5, -.22, -.20), (1.5, .22, -.20), (1.5, .18, .20), (1.5, -.18, .20)]], 'hull2', .03); box(4.05, 0, .07, 5.4, .18, .075, 'trim', .012); box(4.05, 0, -.145, 5.4, .18, .075, 'trim', .012); box(4.05, 0, -.045, 5.3, .07, .07, 'eye', 0)
        for i, x in enumerate((1.75, 2.45, 3.15, 3.85, 4.55, 5.25, 5.95)): box(x, 0, -.18, .12, .30, .36, 'hull2' if i % 2 else 'hull', .02)
        loft([[(6.5, -.20, -.22), (6.5, .20, -.22), (6.5, .20, .22), (6.5, -.20, .22)], [(7.05, -.12, -.15), (7.05, .12, -.15), (7.05, .12, .15), (7.05, -.12, .15)]], 'hull2', .02); [box(6.72, s * .24, -.10, .44, .05, .22, 'team', .01) for s in (-1, 1)]
        # Long sight on top of the gun: the thin line of light comes out of it.
        cyl((-.15, 0, .46), (1.55, 0, .46), .11, 'trim', n=18); cyl((1.50, 0, .46), (1.62, 0, .46), .14, 'dark', n=18); cyl((1.615, 0, .46), (1.63, 0, .46), .10, 'eye', n=16, b=0); [box(x, 0, .24, .10, .12, .18, 'dark', .01) for x in (.2, 1.1)]
    cyl((-2.2, -.28, 2.1), (-2.34, -.28, 3.3), .02, 'dark'); ball(-2.34, -.28, 3.3, .05, 'eye'); scope(-.9, .42, 2.16, .28, .24, .18, 'trim', 'eye')


# ================================================================ SURGE: a coil that travels
def spectre_surge_body():
    out = mirror([(2.85, .46), (2.25, 1.34), (.7, 1.74), (-1.9, 1.74), (-2.75, 1.10)]); loft([[(x * .96, y * .93, .40) for x, y in out], [(x, y, .80) for x, y in out], [(x * .80 - .06, y * .74, 1.38) for x, y in out]], 'hull', .035)
    for s in (-1, 1):
        for x in (1.62, .12, -1.40): tyre(x, s * 1.40, .48, .38, s, 'hull2', lugs=20, hub=.72)
        loft([[(-2.1, s * 1.46, .92), (2.2, s * 1.36, .92), (2.0, s * 1.62, .92), (-2.1, s * 1.72, .92)], [(-2.0, s * 1.42, 1.10), (2.0, s * 1.32, 1.06), (1.85, s * 1.54, 1.04), (-2.0, s * 1.64, 1.08)]], 'hull2', .02); seam([(2.20, s * 1.36, .88), (.7, s * 1.76, .88), (-1.88, s * 1.76, .88)], .026); box(2.52, s * .74, .82, .06, .42, .06, 'lamp', 0, rot=(0, 20, s * 40)); [cyl((-1.9 + i * .34, s * .98, 1.20), (-1.9 + i * .34, s * .98, 1.52), .11, 'team' if i % 2 else 'trim', n=14) for i in range(4)]
    plan(mirror([(2.10, .2), (1.75, .50), (1.10, .50)]), 1.14, 1.40, 'glass', .03); grille(-2.25, 0, 1.24, .5, 1.1, 6); turned([(1.16, 0), (1.16, .10), (1.0, .16)], 'shade', (-.25, 0, 1.34), n=30); box(-2.72, 0, .86, .05, 1.1, .06, 'eye', 0)


def spectre_surge_turret():
    c = (-.25, 0); turned([(.92, 0), (.96, .10), (.70, .34), (.34, .48), (.30, 1.05), (.001, 1.05)], 'hull', (*c, 1.48), n=28)
    # Three coils on a core, a broad ring above them: the ring is the weapon.
    for i, (r, z) in enumerate(((.62, 1.98), (.54, 2.18), (.46, 2.38))): turned([(r - .10, -.06), (r, -.06), (r, .06), (r - .10, .06)], 'team' if i == 1 else 'hull2', (*c, z), n=28); turned([(r + .002, -.02), (r + .02, -.02), (r + .02, .02), (r + .002, .02)], 'eye', (*c, z), n=28)
    turned([(1.18, -.10), (1.36, -.07), (1.42, .0), (1.36, .07), (1.18, .10), (1.10, .0)], 'hull', (*c, 2.66), n=40); turned([(1.425, -.03), (1.45, -.03), (1.45, .03), (1.425, .03)], 'eye', (*c, 2.66), n=40); turned([(1.07, -.025), (1.095, -.025), (1.095, .025), (1.07, .025)], 'eye', (*c, 2.66), n=40)
    for k in range(6):
        a = k * math.pi / 3 + .2; u, v = math.cos(a), math.sin(a); cyl((c[0] + u * .30, v * .30, 2.44), (c[0] + u * 1.16, v * 1.16, 2.64), .055, 'trim', n=8); cyl((c[0] + u * 1.26, v * 1.26, 2.72), (c[0] + u * 1.34, v * 1.34, 3.10), .05, 'steel', n=8, r2=.012); ball(c[0] + u * 1.34, v * 1.34, 3.12, .045, 'eye')
    ball(c[0], 0, 2.72, .30, 'eye'); turned([(.33, -.05), (.37, -.05), (.37, .05), (.33, .05)], 'dark', (*c, 2.72), n=24); box(.85, 0, 1.58, .62, .30, .20, 'trim', .03); box(1.40, 0, 1.62, .60, .10, .10, 'hull2', .01); box(1.72, 0, 1.64, .06, .14, .08, 'eye', .005)



# ================================================================ FIELD WORKS: what the infantry and the repair crews leave on the ground
def soil(name, low, high, edge=(2.5, 3.1)):
    n = Net(name); col = n.mix(n.ramp(n.noise(1.7, 6), .32, .68), rgb(low), rgb(high)); col = n.mix(n.ramp(n.noise(5.5, 4), .60, .70), col, rgb('#4f3c28')); col = n.mix(n.math('MULTIPLY', n.ao(.5), 1.1, True), col, rgb('#1d140b'))
    q = n.N.new('ShaderNodeSeparateXYZ'); n.L.new(n.p, q.inputs[0]); x, y, z = q.outputs; r = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', x, x), n.math('MULTIPLY', y, y))); a = n.math('ADD', r, n.ramp(n.noise(2.3, 5), .2, .8, -.55, .55)); n.link(n.ramp(a, edge[1], edge[0]), n.b.inputs['Alpha'])
    n.link(col, n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value = .97; bp = n.N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .7; bp.inputs['Distance'].default_value = .10; n.L.new(n.noise(6, 6), bp.inputs['Height']); n.L.new(bp.outputs[0], n.b.inputs['Normal'])


def earth(high, back, depth, mat='soil', seed=5):
    """A ring of thrown-up soil round a hollow: high in front (x+), low at the way out."""
    r = random.Random(seed); w = [(r.random() * 6.28, r.choice((2, 3, 5, 7)), .05 + r.random() * .05) for _ in range(6)]; R = (0, .5, .95, 1.25, 1.5, 1.72, 1.95, 2.2, 2.5, 2.85, 3.25); n = 48; v, f = [(0, 0, -depth)], []
    for i, q in enumerate(R[1:]):
        for k in range(n):
            a = 2 * math.pi * k / n; top = back + (high - back) * max(0, math.cos(a / 2) ** 2) ** 1.4; wob = sum(math.sin(a * m + p) * g for p, m, g in w); t = (q - 1.86) / (.46 if q < 1.86 else .58); bump = math.exp(-t * t) * top * (1 + wob); hollow = -depth * max(0, min(1, (1.52 - q) / .42)); v.append((math.cos(a) * q * (1 + wob * .22), math.sin(a) * q * (1 + wob * .22), bump + hollow - (.03 if q > 3 else 0)))
    for k in range(n): f.append((0, 1 + k, 1 + (k + 1) % n))
    for i in range(len(R) - 2):
        for k in range(n): a, b = 1 + i * n + k, 1 + i * n + (k + 1) % n; f.append((a, b, b + n, a + n))
    o = mesh(v, f, mat, 0, smooth=True); return o


def bag(x, y, z, yaw, lean=0, mat='bag'):
    with within((x, y, z), (0, lean, yaw)): o = ball(0, 0, .15, 1, mat, (.25, .44, .155)); cyl((0, .40, .15), (0, .50, .16), .06, mat, n=8, b=.02); return o


def sacks(rows, seed=2, loose=0.0):
    r = random.Random(seed)
    for k, (radius, z, n, span, gap) in enumerate(rows):
        for i in range(n):
            a = math.radians(-span + 2 * span * i / (n - 1))
            if gap and abs(a) < gap: continue
            bag(math.cos(a) * radius + r.uniform(-.04, .04) * (1 + loose * 9), math.sin(a) * radius + r.uniform(-.03, .03) * (1 + loose * 9), z + r.uniform(-.02, .02), math.degrees(a) + r.uniform(-7, 7) * (1 + loose * 6), -4 + r.uniform(-5, 5) * (1 + loose * 3))


def ground(): soil('soil', '#7d6140', '#b0915f'); soil('burnt', '#2c241b', '#6a5238'); plain('bag', '#b8a472', .95, bump=.5); plain('bag2', '#9b8858', .95, bump=.5)


def dawn_trench_half(): ground(); earth(.34, .14, .42); [bag(1.7 + i * .1, -.7 + i * .8, .30, 20 * i - 14) for i in range(2)]; shovel(-1.9, .5, .16, 1.5, 70)


def dawn_trench_pit():
    ground(); earth(.62, .16, .92); sacks([(1.92, .46, 10, 92, 0), (1.88, .73, 9, 78, .17)])
    for i in range(7): a = math.radians(-54 + i * 18); box(math.cos(a) * 1.34, math.sin(a) * 1.34, -.62, .07, .44, 1.05, 'wood', .015, rot=(0, -7, math.degrees(a)))
    box(-.55, -.92, -.86, .52, .34, .30, 'hull2', .03, rot=(0, 0, 24)); box(-.55, -.92, -.56, .44, .05, .02, 'team', 0, rot=(0, 0, 24)); [cyl((-.1 + i * .16, 1.02, -.84), (-.1 + i * .16, 1.02, -.50), .06, 'brass', n=10) for i in range(3)]; roll(-1.72, .78, .32, .9, .15)


dawn_trench_lip = dawn_trench_pit


def dawn_trench_ruin(): ground(); earth(.26, .10, .30, 'burnt', 9); sacks([(1.95, .16, 8, 112, 0), (1.5, .10, 5, 150, 0)], 4, 1.0); [box(math.cos(a) * 1.1, math.sin(a) * 1.0, .02, .9, .16, .06, 'wood', .01, rot=(0, r, r * 3)) for a, r in ((.4, 14), (2.2, -11), (4.0, 8))]


def dawn_station_body():
    # Mobile repair point: a steel pad, a gantry with a lit torch, bottles and a tool chest.
    amber()
    turned([(.001, 0), (2.05, 0), (2.05, .10), (1.95, .16), (.001, .16)], 'hull2', n=8, smooth=False); turned([(1.60, .16), (1.72, .16), (1.72, .19), (1.60, .19)], 'team', n=40)
    for i in range(8): a = i * math.pi / 4 + .39; box(math.cos(a) * 1.86, math.sin(a) * 1.86, .15, .30, .16, .03, 'team' if i % 2 else 'dark', 0, rot=(0, 0, math.degrees(a)))
    cyl((-1.05, -.9, .16), (-1.05, -.9, 2.35), .11, 'hull2', n=12); cyl((-1.05, -.9, 2.2), (.35, .2, 2.55), .075, 'team', n=10); cyl((-1.05, -.9, 1.4), (-.35, -.35, 2.38), .045, 'steel', n=8); cyl((.35, .2, 2.55), (.42, .26, 1.75), .035, 'dark', n=8); ball(.42, .26, 1.68, .13, 'amber'); cyl((-1.05, -.9, 2.35), (-1.05, -.9, 2.6), .05, 'dark'); ball(-1.05, -.9, 2.68, .13, 'amber')
    for i, m in enumerate(('team', 'steel', 'hull')): cyl((-1.25 + i * .30, .95, .16), (-1.25 + i * .30, .95, 1.10), .14, m, n=16, b=.04); cyl((-1.25 + i * .30, .95, 1.10), (-1.25 + i * .30, .95, 1.22), .05, 'dark', n=8)
    bin_(.85, -1.0, .16, .95, .55, .55, 'hull'); box(.85, -1.0, .72, .5, .08, .06, 'steel', .01); tube([(-.65, .95, .9), (-.2, .9, .3), (.3, .6, .22), (.42, .3, .5), (.42, .26, 1.5)], .035, 'dark'); tyre(1.35, .75, .30, .2, 1, 'hull2', .32, 12)


def spectre_beacon_body():
    for a in (.5, 2.6, 4.7): cyl((math.cos(a) * .10, math.sin(a) * .10, .85), (math.cos(a) * .72, math.sin(a) * .72, .03), .05, 'trim', n=8); cyl((math.cos(a) * .72, math.sin(a) * .72, 0), (math.cos(a) * .72, math.sin(a) * .72, .05), .13, 'hull2', n=12)
    cyl((0, 0, .70), (0, 0, 1.35), .17, 'hull', n=18); turned([(.26, -.05), (.34, -.05), (.34, .05), (.26, .05)], 'team', (0, 0, 1.05), n=24); [turned([(.30 - i * .05, -.02), (.33 - i * .05, -.02), (.33 - i * .05, .03), (.30 - i * .05, .03)], 'eye', (0, 0, 1.36 + i * .14), n=24) for i in range(3)]; cyl((0, 0, 1.3), (0, 0, 1.85), .05, 'steel', n=8); ball(0, 0, 1.98, .19, 'eye'); cyl((0, 0, 2.1), (0, 0, 2.7), .018, 'dark', n=6)


WORKS = {'trench': dict(half=32, pit=32, lip=32, ruin=32), 'station': dict(body=1), 'beacon': dict(body=1)}


PAIR = {'dawn': ('bastion', 'sapphire'), 'legion': ('cinder', 'squall'), 'spectre': ('longshot', 'surge')}
