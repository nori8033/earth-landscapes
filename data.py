"""Package or install a pinned landscape archive without embedding GitHub credentials."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

TAG = "v0.9.4"
NAME = f"regions-{TAG}.zip"
SCENE = "asset/landscape/JP/13101/L000001/"
TOKYO = "asset/region/R000001/"
AKASHI = "asset/region/R000003/"
FILES = [TOKYO + "index/" + f for f in ("plateau.json", "plateau-usage.csv", "uses.json", "osm-use.json")]
FILES += [TOKYO + f for f in ("city.bin", "extra.bin", "height.bin", "dem.bin",
                              "park.json", "placements.json", "uses.json")]
FILES += [SCENE + "lights.json", SCENE + "far.bin", AKASHI + "dem.bin", AKASHI + "streets.json"]
LOCK = Path("data.lock.json")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def package(root=Path(".")):
    archive = Path("dist") / NAME
    archive.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(archive, "w") as out:
        for name in FILES + ["DATA.md"]:
            out.writestr(zipfile.ZipInfo(name), (root / name).read_bytes(), zipfile.ZIP_DEFLATED)
    sha = digest(archive)
    install(archive)
    archive.with_suffix(".zip.sha256").write_text(f"{sha}  {NAME}\n")
    print(archive, sha)


def install(archive):
    lock = json.loads(LOCK.read_text())
    if lock["tag"] != TAG or lock["archive"] != NAME:
        raise SystemExit("Archive version or checksum mismatch")
    with zipfile.ZipFile(archive) as src:
        if sorted(src.namelist()) != sorted(FILES + ["DATA.md"]):
            raise SystemExit("Unexpected archive contents")
        for name in src.namelist():
            path = Path(name)
            data = src.read(name)
            if hashlib.sha256(data).hexdigest() != lock["files"][name]:
                raise SystemExit(f"Checksum mismatch: {name}")
            if name == "DATA.md":
                continue
            if path.exists() and path.read_bytes() != data:
                raise SystemExit(f"Back up local changes before installing: {path}")
        for name in FILES:
            path = Path(name)
            if not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(src.read(name))
    print("Verified", NAME)


def verify():
    lock = json.loads(LOCK.read_text())
    if lock["tag"] != TAG or lock["archive"] != NAME:
        raise SystemExit("Unexpected data version")
    for name in FILES + ["DATA.md"]:
        if digest(Path(name)) != lock["files"].get(name):
            raise SystemExit(f"Checksum mismatch: {name}")
    print("Verified bundled landscape data")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--pack"]:
        package(Path(sys.argv[2]) if len(sys.argv) == 3 else Path("."))
    elif sys.argv[1:2] == ["--pin"]:
        lock = dict(tag=TAG, archive=NAME,
                    files={name: digest(Path(name)) for name in FILES + ["DATA.md"]})
        LOCK.write_text(json.dumps(lock, indent=2) + "\n")
    elif len(sys.argv) == 2:
        install(Path(sys.argv[1]))
    elif os.environ.get("CITY_RELEASE_TAG"):
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(["gh", "release", "download", os.environ["CITY_RELEASE_TAG"],
                            "--repo", os.environ["GITHUB_REPOSITORY"], "--pattern", NAME,
                            "--dir", tmp], check=True)
            install(Path(tmp) / NAME)
    else:
        verify()
