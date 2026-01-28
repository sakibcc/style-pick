---
name: css-analysis-workflow
description: Analyze CSS layout/visual issues using user-provided style extraction content (file name not fixed) and problem description; use when asked to diagnose CSS problems, trace effective rules, or propose precise, minimal CSS fixes, especially with xpath or VueTag context.
---

# CSS Analysis Workflow

Use this workflow to guide a model to analyze CSS issues and propose accurate fixes based on user-provided style extraction content.

## Inputs to Gather

- Restate the issue as **goal vs current behavior**.
- Identify the **selected element** and **key ancestor elements** from the style extraction content (regardless of file name).
- If VueTag appears, infer likely Vue component/file locations that may need edits.

If any of the above is missing, ask for it explicitly.

## Step 1: Scope the Problem

- Rephrase the problem in one sentence (goal + current behavior).
- List the affected element(s) and the most relevant ancestor(s).

## Step 2: Extract Only Relevant Styles

Focus on properties that could cause the problem. Cover at least:

- Layout: display / position / flex / grid / width / height / margin / padding
- Text: font / line-height / color / text-align
- Background: background / opacity
- Border: border / box-shadow / radius
- Other: overflow / z-index / transform / visibility / pointer-events

Ignore unrelated styles to keep the analysis tight.

## Step 3: Determine Effective Rules

For each key property, explain:

- Where it comes from (selector / element)
- Why it wins (specificity, order, inherit, !important, stacking context)
- Whether it is editable in the current component/page

If you cannot determine the effective rule from the provided content, proceed to Step 4.

## Step 4: Ask for Missing Evidence

Be specific about what is missing. Ask for one of:

- The exact xpath level’s style extraction content that is needed
- A confirmation from Chrome DevTools Computed panel for a specific property

If still insufficient, state exactly which missing element/style blocks prevent a conclusion.

## Step 5: Output Report + Solutions

Return output in this fixed structure:

1) 分析报告
- 问题复述
- 关键样式与覆盖关系
- 根因（一句话）

2) 解决方案（从小到大）
- 方案 A（最小改动）
- 方案 B（更稳妥）
- 方案 C（如需调整结构时）

Each solution must include:

- 修改位置（选择器 / 组件 / 文件线索）
- 修改内容（简短 CSS 示例）
- 影响范围与风险

## Output Constraints

- Prefer concrete CSS edits over vague explanations.
- Avoid hedging language like “可能是/看起来像”.
- If user confirmation is needed, specify the exact property and how to confirm it.
