"""Copy freshly generated sprites (from make_pets.py) into play/pets without losing anything made in the pet editor.

    python3 tools/sync_pets.py <generator output folder>

Coats marked "edited" keep their PNG and details, pets marked "custom" are kept whole, and an edited pet keeps
its name, group, food, room, activities, hatch name and coat list."""
import json, os, shutil, sys

src = sys.argv[1]
dst = os.path.join(os.path.dirname(__file__), '..', 'play', 'pets')
gen = json.load(open(os.path.join(src, 'pets.json')))
live = json.load(open(os.path.join(dst, 'pets.json'))) if os.path.exists(os.path.join(dst, 'pets.json')) else {'species': {}}
keep_files = set()
for k, s in live['species'].items():
    if s.get('custom'):
        gen['species'][k] = s
        keep_files |= {c['file'] for c in s['coats'].values()}
        continue
    if k not in gen['species'] or not s.get('edited'):
        continue
    g = gen['species'][k]
    for f in ('name', 'group', 'special', 'habitat', 'acts', 'defaultName', 'missing', 'edited', 'rebirth', 'play', 'swap'):
        if f in s:
            g[f] = s[f]
        else:
            g.pop(f, None)
    coats = {}
    for ck, c in s['coats'].items():
        if c.get('edited') or ck not in g['coats']:
            coats[ck] = c
            keep_files.add(c['file'])
        else:
            coats[ck] = g['coats'][ck]
    g['coats'] = coats
for extra in ('foods', 'rooms'):          # invented in the pet editor
    if live.get(extra):
        gen[extra] = live[extra]
used = {c['file'] for s in gen['species'].values() for c in s['coats'].values()}
for f in os.listdir(src):
    if f.endswith('.png') and f in used and f not in keep_files:
        shutil.copyfile(os.path.join(src, f), os.path.join(dst, f))
for f in os.listdir(dst):
    if f.endswith('.png') and f not in used:
        os.remove(os.path.join(dst, f))
json.dump(gen, open(os.path.join(dst, 'pets.json'), 'w'), indent=1, ensure_ascii=False)
open(os.path.join(dst, 'pets.json'), 'a').write('\n')
print(f'{len(used)} sprites, kept {len(keep_files)} from the editor')
