# AGENTS.md (`chirag127/workflows`)

Read `okf/index.md` first before making changes.

## Purpose

Reusable GitHub Actions CI workflows for legacy `chirag127` / `oriz-*` repos.
`chirag127/oriz-ncert` still calls `.github/workflows/ci-astro-pwa.yml@main` in
its CI. Keep `ci-astro-pwa.yml` and the other `ci-*.yml` interfaces backwards
compatible until all downstream consumers migrate.

## Commands

This repository has no `package.json` and zero runtime dependencies (Node.js
stdlib only).

- **Build (generate catalog site)**:

  ```sh
  node scripts/gen-docs.mjs
  ```

  Healthy output:

  ```text
  gen-docs: wrote site/index.html — 9 adapters
  ```

- **Test (verify non-empty output)**:

  ```sh
  node -e "const fs=require('fs'); const s=fs.readFileSync('site/index.html','utf8'); if(s.length<1000) process.exit(1); console.log('ok', s.length);"
  ```

  Healthy output:

  ```text
  ok 24762
  ```

- **Lint (workflows)**: CI runs `actionlint -color -shellcheck=` in
  `.github/workflows/self-ci.yml`. Locally, validate YAML syntax and run
  `actionlint` if installed.

## Rules

- Keep all workflows pure GitHub Actions (no Dagger).
- GitHub Pages serves from `https://chirag127.github.io/workflows/` (no custom
  CNAME).
- Follow OKF v0.3 for `okf/`. Update supported facts in place. Preserve provenance and verification history; use OKF deprecation with a successor when retiring or moving a concept. Never create or append to `log.md`.
- Keep `main` as the only long-lived branch.
