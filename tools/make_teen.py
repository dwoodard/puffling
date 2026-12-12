#!/usr/bin/env python3
"""Make teen frames for a pet whose sheets only have baby and grown-up art (Sam, Larry, John):
each teen frame is the grown-up frame about 85% as big: it drops the rows and columns that are nearly copies of
their neighbors (body fill), so every eye, outline and detail pixel stays, and the pet stands on the same floor line.

  python3 tools/make_teen.py john sam larry [--scale 0.85]
"""
import argparse, json, os
from PIL import Image

ap = argparse.ArgumentParser(); ap.add_argument('keys', nargs='+'); ap.add_argument('--scale', type=float, default=0.85)
o = ap.parse_args()
root = os.path.join(os.path.dirname(__file__), '..', 'play', 'pets')
atlas = json.load(open(os.path.join(root, 'pets.json')))
A = atlas['animations']

def line_costs(px, box, axis):
    """How much each row (axis=1) or column (axis=0) differs from the one before it: low = nearly a duplicate."""
    x0, y0, x1, y1 = box
    diff = lambda a, b: 0 if a == b else (sum(abs(a[i] - b[i]) for i in range(3)) + abs(a[3] - b[3]) * 2)
    if axis == 1: return {y: sum(diff(px[x, y], px[x, y - 1]) for x in range(x0, x1)) for y in range(y0 + 2, y1 - 2)}
    return {x: sum(diff(px[x, y], px[x - 1, y]) for y in range(y0, y1)) for x in range(x0 + 2, x1 - 2)}

def pick(costs, k, mirror=None):
    """The k cheapest lines, never two side by side (columns go in mirrored pairs so the pet stays symmetric)."""
    chosen = []
    if mirror is None:
        for i in sorted(costs, key=costs.get):
            if len(chosen) >= k: break
            if all(abs(i - j) > 1 for j in chosen): chosen.append(i)
        return chosen
    pairs = {i: costs[i] + costs.get(mirror - i, costs[i]) for i in costs if i < mirror - i - 1}
    for i in sorted(pairs, key=pairs.get):
        if len(chosen) >= k: break
        m = mirror - i
        if m in costs and all(abs(i - j) > 1 and abs(m - j) > 1 for j in chosen): chosen += [i, m]
    return chosen

def plan(ref, s):
    """Which rows and columns to drop, worked out once from the grown-up idle pose and used for every frame."""
    px = ref.load(); box = ref.getbbox()
    bw, bh = box[2] - box[0], box[3] - box[1]
    rows = pick(line_costs(px, box, 1), round(bh * (1 - s)))
    cols = pick(line_costs(px, box, 0), 2 * round(bw * (1 - s) / 2), mirror=box[0] + box[2] - 1)
    return set(rows), set(cols)

def shrink(fr, drop):
    rows, cols = drop
    px = fr.load(); out = Image.new('RGBA', (32, 32), (0, 0, 0, 0)); op = out.load()
    keep_x = [x for x in range(32) if x not in cols]; keep_y = [y for y in range(32) if y not in rows]
    dx = (32 - len(keep_x)) // 2                     # re-center
    dy = 32 - len(keep_y)                            # same floor line
    for j, y in enumerate(keep_y):
        for i, x in enumerate(keep_x):
            c = px[x, y]
            if c[3]: op[i + dx, j + dy] = c
    return out

for key in o.keys:
    sp = atlas['species'][key]
    for c in sp['coats'].values():
        path = os.path.join(root, c['file']); im = Image.open(path).convert('RGBA')
        ar = A['adult_idle']['row']; drop = plan(im.crop((0, ar * 32, 32, ar * 32 + 32)), o.scale)
        for name, a in A.items():
            if not name.startswith('teen_'): continue
            src = A[name.replace('teen_', 'adult_', 1)]['row']
            for f in range(4):
                fr = im.crop((f * 32, src * 32, f * 32 + 32, src * 32 + 32))
                im.paste(shrink(fr, drop), (f * 32, a['row'] * 32))
        # teen "bored" row too, if the pet has its own
        an = sp.get('anims', {})
        if 'teen_bored' in an and 'adult_bored' in an:
            for f in range(4):
                fr = im.crop((f * 32, an['adult_bored']['row'] * 32, f * 32 + 32, an['adult_bored']['row'] * 32 + 32))
                im.paste(shrink(fr, drop), (f * 32, an['teen_bored']['row'] * 32))
        im.save(path)
    print('teen frames made for', sp['name'])
