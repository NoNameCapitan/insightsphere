# Packs the rendered views: NAME.webp (the still) and NAME-turn.webp (13 views in a row).
import sys, os
from PIL import Image
def soft(im):
    """Fade the ground shadow towards the edges of the frame; the object itself stays whole."""
    import numpy as np
    a = np.asarray(im.convert("RGBA")).astype("float32").copy(); h, w = a.shape[:2]
    ramp = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (n * .2), 0, 1)
    edge = np.minimum.outer(ramp(h), ramp(w)); edge = edge * edge * (3 - 2 * edge)
    solid = np.clip((a[..., 3] / 255 - .62) / .3, 0, 1); solid = np.maximum(solid, np.clip((a[..., :3].max(-1) - 40) / 40, 0, 1))
    a[..., 3] *= edge + (1 - edge) * solid
    return Image.fromarray(a.astype("uint8"), "RGBA")
src, out, fallback = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else None)
os.makedirs(out, exist_ok=True); total = 0
for n in "clinic pharmacy store grooming boarding shelter urgent partners all".split():
    fr = [f"{src}/{n}-{i:02d}.png" for i in range(13)]
    done = all(os.path.exists(f) for f in fr)
    still = Image.open(fr[4] if os.path.exists(fr[4]) else f"{fallback}/{n}-00.png").convert("RGBA").resize((320, 320), Image.LANCZOS); still = soft(still)
    still.save(f"{out}/{n}.webp", quality=86, method=6, alpha_quality=95)
    if done:
        W = Image.new("RGBA", (13*240, 240))
        for i, f in enumerate(fr): W.paste(soft(Image.open(f).convert("RGBA").resize((240, 240), Image.LANCZOS)), (i*240, 0))
        W.save(f"{out}/{n}-turn.webp", quality=66, method=6, alpha_quality=82)
    a = os.path.getsize(f"{out}/{n}.webp"); b = os.path.getsize(f"{out}/{n}-turn.webp") if done else 0; total += a+b
    print(n, a//1024, "KB", b//1024, "KB")
print("total", total//1024)
