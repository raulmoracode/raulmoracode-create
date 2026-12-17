# AGENTS.md — `@raulmoracode/create` (CLI repo)

> Read this file before touching anything. It describes what this repo is, how its
> pieces connect, and the rules you must not break.
> Note: `src/config/agents.ts` (`agentsMd()`) is something ELSE: the template for the
> `AGENTS.md` generated **inside scaffolded projects**. Do not confuse them.

## 1. What this repo is

CLI published as `@raulmoracode/create` on npmjs (`https://registry.npmjs.org`).
It exposes a single binary: `raulmoracode-create` (`./dist/index.js`).

What it does: asks for framework (React+Vite / Next.js) → name → GitHub URL,
scaffolds with the official generator (`create-vite` / `create-next-app`), applies ~20
configuration steps, installs dependencies with pnpm, initializes Git on `main`, creates the
`chore: initial project setup` commit and pushes it (`push -u origin main`, never `--force`).

- Language: strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `module/moduleResolution: NodeNext` → internal imports carry the `.js` extension).
- Package manager: **pnpm 12.6.0** (`packageManager` in `package.json`). Engines: **Node >= 24** (`.nvmrc` = `24`).
- Minimal own stack: only `@clack/prompts` as a dependency; `biome`, `typescript`, `vitest`, `@types/node` as devDeps. **Do not add CLI dependencies without a real reason.**
- Versions are **always exact, no `^` or `~`**, both here and in generated projects.

## 2. Commands (use pnpm exclusively, never npm/yarn)

```bash
pnpm install
pnpm build      # tsc -p tsconfig.json → dist/ (preserves the src/index.ts shebang)
pnpm check      # biome check .     (format + lint + organize imports)
pnpm format     # biome format --write .
pnpm lint       # biome lint .
pnpm test       # vitest run        (node environment, tests/**/*.test.ts; E2E skipped by default)
```

Plain `pnpm test` runs the offline tests only; it skips the opt-in suites
(`tests/e2e.test.ts`, `tests/upgrade-e2e.test.ts`) unless `E2E_FRAMEWORK` is
`vite` or `next`. E2E per framework (requires Node 24 and network):

```bash
E2E_FRAMEWORK=vite pnpm test --run tests/e2e.test.ts tests/upgrade-e2e.test.ts
E2E_FRAMEWORK=next pnpm test --run tests/e2e.test.ts tests/upgrade-e2e.test.ts
```

A scheduled E2E (`.github/workflows/e2e-scheduled.yml`, Mondays 06:00 UTC + manual
`gh workflow run e2e-scheduled.yml`) runs both frameworks to catch breakage that
needs no commit here (transitive deps, `registry.raulmoracode.com`, GitHub/npm). It only
observes: it never updates pins or the lockfile. Failures notify by email; GitHub disables
scheduled workflows after 60 days without repo activity (re-enable them in the Actions tab).

## 3. Layered architecture (separation rule — DO NOT break it)

```text
src/
├── index.ts            # entry point, only shebang + run({verbose}) + catch
├── cli/                # orchestration and Clack output (run.ts, output.ts)
├── prompts/            # ALL user interaction lives here (Clack)
├── generators/         # steps that modify the generated project
├── frameworks/         # Vite vs Next differences (same ProjectFramework interface)
├── git/                # Git operations ONLY (arg builders + thin wrappers)
├── github/             # `gh` CLI wrappers ONLY (arg builders + thin wrappers)
├── doctor/             # PURE diagnostics: facts in, diagnostics out (`checks.ts`)
├── upgrade/            # pure contract modules (types, manifest, managed-files, notes, package-json,
│                       # plan, pr-body, report, version, template-snapshot, migrations/index)
│                       # + orchestration (state, preflight, apply, migrations/*) via utils/* only
├── config/             # PURE templates: functions returning strings, no I/O
└── utils/
    ├── exec.ts         # ONLY external-process execution path (spawn)
    ├── filesystem.ts   # ALL file I/O (read/write/mkdir/chmod/JSONC)
    └── validation.ts   # name, URL, framework, Node version validation
```

Rules:

- **Clack only in `cli/` and `prompts/`**. No other module imports `@clack/prompts`.
- **`config/` performs no I/O**: it only exports pure functions (`biomeConfig()`, `huskyPreCommit()`,
  `commitlintConfig()`, …). If a template needs data, pass it as a parameter.
- **`upgrade/` is framework agnostic and splits into pure CONTRACT modules and effectful
  ORCHESTRATION**: the contract (`manifest.ts`, `managed-files.ts`, `notes.ts`, `version.ts`,
  `package-json.ts`, `plan.ts`, `report.ts`, `pr-body.ts`, `template-snapshot.ts`,
  `migrations/index.ts`) only reads and writes strings and objects — no I/O, no processes, no
  Clack. The orchestration (`state.ts` reads the project, `preflight.ts` checks it, `apply.ts`
  writes it and spawns `pnpm`, `migrations/*` patch files) legitimately touches the disk and
  spawns processes, but **exclusively through `utils/filesystem.ts` and `utils/exec.ts`** — never
  `node:fs`/`child_process` directly, never Clack. `tests/layer-invariants.test.ts` pins the exact
  module split (`PURE_UPGRADE_MODULES` vs `EFFECTFUL_UPGRADE_MODULES`). `upgrade/` never imports
  `cli/` or `prompts/`; the reverse is fine.
