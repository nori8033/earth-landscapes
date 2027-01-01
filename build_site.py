"""Build the static project site in dist/site, with no repository or tag dependencies at runtime."""
from html import escape
import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile

from data import SCENE, TOKYO, AKASHI

OUTPUT = Path("dist/site")
LANDSCAPE = "L000001"


def versioned(path):
    digest = hashlib.sha256(Path(path).read_bytes()).hexdigest()[:16]
    return f"{path}?v={digest}"


def page(template, depth, asset=""):
    # Resolve scripts, fetch URLs and links relative to the project root.
    source = Path(template).read_text(encoding="utf-8")
    # Keep each route in sync with the catalogue embedded in the JS bundle.
    for path in ("app.js", "preview.js", "asset/catalog.json"):
        if path in source:
            source = source.replace(path, versioned(path))
    marker = '<html lang="ja">'
    assert source.count(marker) == 1
    return source.replace(
        marker,
        f'<html lang="ja" data-static-site="true" data-model="{asset}">\n'
        f'  <head><base href="{"../" * depth}" />',
    ).replace("</style>", "</style></head>", 1)


def area(path):
    country, city = path.split("/")[2:4]
    if country == "JP":
        for end, name in [(7, "北海道・東北"), (14, "関東"), (23, "中部"),
                          (30, "近畿"), (39, "中国・四国"), (47, "九州・沖縄")]:
            if int(city[:2]) <= end:
                return name
    return {"GB": "ヨーロッパ", "SE": "ヨーロッパ", "US": "北米・中南米",
            "CL": "北米・中南米", "MX": "北米・中南米", "IN": "アジア・オセアニア",
            "AU": "アジア・オセアニア"}.get(country, country)


def directory(catalog, regions):
    groups = {}
    models = {}
    for key, item in catalog.items():
        if key.startswith("L"):
            locations = groups.setdefault(area(item["path"]), {})
            locations.setdefault(item["region"], []).append(key)
        elif key.startswith("B"):
            region = catalog[item.get("landscape", LANDSCAPE)]["region"]
            models.setdefault(region, []).append(key)

    def link(key, route):
        item = catalog[key]
        keywords = escape(item.get("keywords", ""))
        return (f'<a href="{route}/{key}/index.html" data-keywords="{keywords}">'
                f'<span>{key}</span>{escape(item["name"])}　↗</a>')

    panes = []
    for label, locations in groups.items():
        count = sum(map(len, locations.values()))
        panes.append(f'<details class="area" open><summary>{label}<em>{count} 地点</em></summary>')
        for region, keys in locations.items():
            panes.append(f'<article><h3>{escape(regions[region]["name"])}</h3>')
            panes.extend(link(k, "landscape") for k in keys)
            ids = sorted(models.get(region, []))
            if ids:
                panes.append(f'<details><summary>建物・構造物 <em>{len(ids)}</em></summary><div class="models">')
                panes.extend(link(k, "building") for k in ids)
                panes.append('</div></details>')
            panes.append('</article>')
        panes.append('</details>')
    return "\n".join(panes)


def build(dest):
    def write(name, content):
        path = dest / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")

    def copy(name):
        path = dest / name
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(name, path)

    catalog = {row["id"]: row for row in json.loads(Path("asset/catalog.json").read_text())}
    regions = json.loads(Path("asset/region/index.json").read_text())
    for key, item in catalog.items():
        if not key.startswith("B"):
            continue
        if not re.fullmatch(r"B[0-9]{6}", key):
            raise ValueError(key)
        name = escape(catalog[key]["name"])
        html = page("index.html", 2, key).replace("科学技術館 屋上 ｜ Earth Landscapes", name + " ｜ Earth Landscapes")
        write(f"building/{key}/index.html", html)
        if item.get("landscape"):
            copy(f"asset/previews/{key}.webp")
            continue
        for ext in (".svg", ".json"):
            copy(SCENE + key + ext)
    write(f"landscape/{LANDSCAPE}/index.html", page("index.html", 2))
    for key in (k for k in catalog if k.startswith("L") and k != LANDSCAPE):
        html = page("index.html", 2).replace('data-model=""', f'data-landscape="{key}"')
        title = escape(catalog[key]["name"])
        html = html.replace("科学技術館 屋上 ｜ Earth Landscapes", title + " ｜ Earth Landscapes")
        html = html.replace("北の丸公園の街並み", title).replace("科学技術館 屋上", title)
        write(f"landscape/{key}/index.html", html)
        copy(catalog[key]["path"] + "/layout.json")
        folder = Path(catalog[key]["path"])
        layout = json.loads((folder / "layout.json").read_text(encoding="utf-8"))
        if "objects" in layout:
            lists = [layout[name] for name in ("objects", "edits") if name in layout]
            for name in [*lists, *sorted(path.name for path in folder.glob("*.glb"))]:
                copy(f"{folder.as_posix()}/{name}")
    # The one page a release's code needs, for hosts which read data elsewhere.
    write("viewer.html", page("index.html", 0))
    write("library/index.html", page("library.html", 1))
    home = Path("web/home.html").read_text(encoding="utf-8")
    write("index.html", home.replace("{{directory}}", directory(catalog, regions)))
    shutil.copyfile("LICENSE", dest / "LICENSE.txt")
    shutil.copyfile("web/marunouchi.webp", dest / "marunouchi.webp")
    for name in ("app.js", "preview.js", "landscape-host.js", "THREE-LICENSE.txt", "DATA.md", "asset/catalog.json",
                 "asset/region/R000001/index/plateau.json", "asset/region/R000001/index/uses.json"):
        copy(name)
    # The parts, leaves and surfaces which the viewer loads by name.
    for pattern in ("materials.webp", "foliage/*.webp", "models/*.glb"):
        for path in Path("asset/tokyo").glob(pattern):
            copy(path.as_posix())
    copy(SCENE + "layout.json")
    # pack.py prepared these. The complete city meshes stay out of the site.
    for filename in ("city.bin", "lights.json", "far.bin"):
        copy(SCENE + filename + ".gz")
    copy(catalog["L000002"]["path"] + "/city.bin.gz")
    for filename in ("dem.bin", "height.bin", "placements.json", "park.json"):
        copy(TOKYO + filename + ".gz")
    for filename in ("dem.bin", "streets.json"):
        copy(AKASHI + filename + ".gz")
    copy("asset/region/index.json")
    for key, item in catalog.items():
        if key.startswith("B"):
            copy(item["path"] + "/model.glb")
    for key, item in catalog.items():
        if key.startswith("L"):
            # bake.json lets ci/recover.py take a bake back from the published site.
            for name in ("bake.json", "pack0.bin.gz", "pack1.bin.gz", "landscape-outline.bin.gz"):
                copy(f"{item['path']}/view/{name}")


if __name__ == "__main__":
    OUTPUT.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT.parent) as work:
        site = Path(work) / "site"
        build(site)
        if OUTPUT.exists():
            shutil.rmtree(OUTPUT)
        site.rename(OUTPUT)
