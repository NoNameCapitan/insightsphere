# Vetnir props: nine real objects, one light, one lens. Usage: props.py out_dir size samples yaw,yaw,... name ...
import bpy, sys, math, random, os
from mathutils import Vector, Euler
OUT, SIZE, SPP, YAWS, NAMES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), [float(v) for v in sys.argv[4].split(",")], sys.argv[5:]

def lin(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(((v+.055)/1.055)**2.4 if v > .04045 else v/12.92 for v in c) + (1,)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = "CYCLES"; c = s.cycles
    c.device = "CPU"; c.samples = SPP; c.use_denoising = True; c.max_bounces = 10; c.transmission_bounces = 10; c.film_transparent_glass = True
    s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = SIZE; s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "AgX"
    try: s.view_settings.look = "AgX - Medium High Contrast"
    except Exception: pass
    s.view_settings.exposure = .25
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes.get("Background") or nt.nodes.new("ShaderNodeBackground")
    out = nt.nodes.get("World Output") or nt.nodes.new("ShaderNodeOutputWorld"); nt.links.new(bg.outputs[0], out.inputs[0])
    # A studio that metals can reflect: dark below, a warm band above.
    tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
    r = ramp.color_ramp; r.elements[0].position = .0; r.elements[0].color = (.05, .045, .035, 1); r.elements[1].position = 1; r.elements[1].color = (.75, .72, .62, 1)
    e = r.elements.new(.5); e.color = (.2, .19, .16, 1); bg.inputs[1].default_value = .55
    return s
def mat(name, color, rough=.4, metal=0., coat=0., trans=0., emit=0., ior=1.45, bump=0., bscale=40, sss=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); i = b.inputs
    i["Base Color"].default_value = lin(color); i["Roughness"].default_value = rough; i["Metallic"].default_value = metal
    i["Coat Weight"].default_value = coat; i["Coat Roughness"].default_value = .08; i["Transmission Weight"].default_value = trans; i["IOR"].default_value = ior
    if sss: i["Subsurface Weight"].default_value = sss; i["Subsurface Radius"].default_value = (.12, .06, .03)
    if emit: i["Emission Color"].default_value = lin(color); i["Emission Strength"].default_value = emit
    if bump:
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bscale; n.inputs["Detail"].default_value = 6
        bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .02
        nt.links.new(n.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs[0], i["Normal"])
    return m
def M():
    return dict(green=mat("green", "#0e4a3b", .22, coat=1), cream=mat("cream", "#f3e8cf", .3, coat=.6, sss=.15), brass=mat("brass", "#d9a441", .22, 1, bump=.05, bscale=90),
        steel=mat("steel", "#cfd4d2", .16, 1), red=mat("red", "#a3231b", .2, coat=1), leather=mat("leather", "#7a4322", .5, bump=.5, bscale=55),
        rubber=mat("rubber", "#16211d", .38, coat=.2), amber=mat("amber", "#c8741c", .03, trans=1, ior=1.48), glass=mat("glass", "#ffffff", .0, trans=1, ior=1.12),
        cork=mat("cork", "#b98552", .8, bump=.8, bscale=30), kibble=mat("kibble", "#8c5426", .75, bump=.9, bscale=14), kibble2=mat("kibble2", "#b57432", .75, bump=.9, bscale=14),
        wood=mat("wood", "#b0713a", .5, bump=.35, bscale=12), roof=mat("roof", "#22386b", .35, coat=.6), lamp=mat("lamp", "#ffb347", .5, emit=9), blue=mat("blue", "#2f7f8f", .3, coat=.8),
        paper=mat("paper", "#f6edd8", .7), clay=mat("clay", "#c2553a", .3, coat=.8), pink=mat("pink", "#c9553f", .25, coat=1), dark=mat("dark", "#1b1511", .6))
ROOT = None
def add(o, m=None, smooth=True):
    o.parent = ROOT
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if smooth and o.type == "MESH":
        for p in o.data.polygons: p.use_smooth = True
    return o
def curve2d(loops, depth, bevel, m, loc=(0,0,0), rot=(math.pi/2,0,0), res=10):
    c = bpy.data.curves.new("c", "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; c.extrude = depth; c.bevel_depth = bevel; c.bevel_resolution = 5
    for pts in loops:
        s = c.splines.new("POLY"); s.points.add(len(pts)-1)
        for p, (x, y) in zip(s.points, pts): p.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; o.data.materials.append(m); o.parent = ROOT
    return o
def tube(pts, r, m, cyc=False):
    c = bpy.data.curves.new("t", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = 24; c.use_fill_caps = True
    s = c.splines.new("BEZIER"); s.bezier_points.add(len(pts)-1); s.use_cyclic_u = cyc
    for p, co in zip(s.bezier_points, pts): p.co = co; p.handle_left_type = p.handle_right_type = "AUTO"
    o = bpy.data.objects.new("t", c); bpy.context.collection.objects.link(o); o.data.materials.append(m); o.parent = ROOT; return o
def lathe(prof, m, loc=(0,0,0), seg=96):
    vs, fs = [], []; n = len(prof)
    for k in range(seg):
        a = 2*math.pi*k/seg
        for r, z in prof: vs.append((r*math.cos(a), r*math.sin(a), z))
    for k in range(seg):
        for j in range(n-1):
            a, b = k*n+j, ((k+1) % seg)*n+j; fs.append((a, b, b+1, a+1))
    me = bpy.data.meshes.new("l"); me.from_pydata(vs, [], fs); me.validate(); me.update()
    o = bpy.data.objects.new("l", me); bpy.context.collection.objects.link(o); o.location = loc; add(o, m)
    w = o.modifiers.new("w", "WELD"); w.merge_threshold = 1e-4; return o
def sphere(r, loc, m, scale=(1,1,1), rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=loc, rotation=rot); o = bpy.context.object; o.scale = scale; return add(o, m)
def cyl(r, h, loc, m, rot=(0,0,0), bevel=.02):
    bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=r, depth=h, location=loc, rotation=rot); o = bpy.context.object; add(o, m)
    b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 4; b.limit_method = "ANGLE"; o.modifiers.new("n", "WEIGHTED_NORMAL"); return o
def box(size, loc, m, rot=(0,0,0), bevel=.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    add(o, m); b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 4; o.modifiers.new("n", "WEIGHTED_NORMAL"); return o
def torus(R, r, loc, m, rot=(0,0,0), scale=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=96, minor_segments=24); o = bpy.context.object; o.scale = scale; return add(o, m)
def arc(cx, cy, r, a0, a1, n=14): return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)), cy+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
def ell(cx, cy, rx, ry, rot=0, n=40):
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    return [(cx+rx*math.cos(t)*c-ry*math.sin(t)*s, cy+rx*math.cos(t)*s+ry*math.sin(t)*c) for t in [2*math.pi*i/n for i in range(n)]]
def paw(k, m, loc, depth=.03, rot=(math.pi/2,0,0)):
    pad = []
    for i in range(48):
        t = 2*math.pi*i/48; x = .30*math.cos(t)*(1+.10*math.sin(-t)); y = .24*math.sin(t)-.10
        if math.sin(t) < 0: y += .06*math.cos(2*t)*abs(math.sin(t))
        pad.append((x*k, y*k))
    return curve2d([pad, ell(-.36*k, .10*k, .105*k, .14*k, 22), ell(-.135*k, .30*k, .115*k, .155*k, 6), ell(.135*k, .30*k, .115*k, .155*k, -6), ell(.36*k, .10*k, .105*k, .14*k, -22)], depth, .022*k, m, loc, rot)
def heart(k, n=80):
    return [(k*16*math.sin(t)**3/17, k*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/17) for t in [2*math.pi*i/n for i in range(n)]]
def soft(p, it=3, cut=.25):
    """Chaikin: round every corner of a polygon."""
    for _ in range(it):
        q = []
        for i in range(len(p)):
            (ax, ay), (bx, by) = p[i], p[(i+1) % len(p)]; q += [(ax+(bx-ax)*cut, ay+(by-ay)*cut), (ax+(bx-ax)*(1-cut), ay+(by-ay)*(1-cut))]
        p = q
    return p
def capsule(a, b, m1, m2, loc, rot):
    e = bpy.data.objects.new("cap", None); bpy.context.collection.objects.link(e); e.parent = ROOT; e.location = loc; e.rotation_euler = rot
    def half(sign, m, r):
        prof = [(1e-5, sign*(a+r))]+[(r*math.sin(math.radians(x)), sign*(a+r*math.cos(math.radians(x)))) for x in range(6, 91, 6)]+[(r, 0)]
        if sign > 0: prof = prof[::-1]
        o = lathe(prof, m); o.parent = e
    half(1, m1, b); half(-1, m2, b*.955); return e

def clinic(m):
    def plus(w, l, k=.13):
        base = []
        for q in range(4):
            a = math.radians(90*q); c, sn = round(math.cos(a)), round(math.sin(a))
            for x, y in [(l, -w+k), (l, w-k), (l-k, w), (w+k*.7, w), (w, w+k*.7), (w-0, l-k)]: base.append((x*c-y*sn, x*sn+y*c))
        return soft(base, 3)
    pts = plus(.35, .84)
    curve2d([pts], .15, .055, m["green"], (0, 0, 1.02)); curve2d([plus(.39, .88)], .12, .03, m["brass"], (0, .03, 1.02))
    paw(.98, m["cream"], (0, -.215, 1.0), .035)
    tube([(-.98, -.1, .07), (-.62, -.62, .07), (.15, -.72, .07), (.92, -.38, .07), (1.02, .2, .07), (.5, .55, .07), (-.2, .62, .07)], .055, m["rubber"])
    cyl(.24, .10, (-1.02, -.02, .1), m["brass"], (0, 0, 0), .03); cyl(.19, .03, (-1.02, -.02, .16), m["steel"], bevel=.01)
def pharmacy(m):
    H = 1.15; R = .46
    prof = [(1e-4, .02), (R-.06, .02), (R, .08), (R, H-.1), (R-.05, H+.05), (.2, H+.22), (.18, H+.27), (.18, H+.42), (.235, H+.43), (.235, H+.50), (.14, H+.50), (.14, H+.24), (R-.10, H+.02), (R-.06, H-.12), (R-.06, .12), (R-.1, .08), (1e-4, .08)]
    lathe(prof, m["amber"], (-.22, .1, 0)); cyl(.15, .3, (-.22, .1, H+.55), m["cork"], bevel=.03)
    random.seed(4)
    for i in range(16):
        a = random.random()*6.28; q = random.random()**.5*.27; o = cyl(.10, .06, (-.22+q*math.cos(a), .1+q*math.sin(a), .13+.055*(i//3)), m["cream"], (random.uniform(-.5,.5), random.uniform(-.5,.5), 0), .02)
    # A paper label that wraps the front of the glass, with a cross and paw.
    seg = 40; vs = []; fs = []
    for i in range(seg+1):
        a = math.radians(-90-62+124*i/seg); vs += [(-.22+(R+.006)*math.cos(a), .1+(R+.006)*math.sin(a), .3), (-.22+(R+.006)*math.cos(a), .1+(R+.006)*math.sin(a), .92)]
        if i: fs.append((2*i-2, 2*i, 2*i+1, 2*i-1))
    me = bpy.data.meshes.new("lab"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new("lab", me); bpy.context.collection.objects.link(o); add(o, m["paper"])
    paw(.42, m["green"], (-.22, .1-R-.012, .62), .004)
    capsule(.27, .2, m["green"], m["cream"], (.55, -.42, .2), (math.pi/2, 0, math.radians(-52)))
    capsule(.17, .13, m["brass"], m["cream"], (.78, .16, .13), (math.pi/2, 0, math.radians(35)))
def store(m):
    prof = [(1e-4, .16), (.55, .16), (.74, .30), (.80, .56), (.86, .60), (.92, .56), (.98, .04), (.94, 0), (.86, 0), (.80, .06), (1e-4, .06)]
    lathe(prof[::-1], m["clay"], (0, 0, 0)); torus(.885, .035, (0, 0, .585), m["brass"])
    random.seed(7); pal = [m["kibble"], m["kibble2"], m["kibble"]]
    for i in range(150):
        a = random.random()*6.283; q = random.random()**.5*.72; z = .44+.30*(1-(q/.75)**2)*random.uniform(.72, 1.05); r = random.uniform(.075, .10)
        if i % 5 == 0:
            for d in (-1, 1): sphere(r*.78, (q*math.cos(a)+d*.06*math.cos(i), q*math.sin(a)+d*.06*math.sin(i), z+.02), pal[i % 3], (1, 1, .7))
        else: torus(r*.72, r*.42, (q*math.cos(a), q*math.sin(a), z), pal[i % 3], (random.uniform(-.8,.8), random.uniform(-.8,.8), 0))
    # A bone standing in the bowl
    b = [(-.34, .10)]+arc(-.42, .15, .13, 340, 110)+arc(-.42, -.15+.0, .13, 250, 20)[::1]
    pts = arc(-.45, .13, .14, -20, 200)+arc(-.45, -.13, .14, 160, 380)+[(.30, -.09)]+arc(.45, -.13, .14, 160, 380)+arc(.45, .13, .14, -20, 200)+[(-.30, .09)]
    curve2d([pts], .06, .05, m["cream"], (.12, .1, 1.02), (math.pi/2, math.radians(-58), .15))
    paw(.5, m["cream"], (0, -.975, .3), .012, (math.radians(94), 0, 0))
    sphere(.2, (1.05, -.55, .2), m["blue"]); torus(.2, .018, (1.05, -.55, .2), m["cream"], (.6, .5, 0))
def grooming(m):
    def blade(s):
        e = bpy.data.objects.new("bl", None); bpy.context.collection.objects.link(e); e.parent = ROOT; e.location = (0, -.05+.035*s, .98); e.rotation_euler = (0, math.radians(17*s), 0)
        pts = [(-.075, -.12), (.075, -.12), (.082, .28), (.03, 1.02), (-.045, 1.05), (-.075, .5)]
        if s < 0: pts = [(-x, y) for x, y in pts][::-1]
        o = curve2d([pts], .014, .010, m["steel"]); o.parent = e
        for q in [tube([(0, 0, -.05), (-.03*s, 0, -.25), (-.05*s, 0, -.42)], .055, m["brass"]), torus(.2, .055, (-.06*s, 0, -.63), m["brass"], (math.pi/2, 0, 0), (1, 1, 1))]: q.parent = e
    blade(1); blade(-1); cyl(.075, .16, (0, -.05, .98), m["brass"], (math.pi/2, 0, 0), .02)
    # A wooden brush and soap bubbles
    box((.95, .34, .13), (.55, .42, .3), m["wood"], (math.radians(-8), 0, math.radians(18)), .06)
    for i in range(11):
        for j in range(4):
            x, y = -.4+.08*i, -.12+.08*j; a = math.radians(18); cyl(.014, .22, (.55+x*math.cos(a)-y*math.sin(a), .42+x*math.sin(a)+y*math.cos(a), .13), m["cream"], bevel=.004)
    for r, p in [(.26, (-.78, -.25, .27)), (.17, (-.42, -.58, .17)), (.11, (-.86, -.68, .11)), (.13, (.72, -.42, .13)), (.15, (.62, -.1, 1.55)), (.09, (-.55, -.1, 1.72)), (.07, (.40, -.3, 1.88))]: sphere(r, p, m["glass"])
def boarding(m):
    W, D, H = .62, .55, .78
    # Walls: front gable with an arched door cut out.
    gable = [(-W, 0), (W, 0), (W, H), (0, H+.55), (-W, H)]
    door = [(-.25, .0001), (.25, .0001)]+[(x, y) for x, y in arc(0, .42, .25, 0, 180)]
    curve2d([gable, door], .04, .012, m["cream"], (0, -D, .05)); curve2d([gable], .04, .012, m["cream"], (0, D, .05))
    for s in (-1, 1): box((.07, 2*D, H), (s*(W-.02), 0, .05+H/2), m["cream"], bevel=.01)
    box((1.5, 1.4, .08), (0, 0, .04), m["wood"], bevel=.02)
    a = math.atan2(.55, W)
    for s in (-1, 1):
        L = .98
        for k in range(5):
            t = -.03+(k+.5)*L/5; box((L/5+.05, 1.42, .05), (s*(t*math.cos(a)), 0, H+.55+.10-t*math.sin(a)+.012*k), m["roof"], (0, s*(a-.06), 0), .016)
    tube([(0, -.72, H+.685), (0, .72, H+.685)], .05, m["brass"])
    box((.5, .02, .7), (0, .2, .4), m["lamp"], bevel=.005)
    l = bpy.data.lights.new("in", "POINT"); l.energy = 26; l.color = (1, .62, .22); l.shadow_soft_size = .12; o = bpy.data.objects.new("in", l); bpy.context.collection.objects.link(o); o.location = (0, -.72, .42); o.parent = ROOT
    # Crescent moon on a wire
    outer = arc(0, 0, .25, 40, 320, 40); inner = arc(.12, 0, .205, 300, 60, 34)
    curve2d([outer+inner], .025, .02, m["brass"], (.80, -.15, 1.92)); tube([(.62, 0, 1.0), (.95, -.05, 1.35), (.72, -.15, 1.69)], .012, m["brass"])
    paw(.30, m["brass"], (0, -D-.06, H+.24), .01)
def shelter(m):
    tube([(.95*math.cos(t), .62*math.sin(t)+.35, .95+.42*math.sin(t+.25)) for t in [2*math.pi*i/12 for i in range(12)]], .001, m["leather"], True)
    # Collar: a flat leather band swept as a wide torus
    o = torus(.86, .12, (0, .1, .66), m["leather"], (math.radians(68), 0, 0), (1, 1, 1)); o.scale = (1, 1, 1.6)
    for k in range(10):
        a = math.radians(-60+36*k)
        if 200 < math.degrees(a) % 360 < 340: continue
        ca, sa = .86*math.cos(a), .86*math.sin(a); v = Euler((math.radians(68), 0, 0)).to_matrix() @ Vector((ca*1.13, sa*1.13, .02)); sphere(.036, (v.x, v.y+.1, v.z+.66), m["brass"])
    torus(.12, .03, (0, -.22, -.0+.03+.05), m["brass"], (math.pi/2, 0, 0)) if False else None
def shelter2(m):
    R = .84; cz = 1.18
    # leather loop standing, ring at the bottom, heart tag in front
    vs, fs = [], []; seg = 120; wd, th = .15, .035; prof = [(-wd, -th), (wd, -th), (wd, th), (-wd, th)]
    for k in range(seg):
        a = 2*math.pi*k/seg
        for y, r in prof: vs.append(((R+r)*math.cos(a)*1.04, y, (R+r)*math.sin(a)+cz))
    for k in range(seg):
        for j in range(4): fs.append((k*4+j, k*4+(j+1) % 4, ((k+1) % seg)*4+(j+1) % 4, ((k+1) % seg)*4+j))
    me = bpy.data.meshes.new("band"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new("band", me); bpy.context.collection.objects.link(o); add(o, m["leather"], False); b = o.modifiers.new("b", "BEVEL"); b.width = .02; b.segments = 3
    o.rotation_euler = (math.radians(-14), 0, 0); o.location = (0, .12, .02)
    for y in (-.105, .105): torus(1, .008, (0, .12, cz+.02), m["cream"], (math.radians(90-14), 0, 0), (R*1.04+.04, R+.04, 1)).location.y += y
    torus(.13, .03, (0, -.16, .43), m["brass"], (math.pi/2, .2, 0))
    curve2d([soft(heart(.60, 26), 3)], .07, .05, m["pink"], (0, -.42, .66), (math.radians(82), 0, 0)); curve2d([soft(heart(.655, 26), 3)], .045, .03, m["brass"], (0, -.38, .66), (math.radians(82), 0, 0))
    paw(.72, m["cream"], (0, -.545, .655), .02, (math.radians(82), 0, 0))
def urgent(m):
    # A red receiver off its cradle, with a coiled cord
    pts = [(-.84, 0, .50), (-.70, 0, .72), (-.36, 0, .84), (0, 0, .87), (.36, 0, .84), (.70, 0, .72), (.84, 0, .50)]
    e = bpy.data.objects.new("rx", None); bpy.context.collection.objects.link(e); e.parent = ROOT; e.location = (0, -.1, .30); e.rotation_euler = (math.radians(-14), math.radians(-24), math.radians(8))
    for q in [tube(pts, .175, m["red"]), cyl(.31, .24, (-.86, 0, .40), m["red"], (0, math.radians(12), 0), .07), cyl(.31, .24, (.86, 0, .40), m["red"], (0, math.radians(-12), 0), .07),
              cyl(.25, .05, (-.92, 0, .27), m["dark"], (0, math.radians(12), 0), .02), cyl(.25, .05, (.92, 0, .27), m["dark"], (0, math.radians(-12), 0), .02),
              torus(.30, .022, (-.845, 0, .43), m["brass"], (0, math.radians(12), 0)), torus(.30, .022, (.845, 0, .43), m["brass"], (0, math.radians(-12), 0))]: q.parent = e
    co = []
    for i in range(150):
        t = i/149; a = t*2*math.pi*15; x = -.86+1.75*t; y = -.62+.25*math.sin(t*3.1); co.append((x+.02*math.sin(a), y+.085*math.cos(a), .11+.085*math.sin(a)))
    tube(co, .026, m["rubber"])
    curve2d([[(x*.62, y*.62) for x, y in [(-.1,-.3),(.1,-.3),(.1,-.1),(.3,-.1),(.3,.1),(.1,.1),(.1,.3),(-.1,.3),(-.1,.1),(-.3,.1),(-.3,-.1),(-.1,-.1)]]], .02, .015, m["cream"], (-.01, -.285, 1.17), (math.radians(82), math.radians(20), 0)) if False else None
def partners(m):
    # The bell on a front desk
    cyl(.92, .14, (0, 0, .07), m["green"], bevel=.05); torus(.90, .025, (0, 0, .14), m["brass"])
    prof = [(1e-4, .88)]+[(.76*math.sin(math.radians(a)), .24+.64*math.cos(math.radians(a))) for a in range(5, 91, 5)]+[(.82, .20), (.80, .17), (.72, .22)]
    lathe(prof[::-1], m["brass"]); cyl(.07, .16, (0, 0, .95), m["brass"], bevel=.02); cyl(.15, .07, (0, 0, 1.06), m["brass"], bevel=.03)
    box((.86, .5, .03), (.42, -.92, .03), m["paper"], (0, 0, math.radians(14)), .006)
    for k, w in enumerate((.55, .62, .38)): box((w, .035, .01), (.36+(w-.6)*.25, -.80-.12*k, .055), m["green"], (0, 0, math.radians(14)), .002)
def compass(m):
    lathe([(1e-4, .02), (.86, .02), (.98, .10), (.98, .26), (.93, .32), (.86, .30), (.84, .2), (1e-4, .2)][::-1], m["brass"]); cyl(.84, .02, (0, 0, .21), m["paper"], bevel=.004)
    e = bpy.data.objects.new("n", None); bpy.context.collection.objects.link(e); e.parent = ROOT; e.location = (0, 0, .30); e.rotation_euler = (0, 0, math.radians(-24))
    for k in range(4):
        for s in (-1, 1):
            a = math.radians(90*k); L = .74 if k % 2 == 0 else .46; f = lambda x, y: (x*math.cos(a)-y*math.sin(a), x*math.sin(a)+y*math.cos(a))
            t, w0 = f(0, L), f(s*.115, .115); me = bpy.data.meshes.new("p"); me.from_pydata([(0, 0, .10), (*t, 0), (*w0, 0), (0, 0, 0)], [], [(0, 1, 2), (3, 2, 1), (0, 2, 3), (0, 3, 1)]); o = bpy.data.objects.new("p", me); bpy.context.collection.objects.link(o)
            add(o, (m["red"] if s > 0 else m["clay"]) if k == 0 else (m["green"] if s > 0 else m["cream"]), False); o.parent = e
    sphere(.07, (0, 0, .39), m["brass"])
    for k in range(24): a = math.radians(15*k); box((.012 if k % 6 else .03, .09, .008), (.75*math.cos(a), .75*math.sin(a), .222), m["dark"], (0, 0, a+math.pi/2), .001)
    torus(.16, .035, (0, 1.12, .16), m["brass"], (0, 0, 0))
    ROOT.rotation_euler = (math.radians(38), 0, 0)
PROPS = dict(clinic=(clinic, .86, 88), pharmacy=(pharmacy, .84, 96), store=(store, .66, 92), grooming=(grooming, .94, 92), boarding=(boarding, 1.0, 90), shelter=(shelter2, 1.08, 98), urgent=(urgent, .68, 94), partners=(partners, .50, 104), all=(compass, .72, 100))

def light(kind, loc, energy, size, color, target=(0, 0, .8)):
    l = bpy.data.lights.new("l", kind); l.energy = energy; l.color = color
    if kind == "AREA": l.size = size
    o = bpy.data.objects.new("l", l); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
for name in NAMES:
    s = reset(); fn, cz, lens = PROPS[name]
    spin = bpy.data.objects.new("spin", None); bpy.context.collection.objects.link(spin)
    ROOT = bpy.data.objects.new("root", None); bpy.context.collection.objects.link(ROOT); ROOT.parent = spin
    fn(M())
    if name == "all": ROOT.location.z = .45
    light("AREA", (-3.0, -2.8, 5.4), 420, 2.6, (1, .86, .66)); light("AREA", (3.6, 2.2, 3.0), 300, 1.2, (.62, .80, 1)); light("AREA", (1.5, -4.5, 1.6), 55, 3, (1, .95, .88))
    bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.context.object; g.is_shadow_catcher = True
    cam = bpy.data.cameras.new("cam"); cam.lens = lens; co = bpy.data.objects.new("cam", cam); bpy.context.collection.objects.link(co); s.camera = co
    tgt = Vector((0, 0, cz)); co.location = tgt+Vector((0, -7.0, 2.35)); co.rotation_euler = (tgt-co.location).to_track_quat("-Z", "Y").to_euler()
    cam.dof.use_dof = True; cam.dof.focus_distance = (tgt-co.location).length-.45; cam.dof.aperture_fstop = 1.6
    for i, y in enumerate(YAWS):
        spin.rotation_euler = (0, 0, math.radians(y)); s.render.filepath = os.path.join(OUT, f"{name}-{i:02d}.png"); bpy.ops.render.render(write_still=True)
    print("DONE", name, flush=True)
