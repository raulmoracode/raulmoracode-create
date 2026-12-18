# Contributing

Thanks for your interest in `@raulmoracode/create`. This guide covers the local setup and the expectations for changes.

## Requirements

- Node.js **24 or newer**
- pnpm **12.6.0** (`corepack enable && corepack prepare pnpm@12.6.0 --activate`)
- Git with a configured identity

## Setup and commands

Use pnpm exclusively (never npm or yarn) in this repository:

```bash
pnpm install
pnpm build      # tsdown -> single bundled dist/index.js
pnpm typecheck  # tsc --noEmit
pnpm check      # biome check . (format, lint and import order)
pnpm format     # biome format --write .
pnpm lint       # biome lint .
pnpm test       # vitest run (offline suite; E2E skipped by default)
```

End-to-end generation tests are opt-in and require Node 24 and network access:

```bash
E2E_FRAMEWORK=vite pnpm test --run tests/e2e.test.ts
E2E_FRAMEWORK=next pnpm test --run tests/e2e.test.ts
```

Before opening a pull request, run `pnpm check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. If you changed scaffolding behavior, run the E2E command for both frameworks and report the real results.

## Development flow

1. Open or find an issue describing the change (bugs, features, documentation).
2. Create a branch from an updated `main` named `<prefix>/<issue>-<slug>` (for example `fix/123-empty-name` or `feat/124-new-option`). Do not commit directly to `main`.
3. Make one focused change per branch. Follow the architecture and layering rules in [`AGENTS.md`](AGENTS.md) and keep the diff free of unrelated formatting or refactors.
4. Write or update tests for the behavior you change (unit tests with mocked `exec`/Clack, and E2E when scaffolding changes). Keep CLI messages and generated documentation in English.
5. Commit with a Conventional Commit message matching the branch prefix (generated projects enforce Conventional Commits with Commitlint; this repository follows the same convention). Never force-push or rewrite shared history.
6. Push the branch and open a pull request against `main`.

## Pull request expectations

- The title is in English and keeps the Conventional Commit prefix; the body explains the motivation, the implementation, the checks actually run with their results, and any limitations.
- Link the issue with `Closes #<number>`.
- All required checks (`validate`, `e2e-vite`, `e2e-next`) must pass.
- `main` is protected by an active ruleset: changes require a pull request with at least one approving review (stale reviews are dismissed on push, the last push must be approved and review threads must be resolved); force pushes and branch deletion are blocked and there are no bypass actors.
- Do not add a CLI dependency without a real reason. The build bundles `@clack/prompts`, `tinyexec`, `mri` and `picocolors` into `dist/index.js`; they live in `devDependencies` and the published package has no runtime dependencies.
- Do not reintroduce version anchors or CLI-owned project metadata in generated projects: official generator pins are preserved, CLI-added packages use standard pnpm ranges, and generated projects have no forced `engines`, `packageManager` or `.nvmrc`.
- Keep `README.md`, `AGENTS.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `docs/PROJECT_SPEC.md`, `docs/RELEASING.md` and `CHANGELOG.md` consistent with the change; document notable user-facing changes under `## [Unreleased]` in `CHANGELOG.md`. When CLI flags change, update `helpText()` and the `raulmoracode-create` skill in the `raulmoracode-skills` catalog.

## Reporting bugs and security issues

- Bugs and feature requests: open a GitHub issue with reproduction steps, the CLI version (`raulmoracode-create --version`) and your environment.
- Security vulnerabilities: follow [`SECURITY.md`](SECURITY.md) and report privately through GitHub Security Advisories; never open a public issue with vulnerability details.
- Community expectations: see [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
