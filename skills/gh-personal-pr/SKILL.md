---
name: gh-personal-pr
description: Turn local changes in a GitHub repository with direct push access into a policy-compliant, Issue-linked ready pull request and verify GitHub Actions. Use when the user asks to publish personal edits, create an Issue/commit/push/PR from current changes, or carry a change through CI without merging or releasing.
---

# 個人PRフロー

現在のローカル変更を、対象リポジトリの規則に沿ったIssue・commit・pull requestへ整理し、CI成功まで確認する。直接push権限のあるリポジトリを対象とし、fork経由のPRは扱わない。

## 境界

- ユーザーがこのスキルを明示的に呼び出すか、現在の変更をPRへ届ける依頼をした場合に実行する。
- Issue作成、commit、branch push、PR作成は依頼の範囲として進める。
- merge、release、Release PleaseのリリースPR承認、npmの2FA承認、Pages公開は実行しない。
- PR作成後はCI成功を完了条件とする。後続リリースが発生する場合は、必要な確認事項だけ報告する。

## 1. リポジトリと規則を確認する

次の順で読み取り専用の確認を行う。

1. `git status --short --branch`、`git remote -v`、default branch、現在のPRを確認する。
2. `gh auth status`で認証を確認する。トークン値を表示・取得しない。
3. Gitリポジトリのルートから変更対象ディレクトリまでにある`AGENTS.md`をすべて読み、より具体的な規則を優先する。
4. `git diff`、`git diff --cached`、未追跡ファイルを確認し、変更の目的と対象範囲を説明できる状態にする。
5. 差分に秘密情報、個人情報、無関係な変更が含まれていないか確認する。

`gh`が未認証、remoteが書き込み可能でない、対象範囲が不明、または秘密情報の可能性がある場合は、Issueやpushを行わずに確認を求める。

## 2. Issueを決める

- ユーザーがIssue番号・URLを指定した場合はそれを使う。
- 現在のbranchや既存PRに明確なIssueがある場合は再利用する。
- `AGENTS.md`がIssueを要求する場合は`gh issue list`やIssue検索で候補を探す。
- 適切な既存Issueがなく、規則上必要な場合だけ新規Issueを作成する。曖昧なIssueは流用しない。
- 新規Issueには、背景、対応内容、完了条件を日本語で記載する。個人情報や秘密情報は書かない。
- 変更がIssueを完全に解決する場合はPR本文で`Closes #N`、部分対応なら`Refs #N`を使う。

Issue作成が規則上不要なら、不要なIssueを増やさずPRから開始する。

## 3. branchと変更範囲を整える

- default branch上にいる場合は`agent/<短い英語slug>` branchを作成する。
- 既存feature branchの目的と差分が一致し、PRが存在する場合はそのbranchを更新する。
- default branchに未コミット変更がある場合はstash、reset、checkoutで変更を消さず、現在のHEADからbranchを作成する。
- remoteのdefault branchに追随できていない場合は、差分を確認し、rebase が必要なら実行前にユーザーの明示承認を得る。
- fork、upstream、別リポジトリへのhead branchが必要な場合はv1の対象外として報告する。

差分が複数の目的を含む場合は、意味のまとまりごとに分割する。対象ファイルが確定するまで`git add -A`を使わず、明示したパスだけをstageする。

## 4. commitとローカル検証を行う

- commit形式、Issue番号、言語は`AGENTS.md`と既存履歴を優先する。
- 規則がない場合の形式は`<type>: <日本語要約>`とする。
- 変更の理由を短く示し、無関係な整形や生成物を混ぜない。
- `package.json`のscripts、README、CI workflowから、PRで実行される検証を特定して先に実行する。
- 生成物を検証する場合は、リポジトリが指定する方法を使い、意図しないtracked変更がないか再確認する。
- コード起因の検証失敗は、今回の変更範囲内で修正して再検証する。
- 依存不足、権限不足、外部サービス障害などで検証できない場合は、Ready PRにせずDraft PRとして理由を残す。

検証が通ったら、意図したファイルだけをstageしてcommitする。

## 5. pushしてPRを作成する

1. `git diff --cached`、`git diff --check`、commit内容を確認する。
2. `git push -u origin <branch>`でpushする。
3. 同じbranchの既存PRがあれば更新し、重複PRを作らない。
4. 新規PRのbaseはremoteのdefault branchにする。
5. ローカル検証が通っていればReady PR、検証不能・未完了ならDraft PRを作成する。

PR本文はリポジトリのテンプレートを優先し、テンプレートがなければ次の順で書く。

```markdown
## 背景

## 変更内容

## 影響

## 検証

## Issue
```

PR本文には、変更理由、ユーザーや運用への影響、実行した検証、残る未確認事項を含める。タイトルと本文の言語はリポジトリ規則を優先し、指定がなければ日本語にする。

## 6. CIを確認して終了する

- `gh pr checks <number> --watch --fail-fast`で必須checkを監視する。
- 失敗したcheckがGitHub Actionsなら`gh run view <run-id> --log`でログを取得し、失敗名、run URL、根拠となる短いログを整理する。
- 今回の差分が原因なら修正commitを同じbranchへpushし、PRのcheckを再実行する。
- 外部依存、権限、保護ルール、断続的な失敗など、今回の差分で安全に直せない問題はDraftへ戻して停止する。
- CIが成功したらmergeせず、branch、commit、PR、Issue、check URL、後続releaseの要否を報告する。

## 終了報告

次の情報を短くまとめる。

- 変更した範囲とcommit
- IssueとPRのURL、Ready/Draft状態
- 実行したローカル検証とGitHub Actionsの結果
- 未確認事項、ユーザーの承認が必要な操作、後続のrelease影響
