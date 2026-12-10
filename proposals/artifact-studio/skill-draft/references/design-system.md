# デザインシステム

実体は `assets/base-template.html` の `<style>`。この文書は「なぜその値か」と「変えてよい範囲」を示す。

## 1. タイポグラフィ

```css
--font: system-ui, -apple-system, "Hiragino Sans", "Hiragino Kaku Gothic ProN",
        "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic UI", Meiryo, sans-serif;
--mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Noto Sans Mono CJK JP", monospace;
```

- Web フォントは読み込まない。`Noto Sans JP` は**端末に入っていれば使う**フォールバックで、ダウンロードはしない。
- 本文 16px / `line-height: 1.8`。日本語は欧文より行間を広く取る。
- 段落の最大幅は `--measure: 42em`（全角でおよそ40字）。表と図だけはページ幅（`--page: 54rem`）まで使ってよい。
- `line-break: strict` で禁則処理、見出しは `text-wrap: balance` と `word-break: auto-phrase`（未対応ブラウザでは無視される）。
- 入力欄は 16px 以上（iOS Safari の自動ズーム防止）。

| 階層 | サイズ | 使い方 |
| --- | --- | --- |
| h1 | 1.6〜2.3rem（可変） | 1ページに1つ。資料の題 |
| h2 | 1.4rem + 下線 | セクション。**結論を文で書く** |
| h3 | 1.1rem | セクション内の区切り |
| h4 | 1rem | 原則使わない。必要ならセクション分割を先に検討 |

## 2. カラートークン

| トークン | 役割 | ライト | ダーク |
| --- | --- | --- | --- |
| `--bg` | ページ背景 | `#f6f7f9` | `#0f1217` |
| `--surface` | カード・表の面 | `#ffffff` | `#181c24` |
| `--surface-2` | 表の見出し・コード | `#eef0f4` | `#222833` |
| `--fg` | 本文 | `#171c26` | `#e9ecf2` |
| `--fg-muted` | 補足 | `#4d5666` | `#aab3c2` |
| `--accent` / `--accent-soft` | 強調（種別で変わる） | 種別ごと | 種別ごと |
| `--ok` `--warn` `--danger` `--info` `--decision` | 意味の色。各 `-soft` と対で使う | | |

種別ごとのアクセント:

| `data-type` | 色味 | ライト | ダーク |
| --- | --- | --- | --- |
| architecture（既定値） | 青 | `#1d58b8` | `#8ab4ff` |
| research | 青緑 | `#0a6469` | `#6fd2d6` |
| decision | 紫 | `#6a35b0` | `#c6a6ff` |
| brief | 緑 | `#1b6536` | `#7fd69b` |
| review | 茶橙 | `#964006` | `#ffb07a` |
| study | 赤紫 | `#9d2467` | `#ff9ccb` |

ルール:

- 本文・小さい文字は背景との比 **4.5:1 以上**（WCAG AA）。`validate_artifact.mjs` がトークンの組を自動計算する。
- 色だけで意味を伝えない。○△× や「推奨」の文字を併記する。
- `--danger` の赤枠は「読者の判断が必要な箇所」専用（`.ask`）。装飾に使うと目立たなくなる。
- ダークモードは OS 設定（`prefers-color-scheme`）に従う。切替ボタンは置かない。

## 3. 余白とレイアウト

- 余白は `--s1`〜`--s7`（0.25 / 0.5 / 0.75 / 1 / 1.5 / 2.25 / 3.5rem）だけを使う。
- 近いものは近く、別の話は離す。h2 の上は `--s7`、段落の下は `--s4`。
- 1カラム基本。2カラムは「見比べる」ときだけ（`.before-after`, `.split`）。700px 以下で縦積みになる。

## 4. モバイル

- 390px 幅で横スクロールが**ページ全体には**発生しないこと。
- 表は `.table-wrap`（表の中だけ横スクロール）。行が独立して読める表は `.table-wrap.stack` と `td data-label` でカード化する。
- SVG は `min-width: 560px` で `.diagram-scroll` 内を横スクロールする。縮小して文字を潰さない。
- タップ対象は高さ 44px を目安にする。

## 5. 印刷 / PDF

- A4、余白 14mm × 12mm。印刷時はトークンをライト値に上書きする。
- `break-inside: avoid` を図・カード・表の行に、`break-after: avoid` を見出しに適用。
- `<details>` は `beforeprint` イベントで全部開く（CSS の `::details-content` を併用）。
- 画面専用の要素には `.no-print` を付ける。

## 6. 単一ファイル完結

- CSS と JS はインライン。画像はインライン SVG か `data:` URI（写真は長辺 1600px 以下に縮小してから）。
- `fetch` / XHR / 外部 `import` は使わない。
- JS は**進行的拡張だけ**。無効でも本文がすべて読めること。
- 目安 100KB 以下、300KB で警告、2MB でエラー。

## 7. 変えてよい範囲

トークンの値の追加と、末尾への追加 CSS は自由。既存クラスの定義を書き換えると、他のページと見た目がずれるのでしない。全体の基調を変えるときは `base-template.html` を直し、`--template` 付きで検証する。