- **`github/` wraps the `gh` CLI, `git/` wraps `git`**: neither one knows about the other
  (no `gh` call inside `git/`, no `git` call inside `github/`), and Husky/Commitlint logic stays
  out of both.
- **All file I/O goes through `utils/filesystem.ts`** (`writeTextFile` creates parents,
  `makeExecutable` = `chmod 0o755`, `parseJsonc` for tsconfigs with comments).
  Do not use `node:fs` directly in generators/frameworks/config.
- **All external processes go through `utils/exec.ts`** (`exec(cmd, args[], {cwd, verbose, env})`).
  Always an **args array, never string interpolation**. Do not use `child_process` directly.
  `exec` resolves `.cmd` on win32. `ExecError` carries `command/args/code/signal/stdout/stderr/spawnError`.
- **`git/` contains no Husky or Commitlint logic** (git only). Husky activation
  (`pnpm exec husky` after `git init`) is orchestrated from `cli/run.ts`, not from `git/`.
- **`github/` contains only `gh` wrappers** (arg builders + thin wrappers, exactly like
  `git/`): no Clack, no markdown generation, no business logic. It owns `GhAuthError`
  (defined there, not imported from `cli/run.ts`, so `github/` stays CLI-free) and always
  runs `gh` through `utils/exec.ts` with an args array.
- **Upgrade pull request bodies are generated purely from `UpgradeReport`**
  (`upgrade/pr-body.ts`: `upgradePrBody`/`upgradePrTitle`/`unifiedDiff`/`truncateForGithub`)
  and are therefore **in English** — the reader is a reviewer of a GitHub PR, not the CLI
  user. The CLI messages around the upgrade stay in Spanish. Never add I/O to
  `upgrade/pr-body.ts`.
- **CLI messages are in Spanish** (preflights, prompts, errors). Keep the language.

## 4. Execution flow (`src/cli/run.ts` — the orchestrator, read it first)

`run()` = `intro` → `preflightChecks` → 4 prompts (framework → tech preset multiselect → name → URL) → `checkDestination` + `checkRemoteAccess` →
Clack `tasks([...])` block (each task records its title in `failedStep` first) →
`showSummary` → `promptOpenInVscode` → `showFarewell`.
Any error → cleanup via `shouldRemoveProjectDir(failedStep)` (removes `./<name>` only when
everything in it was created by this run; never on push failure — the project is complete
locally — and restores a reused empty dir on pre-task failures) + actionable hint
(retry vs manual `git push`) → `log.error` + `process.exit(1)` (130 on SIGINT/SIGTERM).

**Preflights (in order):** Node >= 24 → `pnpm --version` (exists + major must equal
`REQUIRED_PNPM_MAJOR`, derived from `PNPM_VERSION` in `generators/configure-project.ts`, checked
with pure `satisfiesPnpmVersion()` on the same stdout, no second spawn) → `git --version` →
git identity (`user.name` + `user.email`). There is no token-based preflight:
generated projects contain no `.npmrc` and no private dependencies. User-facing
failures → `PreflightError`.

**Exact order inside `tasks` (do not change without reason):**

1. `Creating project`: `createProject` (delegates to the framework) → `configureSite` (always,
   writes `src/config/site.ts`) → `configureTailwind` (only if `selection.tailwind`) →
   `configureBranding` (always; removes the template's own `<title>`/favicon link and lets
   `siteHead()`/`nextSiteMetadata()` render the head from `src/config/site.ts`) →
   `configureShadcn` (only if `selection.shadcn`) → `applyRegistryTheme` (only if `selection.theme`; needs shadcn via the
   tech cascade; removes the CLI's `src/`-prefixed junk and restores aliases; must run before
   `patchPackageJson` because the theme overwrites `package.json`) → `configureTanStackQuery` (only if `selection.tanstack-query`) → `configureStarter?.()`
   (optional, always) → `configureBiome` (only if `selection.biome`) → `configureTesting`
   (only if `selection.testing`) → `configureVscode` (only if `selection.vscode`) →
   `configureNode` + `configureEditorconfig` (always) → **`configureGitHooks(selection)`**
   (only if `selection.husky`; `pre-commit` adapts: `pnpm check` line only with Biome,
   `pnpm test` only with testing) → `patchPackageJson(..., selection)` (drops
   `check/format/lint` scripts without Biome, `test` without testing, `prepare` and
   Husky/Commitlint devDeps without Husky) → `configureReadme(...)` (always, after the
   patch so the scripts table matches the final `package.json`) → `writeProjectLicense(...)`
   (always, current year from `run.ts`) → `configureChangelog(...)` (always) →
   `augmentGitignore` (always) → `configureOpencode` (always, writes `.opencode/opencode.json`) →
   `configureCi(...)` (always, `.github/workflows/ci.yml`) →
   `configureDependabot` (always, `.github/dependabot.yml`).
2. `Installing dependencies`: `installDependencies` (`pnpm install --no-frozen-lockfile` → `pnpm add <runtime>` →
   `pnpm add -D <dev>`) → `normalizePackageJson` (strips `^`/`~` pnpm may have written) →
   `formatProject` (only if `selection.biome`, it would fail without the binary: `pnpm exec biome check --write .`) →
   `refreshPnpmWorkspaceExcludes` → **`configureManifest(...)`** (always, last step: writes
   `raulmoracode.json` with the sha256 of the managed files **as they are on disk after
   Biome reformatted them**, so the manifest is part of the initial commit).
