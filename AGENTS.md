# AGENTS.md — `@raulmoracode/create` (CLI repo)

> Read this file before touching anything. It describes what this repo is, how its
> pieces connect, and the rules you must not break.
> Note: the generated project's `AGENTS.md` template lives in `src/config/docs.ts`
> (`agentsNotice()`); it is only a short template notice. Do not confuse it with
> this contributor guide.

## 1. What this repo is

CLI published as `@raulmoracode/create` on npmjs (`https://registry.npmjs.org`).
It exposes a single binary, `raulmoracode-create` (`./dist/index.js`), and is
**creation-only** (`src/cli/args.ts` accepts `--verbose`, `-h`/`--help`,
`-V`/`--version`, `--yes`/`-y`, `--no-open`, `--framework`, `--name`, `--github`,
`--extras`, `--base-docs`, `--license` and `--holder`; unknown flags and
positional arguments are ignored).

What it does: asks for framework (React + Vite / Next.js) → project name →
optional GitHub repository URL → extras (`shadcn`, Raulmoracode registry,
Raulmoracode theme; cascade theme → registry → shadcn) → base files
(`CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md`,
`.editorconfig`; all selected by default) → license → license holder (unless
`None`); each prompt is skipped when its flag is supplied and `--yes` skips all
prompts with defaults. It scaffolds with the official generator
(`create-vite@9.2.1` / `create-next-app@16.3.6`), writes the fixed baseline
(Tailwind CSS v4, Biome, Vitest + Testing Library + jsdom, Playwright, Husky +
Commitlint, OpenCode config, `.env.example`, selected base files and English
docs, `CHANGELOG.md`, CI workflow, license), installs dependencies with pnpm,
writes `pnpm-workspace.yaml`, formats with Biome, initializes Git on `main`, runs
`pnpm exec husky`, and — only when a GitHub URL was given — adds `origin`,
creates `chore: initial project setup`, checks for divergent remote commits and
pushes with `git push -u origin main` (never `--force`). It finishes with a
summary, two confirmations (VS Code / OpenCode; both asked before either opens,
skipped by `--no-open` or `--yes`), then best-effort opening in a new VS Code
window and a new terminal running OpenCode.

- Language: strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `module` /
  `moduleResolution` `NodeNext` → internal imports carry the `.js` extension).
- Package manager: **pnpm 12.6.0** (`packageManager` in `package.json`).
  Engines: **Node >= 24** (`.nvmrc` = `24`).
- Current `package.json` version: **2.0.0** (releases are handled in a
  separate release PR).
- Minimal own stack: `@clack/prompts` (prompts), `tinyexec` (external
  commands), `mri` (CLI flags) and `picocolors` (terminal colors) are
  devDependencies bundled by `tsdown` into the single `dist/index.js`; the
  published package has **no runtime dependencies**. `@biomejs/biome`,
  `tsdown`, `typescript`, `vitest` and `@types/node` are devDependencies. **Do
  not add CLI dependencies without a real reason.**
- Versions of this repo's own dependencies are **always exact, no `^` or `~`**.
  Generated projects are different: see §6 for the no-version-anchors rule.
- **All CLI messages and generated documentation are in English permanently**
  (prompts, errors, warnings, summary, help, generated files).

## 2. Commands (use pnpm exclusively, never npm/yarn)

```bash
pnpm install
pnpm build      # tsdown → single bundled dist/index.js (preserves the src/index.ts shebang)
pnpm typecheck  # tsc --noEmit
pnpm check      # biome check .     (format + lint + organize imports)
pnpm format     # biome format --write .
pnpm lint       # biome lint .
pnpm test       # vitest run        (node environment, tests/**/*.test.ts; E2E skipped by default)
```

Plain `pnpm test` runs the offline suite only; it skips `tests/e2e.test.ts`
unless `E2E_FRAMEWORK` is `vite` or `next`. E2E per framework (requires Node 24
and network; git identity is configured inside the test):

```bash
E2E_FRAMEWORK=vite pnpm test --run tests/e2e.test.ts
E2E_FRAMEWORK=next pnpm test --run tests/e2e.test.ts
```

Repository workflows:

- `.github/workflows/ci.yml` on `main` pushes and pull requests: `validate`
  (`install --frozen-lockfile`, `check`, `lint`, `typecheck`, `test`, `build`)
  plus one E2E job per framework (`e2e-vite`, `e2e-next`) running
  `pnpm test --run tests/e2e.test.ts` with `E2E_FRAMEWORK`.
- `.github/workflows/e2e-scheduled.yml` every Monday at 06:00 UTC and on manual
  `gh workflow run e2e-scheduled.yml`: both frameworks in a matrix
  (`fail-fast: false`), observe-only (never updates pins or the lockfile; no
  secrets). Failures notify by email; GitHub disables scheduled workflows after
  60 days without repository activity (re-enable them in the Actions tab).
- `.github/workflows/publish.yml` on pushed `v*` tags; see §9.

## 3. Layered architecture (separation rule — DO NOT break it)

```text
src/
├── index.ts            # entry point: shebang + parseArgs/help/version + run({verbose}) + catch
├── cli/                # args.ts (flags, VERSION, help), options.ts (agent flag parsers),
│                       # output.ts (Clack output), run.ts (orchestrator)
├── prompts/            # ALL user interaction lives here (Clack): framework, project, github,
│                       # extras, base-docs, license, open, cancel
├── frameworks/         # Vite vs Next differences behind ProjectFramework (types/index/vite/next)
├── generators/         # steps that modify the generated project (configure-*, create-project)
├── git/                # Git operations ONLY (arg builders + thin wrappers: init, commit, remote, push)
├── config/             # PURE templates and constants: functions returning strings, no I/O
│                       # (base-docs, biome, changelog, ci, commitlint, components, docs,
│                       # editorconfig, env-example, error-pages, extras, gitignore, husky,
│                       # license, open-editors, opencode, playwright, tailwind, testing, workspace)
└── utils/
    ├── exec.ts         # ONLY external-process execution path (tinyexec)
    ├── filesystem.ts   # ONLY file I/O (read/write/mkdir/chmod/rm/JSONC)
    └── validation.ts   # project name, GitHub URL, framework, license holder, Node version
```

