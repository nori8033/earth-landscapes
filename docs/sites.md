# 一覧から組み立てる地点

地点の形は、手書きのプログラム（`scene.mjs`）の代わりに、JSON の一覧（`generated.json`）から組み立てられます。`layout.json` に次の行を足すと、この方式になります。

```json
"objects": "generated.json"
```

地点を公開するには、ほかの地点と同じく [`asset/catalog.json`](../asset/catalog.json) と [`asset/region/index.json`](../asset/region/index.json) への登録が要ります。

## 自動で作る

```sh
node generate.mjs L000033 34.8369 134.6935 "姫路城 三の丸広場" --detail=450
```

観測点の緯度経度から、OpenStreetMap の建物・水面・樹林・樹木と、標高（日本は地理院タイル、それ以外は Mapzen）を読んで `generated.json` を書き、地点を台帳に登録します。新しい地点のフォルダは `asset/landscape/user/<ID>/` です。

- 再実行すると `generated.json` だけを作り直します。`layout.json` と `edits.json` は、ないときにだけ作ります。
- `--radius=600`（建物と樹木を読む半径）、`--ground=grass|paving`、`--offset=9`（標準時との時差）、`--elevation=gsi|terrarium` を指定できます。
- `--detail=450` を付けると、その半径内の地形を約 5 m 間隔にします。石垣や崖がある地点向けです。
- 高さのタグがない建物は、階数か種類から推定し、`guessedHeight` を付けます。
- 観測点を内側に含む建物は省き、実行時に知らせます。
- 建物は外形を高さ分だけ立ち上げた形です。城や寺院の屋根の重なりなどは再現しません。
- 取得先は公開サーバーで、混雑時は自動で再試行します。`OVERPASS_URL` で別のサーバーを指定できます。
- 生成物には OpenStreetMap の [ODbL](https://www.openstreetmap.org/copyright) が適用されます。
- プロキシの内側では `NODE_USE_ENV_PROXY=1` を付けて実行してください。

## ファイルの形

```json
{
  "terrain": [
    { "bounds": [34.99, 135.99, 35.01, 136.01], "rows": [[52, 55, 61], [50, 51, 56], [49, 50, 52]] }
  ],
  "items": [
    { "id": "osm:way/1", "type": "building", "height": 24, "footprint": [[35.0004, 136.0], [35.0004, 136.0002], [35.0002, 136.0002]] },
    { "id": "osm:node/2", "type": "tree", "at": [35.0003, 136.0004], "height": 8 }
  ]
}
```

- 座標は `[緯度, 経度]`、長さはメートルです。
- `id` は一覧の中で重複できません。
- ここにない項目（名前や方位のメモなど）は無視されます。

## 地形（`terrain`）

標高（海抜メートル）の格子です。`bounds` は `[南, 西, 北, 東]`、`rows` は北の行から南へ、各行は西から東へ、端の点を含めて並べます。格子は細かい順に書きます。後の格子のうち、中心が前の格子に入る升目は描きません。そのため、境目は粗い格子の線に合わせてください。

`rows` の `null` は海です。角に `null` がある升目は水面になります。

`terrain` を省くと、半径 2 km の平らな地面になります。`"ground": "paving"` で舗装にできます。

## 物（`items`）

| `type` | 必須 | 任意 |
|---|---|---|
| `building` 建物 | `footprint`（角の座標）、`height` | `holes`（中庭）、`minHeight`（下端の高さ）、`color`、`windows`、`roof`（`flat` か `pyramid`）、`roofHeight`、`roofColor` |
| `water` 水面 | `area` | `holes` |
| `wood` 樹林 | `area` | `holes`、`height`、`spacing`（間隔、3 m 以上）、`leaves`（`needle` で針葉樹） |
| `tree` 樹木 | `at` | `height`、`leaves` |
| `model` 3D モデル | `at`、`model` | `rotation`（上から見て反時計回りの度）、`scale`、`base`（地面からの高さ） |

- 色は `"b5523e"` のように 6 桁で書きます。
- `windows` は窓の種類の名前（[`facade.mjs`](../asset/building/JP/13101/facade.mjs) の一覧）か `false` です。省くと、高さ 12 m 以上で `color` のない建物に窓が付きます。
- `model` は、カタログの建物 ID（`B000031` など）か、同じフォルダに置いた GLB のファイル名です。観測点が建物の内側に入ると空が隠れるので、大きさに注意してください。

樹木は観測点から 150 m 以内では幹と葉を描き、それより遠くでは樹冠だけを描きます。

## 調整する

`generated.json` は作り直すと上書きされるので、直したいことは `edits.json` に書きます。`layout.json` の `"edits": "edits.json"` で読み込みます。

```json
[
  { "op": "hide", "id": "osm:node/7890", "note": "今はない木" },
  { "op": "set", "id": "osm:way/123456", "height": 31, "color": "8a3b2e" },
  { "op": "move", "id": "osm:way/222", "at": [35.0001, 136.0002] },
  { "op": "replace", "id": "osm:way/333", "model": "tower.glb", "rotation": 30 },
  { "op": "add", "id": "user:1", "type": "tree", "at": [35.0004, 136.0001], "height": 12 }
]
```

| `op` | 指定するもの | 働き |
|---|---|---|
| `hide` | `id` | 物を消します |
| `set` | `id` と書き換える項目 | 値を上書きします |
| `move` | `id`、`at` | その座標へ移します（面は中心を合わせます） |
| `replace` | `id`、`model` | 3D モデルに置き換えます。`at`、`rotation`、`scale`、`base` も指定できます |
| `add` | 物の項目すべて | 物を足します。`id` はほかと重ならない名前にします |

操作は上から順に適用します。`note` はメモで、無視されます。再生成で対象の物がなくなった操作は適用されず、生成とベイクの出力（`?live` ではブラウザのコンソール）で知らせます。

## 直したい物を見つける

地点の画面の「設定・出典」で「モデルIDを表示」を入れると、中央の＋の先にある物の `id` と名前、その位置の緯度経度と距離が出ます。地面を指すと座標だけが出るので、`add` や `move` の `at` に使えます。

`generated.json` は 1 件が 1 行で、名前、視点からの方位（`az`、北から時計回りの度）、距離（`m`）も書いてあるので、エディタの検索でも探せます。

## 書き間違いを確かめる

```sh
node check.mjs L000033
```

JSON の構文、知らない項目、値の型、重なった `id`、ないモデルを「誤り」、対象がなくなった操作を「注意」として知らせます。VS Code では [`edits.schema.json`](../asset/schema/edits.schema.json) により、入力候補と波線が出ます。

## 表示の確認

ベイクせずに確かめるには、URL に `&live` を付けます。`edits.json` などを直して再読み込みすると反映されます。確定したら `npm run build` でベイクします。
