#!/usr/bin/env python3
"""Give a pet the same coat set as the generated pets: 3 rare coats (fed blueberries, strawberries or lemons while
growing up) and 1 super-rare signature coat (its favorite food). Made from its first normal coat by recoloring its
main body colors (the colors that cover the most of the grown-up pet; eyes, outlines and small details stay).

  python3 tools/make_coats.py <key> --sig-key gold --sig-name "Gold Rush" --sig-hue 45 [--sig-sat 0.8] [--sig-sparkle ffe680]
"""
import argparse, colorsys, json, os
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('key'); ap.add_argument('--sig-key', required=True); ap.add_argument('--sig-name', required=True)
ap.add_argument('--sig-hue', type=float, required=True); ap.add_argument('--sig-sat', type=float, default=0.6)
ap.add_argument('--sig-light', type=float, default=1.0, help='multiply lightness (e.g. 0.8 for a darker coat)')
ap.add_argument('--sig-sparkle', default='ffe680', help='color of the little sparkles, or "none"')
o = ap.parse_args()
root = os.path.join(os.path.dirname(__file__), '..', 'play', 'pets')
atlas = json.load(open(os.path.join(root, 'pets.json')))
sp = atlas['species'][o.key]
normal = [k for k, c in sp['coats'].items() if c['kind'] == 'normal']
base = Image.open(os.path.join(root, sp['coats'][normal[0]]['file'])).convert('RGBA')

# the main body colors: the most-used colors on the grown-up idle pose, not outlines, not near-white
r = atlas['animations']['adult_idle']['row']
counts = {}
idle = base.crop((0, r * 32, 128, r * 32 + 32)); ip = idle.load()
for yy in range(idle.height):
    for xx in range(idle.width):
        px = ip[xx, yy]
        if px[3] > 128: counts[px[:3]] = counts.get(px[:3], 0) + 1
total = sum(counts.values())
def hls(c): return colorsys.rgb_to_hls(*(v / 255 for v in c))
main = {c for c, n in counts.items() if n / total >= 0.04 and 0.16 < hls(c)[1] < 0.93}

def recolor(hue, sat, light=1.0, sparkle=None):
    out = base.copy(); px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            c = px[x, y]
            if c[3] < 128 or c[:3] not in main: continue
            h, l, s = hls(c[:3])
            rgb = colorsys.hls_to_rgb(hue / 360, min(0.95, l * light), max(s, sat))
            px[x, y] = tuple(int(round(v * 255)) for v in rgb) + (c[3],)
            if sparkle and (x * 7 + y * 13) % 29 == 0: px[x, y] = sparkle + (c[3],)
    return out

rare = [('blueberry', 'Blueberry', 222, 0.72), ('strawberry', 'Rosy', 345, 0.7), ('lemon', 'Sunny', 50, 0.85)]
# very dark pets (John) get their rare coats a bit lighter so the color shows
avg_l = sum(hls(c)[1] * counts[c] for c in main) / max(1, sum(counts[c] for c in main))
lift = min(1.8, max(1.0, 0.45 / max(avg_l, 0.05)))
for key, name, hue, sat in rare:
    f = f'{o.key}_{key}.png'; recolor(hue, sat, lift).save(os.path.join(root, f))
    sp['coats'][key] = {'name': name, 'kind': 'rare', 'file': f, 'food': key}
spark = None if o.sig_sparkle == 'none' else tuple(int(o.sig_sparkle[i:i + 2], 16) for i in (0, 2, 4))
f = f'{o.key}_{o.sig_key}.png'; recolor(o.sig_hue, o.sig_sat, o.sig_light, spark).save(os.path.join(root, f))
sp['coats'][o.sig_key] = {'name': o.sig_name, 'kind': 'signature', 'file': f, 'food': sp['special']}
json.dump(atlas, open(os.path.join(root, 'pets.json'), 'w'), indent=1, ensure_ascii=False)
print(f"{sp['name']}: {len(main)} body colors recolored → coats {', '.join(sp['coats'])}")
