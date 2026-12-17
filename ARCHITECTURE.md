# Architecture

`@raulmoracode/create` is a creation-only CLI that scaffolds React + Vite or Next.js projects. This document is a map of the codebase and its boundaries. For the contributor rules and exact per-file details see [`AGENTS.md`](AGENTS.md); for the complete reference see [`docs/PROJECT_SPEC.md`](docs/PROJECT_SPEC.md); for release and publishing policy see [`docs/RELEASING.md`](docs/RELEASING.md).

## Design goals

- Generate a standalone project with a fixed, useful baseline and a small set of opt-in extras.
- Never tie generated projects to the CLI's versions, files or infrastructure: no CLI-owned project metadata, no forced `engines`, `packageManager` or `.nvmrc`, no imposed exact dependency pins.
- Keep the CLI small: four focused libraries (`@clack/prompts` for prompts, `tinyexec` for external commands, `mri` for CLI flags, `picocolors` for terminal colors) are bundled at build time by `tsdown` (Rolldown) into one minified `dist/index.js`, so the published package has no runtime dependencies.
- All CLI messages and generated documentation are in English permanently.

## Layers

```text
src/
├── index.ts            # entry point: shebang, argument parsing, help/version, run({ verbose, cli })
├── cli/                # orchestration and Clack output: args.ts, options.ts, output.ts, run.ts
├── prompts/            # every user interaction (Clack): framework, project, github, extras,
│                       # base-docs, license, open, cancel
├── frameworks/         # Vite vs Next differences behind the ProjectFramework interface
│                       # (types.ts, index.ts, vite.ts, next.ts)
├── generators/         # side-effecting steps that configure the generated project
├── git/                # git only: pure argument builders + thin wrappers
│                       # (init, commit, remote, push)
├── config/             # pure templates and constants, no I/O: functions returning strings
└── utils/
    ├── exec.ts         # the only external-process path (tinyexec, argv arrays)
    ├── filesystem.ts   # the only file I/O path (read/write/mkdir/chmod/rm/JSONC)
    └── validation.ts   # pure input validation
```

`tests/layer-invariants.test.ts` enforces the static import rules:

- Clack is imported only from `cli/` and `prompts/`.
- Only `utils/filesystem.ts` imports `node:fs`; all file I/O goes through its helpers.
- Only `utils/exec.ts` imports `tinyexec` (no module imports `node:child_process` directly); every external command is passed as an argument array, never an interpolated command string. CLI flags are parsed with `mri` in `cli/args.ts` and terminal output is highlighted with `picocolors` in `cli/output.ts` and `cli/args.ts`.
- `config/` performs no I/O and never imports the filesystem or process helpers.
- `git/` contains only git logic (no Husky or Commitlint logic); Husky activation is orchestrated from `cli/run.ts` after `git init`.

## Execution flow

`src/cli/run.ts` is the orchestrator:

1. **Preflights**: Node >= 24, `pnpm --version` (existence only, no major gate), `git --version`, and configured Git identity (`user.name` and `user.email`).
2. **Prompts**: framework → project name → optional GitHub repository URL → extras multiselect (`shadcn`, Raulmoracode registry, Raulmoracode theme; cascade theme → registry → shadcn) → base files multiselect (`CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md`, `.editorconfig`; all preselected) → license → license holder (unless `None`). Each prompt is skipped when its flag is supplied; `--yes` skips all prompts with defaults, and `--no-open` skips the opening prompts.
3. **Destination check**: reuse an empty directory, refuse a non-empty one without deleting user content; when a GitHub URL is given, check remote access with `git ls-remote`.
4. **Tasks**:
   - `Creating project`: official scaffold, Tailwind, starter files, optional shadcn/theme, Biome, Vitest, Playwright, Husky + Commitlint, `.env.example`, optional `.editorconfig`, docs (`AGENTS.md`/`README.md` always; selected base docs), `CHANGELOG.md`, `LICENSE`, `.gitignore`, OpenCode config, CI workflow and `package.json` patch.
   - `Installing dependencies`: `pnpm install --no-frozen-lockfile`, optional runtime extras (`clsx`, `tailwind-merge`), dev tooling with plain `pnpm add -D` (standard ranges), then `prepare: "husky"`.
   - `Configuring workspace`: write `pnpm-workspace.yaml` with `minimumReleaseAge: 10080` and generated excludes, then format with Biome.
   - `Initializing Git`: `git init`, `git branch -M main`, `pnpm exec husky`.
   - Optional `Configuring remote` only when a GitHub URL was provided.
   - `Creating initial commit`: `chore: initial project setup`.
   - Optional `Pushing to GitHub` only when a GitHub URL was provided.