Rules:

- **Clack only in `cli/` and `prompts/`**. No other module imports
  `@clack/prompts`.
- **`config/` performs no I/O**: it only exports pure functions and constants
  (`biomeConfig()`, `huskyPreCommit()`, `componentsJson()`, `licenseFileContent()`,
  …). Template functions return strings ending in exactly one `\n` with LF line
  endings. If a template needs data, pass it as a parameter.
- **`generators/` writes files and runs processes**, exclusively through
  `utils/filesystem.ts` and `utils/exec.ts`. No generator imports `node:fs` or
  `node:child_process`.
- **`frameworks/` encapsulates all Vite/Next differences** behind the
  `ProjectFramework` interface (`types.ts`): `createProject`, `scripts`,
  `removedDependencyPatterns`, `componentsJsonOptions`,
  `tailwindDevDependencies`, `configureTailwind`, `configureStarter`.
  `run.ts` never branches on `framework.id` to pick framework behavior; it calls
  the polymorphic methods.
- **`git/` wraps git only**: pure arg builders (`initArgs`, `branchArgs`,
  `addArgs`, `commitArgs`, `pushArgs`, `fetchArgs`, `revParseArgs`,
  `mergeBaseIsAncestorArgs`, `remoteAddArgs`, `remoteGetUrlArgs`,
  `lsRemoteArgs`) plus thin wrappers. It contains no Husky or Commitlint logic.
  Husky activation (`pnpm exec husky`) is orchestrated from `cli/run.ts` after
  `git init`.
- **All file I/O goes through `utils/filesystem.ts`**: it is the only module that
  imports `node:fs`. `writeTextFile` creates parent directories,
  `readTextFileIfExists` treats only `ENOENT` as missing and rethrows other read
  errors, `makeExecutable` does `chmod 0o755`, `parseJsonc` handles tsconfigs with
  comments, `removeEmptyDir` only removes an empty directory, `removeIfExists` is
  recursive/forced.
- **All external processes go through `utils/exec.ts`**: it is the only module
  that imports `tinyexec`; no module imports `node:child_process` directly.
  Always pass an **args array**, never string interpolation. `exec` wraps
  `tinyexec`'s `x()` with `throwOnError: false`, `nodePath: false` and
  `stdio: ["ignore", "pipe", "pipe"]`, streams output when `verbose` is set,
  and maps non-zero exits/signals/spawn errors to `ExecError` (`command`, `args`,
  `code`, `signal`, `stdout`, `stderr`, `spawnError`). `resolveCommand` resolves
  `.cmd` on win32 (`cmd` → `cmd.exe`, `wt` → `wt.exe`).
- **Open-editor pure logic lives in `config/open-editors.ts`** (argument arrays,
  shell/AppleScript quoting, terminal candidates per platform); the effectful
  wrappers `openInVsCode` / `openInOpencode` live in
  `generators/configure-open-editors.ts` and return `null` or an English warning
  string.
- **No GitHub CLI layer and no token-based preflight**: generated projects have
  no `.npmrc` and no private dependencies. GitHub is optional and handled with
  plain `git` only (`git ls-remote`, `git remote add`, `git fetch`,
  `git push -u origin main`).
- **All CLI messages and generated docs are English**. Do not reintroduce
  Spanish CLI strings or messages.
- `tests/layer-invariants.test.ts` enforces the static import rules above: Clack
  only in `cli/`/`prompts/`, `node:fs` only in `utils/filesystem.ts`,
  `tinyexec` only in `utils/exec.ts` (no module imports `node:child_process`),
  `config/` does no I/O and never imports `utils/filesystem`/`utils/exec`, and
  `git/` never imports `config/husky` or `config/commitlint`.

## 4. Execution flow (`src/cli/run.ts` — the orchestrator, read it first)

`run({ verbose })` = Clack `intro` → preflights → prompts → destination check →
optional remote access check → Clack `tasks([...])` block → `showSummary` → two
open confirmations → best-effort openings → `showFarewell`.

**Preflights (in order):** Node >= 24 (`satisfiesNodeVersion(process.version, 24)`)
→ `pnpm --version` (only existence; **there is no pnpm major gate**, any pnpm
version is accepted) → `git --version` → Git identity (`git config --get
user.name` and `user.email`, both non-empty). Missing/unparsable failures throw
`PreflightError` with actionable English instructions. There is no token/GitHub
CLI check.

**Prompt order (all English; any prompt is skipped when its flag is supplied, and `--yes` skips all prompts using defaults):**

1. `promptFramework()` — React + Vite (`vite`, default) or Next.js (`next`).
2. `promptProjectName()` — validated with `validateProjectName` (trimmed).
3. `promptGitHubUrl()` — optional; blank/whitespace returns `""`; otherwise
   trim, strip trailing `/` and `.git`, validate with `validateGitHubUrl`.
4. `promptExtras()` — multiselect (`initialValues: []`, `required: false`) over
   `shadcn`, `Raulmoracode registry`, `Raulmoracode theme`;
   `resolveExtrasSelection` enforces the cascade and returns English notes that
   `run.ts` logs with `showInfo`.
5. `promptBaseDocs()` — multiselect (`initialValues` all five ids,
   `required: false`) over `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`,
   `SECURITY.md`, `ARCHITECTURE.md` and `.editorconfig`; returns
   `BaseDocsSelection` (`codeOfConduct`, `contributing`, `security`,
   `architecture`, `editorconfig`).
6. `promptLicense()` — select over `MIT` (default), `Apache-2.0`,
   `BSD-3-Clause`, `GPL-3.0`, `Proprietary` (`UNLICENSED`), `None`.
7. `promptLicenseHolder()` — only when the license is not `none`; required
   non-blank text, no default (placeholder `Your name`).

**Agent / non-interactive flags (`cli/options.ts`):** `parseFlagInputs` validates `--framework`, `--name`, `--github`, `--extras`, `--base-docs`, `--license` and `--holder` before any prompt or write, mapping them to the same pure types as the prompts. `--yes` (`-y`) requires `--name` and, unless the license is `none`, `--holder`; defaults are `vite`, no GitHub URL, `NO_EXTRAS`, `DEFAULT_BASE_DOCS`, `MIT` and no openings. `--no-open` skips both open prompts in interactive mode too. The `raulmoracode-create` Agent Skill lives in the `raulmoracode-skills` catalog, not in this repository or its npm tarball.

