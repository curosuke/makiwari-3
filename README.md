# 巻き割り3

**[ブラウザで遊ぶ](https://curosuke.github.io/makiwari-3/)**

![巻き割り3のタイトル画面](docs/cover.png)

秋の湖畔で薪を割る、1ボタンの反射神経ゲームです。WebGL 2 が使えるときはThree.jsで3D表示し、初期化できない場合は自動でCanvas 2Dの軽量表示に切り替えます。公開版は `docs/index.html` と `docs/media/` を同じサイトから配信します。オフライン用に1ファイルで持ち運ぶ場合は、`npm run build` で作った `dist/index.html` をブラウザで開いてください。

## スキンと効果音

タイトル画面の「スキン」で、木こりとキツネが登場する「クラシック」と、一人称で斧を振る「超リアル」を切り替えられます。初回はクラシックです。選択はブラウザ内に保存し、判定、ベスト記録、音の設定は共通です。[超リアルで開く](https://curosuke.github.io/makiwari-3/?skin=real) と [超リアルの軽量表示](https://curosuke.github.io/makiwari-3/?lite=1&skin=real) も使えます。

両スキンで、斧が当たるタイミングに打撃音・繊維が裂ける音・割れた木片が落ちる音を合わせます。生成した効果音を切り出して加工し、3種類の打音が続けて同じにならないようにしています。斧の風切り音と薪を置く音は別に鳴らします。

## Chromeで画面が開かない場合

[軽量表示で遊ぶ](https://curosuke.github.io/makiwari-3/?lite=1) を開くとWebGLを使わずに起動します。ブラウザの設定変更は不要です。キャラクターの動きには、同じ3Dモデルを事前に描画したコマを使います。操作、判定、得点、自己ベスト、シェアは通常表示と共通です。ゲーム中にWebGLが使えなくなった場合は、軽量表示に切り替えて一時停止します。「つづける」で再開できます。

## 操作

| 操作 | マウス・タッチ | キーボード |
| --- | --- | --- |
| 開始 | スタート | スペース、Enter |
| 薪割り | 画面を1回押す | スペース、Enter |
| 見送り | 押さずに待つ | 押さずに待つ |
| 一時停止、再開 | 右上の停止、つづける | Esc、P |
| 再挑戦 | もう一度 | スペース、Enter |

- 普通の薪、枝つきの薪、木彫りのクマとフクロウを割ります。お腹の年輪が木彫りの目印です。
- ぬいぐるみは最大3個続けて出ます。茶色のクマには縫い目と赤いリボン、フクロウには白い目の縁があります。
- 時間切れか誤打で終了します。1本目は1.9秒、2本目以降は1.22秒から最短0.42秒まで徐々に短くなります。置き終わる直前の100ミリ秒は先行入力できます。
- 割った薪を左右に積み、100本ごとに2.7秒の達成演出を挟みます。演出中のタップで失敗することはありません。合計本数はそのままで、次の山を積み始めます。
- 右上の「？」から見本を確認できます。ベスト記録と音の設定は保存可能な場合に限りブラウザ内に保存します。別の端末やURLで開くと別記録になる場合があります。

## 結果のシェア

「記録をシェア」からXとLINEの投稿画面、文章のコピー、1440×810のPNG画像保存が利用できます。Web Shareに対応した環境ではほかのアプリにも共有できます。対応端末では画像も添付します。XとLINEの専用ボタンから画像付きで投稿したい場合は、保存した画像を投稿先で添付してください。投稿や送信の確定は利用者が行います。

ローカルファイル、localhost、数値IP等で遊んだ場合、共有文にリンクは入りません。通常の公開ドメインでは表示中のURLから検索パラメーターとフラグメントを除いたものが入ります。ステージング用ドメインでの利用時は `src/share.js` の `gameURL` で公開対象を指定できます。

## 開発と検証

Node.js 22.13.0、npm 10.9.2、ローカルのGoogle Chromeで確認しています。プロジェクトのルートで実行します。

```powershell
npm ci
npm test
npm run build
npm run test:browser
npm run test:compat
npm run test:mobile
npm run test:skin
node skin.test.mjs --gl
```

- `npm test` で時間の境界、誤打、100種類の乱数系列で各1,000本、共有リンクの生成を検証します。
- `npm run test:browser` はローカルにインストールされたChromeをヘッドレス起動し、クリック、タッチ、停止と再開、リトライ、画像保存、ローカル記録を確認します。SNSに送信しません。確認画像は `final-check/` に残ります。
- `npm run test:compat` はWebGLを無効にしたChromeで、PCとスマホ相当の描画や操作を検証します。通常版テストではプレイ中のWebGL喪失と続行も確認します。
- `node mobile.test.mjs` はスマホの縦横画面で、ベスト記録と操作ボタンの間隔を検証します。Playwright用WebKitを導入済みの場合は `--webkit` でも実行できます。
- `node skin.test.mjs` は軽量表示、`--gl` はWebGLでスキンの切り替え、保存、効果音、結果画像を確認します。スキンとメニューのテストは `--live` で公開版を指定できます。
- `npm run bake` は立体モデルを更新したときに両スキンの軽量表示用のコマを再生成します。通常のビルドには不要です。
- `npm run preview` でフレーム検証用の `preview.html` ができます。`npm run gallery` で連続フレームや画面比の比較画像を生成します。開発用のビルドは `dist/` に出力されます。
- `npm run frames` は動作見本のため、97本の状態から出現順と入力時刻を決めたシーンを描画します。`npm run frames -- --skins` でクラシックのタイトルから超リアルに切り替わる見本を作れます。実際のスコア履歴は使用しません。生成される `render/` のPNG連番とモノラル効果音は以下のように動画化できます。

```powershell
ffmpeg -framerate 30 -i render/frame%04d.png -f f32le -ar 44100 -ac 1 -i render/foley.f32 -c:v libx264 -crf 15 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 160k -shortest preview.mp4
```

## GitHub Pages への反映

`npm run pages` を実行し、更新したソース、`docs/index.html`、`docs/media/` を一緒に main ブランチに反映します。GitHub Pages は main の `/docs` を配信します。カバー画像を変える場合は `docs/cover.png` を更新してください。広告配信と外部の解析タグは使用していません。

## 構成と素材

| ファイル | 内容 |
| --- | --- |
| src/game.mjs | 出現順、判定時間、状態遷移 |
| src/app.js、src/share.js | 操作、保存、結果、SNS共有 |
| src/canvas.js、src/canvas-effects.js | 軽量表示、演出、共有画像用の描画 |
| src/pose.js | 両方式に共通のアニメーションと表示位置 |
| bake.mjs、src/bake.js | 軽量表示用の画像とコマ別の座標を生成 |
| src/world.js | Three.jsのカメラ、光源、演技の同期、描画負荷調整 |
| src/axe.js、src/natural.js | 一人称の斧と木材の質感 |
| src/skin.css | スキン選択と画面サイズ別の配置 |
| src/woodsman.js、src/fox.js | 木こりとキツネの立体モデルと動き |
| src/timber.js、src/pile.js | 年輪と樹皮、薪割り、積み上げ |
| src/bear.js、src/plush.js | 木彫りとぬいぐるみ、断面 |
| src/effects.js、src/particles.js | 木片、木の葉、水面のきらめき、綿、紙吹雪 |
| src/mark.js、src/audio.js | ロゴと効果音 |
| assets | このゲーム用に生成した横長・縦長の風景画、木材のテクスチャ、加工済みの効果音、3Dから描画した軽量表示用画像と座標。背景は固定で、前景と一部の環境演出をリアルタイム描画 |
| THIRD_PARTY.txt | Three.js、Dela Gothic One、M PLUS Rounded 1c のライセンス。ビルド後のHTMLにも同梱 |

## 参考にした公開資料

[4Gamerの実機記事](https://www.4gamer.net/games/999/G999903/20170406119/)で一操作の判断と紛らわしい色・形を確認し、[プレイ動画の500本到達前後](https://www.youtube.com/watch?v=GQ2SUqgZb1Q&t=1036s)で積み上げ、区切り、再開の関係を確認しました。参考元の画像、モデル、音声、プログラムは収録していません。