5. **Summary** and, unless `--no-open` or `--yes`, two confirmations (VS Code and OpenCode). Only after both answers are collected does the CLI attempt to open a new VS Code window (`code -n`) and/or a new terminal window running `opencode` (best-effort; failures warn and do not fail the run).

Any failure removes the generated directory only when everything in it was created by this run; a push failure keeps the completed local project and prints the manual retry command.

## AI-agent friendliness

The CLI can run non-interactively for AI assistants: `--yes` (`-y`) never prompts and uses deterministic defaults, while `--framework`, `--name`, `--github`, `--extras`, `--base-docs`, `--license`, `--holder` and `--no-open` let an agent set each answer explicitly. Pure flag parsers live in `src/cli/options.ts`; invalid values fail in English before any write. The `raulmoracode-create` Agent Skill modeled on Rattail's approach lives in the `raulmoracode-skills` catalog, not in this repository or its npm tarball.

## Build and packaging

`pnpm build` runs `tsdown` (Rolldown) on the single `src/index.ts` entry with `format: esm`, `platform: node`, `target: node24`, `minify: true` and `clean: true`, producing one executable `dist/index.js` with the shebang preserved. `@clack/prompts`, `tinyexec`, `mri` and `picocolors` live in `devDependencies` and are bundled; `package.json` has no `dependencies`. `pnpm typecheck` runs `tsc --noEmit` because tsdown does not type-check; CI and the publish workflow run it before tests/build. `VERSION` is read from `package.json` at runtime, resolving the source and bundled locations.

## Generated project

The red lines between what the CLI owns and what the user owns are deliberate:

- **Fixed base:** TypeScript, Tailwind CSS v4, Biome, Vitest + Testing Library + jsdom, Playwright (config, smoke e2e, script, CI browser steps), Husky + Commitlint, `.opencode/opencode.json`, `.env.example`, `.gitignore`, minimal English documentation templates (`AGENTS.md` notice and `README.md`), `CHANGELOG.md`, CI workflow, chosen license and holder. Optional base files (`CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md`, `.editorconfig`) are selected in the base-files prompt and all selected by default.
- **Opt-in extras:** shadcn (`components.json`, `cn()`, standard aliases, `clsx` + `tailwind-merge`); Raulmoracode registry (registry URL, `@components/*`/`@lib/*`/`@hooks/*` aliases, scope excluded from the release-age gate); Raulmoracode theme (requires registry; applies `@raulmoracode/theme`, adds `tw-animate-css`).
- **Optional GitHub:** without a URL the project is local-only (`main` + initial commit); with a URL the CLI sets `origin`, checks for divergent commits and pushes without ever using `--force`. No GitHub CLI, tokens or branch protection setup are involved.
- **No version anchors:** official generator pins are preserved; CLI-added packages use standard pnpm ranges; `pnpm-lock.yaml` is kept and there is no CLI-owned project metadata in the generated repository.

## Testing

- Unit tests (`pnpm test`) cover pure templates, generators against temporary directories, frameworks, prompts, validation, argument parsing, Git helpers, layer invariants and CLI workflows with mocked `exec`/Clack.
- Opt-in end-to-end tests (`E2E_FRAMEWORK=vite|next pnpm test --run tests/e2e.test.ts`) scaffold real projects with mocked prompts and real external commands, and verify a GitHub URL scenario with all base files and a local-only scenario with selected base files.
- CI runs `validate` (check, lint, typecheck, test, build), `e2e-vite` and `e2e-next` on pushes to `main` and pull requests; a scheduled workflow observes external breakage weekly.

## Releases

Versions, tags, publishing gates and rollback are governed by [`docs/RELEASING.md`](docs/RELEASING.md): SemVer derived from the public contract, stable releases on `latest`, release candidates on `next`, an immutable version/tag/changelog identity, and rollback by moving dist-tags and deprecating a bad version rather than unpublishing or reusing it.