**Destination (`checkDestination`):** resolves `<cwd>/<name>`. If it exists and
is empty, `removeEmptyDir` removes it and marks `reusedEmptyDir: true` (the dir
is restored on a pre-task failure). If it exists and is non-empty, throw
`PreflightError` — **never delete user content**. If a GitHub URL was provided,
`checkRemoteAccess` runs `git ls-remote <url>` before any task and turns a
failure into a `PreflightError`.

**Tasks (exact titles and order; do not change without reason):**

1. **`Creating project`:** `createProject` (delegates to the framework) →
   `framework.configureTailwind` → `framework.configureStarter` → if
   `extras.shadcn`: `configureShadcn` → if `extras.theme`: `applyRegistryTheme`
   → `configureBiome` → `configureTesting` → `configurePlaywright` →
   `configureGitHooks` → if `baseDocs.editorconfig`: `configureEditorconfig` +
   `configureEnvExample` → `configureDocs` (writes `AGENTS.md` and `README.md`
   always; the other docs only when selected) → `configureChangelog` →
   `writeProjectLicense` (current year) →
   `augmentGitignore` → `configureOpencode` → `configureCi` → `patchPackageJson`.
2. **`Installing dependencies`:** `installDependencies` (`pnpm install
   --no-frozen-lockfile`; `pnpm add clsx tailwind-merge` only when shadcn is
   selected; `pnpm add -D` with the base tools and framework Tailwind dev
   dependencies, plus `tw-animate-css` only with the theme) →
   `configureHuskyPrepare` (adds `prepare: "husky"` **after** installation so
   the binary exists when the lifecycle script later runs).
3. **`Configuring workspace`:** `configureWorkspace` runs `pnpm list --depth
   Infinity --json`, collects `name@version` entries with `collectLockedPackages`
   (fallback `[]` on failure), adds `@raulmoracode/*` only when the registry
   extra is selected, and writes `pnpm-workspace.yaml` with
   `minimumReleaseAge: 10080` and sorted, single-quoted
   `minimumReleaseAgeExclude` entries → `formatProject` runs `pnpm exec biome
   check --write .`. The workspace file is written **after** installing because
   the release-age gate would otherwise reject recent packages during install.
4. **`Initializing Git`:** `initRepository` (`git init`, `git branch -M main`) →
   `pnpm exec husky` (must run **after** `git init`; it sets
   `core.hooksPath=.husky/_`).
5. Optional **`Configuring remote`:** `addRemote` (`git remote add origin <url>`).
6. **`Creating initial commit`:** `createCommit` (`git add .`, `git commit -m
   "chore: initial project setup"`).
7. Optional **`Pushing to GitHub`:** `remoteHasDivergentCommits` fetches
   `origin`, resolves `origin/main` and `HEAD`, and checks `git merge-base
   --is-ancestor origin/main HEAD`; if the remote has commits that are not
   ancestors of `HEAD`, throw `Error(REMOTE_CONFLICT_MESSAGE)`; otherwise `push`
   (`git push -u origin main`, never `--force`).

**Closing:** `showSummary` prints `Framework`, `License`, `Holder` (only when a
holder exists), `Local: ./<name>`, `GitHub` (only when provided) and `Extras`
(labels or `none`). Then, unless `--no-open` or `--yes`, `promptOpenInVscode()` and
`promptOpenInOpencode()` are both asked (Yes default) **before** any opening
command runs; `openInVsCode`
runs `code -n <projectDir>` and `openInOpencode` tries a new terminal window
running `opencode <projectDir>` (platform candidates in
`config/open-editors.ts`). Both return an English warning string on failure;
`showWarning` prints it and creation still succeeds. Finally `showFarewell`
(`Happy coding!`).

**Errors:** each task sets `failedStep` first. `shouldRemoveProjectDir(failedStep)`
is `false` for `null` (failure before tasks) and for `"Pushing to GitHub"` (the
project is complete locally; only push failed), `true` otherwise. Cleanup calls
`removeIfExists` on the project dir; on a pre-task failure with a reused empty
dir, `ensureDir` restores it. Prints `log.error` with the message, an actionable
warning (retry, or manual `git -C "./<name>" push -u origin main` after a push
failure), then `process.exit(1)`; signal cancellations (`SIGINT`/`SIGTERM`)
exit `130`.

`src/cli/args.ts` parses flags with `mri` (`--verbose`, `-h`/`--help`,
`-V`/`--version`, `--yes`/`-y`, `--no-open`, `--framework`, `--name`, `--github`,
`--extras`, `--base-docs`, `--license` and `--holder`; positional and unknown
arguments ignored). `src/cli/output.ts`
provides the Clack output helpers (`showInfo`, `showWarning`, `showSummary`,
`showFarewell`) with `picocolors` highlights. `run.ts` imports Clack
`intro`/`log`/`tasks` directly (allowed: it is in `cli/`) and uses the helpers
for summary/warnings/farewell/info.

## 5. How the pieces connect

```text
prompt (prompts/*.ts, Clack + utils/validation.ts)
  → run.ts calls it and gets an already-validated value
  → config/extras.ts resolveExtrasSelection (pure cascade)
  → framework (frameworks/vite.ts | next.ts implements ProjectFramework)
  → generator (generators/configure-*.ts) requests strings from config/*.ts
  → writes via utils/filesystem.ts / executes via utils/exec.ts
```

- **Adding a generated file:** create `src/config/<x>.ts` with a pure function
  returning exact content ending in `\n` + `src/generators/configure-<x>.ts`
  using `joinPath`/`writeTextFile` from `filesystem.ts` + call it from
  `run.ts` in the `Creating project` task in the documented order + tests in
  `config.test.ts`, `generators.test.ts`, and flow/E2E coverage as appropriate.
  If the file is framework-specific, add it behind `ProjectFramework` in
  `frameworks/vite.ts` / `next.ts` instead of branching in `run.ts`.
