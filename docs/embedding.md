# 景観をアプリに組み込む

`npm run site` で生成した `dist/site/` の中身を、アプリと同じオリジンの `/landscapes/` に置きます。ブラウザで WebGPU が使えるように、HTTPS または localhost から開いてください。

```html
<div id="view" style="position:relative;width:100%;height:60vh"></div>
<script type="module">
  import { createLandscape } from '/landscapes/landscape-host.js'

  const landscape = await createLandscape({
    container: document.getElementById('view'),
    base: '/landscapes/',
    site: 'L000002',
    onLandscapeOutline(view) {
      view.date('2026-12-21')
      view.time(430)         // 現地の午前 7 時 10 分
      view.look(120, 8, 40)  // 方位角、仰角、縦画角（度）
    },
  })

  console.log(landscape.visible(120, 8, 0.27))
  console.log(landscape.sunlight())
</script>
```

描画コードだけをアプリに置き、景観データを配信元から版を指定して読み込むこともできます（[景観データの配信](distribution.md)）。

空は透明です。埋め込みの出力には霞をかけません。輪郭データが届くと `onLandscapeOutline` が呼ばれ、全景の描画が完了すると `createLandscape` の Promise が解決します。地点を離れるときは `landscape.dispose()` を呼びます。

- `time` は現地の午前 0 時からの経過分です。小数も指定できます。
- `visible(方位角, 仰角, 視半径)` は天体の見える割合を 0〜1 で返します。角度の単位は度です。
- `sunlight()` は太陽が見える時間帯ごとに `{ rise, set, riseError, setError }` を分単位で返します。
- 読み込みを中止するには `createLandscape` に `AbortSignal` を `signal` として渡します。`timeout` はミリ秒単位で、既定値は 60000、0 で無効です。

## アプリの GPUDevice を共有する

初回に `await prepareLandscape(device)` を実行すると、地点を選ぶ前に描画パイプラインを準備できます。`prepareLandscape` は同じモジュールからインポートします。

`createLandscape` に同じ `device` と `onFrame(view)` を渡し、コールバック内で `view.copyTo(texture)` を呼びます。テクスチャは `view.canvas` と同じサイズで、`COPY_DST` と `RENDER_ATTACHMENT` を指定してください。出力は乗算済みアルファです。
