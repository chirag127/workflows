---
type: Reference
description: Key repository maintenance decisions for chirag127/workflows.
tags: [decisions, dagger, pages, maintenance]
verified: 2026-12-10
---

# Decisions

## Remove dead Dagger modules and workflows (2026-12-10)

All `ci-*.yml` adapters were already migrated to pure GitHub Actions in commit
`f7d752c`. The remaining `dagger/` directory and the two Dagger-only workflows
(`.github/workflows/oriz-deploy.yml` and `.github/workflows/oriz-fork-ci.yml`)
were removed, along with the `validate-dagger` job in `self-ci.yml` and Dagger
wording in `scripts/gen-docs.mjs` and `README.md`.

## Remove broken `workflows.oriz.in` Pages CNAME (2026-12-10)

`workflows.oriz.in` had no DNS record, leaving GitHub Pages unreachable and
exposed to subdomain takeover. The custom domain was cleared so GitHub Pages
serves from the default `https://chirag127.github.io/workflows/` URL, matching
`.github/workflows/pages.yml`.

## Keep active until legacy consumers migrate (2026-12-10)

`chirag127/oriz-ncert` still pins `ci-astro-pwa.yml@main`. Keep the repository
unarchived and registered as a workspace submodule at
`repos/own/public/workflows` until all downstream consumers are retired.