- **Extras:** option metadata (`EXTRA_IDS`, `EXTRA_OPTIONS`, `ExtraId`,
  `ExtrasSelection`, `NO_EXTRAS`), cascade resolution (`resolveExtrasSelection`
  with English notes) and `selectedExtraLabels()` live in `config/extras.ts`
  (pure). `prompts/extras.ts` maps multiselect values into `ExtrasSelection`.
  `runtimeDependencies()` adds `clsx` + `tailwind-merge` only with shadcn;
  `devDependencies()` always has the base tools and framework Tailwind deps,
  adding `tw-animate-css` only with theme. Empty `pnpm add` calls are skipped
  (a bare `add` fails). `configureShadcn` writes `components.json` and
  `src/lib/utils.ts` and, only when `extras.registry` is true, adds the registry
  aliases to tsconfigs. `applyRegistryTheme` requires the cascade, runs the
  shadcn CLI, cleans leftovers and restores aliases. `configureWorkspace` adds
  `@raulmoracode/*` only with `extras.registry`.
- **License/holder:** `config/license.ts` owns `LicenseChoice`, `LICENSE_CHOICES`,
  `isLicenseChoice`, `licenseField`, `licenseDisplayName`, `licenseText`,
  `licenseFileContent` and the canonical license texts (pure). `prompts/license.ts`
  selects the choice and asks the holder (only when not `none`). `run.ts` writes
  `LICENSE` through `writeProjectLicense(projectDir, new Date().getFullYear(),
  { license, holder })` from `generators/configure-project.ts` (removes `LICENSE`
  for `none`). `patchPackageJson` sets `author` to the holder string and
  `license` via `licenseField`; `none` deletes both fields. Keep the two in
  agreement. Tests are year-independent.
- **Optional GitHub URL:** empty string means no `ls-remote`, no remote task, no
  push task, no `homepage`/`repository` in `package.json`, no repository link in
  the generated README. A non-empty URL is validated/normalized in
  `prompts/github.ts`, checked with `git ls-remote` before tasks, used by
  `addRemote`, and causes `remoteHasDivergentCommits` + `push` to run. Never
  add `--force`, history rewriting, `gh` CLI calls, branch protection or PR
  creation.
- **`package.json` patch:** `patchPackageJson` sets `name`, `version: "0.1.0"`,
  `private: true`, `type: "module"`, `author` (when a license/holder exists),
  `homepage` + `repository` (only with a GitHub URL), computed `scripts`,
  `license` (unless `none`); deletes `engines` and `packageManager`; removes
  template dependencies matching `framework.removedDependencyPatterns()` from
  both `dependencies` and `devDependencies`; preserves unknown fields and the
  official generator's version ranges. `configureHuskyPrepare` adds
  `prepare: "husky"` only after `installDependencies`.
- **`prepare: husky` ordering:** the first `pnpm install` runs before Husky is
  installed, so `prepare` must not exist yet; `configureHuskyPrepare` adds it
  in the same task after the `pnpm add`s. `pnpm exec husky` then runs after
  `git init` in the `Initializing Git` task.
- **Vite/Next specifics:** all per-framework behavior is in
  `frameworks/vite.ts` / `frameworks/next.ts`: scaffold command, scripts,
  removed dependency patterns, `components.json` options, Tailwind dev
  dependencies, Tailwind config files, starter files/cleanup, aliases.
  `frameworks/index.ts` exports `frameworks` and `getFramework(id)`;
  `frameworks/types.ts` declares `PackageJson` and `ProjectFramework`.
- **Next error pages:** `config/error-pages.ts` provides `nextErrorPage()` and
  `nextNotFoundPage()`. They are file conventions (no wiring) and use only
  Tailwind utilities that exist everywhere, never theme tokens. The error
  component must be named `ErrorPage`, not `Error` (`noShadowRestrictedNames`
  fails in the generated project).
- **Open editors:** `config/open-editors.ts` builds argument arrays and
  handles quoting/platform candidates (`osascript` on macOS, ordered Linux
  emulators, `wt` then `cmd` on Windows); it never spawns. The wrappers in
  `generators/configure-open-editors.ts` call `exec` and turn failures into
  warnings. Both confirmations are collected in `run.ts` before either wrapper
  runs.
- **Base files selection:** `config/base-docs.ts` owns `BASE_DOC_IDS`,
  `BASE_DOC_OPTIONS`, `BaseDocsSelection`, `DEFAULT_BASE_DOCS` and
  `selectedBaseDocFiles()`. `prompts/base-docs.ts` (`promptBaseDocs`) asks which
  of `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md`
  and `.editorconfig` to include (all preselected). `configureDocs` always
  writes `AGENTS.md` and `README.md` and writes the optional docs only when
  selected; `run.ts` calls `configureEditorconfig` only when
  `baseDocs.editorconfig` is true.
- **Docs templates:** `config/docs.ts` renders the six English project docs.
  `agentsNotice()` is only the template notice mentioning `@raulmoracode/create`
  and `.opencode/opencode.json`. `readmeMd(options)` reads
  `{ projectName, githubUrl, frameworkLabel }` and renders the title, optional
  GitHub link, stack line, requirements, quick start, scripts table and
  Playwright browser note. `configureDocs(projectDir, { ...options, baseDocs })`
  writes `AGENTS.md` and `README.md` always and the four optional docs only when
  selected (all six when every optional base file is selected).

## 6. Subtle verified details (do not "simplify" them)

- **No version anchors in generated projects (v2 guarantee):** the CLI writes no
  project manifest and keeps no state about files it generated. It does **not**
  normalize or pin ranges: official generator pins are preserved; CLI-added
  dependencies (`clsx`, `tailwind-merge`, `@biomejs/biome`, `vitest`,
  `@testing-library/react`, `@testing-library/dom`, `jsdom`, `@playwright/test`,
  `husky`, `@commitlint/cli`, `@commitlint/config-conventional`, framework
  Tailwind deps, optional `tw-animate-css`) are installed with plain `pnpm add`
  / `pnpm add -D` (standard pnpm ranges). `patchPackageJson` deletes `engines`
  and `packageManager`; no `.nvmrc` is generated; `pnpm-lock.yaml` is kept.
