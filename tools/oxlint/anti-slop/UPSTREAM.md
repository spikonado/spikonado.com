# Upstream

- Source: https://github.com/dmmulroy/anti-slop, `skills/install-anti-slop/assets/anti-slop/`
- Commit: `63dbb09f73438e550a6991dc6d778f979ffbf183`. The copied files are byte-identical to that commit's assets, which last changed in `d2a9aea`.
- Installed paths: `index.ts`, `rules/`, `shared/`, `vendor/eslint-stylistic/`

## Deviations

- `effect/` is removed. This repository doesn't depend on Effect, and that plugin fails to typecheck against `@oxlint/plugins` 1.98.0.
