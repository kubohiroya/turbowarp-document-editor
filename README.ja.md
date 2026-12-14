# turbowarp-document-editor

[English](README.md)

TurboWarpのデータソースを編集する共通UIと、ローカル外部エディタ連携を提供します。

## 依存の方向

- `turbowarp-document-source`：SB3内ファイル・HTTPS参照・共通ブロック・スキーマ専用ブロックの参照契約と更新候補を扱います。
- `turbowarp-document-editor`：ダイアログ、非同期タブプレビュー、形式変換の確認、検証と保存、外部エディタ連携を提供します。
- `scratch-gui`フォーク：共通UIをマウントし、VM・Blockly・言語・起動時フラグを渡します。
- `turbowarp-plus-editor`：固定したGUIをビルドしてGitHub Pagesで配信します。編集UIを追加注入しません。

本パッケージはGUI・配信サイト・紙芝居Appに依存しません。スキーマ・ガイドURL・表示名・台本変換・実行時の解釈は、文書を所有する機能拡張が登録します。紙芝居Appの場合は「紙芝居台本データ」、それ以外では汎用の「データソース」を表示できます。

## GUIへの組み込み

```js
import {mountDocumentEditor,
    registerDocumentSourceRootHatShape} from '@kubohiroya/turbowarp-document-editor';

registerDocumentSourceRootHatShape(Blockly);
const editor = mountDocumentEditor({
    vm,
    document,
    language: 'ja',
    getScratch: () => ({vm, gui: {getBlockly: async () => Blockly}})
});
// Dispose when the host is unmounted or its VM is replaced.
// editor.dispose();
```

起動時のスイッチはありません。何が出るかは登録された提供元が決めます。提供元が所有する文書のハットにファイルのアイコンが付き、提供元が参照元を変更できるとした文書では参照元（SB3内のファイル・外部URL）の操作が出ます。そのような提供元のない作品は、本家のTurboWarpと同じ見た目です。

スタイルはマウント時に一度挿入します。ホストがCSSを別途読み込む場合は `injectStyles: false` と `@kubohiroya/turbowarp-document-editor/style.css` を使用できます。ダイアログはScratch GUIのモーダルと同じ形にしています。見出し帯はモーダルの見出し色で、題名を中央に置き、右端に丸いアイコンボタン（全画面化と、唯一の閉じる操作である×。Escも×と同じ）を並べます。枠は4pxの半透明の縁と.5remの角丸で、下部の操作列はキャンセルを左、主操作を右に置きます。配色はGUIのテーマが与えるカスタムプロパティ（`--ui-modal-background`、`--ui-modal-foreground`、`--ui-modal-header-background`、`--ui-modal-header-foreground`、`--ui-modal-overlay`、`--ui-white-transparent`、`--ui-black-transparent`、`--input-background`、`--ui-secondary`、`--link-color`、`--looks-secondary`）を参照し、light・dark・autoに追従します。これらを設定しないホストでは、フォールバックとしてGUIの既定のライト配色で表示します。この規則はパッケージ自身のスタイルシートに持ち、TurboWarp Plus Editorには依存しません。Webpack 4では `@kubohiroya/turbowarp-document-editor/webpack4` の `withDocumentEditorWebpack4(config)` でサブパスの解決とホストのBabel対象を追加します。

### YAML プレビューの位置指定

`editor.getSearchableYamlDocuments()` は、作品のハットが参照する利用可能な SB3 内 YAML ファイルを、文書参照・ファイル名・本文とともに返します。本文の改行は LF に統一します。`editor.openYamlPreview(reference, {start, end, expectedText})` は対象文書を開き、UTF-16 の半開区間 `[start, end)` を選択して表示します。戻り値は要求を受け付けたかを示し、実際の選択はプレビューの読み込み後に行います。`expectedText` を指定した場合は、範囲の本文が一致するときだけ選択します。

`editor.stageYamlReplacement(reference, range, source, text)` は、検索時の本文と一致範囲を照合して置換をプレビューに下書きします。`source` には検索時に取得した LF 改行の本文を渡します。ユーザーが保存すると、文書提供元が検証して作品に反映します。

### 分割パネル・YAML の受け渡し・外部 YAML ファイル