- **Scaffolding commands:** `create-vite@8.3.1` does not exist; use
  `create-vite@9.2.1` (`pnpm create vite@9.2.1 <name> --template react-ts`,
  the line that scaffolds Vite 8) and preserve the template's pins.
  `create-next-app@16.3.6` runs with `--ts --app --src-dir --import-alias "@/*"
  --biome --use-pnpm --disable-git --yes` (no `--tailwind`: the scaffolder
  already configures Tailwind).
- **Install command:** `pnpm install --no-frozen-lockfile` because
  `patchPackageJson` changes `package.json` after the official scaffold (Next.js
  ships its own lockfile), making the scaffold lockfile stale by design.
- **Husky hooks:** hooks in `.husky/pre-commit` (`pnpm check` then `pnpm test`)
  and `.husky/commit-msg` (`pnpm exec commitlint --edit "$1"`), both executable;
  `commitlint.config.ts` is `export default { extends:
  ["@commitlint/config-conventional"] };`. `prepare: "husky"` is added after
  installs via `configureHuskyPrepare`; `pnpm exec husky` runs after
  `git init` (install-time execution has no `.git` and only warns).
- **Workspace file:** `pnpm-workspace.yaml` with `minimumReleaseAge: 10080` is
  written after installing. `configureWorkspace` collects `name@version` entries
  from `pnpm list --depth Infinity --json` using `collectLockedPackages` (walks
  `dependencies`, `devDependencies`, `optionalDependencies`, `peerDependencies`
  across arrays/objects; sorted unique), adds `@raulmoracode/*` only with the
  registry extra, and writes sorted single-quoted `minimumReleaseAgeExclude`
  entries. On `pnpm list` failure it still writes `minimumReleaseAge` (and the
  registry scope when selected). `mergePnpmWorkspaceYaml` unquotes entries
  written by other tools and is idempotent.
- **Biome 2.5.14:** `organizeImports` lives in `assist.actions.source` (not
  top-level); `files.includes` is `["**", "!dist", "!.next",
  "!playwright-report", "!test-results"]`; `overrides` disable formatter, linter
  and assist for `src/index.css` and `src/app/globals.css` because Tailwind v4
  directives are not parseable by Biome. `formatProject` runs `pnpm exec biome
  check --write .` after installation and workspace configuration.
- **Tailwind v4:** the entry CSS imports `tailwindcss` and includes `@theme
  inline` mapping all shadcn custom properties (colors and radius scale) to
  Tailwind utilities, so shadcn components styled with `bg-background`,
  `border-input`, etc. render correctly. Vite uses `@tailwindcss/vite`; Next
  uses `@tailwindcss/postcss` with `postcss.config.mjs`.
- **shadcn configuration:** `components.json` must be the complete shadcn 4.x
  config (`$schema`, `style: "new-york"`, `rsc`, `tsx`, `tailwind` with
  `css`/`baseColor: "neutral"`/`cssVariables`, `aliases`). `registries` is added
  only when the registry extra is selected:
  `{"@raulmoracode": "https://registry.raulmoracode.com/r/{name}.json"}`.
  `SHADCN_VERSION = "4.21.0"` is the pinned shadcn CLI tool used via `pnpm dlx`
  (never a project dependency). `cn()` uses `clsx` + `tailwind-merge`.
- **Registry aliases:** `@components/*` → `./src/components/*`, `@lib/*` →
  `./src/lib/*`, `@hooks/*` → `./src/hooks/*`, merged with
  `withRegistryAliases()` so existing paths win. They are written to
  `tsconfig.app.json` and `tsconfig.json` when present (Vite) or
  `tsconfig.json` (Next). Vite's `ensurePathAlias` merges `@/*` → `./src/*`
  into both tsconfigs and `vite.config.ts` aliases `@` to `./src` via
  `fileURLToPath`; tsconfigs are parsed as JSONC. Never add `baseUrl`:
  TypeScript 7 rejects it (`TS5102`).
- **Theme extra:** `@raulmoracode/theme` is a registry item (not an npm
  package), so it carries no version pin; it is applied with `pnpm dlx
  shadcn@4.21.0 add @raulmoracode/theme --yes --overwrite`. Afterwards the CLI
  removes `src/package.json`, `src/tsconfig.json`, `src/postcss.config.mjs`; on
  Vite it also removes `src/app/globals.css` and the empty `src/app` directory
  (the tokens already landed in `src/index.css`); then it restores/merges the
  registry aliases. It adds `tw-animate-css` as a devDependency. `applyRegistryTheme`
  runs before `patchPackageJson` because the shadcn CLI rewrites `package.json`.
- **Testing:** `vitest.config.ts` sets `environment: "jsdom"` and the `@` alias
  to `./src` (Vitest does not read tsconfig paths). `src/test/smoke.test.tsx`
  uses Testing Library. `jsdom` is required by the DOM environment. The
  `test` script is `vitest` (watch); E2E runs `pnpm exec vitest run` with
  `CI=true`.
- **Playwright:** `playwright.config.ts` uses Chromium, `testDir: "./e2e"`,
  `testMatch: "**/*.e2e.ts"`, a `webServer` that starts the local framework dev
  binary directly (`./node_modules/.bin/vite --port ${port}` for Vite,
  `./node_modules/.bin/next dev --port ${port}` for Next.js), and the framework
  port (`5173` Vite, `3000` Next). The direct binary is required because pnpm
  12.6.0 wraps the dev server in a separate process group, so Playwright's
  teardown killed only the pnpm wrapper, left an orphaned dev server, and hung
  `pnpm e2e` in CI. `e2e/smoke.e2e.ts` asserts the starter's `hello` text.
  Local `pnpm e2e` needs `pnpm exec playwright install`; the generated CI runs
  `pnpm exec playwright install --with-deps chromium`.
- **Generated docs:** `agentsNotice()` is a short template notice only, no
  skills section and no full guide. `SECURITY.md`, `CODE_OF_CONDUCT.md`,
  `CONTRIBUTING.md`, `ARCHITECTURE.md` and `AGENTS.md` are minimal English
  templates; `README.md` is a short generated overview. `CHANGELOG.md` is `#
  Changelog` with a template comment and `## [Unreleased]`.