3. `Initializing Git`: `initRepository` (`git init` + `branch -M main`) → **`pnpm exec husky`**
   (sets `core.hooksPath=.husky/_`; must run AFTER init — the install-time `prepare`
   runs without `.git` and only warns `.git can't be found`).
4. `Configuring remote` → `addRemote`. `Creating initial commit` → `createCommit`
   (`git add .` + `commit -m "chore: initial project setup"` — immutable message, passes Commitlint).
5. `Pushing to GitHub`: `remoteHasDivergentCommits` → on divergence, error with
   `REMOTE_CONFLICT_MESSAGE` (never destructive push); otherwise, `push -u origin main`.

`checkDestination`: if the dir exists and is empty it is reused (via `removeEmptyDir`, which only
succeeds when empty); if it has content → error, **never delete user work**.

## 5. How the pieces connect (example: adding something to the generated project)

```text
prompt (prompts/*.ts, Clack + validation.ts)
  → run.ts calls it and gets an already-validated value
  → tech preset (prompts/tech.ts multiselect → config/tech.ts resolveTechSelection)
  → framework (frameworks/vite.ts|next.ts implements ProjectFramework)
  → generator (generators/configure-*.ts, gated by TechSelection in run.ts) requests strings from config/*.ts
  → writes via filesystem.ts / executes via exec.ts
```

- **Tech selection**: option metadata + `TechSelection` + `resolveTechSelection()`
  live in `src/config/tech.ts` (pure). `runtimeDependencies()`, `devDependencies()`, `patchPackageJson()`,
  `installDependencies()`, `pinnedPackages()` take an optional `selection` (defaults to
  `FULL_TECH_SELECTION`, so existing callers/tests are unaffected). Empty `pnpm add` calls are
  skipped (a bare `add` with no packages fails). `huskyPreCommit(selection)` adapts the hook
  lines the same way.

- **`src/config/site.ts` is the single source of truth for the site identity** in generated
  projects (title, description, favicon, social preview image, author, X handle, locale,
  theme color). `favicon` and `socialImage` take **either** a full URL or a local path under
  `public/`; the CLI generates no image assets. Empty values are never rendered. A local
  `socialImage` must be resolved against `site.url` before it reaches the HTML, because
  social crawlers cannot resolve relative URLs. Both frameworks read it: the Vite `siteHead()` plugin injects the head tags
  through `transformIndexHtml`, and the Next `metadata` export is built from the same object.
  Never hardcode those values in `index.html`, `layout.tsx`, `vite.config.ts` or the README
  template: adding a value means adding it to `SiteValues` and to the two consumers, so the
  project never has to duplicate it.
- **Adding a new generated file**: create `src/config/<x>.ts` (pure function returning the
  exact content, ending in `\n`) + `src/generators/configure-<x>.ts`
  (uses `joinPath`/`writeTextFile` from `filesystem.ts`) + call it from `run.ts` in step 1
  + tests in `config.test.ts` and `generators.test.ts` (temporary directories),
  + managed-file/selection coverage in `tech-selection-files.test.ts`.
- **Next.js error pages** (`config/error-pages.ts`) are file conventions: never wire them
  manually. Name the error component `ErrorPage`, not `Error`, or Biome fails in the
  generated project with `noShadowRestrictedNames`. They must not depend on theme tokens.

- **The MIT `LICENSE`** is written by `writeProjectLicense(projectDir, year)` with
  `LICENSE_HOLDER` (the same author it writes to `package.json`) and the current year,
  passed in from `run.ts` so the template stays pure and the tests stay year-independent.
  `patchPackageJson` also sets `license: "MIT"`; the two must agree.
- **Adding a dependency to generated projects**: define the exact version as a constant in
  `generators/configure-project.ts` (`HUSKY_VERSION`, …), use it in `devDependencies()` (or
  `runtimeDependencies()`), and if it carries a lifecycle script (`prepare: husky`), ALSO add it
  in `patchPackageJson()` (otherwise the first `pnpm install` fails with exit 127 because the
  script exists but the binary is not installed yet). `pinnedPackages()` picks it up
  automatically for workspace excludes. Update `install.test.ts`,
  `frameworks.test.ts` and `package-metadata.test.ts`.
- **Vite/Next differences**: live in `frameworks/vite.ts|next.ts` behind the
  `ProjectFramework` interface (`types.ts`): `scripts()`, `pinnedDependencies/DevDependencies()`,
  `removedDependencyPatterns()`, `componentsJsonOptions()`, `configureTailwind/TanStackQuery/
  Branding/Starter`. `run.ts` never does `if framework === ...`; it calls the polymorphic method.
- **Git**: `git/*.ts` exposes pure constructors (`initArgs()`, `commitArgs()`, `pushArgs()`, …,
  testable without git) + wrappers (`initRepository`, `createCommit`, …). `run.ts` only uses the wrappers.

### 5.1 `raulmoracode.json`, managed templates and upgrade notes

Every generated project gets a `raulmoracode.json` manifest (written by
`configureManifest()`, the last step of the "Installing dependencies" task — **after**
`formatProject`, so the hashes describe the committed bytes — and therefore part of the initial
commit). It records `manifestVersion`, `cliVersion` (`VERSION` from `src/cli/args.ts`),
`framework`, `selection`, `projectName`, `githubUrl`, `files` (POSIX path → sha256 of the managed
file **as it is on disk**; missing files are skipped) and `dependencies` (`managedDependencyPins()`,
i.e. the exact versions the CLI pinned). `upgrade/` reads it to tell the user's edits from the
CLI's.

