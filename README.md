# <img src="extension/icons/48.png" width="32" height="32" alt=""> ChatGPT UTM Remover

Chromeでリンクを開くとき、送信前に `utm_source=chatgpt.com` だけをURLから取り除きます。設定やボタン操作は不要です。

```text
https://example.com/article?id=42&utm_source=chatgpt.com&lang=ja#top
                              ↓
https://example.com/article?id=42&lang=ja#top
```

## インストール

1. **[最新版のZIPをダウンロード](https://github.com/manjudev-jp/chatgpt-utm-remover/releases/latest/download/chatgpt-utm-remover.zip)** し、消さずに保管できる場所に解凍します。
2. PC版Chromeのアドレスバーに `chrome://extensions/` を入力して開きます。
3. 右上の「デベロッパー モード」をオンにします。
4. 「パッケージ化されていない拡張機能を読み込む」をクリックし、解凍した **`manifest.json` が直接入っているフォルダ** を選びます。

[動作確認用のリンク](https://example.com/?id=42&utm_source=chatgpt.com#top) を開き、アドレスバーに `?id=42#top` が残っていれば成功です。

- GitHubの「Code → Download ZIP」から入手した場合は、解凍後に中の `extension` フォルダを選んでください。
- インストール後も解凍先のフォルダは残してください。更新するには最新版で中身を置き換え、`chrome://extensions/` でこの拡張の再読み込みボタンを押します。
- 削除するには同じ画面で「削除」をクリックします。

## 動作とプライバシー

- HTTP・HTTPSのページを開く通常のGETリクエストが対象です。アドレスバーへの入力、ブックマーク、リンクのクリックに対応します。
- パラメータ名と値が大文字・小文字まで一致した場合に削除します。`utm_source=newsletter`、ほかのパラメータの順序やエンコード、`#` 以降は保持します。
- フォームのPOST送信、埋め込みフレーム、ページ内で通信せずに書き換えられたURLは対象外です。
- リンク先がどのサイトでも動くように、HTTP・HTTPSの全サイトへのアクセスを要求します。[Chromeの宣言型ルール](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)だけで処理します。拡張には実行スクリプトがなく、閲覧履歴の記録や外部へのデータ送信は行いません。

## 開発者向け

拡張本体は [extension](extension) にあります。ビルドは不要です。[ルール](extension/rules.json)はパラメータの位置に応じて区切り文字を処理します。

テストにはPC版Google ChromeとNode.js 20以上を使います。リポジトリのルートで次を実行します。

```sh
npm ci
npm test
```

テストは一時プロファイルのChromeで拡張を読み込み、アドレスバーのURLとローカルHTTPサーバーが実際に受信したパスを照合します。

## Install in English

[Download the latest ZIP](https://github.com/manjudev-jp/chatgpt-utm-remover/releases/latest/download/chatgpt-utm-remover.zip) and extract it to a permanent folder. Open `chrome://extensions/` in desktop Chrome, enable **Developer mode**, click **Load unpacked**, and select the folder containing `manifest.json`. Keep that folder in place. Updates are manual.

The extension removes the exact query parameter `utm_source=chatgpt.com` from top-level HTTP(S) GET requests before they reach the destination. Other parameter values and fragments are preserved.
