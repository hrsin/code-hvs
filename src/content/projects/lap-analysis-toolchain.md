---
title: Automated Lap-Analysis Toolchain
slug: lap-analysis-toolchain
summary: Built Python pipelines for automated data filtering, decoding, and performance evaluation, cutting lap analysis time by 3x.
role: Senior Data Acquisition Engineer
category: [data, python]
stack: [Python]
metrics:
  - { value: 3x, label: faster lap analysis }
featured: true
order: 3
visibility: public
card:
  name: Lap Analysis
  kind: Data · Python
  tagline: Python pipelines for automated data filtering, decoding and performance evaluation.
  tags: [Python]
  visual: lap
  demo: A raw recording goes in; a clean, decoded signal comes out.
  accent: '#7fe0c0'
---

## Problem

Lap analysis for the vehicle dynamics team took 3x longer before it was automated.

TODO(owner): What did the manual process look like before (tools, steps, time per session)?

## Approach

Built automated Python data-filtering, decoding, and performance-evaluation pipelines used by the vehicle dynamics team.

TODO(owner): Which libraries (pandas, NumPy, asammdf)? Which file formats came off the logger (MF4? CSV)? How did decoding use the DBC files?

## Architecture

TODO(owner): Add a diagram: logger files → decode (DBC) → filter → evaluate → plots/reports.

## Results

- Lap analysis time cut by 3x.

TODO(owner): Any example plots or reports for the gallery? Is the code public (GitHub link)?

## What I learned

TODO(owner): One or two lessons from building tooling for another team.
