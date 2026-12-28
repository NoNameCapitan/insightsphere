# Paint schemes and parts shared by the three armies.
from forge import *

ARMIES = {
    'dawn': dict(base='#8e835c', tones=('#5d5f3f', '#403e2d'), camo='blob', scale=.62, hull2='#766f4e', trim='#514e3a', team='#f0a01e', lamp='#fff0c8', eye='#ffcf7a', glass='#1d3c4c', chip='#3a352b', dust=.55),
    'legion': dict(base='#424549', tones=('#26272b', '#352a29'), camo='splinter', scale=.7, hull2='#35373b', trim='#232427', team='#cf2418', lamp='#ffb27a', eye='#ff3a1c', glass='#3a0f0a', chip='#8d8780', dust=.36),
    'spectre': dict(base='#65777a', tones=('#42565b', '#869894'), camo='splinter', scale=1.0, hull2='#5b7073', trim='#34454a', team='#18cfc4', lamp='#e6ffff', eye='#3df5e6', glass='#0c4a50', chip='#3a4a4d', dust=.32),
}


def palette(army):
    c = ARMIES[army]; w = dict(dawn=.42, legion=.62, spectre=.30)[army]
    coat('hull', c['base'], c['tones'], c['camo'], c['scale'], wear=w, chip=c['chip'], dust=c['dust'], rough=.42 if army == 'spectre' else .62, metal=.25 if army == 'spectre' else .05)
    coat('hull2', c['hull2'], c['tones'][:1], c['camo'], c['scale'] * 1.3, wear=w, chip=c['chip'], dust=c['dust'])
    coat('trim', c['trim'], wear=w, chip='#8a8474', dust=c['dust'] * .8); coat('team', c['team'], wear=.28, grime=.45, dust=.22, rough=.5, vary=.03, bump=.05)
    plain('shade', '#15140f' if army == 'dawn' else '#0c0c0e', .9); plain('void', '#040404', 1, spec=0, grime=0); metal('dark', '#3b3b3a', .5, .12, dust=.25); metal('steel', '#8c8a83', .38, .18, dust=.25); metal('track', '#5a5148', .55, .45, edge='#d8cdb6', dust=.62); metal('rust', '#6d4a34', .7, .8, edge='#a08468'); metal('brass', '#ad7f36', .4, .1)
    plain('rubber', '#262422', .92, bump=.3); plain('canvas', '#75684a' if army == 'dawn' else '#3c3833' if army == 'legion' else '#5b6b69', .95, bump=.6); plain('wood', '#7d5a33', .8)
    plain('glass', c['glass'], .08, .2, grime=.2, spec=1.0); glow('lamp', c['lamp'], 3.2); glow('eye', c['eye'], 5.5); glow('hot', '#ff7a2a', 5); glow('ore', '#63d92c', .62); glow('shard', '#2f7d16', .10)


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
