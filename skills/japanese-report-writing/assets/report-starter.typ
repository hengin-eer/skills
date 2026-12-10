#import "japanese-report-template.typ": report, visible-link, todo

#show: doc => report(
  title: "TODO: レポート題目",
  student-id: "TODO: 学籍番号",
  name: "TODO: 氏名",
  class-name: "TODO: 授業名",
  group: "TODO: グループ名",
  date: "TODO: 提出日",
  abstract: [
    TODO: レポートの目的、扱うデータ、分析方法、主な結論を短く書く。
  ],
  doc,
)

= はじめに

TODO: レポートの目的、背景、分析対象を説明する。

= データの説明

TODO: データの取得方法、件数、変数、単位、外部ファイルへのリンクを説明する。

= データの前処理

TODO: 単位変換、列名統一、欠損値、除外データ、補完方法を説明する。

= 分析

TODO: 図表、分析手法、結果を示す。

= 考察

TODO: 結果の解釈、限界、今後の改善を述べる。

= おわりに

TODO: 目的に対する結論を簡潔にまとめる。
