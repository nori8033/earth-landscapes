# 景観データの配信

描画コードはアプリと同じオリジンに置き、景観データは `https://earth-landscapes.chizumon.dev/` から版を指定して読み込めます。ソースの取得や再ベイクは要りません。

## 配信の方針

- 認証情報を伴わない `GET` と `HEAD` を、すべてのオリジンに許可します。独自のリクエストヘッダーは付けないでください。
- 公開した版は上書きも削除もしません。古い版も同じ URL から取得できます。

| URL | 内容 | キャッシュ |
|---|---|---|
| `releases.json` | 公開順の版の一覧 | 毎回再検証 |
| `releases/<版>.json` | マニフェスト | 1 年、変更なし |
| `objects/<SHA-256>.<拡張子>` | ファイル本体 | 1 年、変更なし |

版の名前は、パッケージの版とマニフェストの SHA-256 の先頭 12 桁です（例 `0.9.0-0123456789ab`）。

## マニフェスト

| 項目 | 内容 |
|---|---|
| `format` | データ形式の番号。現在は 1 |
| `version`, `commit` | パッケージの版と、生成元のコミット |
| `libraries` | 描画ライブラリの版 |
| `code` | アプリのオリジンに置くファイル |
| `notices` | ライセンスとデータの出典 |
| `catalog` | 地点台帳 |
| `sites.<地点ID>` | 地点名 `name`、表示する出典 `sources`（名称と URL の組）、必要なデータ `files` |
| `files.<パス>` | 取得先 `url`（配信の基点からの相対）、`size`、`sha256` |

`files` のうち複数の地点が使うもの（地域の高さデータや樹木の画像など）は 1 件だけ載ります。版が変わっても内容が同じファイルは URL が同じなので、取得し直しません。

## 1 地点を表示する

1. 使う版を `releases.json` から選びます。
2. その版のマニフェストを読み、`code` のファイルを取得して、アプリのオリジンの同じディレクトリに名前を変えずに置きます。`notices` のファイルも添えてください。

```js
const data = 'https://earth-landscapes.chizumon.dev/'
const release = (await (await fetch(data + 'releases.json')).json()).at(-1).release // 選んだ版は固定します
const manifest = await (await fetch(`${data}releases/${release}.json`)).json()
for (const name of [...manifest.code, ...manifest.notices]) {
  const bytes = await (await fetch(data + manifest.files[name].url)).arrayBuffer()
  // アプリの配布物の landscapes/ に name として保存する
}
```

描画コードとデータは版ごとの組です。版を変えるときは `code` のファイルも置き直してください。

3. [組み込み手順](embedding.md)の `createLandscape` に `dataBase` と `release` を指定します。

```js
const landscape = await createLandscape({
  container: document.getElementById('view'),
  base: '/landscapes/',
  dataBase: 'https://earth-landscapes.chizumon.dev/',
  release: '0.9.0-0123456789ab',
  site: 'L000001',
})
```

4. 地点の `sources` を画面などに表示します。

## 検証とキャッシュ

`createLandscape` は表示の前に、次のすべてを確かめます。

- マニフェストが版の名前と一致し、形式の番号が読めるものであること
- `base` の描画コードがその版のものであること
- 地点に必要な全ファイルの大きさと SHA-256 が一致すること

どれかが満たされないときや取得できないときは、何も表示せずに Promise が理由付きで失敗します。既存の写真への切り替えなどはアプリ側で行ってください。応答がない場合は `timeout` で打ち切ります。

検証したファイルはブラウザの Cache Storage（`earth-landscapes`）に残ります。同じ版の再表示は通信せず、配信が止まっていても表示できます。版を変えると、足りないファイルだけを取得します。古い版を消すときは、このキャッシュを削除してください。

## ライセンス

コードは MIT License（`LICENSE.txt`）、Three.js は `THREE-LICENSE.txt` です。地図や標高などのデータはそれぞれの利用条件に従います（`DATA.md`）。OpenStreetMap 由来のデータは ODbL 1.0 で提供しているので、表示と再配布の際はクレジットを維持してください。

## 版を公開する

`python3 build_site.py` の後に `python3 publish_data.py` を実行すると、`dist/data/` に版ができます。公開中の一覧に追記するときは `--index releases.json` を付けます。デモサイトの更新（`demo.yml`）はこの手順で版を追加します。
