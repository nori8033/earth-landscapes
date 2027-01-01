"""Turn the built site into a release of the landscape data (docs/distribution.md).

    python3 publish_data.py [site] [out] [--index releases.json]

Every file is stored once under the SHA-256 of its content, so that a published
file is never overwritten and releases share what did not change.
"""
import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess

# What a host deploys on its own origin, and what must accompany it.
CODE = ["landscape-host.js", "app.js", "preview.js", "viewer.html"]
NOTICES = ["LICENSE.txt", "THREE-LICENSE.txt", "DATA.md"]


def pack_header(path):
    with gzip.open(path) as stream:
        return json.loads(stream.read(int.from_bytes(stream.read(4), "little")))


def site_files(site, item, catalog):
    """The data which the embedded viewer reads for one landscape."""
    view = f"{item['path']}/view/"
    header = pack_header(site / (view + "pack0.bin.gz"))
    files = [view + name for name in ("landscape-outline.bin.gz", "pack0.bin.gz", "pack1.bin.gz")]
    if header["cityShade"] and not header.get("heights"):
        files.append(f"asset/region/{item['region']}/height.bin.gz")
    files += sorted({f"asset/tokyo/foliage/{group['recipe'][1].removeprefix('spray-')}.webp"
                     for group in header["groups"]
                     if group["recipe"][0] == "surface" and group["recipe"][1].startswith("spray-")})
    # Clock towers and a mirror, which the viewer moves or draws itself.
    files += [catalog[key]["path"] + "/model.glb"
              for key in dict.fromkeys([*header.get("live", []), header.get("mirror")]) if key]
    return files


def publish(site, out, commit, index=()):
    catalog = {row["id"]: row for row in json.loads((site / "asset/catalog.json").read_text(encoding="utf-8"))}
    regions = json.loads((site / "asset/region/index.json").read_text(encoding="utf-8"))
    package = json.loads(Path("package.json").read_text(encoding="utf-8"))
    files = {}

    def add(name):
        if name not in files:
            data = (site / name).read_bytes()
            digest = hashlib.sha256(data).hexdigest()
            url = f"objects/{digest}{Path(name).suffix}"
            files[name] = {"url": url, "size": len(data), "sha256": digest}
            (out / url).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(site / name, out / url)
        return name

    sites = {}
    for key, item in catalog.items():
        if not key.startswith("L"):
            continue
        layout = json.loads((site / item["path"] / "layout.json").read_text(encoding="utf-8"))
        # [title, URL] pairs: the credits to show with this landscape.
        sources = (isinstance(layout, dict) and layout.get("sources")) or regions[item["region"]]["sources"]
        sites[key] = {"name": item["name"], "sources": sources,
                      "files": [add(name) for name in site_files(site, item, catalog)]}

    manifest = {
        "format": 1,
        "version": package["version"],
        "commit": commit,
        "libraries": {"three": package["dependencies"]["three"].lstrip("^~")},
        "code": [add(name) for name in CODE],
        "catalog": add("asset/catalog.json"),
        "notices": [add(name) for name in NOTICES],
        "sites": sites,
        "files": files,
    }
    data = json.dumps(manifest, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()
    release = f"{package['version']}-{hashlib.sha256(data).hexdigest()[:12]}"
    (out / "releases").mkdir(parents=True, exist_ok=True)
    (out / f"releases/{release}.json").write_bytes(data)
    entry = {"release": release, "version": package["version"], "commit": commit}
    listed = [old for old in index if old["release"] != release] + [entry]
    (out / "releases.json").write_text(json.dumps(listed, indent=1) + "\n", encoding="utf-8")
    return release


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("site", nargs="?", default="dist/site", type=Path)
    parser.add_argument("out", nargs="?", default="dist/data", type=Path)
    parser.add_argument("--index", type=Path, help="the releases.json already published")
    args = parser.parse_args()
    commit = os.environ.get("GITHUB_SHA") or subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    previous = json.loads(args.index.read_text(encoding="utf-8")) if args.index else []
    if args.out.exists():
        shutil.rmtree(args.out)
    print("Release", publish(args.site, args.out, commit, previous))
