"""Generate the per-view SVG files and compile the browser module."""
from pathlib import Path
import gzip
import hashlib
import json
import subprocess
import sys

if not Path('asset/region/R000001/index/uses.json').exists():
    raise SystemExit('Missing landscape data. Run npm run data first.')
# CI prepared shared inputs before planning or merging the shards.
if '--verify' not in sys.argv:
    subprocess.run(['node', 'project.mjs'], check=True)
    subprocess.run(['node', 'bake-city.mjs'], check=True)
# The geometry each viewpoint can see, prebaked. Unchanged sites are skipped.
subprocess.run(['node', 'bake/view.mjs'] + (['--verify'] if '--verify' in sys.argv else []), check=True)
version = hashlib.sha256()
for path in sorted([*Path('asset').rglob('*.gz'), *Path('asset/building').rglob('*.glb')]):
    version.update(path.read_bytes())
# What the first picture needs about each site, before the viewer has loaded.
sites = {}
catalog = json.loads(Path('asset/catalog.json').read_text())
for item in catalog:
    key = item['id']
    if not key.startswith('L'):
        continue
    layout = Path(item['path'], 'layout.json')
    view = {} if key == 'L000001' else json.loads(layout.read_text())
    if key == 'L000001':
        minute = 1260
    elif key == 'L000002':
        minute = 900
    elif key == 'L000003':
        minute = 600
    else:
        minute = view.get('time', 690 if view.get('winter') else 615)
    # Only fetch external assets referenced by this pack. Some regions embed
    # their elevation raster and many landscapes have no raster at all.
    extras = {}
    pack = Path(item['path'], 'view/pack0.bin.gz')
    if pack.exists():
        with gzip.open(pack) as stream:
            header = json.loads(stream.read(int.from_bytes(stream.read(4), 'little')))
        if header['cityShade'] and not header.get('heights'):
            extras['heightMap'] = f"asset/region/{item['region']}/height.bin"
        extras['sprays'] = sorted({g['recipe'][1] for g in header['groups']
                                   if g['recipe'][0] == 'surface' and g['recipe'][1].startswith('spray-')})
    sites[key] = {
        **extras,
        'path': item['path'],
        'az': view.get('angle', 134.4),
        'el': view.get('pitch', 3.75),
        'fov': view.get('fov', 17),
        'minute': minute,
        'sun': {k: view[k] for k in ('lat', 'lon', 'offset', 'winter', 'timeZone') if k in view},
    }
stamp = f'--define:__DATA_VERSION__="{version.hexdigest()[:12]}"'
subprocess.run(['node_modules/.bin/esbuild', 'preview.mjs', '--bundle', '--minify', '--outfile=preview.js',
                '--define:__SITES__=' + json.dumps(sites, separators=(',', ':')), stamp], check=True)
subprocess.run(['node_modules/.bin/esbuild', 'main.js', '--bundle', '--minify', '--outfile=app.js',
                stamp], check=True)
subprocess.run(['node_modules/.bin/esbuild', 'landscape-host.mjs', '--bundle', '--minify', '--format=esm',
                '--define:__SITES__=' + json.dumps(sites, separators=(',', ':')), stamp,
                '--outfile=landscape-host.js'], check=True)
