"""Regenerate the compact, 9-column runtime sheet with ImageMagick."""
from pathlib import Path
import json
import subprocess

ROOT = Path(__file__).resolve().parent
sheets = {}
paths = []
for item in json.loads((ROOT / 'catalog.json').read_text()):
    if item['kind'] != 'surface' or item['integration'] == '配置保留':
        continue
    sheets[item['key']] = [len(sheets), item['width_m'], item['height_m']]
    paths.extend(str(ROOT / item[k]) for k in ('base', 'normal', 'orm'))
subprocess.run(['montage', *paths, '-tile', '9x', '-geometry', '256x256+0+0',
                '-quality', '91', str(ROOT / 'materials.webp')], check=True)
(ROOT / 'data/surfaces.json').write_text(json.dumps(sheets, indent=2) + '\n')
