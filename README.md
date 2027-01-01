# Earth Landscapes

プラネタリウムに地上の景観を重ねるための WebGPU ライブラリです。観測地点ごとに周囲を 360° 描画し、建物や地形に隠れる太陽や星の見え方を計算します。

[デモで観測地点を選ぶ](https://earth-landscapes.chizumon.dev/) · [アプリへの組み込み](docs/embedding.md) · [景観データの配信](docs/distribution.md)

## ローカルで試す

Node.js 22 以上、Python 3.10 以上、WebGPU 対応ブラウザが必要です。リポジトリのルートで次を実行すると、アルマ望遠鏡の地点だけをビルドできます。

```sh
npm ci
npm run data
BAKE_SITES=L000025 npm run build
npm start
```

[ローカルのデモ](http://127.0.0.1:8080/?landscape=L000025)を開きます。別の地点を試すには、コマンドと URL の両方で `L000025` を[台帳](asset/catalog.json)の地点 ID に置き換えます。

全地点の静的サイトを生成するには `npm run site` を実行します。出力先は `dist/site/` です。配信には HTTPS を使用してください。

## 建物モデル

建物は `asset/building/` 以下の各フォルダにある `model.glb`（glTF 2.0、単位はメートル、Y が上）です。Blender などの 3D ツールで開いて差し替えられます。

- マテリアル名が仕上げを決めます。`glass` や `…Window` の面には夜に窓明かりが点きます。それ以外の名前は基本色で描きます。
- テクスチャと圧縮（Draco など）には対応していません。

## ライセンス

本プロジェクトの独自コードは [MIT ライセンス](LICENSE) で提供します。地図・地形データ、第三者のライブラリや素材には、それぞれの利用条件が適用されます。

[地点の一覧形式](docs/sites.md) · [地図・地形データの出典と利用条件](DATA.md) · [参考資料](docs/references.md) · [Three.js のライセンス](THREE-LICENSE.txt)
