"""Validate the indexes supplied by the versioned data pack (standard library only)."""
import json
import unittest
from pathlib import Path

from data import SCENE, TOKYO


def read(name):
    return json.loads(Path(name).read_text(encoding="utf-8"))


class TestData(unittest.TestCase):
    def test_assignments(self):
        rows = read("asset/region/R000001/index/plateau.json")
        uses = read("asset/region/R000001/index/uses.json")
        self.assertEqual(len(rows), len(uses))
        self.assertEqual(len(rows), len({r[1] for r in rows}))
        self.assertTrue(all(1 <= u[3] <= 8 for u in uses))
        known = {r[2]: u[1] for r, u in zip(rows, uses)}
        for label, expected in [
            ("新丸の内ビルディング", "業務施設"),
            ("東京ミッドタウン日比谷", "商業施設"),
            ("京王プラザホテル", "宿泊施設"),
            ("ザ・タワーグランディア", "共同住宅"),
            ("日本大学病院", "病院"),
        ]:
            self.assertEqual(known[label], expected)

    def test_mesh_coverage(self):
        runs = read(TOKYO + "uses.json")
        self.assertEqual(len(runs), len(read("asset/region/R000001/index/plateau.json")))
        self.assertTrue(all(n > 0 and 1 <= code <= 8 for n, code in runs))
        triangles = 0
        for filename, stride in [("city.bin", 22), ("extra.bin", 44)]:
            count, remainder = divmod(Path(TOKYO + filename).stat().st_size, stride)
            self.assertEqual(remainder, 0)
            triangles += count
        self.assertEqual(sum(n for n, _ in runs), triangles)

    def test_models(self):
        items = {r["id"]: r for r in read("asset/catalog.json")}
        for place in read(SCENE + "layout.json"):
            path = Path(items[place["asset"]]["path"])
            self.assertTrue((path / "model.glb").is_file())


if __name__ == "__main__":
    unittest.main()
