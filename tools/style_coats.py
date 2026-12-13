#!/usr/bin/env python3
"""Hand-tuned coat styles for the secret pets (run after tools/make_coats.py; re-running is safe):

  David  green, with leaf-colored variations: Moss (normal), Blue Spruce, Red Maple, Golden Aspen (rare),
         Autumn (super rare: his own autumn art). Only the greens change; his twig browns stay.
  Larry  blue/gray: Moonlight, Slate, Storm (normal); Blue Moon, Pink Moon, Harvest Moon (rare, a hint of color);
         Full Moon (super rare). Every grown-up Larry shimmers like the moon (a soft light sweeping across him).
  Sam    light gray: rare coats keep him gray with an outline in the food's color and lightly colored feet
         (his goggles, eyes and face keep their own dark lines);
         Starlight (super rare): a night-blue outline, gold feet and gold sparkles.
  John   Black Gold (super rare): shiny black with gold sparkles.

  python3 tools/style_coats.py [david] [larry] [sam] [john]
"""
import colorsys, json, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', 'play', 'pets')
atlas = json.load(open(os.path.join(ROOT, 'pets.json')))
A = atlas['animations']

def hls(c): return colorsys.rgb_to_hls(*(v / 255 for v in c[:3]))
def rgb(h, l, s): return tuple(int(round(v * 255)) for v in colorsys.hls_to_rgb(h % 1, max(0, min(1, l)), max(0, min(1, s))))
def mix(a, b, t): return tuple(int(round(x + (y - x) * t)) for x, y in zip(a[:3], b[:3]))
def load(sp, coat): return Image.open(os.path.join(ROOT, atlas['species'][sp]['coats'][coat]['file'])).convert('RGBA')
def save(im, sp, key, name, kind, food=None):
    f = f'{sp}_{key}.png'; im.save(os.path.join(ROOT, f))
    c = {'name': name, 'kind': kind, 'file': f, 'edited': True}
    if food: c['food'] = food
    return c
def frames(im):
    """(x0, y0) of every 32×32 frame cell."""
    for y in range(0, im.height, 32):
        for x in range(0, im.width, 32): yield x, y
def stage_rows(stage):
    rows = {a['row'] for n, a in A.items() if n.startswith(stage + '_')}
    for sp in atlas['species'].values(): pass
    return rows

def recolor(im, test, fn):
    out = im.copy(); px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            c = px[x, y]
            if c[3] > 0 and test(c): px[x, y] = fn(c) + (c[3],)
    return out

def david():
    sp = atlas['species']['david']; base = load('david', 'fern')
    green = lambda c: 0.16 < hls(c)[0] < 0.48 and hls(c)[2] > 0.15          # greens only (not twig browns)
    def leaf(hue, sat, light=1.0):
        return recolor(base, green, lambda c: rgb(hue / 360, hls(c)[1] * light, max(hls(c)[2], sat) if hls(c)[1] > 0.18 else hls(c)[2]))
    coats = {
        'fern': sp['coats']['fern'], 'willow': sp['coats']['willow'],
        'moss': save(leaf(118, 0.4, 0.82), 'david', 'moss', 'Moss', 'normal'),
        'blueberry': save(leaf(168, 0.42, 1.0), 'david', 'blueberry', 'Blue Spruce', 'rare', 'blueberry'),
        'strawberry': save(leaf(4, 0.66, 1.0), 'david', 'strawberry', 'Red Maple', 'rare', 'strawberry'),
        'lemon': save(leaf(47, 0.8, 1.08), 'david', 'lemon', 'Golden Aspen', 'rare', 'lemon'),
        'autumn': dict(sp['coats']['autumn'], name='Autumn', kind='signature', food=sp['special']),
    }
    for k in ('blossom',):
        if k in sp['coats']: os.remove(os.path.join(ROOT, sp['coats'][k]['file']))
    sp['coats'] = coats

