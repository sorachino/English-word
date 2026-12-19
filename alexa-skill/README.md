# 句動詞クイズ Alexaスキル

Alexaに「アレクサ、句動詞クイズを開いて」と言うと、句動詞の意味を4択で出題するカスタムスキル。
回答結果は english-word アプリと同じ Firebase RTDB に書き戻されるので、

- 今日の回答数（`dailyCounts/ちーの/{日付}`、200問カウント）
- 回答ログ（`users/ちーの/answerLog/{日付}`、`m: "alexa"`）
- 日別ログ・単語ごとの正誤・苦手リスト・SRS（復習間隔）・ランキング集計

がアプリと連動する。アプリ側の per-session merge に乗る形式で書くため、アプリと同時に使っても記録は壊れない。

SwitchBotハブ4のKataには自作スキルを入れられないので、音声はAlexa（Echo等）側で動かす。

## 使い方

- 「アレクサ、句動詞クイズを開いて」→ 出題開始
- 「1番」〜「4番」で回答。正誤と例文のあと、すぐ次の問題が出る
- 「もう一度」→ 問題を繰り返す
- 「今日何問やった」→ アプリと合わせた今日の回答数と、200問までの残りを答える
- 「やめて」→ その回の正解数を言って終了

## 構成

```
alexa-skill/
  interactionModels/custom/ja-JP.json  対話モデル（呼び出し名: 句動詞クイズ）
  lambda/index.js                      Lambdaハンドラ（依存パッケージなし、Node.js 18+）
  lambda/words.json                    句動詞データ（data.jsから生成、458件）
  scripts/generate-words.js            data.js → words.json 生成スクリプト
  test/test.js                         ローカル簡易テスト（Firebase接続なし）
```

句動詞データを更新したら `node scripts/generate-words.js` で `words.json` を作り直して、Lambdaに再デプロイする。

## セットアップ手順（Chinoがやる作業）

アカウント作成と認証情報の発行は本人しかできないため、以下はChinoの作業になる。
所要時間の目安は30〜60分。公開（認定申請）は不要で、開発中スキルのまま自分のAlexaで使える。

### 1. Firebase サービスアカウントを用意する

LambdaからRTDBに書き込むための鍵。RTDBのルール（匿名UIDホワイトリスト）をバイパスできるので、**絶対にrepoやチャットに貼らない**。

1. [Firebaseコンソール](https://console.firebase.google.com) でプロジェクト `english-word-83c2a` を開く
2. 歯車アイコン →「プロジェクトの設定」→「サービス アカウント」タブ
3. 「新しい秘密鍵の生成」→ JSONファイルがダウンロードされる
4. このJSONの中身を、後述のLambda環境変数 `FIREBASE_SERVICE_ACCOUNT_JSON` に設定する
   （改行で壊れる場合は、ファイル全体をbase64化した文字列でも可。コード側で両対応）

### 2. Amazon開発者アカウントとスキルを作る

1. [Alexa Developer Console](https://developer.amazon.com/alexa/console/ask) に、普段Alexaで使っているAmazonアカウントでログイン
   （開発者アカウントが無ければその場で作成。氏名・住所等の入力が必要）
2. 「スキルの作成」→ スキル名「句動詞クイズ」、プライマリロケール「日本語（日本）」、
   モデル「カスタム」、ホスティング「Alexa-hosted（Node.js）」を選んで作成
   - Alexa-hostedならLambdaの作成・デプロイがコンソール内で完結するのでおすすめ
   - 自前のAWS Lambdaを使う場合は「独自のプロビジョニング」を選び、後述の環境変数をLambda側に設定する
3. 左メニュー「対話モデル」→「JSONエディタ」に、このフォルダの
   `interactionModels/custom/ja-JP.json` の中身を貼り付けて「モデルを保存」→「モデルをビルド」
   - 呼び出し名「句動詞クイズ」が弾かれた場合は「えいごクイズ」等に変える（その場合の起動フレーズも変わる）

### 3. コードをデプロイする

Alexa-hostedの場合:

1. 上部タブ「コード」を開く
2. `lambda/index.js` の中身をエディタの `index.js` に貼り付ける
3. ファイル一覧で「新規ファイル」から `words.json` を作り、`lambda/words.json` の中身を貼り付ける
   （`index.js` と同じ階層に置くこと）
4. 「デプロイ」を押す

自前Lambdaの場合: `lambda/` の中身（`index.js` と `words.json`）をzip化してLambda（Node.js 18以降）にアップロードし、
Alexa Skills Kit のトリガーを追加、スキル側のエンドポイントにLambdaのARNを設定する。

### 4. 環境変数を設定する

Lambdaの環境変数に以下を設定する（Alexa-hostedの場合は「コード」画面下部の環境変数、またはAWSコンソールから）。

| 変数名 | 値 |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | 手順1のJSON全体（またはbase64化した文字列） |
| `QUIZ_NICKNAME` | `ちーの`（省略可。既定値が「ちーの」） |
| `FIREBASE_DATABASE_URL` | 省略可（既定値が現行RTDBのURL） |

未設定のままでもクイズ自体は動くが、アプリには連動しない（「今日何問やった」も答えられない）。

### 5. 実機でテストする

1. Alexa Developer Console上部タブ「テスト」で「開発中」を選び、
   「句動詞クイズを開いて」と入力して出題されるか確認する
2. 自分のAlexaで「アレクサ、句動詞クイズを開いて」と言う
   （開発者アカウントと同じAmazonアカウントのデバイスなら、開発中スキルがそのまま使える）
3. 数問答えたあと、アプリ側で今日の回答数が増えていること、
   または `dailyCounts/ちーの/{今日の日付}` が増えていることを確認する

うまくいかないときは、Alexa Developer Console「テスト」画面のJSON入出力と、
Lambdaのログ（CloudWatch）で `recordAnswer failed` が出ていないかを見る。

## 設計メモ

- 出題形式は「句動詞を英語で読み上げ → 意味の4択を日本語で読み上げ → 番号で回答」。
  意味を自由回答させる形式は音声認識の誤判定が多いため採用していない。
- 誤答選択肢は同じCEFR帯の語の意味を優先して選ぶ。
- 書き込みはRTDB REST APIのETag条件付きPUT（トランザクション）で行い、
  アプリ側と同時に書いても競合で壊れない。失敗時はクイズを止めずログに残す。
- 回答ログのセッションIDはAlexaセッションごとに一意。アプリの
  `mergeAnswerLogEntries`（セッション単位で長い方を採用）でそのまま合体できる。
- 依存パッケージなし（ask-sdkもfirebase-adminも使わない）ので、zipが小さく更新が楽。
