# Blender workshop for the unit sprites: field-worn materials, detailed running gear and fittings, the game camera,
# direction atlases. Used by fleet.py and troops.py. Model space: x forward, y to the side, z up.
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Matrix

FW, FH, PX = 336, 280, 24.5      # frame size and pixels per model unit
ORIGIN = (168, 212.8)            # model origin inside the frame
SS = 2                           # render oversampling
scene = None
MATS, MESHES = {}, {}
ROOT = None
TILT = (.6, .8)                  # how much of the ground depth and of the height the camera sees
rnd = random.Random(7)


def rgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c] + [1]


# Where sunlight travels: right, a little toward the player, down. Every shadow in the game follows this line.
SUN = (.95, -.45, -1.0)


def reset(samples=16, seed=7, sun=3.3, sky=.62):
    global scene, ROOT
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; MATS.clear(); MESHES.clear(); rnd.seed(seed)
    r = scene.render; r.engine = 'CYCLES'; r.film_transparent = True; r.use_persistent_data = True
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'
    c = scene.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = False; c.use_denoising = False
    c.max_bounces = 3; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transparent_max_bounces = 4; c.filter_width = 1.0; c.sample_clamp_indirect = 2; c.sample_clamp_direct = 12
    v = scene.view_settings; v.view_transform = 'Standard'; v.look = 'None'; v.exposure = .0; v.gamma = 1.0
    # Clear midday: a hard white sun from behind the left shoulder of the model, an even pale sky, a little light from the grass.
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; n = w.node_tree; bg = n.nodes['Background']
    geo = n.nodes.new('ShaderNodeNewGeometry'); sep = n.nodes.new('ShaderNodeSeparateXYZ'); ramp = n.nodes.new('ShaderNodeValToRGB'); mr = n.nodes.new('ShaderNodeMapRange')
    n.links.new(geo.outputs['Incoming'], sep.inputs[0]); n.links.new(sep.outputs[2], mr.inputs[0]); mr.inputs[1].default_value = 1; mr.inputs[2].default_value = -1; n.links.new(mr.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements; e[0].position = .30; e[0].color = rgb('#4b4a30'); e[1].position = .78; e[1].color = rgb('#b9cbe2'); m = ramp.color_ramp.elements.new(.52); m.color = rgb('#d9dde0')
    n.links.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = sky

    def lamp(e, to, col, ang, cast=True):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = rgb(col)[:3]; l.angle = ang; l.use_shadow = cast
        o = bpy.data.objects.new('s', l); scene.collection.objects.link(o); o.rotation_euler = Vector(to).to_track_quat('-Z', 'Y').to_euler()
    lamp(sun, SUN, '#fff6e6', .03)                                 # key
    lamp(sun * .30, (.62, .70, -.42), '#e8eefc', .6, False)        # soft fill on the faces that look at the player
    lamp(sun * .10, (-.8, .5, -.35), '#bcd2f2', .6, False)         # cool kicker from the right
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; o = bpy.data.objects.new('c', cam); scene.collection.objects.link(o); scene.camera = o
    a = math.asin(.6); o.rotation_euler = (math.pi / 2 - a, 0, 0); o.location = (0, -40 * math.cos(a), 40 * math.sin(a)); cam.clip_end = 200
    frame(FW, FH, ORIGIN, PX)


def frame(w, h, origin, px, ss=None):
    r = scene.render; s = ss or SS; r.resolution_x = int(w * s); r.resolution_y = int(h * s); r.resolution_percentage = 100
    cam = scene.camera.data; big = max(w, h); cam.ortho_scale = big / px; cam.shift_x = (w / 2 - origin[0]) / big; cam.shift_y = (origin[1] - h / 2) / big


# ---------------------------------------------------------------- materials
class Net:
    """Thin wrapper over a shader node tree. Every pattern runs in the space of the whole model, so paint flows across plates."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.N = s.t.nodes; s.L = s.t.links
        s.b = s.N['Principled BSDF']; s.tc = s.N.new('ShaderNodeTexCoord'); s.tc.object = ROOT; s.p = s.tc.outputs['Object']
        MATS[name] = s.m

    def link(s, v, i):
        if isinstance(v, bpy.types.NodeSocket): s.L.new(v, i)
        else: i.default_value = v

    def noise(s, scale, detail=4, stretch=None, rough=.55, warp=0):
        n = s.N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = warp
        if stretch:
            q = s.N.new('ShaderNodeMapping'); q.inputs['Scale'].default_value = stretch; s.L.new(s.p, q.inputs[0]); s.L.new(q.outputs[0], n.inputs['Vector'])
        else: s.L.new(s.p, n.inputs['Vector'])
        return n.outputs[0]

    def ramp(s, v, a, b, lo=0, hi=1):
        r = s.N.new('ShaderNodeMapRange'); r.inputs[1].default_value = a; r.inputs[2].default_value = b; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi; s.L.new(v, r.inputs[0]); return r.outputs[0]

    def math(s, op, a, b=0.0, clamp=False):
        n = s.N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp; s.link(a, n.inputs[0]); s.link(b, n.inputs[1]); return n.outputs[0]

    def mix(s, f, a, b, mode='MIX'):
        x = s.N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode; s.link(f, x.inputs[0]); s.link(a, x.inputs[6]); s.link(b, x.inputs[7]); return x.outputs[2]

    def ao(s, dist=.4, samples=4):
        n = s.N.new('ShaderNodeAmbientOcclusion'); n.samples = samples; n.inputs['Distance'].default_value = dist; return s.math('SUBTRACT', 1.0, n.outputs['AO'])

    def edge(s, r=.05):
        bv = s.N.new('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = r; g = s.N.new('ShaderNodeNewGeometry')
        d = s.N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; s.L.new(bv.outputs[0], d.inputs[0]); s.L.new(g.outputs['Normal'], d.inputs[1]); return s.ramp(d.outputs['Value'], .985, .82)

    def z(s):
        q = s.N.new('ShaderNodeSeparateXYZ'); s.L.new(s.p, q.inputs[0]); return q.outputs[2]

    def up(s):
        g = s.N.new('ShaderNodeNewGeometry'); q = s.N.new('ShaderNodeSeparateXYZ'); s.L.new(g.outputs['Normal'], q.inputs[0]); return q.outputs[2]


def coat(name, base, tones=(), camo='blob', scale=.62, rough=.5, metal=.0, wear=.5, chip='#2b2925', grime=.35, dust=.18, dirt='#7d6a45', vary=.06, bump=0, army=None, bands=(), roof=(), edge='#e9e6da'):
    """Vehicle paint: calm plates, army colour in whole panels, a light line along every edge, black seams, a little road dust.
    bands: (z0, z1, x0, x1) paints upright faces between two heights. roof: (x0, x1, y0, y1) paints faces that look up."""
    n = Net(name); col = rgb(base)
    for i, c in enumerate(tones):
        if camo == 'splinter':
            v = n.N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = scale * 1.25; q = n.N.new('ShaderNodeMapping'); q.inputs['Location'].default_value = (3.1 * i + 1.7, 5.3 * i, 0); q.inputs['Scale'].default_value = (1, 1.35, .7)
            n.L.new(n.p, q.inputs[0]); n.L.new(q.outputs[0], v.inputs['Vector']); sp = n.N.new('ShaderNodeSeparateColor'); n.L.new(v.outputs['Color'], sp.inputs[0]); m = n.ramp(sp.outputs[i], .54, .56)
        else:
            q = n.N.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = scale * (1 + .22 * i); q.inputs['Detail'].default_value = 1.6; q.inputs['Distortion'].default_value = .7
            k = n.N.new('ShaderNodeMapping'); k.inputs['Location'].default_value = (7.3 * i + 2, 3.9 * i, 1.3 * i); n.L.new(n.p, k.inputs[0]); n.L.new(k.outputs[0], q.inputs['Vector']); m = n.ramp(q.outputs[0], .535, .56)
        col = n.mix(m, col, rgb(c))
    if army and (bands or roof):
        xyz = n.N.new('ShaderNodeSeparateXYZ'); n.L.new(n.p, xyz.inputs[0]); x, y, z = xyz.outputs; up = n.up(); flat = n.ramp(up, .80, .72); top = n.ramp(up, .72, .80); ay = n.math('ABSOLUTE', y); total = 0.0
        def span(v, lo, hi): return n.math('MULTIPLY', n.ramp(v, lo - .012, lo + .012), n.ramp(v, hi + .012, hi - .012))
        for z0, z1, x0, x1 in bands: total = n.math('MAXIMUM', total, n.math('MULTIPLY', flat, n.math('MULTIPLY', span(z, z0, z1), span(x, x0, x1))))
        for x0, x1, y0, y1 in roof: total = n.math('MAXIMUM', total, n.math('MULTIPLY', top, n.math('MULTIPLY', span(x, x0, x1), span(ay, y0, y1))))
        col = n.mix(total, col, rgb(army))
    if vary:
        oi = n.N.new('ShaderNodeObjectInfo'); v = n.ramp(oi.outputs['Random'], 0, 1, 1 - vary, 1 + vary); cb = n.N.new('ShaderNodeCombineColor')
        for i in range(3): n.L.new(v, cb.inputs[i])
        col = n.mix(1.0, col, cb.outputs[0], 'MULTIPLY')
    g = n.ramp(n.noise(5, 4), .3, .7, .88, 1.12); cb = n.N.new('ShaderNodeCombineColor')
    for i in range(3): n.L.new(g, cb.inputs[i])
    col = n.mix(1.0, col, cb.outputs[0], 'MULTIPLY')
    ro = rough
    if grime:
        streak = n.math('MULTIPLY', n.ramp(n.noise(2.6, 5, (3.4, 3.4, .28)), .54, .76), grime * .5); col = n.mix(streak, col, rgb('#1d1a14'))
    if dust:
        d = n.math('MULTIPLY', n.math('MULTIPLY', n.ramp(n.z(), 1.1, .1), n.ramp(n.noise(2.1, 5), .30, .66), True), dust, True); col = n.mix(d, col, rgb(dirt)); ro = n.math('ADD', rough, n.math('MULTIPLY', d, .3), True)
    col = n.mix(n.math('MULTIPLY', n.ao(.16), 1.7, True), col, rgb('#050506'))
    if wear:
        e = n.edge(.045); k = n.math('MULTIPLY', e, n.ramp(n.noise(7, 5), .50, .60)); col = n.mix(n.math('MULTIPLY', e, .42 * wear, True), col, rgb(edge)); col = n.mix(n.math('MULTIPLY', k, wear * .6, True), col, rgb(chip))
    n.link(col, n.b.inputs['Base Color']); n.link(ro, n.b.inputs['Roughness']); n.b.inputs['Metallic'].default_value = metal
    if bump:
        bp = n.N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .04; n.L.new(n.noise(13, 5), bp.inputs['Height']); n.L.new(bp.outputs[0], n.b.inputs['Normal'])
    return n.m


def metal(name, color, rough=.42, rust=.3, edge='#c9c2b2', dust=.4, dirt='#7d6a4c', m=.75):
    n = Net(name); col = n.mix(n.ramp(n.noise(5, 6), .35, .7), [c * .62 for c in rgb(color)[:3]] + [1], rgb(color))
    col = n.mix(n.math('MULTIPLY', n.ramp(n.noise(3.1, 6), .52, .7), rust, True), col, rgb('#5b3318')); col = n.mix(n.math('MULTIPLY', n.ao(.25), 1.1, True), col, rgb('#0e0c0a'))
    if dust: col = n.mix(n.math('MULTIPLY', n.ramp(n.noise(4.2, 5), .42, .68), dust, True), col, rgb(dirt))
    col = n.mix(n.math('MULTIPLY', n.edge(.04), .7), col, rgb(edge))
    n.link(col, n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value = rough; n.b.inputs['Metallic'].default_value = m; return n.m


def plain(name, color, rough=.6, m=0.0, bump=0, grime=.6, spec=.5):
    n = Net(name); col = rgb(color); col = n.mix(n.ramp(n.noise(6, 5), .3, .72), [c * .7 for c in col[:3]] + [1], [min(1, c * 1.15) for c in col[:3]] + [1])
    if grime: col = n.mix(n.math('MULTIPLY', n.ao(.3), grime * 1.4, True), col, rgb('#100d0a'))
    n.link(col, n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value = rough; n.b.inputs['Metallic'].default_value = m; n.b.inputs['Specular IOR Level'].default_value = spec
    if bump:
        bp = n.N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .05; n.L.new(n.noise(9, 5), bp.inputs['Height']); n.L.new(bp.outputs[0], n.b.inputs['Normal'])
    return n.m


def glow(name, color, power):
    n = Net(name); n.b.inputs['Base Color'].default_value = rgb(color); n.b.inputs['Emission Color'].default_value = rgb(color); n.b.inputs['Emission Strength'].default_value = power; return n.m


# ---------------------------------------------------------------- primitives
def group(name='g', parent=None):
    global ROOT; o = bpy.data.objects.new(name, None); scene.collection.objects.link(o); o.parent = parent; ROOT = o; return o


class within:
    """Build the next parts inside a child frame: with within(at=(x,y,z), rot=(..)) as g: ..."""
    def __init__(s, at=(0, 0, 0), rot=(0, 0, 0), scale=1): s.a, s.r, s.k = at, rot, scale
    def __enter__(s):
        s.old = ROOT; g = group('f', ROOT); g.location = s.a; g.rotation_euler = [math.radians(v) for v in s.r]; g.scale = (s.k,) * 3 if isinstance(s.k, (int, float)) else s.k; return g
    def __exit__(s, *a):
        global ROOT; ROOT = s.old


def put(me, mat, loc=(0, 0, 0), rot=None):
    o = bpy.data.objects.new('m', me); scene.collection.objects.link(o); o.parent = ROOT; o.location = loc
    if rot is not None: o.rotation_euler = rot
    if mat and not me.materials: me.materials.append(MATS[mat])
    return o


def mesh(verts, faces, mat, b=.04, seg=2, smooth=False):
    me = bpy.data.meshes.new('m'); me.from_pydata(verts, [], faces); me.update(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = put(me, mat)
    if b:
        d = o.modifiers.new('b', 'BEVEL'); d.width = b; d.segments = seg; d.limit_method = 'ANGLE'; d.angle_limit = math.radians(34)
    return o


def box(x, y, z, lx, ly, lz, mat, b=.035, rot=(0, 0, 0), top=(1, 1), shift=(0, 0)):
    """Centre x,y, base z. `top` scales the upper face, `shift` slides it."""
    a, c = lx / 2, ly / 2; q = ((-a, -c), (a, -c), (a, c), (-a, c))
    o = mesh([(px, py, 0) for px, py in q] + [(px * top[0] + shift[0], py * top[1] + shift[1], lz) for px, py in q], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, b)
    o.location = (x, y, z); o.rotation_euler = [math.radians(v) for v in rot]; return o


def loft(rings, mat, b=.05, smooth=False, caps=True, ring=False):
    """Join outlines of equal length, each [(x,y,z)...]."""
    n = len(rings[0]); v = [p for r in rings for p in r]; f = []
    for k in range(len(rings) - 1): f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    m = (len(rings) - 1) * n
    if ring: f += [(m + i, m + (i + 1) % n, (i + 1) % n, i) for i in range(n)]
    elif caps: f += [tuple(range(n)), tuple(range(m, m + n))]
    return mesh(v, f, mat, b, 2, smooth)


def slab(profile, w, mat, b=.05, y=0, taper=None):
    """Side profile [(x,z)...] across y. taper(x,z) gives the half width there."""
    h = taper or (lambda x, z: w / 2); return loft([[(x, y - h(x, z), z) for x, z in profile], [(x, y + h(x, z), z) for x, z in profile]], mat, b)


def plan(outline, z0, z1, mat, b=.05, top=1.0, shift=(0, 0)): return loft([[(x, y, z0) for x, y in outline], [(x * top + shift[0], y * top + shift[1], z1) for x, y in outline]], mat, b)


def mirror(pts): return pts + [(x, -y) for x, y in reversed(pts) if abs(y) > 1e-6]


def cyl(p, q, r, mat, r2=None, n=20, b=.02, smooth=True):
    p, q = Vector(p), Vector(q); d = q - p; r2 = r if r2 is None else r2; t = d.to_track_quat('Z', 'Y').to_matrix(); v = []
    for c, rad in ((p, r), (q, r2)): v += [tuple(c + t @ Vector((math.cos(2 * math.pi * i / n) * rad, math.sin(2 * math.pi * i / n) * rad, 0))) for i in range(n)]
    o = mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, b)
    if smooth:
        for f in o.data.polygons: f.use_smooth = len(f.vertices) == 4
    return o


def turned(prof, mat, at=(0, 0, 0), axis=(0, 0, 1), n=28, smooth=True):
    """Lathe a profile [(radius, height)...] round an axis. A profile that stays off the axis closes into a ring."""
    t = Vector(axis).to_track_quat('Z', 'Y').to_matrix(); a = Vector(at)
    rings = [[tuple(a + t @ Vector((math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r, h))) for i in range(n)] for r, h in prof]; o = loft(rings, mat, 0, ring=len(prof) > 3 and prof[0][0] > .05 and prof[-1][0] > .05)
    if smooth:
        for f in o.data.polygons: f.use_smooth = len(f.vertices) == 4
        o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(35)
    return o


def ball(x, y, z, r, mat, squash=(1, 1, 1)):
    if 'ball' not in MESHES:
        me = bpy.data.meshes.new('s'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1); bm.to_mesh(me); bm.free()
        for f in me.polygons: f.use_smooth = True
        MESHES['ball'] = me
    me = MESHES['ball'].copy(); o = put(me, mat, (x, y, z)); o.scale = (r * squash[0], r * squash[1], r * squash[2]); return o


def tube(points, r, mat, n=8):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 2; s = cu.splines.new('POLY'); s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    s.use_smooth = True; cu.materials.append(MATS[mat]); o = bpy.data.objects.new('t', cu); scene.collection.objects.link(o); o.parent = ROOT; return o


def S(f):
    for s in (-1, 1): f(s)


# ---------------------------------------------------------------- running gear
def links(path, w, side, pitch=.2, mat='track', horn=True, thick=.085):
    """Real track: separate shoes laid along a closed path [(x,z)...]."""
    seg = [(Vector(a), Vector(path[(i + 1) % len(path)])) for i, a in enumerate(path)]; total = sum((b - a).length for a, b in seg); n = max(8, round(total / pitch)); step = total / n
    key = ('link', round(w, 3), mat, thick)
    if key not in MESHES:
        bm = bmesh.new()
        def add(cx, cy, cz, sx, sy, sz):
            r = bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=r['verts']); bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=r['verts'])
        add(0, 0, 0, pitch * .80, w * .94, thick); add(0, 0, -thick * .75, pitch * .30, w, thick * .7)          # shoe and grouser
        for s in (-1, 1): add(pitch * .42, s * w * .36, 0, pitch * .42, w * .13, thick * .8)
        if horn: add(0, 0, thick * 1.1, pitch * .34, w * .10, thick * 1.7)
        me = bpy.data.meshes.new('link'); bm.to_mesh(me); bm.free(); me.materials.append(MATS[mat]); MESHES[key] = me
    k = 0; left = 0.0; pos = 0.0
    for i in range(n):
        want = i * step
        while pos + (seg[k][1] - seg[k][0]).length < want: pos += (seg[k][1] - seg[k][0]).length; k += 1
        a, b = seg[k]; d = (b - a).normalized(); p = a + d * (want - pos)
        put(MESHES[key], None, (p.x, side, p.y), (0, -math.atan2(d.y, d.x), 0))


def arc(cx, cz, r, a0, a1, n=7): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def roadwheel(x, y, z, r, w, side, mat='hull', style='dish'):
    for off in (-.27, .27):
        cyl((x, y + off * w - w * .19, z), (x, y + off * w + w * .19, z), r, 'rubber', n=26, b=.02)
    o = y + side * w * .47
    turned([(r * .80, 0), (r * .78, .035), (r * .60, -.01), (r * .34, -.02), (r * .30, .06), (r * .12, .075), (0.001, .075)], mat, (x, o - side * .01, z), (0, side, 0), 24)
    if style == 'spoke':
        for i in range(6): a = i * math.pi / 3; cyl((x + math.cos(a) * r * .22, o + side * .03, z + math.sin(a) * r * .22), (x + math.cos(a) * r * .72, o + side * .02, z + math.sin(a) * r * .72), .035, mat, n=6, b=0)
    for i in range(8): a = i * math.pi / 4 + .2; cyl((x + math.cos(a) * r * .46, o, z + math.sin(a) * r * .46), (x + math.cos(a) * r * .46, o + side * .035, z + math.sin(a) * r * .46), .022, 'steel', n=6, b=0)


def running_gear(y, x0, x1, side, w=.62, h=1.08, wheels=7, r=.33, drive='rear', mat='hull', skirt=None, lift=.0, style='dish', rise=.42):
    """Sprocket, idler, road wheels, return rollers and a linked belt that sags between them."""
    rs = .33; g = .10 + lift; zs = rise + rs; xa, xb = x0 + rs + .08, x1 - rs - .08; top = zs + rs + .02
    path = arc(xb, zs, rs + .05, 90, -38) + [(x1 - rs * 2 - .22, g)] + [(x0 + rs * 2 + .22, g)] + arc(xa, zs, rs + .05, 218, 90)
    n = 9
    for i in range(1, n): t = i / n; path.append((xa + (xb - xa) * t, top + .03 - .055 * abs(math.sin(t * math.pi * 4))))
    links(path, w, y, mat='track')
    box((x0 + x1) / 2, y - side * w * .5, g + .1, x1 - x0 - 1.0, .10, top - g - .2, 'shade', 0)
    a, b = x0 + rs * 2 + .28, x1 - rs * 2 - .28
    for i in range(wheels): roadwheel(a + (b - a) * i / (wheels - 1), y, g + .045 + r, r, w * .86, side, mat, style)
    for x, d in ((xa, drive == 'rear'), (xb, drive != 'rear')):
        cyl((x, y - w * .3, zs), (x, y + w * .3, zs), rs * .92, 'steel' if d else 'rubber', n=22, b=.02); turned([(rs * .86, 0), (rs * .8, .04), (rs * .45, 0), (rs * .36, .09), (.001, .09)], mat, (x, y + side * w * .36, zs), (0, side, 0), 20)
        if d:
            for i in range(12): t = i * math.pi / 6; box(x + math.cos(t) * rs, y, zs + math.sin(t) * rs - .04, .07, w * .7, .08, 'steel', .01, rot=(0, -math.degrees(t), 0))
    for i in range(3): x = a + (b - a) * (i + .5) / 3; cyl((x, y - w * .3, top - .12), (x, y + side * w * .42, top - .12), .09, 'steel', n=12, b=.01)


def tyre(x, y, r=.58, w=.46, side=1, mat='hull2', z=None, lugs=18, hub=.58):
    z = r if z is None else z; s = side
    turned([(r * .62, -w / 2), (r * .9, -w / 2), (r, -w * .34), (r, w * .34), (r * .9, w / 2), (r * .62, w / 2)], 'rubber', (x, y, z), (0, 1, 0), 30)
    for i in range(lugs):
        a = 2 * math.pi * i / lugs
        for q in (-1, 1): box(x + math.cos(a + q * .05) * r * .99, y + q * w * .24, z + math.sin(a + q * .05) * r * .99 - .03, .09, w * .4, .07, 'rubber', .01, rot=(0, -math.degrees(a) + 90, q * 16))
    o = y + s * w / 2; turned([(r * .64, -.02), (r * hub, .02), (r * hub * .86, -.05), (r * .30, -.03), (r * .24, .07), (.001, .08)], mat, (x, o, z), (0, s, 0), 24)
    for i in range(8): a = math.pi * i / 4; cyl((x + math.cos(a) * r * .40, o - s * .05, z + math.sin(a) * r * .40), (x + math.cos(a) * r * .40, o + s * .02, z + math.sin(a) * r * .40), .028, 'steel', n=6, b=0)


# ---------------------------------------------------------------- fittings
def bolts(pts, r=.022, mat='steel', up=(0, 0, 1)):
    for p in pts: q = Vector(p); cyl(q, q + Vector(up) * .03, r, mat, n=6, b=0)


def hatch(x, y, z, r=.33, mat='hull2', scopes=6, open_=False):
    turned([(r * 1.16, 0), (r * 1.14, .10), (r * 1.0, .12), (r * .97, .08)], mat, (x, y, z), n=26); turned([(r * .94, .06), (r * .9, .13), (r * .3, .17), (.001, .17)], mat, (x, y, z), n=26)
    box(x - r * .2, y, z + .15, r * .7, .05, .05, 'steel', .01); box(x - r * 1.0, y, z + .05, .1, r * .7, .08, 'steel', .02)
    for i in range(scopes): a = math.radians(-70 + 140 * i / max(1, scopes - 1)); box(x + math.cos(a) * r * 1.12, y + math.sin(a) * r * 1.12, z + .06, .07, .13, .10, 'glass', .01, rot=(0, 0, math.degrees(a)))


def scope(x, y, z, l=.24, w=.24, h=.26, mat='hull2', lens='glass'): box(x, y, z, l, w, h, mat, .03, top=(.86, .9)); box(x + l * .47, y, z + h * .30, .04, w * .66, h * .46, lens, .01)


def headlight(x, y, z, r=.10, guard=True):
    cyl((x - .14, y, z), (x, y, z), r * 1.25, 'dark', n=14, b=.01); cyl((x, y, z), (x + .02, y, z), r, 'lamp', n=14, b=0)
    if guard: tube([(x - .1, y - r * 1.7, z - r), (x + .07, y - r * 1.6, z + r), (x + .07, y + r * 1.6, z + r), (x - .1, y + r * 1.7, z - r)], .016, 'dark')


def aerial(x, y, z, h=1.5, lean=-.3, tip=None): cyl((x, y, z), (x, y, z + .13), .055, 'dark', n=8, b=0); cyl((x, y, z + .1), (x + lean, y, z + h), .017, 'dark', n=6, b=0, r2=.010); tip and ball(x + lean, y, z + h, .035, tip)


def smokes(x, y, z, side, n=4, gap=.15, tilt=.18):
    box(x + (n - 1) * gap / 2, y - side * .04, z - .05, n * gap + .04, .07, .08, 'dark', .01)
    for i in range(n): cyl((x + i * gap, y, z), (x + i * gap + .06, y + side * .20, z + tilt), .062, 'dark', n=10, b=.01); cyl((x + i * gap + .055, y + side * .19, z + tilt * .96), (x + i * gap + .062, y + side * .206, z + tilt * 1.03), .044, 'void', n=10, b=0)


def bin_(x, y, z, lx, ly, lz, mat='hull2', straps=2, rot=(0, 0, 0)):
    with within((x, y, z), rot):
        box(0, 0, 0, lx, ly, lz, mat, .035); box(0, 0, lz * .72, lx + .02, ly + .02, .03, 'shade', .005)
        for i in range(straps): u = lx * ((i + .5) / straps - .5); box(u, 0, 0, .05, ly + .035, lz + .02, 'dark', .008)


def roll(x, y, z, l, r, mat='canvas', axis='y'):
    d = Vector((0, l / 2, 0)) if axis == 'y' else Vector((l / 2, 0, 0)); c = Vector((x, y, z)); cyl(c - d, c + d, r, mat, n=16, b=.03)
    for k in (-.6, .6): cyl(c + d * (k - .06), c + d * (k + .06), r * 1.06, 'dark', n=16, b=0)


def can(x, y, z, mat='hull2', rot=0): box(x, y, z, .17, .34, .42, mat, .035, rot=(0, 0, rot)); box(x, y, z + .42, .06, .2, .05, 'dark', .01, rot=(0, 0, rot))


def grille(x, y, z, lx, ly, n=9, mat='dark', rim='hull2', along='x'):
    box(x, y, z, lx, ly, .03, 'void', 0)
    for i in range(n):
        if along == 'x': box(x - lx / 2 + lx * (i + .5) / n, y, z + .015, lx / n * .55, ly * .96, .05, mat, .006, rot=(0, 30, 0))
        else: box(x, y - ly / 2 + ly * (i + .5) / n, z + .015, lx * .96, ly / n * .55, .05, mat, .006, rot=(-30, 0, 0))
    for s in (-1, 1): box(x, y + s * ly / 2, z, lx + .1, .07, .085, rim, .015); box(x + s * lx / 2, y, z, .07, ly + .1, .085, rim, .015)


def fan(x, y, z, r, mat='hull2', blades=9):
    turned([(r * 1.12, 0), (r * 1.1, .09), (r * .98, .09), (r * .96, 0)], mat, (x, y, z), n=28); cyl((x, y, z), (x, y, z + .015), r * .97, 'void', n=24, b=0); cyl((x, y, z), (x, y, z + .08), r * .24, 'steel', n=12, b=.01)
    for i in range(blades): a = 360 * i / blades; m = math.radians(a); box(x + math.cos(m) * r * .58, y + math.sin(m) * r * .58, z + .03, r * .72, r * .22, .02, 'steel', .004, rot=(24, 0, a))


def pipe(points, r, mat='rust', mouth=True):
    tube(points, r, mat)
    if mouth: a, b = Vector(points[-2]), Vector(points[-1]); d = (b - a).normalized(); cyl(b - d * .10, b, r * 1.22, mat, n=14, b=.01); cyl(b - d * .02, b + d * .008, r * .86, 'void', n=14, b=0)


def cable(points, r=.028): tube(points, r, 'steel'); [cyl((p[0] - .05, p[1], p[2]), (p[0] + .05, p[1], p[2]), r * 1.9, 'steel', n=8, b=.005) for p in (points[0], points[-1])]


def shovel(x, y, z, l=.95, rot=0):
    with within((x, y, z), (0, 0, rot)): cyl((-l / 2, 0, .03), (l * .25, 0, .03), .024, 'wood', n=8, b=0); box(l * .38, 0, .01, l * .28, .17, .03, 'steel', .01, top=(.9, .7))


def gun(base, tip, r=.05, mat='dark', body=None, brake=True, sleeve=True):
    a, b = Vector(base), Vector(tip); d = b - a; cyl(a, b, r, mat, n=12, b=.004)
    if sleeve: cyl(a, a + d * .42, r * 1.7, mat, n=12, b=.01)
    if brake: cyl(a + d * .90, b, r * 1.6, mat, n=12, b=.006); u = d.normalized(); cyl(b - u * .02, b + u * .006, r * .85, 'void', n=10, b=0)


def machinegun(x, y, z, l=1.1, yaw=0, shield=None):
    with within((x, y, z), (0, 0, yaw)):
        cyl((0, 0, 0), (0, 0, .2), .05, 'dark', n=10, b=.01); box(-.05, 0, .17, .46, .12, .15, 'dark', .02); gun((.15, 0, .25), (l, 0, .27), .025, 'dark'); box(-.02, .13, .12, .2, .13, .2, 'hull2', .015)
        if shield: box(.16, 0, .08, .05, .52, .36, shield, .02, rot=(0, -12, 0))


def decal_bar(x, y, z, lx, ly, mat='team', rot=(0, 0, 0), h=.012): return box(x, y, z, lx, ly, h, mat, 0, rot=rot)


# ---------------------------------------------------------------- rendering
def shot():
    p = os.path.join(bpy.app.tempdir, 'f.png'); scene.render.filepath = p; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p, check_existing=False); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1]


def shrink(a, k=None):
    k = k or SS; h, w = a.shape[0] // k, a.shape[1] // k; a = a.copy(); a[..., :3] *= a[..., 3:]; a = a.reshape(h, k, w, k, 4).mean((1, 3)); a[..., :3] /= np.maximum(a[..., 3:], 1e-5); return a


def clean_shadow(a, keep=.86):
    """Keep the cast shadow, drop the faint sky occlusion that would tint the whole frame."""
    dark = a[..., :3].max(-1) < .025; al = a[..., 3]; a = a.copy(); a[..., 3] = np.where(dark, np.clip((al - .20) * keep, 0, .56), al); return a


def crisp(a, amount=.55):
    """Unsharp mask in linear light inside the silhouette: small rivets and seams survive the trip to the screen."""
    al = a[..., 3:4]; c = a[..., :3] * al; k = np.array([1, 4, 6, 4, 1], np.float32) / 16
    def blur(v):
        for ax in (0, 1): v = sum(np.roll(v, i - 2, ax) * k[i] for i in range(5))
        return v
    soft = blur(c) / np.maximum(blur(al), 1e-4); a = a.copy(); solid = (al > .9); a[..., :3] = np.clip(np.where(solid, a[..., :3] + (a[..., :3] - soft) * amount, a[..., :3]), 0, 1); return a


def rim(a, strength=.55, color=(.03, .032, .03)):
    """A soft dark halo of one texel keeps small vehicles legible on any ground."""
    solid = np.clip((a[..., 3] - .6) / .3, 0, 1); g = np.zeros_like(solid)
    for dx, dy, k in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, .6), (-1, 1, .6), (1, -1, .6), (-1, -1, .6), (2, 0, .35), (-2, 0, .35), (0, 2, .35), (0, -2, .35)): g = np.maximum(g, np.roll(solid, (dy, dx), (0, 1)) * k)
    al = a[..., 3]; u = g * strength * (1 - al); out = al + u; c = (a[..., :3] * al[..., None] + np.array(color) * u[..., None]) / np.maximum(out, 1e-5)[..., None]; return np.dstack([c, out])


def ground_shadow():
    s = 30; me = bpy.data.meshes.new('p'); me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); o = bpy.data.objects.new('p', me); scene.collection.objects.link(o); o.is_shadow_catcher = True; return o


EARTHWORK = False                # dug soil melts into the ground: no dark outline


def finish(a): return crisp(a, .5) if EARTHWORK else rim(crisp(a, .7), .92, (.008, .008, .010))


def turn(root, f, dirs): root.rotation_euler = (0, 0, -2 * math.pi * f / dirs)


def crop(shadow=False):
    """Render only the part of the frame that holds the model."""
    bpy.context.view_layer.update(); xs, ys = [], []; cu, su = TILT
    for o in scene.objects:
        if o.type not in ('MESH', 'CURVE') or getattr(o, 'is_shadow_catcher', False) or o.hide_render: continue
        for c in o.bound_box: q = o.matrix_world @ Vector(c); xs.append(ORIGIN[0] + q.x * PX); ys.append(ORIGIN[1] - q.y * cu * PX - q.z * su * PX)
    r = scene.render; r.use_border = True; r.use_crop_to_border = False
    r.border_min_x = max(0, (min(xs) - 5) / FW); r.border_max_x = min(1, (max(xs) + 5) / FW); r.border_min_y = max(0, 1 - (max(ys) + 5) / FH); r.border_max_y = min(1, 1 - (min(ys) - 5) / FH)


def triangles():
    """Every face of the standing model in world space, as an array of (triangle, corner, xyz)."""
    dep = bpy.context.evaluated_depsgraph_get(); out = []
    for o in scene.objects:
        if o.type not in ('MESH', 'CURVE') or o.hide_render: continue
        e = o.evaluated_get(dep); me = e.to_mesh(); me.calc_loop_triangles(); n = len(me.vertices)
        if n and len(me.loop_triangles):
            v = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(n, 3); m = np.array(o.matrix_world, np.float32); v = v @ m[:3, :3].T + m[:3, 3]
            t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); out.append(v[t.reshape(-1, 3)])
        e.to_mesh_clear()
    return np.concatenate(out) if out else np.zeros((0, 3, 3), np.float32)


def umbra(tri, size, origin, px, tilt=.6, angle=0.0, over=4):
    """The true shadow: every face slides along the sunbeam to the ground. Returns coverage 0..255, size (w, h)."""
    from PIL import Image, ImageDraw
    c, s = math.cos(angle), math.sin(angle); x = tri[..., 0] * c - tri[..., 1] * s; y = tri[..., 0] * s + tri[..., 1] * c; z = np.maximum(tri[..., 2], 0)
    u = (origin[0] + (x + z * SUN[0]) * px) * over; v = (origin[1] - (y + z * SUN[1]) * tilt * px) * over; im = Image.new('L', (size[0] * over, size[1] * over)); d = ImageDraw.Draw(im)
    for p in np.stack([u, v], -1).reshape(-1, 6).tolist(): d.polygon(p, fill=255)
    return np.asarray(im.resize(size, Image.BOX), np.uint8)


CAST = (224, 150, 84, 92)        # half-size shadow frame: width, height, origin


def cast(root, path, dirs=32):
    turn(root, 0, dirs); bpy.context.view_layer.update(); tri = triangles(); w, h, ox, oy = CAST
    np.save(path, np.stack([umbra(tri, (w, h), (ox, oy), PX / 2, .6, -2 * math.pi * f / dirs) for f in range(dirs)]))


def atlas(root, path, dirs=32, only=None, each=None):
    """All directions of one part as raw pixels, one frame per row of the array. pack.py trims and packs them."""
    todo = list(range(dirs)) if only is None else only; out = np.zeros((len(todo), FH, FW, 4), np.uint8)
    for i, f in enumerate(todo): turn(root, f, dirs); each and each(); crop(); out[i] = (np.clip(finish(shrink(shot())), 0, 1) * 255 + .5).astype(np.uint8)
    np.save(path, out)