def shimmer(im, rows, strength=0.55, sparkle=None):
    """A soft band of moonlight sweeping across the pet, one step per frame (4 frames loop)."""
    out = im.copy(); px = out.load()
    for r in rows:
        for f in range(4):
            x0, y0 = f * 32, r * 32
            cells = [(x, y) for y in range(y0, y0 + 32) for x in range(x0, x0 + 32) if px[x, y][3] > 128]
            if not cells: continue
            lo = min(x + y for x, y in cells); hi = max(x + y for x, y in cells)
            c0 = lo + (hi - lo) * (0.15 + 0.23 * f)                         # band position for this frame
            for x, y in cells:
                c = px[x, y]; h, l, s = hls(c)
                if l < 0.2: continue                                         # outline stays
                d = abs((x + y) - c0)
                if d <= 3.5: px[x, y] = mix(c, (240, 246, 255), strength * (1 - d / 5)) + (c[3],)
                elif sparkle and (x * 5 + y * 11 + f * 7) % 41 == 0: px[x, y] = sparkle + (c[3],)
    return out

def larry():
    # his moonlight coat gets the shimmer written into it, so always start from the untouched art
    base = Image.open(os.path.join(os.path.dirname(__file__), 'art', 'larry_moonlight.png')).convert('RGBA')
    sp = atlas['species']['larry']
    body = lambda c: hls(c)[1] > 0.18 and hls(c)[1] < 0.95 and 0.5 < hls(c)[0] < 0.7      # his blues
    def grayblue(sat_scale, light=1.0):
        return recolor(base, body, lambda c: rgb(hls(c)[0], hls(c)[1] * light, hls(c)[2] * sat_scale))
    def hint(hue, amt):
        return recolor(base, body, lambda c: mix(c, rgb(hue / 360, hls(c)[1], max(hls(c)[2], 0.55)), amt))
    adult = {a['row'] for n, a in A.items() if n.startswith('adult_')}
    if 'adult_bored' in sp.get('anims', {}): adult.add(sp['anims']['adult_bored']['row'])
    made = {
        'moonlight': ('Moonlight', 'normal', None, base),
        'slate': ('Slate', 'normal', None, grayblue(0.35)),
        'storm': ('Storm', 'normal', None, grayblue(0.2, 0.82)),
        'blueberry': ('Blue Moon', 'rare', 'blueberry', recolor(base, body, lambda c: rgb(0.62, hls(c)[1], min(1, hls(c)[2] * 1.35 + 0.1)))),
        'strawberry': ('Pink Moon', 'rare', 'strawberry', hint(335, 0.38)),
        'lemon': ('Harvest Moon', 'rare', 'lemon', hint(40, 0.58)),
        'fullmoon': ('Full Moon', 'signature', sp['special'], recolor(base, body, lambda c: rgb(0.6, 0.55 + hls(c)[1] * 0.45, 0.25))),
    }
    coats = {}
    for k, (name, kind, food, im) in made.items():
        im = shimmer(im, adult, 0.8 if kind == 'signature' else 0.6, (255, 250, 220) if kind == 'signature' else None)
        coats[k] = save(im, 'larry', k, name, kind, food)
    for k in ('sage', 'orchid', 'disco'):
        if k in sp['coats'] and k not in coats: os.remove(os.path.join(ROOT, sp['coats'][k]['file']))
    sp['coats'] = coats

