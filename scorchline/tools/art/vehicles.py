# All ground and air vehicles for both armies, rendered as direction atlases.
# blender -b -P tools/art/vehicles.py -- <rawdir> [name filter] [samples] [preview]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import kit
from kit import *
from vehicles_shared import *

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]; WANT = args[1] if len(args) > 1 else ''; SPP = int(args[2]) if len(args) > 2 else 20; PREVIEW = len(args) > 3
os.makedirs(OUT, exist_ok=True)

PARTS = [('tank', 'body', tank_body, 64, 1), ('tank', 'turret', tank_turret, 64, 0), ('tank', 'barrel', tank_barrel, 64, 0), ('scout', 'body', scout_body, 32, 1), ('scout', 'turret', scout_turret, 32, 0),
         ('artillery', 'body', artillery_body, 32, 1), ('artillery', 'turret', artillery_turret, 32, 0), ('harvester', 'body', lambda a: harvester(a, 0), 32, 1), ('harvester', 'full', harvester, 32, 1), ('mcv', 'body', mcv, 32, 1), ('hover', 'body', hover_body, 32, 1), ('hover', 'turret', hover_turret, 32, 0),
         ('mech', 'body', mech, 32, 1), ('mech', 'walk', lambda a: mech(a, 1), 32, 1), ('mech', 'walk2', lambda a: mech(a, -1), 32, 1), ('gunship', 'body', gunship, 32, 0)]

for army in ('dawn', 'legion'):
    for kind, part, build, dirs, shade in PARTS:
        name = f'{army}-{kind}-{part}'
        if WANT and not any(w in name for w in WANT.split(',')): continue
        reset(SPP); palette(army); root = group(name); build(army)
        if shade: ground_shadow()
        atlas(root, os.path.join(OUT, name + '.npy'), 8 if PREVIEW else dirs)
        print('DONE', name, flush=True)