**Changing a managed template requires an `UpgradeNotes` entry.** `UPGRADE_NOTES`
(`src/upgrade/notes.ts`) is the only channel through which a generated project learns what a new
CLI version changes, and `tests/upgrade-notes.test.ts` enforces it with the stored snapshot
`src/upgrade/__snapshots__/templates.json` (rendered by the pure `template-snapshot.ts` for the
`full`, `core` and `none` selections × both frameworks, with sorted keys and no absolute paths or
timestamps). Whenever you touch a template in `src/config/*.ts`, a pin in
`generators/configure-project.ts`, the managed-file inventory (`upgrade/managed-files.ts`) or a
framework template, do:

1. `UPDATE_TEMPLATE_SNAPSHOT=1 pnpm test --run tests/upgrade-notes.test.ts` (regenerates the
   snapshot; without the env var the test fails and prints exactly which case/file/pin changed).
2. Add or update the `UpgradeNotes` entry for the version in `src/cli/args.ts`, listing every
   changed file in `changes[].files` (managed paths only — the snapshot's files plus the paths a
   migration declares in `handles`) with a non-empty `what` and `why`, and the changed pins in
   `what`/`why`.

**Dropping a managed file requires a removal migration.** When the CLI stops generating a file,
remove it from `upgrade/managed-files.ts` and register a migration in `upgrade/migrations/index.ts`
whose `version` is the release that drops it and whose `handles` declares the path; its `run()` can
be a no-op returning `{ touched: [], removed: [] }` (the useful part is `handles`). `buildUpgradePlan`
classifies a manifest path with no template as `removed` only when a selected migration declares it,
and `writeManagedFiles` then deletes the file on disk. `1.0.8` is the baseline that introduced the
manifest, so projects created before it have no upgrade history to replay.

### 5.2 `upgrade`: bringing a new CLI version to an existing project

`raulmoracode-create upgrade` (`src/cli/upgrade.ts`, dispatched from `args.ts`) runs inside a
generated project and always ends in a **ready-for-review** PR (`createPullRequest`, never
`--draft`). Flow:

1. `upgradePreflightChecks` (`upgrade/preflight.ts`, takes the `adopt` flag): Node 24 → pnpm 12
   (`REQUIRED_PNPM_MAJOR`) → git → inside a repo → **clean working tree** → `gh` auth → `origin` is a
   GitHub remote → `raulmoracode.json` exists and parses (without `--adopt` the error explains how to
   adopt a pre-manifest project). Any failure: Spanish message, `exit 1`, nothing written. With
   `--adopt` and no manifest the check returns `adopted` and the synthetic manifest is built in
   memory — never written during the preflight.
2. `readProjectState` (reads the project from disk, `upgrade/state.ts`) +
   `buildUpgradePlan` (pure, `upgrade/plan.ts`): compares three hashes per
   managed file — the template the CLI would render today, the hash in the manifest and the hash on
   disk — and classifies each file as `updated`, `overwritten` (the user edited it), `new`,
   `removed` (only when a migration handles it) or skipped `deleted-locally`. Pins are bumped to the
   CLI's exact version, flagging `hadLocalVersion`; a pin the CLI no longer owns becomes
   `keptDependencies`. Migrations come from `upgrade/migrations/index.ts` in ascending version order.
3. `confirmUpgrade` (`prompts/upgrade.ts`) after `showUpgradeSummary` warns about the files that will
   be overwritten. Declining writes nothing.
4. `prepareUpgradeBranch` → `applyUpgradeFiles` → `commitUpgrade` → push → `createPullRequest`, as
   four Clack tasks. `applyUpgradeFiles` writes the files (restoring the executable bit for
   `EXECUTABLE_MANAGED_FILES`), runs the migrations, patches only the managed `package.json` fields,
   merges `pnpm-workspace.yaml`, runs `pnpm install` + `normalizePackageJson` + Biome, then rewrites
   the manifest with the **post-format** on-disk hashes.
5. `commitUpgrade` makes two Conventional Commits: `chore: upgrade raulmoracode-create to <version>`
   (everything else) and `chore: overwrite locally modified files` (only the overwritten files), so
   the overwrite is reviewable on its own. `upgradePrBody(report)` builds the PR body from the report
   alone (`truncateForGithub` only ever trims the diff sections).

Rules that must not regress: the current branch is never touched, `git push` never uses `--force`,
nothing resets or cleans, and any failure while writing or committing reverts exactly the files the
run wrote (`revertAppliedFiles`, safe only because the preflight proved the tree was clean) and
deletes the half-created branch. A failure at push/PR time **keeps** the branch and the commits and
prints the exact retry commands.

#### Adoption (`--adopt`) — projects without a manifest

`--adopt` serves projects created before `1.0.8`, which have no `raulmoracode.json` and used to be a
dead end. With the flag and no manifest, `upgrade` synthesizes the manifest in memory
(`upgrade/adopt.ts`, pure `buildAdoptionManifest()`; never written during the preflight) and runs the
normal flow against it — summary, confirmation, branch, commits, PR:

- `manifestVersion: 1`, `cliVersion` `1.0.7` (`PRE_MANIFEST_CLI_VERSION`, the last release before the
  manifest; the oldest migration is `1.1.0`, so adoption always replays the full chain).
