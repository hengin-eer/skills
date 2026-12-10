#import "@preview/js:0.1.3": *

#let visible-link(url, label) = link(url)[
  #underline[#text(fill: rgb("#0645ad"))[#label]]
]

#let todo(body) = block(
  stroke: 0.8pt + rgb("#b65c00"),
  fill: rgb("#fff7e6"),
  inset: 8pt,
  radius: 3pt,
)[
  #text(weight: "bold", fill: rgb("#8a3d00"))[TODO: ]#body
]

#let info-table(entries) = {
  table(
    columns: (1.1fr, 3fr),
    inset: 5pt,
    stroke: none,
    ..entries.map(((key, value)) => (
      [#text(weight: "bold")[#key]],
      [#value],
    )).flatten()
  )
}

#let report(
  title: "TODO: レポート題目",
  student-id: none,
  name: none,
  class-name: none,
  group: none,
  date: none,
  abstract: none,
  show-outline: false,
  submission-note: none,
  body,
) = {
  show: js.with(
    lang: "ja",
    seriffont-cjk: "Harano Aji Mincho",
    sansfont: "Harano Aji Gothic",
    sansfont-cjk: "Harano Aji Gothic",
    paper: "a4",
    fontsize: 10.5pt,
  )

  set heading(numbering: "1.")
  set ref(supplement: auto)
  set figure(numbering: "1", supplement: [図], gap: 0.8em)

  show heading: it => {
    let before = if it.level == 1 { 1.4em } else { 1em }
    let after = if it.level == 1 { 0.7em } else { 0.45em }
    v(before)
    it
    v(after)
  }

  show figure.where(kind: table): set figure(numbering: "1", supplement: [表])
  show figure: it => {
    v(0.9em)
    it
    v(1.1em)
  }
  show figure.caption: it => [
    #it.supplement#it.counter.display("1")：#it.body
  ]

  let entries = (
    if student-id != none { (("学籍番号", student-id),) } else { () }
    + if name != none { (("氏名", name),) } else { () }
    + if class-name != none { (("授業名", class-name),) } else { () }
    + if group != none { (("グループ", group),) } else { () }
    + if date != none { (("提出日", date),) } else { () }
  )

  align(center)[#text(size: 16pt, weight: "bold")[#title]]
  v(1.5em)

  if entries.len() > 0 {
    info-table(entries)
    v(2em)
  }

  if abstract != none {
    block(
      inset: 8pt,
      stroke: 0.6pt + luma(180),
      radius: 2pt,
    )[
      #text(weight: "bold")[概要]
      #parbreak()
      #abstract
    ]
    v(1.5em)
  }

  if show-outline {
    outline(title: [目次], indent: auto)
    pagebreak()
  }

  body

  if submission-note != none {
    pagebreak()
    heading(level: 1)[提出メモ]
    submission-note
  }
}
