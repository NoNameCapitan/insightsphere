# Blender kit for the game sprites: worn-metal materials, bevelled primitives, fixed game camera, direction atlases.
# Used by props.py: blender -b -P tools/art/props.py -- <outdir> [filter] [samples]
import bpy, math, os, random
from mathutils import Vector
import numpy as np

FW, FH, PX = 192, 160, 14.0      # frame size and pixels per model unit
ORIGIN = (96, 121.6)             # model origin inside the frame
SS = 2                           # render oversampling

scene = bpy.context.scene
MATS = {}
ROOT = None


def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c] + [1]


def reset(samples=20, sun=4.2, sky=1.0, tilt=.6):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global scene; scene = bpy.context.scene
    MATS.clear()
    r = scene.render; r.engine = 'CYCLES'; r.film_transparent = True
    r.use_persistent_data = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    c = scene.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = False; c.use_denoising = False
    c.max_bounces = 3; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transparent_max_bounces = 4; c.filter_width = 1.1
    c.sample_clamp_indirect = 2
    scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    n = w.node_tree; bg = n.nodes['Background']
    # Sky fill: cool from above, warm bounce from the ground.
    geo = n.nodes.new('ShaderNodeNewGeometry'); sep = n.nodes.new('ShaderNodeSeparateXYZ'); ramp = n.nodes.new('ShaderNodeValToRGB')
    mul = n.nodes.new('ShaderNodeMapRange'); mul.inputs[1].default_value = -1; mul.inputs[2].default_value = 1
    n.links.new(geo.outputs['Incoming'], sep.inputs[0]); n.links.new(sep.outputs[2], mul.inputs[0]); n.links.new(mul.outputs[0], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = srgb('#c6d2dc'); ramp.color_ramp.elements[1].color = srgb('#6f604a'); ramp.color_ramp.elements[0].position = .35; ramp.color_ramp.elements[1].position = .62
    n.links.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = sky
    def lamp(e, rot, col, ang):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = srgb(col)[:3]; l.angle = ang
        o = bpy.data.objects.new('s', l); scene.collection.objects.link(o); o.rotation_euler = [math.radians(a) for a in rot]; return o
    lamp(sun, (37, 0, -58), '#fff6e6', .03).rotation_euler = Vector((.95, -.45, -1.0)).to_track_quat('-Z', 'Y').to_euler()   # the sun of forge.py
    lamp(sun * .22, (62, 0, 118), '#a9c4e6', .5)  # cool rim from behind right
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
    o = bpy.data.objects.new('c', cam); scene.collection.objects.link(o); scene.camera = o
    e = math.asin(tilt); o.rotation_euler = (math.pi / 2 - e, 0, 0); o.location = (0, -40 * math.cos(e), 40 * math.sin(e))
    cam.clip_end = 200
    frame(FW, FH, ORIGIN, PX)


def frame(w, h, origin, px, ss=SS):
    r = scene.render; r.resolution_x = int(w * ss); r.resolution_y = int(h * ss); r.resolution_percentage = 100
    cam = scene.camera.data; big = max(w, h); cam.ortho_scale = big / px
    cam.shift_x = (w / 2 - origin[0]) / big; cam.shift_y = (origin[1] - h / 2) / big


# ---------------------------------------------------------------- materials
def paint(name, color, rough=.55, metal=.15, wear=.5, grime=.55, edge='#c9c4b4', second=None, scale=1.0, emit=0, bump=.12):
    """Painted plate: patchy tone, chipped bright edges, dark crevices, vertical rust and dust streaks."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
    b = N['Principled BSDF']; base = srgb(color)
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = [scale] * 3
    def noise(s, detail=4, stretch=None):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = detail
        if stretch:
            q = N.new('ShaderNodeMapping'); q.inputs['Scale'].default_value = stretch; L.new(mp.outputs[0], q.inputs[0]); L.new(q.outputs[0], n.inputs['Vector'])
        else: L.new(mp.outputs[0], n.inputs['Vector'])
        return n.outputs[0]
    def ramp(v, a, c):
        r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = a; r.inputs[2].default_value = c; L.new(v, r.inputs[0]); return r.outputs[0]
    def mix(f, a, c, mode='MIX'):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode
        if isinstance(f, (int, float)): x.inputs[0].default_value = f
        else: L.new(f, x.inputs[0])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, (list, tuple)): x.inputs[i].default_value = v
            else: L.new(v, x.inputs[i])
        return x.outputs[2]
    dark = [c * .62 for c in base[:3]] + [1]; pale = [min(1, c * 1.28 + .012) for c in base[:3]] + [1]
    col = mix(ramp(noise(.9, 3), .35, .68), dark if second is None else srgb(second), base)
    col = mix(ramp(noise(3.4, 6), .5, .75), col, pale)
    if grime:
        ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = .55
        inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; L.new(ao.outputs['AO'], inv.inputs[1])
        g = N.new('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = grime * 1.5; g.use_clamp = True; L.new(inv.outputs[0], g.inputs[0])
        col = mix(g.outputs[0], col, srgb('#17130e'))
        st = ramp(noise(2.2, 5, (3.2, 3.2, .35)), .56, .74)
        k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = grime * .55; L.new(st, k.inputs[0])
        col = mix(k.outputs[0], col, srgb('#4b3a26'))
    if wear:
        bv = N.new('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = .07
        geo = N.new('ShaderNodeNewGeometry'); dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
        L.new(bv.outputs[0], dot.inputs[0]); L.new(geo.outputs['Normal'], dot.inputs[1])
        ed = ramp(dot.outputs['Value'], .985, .80)
        nz = ramp(noise(6, 5), .36, .56); k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; L.new(ed, k.inputs[0]); L.new(nz, k.inputs[1])
        w = N.new('ShaderNodeMath'); w.operation = 'MULTIPLY'; w.inputs[1].default_value = wear * 1.6; w.use_clamp = True; L.new(k.outputs[0], w.inputs[0])
        col = mix(w.outputs[0], col, srgb(edge))
    L.new(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if bump:
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .05; L.new(noise(9, 5), bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value = base; b.inputs['Emission Strength'].default_value = emit
    MATS[name] = m; return m


def glow(name, color, power):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color); b.inputs['Emission Color'].default_value = srgb(color); b.inputs['Emission Strength'].default_value = power; MATS[name] = m


# ---------------------------------------------------------------- primitives; x forward, y to the side, z up
def group(name='g'):
    global ROOT; ROOT = bpy.data.objects.new(name, None); scene.collection.objects.link(ROOT); return ROOT


def use(root):
    global ROOT; ROOT = root


def mesh(verts, faces, mat, b=.05, seg=2, smooth=False):
    me = bpy.data.meshes.new('m'); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new('m', me); scene.collection.objects.link(o); o.parent = ROOT
    me.materials.append(MATS[mat] if isinstance(mat, str) else mat)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if b:
        d = o.modifiers.new('b', 'BEVEL'); d.width = b; d.segments = seg; d.limit_method = 'ANGLE'; d.angle_limit = math.radians(38); d.harden_normals = False
    return o


def box(x, y, z, lx, ly, lz, mat, b=.05, rot=(0, 0, 0), top=(1, 1), shift=(0, 0)):
    """Centre x,y, base z. `top` scales the upper face, `shift` slides it."""
    a, c, t, u = lx / 2, ly / 2, top[0], top[1]
    v = [(-a, -c, 0), (a, -c, 0), (a, c, 0), (-a, c, 0)] + [(px * t + shift[0], py * u + shift[1], lz) for px, py in ((-a, -c), (a, -c), (a, c), (-a, c))]
    o = mesh(v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, b)
    o.location = (x, y, z); o.rotation_euler = [math.radians(q) for q in rot]; return o


def prism(profile, w, mat, b=.06, y=0, slope=None):
    """Side profile [(x,z)...] extruded across y. slope(z) gives the half width at that height."""
    n = len(profile); f = slope or (lambda z: w / 2)
    v = [(x, y - f(z), z) for x, z in profile] + [(x, y + f(z), z) for x, z in profile]
    return mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, b)


def plan(outline, z0, z1, mat, b=.06, top=1.0, shift=(0, 0)):
    """Top-view outline [(x,y)...] raised from z0 to z1, upper outline scaled."""
    n = len(outline); v = [(x, y, z0) for x, y in outline] + [(x * top + shift[0], y * top + shift[1], z1) for x, y in outline]
    return mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, b)


def cyl(p, q, r, mat, r2=None, n=20, b=.03, smooth=True):
    from mathutils import Vector
    p, q = Vector(p), Vector(q); d = q - p; r2 = r if r2 is None else r2
    t = d.to_track_quat('Z', 'Y').to_matrix(); v = []
    for base, rad in ((p, r), (q, r2)):
        for i in range(n):
            a = 2 * math.pi * i / n; v.append(tuple(base + t @ Vector((math.cos(a) * rad, math.sin(a) * rad, 0))))
    o = mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, b, 2)
    if smooth:
        for f in o.data.polygons:
            if len(f.vertices) == 4: f.use_smooth = True
    return o


def ball(x, y, z, r, mat, squash=1):
    import bmesh
    me = bpy.data.meshes.new('s'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r)
    for q in bm.verts: q.co.z *= squash
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('s', me); scene.collection.objects.link(o); o.parent = ROOT; o.location = (x, y, z); me.materials.append(MATS[mat])
    for f in me.polygons: f.use_smooth = True
    return o


def bolts(points, mat='steel', r=.05):
    for x, y, z in points: box(x, y, z, r * 2, r * 2, r, mat, .01)


def grille(x, y, z, lx, ly, n, mat='dark', frame_mat='steel', h=.06):
    box(x, y, z, lx, ly, h * .5, 'void', 0)
    for i in range(n): box(x - lx / 2 + lx * (i + .5) / n, y, z + h * .3, lx / n * .45, ly * .94, h, mat, .01, rot=(0, 28, 0))
    for s in (-1, 1): box(x, y + s * ly / 2, z, lx + .1, .08, h * 1.5, frame_mat, .02); box(x + s * lx / 2, y, z, .08, ly, h * 1.5, frame_mat, .02)


# ---------------------------------------------------------------- rendering
def shot(path=None):
    p = path or os.path.join(bpy.app.tempdir, 'f.png'); scene.render.filepath = p
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p, check_existing=False); w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1]


def shrink(a, k=SS):
    h, w = a.shape[0] // k, a.shape[1] // k; a = a.copy(); a[..., :3] *= a[..., 3:]
    a = a.reshape(h, k, w, k, 4).mean((1, 3)); a[..., :3] /= np.maximum(a[..., 3:], 1e-5); return a


def clean_shadow(a):
    """Keep the cast shadow, drop the faint sky occlusion that would tint the whole frame."""
    dark = a[..., :3].max(-1) < .02; al = a[..., 3]; a = a.copy(); a[..., 3] = np.where(dark, np.clip((al - .22) * .82, 0, .5), al); return a


def outline(a, strength=.72, color=(.035, .04, .04)):
    """One dark texel round the solid part keeps small vehicles legible on any ground."""
    solid = np.clip((a[..., 3] - .55) / .35, 0, 1); g = np.zeros_like(solid)
    for dx, dy, k in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, .55), (-1, 1, .55), (1, -1, .55), (-1, -1, .55)): g = np.maximum(g, np.roll(solid, (dy, dx), (0, 1)) * k)
    g = g * strength; al = a[..., 3]; under = g * (1 - al); out = al + under
    rgb = (a[..., :3] * al[..., None] + np.array(color)[None, None] * under[..., None]) / np.maximum(out, 1e-5)[..., None]
    return np.dstack([rgb, out])


def save(a, path):
    """Blender's Python has no image writer we need, so store raw pixels. pack.py turns them into webp."""
    np.save(path, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


def ground_shadow():
    me = bpy.data.meshes.new('p'); s = 30; me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('p', me); scene.collection.objects.link(o); o.is_shadow_catcher = True; return o


def atlas(root, path, dirs=32, cols=8, line=True, only=None):
    """Rotate `root` through all directions. Sprite angle grows clockwise on screen."""
    rows = math.ceil(dirs / cols); out = np.zeros((rows * FH, cols * FW, 4), np.float32)
    for f in range(dirs):
        if only is not None and f not in only: continue
        root.rotation_euler = (0, 0, -2 * math.pi * f / dirs); a = clean_shadow(shrink(shot()))
        if line: a = outline(a)
        y, x = f // cols * FH, f % cols * FW; out[y:y + FH, x:x + FW] = a
    save(out, path)
