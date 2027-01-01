# Surface pass for the vehicle sheets: the same models, directions and frames as fleet.py, but every pixel stores
# the real surface instead of a lit colour. R, G: view-space normal. B: surface code (paint, bare metal, lamp). A: coverage.
#   blender -b -P tools/art/relief.py -- <outdir> [name,name] [samples] [frames]      RELIEF=troops renders the infantry
import bpy, os, sys, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forge, fleet
from forge import group, crop, turn, within

# Surface code. Painted: 0 .45 grows with roughness. Metal: .5 .9 grows with polish. Lamp: 1. The two ranges meet at "rough",
# so a filtered edge between paint and steel never sparkles.
UP, SIDE, NEAR = (0, .6, .8), (1, 0, 0), (0, -.8, .6)


def surface(m):
    t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; out = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    src = b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].links else N.new('ShaderNodeNewGeometry').outputs['Normal']

    def dot(v):
        d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L.new(src, d.inputs[0]); d.inputs[1].default_value = v
        k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; L.new(d.outputs['Value'], k.inputs[0]); k.inputs[1].default_value = .5; k.inputs[2].default_value = .5; return k.outputs[0]
    metal = b.inputs['Metallic'].default_value; lamp = b.inputs['Emission Strength'].default_value > .05 and max(b.inputs['Emission Color'].default_value[:3]) > .05
    code = N.new('ShaderNodeMath'); code.operation = 'MULTIPLY_ADD'; ro = b.inputs['Roughness']
    if ro.links: L.new(ro.links[0].from_socket, code.inputs[0])
    else: code.inputs[0].default_value = ro.default_value
    code.inputs[1].default_value, code.inputs[2].default_value = (0, 1) if lamp else (-.4, .9) if metal > .4 else (.45, 0)
    c = N.new('ShaderNodeCombineColor'); L.new(dot(SIDE), c.inputs[0]); L.new(dot(UP), c.inputs[1]); L.new(code.outputs[0], c.inputs[2])
    e = N.new('ShaderNodeEmission'); L.new(c.outputs[0], e.inputs[0]); L.new(e.outputs[0], out.inputs['Surface'])


def prepare(spp):
    forge.reset(spp); s = bpy.context.scene; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.view_settings.exposure = 0
    s.cycles.max_bounces = 0; s.cycles.sample_clamp_direct = 0; s.cycles.filter_width = 1.2
    for o in [o for o in s.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)


def take(root, dirs, only=None):
    used = {m for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE') for m in o.data.materials if m}; [surface(m) for m in used]
    todo = only or list(range(dirs)); sheet = np.zeros((len(todo), forge.FH // 2, forge.FW // 2, 4), np.uint8)
    for i, f in enumerate(todo):
        turn(root, f, dirs); crop(False); a = forge.shrink(forge.shot(), 2); sheet[i] = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    return sheet


def keep(path, sheet): np.save(path + '.tmp.npy', sheet); os.replace(path + '.tmp.npy', path)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; want = args[1].split(',') if len(args) > 1 and args[1] else None
    spp = int(args[2]) if len(args) > 2 else 5; only = [int(v) for v in args[3].split(',')] if len(args) > 3 else None
    os.makedirs(out, exist_ok=True); forge.SS = 1; skip = lambda name: want and not any(w in name for w in want) or os.path.exists(os.path.join(out, name + '.npy'))
    if os.environ.get('RELIEF') != 'troops':
        for army in fleet.ARMIES:
            for kind, parts in fleet.FLEET.items():
                for part, dirs in parts.items():
                    name = f'{army}-{kind}-{part}'
                    if skip(name) or not hasattr(fleet, f'{army}_{kind}_{part}'): continue
                    prepare(spp); root = group(name); fleet.palette(army); forge.ROOT = root; getattr(fleet, f'{army}_{kind}_{part}')()
                    keep(os.path.join(out, name + '.npy'), take(root, dirs, only)); print('DONE', name, flush=True)
        return
    import troops
    for army in troops.CLOTH:
        for role in troops.ROLES[army]:
            name = f'{army}-{role}'
            if skip(name): continue
            sheet = []
            some = os.environ.get('POSES')
            for pose in troops.posed(army, role):
                if some == 'mode' and pose in troops.POSES: continue
                P = troops.pose_of(army, pose); prepare(spp); root = group(name); troops.wardrobe(army); forge.ROOT = root
                if 'whole' in P:
                    with within(*P['whole']): troops.person(army, role, P)
                else: troops.person(army, role, P)
                if pose in ('fall2', 'fall3') and not P.get('drop'):
                    with within((.10, -.50, .05), (90, 0, -20)): troops.WEAPON[role](army)
                sheet.append(take(root, 16, only))
            keep(os.path.join(out, name + '.npy'), np.stack(sheet)); print('DONE', name, flush=True)


if __name__ == '__main__': main()
