# artifact-portal

エージェントが作った HTML をためて、PC とスマホから読むための自分専用ポータル。
Cloudflare Workers の Static Assets だけで動く（サーバー側コードなし）。

## 構成

```
portal-starter/
├─ wrangler.jsonc         静的アセット配信の設定（初期状態は非公開）
├─ public/
│  ├─ index.html          一覧・検索・レビュー UI
│  ├─ a/                  公開する HTML（Git で管理する正本）
│  ├─ manifest.json       ビルドで生成
│  ├─ search.json         ビルドで生成
│  ├─ _headers            noindex・CSP
│  ├─ robots.txt
│  └─ 404.html
├─ scripts/
│  ├─ build-index.mjs     全件検証 → manifest.json / search.json 生成
│  ├─ publish.mjs         1件を検証して public/a/ に取り込む
│  └─ check-private.mjs   未ログインで読めないことを確認
└─ examples/deploy.yml    GitHub Actions の例
```

## ローカルで試す

```bash
npm install
npm run publish:artifact -- ../samples/proposal-artifact-studio.html --slug artifact-studio-proposal
npm run dev
```

検証スクリプトは `../skill-draft/`、`../skills/artifact-studio/`、`~/.claude/skills/artifact-studio/` などから自動で探す。別の場所なら `ARTIFACT_VALIDATOR=/path/to/validate_artifact.mjs` を指定する。

## 初回セットアップ（この順番を守る）

Workers の URL は、何もしなければ誰でも開ける。**中身を載せる前に認証を掛ける。**

1. `public/a/` が空のまま `npx wrangler login` → `npm run deploy`
   `workers_dev: false` なので、この時点ではどの URL からも開けない。
2. Cloudflare ダッシュボード → Workers & Pages → `artifact-portal` → **Access** タブ → この Worker を Access で保護する。
   ポリシーは「自分のメールアドレスだけを許可」にする。ログイン方法に One-time PIN を使う場合は、Zero Trust の Identity providers で追加が必要。
3. `wrangler.jsonc` の `workers_dev` を `true` にして `npm run deploy`。
4. `npm run check:private -- https://artifact-portal.<あなたのサブドメイン>.workers.dev` がすべて OK になることを確認する。
5. スマホでログインして開き、ホーム画面に追加する。
6. ここで初めて中身を公開する。

ダッシュボードの画面名は変わることがあるので、手順が合わなければ
[Cloudflare Access（Workers docs）](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) を確認する。

## 日常の使い方

```bash
npm run publish:artifact -- path/to/report.html   # 検証して取り込む
npm run deploy                                    # 公開
```

直したページを載せ直すときは `--force` を付ける（URL は変わらない）。
削除は `public/a/` からファイルを消して `npm run deploy`。ただし Git の履歴には残る。

## 注意

- このリポジトリは **private** にする。公開リポジトリに置くと Access の意味がなくなる。
- `robots.txt` と `noindex` はアクセス制限ではない。
- 秘密情報の検査は既知の形式しか見つけられない。顧客名や金額は自分で確認する。
- 秘密情報を載せてしまったら、ファイル削除だけでなく**鍵の無効化**をする。
- 上限（2026-12 時点の公式ドキュメント）: 1ファイル 25 MiB、ファイル数は Free 20,000 / Paid 100,000。静的アセットへのリクエストは無料。
