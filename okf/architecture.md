---
type: Architecture
description: Layout of reusable GitHub Actions workflows, active downstream consumers, and the Pages catalog generator.
tags: [github-actions, ci, workflows, pages]
verified: 2026-12-10
sources:
  - id: self-ci
    resource: .github/workflows/self-ci.yml
    title: Repository self-CI workflow
  - id: pages
    resource: .github/workflows/pages.yml
    title: GitHub Pages deployment workflow
  - id: gen-docs
    resource: scripts/gen-docs.mjs
    title: Catalog static-site generator
---

# Architecture

## Reusable CI adapters

`.github/workflows/ci-*.yml` holds 9 `workflow_call` adapters covering Astro
sites, Astro APIs, Astro PWAs, mdBook, VS Code extensions, browser extensions,
data-scrape APIs, infra umbrellas, and npm packages. Every adapter runs native
GitHub Actions steps (`actions/checkout`, `pnpm/action-setup`,
`actions/setup-node`, or the target toolchain) with no Dagger dependency.

## Active downstream consumers

- `chirag127/oriz-ncert` (`.github/workflows/ci.yml`) calls
  `chirag127/workflows/.github/workflows/ci-astro-pwa.yml@main`. Do not rename,
  delete, or break `ci-astro-pwa.yml` while this consumer is active.

## Catalog site

`scripts/gen-docs.mjs`[^gen-docs] reads `.github/workflows/ci-*.yml` and the
`README.md` table using Node.js stdlib only and writes `site/index.html` and
`site/.nojekyll`. `.github/workflows/pages.yml`[^pages] deploys `site/` to
GitHub Pages at `https://chirag127.github.io/workflows/` with no custom domain.

## Self-validation

`.github/workflows/self-ci.yml`[^self-ci] runs `node scripts/gen-docs.mjs`
(checking `site/index.html` is non-empty) and validates every workflow file with
`actionlint`.

[^self-ci]: .github/workflows/self-ci.yml
[^pages]: .github/workflows/pages.yml
[^gen-docs]: scripts/gen-docs.mjs
