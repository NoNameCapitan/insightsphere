# Paint schemes and parts shared by the three armies.
from forge import *

ARMIES = {
    'dawn': dict(base='#b39a6b', tones=('#a88e5f',), camo='blob', hull2='#8b7650', trim='#37332b', team='#f79a00', lamp='#fff0c8', eye='#ffcf7a', glass='#173a52', chip='#4a4030'),
    'legion': dict(base='#3c4048', tones=('#353840',), camo='splinter', hull2='#2b2e34', trim='#1a1b1e', team='#dc1219', lamp='#ffe2b8', eye='#ff3a1c', glass='#3a0f0a', chip='#90908c'),
    'spectre': dict(base='#93a6b4', tones=('#8698a8',), camo='splinter', hull2='#64798a', trim='#232f3a', team='#008fe0', lamp='#e6ffff', eye='#3df0ff', glass='#0c3a5a', chip='#3a4a58'),
}
# Where the army colour goes on plain hull plates: bands (z0, z1, x0, x1) on upright faces, roof (x0, x1, |y|0, |y|1) on top.
LIVERY = {
    'dawn-tank-body': dict(bands=[(1.12, 1.42, -3.2, -1.9)], roof=[(-1.15, 1.20, 1.30, 1.90)]), 'dawn-tank-turret': dict(bands=[(1.48, 1.90, -1.70, .80)], roof=[(-.98, -.42, .0, 1.2)]),
    'dawn-scout-body': dict(bands=[(1.18, 1.60, -2.2, 1.0)], roof=[(-.35, .10, 0, 1.2)]), 'dawn-scout-turret': dict(bands=[(1.8, 2.06, -2, 2)]),
    'dawn-artillery-body': dict(bands=[(.95, 1.30, -3.4, .2)], roof=[(1.05, 1.45, .55, 1.9)]), 'dawn-artillery-turret': dict(bands=[(1.62, 2.02, -3, 1.6)], roof=[(-.95, -.45, 0, 1.4)]),
    'dawn-harvester': dict(bands=[(1.86, 2.30, -3.4, .9)], roof=[(1.9, 2.4, 0, 1.6)]), 'dawn-mcv': dict(bands=[(1.62, 2.06, -3.6, 3.4)], roof=[(-3.0, -2.5, 0, 1.6)]),
    'dawn-hover-body': dict(bands=[(.92, 1.24, -3, 3)], roof=[(1.2, 1.6, 0, 1.6)]), 'dawn-hover-turret': dict(bands=[(1.5, 1.78, -2, 1.2)]),
    'dawn-mech': dict(bands=[(3.15, 3.55, -2, 2), (1.5, 1.9, -2, 2)], roof=[(-.9, -.4, 0, 1.2)]), 'dawn-gunship': dict(bands=[(1.95, 2.30, -5, 2.2)], roof=[(-.4, .1, .7, 2.2)]),
    'legion-tank-body': dict(bands=[(.92, 1.34, -1.2, 1.1)], roof=[(1.35, 1.80, 0, 1.0)]), 'legion-tank-turret': dict(bands=[(1.42, 1.76, -2.4, 2.0)]),
    'legion-scout-body': dict(bands=[(.95, 1.32, -2.6, 2.6)], roof=[(1.15, 1.55, 0, 1)]), 'legion-scout-turret': dict(bands=[(2.0, 2.42, -1.4, .2)]),
    'legion-artillery-body': dict(bands=[(.92, 1.22, -3.2, 3.2)], roof=[(1.55, 1.95, 0, 1.9)]), 'legion-artillery-turret': dict(bands=[(2.05, 2.42, -3, 1.2), (3.2, 3.5, -3, 1.2)]),
    'legion-harvester': dict(bands=[(1.52, 1.86, -3.4, 3.4)], roof=[(1.25, 1.65, 0, 1.0)]), 'legion-mcv': dict(bands=[(1.75, 2.25, -3.4, 3.0)], roof=[(1.9, 2.35, 0, 1.2)]),
    'legion-hover-body': dict(bands=[(.95, 1.30, -3, 3)], roof=[(-1.9, -1.35, 0, 2.2)]), 'legion-hover-turret': dict(bands=[(1.5, 1.9, -2, .6)]),
    'legion-mech': dict(bands=[(2.45, 2.80, -2, 2)]), 'legion-gunship': dict(bands=[(1.9, 2.15, -3, 3.3)], roof=[(-1.9, -1.35, 0, 1)]),
    'spectre-tank-body': dict(bands=[(.44, .72, -3.2, 3.2)], roof=[(-1.05, -.50, 0, 1.4)]), 'spectre-tank-turret': dict(bands=[(1.40, 1.64, -2, 2), (1.72, 2.02, -1.3, -.2)]),
    'spectre-scout-body': dict(bands=[(.70, 1.02, -3, 3)], roof=[(-1.3, -.7, 0, 1.4)]), 'spectre-scout-turret': dict(bands=[(1.3, 1.8, -2, 2)]),
    'spectre-artillery-body': dict(bands=[(.55, .92, -3.4, 3.4)], roof=[(1.0, 1.5, .4, 1.9)]), 'spectre-artillery-turret': dict(bands=[(1.6, 2.0, -2.4, 2)], roof=[(-.9, -.35, 0, 1.2)]),
    'spectre-harvester': dict(bands=[(.72, 1.18, -3.4, 3.4)], roof=[(1.1, 1.5, 0, 1.6)]), 'spectre-mcv': dict(bands=[(1.0, 1.55, -3.6, 3.6)], roof=[(1.1, 1.6, 0, 1.6)]),
    'spectre-hover-body': dict(roof=[(-1.9, -1.2, 0, 2.4), (1.1, 1.5, 0, 2.4)], bands=[(.8, 1.1, -3, 3)]), 'spectre-hover-turret': dict(bands=[(1.5, 1.8, -2, 1)]),
    'spectre-mech': dict(bands=[(3.15, 3.6, -2, 2), (1.3, 1.7, -2, 2)], roof=[(-.8, -.3, 0, 1)]), 'spectre-gunship': dict(roof=[(-1.35, -.85, .8, 3.0), (.55, .95, .5, 3.0)]),
}