- **CI template:** `.github/workflows/ci.yml` has one `validate` job on `push`
  and `pull_request` with `contents: read`, pnpm action `12.6.0`, Node 24 with
  `cache: pnpm`, `pnpm install --frozen-lockfile`, and steps in order:
  `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm build`,
  `pnpm exec playwright install --with-deps chromium`, `pnpm e2e`.
- **`.gitignore` merge:** required entries are `node_modules`, `dist`, `.env`,
  `.env.*`, comment `# Keep .env.example trackable (negates .env.*)`,
  `!.env.example`, `.next`, `coverage`, comment `# Keep .opencode/ trackable
  (dotfolders must travel with the repo)`, `!.opencode/`,
  `!.opencode/opencode.json`. The negation order matters (last match wins).
  `mergeGitignoreEntries` keeps existing lines and only appends missing ones,
  returning `null` when complete (idempotent, single trailing newline).
- **`.env.example`:** framework-specific placeholders (Vite: `VITE_API_URL`,
  `VITE_PUBLIC_KEY`; Next: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_ANALYTICS_ID`,
  `DATABASE_URL`) with instructions to copy to `.env` and never commit `.env`.
- **OpenCode config:** `.opencode/opencode.json` has `$schema:
  "https://opencode.ai/config.json"` and `skills:
  ["https://raulmoracode.github.io/raulmoracode-skills/"]`.
- **Validation:** project names: lowercase letters/digits/`._~-`, max 214,
  cannot start with `.`/`_`, no surrounding whitespace, reject reserved names
  (`node_modules`, `favicon.ico`, Windows device names). GitHub URLs: https,
  host `github.com`, no credentials, exactly `/owner/repo`, owner/repo regexes,
  reject `.`/`..`. Node version: parse major and require >= 24. Holder: trimmed
  non-empty.
- **Opening confirmations and commands:** unless `--no-open` or `--yes`, both
  confirm prompts are asked after the summary and before any opening process. VS Code: `code -n <projectDir>`.
  OpenCode in a new terminal window: macOS `osascript -e` AppleScript commands
  `tell application "Terminal" to do script "opencode '<shell-quoted dir>'"` and
  `activate`; Linux tries `x-terminal-emulator -e opencode <dir>`,
  `gnome-terminal -- opencode <dir>`, `konsole -e opencode <dir>`,
  `xterm -e opencode <dir>` in that order; Windows tries `wt -d <dir> opencode
  <dir>`, then `cmd /c start "" cmd /k opencode "<escaped dir>"`. Failures warn
  and creation succeeds.
- **Bundled build (`tsdown`):** `tsdown.config.ts` uses `tsdown` 0.23.10
  (Rolldown 1.5.1) with `entry: ["src/index.ts"]`, `format: "esm"`,
  `platform: "node"`, `target: "node24"`, `outDir: "dist"`, `clean: true`,
  `dts: false`, `minify: true`, `fixedExtension: false` (so the file is
  `dist/index.js`, not `.mjs`) and `deps.onlyBundle: false`. All imported
  devDependencies (`@clack/prompts`, `tinyexec`, `mri`, `picocolors` and their
  transitive runtime code) are bundled into one ~127 kB file (gzip ~43 kB)
  with the shebang preserved and executable bit granted; `package.json` has no
  `dependencies`. `pnpm build` runs `tsdown`; `pnpm typecheck` runs `tsc
  --noEmit` because tsdown does not typecheck. CI and publish workflows run
  `pnpm typecheck` before tests/build.
- **Agent Skill:** the `raulmoracode-create` Agent Skill lives in the `raulmoracode-skills` catalog, not in this repository or its npm tarball, and documents the non-interactive flags, defaults, errors and generated output for AI assistants (modeled on Rattail's Agent Skills approach). Keep the catalog skill and `helpText()` in sync when flags change.
- **Version identity:** `VERSION` in `src/cli/args.ts` is read at runtime from
  `package.json` via `createRequire` (do not hardcode a version in source). It
  tries `../../package.json` (source/tests: `src/cli` → repo root) and then
  `../package.json` (bundled `dist/index.js` → package root). `tests/args.test.ts`
  and `tests/package-metadata.test.ts` enforce it.

## 7. Tests

| File | What it covers |
|---|---|
| `validation.test.ts` | project name rules (valid, empty/blank, uppercase, leading `.`/`_`, spaces, 214-char limit, reserved names), GitHub URL rules (https, host, malformed, credentials, owner/repo), `isFramework`/`validateFramework`, `satisfiesNodeVersion` |
| `preflight.test.ts` | full `run()` preflight with mocked Clack/`exec` (Node 24): any pnpm version accepted without major gate (e.g. 13.0.0), command order `pnpm --version` → `git --version` → git identity config with a single pnpm call, missing pnpm abort with instructions before prompts |
| `config.test.ts` | every pure template: `biomeConfig` (schema, ignores, organizeImports, Tailwind CSS overrides), Tailwind CSS/Vite/PostCSS, Vitest/jsdom + smoke test, Playwright config/spec per framework, shadcn components/registry/aliases/`cn()`, Husky/Commitlint, env example, editorconfig, OpenCode, changelog, Next error pages, CI workflow, `.gitignore` merge/idempotency, extras cascade/labels, base-docs options/defaults/selected files, workspace YAML merge and `collectLockedPackages` |
| `docs.test.ts` | all documentation templates end with a single LF newline and contain no machine paths/tokens; `agentsNotice` is only the template notice; `readmeMd` stack/scripts/Playwright browser note and optional GitHub link; `configureDocs` writes all six files exactly and only the selected optional docs (always AGENTS/README) |
| `frameworks.test.ts` | framework registry/labels; scaffold commands for Vite (`create-vite@9.2.1 ... --template react-ts`) and Next (`create-next-app@16.3.6` flags); scripts; removed dependency patterns; `components.json` options; Tailwind dev dependencies; `configureTailwind`; `configureStarter` cleanup/starter files and Vite alias preservation |
| `generators.test.ts` | each `configure*` against temp dirs: Biome + tooling cleanup and `formatProject`, changelog, CI, env example, editorconfig, gitignore merge/idempotency, executable Husky hooks + commitlint config, OpenCode, testing, Playwright per framework, shadcn/registry aliases, theme add + cleanup + alias restore, workspace excludes/fallback, `patchPackageJson` metadata/scripts/license/removals/preservation, `configureHuskyPrepare`, dependency lists, `writeProjectLicense` per license and deletion for `none`, six docs files |
| `install.test.ts` | `installDependencies` with mocked `exec`: `install --no-frozen-lockfile` → optional `add` runtime (`clsx`, `tailwind-merge` only with shadcn) → `add -D` base tools + framework Tailwind deps (+ `tw-animate-css` only with theme), `cwd`/`verbose`, bare package names without version suffixes or duplicates, empty runtime add skipped |
| `package-metadata.test.ts` | repo `package.json`: name `@raulmoracode/create`, version equals runtime `VERSION`, single `raulmoracode-create` bin at `./dist/index.js`, `main`/`exports`, shipped files `dist`, `README.md`, `LICENSE`, `engines` node `>=24`, `packageManager` `pnpm@12.6.0`, MIT license and scripts (`build: tsdown`, `typecheck: tsc --noEmit`), no runtime dependencies, exact devDependency pins (`tsdown`, `@clack/prompts`, `mri`, `picocolors`, `tinyexec`), public npmjs publish config |
| `build-config.test.ts` | `tsdown.config.ts`: single `src/index.ts` entry, ESM/node/node24, `dist`, clean, no dts, minified, `.js` extension (`fixedExtension: false`), `onlyBundle: false`; `package.json` build/typecheck scripts and exact `tsdown` devDependency with no runtime dependencies |
| `args.test.ts` | `parseArgs` defaults/flags/combined/agent flags (`--yes`/`-y`, `--no-open`, `--framework`, `--name`, `--github`, `--extras`, `--base-docs`, `--license`, `--holder`)/unknown and positional arguments ignored; `VERSION` matches `package.json` and is not hardcoded in source; help text documents interactive and agent options; `printHelp` writes help to stdout |
| `options.test.ts` | pure agent flag parsers: framework, project name, optional GitHub URL, extras (none/empty/cascade/unknown), base docs (ids/file aliases/none/unknown), license aliases/invalid, holder trim/blank, `parseFlagInputs` mapping and `--yes` requirements (`--name`, `--holder` unless license `None`) |
| `prompts.test.ts` | Clack prompts with mocked `@clack/prompts`: framework options/English message/reject unknown; project name trim/validation; GitHub URL empty accepted and normalized/validated; six license choices with MIT default/reject unknown; holder prompt no default, placeholder `Your name`, blank rejected; extras options with nothing preselected and cascade notes; base-docs multiselect with all preselected, partial selection and none; both open confirmations with Yes default and English messages |
| `flow.test.ts` | full `run()` with mocked Clack/`exec`: task titles; both confirmations collected before any opening process then VS Code + OpenCode opened; local-only run has no remote/`ls-remote`/push and no homepage/repository; license `none` skips holder prompt and omits `LICENSE`/`license`/`author`; GitHub URL adds remote/push tasks and `homepage`/`repository`; opening failures warn in English and the run still succeeds; base-docs selection writes only selected optional files and always AGENTS/README; non-interactive `--yes` runs without prompts using flags/defaults, requires `--name`/`--holder`, allows `--license None`; `--no-open` skips open prompts; individual flags skip only their prompts |
| `recovery.test.ts` | `shouldRemoveProjectDir` decision table (all non-push tasks true, push false, null false); `run()` integration: mid-task failure removes the generated dir and exits 1; pre-task failure restores a reused empty dir and exits 1 |
| `error-handling.test.ts` | mocked `exec`: spawn errors for pnpm/git produce `ExecError`, non-zero exit carries code/stderr; `remoteHasDivergentCommits` for divergent/ancestor/missing remote/same commit cases; `PreflightError` message, name and cause; invalid GitHub URL rejected before execution; `REMOTE_CONFLICT_MESSAGE` asks to review without destructive push |
| `git.test.ts` | git arg builders (`init`, `branch -M main`, `remote add origin`, `add .`, `commit -m`, `push -u origin main` without force); real Git integration in temp dirs: init on `main`, remote add, initial commit message, push to a bare repo |
| `exec.test.ts` | real `exec` through tinyexec: stdout capture, non-zero rejection, stderr, missing binary `spawnError` with cause, signal termination message, `cwd`, args-array passing without interpolation; `resolveCommand` per platform; `formatCommand` |
| `filesystem.test.ts` | `readTextFileIfExists`: returns `null` for missing files, returns contents for existing files and rethrows errors other than `ENOENT` |
| `layer-invariants.test.ts` | static import scan over all `src/`: Clack only in `cli/`/`prompts/`, `node:fs` only in `utils/filesystem.ts`, `tinyexec` only in `utils/exec.ts` (and no direct `node:child_process` import), `config/` no I/O and never imports filesystem/exec, `git/` never imports Husky/Commitlint config |
| `license.test.ts` | exact license choices and `isLicenseChoice`; `licenseField` (null for `none`); `licenseDisplayName` (`UNLICENSED` → Proprietary, `none` → None); `licenseFileContent` null for `none`, distinct texts with family markers, holder/year copyright, LF single trailing newline, GPL warranty sections and header fill |
| `open-editors.test.ts` | pure helpers: VS Code args, POSIX shell quoting, AppleScript escaping, manual OpenCode command per platform; terminal candidates (macOS `osascript`, ordered Linux, Windows `wt`/`cmd`, unsupported `[]`); `openInVsCode` success/missing/generic warnings; `openInOpencode` success, fallback after failure, all-fail warning, unsupported-platform warning, verbose propagation |
| `ci-workflow.test.ts` | repo `.github/workflows/ci.yml`: step order across all jobs (including `typecheck`), `main` push + PR triggers, read-only permissions, Node 24 + pnpm cache, frozen-lockfile install, `e2e-vite` and `e2e-next` jobs with `E2E_FRAMEWORK`, no force push/history rewrite |
| `e2e-scheduled-workflow.test.ts` | `.github/workflows/e2e-scheduled.yml`: setup/E2E step order, weekly schedule + `workflow_dispatch` only, read-only permissions, `[vite, next]` matrix without fail-fast, Node 24 + pnpm cache, frozen install, E2E command with matrix `E2E_FRAMEWORK`, observe-only (no updates/pushes/secrets) |
| `publish-workflow.test.ts` | `.github/workflows/publish.yml`: full step order (including `typecheck`); `v*` tag trigger; stable/RC tag shape; tag == `package.json` and version unpublished; CHANGELOG section gate; tagged commit on `main` with `validate`/`e2e-vite`/`e2e-next` checks green; build + test before publish; shebang/runtime version verification; tarball content/checksum checks; `latest`/`next` dist-tags; post-publish `gitHead` check; clean-install smoke (`--version`, `--help`); job summary metadata and GitHub Release; no force push/history rewrite |
| `e2e.test.ts` | opt-in (`E2E_FRAMEWORK=vite` or `next`; skipped by plain `pnpm test`): full `run()` with mocked Clack and real `exec` except `git ls-remote` (empty) and `git remote add` rewritten to a local bare repo. Runs URL (all base files) and no-URL (selected base files, omitted docs/editorconfig absent) scenarios; verifies scaffold scripts/ranges (official pins preserved, no pinned base deps, no `engines`/`packageManager`), author/license/LICENSE, docs, components/aliases, hooks (executable), CI, workspace (minimumReleaseAge + excludes + registry scope, `react@`), theme CSS/cleanup, starter/error pages, `chore: initial project setup`, `.env.example`/`.opencode` tracking, `pnpm check`, `pnpm typecheck`, `vitest run`, `pnpm build`, Playwright list, and pushed bare remote (or no remote when URL empty) |

Mock pattern: `vi.mock("../src/utils/exec.js", ... importOriginal + override
execMock)`. Unit tests mock `exec`; E2E uses real `exec` except network/remote.
Do not reduce coverage to make the suite pass; update the corresponding test
when behavior changes.

## 8. Rules for agents (this repo)

1. Before changing anything, read `src/cli/run.ts` + the involved
   generator/framework/config + its test.
2. Respect the layer separation (§3). No Clack outside `cli/`/`prompts/`, no I/O
   outside `filesystem.ts`, no processes outside `exec.ts`, no Husky/Commitlint
   logic in `git/`.
3. External commands always as an args array (`["add", "pkg"]`), never
   interpolated strings.
4. This repo's own dependencies use exact versions in a single constant; verify
   Node 24 + pnpm 12.6 compatibility (`npm view <pkg> version/engines`) before
   changing. Do **not** reintroduce version-anchor behavior into generated
   projects: official generator pins are preserved, CLI-added packages use plain
   `pnpm add` ranges, and generated `package.json` has no `engines`/`packageManager`.
   Do not reintroduce a CLI-owned project manifest or template-ownership state.
5. Keep all CLI output and generated documentation in English.
6. After changing code: `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`
   (plus `pnpm typecheck` and the affected framework E2E via
   `E2E_FRAMEWORK=vite|next` if it touches scaffolding, since plain `pnpm test`
   skips it). Do not claim something passes if you did not run it.
7. Keep `README.md`, `AGENTS.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`,
   `SECURITY.md`, `CODE_OF_CONDUCT.md`, `docs/PROJECT_SPEC.md`,
   `docs/RELEASING.md` and `CHANGELOG.md` consistent with the code and the
   release policy; document notable user-facing changes under `## [Unreleased]`
   in `CHANGELOG.md`. When CLI flags change, update `helpText()` and the
   `raulmoracode-create` skill in the `raulmoracode-skills` catalog.
8. When done, report: what changed, files, validation performed, and remaining
   limitations.

## 9. Releases and publishing

`docs/RELEASING.md` is the authoritative policy. Summary:

- **SemVer is derived from the diff and the public contract**, not from the
  commit prefix: breaking contract changes bump MAJOR, backward-compatible
  capabilities bump MINOR, behavior fixes bump PATCH. In doubt, pick the higher
  version and justify it.
- **Cadence**: one planned release per coherent cut (weekly or per milestone);
  changes accumulate in `CHANGELOG.md` under `## [Unreleased]`. Hotfixes only for
  a visible, bounded regression in the latest line. Never publish two versions
  the same day unless it is a real hotfix.
- **Channels**: `latest` gets stable versions only; `next` gets pre-releases
  `X.Y.Z-rc.N`. A major release goes to `next` first as an RC, is validated by
  installing from npm, then goes stable on `latest`. A pre-release tag never
  updates `latest`.
- **Identity**: one version `X.Y.Z` in `package.json` (the single source;
  `VERSION` in `src/cli/args.ts` derives from it at runtime), annotated tag
  `vX.Y.Z` on `main`, section `## [X.Y.Z] - YYYY-MM-DD` in `CHANGELOG.md`, one
  artifact built once in CI. Never reuse a version, move a tag or overwrite a
  tarball.
- **Release PR**: branch `release/<issue>-X.Y.Z`, one PR titled
  `chore(release): X.Y.Z` with the version bump, the changelog move from
  `Unreleased` to `[X.Y.Z] - date` and doc version references. Merge to `main`,
  wait for green CI, then create and push the annotated tag (explicit
  authorization required; pushing the tag triggers `.github/workflows/publish.yml`).
- **Publish gates** (`.github/workflows/publish.yml`): semver tag shape
  `vX.Y.Z`/`vX.Y.Z-rc.N`; tag == `package.json` == compiled `--version`; version
  not already on npm; `## [<version>]` section in `CHANGELOG.md`; tagged commit
  is an ancestor of `main` with required checks (`validate`, `e2e-vite`,
  `e2e-next`) green; frozen install, typecheck, build, tests, dist/shebang check,
  tarball check and checksum; publish `--tag latest` or `next`; post-publish `gitHead`
  check, clean-install smoke (`--version`, `--help`), job summary metadata and
  GitHub Release from the changelog.
- **Rollback**: never `npm unpublish` and never reuse a version. Run
  `npm dist-tag add @raulmoracode/create@<previous> latest`, `npm deprecate` the
  bad version with a reason, and fix forward with a new version.
- `2.0.0` is the current stable release (the tight scaffolder pivot); `1.5.1`
  remains the last stable 1.x release for rollback.