- `openPanel(request)`（`mountDocumentEditor` のオプション）: ホストが渡すと、YAML 文書をモーダルのダイアログではなく、ホストのドック（Dockview など）のパネルとして開きます。`request` は文書の `reference`・`filename`・`mount(element, close)` を持ち、パネルを開けたら `true` を返します。
- `projectTransfer`（`mountDocumentEditor` のオプション。`copy`・`read`・`drag`・`accepts`・`drop` を持つオブジェクトで、`@kubohiroya/turbowarp-script-transfer` の `createProjectJSONTransfer(window, 'yaml')` が返すもの）: プレビューに「YAML をコピー／ドラッグ」と「YAML を貼り付け」のボタンを加え、ドロップされた YAML も受け取ります。OS のクリップボードとドラッグのデータを使うので、ウィンドウ同士がオリジンを共有しない TurboWarp Plus Desktop のようなホスト向けです。
- `createExternalYamlMenuAction({vm, port, locale, openPanel, document})`: `{label, open}` を返します。作品の外にある YAML ファイルをパネルで開き、そのファイルへ保存するメニュー項目「外部YAMLファイルを開く…」です。ホストが `port`（`open()`・`save(id, revision, source)`・`close(id)`）を渡します。保存前に YAML を検査し、古い下書きは拒み、ファイルの BOM と CRLF 改行は保ちます。`openPanel` が必要で、ドックがないときはファイルを閉じてエラーを表示します。
- `focusDocumentReference({vm, registry, readReference, reference})`（`@kubohiroya/turbowarp-document-editor/focus-document`）: 文書の参照を持つハットのあるスプライト（またはステージ）を選び、`{targetId, rootId}` を返します。見つからなければ `null` です。

## 保存と変換

タブ切替は非同期で、古い応答を破棄します。同一セッションのプレビュー候補を保存時にも使います。キャンセル・閉じるではVMを変更しません。保存は所有者の検証と差分適用を呼び出し、関係するブロック・文書メタデータだけを更新します。SB3全体の圧縮・再読込・作品の停止はしません。

HTTPS文書はプレビュー時に取得し、保存時は検証した候補を再利用します。URL参照をSB3内ファイルへ取り込む操作も所有者の候補処理を通ります。

## 外部エディタ連携

```sh
npx @kubohiroya/turbowarp-document-editor --site-dir /absolute/path/to/built-gui [--data-dir DIR] [--port PORT]
```

`--data-dir` は作業コピーと専用の VSCode プロファイルを置く場所です（中に新しい `twpe-yaml-*` フォルダーを作ります。省略するとシステムの一時ディレクトリで、配信サイトの外でなければなりません）。`--port` はローカルのポート（0〜65535）で、省略すると OS が選びます。起動すると URL・作業コピーのフォルダー・VSCode プロファイルのフォルダーを表示し、Ctrl-C で止まります。`startDocumentEditorHost` を直接呼ぶ場合は、`launchEditor` で VSCode の起動を差し替えることもできます。

標準では `/editor.html` を開きます。配信サイトは `startDocumentEditorHost` に `publicPath` と `editorPath` を渡せます。ブラウザでの変更は保存を押すまで作品に反映しません。

連携ホストは127.0.0.1に限定し、Origin・Host・セッショントークンを検査します。専用ディレクトリ内の文書だけをVSCodeへ渡し、JSON Schema設定もセッションごとに分離します。既存の連携プロトコル名は互換性のため維持しています。

作品フォルダのファイルタブも、同じ連携ホストを使えます。`config.formats` は対応する `yaml`・`json`・`text` を返します。`format: 'text'` のセッションは、JavaScript・Markdown などのファイル名を保って作業コピーを開き、JSON Schema は設定しません。VSCode のワークスペースファイルは末尾に `.txt` を付けてテキストとして開きます。変更の取得・再起動・セッション終了の API は従来と共通で、終了後も作業コピーを保持します。切り戻す場合は `text` 対応を revert して再ビルドします。従来の YAML・JSON の API は変更しません。

## 検証・切戻し

`npm test` は変換プレビュー・差分適用・外部編集ホストを検証します。`npm run test:browser` は日英・狭幅・ウィンドウ操作・非同期競合・保存・キャンセルをChromeで検証します。ネイティブVSCodeの起動テストは含みません。

切戻しは起動フラグをOFFにして再読込するか、GUI側の固定依存SHAを戻します。フラグOFFでも文書・ハットのデータは保持します。

## TypeScriptでの開発

本体・Node連携・Webpackアダプター・テストをTypeScriptで管理します。`npm run typecheck`はstrict設定で検証し、`npm run build`は`dist/`にJavaScript・型宣言・スタイルを生成します。GUIは生成済みJavaScriptを参照し、TypeScriptローダーは不要です。Git依存のインストール時もprepareでビルドします。

## ライセンス

MPL-2.0。[LICENSE](LICENSE)、[NOTICE](NOTICE)、[コード由来の確認記録](docs/license-provenance.md)を参照してください。GUI配布物のライセンス条件と依存パッケージの通知は引き続き維持します。

## 0.4.1: 再生中の台本編集

紙芝居の自動再生でスプライトの表示が変わっても、開いた台本を編集・保存できます。保存時に元の台本が一致することを確認し、現在の作品状態に編集を反映します。別の編集で台本自体が変わった場合は上書きを拒否し、編集中の内容を保持します。

検証: 型検査、単体35件、ブラウザー47件、実際の検索講座での編集・保存・再読込など13項目。切り戻しは利用側の固定版とlockを0.4.0へ戻します。関連: [講座DSL移行](https://github.com/kubohiroya/turbowarp-plus-guides-intro/issues/5)。
