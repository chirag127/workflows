# workflows

> Reusable GitHub Actions workflows for the [`chirag127`](https://github.com/chirag127) fleet — one `uses:` line and a downstream repo gets its CI pipeline.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](https://github.com/chirag127/workflows/blob/main/LICENSE)
[![self-ci](https://github.com/chirag127/workflows/actions/workflows/self-ci.yml/badge.svg)](https://github.com/chirag127/workflows/actions/workflows/self-ci.yml)
[![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)](https://docs.github.com/actions)

## What it is

This repository holds shared reusable GitHub Actions workflows for legacy `chirag127` / `oriz-*` repositories (including `chirag127/oriz-ncert`, which pins `ci-astro-pwa.yml@main`).

All reusable workflows run pure GitHub Actions steps on free public-repo runners. The old Dagger modules (`dagger/`) and Dagger-based workflows (`oriz-deploy.yml`, `oriz-fork-ci.yml`) were removed.

## Links

- Live catalog: **[chirag127.github.io/workflows](https://chirag127.github.io/workflows/)**
- Repository: [github.com/chirag127/workflows](https://github.com/chirag127/workflows)

## Downstream usage

In a consuming repository's `.github/workflows/ci.yml`:

```yaml
name: ci
on: [push, pull_request]
jobs:
  ci:
    uses: chirag127/workflows/.github/workflows/ci-astro-pwa.yml@main
    secrets: inherit
```

## Available workflows

| File | For repo class |
|---|---|
| `.github/workflows/ci-astro-site.yml` | Astro sites |
| `.github/workflows/ci-astro-api.yml` | Astro static APIs |
| `.github/workflows/ci-astro-pwa.yml` | Astro mobile PWAs (used by `chirag127/oriz-ncert`) |
| `.github/workflows/ci-mdbook.yml` | mdBook books |
| `.github/workflows/ci-vsc-ext.yml` | VS Code extensions |
| `.github/workflows/ci-browser-ext.yml` | Browser extensions |
| `.github/workflows/ci-data-scrape-api.yml` | Data-scrape JSON APIs |
| `.github/workflows/ci-infra-umbrella.yml` | Infra umbrella repos |
| `.github/workflows/ci-npm-pkg.yml` | Publishable npm packages |

### Automation and release workflows

| File | Purpose |
|---|---|
| `auto-issue-triage.yml` | Auto-label and triage incoming issues |
| `changelog.yml` · `release-notes.yml` · `prerelease.yml` | Changelog and release note generation |
| `oriz-sync-forks.yml` · `oriz-mirror-all.yml` | Legacy fork sync and multi-host mirroring |
| `pages.yml` | Build and deploy the catalog site to GitHub Pages |
| `megalinter.yml` | Reusable MegaLinter workflow |
| `self-ci.yml` | Validates `scripts/gen-docs.mjs` and runs `actionlint` |

## Local checks

```sh
node scripts/gen-docs.mjs
```

Writes `site/index.html` and `site/.nojekyll` (gitignored; deployed by `pages.yml`).

## Status

Maintenance mode while legacy consumers such as `chirag127/oriz-ncert` still reference reusable workflows on `@main`. Do not break `ci-astro-pwa.yml` until all downstream consumers have migrated.

## License

MIT © Chirag Singhal.
