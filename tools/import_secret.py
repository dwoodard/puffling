#!/usr/bin/env python3
"""Import a sprite package (like the ones for Sam and Larry) as a secret pet.

The package has <key>.json (44 rows: egg, baby, adult, scruffy, plus baby/adult/scruffy_bored) and one PNG per coat.
This converts each coat to the game's layout (54 rows; teen uses the grown-up frames), adds the bored rows at the
bottom (rows 54-57, listed in species.anims) and adds the species to play/pets/pets.json.

  python3 tools/import_secret.py <folder> <key> "<Name>" --food <food> --home <room> [--acts a,b] [--play-label "…" --play-msg "…"]
"""
import argparse, json, os
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('folder'); ap.add_argument('key'); ap.add_argument('name')
ap.add_argument('--food', required=True); ap.add_argument('--home', required=True)
ap.add_argument('--acts', default=''); ap.add_argument('--play-label'); ap.add_argument('--play-msg')
o = ap.parse_args()

root = os.path.join(os.path.dirname(__file__), '..', 'play', 'pets')
src = json.load(open(os.path.join(o.folder, f'{o.key}.json')))
atlas = json.load(open(os.path.join(root, 'pets.json')))
A, SA, ROWS = atlas['animations'], src['animations'], atlas['rows']
extra = {'baby_bored': ('baby_bored', ROWS), 'teen_bored': ('adult_bored', ROWS + 1), 'adult_bored': ('adult_bored', ROWS + 2), 'scruffy_bored': ('scruffy_bored', ROWS + 3)}
has_bored = all(v[0] in SA for v in extra.values())
coats = {}
for coat, fn in src['variants'].items():
    im = Image.open(os.path.join(o.folder, fn)).convert('RGBA')
    out = Image.new('RGBA', (atlas['columns'] * 32, (ROWS + (4 if has_bored else 0)) * 32), (0, 0, 0, 0))
    for name, a in A.items():
        s = SA[name.replace('teen_', 'adult_', 1) if name.startswith('teen_') else name]
        out.paste(im.crop((0, s['row'] * 32, 128, s['row'] * 32 + 32)), (0, a['row'] * 32))
    if has_bored:
        for name, (sn, row) in extra.items():
            out.paste(im.crop((0, SA[sn]['row'] * 32, 128, SA[sn]['row'] * 32 + 32)), (0, row * 32))
    out.save(os.path.join(root, f'{o.key}_{coat}.png'))
    coats[coat] = {'name': coat.capitalize(), 'kind': 'normal', 'file': f'{o.key}_{coat}.png', 'edited': True}
sp = {'name': o.name, 'group': 'secret', 'custom': True, 'edited': True, 'special': o.food, 'habitat': o.home, 'defaultName': o.name, 'coats': coats}
if o.acts: sp['acts'] = o.acts.split(',')
if has_bored: sp['anims'] = {k: {'row': row, 'frames': 4, 'fps': SA[sn]['fps'], 'loop': True} for k, (sn, row) in extra.items()}
if o.play_label: sp['play'] = {'label': o.play_label, 'msg': o.play_msg or ''}
atlas['species'][o.key] = sp
json.dump(atlas, open(os.path.join(root, 'pets.json'), 'w'), indent=1, ensure_ascii=False)
print(f'added {o.name} ({len(coats)} coats){" with bored rows" if has_bored else ""}; now run: python3 tools/make_teen.py {o.key} and tools/make_coats.py {o.key} --sig-key … --sig-name … --sig-hue …')
