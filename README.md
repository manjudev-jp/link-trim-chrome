# <img src="extension/icons/48.png" width="32" height="32" alt=""> Link Trim

Chromeでリンクを開くときに、URLから `utm_*` と選択した広告IDを送信前に取り除きます。旧 ChatGPT UTM Remover の後継版です。

**[最新版をダウンロード](https://github.com/manjudev-jp/link-trim-chrome/releases/latest/download/link-trim-chrome.zip)** ・ [リリース一覧](https://github.com/manjudev-jp/link-trim-chrome/releases) ・ [English](#english)

```diff
- https://example.com/article?id=42&utm_source=newsletter&utm_medium=email#top
+ https://example.com/article?id=42#top
```

## インストール

1. [配布用ZIP](https://github.com/manjudev-jp/link-trim-chrome/releases/latest/download/link-trim-chrome.zip) をダウンロードし、保管しておける場所に解凍します。
2. PC版Chromeのアドレスバーに `chrome://extensions/` を入力し、右上の「デベロッパー モード」をオンにします。
3. 「パッケージ化されていない拡張機能を読み込む」をクリックし、解凍した **`manifest.json` が直接入っているフォルダ** を選びます。
4. [動作確認用のリンク](https://example.com/?id=42&utm_source=demo&utm_campaign=test#top) を開き、初期設定で `?id=42#top` が残ることを確認します。

GitHubの「Code → Download ZIP」から入手した場合は、解凍後に中の `extension` フォルダを選びます。インストール後もフォルダを保管してください。GitやNode.jsは不要です。

### v1から更新する場合

新しいZIPの中身を読み込み済みのフォルダに上書きし、`chrome://extensions/` で拡張の再読み込みボタンを押してください。新規に読み込む場合は旧版を無効にし、二重に動かないようにしてください。更新は手動です。

**v2の初期設定ではすべてのUTMを削除します。** 旧版と同じ削除対象にするには「ChatGPTのみ」を選び、広告IDをすべてオフにします。

## 設定

Chromeの拡張機能メニューから **Link Trim → 設定** を選びます。変更は自動保存され、次にページを開くときから反映されます。

| UTMの削除範囲 | 動作 |
| --- | --- |
| すべてのUTM（初期設定） | 大文字・小文字を区別せず、名前が `utm_` で始まるパラメータを削除 |
| ChatGPTのみ | `utm_source=chatgpt.com` と完全一致するものだけを削除 |
| 削除しない | UTMを保持 |

広告IDはUTMの設定とは独立して、`gclid`、`fbclid`、`msclkid`、`ttclid`、`twclid` の5種類を個別に選べます。「すべてオン」「すべてオフ」で5種類をまとめて切り替えられます。初期設定はすべてオフです。

<details>
<summary>設定画面を見る</summary>

<img src="docs/settings.png" alt="UTMの削除範囲と広告IDを左右に並べ、下段に除外サイトをまとめた設定画面" width="960">

</details>

## 一時停止とサイト除外

<img src="docs/toolbar.png" alt="UTMと広告IDの設定、サイトの除外スイッチ、一時停止ボタン" width="300">

- **15分間停止** ですべての削除を一時停止します。「今すぐ再開」で戻せます。ブラウザを終了してセッションが終わった場合も解除されます。
- ドメイン横の **除外** スイッチで、今のホスト名とそのサブドメインを対象外にします。親ドメインの設定により除外されている場合は、**除外中** をクリックすると設定画面が開きます。設定画面でURLを貼り付けた場合はホスト名だけを保存します。

## アプリからブラウザを開いてログインするとき

`/login`、`/oauth/authorize`、`/callback` などのパス、`client_id`、`redirect_uri`、`code`、`state` などのパラメータ、ループバック宛てのURLを検出すると、UTMや広告IDも含めてURLをそのまま通します。`Signature`、`X-Amz-Signature` などを含む署名付きリンクも同様です。[判定ルールの一覧](extension/rules.js)

独自のログインURLや署名をすべて判別できるわけではありません。ログインに失敗した場合は **15分間停止して、元のアプリからログインをやり直してください**。一度削除したパラメータは再読み込みだけでは復元されません。キャンペーン特典やサイトの表示が変わる場合も元のリンクから開き直してください。

## 動作範囲とプライバシー

- PC版Chrome 120以上。HTTP・HTTPSのメインページのGETリクエストを対象にします。POST、埋め込みフレーム、アプリ独自のURLスキーム、通信を伴わないページ内のURL変更には適用しません。
- どのサイトでも動かせるように全HTTP・HTTPSサイトへのアクセスを要求し、[Chromeのルール機能](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)で処理します。ページへのスクリプト挿入はありません。標準的な表記のパラメータ名を照合し、名前自体がパーセントエンコードされているものは復号しません。
- 設定と除外ドメインはブラウザ内のストレージに保存し、一時停止の解除にはアラームを使います。拡張は閲覧履歴を記録せず、外部サービスにデータを送信しません。

## 開発者向け

拡張本体は [extension](extension) にあります。ビルド不要です。テストはNode.js 20以上と最新版のPC版Google Chromeを用意し、ルートで実行します。

```sh
npm ci
npm test
```

テスト専用プロファイルでChromeを起動し、アドレスバーのURLとローカルHTTPサーバーへのリクエストを照合します。OAuthのテストには模擬リダイレクトを使い、実在のアカウントにはログインしません。

## English

[Download the latest ZIP](https://github.com/manjudev-jp/link-trim-chrome/releases/latest/download/link-trim-chrome.zip) and extract it to a permanent folder. Open `chrome://extensions/` in desktop Chrome, enable **Developer mode**, click **Load unpacked**, and select the folder containing `manifest.json`. Updates are manual.

By default, Link Trim removes all `utm_*` parameters before top-level HTTP(S) GET requests. Open **設定** to choose all UTM tags, ChatGPT only, or none. Five additional click IDs are individually opt-in. Recognized login, loopback and signed URLs are exempt. For a custom sign-in flow, pause for 15 minutes and restart the flow from the original app.