def sam():
    sp = atlas['species']['sam']; base = load('sam', 'silver'); px0 = base.load()
    OUT = (0x30, 0x2c, 0x40)
    SKIN = {(0xbe, 0x8c, 0x82), (0xff, 0xe3, 0xca), (0xe2, 0xb5, 0xa0)}
    # feet: skin-colored pixels in the bottom 8 rows of each frame
    feet = set()
    for x0, y0 in frames(base):
        ys = [y for y in range(y0, y0 + 32) for x in range(x0, x0 + 32) if px0[x, y][3] > 128]
        if not ys: continue
        bottom = max(ys)
        for y in range(bottom - 7, bottom + 1):
            for x in range(x0, x0 + 32):
                if px0[x, y][3] > 128 and px0[x, y][:3] in SKIN: feet.add((x, y))
    # his face (goggles, eyes, mouth) keeps its dark lines: any outline pixel touching his skin or eyes
    FACE = SKIN | {(0xd9, 0x82, 0x10), (0xff, 0xc5, 0x1b), (0xff, 0xff, 0xff), (0x59, 0x35, 0x39)}
    def face_line(x, y):
        x0, y0 = x - x % 32, y - y % 32
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                nx, ny = x + dx, y + dy
                if x0 <= nx < x0 + 32 and y0 <= ny < y0 + 32 and px0[nx, ny][3] > 128 and px0[nx, ny][:3] in FACE: return True
        return False
    def style(line, foot, sparkle=None):
        out = base.copy(); px = out.load()
        for y in range(out.height):
            for x in range(out.width):
                c = px[x, y]
                if c[3] < 128: continue
                if c[:3] == OUT and not face_line(x, y): px[x, y] = line + (c[3],)
                elif (x, y) in feet: px[x, y] = mix(c, foot, 0.5) + (c[3],)
                elif sparkle and hls(c)[1] > 0.6 and (x * 7 + y * 13) % 37 == 0: px[x, y] = sparkle + (c[3],)
        return out
    coats = {k: sp['coats'][k] for k in ('silver', 'frost', 'lilac')}
    coats['blueberry'] = save(style((0x2a, 0x55, 0xc8), (0x9c, 0xc4, 0xff)), 'sam', 'blueberry', 'Blueberry', 'rare', 'blueberry')
    coats['strawberry'] = save(style((0xc8, 0x2a, 0x6a), (0xff, 0xa8, 0xc8)), 'sam', 'strawberry', 'Rosy', 'rare', 'strawberry')
    coats['lemon'] = save(style((0xb8, 0x86, 0x00), (0xff, 0xe0, 0x70)), 'sam', 'lemon', 'Sunny', 'rare', 'lemon')
    coats['starlight'] = save(style((0x3a, 0x3a, 0xb0), (0xff, 0xd2, 0x4a), (0xff, 0xe0, 0x50)), 'sam', 'starlight', 'Starlight', 'signature', sp['special'])
    if 'starry' in sp['coats']: os.remove(os.path.join(ROOT, sp['coats']['starry']['file']))
    sp['coats'] = coats

def john():
    sp = atlas['species']['john']; base = load('john', 'midnight'); px0 = base.load()
    body = lambda c: 0.55 < hls(c)[0] < 0.72 and hls(c)[1] < 0.45                    # his dark blue fur
    out = recolor(base, body, lambda c: rgb(0.68, 0.05 + hls(c)[1] * 0.55, 0.12))     # near-black
    px = out.load()
    for x0, y0 in frames(out):
        cells = [(x, y) for y in range(y0, y0 + 32) for x in range(x0, x0 + 32) if px[x, y][3] > 128 and body(px0[x, y])]
        if not cells: continue
        top = min(y for x, y in cells); left = min(x for x, y in cells)
        for x, y in cells:
            c = px[x, y]
            # glossy shine: a short highlight near the top-left of the fur
            if 0 <= (x - left) + (y - top) - 6 <= 1 and y - top < 9 and hls(px0[x, y])[1] > 0.12: px[x, y] = (0x8a, 0x8c, 0xa8, c[3])
            # gold sparkles
            elif (x * 7 + y * 13) % 23 == 0: px[x, y] = (0xff, 0xd2, 0x4a, c[3])
            elif (x * 7 + y * 13) % 23 == 1 and (x * 3 + y) % 2 == 0: px[x, y] = (0xff, 0xf0, 0xa8, c[3])
    if 'goldrush' in sp['coats']: os.remove(os.path.join(ROOT, sp['coats']['goldrush']['file'])); del sp['coats']['goldrush']
    sp['coats']['blackgold'] = save(out, 'john', 'blackgold', 'Black Gold', 'signature', sp['special'])

for name in (sys.argv[1:] or ['david', 'larry', 'sam', 'john']): globals()[name]()
json.dump(atlas, open(os.path.join(ROOT, 'pets.json'), 'w'), indent=1, ensure_ascii=False)
print('styled:', ', '.join(sys.argv[1:] or ['david', 'larry', 'sam', 'john']))
