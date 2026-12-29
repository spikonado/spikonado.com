# AGENTS.md

## Project overview

- This is the website for Spikonado, a company whose goal is to give everyone the tools to invent apps, robots, devices, and the systems that glue them together.
- The goal of the project is to make it easier for customers to understand and use our products.

## Available testing commands

- `prek run -a` covers formatting, linting, and type checking.
- `bun run test` runs the unit tests.
- Leave full builds to CI when it can verify them.

### Nix environment

It provides all dependencies/tools you may need. Use it through `nix develop -c <command>`.

### Dependencies

- `bunfig.toml` refuses npm versions younger than 7 days. When an install fails to resolve, pick the newest version past that age instead of disabling the check.
- `tools/bun/update-release.mjs` pins Bun for the Nix shell and `packageManager` together. Don't edit `packageManager` by hand.
- `tools/oxlint/anti-slop/` is a vendored Oxlint plugin. Update it with the `install-anti-slop` skill and record changes in its `UPSTREAM.md`.

## Priorities in order

1. Reliability of code. Behavior should be predictable under load and during failures.
2. Maintainability of code
3. Performance of code
4. AI optimization (AIO)
5. Search engine optimization (SEO)

All of these are core priorities; try your best to achieve all of them without having to make trade-offs.

Reliability comes from fewer moving parts. Add recovery, retries, validation, or idempotency when the task needs them.

## Maintaining code

- Don't be afraid to completely refactor existing code to improve on any of the priorities.
- Parse external data, such as API responses, with a zod schema at the boundary instead of asserting its type.
- Make changes in all affected layers of the website when needed.

### Tests

- Before adding a test, name the product failure it catches and check whether existing coverage already catches it. Extend an existing case when possible.
- Test the site's behavior, not library guarantees, copied constants, or implementation formulas.
- Keep tests local and deterministic. Pass fixtures instead of calling real services.

## PRs

- PR titles follow Conventional Commits, matching past PRs, and commitlint checks commit messages.
- CodeRabbit reviews PRs. Fix relevant findings, and reply in the thread when a finding is wrong or outdated.
