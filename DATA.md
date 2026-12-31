# 地域と観測地点の景観データ

東京の基準地点は科学技術館の屋上（北緯35.691562度、東経139.753075度、視点標高約43m）です。建築物の位置と外観、灯火、時刻変化は可視化用の近似です。測量や航空安全・法令適合性の確認には使用できません。

## 出典と加工

- 国土交通省 [Project PLATEAU](https://www.mlit.go.jp/plateau/) の[配信カタログ](https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets)から東京都区部の3D都市モデルを抽出・加工。都心部約3.65km圏の選択した地物8,711件と、約8kmまでの高層棟等615件です。LOD1と一部LOD2が混在し、全棟の収録はしていません。用途CSVは配信タイルからの転記で、調査時点と現在の利用は異なる場合があります。[PLATEAU利用規約](https://www.mlit.go.jp/plateau/site-policy/)
- [国土地理院の標高タイル](https://maps.gsi.go.jp/development/ichiran.html)（DEM PNG、ズーム14と9）を加工。近景地形と遠景の山の稜線を算出しています。
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。公園の水面、園路、樹木、建物外形と用途タグを加工。OSM由来のデータベース（park.json、osm-use.json、OSM補完を含む用途データ）は [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) に基づき提供します。再配布の際はクレジットと各データの利用条件を維持してください。
- [国土地理院の空中写真（全国最新写真）](https://maps.gsi.go.jp/development/ichiran.html#seamlessphoto)を科学技術館と東京駅前の配置の参考に使用。写真やタイル自体は同梱していません。

## 内容

- asset/region/R000001/index/plateau.json の各行は建物ID、GML ID、名称、東・北への距離、モデルの高低差（m）、自治体コード。plateau-usage.csv はGML IDと登録用途の対応表です。osm-use.json は一部の建物について用途候補、OSM way番号、外形の重なり率を保存しています。
- asset/region/R000001/index/uses.json は台帳と同順の登録用途・描画用途・判定根拠・描画コード。地域別の uses.json は三角形数と描画コードの連続列で、city.bin と extra.bin を順に連結して対応付けます。prepare_usage.py で再生成できます。
- 地域別の city.bin と extra.bin はそれぞれリトルエンディアン符号付16・32ビット整数、三角形ごとに東北上の3頂点と棟の下端と上端を8倍した11値。height.bin は4m間隔の遮蔽近似用です。
- dem.bin は16m間隔501×501点の南西から東、北順の標高を10倍したInt16。far.bin は4〜40、40〜85、85〜149kmの稜線の仰角の正接を10万倍し、北から時計回り4096分割したInt16。
- placements.json と lights.json は航空障害灯の推定位置と視点からの見通しを計算したものです。実際の灯火台帳ではありません。建築物の用途別の点灯量も演出です。

## 明石海峡 R000003

- 国土地理院の[標高タイル](https://maps.gsi.go.jp/development/ichiran.html)（DEM PNG、ズーム14、近傍はDEM5Aズーム15）を再標本化しました。dem.bin は streets.json の axis に沿う南向きの行、東向きの列の標高（0.1 m、Int16）です。原点は北緯34.64939度、東経135.00148度です。
- 国土地理院の[地理院地図Vector提供実験](https://github.com/gsi-cyberjapan/gsimaps-vector-experiment)の建物外形を加工し、近隣の住宅地などを補完しました。既存の外形との重なりを除外し、面積と地物種別から高さを推定しています。
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。明石・舞子・淡路の建物外形と道路・鉄道を抽出した streets.json は [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) で提供します。建物高さは height、building:levels、外形からの推定の順で決めています。明石海峡大橋の両主塔（way 400448367、400448366）、天文科学館（way 197982116）を配置の参考にしました。
