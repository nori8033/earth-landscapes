"""Join city triangles to the PLATEAU registry and recover missing uses from local OSM footprints."""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

import numpy as np

scene = Path('asset/region/R000001')
rows = json.loads(Path('asset/region/R000001/index/plateau.json').read_text())
with open('asset/region/R000001/index/plateau-usage.csv', encoding='utf-8-sig') as f:
    usage = {r['gml_id']: r['bldg:usage'] for r in csv.DictReader(f)}
xyz = np.array([row[3:6] for row in rows])
raw = np.vstack([np.fromfile(scene / filename, dtype=dt).reshape(-1, 11)
                 for filename, dt in [('city.bin', '<i2'), ('extra.bin', '<i4')]]) / 8

# The tile exporter groups faces by building, but adjacent buildings can share
# identical quantized base/roof heights. Resolve ambiguous runs by trying splits.
def match(tris):
    verts = tris[:, :9].reshape(-1, 3)
    center = (verts.min(0) + verts.max(0)) / 2
    center[2] = tris[0, 10] - tris[0, 9]
    found = np.flatnonzero((np.abs(xyz - center) < .2).all(1))
    return int(found[0]) if len(found) == 1 else None

def parts(tris):
    idx = match(tris)
    if idx is not None:
        return [(idx, tris)]
    for cut in range(1, len(tris)):
        i = match(tris[:cut])
        if i is not None:
            j = match(tris[cut:])
            if j is not None and i != j:
                return [(i, tris[:cut]), (j, tris[cut:])]
    raise ValueError('Unmatched triangle run at ' + str(tris[0]))

runs = [item for t in np.split(raw, np.flatnonzero(np.diff(raw[:, 9:], axis=0).any(1)) + 1)
        for item in parts(t)]
assert len(set(i for i, _ in runs)) == len(rows) == len(runs)

def osm_use(t):
    if t.get('tourism') in ('hotel', 'hostel', 'guest_house'): return '宿泊施設'
    if t.get('amenity') == 'hospital': return '病院'
    return {'apartments':'共同住宅', 'house':'住宅', 'residential':'住宅',
            'office':'業務施設', 'retail':'商業施設', 'hotel':'宿泊施設',
            'hospital':'病院','school':'文教厚生施設','university':'文教厚生施設',
            'public':'公共施設'}.get(t.get('building'))

def spatial_matches(osm_file):
    import shapely as sh
    elements = json.loads(Path(osm_file).read_text())['elements']
    pts = {e['id']: ((e['lon'] - 139.753075)*90516, (e['lat'] - 35.691562)*110956)
           for e in elements if e['type'] == 'node'}
    footprints, tags = [], []
    for e in elements:
        if e['type'] != 'way': continue
        use = osm_use(e.get('tags', {}))
        nodes = e['nodes']
        if not use or len(nodes)<4 or nodes[0]!=nodes[-1] or not all(n in pts for n in nodes): continue
        footprints.append(sh.Polygon([pts[n] for n in nodes]).buffer(0))
        tags.append([use, e['id']])
    tree = sh.STRtree(footprints)
    result = {}
    for i,tris in runs:
        gid = rows[i][1]
        if usage[gid] not in ('不明','文教厚生施設','その他','商業施設'): continue
        poly = sh.union_all(sh.polygons(tris[:,:9].reshape(-1,3,3)[:,:,:2]))
        if poly.area < 1: continue
        for j in tree.query(poly):
            other = footprints[j]
            score = poly.intersection(other).area / poly.union(other).area
            if score >= .55 and (gid not in result or score > result[gid][2]):
                result[gid] = tags[j]+[round(score,3)]
    return result

cache = Path('asset/region/R000001/index/osm-use.json')
if len(sys.argv)>1:
    cache.write_text(json.dumps(spatial_matches(sys.argv[1]), ensure_ascii=False, indent=2))
osm = json.loads(cache.read_text())
profiles = {'業務施設':1, '共同住宅':2, '住宅':2, '宿泊施設':3, '商業施設':4,
            '官公庁施設':5, '文教厚生施設':5, '公共施設':5, '病院':6,
            '店舗等併用住宅':7, '作業所併用住宅':7, '工場':8, '供給処理施設':8, '運輸倉庫施設':8}
def classify(row):
    code,gid,name,x,y,h,_ = row
    u = usage[gid]
    label,source = u,'PLATEAU'
    if gid in osm and (u in ('不明','その他') or (u=='文教厚生施設' and osm[gid][0]=='病院')
                       or (u=='商業施設' and osm[gid][0]=='宿泊施設')):
        label,source = osm[gid][0], 'OSM way/'+str(osm[gid][1])
    elif '病院' in (name or '') and u in ('文教厚生施設','不明'):
        label,source = '病院','名称から推定'
    elif u in ('不明','その他'):
        label,source = ('業務施設' if h>=30 else '住宅'), '高さから推定'
    return [u,label,source,profiles[label]]
classes = [classify(r) for r in rows]
(scene/'uses.json').write_text(json.dumps([[len(t),classes[i][3]] for i,t in runs],separators=(',',':')))
Path('asset/region/R000001/index/uses.json').write_text(json.dumps(classes,ensure_ascii=False,separators=(',',':')))
print(len(classes),Counter(r[2].split()[0] for r in classes), Counter(r[1] for r in classes))
