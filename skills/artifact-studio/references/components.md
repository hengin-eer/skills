# UI コンポーネントカタログ

CSS はすべて `assets/base-template.html` に入っている。HTML をコピーして中身を差し替える。

## 選び方

| 伝えたいこと | 部品 |
| --- | --- |
| 資料全体の結論 | Hero / TL;DR |
| 数字が3〜5個 | KPI 帯 |
| 複数の案を複数の観点で比べる | 比較マトリクス |
| 本文から浮かせたい注意・決定・行動 | Callout |
| 読者に選んでほしい | 要判断カード |
| 3要素以上の関係・分岐 | インライン SVG |
| 一方向の短い流れ（3〜5段） | CSS flow |
| 時間順・手順 | タイムライン |
| 読み飛ばしてよい詳細 | `<details>` |
| コードのどこが問題か | コード＋注釈 |
| 直す前と後 | Before / After |
| やることの抜け確認 | チェックリスト |

---

## 1. Hero / Executive Summary

```html
<header>
  <ul class="badges">
    <li><span class="badge accent">意思決定</span></li>
    <li><span class="badge">2026-01-15</span></li>
    <li><span class="badge warn">要判断 2件</span></li>
  </ul>
  <h1>認証基盤の移行方針</h1>
  <p class="verdict">案Bで進める。移行は2週間、停止時間はゼロ。</p>
  <section class="tldr" data-tldr aria-label="要約">
    <p class="tldr-label">TL;DR</p>
    <ul>
      <li>現行方式は同時接続500で頭打ちになる</li>
      <li>案Bは費用が月3千円増えるが、停止せず移行できる</li>
      <li>今週中に予算の承認がほしい</li>
    </ul>
  </section>
</header>
```

- **使う**: すべてのアーティファクト（必須）。
- **アンチパターン**: 「本資料では〜を説明します」という前置き。TL;DR が目次になっている。5項目以上ある。

## 2. KPI / メトリクスカード帯

```html
<ul class="kpis">
  <li class="kpi"><span class="kpi-label">p95 応答時間</span><span class="kpi-value">180ms</span><span class="kpi-note">改善前 640ms</span></li>
  <li class="kpi"><span class="kpi-label">月額費用</span><span class="kpi-value">¥3,200</span><span class="kpi-note">+¥3,000</span></li>
</ul>
```

- **使う**: 読者の判断を左右する数字が 3〜5 個。比較対象（前回比・目標）を `kpi-note` に必ず書く。
- **アンチパターン**: 比較対象のない数字。数えただけの数字（「見出し数 12」）。6個以上並べる。

## 3. 比較マトリクス / トレードオフ表

```html
<div class="table-wrap stack">
  <table>
    <thead><tr><th scope="col">案</th><th scope="col">費用</th><th scope="col">移行の手間</th><th scope="col">停止時間</th></tr></thead>
    <tbody>
      <tr><th scope="row">A: 現状維持</th><td data-label="費用"><span class="mark good">○ 0円</span></td><td data-label="移行の手間"><span class="mark good">○ なし</span></td><td data-label="停止時間"><span class="mark bad">× 障害リスク</span></td></tr>
      <tr class="pick"><th scope="row">B: 段階移行（推奨）</th><td data-label="費用"><span class="mark mid">△ 月3千円</span></td><td data-label="移行の手間"><span class="mark mid">△ 2週間</span></td><td data-label="停止時間"><span class="mark good">○ なし</span></td></tr>
    </tbody>
  </table>
</div>
```

- **使う**: 案 2〜4 × 観点 3〜5。推奨行に `class="pick"` を付ける。
- **アンチパターン**: 記号だけで根拠の語がない。全案が○。セルに長文。色だけで優劣を示す。

## 4. Callout / Decision / Warning / Action

```html
<div class="callout"><p class="callout-title">前提</p><p>対象は本番環境のみ。</p></div>
<div class="callout decision"><p class="callout-title">決定</p><p>案Bを採用する。</p></div>
<div class="callout warn"><p class="callout-title">注意</p><p>切り戻しは24時間以内のみ可能。</p></div>
<div class="callout danger"><p class="callout-title">危険</p><p>この操作はデータを削除する。</p></div>
<div class="callout action"><p class="callout-title">次にやること</p><p>金曜までに予算を申請する。</p></div>
```