def palette(army, kind='', part=''):
    c = ARMIES[army]; L = LIVERY.get(f'{army}-{kind}-{part}') or LIVERY.get(f'{army}-{kind}') or {}
    gloss = dict(dawn=.55, legion=.40, spectre=.34)[army]
    coat('hull', c['base'], c['tones'], c['camo'], .6, rough=gloss, metal=.15 if army != 'dawn' else 0, wear=.75, chip=c['chip'], army=c['team'], **L)
    coat('hull2', c['hull2'], (), rough=gloss, metal=.15 if army != 'dawn' else 0, wear=.7, chip=c['chip'])
    coat('trim', c['trim'], rough=.5, wear=.55, chip='#8a8474'); coat('team', c['team'], rough=.30, wear=.35, grime=.12, dust=.05, vary=.03, bump=.02, edge='#ffe9dc')
    plain('shade', '#101012', .9); plain('void', '#020202', 1, spec=0, grime=0); metal('dark', '#3a3b3e', .42, .05, dust=.06); metal('steel', '#a9abb0', .30, .06, dust=.05); metal('track', '#4a4744', .5, .25, dust=.18); metal('rust', '#7b5a42', .5, .35, dust=.05); metal('brass', '#d09a3c', .3, .05, dust=.03)
    plain('rubber', '#1c1b1b', .85, bump=.2); plain('canvas', '#8a7a52' if army == 'dawn' else '#45413c' if army == 'legion' else '#56676f', .95, bump=.4); plain('wood', '#8a6236', .8)
    plain('glass', c['glass'], .08, .2, grime=.2, spec=1.0); glow('lamp', c['lamp'], 2.2); glow('eye', c['eye'], 3.2); glow('hot', '#ff7a2a', 3.4); glow('ore', '#4fe02c', .7); glow('shard', '#2f9d16', .15)


