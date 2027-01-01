# Infantry of the three armies: jointed figures with army-specific kit, rendered as direction sheets.
#   blender -b -P tools/art/troops.py -- <rawdir> [name filter] [samples] [frames] [poses]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import *
import forge

forge.FW, forge.FH, forge.PX, forge.ORIGIN, forge.CAST = 184, 168, 54.0, (92, 122), (128, 80, 40, 52)
CLOTH = {
    'dawn': dict(suit='#b59a5e', tones=('#8a7a45', '#9a7c48'), vest='#5c5636', gear='#4b4531', boot='#3a3023', skin='#b98560', mark='#ff9d00', eye='#ffd98a', gun='#26251f'),
    'legion': dict(suit='#4a2b2c', tones=('#351f21',), vest='#3a3b40', gear='#1f1d1e', boot='#121111', skin='#23211f', mark='#e0141b', eye='#ff3518', gun='#1f1f22'),
    'spectre': dict(suit='#4c6a86', tones=('#3a536b',), vest='#9fb3c2', gear='#2b3c4a', boot='#1f2b36', skin='#22303b', mark='#0a95e6', eye='#46e8ff', gun='#2c3a44'),
}


def cloth(name, base, tones=(), scale=5.0, rough=.9, grime=.8, m=0.0, bump=.5, edge=0):
    n = Net(name); col = rgb(base)
    for i, c in enumerate(tones):
        k = n.N.new('ShaderNodeMapping'); k.inputs['Location'].default_value = (7.3 * i + 2, 3.9 * i, 1.3 * i); q = n.N.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = scale; q.inputs['Detail'].default_value = 1.5; n.L.new(n.p, k.inputs[0]); n.L.new(k.outputs[0], q.inputs['Vector']); col = n.mix(n.ramp(q.outputs[0], .52, .56), col, rgb(c))
    v = n.ramp(n.noise(14, 4), .3, .7, .82, 1.16); cb = n.N.new('ShaderNodeCombineColor'); [n.L.new(v, cb.inputs[i]) for i in range(3)]; col = n.mix(1.0, col, cb.outputs[0], 'MULTIPLY')
    col = n.mix(n.math('MULTIPLY', n.ao(.16), grime * 1.5, True), col, rgb('#0d0a07')); col = n.mix(n.math('MULTIPLY', n.ramp(n.z(), .55, .05), n.ramp(n.noise(6, 4), .3, .65, 0, .6), True), col, rgb('#8a7657'))
    if edge: col = n.mix(n.math('MULTIPLY', n.edge(.018), edge), col, rgb('#cfc9ba'))
    n.link(col, n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value = rough; n.b.inputs['Metallic'].default_value = m
    if bump: bp = n.N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02; n.L.new(n.noise(9, 3, warp=1.2), bp.inputs['Height']); n.L.new(bp.outputs[0], n.b.inputs['Normal'])


def wardrobe(army):
    c = CLOTH[army]; cloth('suit', c['suit'], c['tones']); cloth('vest', c['vest'], edge=.5 if army != 'dawn' else .2, rough=.55 if army != 'dawn' else .85, bump=.15, m=.3 if army == 'legion' else 0); cloth('gear', c['gear'], bump=.2, edge=.15); cloth('boot', c['boot'], bump=.1); cloth('skin', c['skin'], bump=0, grime=.3)
    cloth('mark', c['mark'], bump=0, grime=.3, rough=.5); cloth('gun', c['gun'], bump=0, rough=.4, m=.6, edge=.7); glow('eye', c['eye'], 4.5); glow('torch', '#ffd08a' if army != 'spectre' else '#9ffff4', 7); plain('void', '#050505', 1); glow('pilot', '#ff8426', 3.0)
    if army == 'dawn': cloth('hard', '#e3a01f', bump=0, rough=.45, edge=.3)


def capsule(p, q, r, mat, r2=None):
    p, q = Vector(p), Vector(q); r2 = r if r2 is None else r2; cyl(p, q, r, mat, r2=r2, n=14, b=0); ball(*p, r, mat); ball(*q, r2, mat)


def joint(a, c, l1, l2, pole):
    a, c = Vector(a), Vector(c); d = c - a; L = min(max(d.length, .05), (l1 + l2) * .998); u = d.normalized(); p = Vector(pole); p = (p - u * p.dot(u)).normalized(); x = (l1 * l1 + L * L - l2 * l2) / (2 * L); return a + u * x + p * math.sqrt(max(0, l1 * l1 - x * x))


def euler(rot): return Matrix.Rotation(math.radians(rot[2]), 4, 'Z') @ Matrix.Rotation(math.radians(rot[1]), 4, 'Y') @ Matrix.Rotation(math.radians(rot[0]), 4, 'X')


# ---------------------------------------------------------------- weapons: x forward, origin at the trigger hand
def rifle(army):
    if army == 'dawn':
        box(.06, 0, -.01, .42, .055, .10, 'gun', .012); box(-.27, 0, -.045, .26, .045, .11, 'gun', .015); cyl((.26, 0, .045), (.70, 0, .045), .018, 'gun', n=8, b=0); box(.34, 0, .005, .24, .06, .075, 'gun', .01); box(.09, 0, -.17, .07, .04, .17, 'gun', .01, rot=(0, -14, 0)); box(.06, 0, .09, .15, .05, .06, 'gun', .01); cyl((.66, 0, .045), (.74, 0, .045), .028, 'gun', n=8, b=0)
    elif army == 'legion':
        box(.08, 0, -.02, .50, .075, .13, 'gun', .012); box(-.27, 0, -.05, .28, .06, .13, 'gear', .015); cyl((.28, 0, .045), (.74, 0, .045), .036, 'gun', n=10, b=0); [cyl((.36 + i * .08, 0, .045), (.39 + i * .08, 0, .045), .048, 'gun', n=10, b=0) for i in range(4)]; cyl((.10, -.06, -.11), (.10, .06, -.11), .095, 'gun', n=16, b=.01); cyl((.74, 0, .045), (.80, 0, .045), .05, 'gun', n=10, b=0); box(.14, -.042, .04, .2, .01, .03, 'mark', 0)
    else:
        box(.10, 0, .0, .62, .055, .085, 'vest', .015); box(-.27, 0, -.03, .24, .045, .10, 'vest', .015); [box(.62, 0, z, .52, .036, .022, 'gun', .004) for z in (.012, .066)]; box(.60, 0, .043, .50, .014, .018, 'eye', 0); box(.12, 0, .09, .20, .045, .06, 'gun', .01); box(.05, 0, -.13, .06, .04, .13, 'gun', .01)
    return (0, 0, -.03), (.34, 0, 0)


def launcher(army):
    if army == 'dawn':
        cyl((-.52, 0, .16), (.62, 0, .16), .088, 'vest', n=18, b=.01); cyl((.50, 0, .16), (.68, 0, .16), .112, 'gear', n=18, b=.02); cyl((-.60, 0, .16), (-.44, 0, .16), .112, 'gear', n=18, b=.02); cyl((.675, 0, .16), (.69, 0, .16), .085, 'void', n=16, b=0); box(.12, .13, .14, .24, .11, .15, 'gun', .02); box(.02, 0, .245, .3, .03, .03, 'mark', 0); box(0, 0, -.02, .05, .04, .12, 'gun', .01)
    elif army == 'legion':
        for y in (-.075, .085): cyl((-.46, y, .17), (.60, y, .17), .075, 'gun', n=16, b=.01); cyl((.56, y, .17), (.62, y, .17), .092, 'vest', n=16, b=.01); cyl((.615, y, .17), (.63, y, .17), .066, 'void', n=14, b=0); cyl((.56, y, .17), (.70, y, .17), .045, 'mark', n=10, b=0, r2=.008)
        box(.26, .02, .0, .04, .42, .40, 'vest', .02, rot=(0, -10, 0)); box(0, 0, -.02, .05, .04, .12, 'gun', .01)
    else:
        box(.02, 0, .09, .98, .20, .17, 'vest', .035); box(.52, 0, .10, .04, .16, .13, 'void', 0); [ball(.54, y, .165, .035, 'eye') for y in (-.045, .045)]; box(.0, .104, .15, .7, .006, .03, 'eye', 0); box(-.50, 0, .11, .10, .15, .12, 'gun', .02); box(.05, 0, .26, .18, .06, .05, 'gun', .01); box(0, 0, -.02, .05, .04, .12, 'gun', .01)
    return (0, 0, -.01), (.24, 0, .03)


def tool(army, lit=False):
    if army == 'dawn': box(.10, 0, -.02, .34, .06, .09, 'mark', .02); cyl((.26, 0, .03), (.52, 0, .03), .022, 'gun', n=8, b=0); box(.52, 0, -.03, .07, .13, .10, 'gun', .015)
    elif army == 'legion': cyl((-.1, 0, .02), (.34, 0, .02), .045, 'gun', n=12, b=.01); cyl((.34, 0, .02), (.60, 0, .06), .026, 'gun', n=8, b=0); cyl((.58, 0, .055), (.64, 0, .062), .04, 'gun', n=10, b=0)
    else: box(.12, 0, -.01, .36, .07, .07, 'vest', .02); [cyl((.30, y, .02), (.52, y * .5, .02), .016, 'gun', n=8, b=0) for y in (-.05, .05)]; ball(.50, 0, .02, .03, 'eye')
    if lit: ball(.62, 0, .04, .05, 'torch')
    return (0, 0, -.03), (.24, 0, 0)


def squadgun(army):
    # Line riflemen carry a belt-fed gun on a bipod.
    box(.08, 0, -.02, .52, .07, .12, 'gun', .012); box(-.28, 0, -.05, .28, .05, .13, 'gear', .015); cyl((.32, 0, .045), (.84, 0, .045), .026, 'gun', n=10, b=0); cyl((.80, 0, .045), (.90, 0, .045), .040, 'gun', n=10, b=0); box(.10, .09, -.10, .20, .12, .16, 'vest', .02); box(.06, 0, .10, .22, .03, .05, 'gun', .008); [cyl((.66, 0, .03), (.44, s * .07, -.03), .012, 'gun', n=6, b=0) for s in (-1, 1)]; box(.20, -.045, .02, .12, .008, .05, 'mark', 0)
    return (0, 0, -.03), (.36, 0, 0)


def tripod(army):
    # The machine gun of the trench: long jacket, spade grips, belt box. Origin at the grips.
    box(.16, 0, -.02, .46, .09, .14, 'gun', .015); cyl((.38, 0, .05), (1.02, 0, .05), .045, 'gun', n=12, b=.006); [cyl((.46 + i * .10, 0, .05), (.50 + i * .10, 0, .05), .056, 'gear', n=12, b=0) for i in range(5)]; cyl((1.02, 0, .05), (1.16, 0, .05), .034, 'gun', n=10, b=0); box(.20, .13, -.10, .22, .14, .18, 'vest', .02); tube([(.20, .08, .04), (.20, .11, .07), (.20, .14, .05)], .018, 'mark'); [box(-.10, s * .055, -.03, .06, .025, .14, 'gun', .008) for s in (-1, 1)]; box(.36, 0, .10, .03, .30, .24, 'vest', .012, rot=(0, -8, 0))
    for a in (20, 160, 270): cyl((.24, 0, -.05), (.24 + math.cos(math.radians(a)) * .34, math.sin(math.radians(a)) * .30, -.36), .018, 'gun', n=6, b=0)
    return (-.10, -.055, 0), (-.10, .055, 0)


def torch(army, lit=True):
    # Torchbearers: a short thick projector with a pilot flame under the mouth.
    cyl((-.22, 0, .02), (.46, 0, .02), .060, 'gun', n=14, b=.01); [cyl((-.10 + i * .14, 0, .02), (-.06 + i * .14, 0, .02), .074, 'vest', n=14, b=0) for i in range(4)]; cyl((.46, 0, .02), (.62, 0, .02), .085, 'gear', n=14, b=.01, r2=.055); cyl((.615, 0, .02), (.625, 0, .02), .05, 'torch', n=12, b=0); ball(.60, 0, -.075, .038, 'pilot'); cyl((.36, 0, -.06), (.58, 0, -.08), .016, 'gun', n=6, b=0); box(0, 0, -.16, .05, .04, .15, 'gun', .01); box(-.30, 0, -.05, .18, .06, .12, 'gear', .015)
    return (0, 0, -.06), (.30, 0, -.03)


def designator(army):
    # Markers: a long thin rifle under a thick sight with a lit front lens.
    box(.04, 0, -.01, .50, .050, .085, 'vest', .014); box(-.30, 0, -.04, .28, .045, .12, 'vest', .015); [box(.68, 0, z, .84, .030, .020, 'gun', .004) for z in (.012, .060)]; box(.66, 0, .038, .80, .012, .016, 'eye', 0); box(1.08, 0, .010, .09, .06, .08, 'vest', .01); cyl((-.08, 0, .135), (.36, 0, .135), .048, 'gun', n=14, b=.006); cyl((.35, 0, .135), (.42, 0, .135), .062, 'vest', n=14, b=.006); cyl((.418, 0, .135), (.428, 0, .135), .046, 'eye', n=14, b=0); [cyl((.60, 0, .0), (.52, s * .12, -.20), .010, 'gun', n=6, b=0) for s in (-1, 1)]; box(.05, 0, -.13, .06, .04, .13, 'gun', .01)
    return (0, 0, -.03), (.36, 0, 0)


def shovel(army): cyl((-.30, 0, 0), (.50, 0, 0), .018, 'gear', n=8, b=0); box(.62, 0, -.008, .26, .17, .018, 'gun', .01, top=(.9, .8)); return (-.18, 0, 0), (.26, 0, 0)


def grenade(army, lit=True): cyl((0, 0, -.09), (0, 0, .07), .038, 'mark', n=12, b=.01); ball(0, 0, .10, .045, 'pilot'); return (0, 0, 0), (0, 0, 0)


def beacon(army):
    [cyl((0, 0, .16), (math.cos(a) * .17, math.sin(a) * .17, 0), .014, 'gun', n=6, b=0) for a in (.5, 2.6, 4.7)]; cyl((0, 0, .14), (0, 0, .34), .060, 'vest', n=14, b=.01); ball(0, 0, .40, .065, 'eye'); return (0, 0, .30), (0, .06, .22)


WEAPON = {'rifle': rifle, 'rocket': launcher, 'engineer': tool, 'warden': squadgun, 'torch': torch, 'marker': designator, 'tripod': tripod, 'shovel': shovel, 'grenade': grenade, 'beacon': beacon}


# ---------------------------------------------------------------- the figure
def person(army, role, P):
    A = army; wide = {'dawn': 1.0, 'legion': 1.12, 'spectre': .90}[A]; hip = Vector(P.get('hip', (0, 0, .95))); lean, twist, roll_ = P.get('lean', 4), P.get('twist', 0), P.get('roll', 0)
    C = Matrix.Translation(hip) @ euler((roll_, lean, twist))
    # legs
    for s in (1, -1):
        h = Matrix.Translation(hip) @ euler((0, 0, twist * .4)) @ Vector((0, s * .105 * wide, 0)); foot = Vector(P['feet'][0 if s > 0 else 1][:3]); pitch = P['feet'][0 if s > 0 else 1][3]; ank = foot + Vector((-.02, 0, .10)); k = joint(h, ank, .455, .45, P.get('pole', ((1, .1 * s, 0),) * 2)[0 if s > 0 else 1])
        capsule(h, k, .098 * wide, 'suit', .074 * wide); capsule(k, ank, .074 * wide, 'suit' if A != 'legion' else 'boot', .055)
        cyl(k.lerp(ank, .55), ank, .068, 'boot', n=12, b=.01)
        with within(tuple(foot + Vector((0, 0, .0))), (0, pitch, 0)): loft([[(-.10, -.055, 0), (.19, -.055, 0), (.19, .055, 0), (-.10, .055, 0)], [(-.09, -.05, .11), (.06, -.045, .12), (.06, .045, .12), (-.09, .05, .11)]], 'boot', .02)
        f = (k - h.lerp(ank, .5)).normalized() if (k - h.lerp(ank, .5)).length > .02 else Vector((1, 0, 0)); q = k + f * .045
        if A == 'dawn': ball(*q, .062, 'gear', (.6, 1, 1.1)); box(h.x, h.y + s * .10, h.z - .26, .13, .05, .16, 'gear', .015)
        elif A == 'legion': m = k.lerp(ank, .38) + f * .035; d = ank - k; cyl(k + f * .03, k.lerp(ank, .72) + f * .035, .082, 'vest', n=12, b=.01, r2=.066)
        else: cyl(k.lerp(h, .20) + f * .02, k.lerp(ank, .24) + f * .02, .080, 'vest', n=12, b=.015, r2=.072); u = k.lerp(ank, .5); cyl(u + Vector((0, s * .07, .10)), u + Vector((0, s * .06, -.10)), .010, 'eye', n=6, b=0)
    # torso
    with within(tuple(hip), (roll_, lean, twist)):
        box(0, 0, -.10, .21, .30 * wide, .20, 'suit', .05); loft([[(-.11, -.15 * wide, .04), (.11, -.15 * wide, .04), (.11, .15 * wide, .04), (-.11, .15 * wide, .04)], [(-.13, -.19 * wide, .32), (.14, -.18 * wide, .32), (.14, .18 * wide, .32), (-.13, .19 * wide, .32)], [(-.10, -.16 * wide, .53), (.09, -.15 * wide, .53), (.09, .15 * wide, .53), (-.10, .16 * wide, .53)]], 'suit', .04)
        box(0, 0, -.02, .25, .33 * wide, .07, 'gear', .02)
        if A == 'dawn':
            loft([[(.10, -.15, .12), (.17, -.14, .12), (.17, .14, .12), (.10, .15, .12)], [(.10, -.14, .46), (.16, -.11, .46), (.16, .11, .46), (.10, .14, .46)]], 'vest', .025); [box(.19, y, .13, .06, .08, .13, 'gear', .015) for y in (-.10, 0, .10)]; box(-.15, 0, .12, .07, .28, .36, 'vest', .025); [box(-.02, y, .10, .16, .05, .15, 'vest', .02) for y in (-.18, .18)]
            box(-.25, 0, .10, .17, .27, .36, 'gear', .05); box(-.345, 0, .16, .02, .20, .24, 'mark', .01); cyl((-.26, -.17, .50), (-.26, .17, .50), .06, 'mark', n=12, b=.015); cyl((-.20, .12, .46), (-.22, .13, .86), .007, 'gun', n=5, b=0)
            for s in (-1, 1): ball(0, s * .235, .43, .10, 'mark', (.95, .7, .95))
        elif A == 'legion':
            loft([[(.09, -.17, .08), (.17, -.13, .08), (.17, .13, .08), (.09, .17, .08)], [(.09, -.19, .48), (.18, -.12, .46), (.18, .12, .46), (.09, .19, .48)]], 'vest', .025); [box(.185, 0, .14 + i * .09, .02, .22, .045, 'gear', .008) for i in range(3)]; box(-.17, 0, .10, .12, .32, .38, 'vest', .04); [cyl((-.25, y, .10), (-.25, y, .44), .065, 'gear', n=14, b=.02) for y in (-.09, .09)]
            for s in (-1, 1): ball(0, s * .245, .47, .125, 'mark', (.95, .85, .75)); box(0, s * .275, .40, .16, .02, .05, 'vest', .005, rot=(s * -14, 0, 0))
            tube([(.13, .05, .60), (.22, .12, .50), (.16, .20, .34), (-.05, .24, .26), (-.20, .16, .26)], .022, 'gear')
        else:
            loft([[(.08, -.13, .06), (.15, -.09, .06), (.15, .09, .06), (.08, .13, .06)], [(.09, -.17, .40), (.17, -.12, .38), (.17, .12, .38), (.09, .17, .40)], [(.05, -.12, .54), (.10, -.07, .52), (.10, .07, .52), (.05, .12, .54)]], 'vest', .025); box(.172, 0, .30, .01, .10, .025, 'eye', 0); box(-.15, 0, .16, .09, .20, .32, 'vest', .035); box(-.20, 0, .20, .02, .03, .24, 'eye', 0); [box(0, s * .20, .38, .17, .065, .17, 'mark', .025, rot=(s * -14, 0, 0)) for s in (-1, 1)]; box(-.02, .235, .42, .09, .012, .05, 'mark', 0)
        if role == 'rocket':
            for y in ((-.09, .09) if A != 'spectre' else (0,)): cyl((-.36, y, .06), (-.36, y, .74), .055, 'vest' if A != 'legion' else 'gun', n=12, b=.01); cyl((-.36, y, .74), (-.36, y, .86), .050, 'mark', n=12, b=0, r2=.01)
        if role == 'engineer':
            box(-.34, 0, .08, .16, .36, .42, 'mark' if A == 'dawn' else 'gear', .04); cyl((-.36, -.12, .12), (-.36, -.12, .62), .06, 'gear' if A == 'dawn' else 'mark', n=12, b=.02); tube([(-.36, .10, .48), (-.34, .20, .72), (-.10, .28, .62), (.12, .24, .36)], .016, 'gun')
            if A == 'spectre': [tube([(-.34, s * .12, .48), (-.36, s * .32, .74), (-.10, s * .36, .92), (.08, s * .30, .84)], .020, 'vest') for s in (-1, 1)]; [ball(.09, s * .30, .84, .028, 'eye') for s in (-1, 1)]
        if role == 'warden':
            # Folded sandbags on the pack, thick shoulder plates, smoke canisters on the belt.
            for i in range(3): box(-.38, 0, .12 + i * .10, .13, .32, .085, 'suit', .035)
            for s in (-1, 1): box(0, s * .275, .33, .20, .045, .20, 'vest', .02, rot=(s * -12, 0, 0)); box(0, s * .300, .40, .15, .012, .05, 'mark', .003, rot=(s * -12, 0, 0))
            [cyl((.20, y, .00), (.20, y, .13), .036, 'gear', n=10, b=.008) for y in (-.16, .16)]; [cyl((.20, y, .13), (.20, y, .15), .030, 'mark', n=10, b=0) for y in (-.16, .16)]
        if role == 'torch':
            # Two fuel bottles with glowing valves, a hose over the shoulder, a high collar.
            for y in (-.115, .115): cyl((-.37, y, .06), (-.37, y, .56), .092, 'mark', n=18, b=.03); [cyl((-.37, y, z), (-.37, y, z + .03), .098, 'gun', n=18, b=0) for z in (.16, .42)]; ball(-.37, y, .62, .042, 'pilot')
            box(-.28, 0, .14, .05, .34, .34, 'gun', .015); tube([(-.37, .115, .60), (-.22, .28, .70), (.06, .30, .50), (.20, .18, .30)], .026, 'gun'); loft([[(-.14, -.15, .50), (-.14, .15, .50), (.06, .17, .50), (.06, -.17, .50)], [(-.19, -.19, .70), (-.19, .19, .70), (.02, .21, .62), (.02, -.21, .62)]], 'vest', .02)
        if role == 'marker':
            # Relay pack with two masts, folded beacons on the hip, a light strip on the shoulder.
            box(-.30, 0, .18, .13, .24, .34, 'gun', .025); [cyl((-.32, s * .09, .50), (-.36, s * .15, 1.02), .010, 'gun', n=6, b=0) for s in (-1, 1)]; [ball(-.36, s * .15, 1.03, .026, 'eye') for s in (-1, 1)]; box(-.37, 0, .30, .012, .16, .035, 'eye', 0)
            [cyl((-.10, s * .20, -.04), (-.10, s * .20, .12), .040, 'vest', n=12, b=.01) for s in (-1, 1)]; [ball(-.10, s * .20, .14, .030, 'eye') for s in (-1, 1)]
        # head
        with within((.02, 0, .60), (0, P.get('nod', 0) - lean * .7, P.get('look', 0) - twist)):
            cyl((0, 0, -.10), (0, 0, .03), .058, 'skin', n=12, b=0)
            if A == 'dawn':
                ball(.015, 0, .10, .105, 'skin', (1, .9, 1.1))
                if role == 'engineer': turned([(.20, 0), (.165, .015), (.155, .07), (.11, .13), (.001, .155)], 'hard', (0, 0, .12), n=20); box(.13, 0, .10, .02, .17, .06, 'gun', .01)
                else: turned([(.150, -.05), (.158, .0), (.150, .07), (.11, .125), (.001, .15)], 'vest', (-.01, 0, .125), n=20); turned([(.160, .005), (.163, .005), (.163, .03), (.160, .03)], 'mark', (-.01, 0, .125), n=20); box(.105, 0, .085, .03, .15, .055, 'gun', .01); [box(-.01, s * .15, .06, .08, .03, .09, 'gear', .012) for s in (-1, 1)]; box(.13, 0, .20, .05, .05, .04, 'gun', .008)
            elif A == 'legion':
                ball(.02, 0, .10, .115, 'gear', (1, .92, 1.1)); [cyl((.10, s * .048, .125), (.145, s * .055, .125), .036, 'gun', n=12, b=0) for s in (-1, 1)]; [cyl((.143, s * .055, .125), (.152, s * .056, .125), .027, 'eye', n=12, b=0) for s in (-1, 1)]; cyl((.10, 0, .05), (.20, 0, .015), .045, 'gun', n=14, b=.01)
                if role == 'engineer': loft([[(.13, -.13, -.04), (.13, .13, -.04), (.10, .14, .26), (.10, -.14, .26)], [(.17, -.12, -.03), (.17, .12, -.03), (.14, .13, .25), (.14, -.13, .25)]], 'vest', .02); box(.165, 0, .13, .01, .16, .045, 'eye', 0)
                turned([(.205, -.02), (.170, .01), (.160, .07), (.12, .135), (.001, .165)], 'vest', (-.01, 0, .13), n=20); box(-.01, 0, .285, .16, .022, .035, 'mark', .005)
            else:
                ball(.0, 0, .11, .128, 'vest', (1.12, .92, 1.12)); box(.085, 0, .085, .085, .20, .045, 'eye', .012); box(.06, 0, .0, .13, .13, .07, 'gear', .02); box(-.06, 0, .20, .20, .03, .05, 'mark', .01); role != 'engineer' and loft([[(-.12, -.15, .19), (-.12, .15, .19), (-.20, .20, -.14), (-.20, -.20, -.14)], [(-.15, -.13, .20), (-.15, .13, .20), (-.24, .18, -.14), (-.24, -.18, -.14)]], 'suit', .01)
    # greatcoat of the Legion: a skirt that follows the stride
    if A == 'legion':
        n = 14; f0, f1 = P['feet'][0], P['feet'][1]; sw = max(-.24, min(.24, (f0[0] + f1[0]) * .25)); sp = min(.16, abs(f0[0] - f1[0]) * .22); z1 = max(.12, hip.z - .50); ring = lambda rx, ry, z, dx: [(hip.x + dx + math.cos(2 * math.pi * i / n) * rx * (1 + .10 * (i % 2)), math.sin(2 * math.pi * i / n) * ry * (1 + .10 * (i % 2)), z) for i in range(n)]
        o = loft([ring(.145, .175, hip.z + .03, 0), ring(.20 + sp * .5, .22, (hip.z + z1) / 2, sw * .4 - .01), ring(.25 + sp, .25, z1, sw - .03)], 'suit', .01, caps=False)
    if A == 'spectre' and role != 'engineer':
        b = C @ Vector((-.17, 0, .50)); w = P.get('sway', 0); d = Vector((-.10 - abs(w), w * .5, -.72)) if P.get('cape', 1) else Vector((-.03, 0, -.5)); loft([[(b.x, -.17, b.z), (b.x, .17, b.z), (b.x + .02, .17, b.z), (b.x + .02, -.17, b.z)], [(b.x + d.x * .5, -.20, b.z + d.z * .5), (b.x + d.x * .5, .20, b.z + d.z * .5), (b.x + d.x * .5 + .02, .20, b.z + d.z * .5), (b.x + d.x * .5 + .02, -.20, b.z + d.z * .5)], [(b.x + d.x, -.17 + d.y, b.z + d.z), (b.x + d.x, .17 + d.y, b.z + d.z + .05), (b.x + d.x + .02, .17 + d.y, b.z + d.z + .05), (b.x + d.x + .02, -.17 + d.y, b.z + d.z)]], 'suit', .006)
    # arms and weapon
    make = WEAPON[P.get('arm') if P.get('arm') and not (P['arm'] == 'tripod' and role == 'rocket') else role]
    if P.get('gun'):
        at, rot = P['gun']
        if role == 'rocket' and P.get('aim'): at = tuple(Vector(at) + Vector(P.get('tube', (-.10, -.05, -.10))))
        with within(at, rot): g = tool(A, True) if role == 'engineer' and P.get('lit') else make(A)
        W = Matrix.Translation(Vector(at)) @ euler(rot); hands = (W @ Vector(g[1]), W @ Vector(g[0]))
    else:
        hands = [Vector(h) for h in P['hands']]
        if P.get('drop'):
            with within(*P['drop']): make(A)
    for s, hand in ((1, hands[0]), (-1, hands[1])):
        sh = C @ Vector((0, s * .215 * wide, .465)); e = joint(sh, hand, .285, .27, P.get('elbow', (-.35, s * .55, -1))); capsule(sh, e, .066 * wide, 'suit', .052 * wide); capsule(e, hand, .052 * wide, 'suit' if A != 'spectre' else 'vest', .040); ball(*hand, .048, 'gear')


def run(p):
    feet = []
    for q in (p, p + .5):
        q %= 1
        if q < .42: t = q / .42; feet.append((.40 - .82 * t, 0, max(0, (t - .72) * .22), 40 * max(0, t - .6) - 10 * max(0, .2 - t)))
        else: t = (q - .42) / .58; feet.append((-.42 + .82 * (t * t * (3 - 2 * t)), 0, .07 + .30 * math.sin(math.pi * min(1, t * 1.05)), 52 * (1 - t) ** 1.2 - 14 * t))
    f = [(a[0], (.10 if i == 0 else -.10), a[2], a[3]) for i, a in enumerate(feet)]; b = abs(math.sin(2 * math.pi * p)); w = math.sin(2 * math.pi * p)
    return dict(hip=(0, 0, .90 + .045 * b), lean=15, twist=9 * w, feet=f, gun=((.20, -.05 + .02 * w, 1.12 + .03 * b), (0, -16 + 4 * w, 42)), sway=.12 * w)


POSES = {
    'idle': dict(feet=((.07, .13, 0, 0), (-.06, -.13, 0, 0)), lean=5, gun=((.18, -.08, 1.14), (0, 26, 34)), look=6),
    **{f'run{i}': run(i / 8) for i in range(8)},
    'aim': dict(hip=(-.02, 0, .91), feet=((.24, .13, 0, 0), (-.24, -.16, 0, 14)), lean=9, twist=14, gun=((.27, -.10, 1.40), (0, 0, 0)), aim=1, nod=4),
    'kick': dict(hip=(-.05, 0, .91), feet=((.24, .13, 0, 0), (-.24, -.16, 0, 14)), lean=2, twist=8, gun=((.20, -.10, 1.43), (0, -5, 0)), aim=1, nod=0),
    'kneel': dict(hip=(-.06, 0, .54), feet=((.30, .15, 0, 0), (-.46, -.13, .03, 58)), pole=((1, .1, .3), (1, 0, -.9)), lean=10, twist=12, gun=((.24, -.10, 1.00), (0, 0, 0)), aim=1, cape=1, lit=1),
    'kneelkick': dict(hip=(-.09, 0, .54), feet=((.30, .15, 0, 0), (-.46, -.13, .03, 58)), pole=((1, .1, .3), (1, 0, -.9)), lean=3, twist=8, gun=((.17, -.10, 1.03), (0, -5, 0)), aim=1),
    'prone': dict(whole=((-.95, 0, .17), (0, 84, 0)), hip=(0, 0, .92), feet=((.06, .24, .02, -50), (.06, -.22, .02, -50)), lean=-9, gun=((.03, -.09, 1.72), (0, -90, 0)), nod=-52, aim=1, tube=(-.12, -.05, -.05), cape=0, elbow=(1, 0, -.2)),
    'pronekick': dict(whole=((-1.0, 0, .17), (0, 84, 0)), hip=(0, 0, .92), feet=((.06, .24, .02, -50), (.06, -.22, .02, -50)), lean=-12, gun=((.0, -.09, 1.66), (0, -93, 0)), nod=-50, aim=1, tube=(-.12, -.05, -.05), cape=0, elbow=(1, 0, -.2)),
    'crawl': dict(whole=((-.95, 0, .16), (0, 86, 0)), hip=(0, 0, .92), feet=((.10, .30, .34, -50), (.06, -.18, .02, -50)), pole=((.4, 1, 0), (1, 0, 0)), lean=-6, twist=6, gun=((.06, -.02, 1.62), (0, -90, 14)), nod=-46, cape=0, elbow=(1, 0, -.2)),
    'fall0': dict(hip=(-.06, 0, .84), feet=((.24, .13, 0, 0), (-.20, -.16, 0, 10)), lean=-16, twist=-22, nod=-18, hands=((.18, .52, 1.42), (.02, -.55, 1.30)), drop=((.38, -.30, 1.02), (20, 40, -20))),
    'fall1': dict(whole=((-.20, 0, .0), (0, -34, 0)), hip=(.02, 0, .70), feet=((.42, .16, .10, -10), (.18, -.18, .02, 0)), lean=-10, twist=-18, nod=-10, hands=((.20, .58, 1.36), (.10, -.62, 1.26)), drop=((.62, -.42, .42), (60, 40, -30))),
    'fall2': dict(whole=((.25, 0, .10), (0, -74, 0)), hip=(.0, 0, .88), feet=((.26, .18, .16, -10), (.12, -.22, .04, 0)), lean=4, twist=-8, nod=12, hands=((.06, .64, 1.50), (.02, -.62, 1.10)), cape=0),
    'fall3': dict(whole=((.32, 0, .13), (0, -88, 0)), hip=(.0, 0, .90), feet=((.30, .20, .30, 0), (.02, -.24, .02, 20)), lean=2, twist=-4, look=38, nod=8, hands=((.02, .60, 1.62), (.03, -.52, .92)), cape=0),
}
ORDER = list(POSES)
# Poses of the three infantry modes. They follow the common ones in every sheet of their army, except the engineers.
MODE = {
    'dawn': {
        'dig0': dict(hip=(-.06, 0, .78), feet=((.26, .17, 0, 0), (-.22, -.18, 0, 10)), lean=42, twist=10, nod=10, arm='shovel', gun=((.50, .0, .74), (0, 52, -8)), back=((-.16, .10, 1.26), (0, -60, 90))),
        'dig1': dict(hip=(-.06, 0, .82), feet=((.26, .17, 0, 0), (-.22, -.18, 0, 10)), lean=24, twist=34, nod=6, arm='shovel', gun=((.34, .18, 1.06), (0, 4, 38)), back=((-.16, .10, 1.28), (0, -60, 90))),
        'mg': dict(hip=(-.34, 0, .40), feet=((.16, .22, 0, 0), (-.70, -.16, .03, 60)), pole=((1, .5, .4), (1, 0, -.9)), lean=26, twist=4, nod=16, arm='tripod', gun=((.14, 0, .80), (0, 0, 0)), aim=1, tube=(.06, -.10, .0), cape=0),
        'mgkick': dict(hip=(-.37, 0, .40), feet=((.16, .22, 0, 0), (-.70, -.16, .03, 60)), pole=((1, .5, .4), (1, 0, -.9)), lean=22, twist=2, nod=14, arm='tripod', gun=((.10, 0, .815), (0, -2, 0)), aim=1, tube=(.04, -.10, .0), cape=0),
    },
    'legion': {
        'hip': dict(hip=(.02, 0, .86), feet=((.36, .16, 0, 0), (-.32, -.18, 0, 18)), lean=20, twist=-10, nod=2, gun=((.16, -.20, .98), (0, -4, 6)), aim=1, tube=(.06, .05, .22)),
        'hipkick': dict(hip=(-.01, 0, .87), feet=((.36, .16, 0, 0), (-.32, -.18, 0, 18)), lean=14, twist=-16, nod=0, gun=((.08, -.20, 1.00), (0, -9, 6)), aim=1, tube=(.06, .05, .22)),
        'throw0': dict(hip=(-.10, 0, .86), feet=((.30, .15, 0, 0), (-.34, -.18, 0, 12)), lean=-12, twist=-44, nod=-4, arm='grenade', gun=((-.36, -.42, 1.56), (0, -30, 0)), free=(.42, .26, 1.36), back=((.14, .24, 1.00), (0, 30, 60)), elbow=(-.5, 0, -.3)),
        'throw1': dict(hip=(.08, 0, .84), feet=((.38, .15, 0, 0), (-.36, -.18, .03, 34)), lean=26, twist=34, nod=6, arm='grenade', gun=((.62, -.16, 1.50), (0, 40, 0)), free=(-.10, .46, 1.02), back=((.10, .28, .96), (0, 30, 60)), elbow=(-.2, 0, -1)),
    },
    'spectre': {
        'lock': dict(hip=(-.20, 0, .30), feet=((.42, .24, 0, 0), (-.06, -.34, 0, 0)), pole=((.3, .5, 1), (.6, -.9, .8)), lean=20, twist=10, nod=10, gun=((.30, -.08, .78), (0, 0, 0)), aim=1, cape=0, tube=(-.10, -.05, -.10)),
        'lockkick': dict(hip=(-.24, 0, .30), feet=((.42, .24, 0, 0), (-.06, -.34, 0, 0)), pole=((.3, .5, 1), (.6, -.9, .8)), lean=12, twist=6, nod=6, gun=((.20, -.08, .82), (0, -6, 0)), aim=1, cape=0, tube=(-.10, -.05, -.10)),
        'plant': dict(hip=(-.10, 0, .48), feet=((.28, .17, 0, 0), (-.46, -.14, .03, 58)), pole=((1, .1, .3), (1, 0, -.9)), lean=44, twist=6, nod=16, arm='beacon', gun=((.52, .02, .04), (0, 0, 0)), back=((-.24, .0, 1.00), (0, -70, 90)), cape=1),
    },
}
ROLES = {'dawn': ('rifle', 'rocket', 'engineer', 'warden'), 'legion': ('rifle', 'rocket', 'engineer', 'torch'), 'spectre': ('rifle', 'rocket', 'engineer', 'marker')}
def posed(army, role): return ORDER + (list(MODE[army]) if role != 'engineer' else [])
def pose_of(army, pose): return POSES.get(pose) or MODE[army][pose]


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; want = args[1].split(',') if len(args) > 1 and args[1] else None; spp = int(args[2]) if len(args) > 2 else 12; only = [int(v) for v in args[3].split(',')] if len(args) > 3 and args[3] else None; some = args[4].split(',') if len(args) > 4 else None; os.makedirs(out, exist_ok=True)
    for army in CLOTH:
        for role in ROLES[army]:
            name = f'{army}-{role}'
            if want and not any(w in name for w in want): continue
            sheet = []; poses = [p for p in posed(army, role) if not some or p in some or 'mode' in some and p in MODE[army]]
            if not poses: continue
            for pose in poses:
                # Every pose is kept on disk, so a stopped render carries on where it was.
                done = os.path.join(out, f'{name}.{pose}.part.npy')
                if os.path.exists(done): sheet.append(np.load(done)); continue
                P = pose_of(army, pose); reset(spp); scene_ = bpy.context.scene; root = group(name); wardrobe(army); forge.ROOT = root
                if 'whole' in P:
                    with within(*P['whole']): person(army, role, P)
                else: person(army, role, P)
                if pose in ('fall2', 'fall3') and not P.get('drop'):
                    with within((.10, -.50, .05), (90, 0, -20)): WEAPON[role](army)
                tmp = os.path.join(out, f'{name}.{pose}.tmp.npy'); dirs = 16; cast(root, os.path.join(out, f'{name}.{pose}.shade.npy'), dirs)
                atlas(root, tmp, dirs, only); os.replace(tmp, done); sheet.append(np.load(done))
            np.save(os.path.join(out, name + '-cast.npy'), np.stack([np.load(os.path.join(out, f'{name}.{pose}.shade.npy')) for pose in poses]))
            np.save(os.path.join(out, name + '.npy'), np.stack(sheet)); [os.remove(os.path.join(out, f'{name}.{pose}.{k}.npy')) for pose in poses for k in ('part', 'shade')]; print('DONE', name, flush=True)


if __name__ == '__main__': main()