- **使う**: 読み飛ばされると困る内容。1画面に1個まで。
- **アンチパターン**: 連続して3個以上（全部が目立たなくなる）。普通の段落を枠に入れただけ。

## 5. 要判断カード（読者に選んでもらう）

判断が必要な箇所の**すぐそば**に置く。末尾にまとめない。

```html
<fieldset class="ask" data-ask="Q1" data-title="認証方式">
  <legend>ポータルの認証はどうする？</legend>
  <label><input type="radio" name="q1" value="A: メールOTP"><span><b>A: メールOTP（推奨）</b><br><span class="small muted">設定が一番少ない。</span></span></label>
  <label><input type="radio" name="q1" value="B: GitHub ログイン"><span><b>B: GitHub ログイン</b><br><span class="small muted">OAuth アプリの登録が要る。</span></span></label>
  <input type="text" aria-label="Q1 へのコメント" placeholder="コメント（任意）">
</fieldset>
```

ページ末尾に回収ボタンを1つ置く（テンプレートの `<script>` が **`localStorage` への自動保存・ページ遷移後の復元・コピー・リセット** を処理する。CSP `sandbox` 内では安全にスキップする）。長文コメントを想定する場合は `input[type=text]` の代わりに `<textarea>` を使ってよい。

```html
<div class="answers">
  <p>選んでボタンを押すと、エージェントに貼り付ける文章ができます。<b>未回答は推奨案で進めます。</b></p>
  <div class="answers-actions">
    <button type="button" data-copy-answers>回答をコピー</button>
    <button type="button" class="secondary" data-reset-answers>入力をクリア</button>
    <span class="save-state" data-save-state aria-live="polite"></span>
  </div>
  <textarea readonly hidden aria-label="回答テキスト"></textarea>
</div>
```

- **使う**: 読者の返事で次の作業が変わるとき。選択肢は 2 個（迷っても 3 個）で、推奨を明記する。
- **アンチパターン**: 推奨がない。エージェントが決められることを聞く。`name` が重複して別の質問と連動する。

### アイコン（Tabler Icons スプライト）の効果的な使い分け

アイコンは**認知負荷を下げる視覚ショートカット**として使う。NN/G のアイコン指針に基づき、装飾目的の乱用（全見出しの先頭に並べる等）は逆効果なので避ける。

| 使いどころ | 推奨度 | 理由と書き方 |
| --- | --- | --- |
| **SVG 図解内のノード識別** | ◎ 最推奨 | 人・エージェント・CI・認証・外部サービスなど役割差を文字を増やさず伝達できる。`<use href="#ti-cpu" x="28" y="34" width="18" height="18" class="d-icon"/>` |
| **Callout / ステータス / アクション** | ○ 推奨 | 色＋テキストラベル＋アイコンの 3 点セット（アイコン単体禁止）。 |
| **ランドマーク見出し（1 ページ 2〜3 箇所まで）** | △ 限定使用 | 全 `h2` には付けない。使う場合は `<h2 class="h-with-icon"><span class="h-icon"><svg class="icon" aria-hidden="true"><use href="#ti-chart-bar"/></svg></span><span>見出し文</span></h2>` のように**背景・枠・余白付きバッジ**にしてテキストと分離する。 |
| **全見出し・通常箇条書きの先頭** | × 禁止 | 視覚ノイズになり走査速度が落ちる（`validate_artifact.mjs` が `INFO Y01` を出す）。 |

同梱 `<symbol>` 一覧（外部 CDN 禁止）: `ti-info-circle`, `ti-alert-triangle`, `ti-alert-circle`, `ti-circle-check`, `ti-help-circle`, `ti-bulb`, `ti-bolt`, `ti-lock`, `ti-world`, `ti-git-pull-request`, `ti-code`, `ti-chart-bar`, `ti-clock`, `ti-sparkles`, `ti-copy`, `ti-trash`, `ti-user`, `ti-cpu`, `ti-cloud`, `ti-file-code`。

## 6. インライン SVG 図解