def pod(x, y, side, l=2.2, h=1.25, w=.62, r=.24, mat='hull2'):
    """Triangular track pod of the Legion: high drive sprocket, two idlers, three road wheels."""
    a, b = x - l / 2, x + l / 2; ri = .25; path = arc(x, h - .30, .33, 128, 52, 5) + arc(b - ri - .04, ri + .08, ri + .05, 40, -80, 5) + arc(a + ri + .04, ri + .08, ri + .05, 260, 140, 5); links(path, w, y, .19)
    cyl((x, y - w * .28, h - .30), (x, y + w * .28, h - .30), .30, 'steel', n=20, b=.02); o = y + side * w * .32
    turned([(.27, 0), (.24, .05), (.1, .10), (.001, .10)], mat, (x, o, h - .30), (0, side, 0), 18)
    for q in (a + ri + .04, b - ri - .04): roadwheel(q, y, ri + .08, ri, w * .8, side, 'trim')
    for i in range(3): roadwheel(x + (i - 1) * r * 2.15, y, .10 + r * .86, r * .86, w * .8, side, 'trim')
    loft([[(x - .62, o, .50), (x + .62, o, .50), (x + .20, o, h - .22), (x - .20, o, h - .22)], [(x - .55, o + side * .12, .53), (x + .55, o + side * .12, .53), (x + .14, o + side * .10, h - .28), (x - .14, o + side * .10, h - .28)]], mat, .03)
    box(x, y, h - .02, l * .52, w + .16, .07, 'hull', .02, top=(.92, .95)); S(lambda s: box(x + s * l * .37, y, h - .17, l * .26, w + .16, .06, 'hull', .02, rot=(0, s * 33, 0)))


def seam(points, r=.03, mat='eye'): return tube(points, r, mat)


def limb(hip, foot, l1, l2, bend, w1, w2, mat='hull', joint='dark', plate='hull2', ram=True, side=1):
    """Two-segment leg from hip to ankle. bend is +1 for a knee that points forward, -1 for backward. Returns the knee."""
    h, f = Vector(hip), Vector(foot); d = f - h; L = min(d.length, (l1 + l2) * .999); a = math.acos(max(-1, min(1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L)))); u = d.normalized(); n = Vector((-u.z, 0, u.x)).normalized() * -bend; n = n if n.length else Vector((1, 0, 0))
    k = h + (u * math.cos(a) + n * math.sin(a)) * l1
    for p, q, w, t in ((h, k, w1, .82), (k, f, w2, .70)):
        v = q - p; ang = math.degrees(math.atan2(v.x, v.z)); 
        with within(tuple(p), (0, ang, 0)): box(0, 0, .04, w, w * .78, v.length - .08, mat, .05, top=(t, .9)); box(-w * .06 * bend, side * w * .40, v.length * .18, w * .72, .08, v.length * .52, plate, .025, top=(.7, 1))
    for p, r in ((h, w1 * .60), (k, w1 * .52), (f, w2 * .42)): cyl((p.x, p.y - w1 * .52, p.z), (p.x, p.y + w1 * .52, p.z), r, joint, n=18, b=.02); cyl((p.x, p.y + side * w1 * .50, p.z), (p.x, p.y + side * w1 * .60, p.z), r * .55, 'steel', n=12, b=.01)
    if ram:
        m = h.lerp(k, .35) - n * w1 * .50; e = k.lerp(f, .38) - n * w2 * .55; cyl(m, m.lerp(e, .6), .07, 'dark', n=10, b=0); cyl(m.lerp(e, .5), e, .042, 'steel', n=8, b=0)
    return k
