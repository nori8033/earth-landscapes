"""The ledger of the Tokyo parts, for development. It is not part of the published site.

Run after `npm run site` to add it to the local dist/site: python3 asset/tokyo/gallery.py
"""
import csv
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent


def rows(name):
    with (ROOT / 'data' / name).open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


def build(dest):
    dest.mkdir(exist_ok=True, parents=True)
    # Ship only assets referenced by the catalogue. Local reference files
    # and source artwork outside this list stay out of the distribution.
    catalogue = {r['id']: r for r in json.loads((ROOT / 'catalog.json').read_text())}
    files = {'catalog.json', 'materials.webp'}
    for row in catalogue.values():
        for key in ('path', 'preview', 'base', 'normal', 'orm', 'alpha', 'runtime'):
            if row.get(key):
                files.add(row[key])
    for name in sorted(files):
        path = Path(name)
        if path.is_absolute() or '..' in path.parts or (ROOT / path).resolve() != ROOT / path:
            raise ValueError(f'Invalid catalogue path: {name}')
        (dest / path).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / path, dest / path)
    items = json.loads((ROOT / 'data/inventory.json').read_text())
    facades = rows('facades.csv')
    for item in items:
        key = item['id']
        entry = catalogue[key]
        item['image'] = entry['preview']
        item['key'] = entry['key']
        if entry['key'] in ('station', 'signal', 'lamp'):
            item['focus'] = 'L000002'
        if entry['key'] in ('air', 'guard', 'kudanBay'):
            item['focus'] = 'L000001'
        item['targets'] = '、'.join(dict.fromkeys(
            r['target'] + ' ' + r['zone'] for r in facades
            if key in (r['part_ids'] + ' ' + r['surface_ids']).split()
        ))
        if entry['kind'] == 'part':
            item['spec'] = ' × '.join(str(round(z, 3)) for z in entry['extent_m']) + ' m'
        elif entry['kind'] == 'surface':
            item['spec'] = f"反復 {entry['width_m']} × {entry['height_m']} m　粗さ {entry['roughness']}"
            item['maps'] = [entry['base'], entry['normal'], entry['orm']]
    data = dict(items=items, refs={r['ref']: r for r in rows('photos.csv')})
    script = subprocess.check_output(['node_modules/.bin/esbuild', str(ROOT / 'gallery.js'),
                                      '--bundle', '--minify']).decode()
    html = (ROOT / 'gallery.html').read_text().replace('__DATA__', json.dumps(
        data, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c'))
    (dest / 'index.html').write_text(html.replace('__SCRIPT__', script.replace('</script>', r'<\/script>')))


if __name__ == '__main__':
    build(ROOT.parents[1] / 'dist/site/asset/tokyo')