- `framework` from the `next`/`vite` dependencies or `next.config.*`/`vite.config.*`; a project that
  matches both or neither throws `AdoptionError` instead of guessing.
- `selection` from disk evidence only: `components.json` + `tailwindcss` (shadcn), `tw-animate-css`
  (theme), `@tanstack/react-query`, `zustand`, `react-hook-form` + `zod`, `biome.json` +
  `@biomejs/biome`, `vitest.config.ts` + `vitest`, `playwright.config.ts` + `@playwright/test`, both
  Husky hooks + `husky`, both `.vscode` files. The cascade is enforced, so the inferred selection
  never claims a managed file the project lacks.
- `files` hashes the current on-disk content of the managed paths that exist plus the retired
  `.github/pull_request_template.md`; `dependencies` records each managed pin at its installed
  version and omits absent ones; `projectName` comes from `package.json` (fallback: repository
  slug); `githubUrl` is normalized from `origin`.

`--adopt` with an existing manifest is ignored with a warning and the manifest is never overwritten.
`--check --adopt` runs the same preflights and plan, writes nothing, and exits 1 when changes are
pending / 0 when there is nothing to do. `create` ignores the flag, like `--check`. Because a first
adoption cannot distinguish local edits from CLI content, overwrite warnings do not fire on that run:
the summary warns, the PR body carries an "Adopted project" section, and the diff is the review
surface. Known limitations: non-managed creation artifacts such as `src/config/site.ts` are not
recreated, and the registry theme is not re-applied to `globals.css` (only the `tw-animate-css` pin is
aligned when detected). Rollback is adoption-aware: the synthetic manifest is untracked on the
original branch, so `revertAppliedFiles` restores the tracked paths and removes the manifest
separately instead of letting `git restore` abort on an unmatched pathspec. No managed template or
pin changes, so adoption needs no `UPGRADE_NOTES` entry.

`upgrade/` never imports Clack, and its I/O and processes go exclusively through
`utils/filesystem.ts` and `utils/exec.ts`: the contract modules (manifest, managed-files, notes,
version, package-json, plan, report, pr-body, template-snapshot, migrations/index) are pure, while
the orchestration (`state.ts` reads, `preflight.ts` checks, `apply.ts` writes and spawns,
`migrations/*` patch files) legitimately reads and writes the project and spawns git/pnpm — always
via the utils layer, never `node:fs`, `child_process` or Clack. `github/gh.ts` wraps `gh` (arg
builders + thin wrappers through `utils/exec.ts`), `git/upgrade.ts` wraps git.
`runUpgrade({ verbose, deps })` takes `gh` and the default-branch detector as injectable
dependencies so the E2E can run against a local bare remote. PR bodies are English; CLI messages
are Spanish.

### 5.3 `doctor`: diagnosing an existing project

`raulmoracode-create doctor` (`src/cli/doctor.ts`) is read-only: it gathers facts from the current
project (Node/pnpm/git versions, whether it is a repository, `package.json`, `raulmoracode.json`, the
content of every path recorded in the manifest) and prints one diagnostic per check, exiting 1 when any
of them is an `error` (warnings do not fail). The pure side is `src/doctor/checks.ts`
(`diagnoseProject(facts)`), so every rule is testable without a disk; the CLI collects the facts only
through `utils/filesystem.ts` and `utils/exec.ts` and prints with Clack (`intro`/`log`/`outro`). It
covers the preflight checks plus the manifest-specific ones the CLI never surfaced: missing or
unreadable `raulmoracode.json` (with the `--adopt` hint), version drift in both directions, managed
files missing or edited since the CLI wrote them, managed pins missing or drifted, and managed scripts
missing. It never writes, never prompts and never needs the network.

## 6. Subtle verified details (do not "simplify" them)

- `create-vite@8.3.1` **does not exist**: scaffold with `create-vite@9.2.1` (the line that generates Vite 8)
  then pin `vite@8.3.1`. `create-next-app@16.3.6` with flags `--ts --app --src-dir
  --import-alias "@/*" --biome --use-pnpm --disable-git --yes` (no `--tailwind`: Tailwind is
  pinned by the scaffolder).
- pnpm major gate: the preflight derives `REQUIRED_PNPM_MAJOR` from `PNPM_VERSION`, so bumping
  `PNPM_VERSION` moves the requirement automatically. The `README.md` Requirements line hardcodes
  `pnpm@12.6.0` in its fix command: update it in the same change.
- Husky 9.1.7: hooks in `.husky/pre-commit` (`pnpm check` + `pnpm test`) and
  `.husky/commit-msg` (`pnpm exec commitlint --edit "$1"`), `prepare: husky` in scripts,
  `commitlint.config.ts` = `{ extends: ["@commitlint/config-conventional"] }`.
  The `husky` binary creates `.husky/_/` and sets `core.hooksPath` (hence the init→husky order matters).
- `pnpm-workspace.yaml` (`minimumReleaseAge: 10080`) is written **after** installing
  (before that, pnpm would reject recent versions); `refreshPnpmWorkspaceExcludes` merges
  `pinnedPackages()` + the whole lockfile via `pnpm list --json` (`collectLockedPackages`) with
  fallback to pins on failure, preserving existing entries (`mergePnpmWorkspaceYaml`).
  With shadcn it also excludes the `@raulmoracode/*` scope (pure `registryScopeExcludes()`,
  pnpm pattern syntax) so `shadcn add @raulmoracode/<component>` can install freshly
  published scope packages despite the maturity gate.
