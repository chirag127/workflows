---
type: Reference
description: Build, verification, and lint commands for chirag127/workflows.
tags: [commands, ci, verification]
verified: 2026-12-10
sources:
  - id: self-ci
    resource: .github/workflows/self-ci.yml
    title: Self-CI workflow definition
  - id: gen-docs
    resource: scripts/gen-docs.mjs
    title: Docs catalog generator
---

# Commands

## Build

Generate the static catalog into the gitignored `site/` folder[^gen-docs]:

```sh
node scripts/gen-docs.mjs
```

## Verify output

Confirm `site/index.html` exists and is non-empty:

```sh
node -e "const fs=require('fs'); const s=fs.readFileSync('site/index.html','utf8'); if(s.length<1000) process.exit(1); console.log('ok', s.length);"
```

## Lint

CI runs `actionlint` over `.github/workflows/*.yml`[^self-ci]:

```sh
actionlint -color -shellcheck=
```

[^self-ci]: .github/workflows/self-ci.yml
[^gen-docs]: scripts/gen-docs.mjs
