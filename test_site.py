"""Check the static artifact under a repository subpath without network access."""
import gzip
import hashlib
import json
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from build_site import OUTPUT, SCENE
from publish_data import publish


class References(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.base = urljoin("https://example.org/earth-landscapes/", path)
        self.references = []
        self.feed((OUTPUT / path).read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        props = dict(attrs)
        if tag == "base":
            self.base = urljoin(self.base, props["href"])
        elif "href" in props or "src" in props:
            self.references.append(urljoin(self.base, props.get("href", props.get("src"))))


class StaticSite(unittest.TestCase):
    def test_routes(self):
        layout = json.loads((OUTPUT / SCENE / "layout.json").read_text())
        catalog = json.loads((OUTPUT / "asset/catalog.json").read_text())
        routes = ["library/"] + [f"landscape/{item['id']}/" for item in catalog if item["id"].startswith("L")]
        for item in catalog:
            if item["id"].startswith("B"):
                self.assertTrue((OUTPUT / item["path"] / "model.glb").is_file(), item["id"])
        for model in layout:
            key = model["asset"]
            path = f"building/{key}/"
            routes.append(path)
            self.assertIn(f'data-model="{key}"', (OUTPUT / path / "index.html").read_text())
            for suffix in (".svg", ".json"):
                self.assertTrue((OUTPUT / SCENE / (key + suffix)).is_file())
        root = "https://example.org/earth-landscapes/"
        digest = hashlib.sha256((OUTPUT / "app.js").read_bytes()).hexdigest()[:16]
        home = References("index.html")
        for route in routes:
            self.assertIn(root + route + "index.html", home.references)
            refs = References(route + "index.html")
            self.assertEqual(refs.base, root)
            if route.startswith("landscape/"):
                self.assertIn(root + "app.js?v=" + digest, refs.references)
                if route != "landscape/L000001/":
                    self.assertIn(f'data-landscape="{route.split("/")[1]}"', (OUTPUT / route / "index.html").read_text())
            for url in refs.references + home.references:
                if url.startswith("https://example.org/"):
                    self.assertTrue(url.startswith(root), url)
                    target = OUTPUT / url[len(root):].split("?")[0]
                    self.assertTrue(target.exists(), url)
        self.assertTrue((OUTPUT / "marunouchi.webp").is_file())

    def test_directory(self):
        catalog = json.loads((OUTPUT / "asset/catalog.json").read_text())
        html = (OUTPUT / "index.html").read_text()
        directory = html.split('id="directory">')[1].split('</section>')[0]
        self.assertGreater(directory.count('<details class="area" open>'), 1)
        for item in catalog:
            key = item["id"]
            route = "landscape" if key.startswith("L") else "building"
            self.assertEqual(directory.count(f'href="{route}/{key}/index.html"'), 1, key)

    def test_viewpoints(self):
        catalog = json.loads((OUTPUT / "asset/catalog.json").read_text())
        for item in catalog:
            key = item["id"]
            if not key.startswith("L") or key == "L000001":
                continue
            zone = {"L000003": "CDT", "L000012": "AEST"}.get(key)
            layout = json.loads((OUTPUT / item["path"] / "layout.json").read_text())
            self.assertEqual(layout["id"],key)
            self.assertTrue(layout["zone"])
            if zone: self.assertEqual(layout["zone"],zone)
            html = (OUTPUT / "landscape" / key / "index.html").read_text()
            self.assertIn(f'data-landscape="{key}"', html)
            self.assertIn(item["name"], html)

    def test_standalone_models(self):
        catalog = json.loads((OUTPUT / "asset/catalog.json").read_text())
        digest = hashlib.sha256((OUTPUT / "app.js").read_bytes()).hexdigest()[:16]
        home = References("index.html")
        for item in catalog:
            if not item.get("landscape"):
                continue
            key = item["id"]
            route = f"building/{key}/"
            self.assertIn("https://example.org/earth-landscapes/" + route + "index.html", home.references)
            self.assertIn(f'data-model="{key}"', (OUTPUT / route / "index.html").read_text())
            self.assertTrue((OUTPUT / f"asset/previews/{key}.webp").read_bytes().startswith(b"RIFF"))

    def test_compressed_data(self):
        needed = [SCENE + name for name in ("city.bin", "far.bin", "lights.json")]
        needed.append("asset/landscape/JP/13101/L000002/city.bin")
        needed += ["asset/region/R000001/" + name for name in ("height.bin", "dem.bin", "park.json", "placements.json")]
        needed += ["asset/region/R000003/" + name for name in ("dem.bin", "streets.json")]
        size = 0
        for name in needed:
            packed = (OUTPUT / (name + ".gz")).read_bytes()
            size += len(packed)
            self.assertTrue(gzip.decompress(packed))
            self.assertFalse((OUTPUT / name).exists())
        self.assertLess(size, 4_000_000)

    def test_viewer_textures(self):
        for pattern in ("materials.webp", "foliage/*.webp", "models/*.glb"):
            files = list(Path("asset/tokyo").glob(pattern))
            self.assertTrue(files, pattern)
            for path in files:
                self.assertTrue((OUTPUT / path).is_file(), str(path))

    def test_library_placements(self):
        name = "asset/region/R000001/placements.json.gz"
        library = (OUTPUT / "library/index.html").read_text()
        self.assertIn(name, library)
        self.assertEqual(gzip.decompress((OUTPUT / name).read_bytes()), Path(name[:-3]).read_bytes())

    def test_local_links(self):
        root = "https://example.org/earth-landscapes/"
        for html in OUTPUT.rglob("*.html"):
            page = html.relative_to(OUTPUT).as_posix()
            for url in References(page).references:
                if url.startswith("https://example.org/"):
                    self.assertTrue(url.startswith(root), (page, url))
                    path = urlsplit(url[len(root):]).path
                    self.assertTrue((OUTPUT / path).exists(), (page, url))

    def test_notices(self):
        self.assertEqual((OUTPUT / "LICENSE.txt").read_bytes(), Path("LICENSE").read_bytes())
        self.assertEqual((OUTPUT / "THREE-LICENSE.txt").read_text(),
                         Path("node_modules/three/LICENSE").read_text())
        self.assertEqual((OUTPUT / "DATA.md").read_bytes(), Path("DATA.md").read_bytes())

    def test_landscape_files(self):
        for item in json.loads((OUTPUT / "asset/catalog.json").read_text()):
            if item["id"].startswith("L"):
                view = OUTPUT / item["path"] / "view"
                self.assertEqual({f.name for f in view.iterdir()},
                                 {"bake.json", "pack0.bin.gz", "pack1.bin.gz", "landscape-outline.bin.gz"})
                for file in view.glob("*.gz"):
                    self.assertTrue(gzip.decompress(file.read_bytes()), file)

    def test_exclusions(self):
        for f in OUTPUT.rglob("*"):
            self.assertFalse(f.is_symlink())
            self.assertFalse(f.name.startswith("."), f)
            self.assertNotIn(f.suffix, {".py", ".mjs", ".csv", ".zip", ".sha256"})
            self.assertNotIn(f.name, {".git", ".github", "node_modules", "osm-use.json"})

    def test_release(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory)
            release = publish(OUTPUT, out, "0" * 40, [{"release": "earlier"}])
            data = (out / f"releases/{release}.json").read_bytes()
            self.assertTrue(release.endswith("-" + hashlib.sha256(data).hexdigest()[:12]))
            self.assertEqual([row["release"] for row in json.loads((out / "releases.json").read_text())], ["earlier", release])
            manifest = json.loads(data)
            catalog = json.loads((OUTPUT / "asset/catalog.json").read_text())
            self.assertEqual(sorted(manifest["sites"]), sorted(item["id"] for item in catalog if item["id"].startswith("L")))
            for name, entry in manifest["files"].items():
                stored = (out / entry["url"]).read_bytes()
                self.assertEqual((len(stored), hashlib.sha256(stored).hexdigest()), (entry["size"], entry["sha256"]), name)
            for key, site in manifest["sites"].items():
                self.assertTrue(site["sources"] and set(site["files"]) <= set(manifest["files"]), key)


if __name__ == "__main__":
    unittest.main()