- Biome 2.5.14: `organizeImports` lives in `assist.actions.source` (not top-level); `dist`, `.next`,
  `playwright-report` and `test-results` are ignored; `noSvgWithoutTitle`/`noAmbiguousAnchorText` are
  `off` (templates ship demo assets that trigger them).
- `components.json` must be the **full** shadcn 4.x configuration (`$schema`, `style
  new-york`, `rsc`, `tsx`, `tailwind`, `aliases`, `registries: {"@raulmoracode":
  "https://registry.raulmoracode.com/r/{name}.json"}`); the minimum with only `registries` is
  rejected. `cn()` requires `clsx` + `tailwind-merge`.
- Theme (`@raulmoracode/theme`, optional preset, requires shadcn): `REGISTRY_THEME_SPEC`
  carries no version pin (registry item, not an npm package), applied via
  `pnpm dlx shadcn@4.21.0 add @raulmoracode/theme --yes --overwrite` (`SHADCN_VERSION`
  is the pinned shadcn CLI tool version in `config/components.ts`); the preset pins
  `tw-animate-css@1.4.0` (`TW_ANIMATE_CSS_VERSION` in `generators/configure-project.ts`,
  only with `theme`).
- shadcn on Vite needs the `@/*` alias in **three** places: `vite.config.ts` (via
  `fileURLToPath`), `tsconfig.app.json` and the root `tsconfig.json` (the shadcn CLI only reads the
  root one; without it, a literal `@/` folder is created). Tsconfigs are parsed as JSONC.
  `configureShadcn` additionally writes the registry aliases (`@components/*`, `@lib/*`,
  `@hooks/*` → `src/...`, merged via pure `withRegistryAliases()`, never overwriting existing
  paths) because registry file targets use those prefixes; Vite's `ensurePathAlias` merges for
  the same reason (it runs after shadcn in `run.ts`).
- Testing: `vitest.config.ts` (`environment: jsdom`) + `src/test/smoke.test.tsx` (Testing
  Library). Requires `jsdom`. Note: the generated `test` script is `vitest` (watch); E2E
  verifies with `vitest run` / `CI=true` so it does not hang.

## 7. Tests