```html
<figure>
  <div class="diagram-scroll">
    <svg viewBox="0 0 720 120" role="img" aria-label="ローカルで生成し、検証してから公開する">
      <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path class="d-head" d="M0 0L10 5L0 10z"/></marker></defs>
      <rect class="d-box" x="20" y="30" width="180" height="60" rx="8"/>
      <text class="d-text" x="110" y="66" font-size="16" text-anchor="middle">ローカル生成</text>
      <path class="d-line" d="M200 60H268" marker-end="url(#ah)"/>
      <rect class="d-box-accent" x="270" y="30" width="180" height="60" rx="8"/>
      <text class="d-strong" x="360" y="66" font-size="16" text-anchor="middle">検証</text>
      <path class="d-line" d="M450 60H518" marker-end="url(#ah)"/>
      <rect class="d-box" x="520" y="30" width="180" height="60" rx="8"/>
      <text class="d-text" x="610" y="66" font-size="16" text-anchor="middle">公開</text>
    </svg>
  </div>
  <figcaption>図1: 公開は検証を通ったものだけ。</figcaption>
</figure>
```

- 色は `d-box` `d-box-accent` `d-box-warn` `d-box-ok` `d-zone` `d-line` `d-head` `d-text` `d-muted` `d-strong` のクラスで指定する（ダークモードに追従する）。
- `marker` の `id` はページ内で一意にする。
- **アンチパターン**: `fill="#333"` の直書き（ダークで消える）。1図に10箱以上。箱の中に2行の説明文。

## 7. CSS 構造図（flow）

```html
<ol class="flow">
  <li><b>1. 生成</b><br>テンプレートから作る</li>
  <li><b>2. 検証</b><br>ERROR 0 にする</li>
  <li><b>3. 公開</b><br>確認してデプロイ</li>
</ol>
```

- **使う**: 分岐のない 3〜5 段。スマホでは自動で縦になる。SVG より先にこちらを検討する。
- **アンチパターン**: 分岐や合流がある（SVG を使う）。6段以上。

## 8. タイムライン / ステップ / ロードマップ

```html
<ol class="timeline">
  <li class="done"><span class="when">完了 · 1週目</span><b>スキル草案を作る</b><br>テンプレートと検証スクリプト。</li>
  <li><span class="when">次 · 2週目</span><b>ポータルを非公開でデプロイ</b></li>
</ol>
```

- **使う**: 順番や時期に意味があるとき。完了は `class="done"`。状態は文字でも書く（色や塗りだけにしない）。
- **アンチパターン**: 順番に意味のない箇条書きを並べる。

## 9. アコーディオン（Zero-JS の段階的開示）

```html
<details>
  <summary>調査ログ（12件）</summary>
  <p>…</p>
</details>
```

- **使う**: 出典、生ログ、却下理由、補足の手順。**読まなくても判断できる情報だけ**を畳む。
- `summary` には中身が分かる題と件数を書く（「詳細」だけにしない）。
- **アンチパターン**: 結論や注意事項を畳む。入れ子にする。本文の半分以上が畳まれている。

## 10. コード＋注釈スプリット

```html
<div class="split">
  <pre><code>const url = new URL(input);        // 1
fetch(url);                        // 2</code></pre>
  <ol>
    <li>入力を検証していない。内部アドレスも指定できる。</li>
    <li>タイムアウトがない。</li>
  </ol>
</div>
```

- コード内の `<` `>` `&` は必ず `&lt;` `&gt;` `&amp;` にする。
- **アンチパターン**: 30行を超えるコードの丸ごと貼り付け（該当箇所だけ抜く）。

## 11. Before / After

```html
<div class="before-after">
  <div class="before"><p>本システムは様々な状況において柔軟な対応が可能です。</p></div>
  <div class="after"><p>同時接続500まで、応答は200ms以内です。</p></div>
</div>
```

- **使う**: 文章や設定の修正提案。変更した1文だけでなく、前後の文脈も入れる。
- **アンチパターン**: 代案を3つ以上並べる（読者に比較作業をさせる）。

## 12. チェックリスト

```html
<ul class="checklist">
  <li class="done">認証の内側にあることを確認した</li>
  <li>秘密情報の検査を通した</li>
</ul>
```

- **使う**: 実際に確認・実行する項目。状態は保存されない（表示専用）。
- **アンチパターン**: 単なる箇条書きの飾りとして使う。
