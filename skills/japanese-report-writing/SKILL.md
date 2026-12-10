---
name: japanese-report-writing
description: Create, revise, and review Japanese academic or experiment reports. Use when asked to plan a Japanese report, draft sections, integrate data or source materials, polish formal Japanese prose, check logical flow, align analysis methods with class slides or assignment instructions, or prepare a final PDF/report submission.
---

# Japanese Report Writing

## Core Workflow

Use this skill to produce a submission-ready Japanese report, not just fluent prose. Always ground the work in the actual assignment, source materials, data, and current draft before editing.

1. Collect the assignment requirements, rubric, report format, class slides, existing draft, figures/tables, and source data.
2. Identify the report audience and purpose: teacher-facing academic report, experiment report, literature report, business report, or internal memo.
3. Build or review the structure before polishing sentences. Confirm that each section answers its expected role.
4. Separate facts, methods, results, interpretation, limitations, and future work. Do not let interpretation appear before the evidence.
5. Review whether every analysis method and claim is supported by the assignment materials or by clearly stated reasoning.
6. Polish Japanese after the logic is stable.
7. Verify the final artifact: build/compile if applicable, inspect output text, and check that template notes or submission memos are not accidentally included as report body.

## Report Structure

For experiment or data-analysis reports, prefer this order unless the assignment specifies otherwise:

- Title, student information, group information
- Introduction: purpose, scope, and what is analyzed
- Data or experiment description: apparatus, collection procedure, variables, sample size, units, source links
- Preprocessing: what was standardized, excluded, completed, converted, or left missing, and why
- Analysis: exploratory figures, correlation or summary statistics, modeling, diagnostics
- Results: equations, tables, figures, model fit, uncertainty, and key numeric findings
- Discussion: interpretation tied to results, physical or domain reasoning, limitations
- Conclusion: concise answer to the report purpose and remaining tasks

When working with a one-page or strict-format report, compress sections but keep the same logical order.

## Source And Method Alignment

Before adding analysis content, compare the draft against source materials such as slides, assignment sheets, or rubrics.

- Use only methods covered by the assignment unless the user explicitly asks for advanced additions.
- If an advanced method is useful, frame it as a limitation or future work unless it has been performed and justified.
- For statistical reports, make the chain explicit: variable definition -> preprocessing -> exploratory check -> model choice -> diagnostics -> interpretation.
- If a variable is excluded, state the reason: missing values, inconsistent recording, high correlation with another variable, low explanatory value, or weak interpretability.
- If correlated predictors are used together, require a multicollinearity check such as VIF or an explicit rationale.
- If model assumptions are checked, describe what the diagnostic plot shows and what limitation remains.

## Japanese Style

Write as the student or author, not as an AI assistant. Use formal report Japanese with complete particles.

- Prefer `である` style unless the existing report uses another style consistently.
- Avoid unnecessary emphasis, emotional wording, marketing-like phrasing, and praise.
- Avoid excessive parentheses, especially English translations of ordinary Japanese terms.
- Do not overstate causality. Prefer `関係している`, `説明に寄与する`, `傾向がある`, or `整合する` unless the experimental design supports causal wording.
- Use `考えられる` only when a reason is shown. Avoid stacking vague endings in consecutive sentences.
- Make units explicit and consistent. Use proper notation for superscripts when the document system supports it.
- Explain preprocessing generally: what columns or units were unified, what missing values were handled, and what assumptions were made. Avoid unnecessary implementation details such as library names unless the assignment asks for them.

## Review Procedure

When asked to review, lead with issues that can affect grades or correctness:

1. Logical leaps, unsupported claims, or conclusions stronger than the evidence
2. Misalignment with assignment slides, rubrics, or required methods
3. Missing descriptions of data, variables, units, preprocessing, model selection, or diagnostics
4. Figures/tables that are unreadable, unreferenced, or missing captions/numbers
5. Japanese style problems: missing particles, redundant parentheses, AI-like emphasis, inconsistent terms

If the report is already close to final, state that clearly and focus only on remaining risks.

For a fuller checklist, read `references/report-checklist.md`.

## Finalization

Before saying the report is complete:

- Compile or export the report if possible.
- Confirm that the final file opens and has the expected page count.
- Check that all figures/tables are numbered and referenced naturally.
- Confirm that source file names, local-only paths, and template memo text are not left in the submitted body unless required.
- Confirm that links are visibly identifiable if the PDF relies on external data files.
- Confirm that the conclusion can stand as the final section without extra submission instructions.

## Typst Template

For a reusable Japanese report template, use `assets/japanese-report-template.typ`. It provides:

- Japanese typography through the Typst `js` package
- Title block with student/class/group metadata
- Automatic heading, figure, and table numbering
- Visible link styling for PDF submissions
- Optional abstract and submission memo blocks