| File | What it covers |
|---|---|
| `validation.test.ts` | names, GitHub URLs, `isFramework`, `satisfiesNodeVersion`, `satisfiesPnpmVersion` |
| `preflight.test.ts` | `run()` with mocked Clack/`exec`: pnpm major mismatch / unparsable output → actionable `PreflightError` + exit 1; pnpm 12.x proceeds (single `pnpm --version`) |
| `config.test.ts` | each pure template (exact content + trailing `\n` + no tokens/machine paths), the `.gitignore` merge (appends the `.opencode/` negations last and stays idempotent) |
| `agents-md-matrix.test.ts` | the generated `AGENTS.md` (`agentsMd()`): pinned exact content (single trailing `\n`, LF-only, no tokens/credentials/machine paths; documents scripts and conventions; delegates the behavioral guidance to the skills catalog, without a Git section or an empty command fence) + byte-identical in the managed tree for every snapshot selection × framework, with framework-specific guides (Vite vs Next), plus the tree pruning against the paths that exist on disk |
| `readme-matrix.test.ts` | README for every snapshot selection × framework (`readmeMd()`): titles/credits the generator, Node/pnpm pinned, scripts table matches the real `projectScripts` in canonical order, tech-stack rows mirror the selection, shadcn/Husky sections only when those techs are selected, project-structure tree lists the tooling of the selection, site identity per framework, no machine paths |
| `site-config.test.ts` | `src/config/site.ts` contract + its two consumers: `describeStack()`/`siteValues()`/`siteConfigTs()` (exact rendering, JSON escaping, trailing `\n`), the Vite `siteHead()` plugin (plugin name/order, `absolute()` resolution of local images against `site.url`, optional values spread away, wired into `vite.config.ts`) and Next `metadata` (conditional `metadataBase`, empty fields spread away, OG/Twitter cards), no machine paths |
| `frameworks.test.ts` | registration, exact pins, scripts, removal patterns, `patch/normalize` against temp `package.json` |
| `generators.test.ts` | each `configure*` against temp dirs (+ executable bit except win32), `configureManifest` (identity, pins, sha256 taken from disk, missing files skipped, hooks untouched) |
| `install.test.ts` | `installDependencies` with mocked `exec`: `install`→`add`→`add -D` order, `cwd`, PostCSS variant on Next |
| `tech-selection-files.test.ts` | selection-gated pins and managed files: exact runtime/dev pins per tech id (zustand; forms → react-hook-form + zod; `tw-animate-css` only with theme; `@playwright/test` only with playwright), they surface through `managedDependencyPins()`/`pinnedPackages()`, `playwright.config.ts` + the e2e script only with playwright, dependabot and the OpenCode config (`.opencode/opencode.json`) unconditional, theme/zustand/forms write no files and never manage `src/` application code |
| `package-metadata.test.ts` | own metadata + `prepare: husky` and exact pins of generated projects |
| `args.test.ts` | `parseArgs` (defaults, each flag, combined, unknown ignored, `-v` ≠ `--version`), `VERSION` pinned to `package.json`, help text contents, `printHelp` stdout |
| `prompts.test.ts` | Clack prompts with mocked `@clack/prompts`: `promptAuthor()` (returns the typed name with the default URL, trims it, falls back to the default author on empty/blank/undefined) and `promptLicense()` (returns the selection, rejects unknown licenses with the Spanish message) |
| `recovery.test.ts` | `shouldRemoveProjectDir` decision table + full `run()` integration (mocked Clack/`exec`, temp dirs, Node 24 only): mid-task failure removes the dir + exit 1; pre-task failure restores a reused empty dir + exit 1 |
| `git.test.ts` | git arg builders (init, `branch -M main`, `remote add`, `add .`, `commit`, push without force) + real Git in temp dirs: init on `main`, remote, initial commit, push to a bare repo |
| `exec.test.ts` | real `exec`: stdout, non-zero exit, stderr, missing binary (`spawnError`), `cwd`, args-as-array without interpolation; per-platform `resolveCommand`; `formatCommand` |
| `error-handling.test.ts` | mocked `exec` (`importOriginal` + override): missing pnpm/git, non-zero exits, `remoteHasDivergentCommits` (diverge / ancestor / no branch / same), `PreflightError`, invalid URLs, `REMOTE_CONFLICT_MESSAGE` |
| `layer-invariants.test.ts` | static import scan over all of `src/` enforcing §3: Clack only in `cli/`/`prompts/`, file I/O only through `utils/filesystem.ts` (sole `node:fs` importer), processes only through `utils/exec.ts` (sole `child_process` importer), `config/` performs no I/O, `git/`/`github/` never import each other, no Husky/Commitlint in `git/`, `upgrade/` split into pure contract vs effectful orchestration (no Clack, no `cli/`/`prompts/` imports) |
| `doctor.test.ts` | `diagnoseProject()` for every level (Node, pnpm, git, `package.json`, manifest absent/unreadable, version drift in both directions, missing and modified managed files, missing/drifted pins, missing scripts) + `runDoctor()` with mocked `exec`/Clack in a temp project (healthy → exit 0; missing manifest → exit 1 with the `--adopt` hint) |
| `upgrade-pr-body.test.ts` | `upgradePrBody` (empty plan, all statuses, notes with/without `action`, unmatched overwritten file, CRLF, pipe escaping), `unifiedDiff`/`diffLineCounts`/`diffCounts` on small inputs and caps, `truncateForGithub` (summary/⚠️/tables/action items survive, diffs trimmed, under the limit, idempotent) |
| `github.test.ts` | `gh` arg builders (never `--draft`), `requireGhAuth` (`GhAuthError`, `gh auth login`), `findOpenPullRequest` with mocked `exec` (JSON, empty, garbage, no url, non-zero exit → `null`), `createPullRequest` (`--body-file`, temp file written and removed, URL extraction), `repoDefaultBranch` |
| `upgrade-contract.test.ts` | manifest contract (hash/serialize/parse), `managedFiles()`, `managedPackageJson()`, `managedDependencyPins()`, `notesBetween()` |
| `upgrade-notes.test.ts` | rendered managed-template snapshot vs `src/upgrade/__snapshots__/templates.json` (deterministic, sorted keys, no absolute paths; drift fails and prints the changed cases/files/pins; `UPDATE_TEMPLATE_SNAPSHOT=1` regenerates), `UPGRADE_NOTES` shape (non-empty version/summary/changes with non-empty `what`/`why`, every note file exists in the snapshot or in a migration's `handles`), 1.0.9 and 1.2.0 release notes present |
| `e2e-scheduled-workflow.test.ts` | `.github/workflows/e2e-scheduled.yml`: schedule + `workflow_dispatch`, read-only permissions, `[vite, next]` matrix, Node 24, frozen-lockfile install, E2E command with `E2E_FRAMEWORK` from the matrix, observe-only |
| `ci-workflow.test.ts` | `.github/workflows/ci.yml`: `main` pushes + PRs, read-only permissions, Node 24 + pnpm store cache, frozen-lockfile install, every validation step in order across all jobs, one E2E job per framework, never `--force`/history rewriting |
| `publish-workflow.test.ts` | `.github/workflows/publish.yml`: `v*` tags only, semver/RC tag shape, tag / `package.json` / runtime-version agreement, unpublished version, changelog section, tag on `main` with green required checks, build + test before publish, dist/tarball/checksum verification, `latest`/`next` dist-tag, `gitHead` check, clean-install smoke, job summary and GitHub Release, never `--force`/history rewriting |
| `upgrade-plan.test.ts` | pure `buildUpgradePlan`/`classifyManagedFiles`/`classifyDependencies` (updated/overwritten/new/removed/deleted-locally, `hadLocalVersion`, `keptDependencies`), migration selection in ascending (from, to] order + deleted paths, a dropped file only classified as `removed` when a migration handles it (the 1.3.0 `.github/pull_request_template.md` removal), `package.json` patch (keeps user fields, exact pins, never author/license), preflight helpers (GitHub remotes, default branch from the `gh` payload) |
| `upgrade-engine.test.ts` | `runUpgrade()` with mocked Clack/`exec`/gh: exact command order (fetch → switch → commits → push), never `--force`/`reset`/`clean`/draft, overwritten files split into a dedicated second commit, deletes a managed file a migration declares as removed, no writes on preflight failure or declined confirmation, rollback (files + branch) on install/step failure, push failure keeps the branch and prints retry commands, `writeProjectManifest` mirrors `collectManagedFileHashes` and skips absent / migration-removed files |
| `upgrade-migrations.test.ts` | the write-once migrations (`.gitignore` entries, `src/config/site.ts` fields, `README.md` structure): what each merges, idempotency (a second run writes nothing), absent and user-reshaped files left untouched, registry selection per version range, the `remove-pull-request-template` removal migration declaring its path and deleting nothing itself |
| `upgrade-e2e.test.ts` | opt-in: real `run()` (mocked Clack) creates the project against a local bare remote, then a real `runUpgrade()` (with `VERSION` mocked to `1.3.0` so the removal migration is exercised) rewinds the manifest (the `.opencode/opencode.json` hash written at creation included), overwrites a locally edited managed file, deletes the `.github/pull_request_template.md` the project still has (absent from the branch manifest and from the branch), creates `chore/raulmoracode-update-<version>`, commits twice (`chore: upgrade …` + `chore: overwrite locally modified files` carrying only that file), pushes it and produces the PR body; no `.new` file is left behind and a second run is a no-op |
| `e2e.test.ts` | opt-in via `E2E_FRAMEWORK=vite` or `next` (skipped by plain `pnpm test`): full `run()` with mocked Clack and real `exec` (except `ls-remote` and remote rewrite to local bare): pins, files (incl. `.opencode/opencode.json` committed and never ignored; no `.github/pull_request_template.md`, neither on disk nor in the manifest), `node_modules`, workspace, branding/starter per framework, `AGENTS.md` with the `## Skills` catalog section and no `## Pull requests`, `pnpm check` + `vitest run` + `build`, initial commit and push |

Mock pattern: `vi.mock("../src/utils/exec.js", ... importOriginal + override execMock)`.
Unit = mocked `exec`; E2E = real `exec` except network/remote. Do not reduce coverage to make
the suite pass; if you change behavior, update the corresponding test.

## 8. Rules for agents (this repo)

1. Before changing anything, read `run.ts` + the involved generator/framework/config + its test.
2. Respect the layer separation (§3). No Clack outside `cli/prompts`, no I/O outside
   `filesystem.ts`, no processes outside `exec.ts`, no Husky/Commitlint logic in `git/`.
3. External commands always as an args array (`["add", "pkg@1.2.3"]`), never interpolated.
4. Exact versions in a single constant; verify Node 24 + pnpm 12.6 compatibility
   (`npm view <pkg> version/engines`) before pinning.
5. After changing code: `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build` (plus the affected
   framework's E2E via `E2E_FRAMEWORK=vite|next` if it touches scaffolding, since plain
   `pnpm test` skips it). Do not claim something passes if you did not run it.
6. When done, report: what changed, files, validation performed, and remaining limitations.

## 9. Releases and publishing

`docs/RELEASING.md` is the authoritative policy. Summary:

- **SemVer is derived from the diff and the public contract**, not from the commit
  prefix: breaking contract changes bump MAJOR, backward-compatible capabilities bump
  MINOR, behavior fixes bump PATCH. In doubt, pick the higher version and justify it.
- **Cadence**: one planned release per coherent cut (weekly or per milestone); changes
  accumulate in `CHANGELOG.md` under `## [Unreleased]`. Hotfixes only for a visible,
  bounded regression in the latest line. Never publish two versions the same day unless
  it is a real hotfix.
- **Channels**: `latest` gets stable versions only; `next` gets pre-releases
  `X.Y.Z-rc.N`. A major release goes to `next` first as an RC, is validated by
  installing from npm, then goes stable on `latest`. A pre-release tag never updates
  `latest`.
- **Identity**: one version `X.Y.Z` in `package.json` (the single source; `VERSION` in
  `src/cli/args.ts` derives from it at runtime), annotated tag `vX.Y.Z` on `main`,
  section `## [X.Y.Z] - YYYY-MM-DD` in `CHANGELOG.md`, one artifact built once in CI.
  Never reuse a version, move a tag or overwrite a tarball.
- **Release PR**: branch `release/<issue>-X.Y.Z`, one PR titled
  `chore(release): X.Y.Z` with the version bump, the changelog move from `Unreleased`
  to `[X.Y.Z] - date` and doc version references. Merge to `main`, wait for green CI,
  then create and push the annotated tag (explicit authorization required; pushing the
  tag triggers `.github/workflows/publish.yml`).
- **Publish gates** (`.github/workflows/publish.yml`): semver tag shape
  `vX.Y.Z`/`vX.Y.Z-rc.N`; tag == `package.json` == compiled `--version`; version not
  already on npm; `## [<version>]` section in `CHANGELOG.md`; tagged commit is an
  ancestor of `main` with required checks (`validate`, `e2e-vite`, `e2e-next`) green;
  frozen install, build, tests, dist/shebang check, tarball check and checksum; publish
  `--tag latest` or `next`; post-publish `gitHead` check, clean-install smoke
  (`--version`, `--help`), job summary metadata and GitHub Release from the changelog.
- **Rollback**: never `npm unpublish` and never reuse a version. Run
  `npm dist-tag add @raulmoracode/create@<previous> latest`, `npm deprecate` the bad
  version with a reason, and fix forward with a new version.
- `1.5.1` is frozen as the last stable 1.x; the next release is `2.0.0` for the tight
  scaffolder pivot.

