# hengin-eer/skills

GitHub の個人開発と日本語レポート作成で使う Agent Skills をまとめています。各スキルは `skills/<name>/SKILL.md` から読み込めます。

| スキル | 内容 |
| --- | --- |
| [artifact-studio](skills/artifact-studio/SKILL.md) | 認知負荷の低い単一ファイル完結 HTML アーティファクトを生成・検証・ポータル公開する（Tabler Icons・localStorage 自動保存・0トークン検証付き） |
| [gh-personal-pr](skills/gh-personal-pr/SKILL.md) | Git と認証済みの GitHub CLI で Issue、PR、CI 確認まで進める |
| [japanese-report-writing](skills/japanese-report-writing/SKILL.md) | 日本語の学術・実験レポートの構成、分析、推敲を支援する。Typst 雛形付き |
| [nutmeg-notion-connect](https://github.com/hengin-eer/nutmeg-notion-connect) | `nn` で Notion を読み取る外部スキル |

## Claude Code

GitHub 公開後に登録します。手元で試す場合は、このチェックアウトのルートから `/plugin marketplace add .` を使います。

```text
/plugin marketplace add hengin-eer/skills
/plugin install personal-skills@hengin-eer-skills
/plugin install nutmeg-notion-connect@hengin-eer-skills
```

最後のコマンドは Notion 連携を使う場合に実行します。導入後は `/reload-plugins` で反映し、たとえば `/personal-skills:japanese-report-writing` で呼び出せます。 [Claude Code のマーケットプレイス仕様](https://code.claude.com/docs/en/plugins/create-marketplace)

## Codex

利用するプロジェクトのルートで実行します。ユーザー全体に入れる場合は `--global` を加えます。導入後は `$japanese-report-writing` のようにスキル名で呼び出せます。

```sh
npx skills add hengin-eer/skills --agent codex --skill artifact-studio --skill gh-personal-pr --skill japanese-report-writing
```

手動導入では、対象のスキルディレクトリを丸ごとプロジェクトの `.agents/skills/` または `~/.agents/skills/` に配置します。 [Codex の配置先](https://developers.openai.com/api/reference/cli)

## Antigravity

利用するプロジェクトのルートで実行します。

```sh
npx skills add hengin-eer/skills --agent antigravity --skill artifact-studio --skill gh-personal-pr --skill japanese-report-writing
```

手動導入では、対象のスキルディレクトリを丸ごとプロジェクトの `.agents/skills/` に配置します。 [Antigravity の Agent Skills](https://antigravity.google/docs/skills/)

## npx skills

公開前の一覧確認は、このチェックアウトのルートから `npx skills add . --list` で行えます。公開後は次のコマンドで一覧表示と個別インストールができます。

```sh
npx skills add hengin-eer/skills --list
npx skills add hengin-eer/skills --skill japanese-report-writing
```

[npx skills のコマンド一覧](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)

## Notion 連携

Claude Code のカタログは上流リポジトリのプラグインを直接取得します。Codex、Antigravity などでは上流の `skills/nutmeg-notion-connect/` をインストールします。

```sh
npx skills add hengin-eer/nutmeg-notion-connect --skill nutmeg-notion-connect --agent codex
```

Antigravity では `--agent antigravity` を指定します。どのエージェントでも、別途上流の手順で Go CLI の `nn` をインストールし、必要な場合は自身のターミナルで `nn auth login` を実行してください。 [nn のインストール手順](https://github.com/hengin-eer/nutmeg-notion-connect#インストール)

## 外部スキル

| スキル | 配布元 |
| --- | --- |
| `find-skills` | [vercel-labs/skills](https://github.com/vercel-labs/skills) |
| `herdr` | [herdrdev/herdr](https://github.com/herdrdev/herdr) |
| `grilling`、`grill-with-docs` | [mattpocock/skills](https://github.com/mattpocock/skills) |

## 検証

Python 3 と PyYAML を用意し、チェックアウトのルートで実行します。Typst 雛形のビルドには Typst と初回のパッケージ取得が必要です。

```sh
python3 scripts/validate_skills.py
claude plugin validate .
npx skills add . --list
typst compile skills/japanese-report-writing/assets/report-starter.typ report.pdf
```

[棚卸し・公開監査](docs/skills-audit-report.md)
