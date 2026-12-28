# Contact sheet of raw renders: python3 tools/art/look.py <rawdir> <out.png> <scale> kind [kind...]   (body, turret and barrel stacked)
import sys, os, glob
import numpy as np
from PIL import Image
raw, out, k = sys.argv[1], sys.argv[2], float(sys.argv[3]); kinds = sys.argv[4:]; rows = []
for kind in kinds:
    for army in ('dawn', 'legion', 'spectre'):
        parts = [p for p in ('body', 'turret', 'barrel') if os.path.exists(f'{raw}/{army}-{kind}-{p}.npy')] or [os.path.basename(f)[len(army) + len(kind) + 2:-4] for f in sorted(glob.glob(f'{raw}/{army}-{kind}-*.npy'))][:1]
        if not parts: continue
        im = None
        for p in parts:
            a = np.load(f'{raw}/{army}-{kind}-{p}.npy'); a = np.concatenate(list(a), 1); f = Image.fromarray(a, 'RGBA'); im = im or Image.new('RGBA', f.size, (122, 108, 84, 255)); im.alpha_composite(f)
        rows.append(im.convert('RGB').resize((int(im.width * k), int(im.height * k)), Image.LANCZOS))
W = max(r.width for r in rows); o = Image.new('RGB', (W, sum(r.height for r in rows)), (122, 108, 84)); y = 0
for r in rows: o.paste(r, (0, y)); y += r.height
o.save(out); print(o.size)
