# `@raulmoracode/create` project specification (v2)

Complete reference for the scaffolder: identity, layered architecture, every source module, execution behavior, what it generates in projects, tests, repository workflows and verified design decisions.

---

## 1. Identity and distribution

| Field | Value |
|---|---|
| Repository | `raulmoracode/raulmoracode-create` (`github.com/raulmoracode/raulmoracode-create`) |
| npm package | `@raulmoracode/create` |
| Version in `package.json` | `2.0.0` |
| Global command (only one) | `raulmoracode-create` |
| Compiled entry point | `./dist/index.js` (with `#!/usr/bin/env node` shebang) |
| Publish registry | `https://registry.npmjs.org/` (npmjs) |
| Global install | `npm install -g @raulmoracode/create` |
| License | MIT (`LICENSE`) |
| Command scope | Creation-only scaffolder (interactive or flag-driven) |
| User-facing language | English permanently (CLI messages, prompts, help, generated docs) |

`package.json` exposes **exactly** `{ "bin": { "raulmoracode-create": "./dist/index.js" } }`. The CLI has no subcommands; positional arguments and unknown flags are ignored (`parseArgs` recognizes `--help`/`-h`, `--version`/`-V`, `--verbose`, `--yes`/`-y`, `--no-open`, `--framework`, `--name`, `--github`, `--extras`, `--base-docs`, `--license` and `--holder`).

---

## 2. Tool's own stack

| Dependency | Version (exact, no `^` or `~`) | Use |
|---|---|---|
| `@clack/prompts` | `1.8.1` | All CLI interaction (bundled into `dist/index.js`) |
| `mri` | `1.2.0` | CLI flag parsing in `src/cli/args.ts` (bundled) |
| `picocolors` | `1.1.1` | Terminal color highlights in CLI output/help (bundled) |
| `tinyexec` | `1.5.1` | External command execution in `src/utils/exec.ts` (bundled) |
| `@biomejs/biome` (dev) | `2.5.14` | Own repo `check`, `format`, `lint` |
| `@types/node` (dev) | `24.19.0` | Node types |
| `tsdown` (dev) | `0.23.10` | Build bundler (Rolldown) → single `dist/index.js` |
| `typescript` (dev) | `7.0.2` | Type checking (`tsc --noEmit`) |
| `vitest` (dev) | `5.0.2` | Test suite (`vitest run`) |

- Language: strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `module`/`moduleResolution` `NodeNext`, internal imports carry `.js`).
- Package manager: pnpm (`packageManager: pnpm@12.6.0`); engines: Node `>=24`; `.nvmrc` = `24`.
- Root scripts: `build` (`tsdown`), `typecheck` (`tsc --noEmit`), `check` (`biome check .`), `format` (`biome format --write .`), `lint` (`biome lint .`), `test` (`vitest run`), `prepublishOnly` (`pnpm build`).
- Root config files: `package.json`, `tsconfig.json`, `tsdown.config.ts`, `vitest.config.ts` (node environment, `tests/**/*.test.ts`), `biome.json` (local schema, 2-space formatter, assist organize imports, linter), `.nvmrc` (24), `.editorconfig`, `.gitignore`, `.opencode/opencode.json`.
- Root dependencies are exact pins in `devDependencies`; the published package has no `dependencies` because tsdown bundles the four CLI libraries. Generated projects are **not** pinned by the CLI (see §17).

---

## 3. Directory structure

```text
.
├── src/
│   ├── index.ts                    # entry point: shebang + parseArgs/help/version + run({verbose}) + catch
│   ├── cli/
│   │   ├── args.ts                 # VERSION (from package.json), parseArgs (mri), helpText, printHelp
│   │   ├── options.ts              # pure agent flag parsers + parseFlagInputs validation
│   │   ├── output.ts               # Clack output helpers and summary
│   │   └── run.ts                  # orchestrator: preflights, prompts/flags, tasks, openings, error cleanup
│   ├── prompts/
│   │   ├── base-docs.ts            # optional base files multiselect
│   │   ├── cancel.ts               # cancellation guard (Operation cancelled., exit 0)
│   │   ├── extras.ts               # extras multiselect (shadcn, registry, theme)
│   │   ├── framework.ts            # React + Vite / Next.js select
│   │   ├── github.ts               # optional GitHub repository URL
│   │   ├── license.ts              # license select + license holder text prompt
│   │   ├── open.ts                 # open-in-VS-Code / open-in-OpenCode confirms
│   │   └── project.ts              # project name text prompt
│   ├── frameworks/
│   │   ├── types.ts                # PackageJson and ProjectFramework interfaces
│   │   ├── index.ts                # frameworks record and getFramework()
│   │   ├── vite.ts                 # create-vite scaffold, Vite scripts, Tailwind, starter, aliases
│   │   └── next.ts                 # create-next-app scaffold, Next scripts, Tailwind, starter, error pages
│   ├── generators/
│   │   ├── create-project.ts       # delegates scaffolding to the framework
│   │   ├── configure-biome.ts      # biome.json, ESLint/Oxlint cleanup, formatProject
│   │   ├── configure-changelog.ts  # CHANGELOG.md
│   │   ├── configure-ci.ts         # .github/workflows/ci.yml
│   │   ├── configure-docs.ts       # six generated English documentation files
│   │   ├── configure-env.ts        # .env.example, .editorconfig, .gitignore merge
│   │   ├── configure-git-hooks.ts  # .husky hooks (executable) + commitlint.config.ts
│   │   ├── configure-open-editors.ts # best-effort VS Code and terminal/OpenCode opening
│   │   ├── configure-opencode.ts   # .opencode/opencode.json
│   │   ├── configure-playwright.ts # playwright.config.ts + e2e/smoke.e2e.ts
│   │   ├── configure-project.ts    # package.json patch, dependencies/install, Husky prepare, LICENSE
│   │   ├── configure-shadcn.ts     # components.json, cn(), registry tsconfig aliases
│   │   ├── configure-testing.ts    # vitest.config.ts + src/test/smoke.test.tsx
│   │   ├── configure-theme.ts      # shadcn registry theme apply + cleanup + alias restore
│   │   └── configure-workspace.ts  # pnpm-workspace.yaml with release age and excludes
│   ├── git/
│   │   ├── commit.ts               # INITIAL_COMMIT_MESSAGE, add/commit arg builders + wrapper
│   │   ├── init.ts                 # init/branch -M main arg builders + wrapper
│   │   ├── push.ts                 # push/fetch/rev-parse/merge-base builders, divergence check, push
│   │   └── remote.ts               # remote add/ls-remote builders + wrappers
│   ├── config/
│   │   ├── base-docs.ts            # optional base files options, defaults and helpers
│   │   ├── biome.ts                # biome.json template
│   │   ├── changelog.ts            # CHANGELOG.md template
│   │   ├── ci.ts                   # CI workflow template and job name
│   │   ├── commitlint.ts           # commitlint.config.ts template
│   │   ├── components.ts           # components.json, cn(), registry constants/aliases/scope
│   │   ├── docs.ts                 # AGENTS/SECURITY/CODE_OF_CONDUCT/CONTRIBUTING/ARCHITECTURE/README templates
│   │   ├── editorconfig.ts         # .editorconfig template
│   │   ├── env-example.ts          # framework-specific .env.example template
│   │   ├── error-pages.ts          # Next.js error.tsx and not-found.tsx templates
│   │   ├── extras.ts               # extra options, selection type, cascade resolver, labels
│   │   ├── gitignore.ts            # required gitignore entries + merge helper
│   │   ├── husky.ts                # pre-commit and commit-msg hook templates
│   │   ├── license.ts              # license choices, display names, canonical license texts
│   │   ├── open-editors.ts         # VS Code/terminal argv builders, quoting, platform candidates
│   │   ├── opencode.ts             # .opencode/opencode.json template
│   │   ├── playwright.ts           # Playwright config and smoke spec templates
│   │   ├── tailwind.ts             # Tailwind CSS, Vite config and Next PostCSS templates
│   │   ├── testing.ts              # Vitest config and smoke test templates
│   │   └── workspace.ts            # pnpm workspace render/merge + locked package collector
│   └── utils/
│       ├── exec.ts                 # only process-execution path (tinyexec, args array, ExecError)
│       ├── filesystem.ts           # only file I/O path (read/write/mkdir/chmod/rm/JSONC)
│       └── validation.ts           # name, GitHub URL, framework, holder, Node version validation
├── tests/                          # 25 Vitest suites (offline plus opt-in E2E)
├── docs/
│   ├── PROJECT_SPEC.md             # this document
│   └── RELEASING.md                # authoritative release policy
├── .github/workflows/
│   ├── ci.yml                      # main/PR validation + one E2E job per framework
│   ├── e2e-scheduled.yml           # weekly + manual observe-only E2E matrix
│   └── publish.yml                 # npm + GitHub Release on v* tags
├── .opencode/
│   └── opencode.json               # skills catalog configuration
├── package.json, tsconfig.json, tsdown.config.ts, vitest.config.ts, biome.json
├── .editorconfig, .nvmrc (24), .gitignore
├── README.md, AGENTS.md, ARCHITECTURE.md, CONTRIBUTING.md,
│   SECURITY.md, CODE_OF_CONDUCT.md, CHANGELOG.md, LICENSE
└── dist/                           # compiled output (generated, not versioned)
```

### Layer separation (enforced by `tests/layer-invariants.test.ts`)

- Clack (`@clack/prompts`) lives only in `src/cli/` and `src/prompts/`.
- `src/config/` is pure: it performs no I/O, imports no `node:fs`/`node:child_process`/`tinyexec`, and never imports `utils/filesystem.ts` or `utils/exec.ts`. Template functions return strings ending in one `\n` with LF line endings.
- `src/generators/` modifies the project using only `utils/filesystem.ts` and `utils/exec.ts`.
- `src/frameworks/` encapsulates every Vite/Next difference behind `ProjectFramework`; the orchestrator never branches on the framework to choose framework behavior.
- `src/git/` only wraps Git (pure arg builders + wrappers) and contains no Husky/Commitlint logic. Husky activation (`pnpm exec husky`) is orchestrated in `src/cli/run.ts`.
- `src/utils/filesystem.ts` is the only module importing `node:fs`; `src/utils/exec.ts` is the only module importing `tinyexec`, and no module imports `node:child_process` directly.
- CLI messages and generated docs are English; there is no localization layer.

---

## 4. Entry point and CLI layer

### 4.1 `src/index.ts`

```ts
#!/usr/bin/env node
import { parseArgs, printHelp, VERSION } from "./cli/args.js";
import { run } from "./cli/run.js";
```

- Parses `process.argv.slice(2)`.
- `--help` / `-h`: `printHelp()` and `process.exit(0)`.
- `--version` / `-V`: prints `VERSION` and `process.exit(0)`.
- Otherwise `run({ verbose: args.verbose, cli: args }).catch(...)`, printing the error to stderr and exiting 1.
- Works from any working directory. The shebang survives bundling with `tsdown`.

### 4.2 `src/cli/args.ts`

- `VERSION`: read at runtime from `package.json` using `createRequire(import.meta.url)`, trying `../../package.json` (source/tests: `src/cli` → repo root) then `../package.json` (bundled `dist/index.js` → package root). It is the single source of truth; source code must not hardcode a version string. Tests enforce agreement with `package.json`.
- `CliArgs`: `{ help, version, verbose, yes, noOpen }` plus optional string flags `framework`, `name`, `github`, `extras`, `baseDocs`, `license` and `holder`.
- `parseArgs(argv)`: uses `mri` with boolean flags `help`, `version`, `verbose`, `yes`, `y`, `open` (so `--no-open` sets `open: false` → `noOpen: true`), string flags `framework`, `name`, `github`, `extras`, `base-docs`, `license`, `holder`, and aliases `h` → `help`, `V` → `version`, `y` → `yes`; recognizes `--help`/`-h`, `--version`/`-V`, `--verbose`, `--yes`/`-y`, `--no-open` and the agent flags; ignores unknown flags and any positional arguments (`-v` is not an alias). Returns `{ help, version, verbose, yes, noOpen }` plus defined optional string flags (`framework`, `name`, `github`, `extras`, `baseDocs`, `license`, `holder`).
- `helpText()`: English creation-only help (section headings highlighted with `picocolors` when color is supported):
  - `raulmoracode-create v<VERSION> — scaffolds React + Vite / Next.js projects.`
  - `Usage: raulmoracode-create [options]`
  - Options: `--verbose`, `--yes`/`-y`, `--no-open`, `--framework`, `--name`, `--github`, `--extras`, `--base-docs`, `--license`, `--holder`, `-h, --help`, `-V, --version`
  - Examples: `raulmoracode-create`, `raulmoracode-create --verbose`, `raulmoracode-create --yes --name my-app --framework next --license MIT --holder "Jane Doe" --no-open`, `raulmoracode-create --name my-app --extras shadcn,registry --base-docs contributing,security`
- `printHelp()`: writes `helpText()` to stdout.

### 4.3 `src/cli/output.ts`

Clack wrappers with `picocolors` highlights (`pc.cyan` for info, `pc.yellow` for warnings, `pc.bold` for summary labels, `pc.green` for the farewell):

- `showInfo(message)`: `log.info(message)`.
- `showWarning(message)`: `log.warn(message)`.
- `showSummary({ projectName, githubUrl, frameworkLabel, licenseLabel, holder, extras })`:
  - `log.success("Project created successfully.")`
  - `Framework: <label>`
  - `License:   <licenseLabel>`
  - `Holder:    <holder>` only when `holder !== null`
  - `Local:     ./<projectName>`
  - `GitHub:    <url>` only when non-empty
  - `Extras:    <labels joined by ", ">` or `none`
- `showFarewell()`: `outro("Happy coding!")`.

`run.ts` also imports Clack `intro`, `log` and `tasks` directly (it is in `cli/`).

### 4.4 `src/cli/run.ts`

Exports:

- `REMOTE_CONFLICT_MESSAGE`: `"The remote repository already contains changes that do not exist locally."`, blank line, `"No destructive push will be performed."`, `"Review the repository and run the process again."`
- `PreflightError extends Error`: user-facing preflight errors with `name = "PreflightError"`; accepts `ErrorOptions` so wrapped failures keep their `cause`.
- `shouldRemoveProjectDir(failedStep: string | null): boolean`: `false` for `null` and `"Pushing to GitHub"`, `true` for every other task title.
- `RunOptions { verbose?: boolean; cli?: CliArgs }`.
- `run(options?)`: full flow described in §11.

Internal helpers:

- `requireCommand(command, instructions, verbose)`: runs `<command> --version`; missing binary (`ExecError.spawnError`) produces an English `PreflightError` with install instructions; other failure produces a generic `PreflightError`; both preserve the underlying `ExecError` as `cause`.
- `requireGitIdentity(verbose)`: requires non-empty `git config --get user.name` and `user.email`; otherwise `PreflightError` with the exact config commands.
- `preflightChecks(verbose)`: Node `>=24` → pnpm available (`pnpm --version`, no major gate) → git available → Git identity.
- `checkDestination(projectName)`: `<cwd>/<name>`; existing empty dir is removed with `removeEmptyDir` and marked reused; existing non-empty dir throws `PreflightError` and never deletes anything.
- `checkRemoteAccess(githubUrl, verbose)`: `git ls-remote <url>`; failure throws `PreflightError` explaining URL/network/credentials and preserves the underlying error as `cause`.

### 4.5 `src/cli/options.ts`

Pure flag parsing/validation used by `run.ts` (no I/O, no Clack):

- `parseFrameworkFlag`, `parseProjectNameFlag`, `parseGitHubUrlFlag`, `parseExtrasFlag` (comma list or `none`/empty, cascade notes via `resolveExtrasSelection`), `parseBaseDocsFlag` (ids or file-name aliases or `none`/empty), `parseLicenseFlag` (case-insensitive aliases, `Proprietary`/`UNLICENSED` → `UNLICENSED`, `None` → `none`), `parseHolderFlag` (trim + non-blank).
- `parseFlagInputs(cli)` validates every supplied flag and returns `FlagInputs`. With `--yes` it requires `--name` and, unless the license resolves to `none`, `--holder`, throwing clear English errors before any prompt or write.

---

## 5. Prompts layer (`src/prompts/`)

All use `@clack/prompts` and run through `ensureNotCancelled` (`prompts/cancel.ts`), which on `isCancel(value)` logs `cancel("Operation cancelled.")` and calls `process.exit(0)`. `run.ts` only calls a prompt when its flag is absent; with `--yes` no prompt is called (defaults: `vite`, empty GitHub URL, `NO_EXTRAS`, `DEFAULT_BASE_DOCS`, `MIT`, no holder when `none`, no openings).

| File | Function | Behavior |
|---|---|---|
| `framework.ts` | `promptFramework()` | `select` message `Which framework do you want to use?`; options `vite` (`React + Vite`, hint `Vite, React and TypeScript`) and `next` (`Next.js`, hint `App Router, React and TypeScript`); initial value `vite`; revalidates with `isFramework` and throws `Unknown framework: <value>` otherwise |
| `project.ts` | `promptProjectName()` | `text` message `What is the project name?`, placeholder `my-project`, live validation with `validateProjectName`; trims, revalidates and returns the trimmed name |
| `github.ts` | `promptGitHubUrl()` | `text` message `Where will the code be hosted? (optional)`, placeholder `https://github.com/raulmoracode/my-project`; blank/whitespace returns `""`; otherwise trims, strips trailing `/` and `.git`, revalidates with `validateGitHubUrl` and returns the normalized URL |
| `extras.ts` | `promptExtras()` | `multiselect` message `Which extras do you want to include? (space to toggle)`; options `shadcn` (`shadcn`, `components.json, cn() and standard aliases`), `registry` (`Raulmoracode registry`, `registry.raulmoracode.com and aliases (requires shadcn)`), `theme` (`Raulmoracode theme`, `registry theme (requires registry)`); `initialValues: []`, `required: false`; returns `{ selection, notes }` from `resolveExtrasSelection` |
| `base-docs.ts` | `promptBaseDocs()` | `multiselect` message `Which base files do you want to include? (space to toggle)`; options `codeOfConduct` (`CODE_OF_CONDUCT.md`), `contributing` (`CONTRIBUTING.md`), `security` (`SECURITY.md`), `architecture` (`ARCHITECTURE.md`), `editorconfig` (`.editorconfig`); `initialValues` all five ids, `required: false`; returns a `BaseDocsSelection` |
| `license.ts` | `promptLicense()` | `select` message `Which license do you want for the project?`, initial `MIT`, options: `MIT` (hint `Permissive, most common`), `Apache-2.0` (`Permissive, with patent grant`), `BSD-3-Clause` (`Permissive three-clause`), `GPL-3.0` (`Strong copyleft`), `UNLICENSED` (`Proprietary`, hint `All rights reserved (UNLICENSED)`), `none` (`None`, hint `No LICENSE file and no license field`); rejects unknown values |
| `license.ts` | `promptLicenseHolder()` | Only called when license is not `none`. `text` message `Which name should appear in the license?`, placeholder `Your name`, no `initialValue`; validates with `validateLicenseHolder` (non-empty trimmed); after prompt trims and throws `The license holder cannot be empty.` if blank |
| `open.ts` | `promptOpenInVscode()` | `confirm` message `Open the project in VS Code?`, active `Yes`, inactive `No`, `initialValue: true` |
| `open.ts` | `promptOpenInOpencode()` | `confirm` message `Open the project in OpenCode?`, active `Yes`, inactive `No`, `initialValue: true` |

---

## 6. Frameworks layer (`src/frameworks/`)

### 6.1 `types.ts`

- `PackageJson`: `name?`, `version?`, `private?`, `type?`, `author?` (`string | { name?, url? }`), `homepage?`, `repository?` (`string | { type?, url? }`), `scripts?`, `dependencies?`, `devDependencies?`, `license?`, `engines?`, `packageManager?`, plus `[key: string]: unknown`.
- `ProjectFramework`: `id`, `label`, `createProject(name, cwd, verbose)`, `scripts()`, `removedDependencyPatterns()`, `componentsJsonOptions()`, `tailwindDevDependencies()`, `configureTailwind(projectDir)`, `configureStarter(projectDir)`.

### 6.2 `index.ts`

- `frameworks: Record<Framework, ProjectFramework>` with `vite: viteFramework`, `next: nextFramework`.
- `getFramework(id)` returns the implementation; re-exports `ProjectFramework`.

### 6.3 `vite.ts` (`id: "vite"`, label `React + Vite`)

- `CREATE_VITE_VERSION = "9.2.1"`.
- `createProject`: `pnpm create vite@9.2.1 <name> --template react-ts` in `cwd`; returns `<cwd>/<name>`.
- `scripts()`:
  - `dev: "vite"`
  - `build: "tsc -b && vite build"`
  - `typecheck: "tsc -b"`
  - `check: "biome check ."`
  - `format: "biome format --write ."`
  - `lint: "biome lint ."`
  - `test: "vitest"`
  - `e2e: "playwright test"`
- `removedDependencyPatterns()`: `[/eslint/i, /oxlint/i, /^globals$/]`.
- `componentsJsonOptions()`: `{ rsc: false, tailwindCssPath: "src/index.css" }`.
- `tailwindDevDependencies()`: `["tailwindcss", "@tailwindcss/vite"]`.
- `configureTailwind`: writes `vite.config.ts` from `viteConfig()` (imports `fileURLToPath`/`URL`, `defineConfig`, `@vitejs/plugin-react`, `@tailwindcss/vite`; plugins `react()` and `tailwindcss()`; resolve alias `@` → `./src` via `fileURLToPath(new URL("./src", import.meta.url))`) and `src/index.css` from `tailwindCss()`.
- `configureStarter`: empties `public/` and `src/assets/` when present (keeping the directories), writes minimal `src/App.tsx` (`import "./App.css";`, `return <div>hello</div>;`), writes empty `src/App.css`, then calls `ensurePathAlias` which merges `paths["@/*"] = ["./src/*"]` into `tsconfig.app.json` and root `tsconfig.json` (parsed as JSONC; existing paths preserved; no `baseUrl`; missing files skipped).

### 6.4 `next.ts` (`id: "next"`, label `Next.js`)

- `CREATE_NEXT_APP_VERSION = "16.3.6"`.
- `createProject`: `pnpm create next-app@16.3.6 <name> --ts --app --src-dir --import-alias "@/*" --biome --use-pnpm --disable-git --yes` (no `--tailwind`; the scaffolder configures Tailwind itself).
- `scripts()`:
  - `dev: "next dev"`
  - `build: "next build"`
  - `start: "next start"`
  - `typecheck: "next typegen && tsc --noEmit"`
  - `check: "biome check ."`
  - `format: "biome format --write ."`
  - `lint: "biome lint ."`
  - `test: "vitest"`
  - `e2e: "playwright test"`
- `removedDependencyPatterns()`: `[/eslint/i, /oxlint/i]`.
- `componentsJsonOptions()`: `{ rsc: true, tailwindCssPath: "src/app/globals.css" }`.
- `tailwindDevDependencies()`: `["tailwindcss", "@tailwindcss/postcss", "postcss"]`.
- `configureTailwind`: writes `src/app/globals.css` from `tailwindCss()` and `postcss.config.mjs` from `nextPostcssConfig()` (`const config = { plugins: ["@tailwindcss/postcss"] }; export default config;`).
- `configureStarter`: empties `public/` when present, writes minimal `src/app/page.tsx` (`return <div>hello</div>;`), removes `src/app/page.module.css` and `CLAUDE.md`, writes `src/app/error.tsx` (`nextErrorPage()`) and `src/app/not-found.tsx` (`nextNotFoundPage()`). It does not touch the template's favicon or layout.

---

## 7. Generators layer (`src/generators/`)

| File | Exports / behavior |
|---|---|
| `create-project.ts` | `createProject(framework, name, cwd, verbose)` delegates to `framework.createProject` and returns the project directory |
| `configure-biome.ts` | `TOOLING_CONFIG_FILES = ["eslint.config.mjs", "eslint.config.js", ".oxlintrc.json", "_oxlintrc.json", "oxlint.json"]`; `configureBiome(projectDir)` writes `biome.json` via `biomeConfig()` and removes each tooling file if present; `biomeCheckWriteArgs()` returns `["exec", "biome", "check", "--write", "."]`; `formatProject(projectDir, verbose)` runs `pnpm exec biome check --write .` in the project |
| `configure-changelog.ts` | `configureChangelog(projectDir)` writes `CHANGELOG.md` via `changelogMd()` |
| `configure-ci.ts` | `configureCi(projectDir)` writes `.github/workflows/ci.yml` via `ciWorkflowYaml()` |
| `configure-docs.ts` | `DocsOptions { projectName, githubUrl, frameworkLabel, baseDocs? }` (defaults to `DEFAULT_BASE_DOCS`); `configureDocs(projectDir, options)` always writes `AGENTS.md` (`agentsNotice()`) and `README.md` (`readmeMd(options)`), and writes `SECURITY.md` (`securityMd()`), `CODE_OF_CONDUCT.md` (`codeOfConductMd()`), `CONTRIBUTING.md` (`contributingMd()`) and `ARCHITECTURE.md` (`architectureMd()`) only when the matching `baseDocs` flag is true |
| `configure-env.ts` | `ENV_EXAMPLE_PATH = ".env.example"`; `configureEnvExample(projectDir, frameworkId)` writes `envExample(frameworkId)`; `configureEditorconfig(projectDir)` writes `editorconfigContent()` (called by `run.ts` only when `baseDocs.editorconfig` is true); `requiredGitignoreEntries()` returns a copy of `REQUIRED_GITIGNORE_ENTRIES`; `augmentGitignore(projectDir)` reads the existing `.gitignore` via `readTextFileIfExists` (missing file → empty; other read errors propagate), merges missing required entries via `mergeGitignoreEntries` keeping existing lines, and writes only when changed |
| `configure-git-hooks.ts` | `configureGitHooks(projectDir)` writes `.husky/pre-commit` (`huskyPreCommit()`), `.husky/commit-msg` (`huskyCommitMsg()`), marks both executable (`chmod 0o755`), and writes `commitlint.config.ts` (`commitlintConfig()`) |
| `configure-open-editors.ts` | `VSCODE_MISSING_WARNING = 'The "code" command is not available. Open the project manually in VS Code.'`; `VSCODE_FAILED_WARNING = "Could not open VS Code automatically. Open the project manually in VS Code."`; `openInVsCode(projectDir, verbose)` executes `code` with `vscodeOpenArgs(projectDir)` (`["-n", projectDir]`) and returns `null` on success or a warning string (`spawnError` → missing warning, any other failure → generic warning); `opencodeWarning(projectDir, platform)` returns `Could not open OpenCode in a new terminal window. Run it manually: <manual command>`; `openInOpencode(projectDir, verbose, platform = process.platform)` tries every `terminalOpenCandidates(platform, projectDir)` in order, returning `null` on the first success and the warning when all fail (or when there are no candidates) |
| `configure-opencode.ts` | `configureOpencode(projectDir)` writes `.opencode/opencode.json` via `opencodeConfigJson()` |
| `configure-playwright.ts` | `configurePlaywright(projectDir, framework)` writes `playwright.config.ts` via `playwrightConfig(framework.id)` and `e2e/smoke.e2e.ts` via `playwrightSmokeSpec()` |
| `configure-project.ts` | See §7.1 below |
| `configure-shadcn.ts` | `TSCONFIG_FILES = ["tsconfig.app.json", "tsconfig.json"]`; `ensureRegistryAliases(projectDir)` merges `withRegistryAliases(existingPaths)` into `compilerOptions.paths` of each tsconfig present (JSONC, existing mappings and comments preserved); `configureShadcn(projectDir, framework, extras)` writes `components.json` via `componentsJson({ ...framework.componentsJsonOptions(), registry: extras.registry })` and `src/lib/utils.ts` via `utilsTs()`; only when `extras.registry` is true does it call `ensureRegistryAliases` |
| `configure-testing.ts` | `configureTesting(projectDir)` writes `vitest.config.ts` (`vitestConfig()`) and `src/test/smoke.test.tsx` (`smokeTest()`) |
| `configure-theme.ts` | `themeAddArgs()` returns `["dlx", "shadcn@4.21.0", "add", "@raulmoracode/theme", "--yes", "--overwrite"]`; `applyRegistryTheme(projectDir, framework, verbose)` runs `pnpm` with those args, removes `src/package.json`, `src/tsconfig.json`, `src/postcss.config.mjs`; on Vite also removes `src/app/globals.css` and the empty `src/app` directory; then calls `ensureRegistryAliases` to restore the registry aliases. Must run before `patchPackageJson` because the shadcn CLI rewrites `package.json` |
| `configure-workspace.ts` | `pnpmListJsonArgs()` returns `["list", "--depth", "Infinity", "--json"]`; `configureWorkspace(projectDir, extras = NO_EXTRAS, verbose = false)` runs `pnpm list --depth Infinity --json`; on failure uses `locked = []`; excludes = `["@raulmoracode/*"]` only when `extras.registry` plus `collectLockedPackages(JSON.parse(stdout))`; writes `pnpm-workspace.yaml` via `mergePnpmWorkspaceYaml(null, excludes)` |

### 7.1 `configure-project.ts`

- `ProjectOptions { license: LicenseChoice; holder: string | null }`.
- `runtimeDependencies(extras)`: `["clsx", "tailwind-merge"]` only when `extras.shadcn` is true; otherwise `[]`.
- `devDependencies(framework, extras = NO_EXTRAS)`: base list `@biomejs/biome`, `vitest`, `@testing-library/react`, `@testing-library/dom`, `jsdom`, `@playwright/test`, `husky`, `@commitlint/cli`, `@commitlint/config-conventional`, plus `framework.tailwindDevDependencies()`, plus `tw-animate-css` only when `extras.theme` is true; deduplicated with a `Set`. Bare package names only (no versions).
- `pnpmInstallArgs()`: `["install", "--no-frozen-lockfile"]` (the scaffold lockfile is stale after `patchPackageJson`; never frozen at creation).
- `pnpmAddArgs(packages)`: `["add", ...packages]`; `pnpmAddDevArgs(packages)`: `["add", "-D", ...packages]`.
- `projectScripts(framework)`: `{ ...framework.scripts() }`.
- `patchPackageJson(projectDir, framework, projectName, githubUrl, options)`:
  - reads `package.json`;
  - sets `name = projectName`, `version = "0.1.0"`, `private = true`, `type = "module"`;
  - `author`: set to the holder string when `license !== "none" && holder !== null`; otherwise delete `author`;
  - `homepage` and `repository = { type: "git", url: githubUrl }`: set only when `githubUrl.length > 0`; otherwise delete both;
  - `scripts = projectScripts(framework)`;
  - deletes `engines` and `packageManager`;
  - `license`: set to `licenseField(choice)` (`MIT`, `Apache-2.0`, `BSD-3-Clause`, `GPL-3.0`, `UNLICENSED`) or deleted for `none`;
  - removes dependencies/devDependencies whose names match `framework.removedDependencyPatterns()` from both sections;
  - preserves unknown fields and official generator version ranges; writes 2-space JSON with trailing `\n`.
- `configureHuskyPrepare(projectDir)`: reads `package.json`, sets `scripts.prepare = "husky"`, writes 2-space JSON + `\n`. Called **after** `installDependencies` so the `husky` binary exists when pnpm later runs `prepare`.
- `installDependencies(projectDir, framework, verbose, extras = NO_EXTRAS)`:
  1. `pnpm install --no-frozen-lockfile`
  2. if `runtimeDependencies(extras).length > 0`: `pnpm add clsx tailwind-merge` (empty add skipped)
  3. `pnpm add -D <devDependencies(framework, extras)>`
- `writeProjectLicense(projectDir, year, { license, holder })`: renders `licenseFileContent(license, { holder, year })`; writes `LICENSE`; deletes it when content is `null` (`license === "none"`).

---

## 8. Config layer (`src/config/`)

| File | Exports | Content / responsibility |
|---|---|---|
| `base-docs.ts` | `BASE_DOC_IDS`, `BaseDocId`, `BaseDocsSelection`, `BaseDocOption`, `BASE_DOC_OPTIONS`, `DEFAULT_BASE_DOCS`, `selectedBaseDocFiles(selection)` | Optional base files metadata: `codeOfConduct` (`CODE_OF_CONDUCT.md`), `contributing` (`CONTRIBUTING.md`), `security` (`SECURITY.md`), `architecture` (`ARCHITECTURE.md`), `editorconfig` (`.editorconfig`); `DEFAULT_BASE_DOCS` has all five true; `selectedBaseDocFiles` returns the file names of the selected ids in option order |
| `biome.ts` | `biomeConfig()` | JSON with `$schema: "./node_modules/@biomejs/biome/configuration_schema.json"`, `files.includes: ["**", "!dist", "!.next", "!playwright-report", "!test-results"]`, formatter enabled 2-space, `assist.enabled: true`, `assist.actions.source.organizeImports: "on"`, `linter.enabled: true`, and an `overrides` entry disabling formatter/linter/assist for `src/index.css` and `src/app/globals.css` (Tailwind v4 directives are not parseable by Biome) |
| `changelog.ts` | `changelogMd()` | `# Changelog`, a template comment `<!-- Template generated by @raulmoracode/create. Document notable changes under Unreleased. -->`, and `## [Unreleased]` |
| `ci.ts` | `CI_VALIDATE_JOB = "validate"`, `ciWorkflowYaml()` | Generated `.github/workflows/ci.yml`: name CI, on push + pull_request, `permissions: contents: read`, one `validate` job on ubuntu-latest with actions/checkout@v4, pnpm/action-setup@v4 version `12.6.0`, actions/setup-node@v4 node `24` + `cache: pnpm`, then runs in order: `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm exec playwright install --with-deps chromium`, `pnpm e2e` |
| `commitlint.ts` | `commitlintConfig()` | `export default { extends: ["@commitlint/config-conventional"] };` |
| `components.ts` | `RAULMORACODE_REGISTRY_NAME = "@raulmoracode"`, `RAULMORACODE_REGISTRY_URL = "https://registry.raulmoracode.com/r/{name}.json"`, `SHADCN_VERSION = "4.21.0"`, `REGISTRY_THEME_SPEC = "@raulmoracode/theme"`, `REGISTRY_PATH_ALIASES`, `withRegistryAliases(existing?)`, `REGISTRY_SCOPE_EXCLUDE = "@raulmoracode/*"`, `ComponentsJsonOptions`, `componentsJson(options)`, `utilsTs()` | Full shadcn 4.x config: `$schema: "https://ui.shadcn.com/schema.json"`, `style: "new-york"`, `rsc` from options, `tsx: true`, `tailwind: { css: options.tailwindCssPath, baseColor: "neutral", cssVariables: true }`, `aliases: { components: "@/components", ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks", utils: "@/lib/utils" }`; adds `registries: { "@raulmoracode": RAULMORACODE_REGISTRY_URL }` only when `options.registry` is true. `withRegistryAliases` merges registry aliases (`@components/*` → `./src/components/*`, `@lib/*` → `./src/lib/*`, `@hooks/*` → `./src/hooks/*`) under existing entries (existing paths win). `utilsTs()` imports `clsx` (`ClassValue`) and `twMerge` and exports `cn(...inputs: ClassValue[])` |
| `docs.ts` | `agentsNotice()`, `securityMd()`, `codeOfConductMd()`, `contributingMd()`, `architectureMd()`, `readmeMd(options)` | Minimal English templates, each ending in exactly one LF newline. `agentsNotice()`: `# AGENTS.md`, notice `This file is a template generated by @raulmoracode/create.`, instructions to replace it with project-specific instructions and that the skills catalog is configured in `.opencode/opencode.json`. `securityMd`/`codeOfConductMd`/`contributingMd`/`architectureMd`: short `Template: replace this placeholder content...` guides with headings only. `readmeMd({ projectName, githubUrl, frameworkLabel })`: `# <projectName>`; optional `[<githubUrl without https://>](<githubUrl>)` only when URL non-empty; stack line naming framework, TypeScript, Tailwind CSS, Biome, Vitest, Playwright, Husky + Commitlint; Requirements (Node.js 24+, pnpm); Getting started (`pnpm install`, `pnpm dev`); Scripts table (`pnpm dev`, `pnpm check`, `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e`); note to run `pnpm exec playwright install` if the browser is missing locally |
| `editorconfig.ts` | `editorconfigContent()` | `root = true`, `[*]` utf-8, LF, spaces 2, final newline, trim trailing whitespace |
| `env-example.ts` | `envExample(frameworkId)` | Header comment with copy-to-`.env` instructions and no-commit warning; Vite section with `VITE_API_URL=`, `VITE_PUBLIC_KEY=` and a `VITE_*` browser exposure comment; Next section with `NEXT_PUBLIC_API_URL=`, `NEXT_PUBLIC_ANALYTICS_ID=`, `DATABASE_URL=` and a `NEXT_PUBLIC_*`/server explanation |
| `error-pages.ts` | `nextErrorPage()`, `nextNotFoundPage()` | Next.js file-convention pages. `error.tsx` is `"use client";`, `export default function ErrorPage({ error, reset })`, renders `Something went wrong`, `error.message` and a `Try again` button calling `reset`; `not-found.tsx` imports `Link` from `next/link`, renders `404`, `This page does not exist.` and a link home. Both use only Tailwind utilities that exist in every project (never theme tokens) |
| `extras.ts` | `EXTRA_IDS = ["shadcn", "registry", "theme"]`, `ExtraId`, `ExtrasSelection`, `ExtraOption`, `EXTRA_OPTIONS`, `NO_EXTRAS`, `ResolvedExtrasSelection`, `resolveExtrasSelection(input)`, `selectedExtraLabels(selection)` | Option metadata and pure cascade: if `theme` is selected without `registry`, enable `registry` and note `The theme requires the registry: it will be included.`; if `registry` is selected without `shadcn`, enable `shadcn` and note `The registry requires shadcn: it will be included.`. `selectedExtraLabels` returns labels in option order: `shadcn`, `Raulmoracode registry`, `Raulmoracode theme` |
| `gitignore.ts` | `REQUIRED_GITIGNORE_ENTRIES`, `mergeGitignoreEntries(content, required?)` | Required entries in order: `node_modules`, `dist`, `.env`, `.env.*`, `# Keep .env.example trackable (negates .env.*)`, `!.env.example`, `.next`, `coverage`, `# Keep .opencode/ trackable (dotfolders must travel with the repo)`, `!.opencode/`, `!.opencode/opencode.json`. `mergeGitignoreEntries` keeps every existing non-empty line (trimmed comparison), appends missing entries at the end, removes trailing whitespace before joining and returns `null` when nothing is missing; output ends with one `\n` and is idempotent |
| `husky.ts` | `huskyPreCommit()`, `huskyCommitMsg()` | `huskyPreCommit()` returns `pnpm check\npnpm test\n`; `huskyCommitMsg()` returns `pnpm exec commitlint --edit "$1"\n` |
| `license.ts` | `LicenseChoice`, `LICENSE_CHOICES`, `isLicenseChoice`, `licenseField`, `licenseDisplayName`, `licenseText`, `licenseFileContent` | Choices: `"MIT"`, `"Apache-2.0"`, `"BSD-3-Clause"`, `"GPL-3.0"`, `"UNLICENSED"`, `"none"`. `licenseField`: `null` for `none`, exact SPDX-like id otherwise. `licenseDisplayName`: `UNLICENSED` → `Proprietary (UNLICENSED)`, `none` → `None`, others unchanged. `licenseText(options)` is the MIT text with `Copyright (c) <year> <holder>`. Canonical full texts for Apache-2.0 (Apache License Version 2.0), BSD-3-Clause (three-clause text) and GPL-3.0 (GNU GPLv3 text with program/author header filled from holder/year); proprietary text is `All rights reserved.` plus a confidentiality notice and `Copyright (c) <year> <holder>`. `licenseFileContent(choice, { holder, year })` returns `null` for `none`, otherwise the matching text (LF, single trailing newline) |
| `open-editors.ts` | `TerminalCandidate`, `vscodeOpenArgs(projectDir)`, `shellQuote(value)`, `escapeAppleScriptString(value)`, `terminalOpenCandidates(platform, projectDir)`, `manualOpencodeCommand(projectDir, platform?)` | Pure command construction. VS Code: `["-n", projectDir]`. `shellQuote`: single-quote POSIX escaping (`'` → `'\''`, empty → `''`). AppleScript escaping: backslashes and double quotes. macOS candidate: `osascript` with `-e` and script `tell application "Terminal" to do script "opencode '<quoted dir>'"` + `tell application "Terminal" to activate`. Linux candidates in order: `x-terminal-emulator -e opencode <dir>`, `gnome-terminal -- opencode <dir>`, `konsole -e opencode <dir>`, `xterm -e opencode <dir>`. Windows candidates: `wt -d <dir> opencode <dir>` then `cmd /c start "" cmd /k opencode "<escaped dir>"` (double quotes escaped as `""`). Unsupported platforms: `[]`. `manualOpencodeCommand` returns `opencode '<quoted dir>'` on POSIX or `opencode "<escaped dir>"` on win32 |
| `opencode.ts` | `opencodeConfigJson()` | JSON `{ "$schema": "https://opencode.ai/config.json", "skills": ["https://raulmoracode.github.io/raulmoracode-skills/"] }` with trailing `\n` |
| `playwright.ts` | `playwrightPort(frameworkId)`, `playwrightConfig(frameworkId)`, `playwrightSmokeSpec()` | Port `3000` for Next, `5173` for Vite. Config imports `defineConfig, devices` from `@playwright/test`; `testDir: "./e2e"`, `testMatch: "**/*.e2e.ts"`, `fullyParallel: true`, `forbidOnly: !!process.env.CI`, `retries: process.env.CI ? 2 : 0`, `workers: process.env.CI ? 1 : undefined`, `reporter: "html"`, `baseURL: http://localhost:${port}`, `trace: "on-first-retry"`, project `chromium` with `devices["Desktop Chrome"]`, `webServer: { command: \`./node_modules/.bin/vite --port ${port}\` (Vite) or \`./node_modules/.bin/next dev --port ${port}\` (Next), url: ..., reuseExistingServer: !process.env.CI }`. Spec imports `expect, test`, navigates to `/` and expects `getByText("hello")` visible |
| `tailwind.ts` | `tailwindCss()`, `viteConfig()`, `nextPostcssConfig()` | `tailwindCss()`: `@import "tailwindcss";` plus an `@theme inline` block mapping `--color-background`, `--color-foreground`, card/popover/primary/secondary/muted/accent/destructive tokens with their foregrounds, border/input/ring, chart 1–5, sidebar tokens and `--radius-sm/md/lg/xl`. `viteConfig()`: `fileURLToPath`/`URL`, `defineConfig`, React plugin, Tailwind Vite plugin, `resolve.alias` `@` → `./src`. `nextPostcssConfig()`: plugin array `["@tailwindcss/postcss"]` |
| `testing.ts` | `vitestConfig()`, `smokeTest()` | Config imports `fileURLToPath`, `defineConfig` from `vitest/config`; resolve alias `@` → `./src`; `test.environment: "jsdom"`. Smoke test uses Testing Library `render`/`screen` to render `<h1>raulmoracode</h1>` and assert the heading is found |
| `workspace.ts` | `PNPM_MINIMUM_RELEASE_AGE = 10080`, `pnpmWorkspaceYaml()`, `mergePnpmWorkspaceYaml(existing, excludePackages?)`, `collectLockedPackages(tree)` | `pnpmWorkspaceYaml()` returns `minimumReleaseAge: 10080\n`. `mergePnpmWorkspaceYaml` keeps existing non-release lines, removes/replaces `minimumReleaseAge` and the existing `minimumReleaseAgeExclude` block, unquotes existing entries, dedupes + sorts `existingExcludes` and `excludePackages`, renders `minimumReleaseAge: 10080` and single-quoted `minimumReleaseAgeExclude:` entries (escaping `'` as `''`), ends with one `\n`, and is idempotent. `collectLockedPackages` walks arrays/objects and `dependencies`, `devDependencies`, `optionalDependencies`, `peerDependencies`, collecting sorted unique `name@version` strings for entries with non-empty version (ignores junk) |

---

## 9. Git layer (`src/git/`)

Pure argument builders are exported for unit tests; wrappers execute through `utils/exec.ts` with `cwd` set to the project directory.

| File | Exports and behavior |
|---|---|
| `init.ts` | `initArgs()` → `["init"]`; `branchArgs()` → `["branch", "-M", "main"]`; `initRepository(dir, verbose)` runs both |
| `commit.ts` | `INITIAL_COMMIT_MESSAGE = "chore: initial project setup"`; `addArgs()` → `["add", "."]`; `commitArgs(message = INITIAL_COMMIT_MESSAGE)` → `["commit", "-m", message]`; `createCommit(projectDir, verbose)` runs both |
| `remote.ts` | `remoteAddArgs(url)` → `["remote", "add", "origin", url]`; `remoteGetUrlArgs()` → `["remote", "get-url", "origin"]`; `lsRemoteArgs(url)` → `["ls-remote", url]`; `addRemote(projectDir, url, verbose)`; `remoteExists(projectDir, verbose)` returns boolean (never throws); `lsRemote(url, verbose)` returns stdout |
| `push.ts` | `pushArgs()` → `["push", "-u", "origin", "main"]` (never `--force`); `fetchArgs()` → `["fetch", "origin"]`; `revParseArgs(ref)`; `mergeBaseIsAncestorArgs(ancestor, descendant)` → `["merge-base", "--is-ancestor", ancestor, descendant]`; `push(projectDir, verbose)`; `fetchRemote(projectDir, verbose)`; `resolveSha(projectDir, ref, verbose)` returns trimmed SHA or `null` on failure; `isAncestor(projectDir, ancestor, descendant, verbose)` returns boolean (false on failure); `remoteHasDivergentCommits(projectDir, verbose)` fetches `origin`, resolves `origin/main` and `HEAD` (false when either is missing), returns false when equal, otherwise returns `!isAncestor(originMain, HEAD)` |

There is no `github/` directory and no `gh` CLI usage anywhere in the CLI.

---

## 10. Utils layer (`src/utils/`)

### 10.1 `exec.ts` (the only `tinyexec` importer; no `node:child_process` imports)

- `ExecOptions { cwd?, verbose?, env? }`, `ExecResult { code, stdout, stderr }`.
- `ExecError extends Error`: fields `command`, `args`, `code`, `signal`, `stdout`, `stderr`, `spawnError`; accepts `cause` and preserves the underlying error object for spawn failures; message is `Command failed: <command args>\n<detail>` where detail is spawn error text, stderr, stdout, signal termination or exit code.
- `resolveCommand(command)` / internal `resolveExecutable`: on non-win32 returns the name unchanged; on win32 returns paths/known extensions unchanged, maps `cmd` → `cmd.exe`, `wt` → `wt.exe`, otherwise appends `.cmd`.
- `formatCommand(command, args)`: joins for display.
- `exec(command, args, options)`: resolves the executable and runs it through `tinyexec`'s `x(resolved, args, { throwOnError: false, nodePath: false, nodeOptions: { stdio: ["ignore", "pipe", "pipe"], cwd?, env? } })`; when `verbose`, attaches `data` listeners on `proc.process.stdout`/`stderr` to stream chunks to `process.stdout`/`process.stderr`; awaits the result and resolves `{ code: 0, stdout, stderr }` on exit code `0` with no signal; throws `ExecError` for non-zero exits (with `code`, `signal`, `stdout`, `stderr`) or spawn failures (with `spawnError` and the original error as `cause`).

### 10.2 `filesystem.ts` (the only `node:fs` importer)

Functions: `pathExists`, `isDirectory`, `isDirectoryEmpty`, `listDirEntries`, `ensureDir` (recursive), `writeTextFile` (creates parent dirs, writes UTF-8), `readTextFile`, `readTextFileIfExists` (returns `null` only for `ENOENT` and rethrows other read errors), `readJsonFile<T>`, `stripJsonComments` (string-aware removal of `//` and `/* */` comments), `parseJsonc<T>`, `removeIfExists` (`rm` recursive + force), `joinPath`, `resolvePath`, `removeEmptyDir` (`rmdir`, succeeds only when empty, returns boolean), `makeExecutable` (`chmod 0o755`).

### 10.3 `validation.ts`

- `Framework = "vite" | "next"`; `ValidationResult { valid, error? }`.
- `validateProjectName(name)`: non-empty; no leading/trailing whitespace; max 214 chars; cannot start with `.` or `_`; must match `/^[a-z0-9][a-z0-9._~-]*$/`; rejects reserved names (`node_modules`, `favicon.ico`, `con`, `prn`, `aux`, `nul`, `com1`–`com9`, `lpt1`–`lpt9`, case-insensitive).
- `validateGitHubUrl(url)`: non-empty; valid URL; protocol `https:`; hostname `github.com`; no username/password; path after stripping trailing `/` and `.git` must have exactly two segments; owner matches `/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/`; repo matches `/^[a-zA-Z0-9._-]+$/` and is not `.` or `..`; returns `{ valid, owner?, repo? }`.
- `isFramework(value)`: type guard for `"vite" | "next"`; `validateFramework(value)` returns a descriptive error otherwise.
- `validateLicenseHolder(name)`: trimmed length must be > 0.
- `satisfiesNodeVersion(version, minimumMajor)`: parses `^v?(\d+)` and requires major `>= minimumMajor`; unparsable versions are invalid.

---

## 11. Full execution sequence

1. `raulmoracode-create [options]` → `parseArgs`; `--help`/`--version` print and exit 0; otherwise `run({ verbose, cli: args })`.
2. `intro("Raulmoracode Create")`.
3. Validate flags with `parseFlagInputs` (invalid values fail fast in English), then preflight: Node `>=24` → `pnpm --version` (existence only, no major gate) → `git --version` → `git config --get user.name` + `git config --get user.email`.
4. Prompts in order: framework → project name → optional GitHub URL → extras multiselect (cascade notes logged via `showInfo`) → base files multiselect (all preselected) → license → license holder (skipped when `None`). Any supplied flag skips its prompt; `--yes` skips all prompts using defaults and requires `--name` and (unless `None`) `--holder`.
5. Destination check: `<cwd>/<name>`; existing non-empty dir aborts; existing empty dir is removed and later restored on pre-task failure.
6. If a GitHub URL was provided: `git ls-remote <url>` access check.
7. `getFramework(frameworkId)`; Clack `tasks([...])`:
   - **Creating project** (sets `failedStep` first):
     `createProject` → `framework.configureTailwind` → `framework.configureStarter` → if shadcn `configureShadcn` → if theme `applyRegistryTheme` → `configureBiome` → `configureTesting` → `configurePlaywright` → `configureGitHooks` → if `baseDocs.editorconfig` `configureEditorconfig` + `configureEnvExample` → `configureDocs` (AGENTS/README always, optional docs per selection) → `configureChangelog` → `writeProjectLicense` (current year) → `augmentGitignore` → `configureOpencode` → `configureCi` → `patchPackageJson`.
   - **Installing dependencies**: `installDependencies` → `configureHuskyPrepare`.
   - **Configuring workspace**: `configureWorkspace` → `formatProject`.
   - **Initializing Git**: `initRepository` → `pnpm exec husky`.
   - Optional **Configuring remote**: `addRemote`.
   - **Creating initial commit**: `createCommit`.
   - Optional **Pushing to GitHub**: `remoteHasDivergentCommits` (throws `REMOTE_CONFLICT_MESSAGE` if divergent) → `push`.
8. `showSummary` with framework label, license display name, holder (or omitted), local path, GitHub URL (if any), extras labels (or `none`).
9. Unless `--no-open` or `--yes`: `promptOpenInVscode()` then `promptOpenInOpencode()`; both answers are collected before any opening. If yes: `openInVsCode` (`code -n <projectDir>`) and/or `openInOpencode` (terminal command); warning strings are printed with `showWarning`.
10. `showFarewell()` (`Happy coding!`).
11. Error path: cleanup decision via `shouldRemoveProjectDir`; `removeIfExists` when true; restore reused empty dir when failing before tasks; `log.error`; warning with retry or manual `git -C "./<name>" push -u origin main` after a push failure; `process.exit(1)` (or `130` for `SIGINT`/`SIGTERM`). Clack prompt cancellation logs `Operation cancelled.` and exits 0.

---

## 12. Generated project reference

### 12.1 Fixed baseline and selectable base files

- Official scaffold from `create-vite@9.2.1 --template react-ts` or `create-next-app@16.3.6` with the flags in §6. The official generator's dependency pins and structure are preserved.
- `package.json` patched by `patchPackageJson`:
  - `name` = project name, `version: "0.1.0"`, `private: true`, `type: "module"`;
  - `scripts` = framework scripts table plus `prepare: "husky"` added after installs by `configureHuskyPrepare`;
  - `author` = holder string and `license` = selected id (both omitted when license is `None`);
  - `homepage` and `repository: { type: "git", url }` only when a GitHub URL was provided;
  - `engines` and `packageManager` removed; template ESLint/Oxlint/`globals` dependencies removed according to framework patterns;
  - dependencies added with plain `pnpm add` / `pnpm add -D` keep pnpm's standard ranges.
- Dependencies installed: base dev list (`@biomejs/biome`, `vitest`, `@testing-library/react`, `@testing-library/dom`, `jsdom`, `@playwright/test`, `husky`, `@commitlint/cli`, `@commitlint/config-conventional`) + framework Tailwind dev deps (`vite`: `tailwindcss`, `@tailwindcss/vite`; `next`: `tailwindcss`, `@tailwindcss/postcss`, `postcss`) + `tw-animate-css` only with theme; runtime `clsx` + `tailwind-merge` only with shadcn. `pnpm-lock.yaml` is kept.
- `pnpm-workspace.yaml`: `minimumReleaseAge: 10080` and `minimumReleaseAgeExclude` entries from `pnpm list --depth Infinity --json` (`name@version`, sorted, single-quoted) plus `@raulmoracode/*` only when the registry extra is selected. If `pnpm list` fails, only `minimumReleaseAge` (and the registry scope when selected) is written.
- `biome.json`, `vitest.config.ts`, `src/test/smoke.test.tsx`, `playwright.config.ts`, `e2e/smoke.e2e.ts`.
- `.husky/pre-commit` (`pnpm check` + `pnpm test`), `.husky/commit-msg` (`pnpm exec commitlint --edit "$1"`), both executable, and `commitlint.config.ts` (extends `@commitlint/config-conventional`).
- `.opencode/opencode.json` (skills catalog URL).
- `.gitignore` merged with `REQUIRED_GITIGNORE_ENTRIES` (`.env.example` and `.opencode` negations after their ignore rules).
- `.env.example` (framework-specific placeholders); `.editorconfig` only when selected in the base-files prompt.
- `CHANGELOG.md` (`# Changelog` + `## [Unreleased]`).
- English docs: `AGENTS.md` (short notice) and `README.md` (title, optional repository link, stack line, requirements, quick start, scripts table, Playwright browser note) always; `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md` and `ARCHITECTURE.md` only when selected in the base-files prompt (all selected by default).
- `LICENSE` per selected license/holder (unless `None`).
- `.github/workflows/ci.yml`: Node 24, pnpm 12.6.0, frozen install, `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm exec playwright install --with-deps chromium`, `pnpm e2e`.
- Git repository initialized on `main` with commit `chore: initial project setup`; remote `origin` and push only when a URL was provided.

### 12.2 Framework specifics

**React + Vite:** `vite.config.ts` (React + Tailwind plugins, `@` alias), `src/index.css` (Tailwind + `@theme inline` tokens), cleared `public/` and `src/assets/`, minimal `src/App.tsx` (`<div>hello</div>`), empty `src/App.css`, `@/*` paths in `tsconfig.app.json` and root `tsconfig.json` (merged, no `baseUrl`).

**Next.js:** `src/app/globals.css` (Tailwind + `@theme inline` tokens), `postcss.config.mjs`, minimal `src/app/page.tsx` (`<div>hello</div>`), `src/app/error.tsx` (client `ErrorPage` with `reset`), `src/app/not-found.tsx`; `public/` emptied; `src/app/page.module.css` and `CLAUDE.md` removed. `src/app/layout.tsx` is not rewritten; the template's metadata is left intact.

### 12.3 Extras matrix

| Extra | Files / changes | Dependencies / config | Commands run |
|---|---|---|---|
| `shadcn` | `components.json` (full config, no `registries` unless registry extra), `src/lib/utils.ts` (`cn()`) | runtime `clsx`, `tailwind-merge` via `pnpm add` | none |
| `Raulmoracode registry` (implies shadcn) | adds `registries: { "@raulmoracode": "https://registry.raulmoracode.com/r/{name}.json" }` to `components.json`; merges `@components/*`, `@lib/*`, `@hooks/*` aliases into present tsconfigs (`tsconfig.app.json` + `tsconfig.json` on Vite, `tsconfig.json` on Next) | `@raulmoracode/*` in `minimumReleaseAgeExclude` | none (users run `pnpm dlx shadcn@4.21.0 add @raulmoracode/<component>`) |
| `Raulmoracode theme` (implies registry and shadcn) | applies theme tokens to Tailwind entry CSS; removes `src/package.json`, `src/tsconfig.json`, `src/postcss.config.mjs` (and on Vite `src/app/globals.css` + empty `src/app`) after the shadcn CLI runs; restores registry aliases | devDependency `tw-animate-css` via plain `pnpm add -D` | `pnpm dlx shadcn@4.21.0 add @raulmoracode/theme --yes --overwrite` |

### 12.4 License reference

| Choice | `package.json` `license` | `package.json` `author` | `LICENSE` |
|---|---|---|---|
| `MIT` (default selection) | `"MIT"` | holder (required prompt, no default) | MIT text with `Copyright (c) <year> <holder>` |
| `Apache-2.0` | `"Apache-2.0"` | holder | canonical Apache License 2.0 text with copyright line |
| `BSD-3-Clause` | `"BSD-3-Clause"` | holder | three-clause BSD text with copyright line |
| `GPL-3.0` | `"GPL-3.0"` | holder | canonical GNU GPLv3 text with program/author header filled from holder/year |
| `Proprietary` | `"UNLICENSED"` | holder | All rights reserved + confidentiality notice + copyright line |
| `None` | field deleted | field deleted | no file (removed if present); holder prompt skipped |

The copyright year is `new Date().getFullYear()` from the run. The holder is trimmed and must be non-blank; it is stored as a plain string in `package.json` `author`.

### 12.5 Generated scripts

| Script | React + Vite | Next.js |
|---|---|---|
| `dev` | `vite` | `next dev` |
| `build` | `tsc -b && vite build` | `next build` |
| `start` | — | `next start` |
| `typecheck` | `tsc -b` | `next typegen && tsc --noEmit` |
| `check` | `biome check .` | `biome check .` |
| `format` | `biome format --write .` | `biome format --write .` |
| `lint` | `biome lint .` | `biome lint .` |
| `test` | `vitest` | `vitest` |
| `e2e` | `playwright test` | `playwright test` |
| `prepare` | `husky` | `husky` |

`pnpm test` is watch mode locally (`CI=true pnpm test` or `pnpm test --run` runs once). `pnpm e2e` needs `pnpm exec playwright install` locally; generated CI installs Chromium automatically.

---

## 13. Optional GitHub and Git behavior

### 13.1 Empty GitHub URL (local-only)

- No `git ls-remote`, no `git remote add`, no fetch, no push; the task list omits `Configuring remote` and `Pushing to GitHub`.
- `package.json` has no `homepage` or `repository`; generated `README.md` has no GitHub link.
- Repository is initialized on `main` with the initial commit `chore: initial project setup` using `git add .` + `git commit -m`.
- No remote is configured; the project stays entirely local.

### 13.2 Provided GitHub URL

- Validation/normalization: trimmed; trailing `/` and `.git` stripped; `https://github.com/<owner>/<repo>` only; no credentials.
- Preflight: `git ls-remote <url>` before any task; failure aborts with `PreflightError` (URL, connection, or Git credentials hint).
- Tasks: `Configuring remote` (`git remote add origin <url>`) → `Creating initial commit` → `Pushing to GitHub`.
- Push task: `remoteHasDivergentCommits` runs `git fetch origin`, resolves `origin/main` and `HEAD`, and tests `git merge-base --is-ancestor origin/main HEAD`. If the remote has commits that are not ancestors of `HEAD`, it throws `REMOTE_CONFLICT_MESSAGE` and the CLI aborts without destructive actions. Otherwise it runs `git push -u origin main` (never `--force`).
- On success, `package.json` has `homepage: <url>` and `repository: { type: "git", url: <url> }`, and the generated README links the repository.
- Auth is whatever Git uses (credential helper or SSH). No GitHub CLI, token prompt, PR creation or branch protection/ruleset is involved.
- A push failure keeps the completed project directory and prints the manual retry command `git -C "./<name>" push -u origin main`.

### 13.3 Destination and failure cleanup

- Destination `<cwd>/<name>`: non-empty existing directory → `PreflightError`, never deletes user content. Empty existing directory → removed with `removeEmptyDir`, reused; restored if a pre-task failure occurs.
- Task failures: `shouldRemoveProjectDir(failedStep)` is true for every task except `null` and `"Pushing to GitHub"`. Cleanup removes the whole project dir only when it was created by this run; otherwise reports failure without deleting it.
- Exit code 1 for failures, 130 for `SIGINT`/`SIGTERM`; prompt cancellation exits 0.

---

## 14. Terminal opening behavior

After `showSummary`, both confirmations are asked in order and stored before any process runs:

1. `promptOpenInVscode()` — `Open the project in VS Code?` (Yes default).
2. `promptOpenInOpencode()` — `Open the project in OpenCode?` (Yes default).

Then:

- **VS Code** (if Yes): `exec("code", ["-n", projectDir])`. Missing binary returns `The "code" command is not available. Open the project manually in VS Code.`; other failure returns `Could not open VS Code automatically. Open the project manually in VS Code.`.
- **OpenCode** (if Yes): tries platform candidates in order:
  - macOS: `osascript -e` with AppleScript telling Terminal to `do script "opencode '<single-quoted dir>'"` and activate Terminal.
  - Linux: `x-terminal-emulator -e opencode <dir>`, `gnome-terminal -- opencode <dir>`, `konsole -e opencode <dir>`, `xterm -e opencode <dir>`.
  - Windows: `wt -d <dir> opencode <dir>`, then `cmd /c start "" cmd /k opencode "<escaped dir>"`.
  - Other platforms: no candidates.
  - If all candidates fail, returns `Could not open OpenCode in a new terminal window. Run it manually: <quoted opencode command>`.
- Warnings are printed via `showWarning` in English; creation still succeeds and `showFarewell()` runs.

Quoting helpers are pure in `config/open-editors.ts`: POSIX single-quote escaping for shell/AppleScript embedding, and AppleScript/Windows double-quote escaping where needed.

---

## 15. Commits and Conventional Commits

- The only commit created by the CLI is `chore: initial project setup` (`INITIAL_COMMIT_MESSAGE` in `src/git/commit.ts`), after `git add .`.
- Generated projects enforce Conventional Commits with Commitlint:
  - `.husky/commit-msg` runs `pnpm exec commitlint --edit "$1"`;
  - `commitlint.config.ts` extends `@commitlint/config-conventional`.
- The generated `.husky/pre-commit` runs `pnpm check` then `pnpm test`.
- Git hooks are executable; `prepare: "husky"` is added after dependency installation; `pnpm exec husky` runs after `git init` and only with the project's installed Husky.
- No `--force`, no history rewriting, no destructive Git operations anywhere.

---

## 16. Tests (`tests/`, 25 files)

Run with `pnpm test` (`vitest run`, node environment, `tests/**/*.test.ts`). Plain `pnpm test` runs offline tests only; `tests/e2e.test.ts` is skipped unless `E2E_FRAMEWORK` is `vite` or `next`.
E2E commands:

```bash
E2E_FRAMEWORK=vite pnpm test --run tests/e2e.test.ts
E2E_FRAMEWORK=next pnpm test --run tests/e2e.test.ts
```

| File | What it covers |
|---|---|
| `args.test.ts` | `parseArgs` defaults, each flag, combined flags, agent flags (`--yes`/`-y`, `--no-open`, `--framework`, `--name`, `--github`, `--extras`, `--base-docs`, `--license`, `--holder`), unknown flags and positional arguments ignored; `VERSION` matches `package.json` and is not hardcoded in source; help text documents creation, interactive and agent options; `printHelp` writes to stdout |
| `options.test.ts` | Pure agent flag parsers: framework, project name, optional GitHub URL, extras (none/empty/cascade/unknown), base docs (ids/file aliases/none/unknown), license aliases/invalid, holder trim/blank, `parseFlagInputs` mapping and `--yes` requirements (`--name`, `--holder` unless license `None`) |
| `ci-workflow.test.ts` | `.github/workflows/ci.yml` step order across jobs (including `typecheck`); triggers on `main` pushes and pull requests; read-only permissions; Node 24 + pnpm cache; frozen-lockfile install; separate `e2e-next` / `e2e-vite` jobs with `E2E_FRAMEWORK`; no `--force`/history rewriting |
| `config.test.ts` | Pure templates: `biomeConfig` (JSON validity, ignores, organizeImports, Tailwind CSS overrides), Tailwind CSS/Vite/PostCSS, `vitestConfig` + `smokeTest`, Playwright per-framework port/config + spec, components/registry/aliases/`cn()`, hooks + commitlint, env example per framework, editorconfig, OpenCode config, changelog, Next error pages, CI workflow, `.gitignore` merge/idempotency, extras cascade + labels, base-docs options/defaults/selected files, workspace YAML merge + `collectLockedPackages` |
| `docs.test.ts` | All documentation templates end with a single LF newline and contain no machine paths/tokens; `agentsNotice` is only the template notice; `readmeMd` stack/scripts/Playwright note and optional GitHub link; `configureDocs` writes all six files exactly and only the selected optional docs (always AGENTS/README) |
| `e2e.test.ts` | Opt-in (`E2E_FRAMEWORK=vite` or `next`): full `run()` with mocked Clack and real `exec` except `git ls-remote` (empty) and `git remote add` (rewritten to local bare repo). URL (all base files) and no-URL (selected base files, omitted docs/editorconfig absent) scenarios; checks package scripts/ranges (official pins preserved, no `engines`/`packageManager`), author/license/LICENSE, docs, components/aliases, hooks executable, CI, workspace minimumReleaseAge/excludes/registry scope/`react@`, theme CSS/cleanup, starter and Next error pages, commit message, `.env.example`/`.opencode` tracked, `pnpm check`, `pnpm typecheck`, `vitest run`, `pnpm build`, Playwright test list, and pushed bare remote (or no remote when URL empty) |
| `e2e-scheduled-workflow.test.ts` | `.github/workflows/e2e-scheduled.yml`: step order, weekly schedule + `workflow_dispatch` only (no push/PR), read-only permissions, `[vite, next]` matrix with `fail-fast: false`, Node 24 + pnpm cache, frozen install, E2E command with matrix `E2E_FRAMEWORK`, observe-only (no updates/pushes/secrets) |
| `error-handling.test.ts` | Mocked `exec`: pnpm/git missing binary spawn errors, non-zero exit `ExecError` code/stderr; `remoteHasDivergentCommits` divergent/ancestor/no-branch/same cases; `PreflightError` message, name and cause; invalid GitHub URLs rejected; `REMOTE_CONFLICT_MESSAGE` asks for review without destructive push |
| `exec.test.ts` | Real `exec` through tinyexec: stdout, non-zero rejection, stderr, missing binary `spawnError` with cause, signal termination message, `cwd`, args-array without interpolation; per-platform `resolveCommand`; `formatCommand` |
| `filesystem.test.ts` | `readTextFileIfExists`: returns `null` for missing files, returns contents for existing files and rethrows errors other than `ENOENT` |
| `flow.test.ts` | Full `run()` with mocked Clack/`exec` (Node 24): task titles; both open confirmations resolved before any opening process, then VS Code and OpenCode commands run; local-only run has no remote/`ls-remote`/push and omits homepage/repository; package author/license/LICENSE and README without GitHub link; license `none` skips holder prompt, omits LICENSE/license/author and does not open when both answers are No; GitHub URL adds remote/push tasks, `ls-remote`, `remote add`, `push -u`, homepage/repository; missing/failed openings warn in English and the run succeeds; base-docs selection writes only selected optional files and always AGENTS/README; non-interactive `--yes` runs without prompts using flags/defaults, requires `--name`/`--holder`, allows `--license None`; `--no-open` skips open prompts; individual flags skip only their prompts |
| `frameworks.test.ts` | Framework registry/labels; vite scaffold command (`create-vite@9.2.1`, `--template react-ts`) and next scaffold command (`create-next-app@16.3.6` flags); exact scripts per framework; removal patterns; components options; Tailwind dev deps; `configureTailwind`; `configureStarter` cleanup/starter files and Vite alias preservation |
| `generators.test.ts` | Each `configure*` against temp dirs: Biome + tooling file removal, `formatProject` cwd, changelog, CI, env example, editorconfig, gitignore merge/idempotency, executable hooks + commitlint, OpenCode, testing, Playwright per framework, shadcn/components/aliases (incl. merging/preserving paths), theme command + cleanup + alias restore, workspace excludes/fallback, `patchPackageJson` (metadata, scripts, license, license none, preservation, removals), `configureHuskyPrepare`, dependency lists, `writeProjectLicense` per license/deletion, six docs files |
| `git.test.ts` | Pure git arg builders (`init`, `branch -M main`, `remote add origin`, `add .`, commit message, `push -u origin main` without force); real Git integration in temp dirs: init on `main`, remote add, initial commit message, push to a bare repo |
| `install.test.ts` | `installDependencies` with mocked `exec`: order `install --no-frozen-lockfile` → optional `add` runtime (`clsx`, `tailwind-merge` only with shadcn) → `add -D` base dev + framework Tailwind deps (+ `tw-animate-css` only with theme), `cwd`/`verbose`; bare package names without versions or duplicates; empty runtime add skipped |
| `layer-invariants.test.ts` | Static import scan over `src/`: Clack only in `cli/`/`prompts/`, `node:fs` only in `utils/filesystem.ts`, `tinyexec` only in `utils/exec.ts` (and no direct `node:child_process` import), `config/` no I/O and never imports filesystem/exec, `git/` never imports Husky/Commitlint config |
| `license.test.ts` | Exact choices + `isLicenseChoice`; `licenseField` (`null` for none); `licenseDisplayName` special names; `licenseFileContent` null for none, distinct texts with family markers, holder/year copyright, LF single trailing newline; GPL warranty sections and filled header |
| `open-editors.test.ts` | Pure helpers: VS Code args, POSIX shell quoting, AppleScript escaping, manual opencode command per platform; terminal candidates (darwin osascript, ordered Linux, win32 `wt`/`cmd`, unsupported `[]`); `openInVsCode` success/missing/generic warnings; `openInOpencode` success, fallback after failure, all-fail warning, unsupported-platform warning, verbose propagation |
| `package-metadata.test.ts` | `package.json`: name `@raulmoracode/create`, version equals runtime `VERSION`, single `raulmoracode-create` bin at `./dist/index.js`, main/exports, files (`dist`, `README.md`, `LICENSE`), engines node `>=24`, packageManager `pnpm@12.6.0`, MIT license and scripts (`build: tsdown`, `typecheck: tsc --noEmit`), no runtime dependencies, exact devDependency pins (`tsdown`, `@clack/prompts`, `mri`, `picocolors`, `tinyexec`), public npmjs publishConfig |
| `build-config.test.ts` | `tsdown.config.ts`: single `src/index.ts` entry, ESM/node/node24, `dist`, clean, no dts, minified, `.js` extension, `onlyBundle: false`; `package.json` build/typecheck scripts and exact `tsdown` devDependency with no runtime dependencies |
| `preflight.test.ts` | Full `run()` preflight with mocked Clack/`exec` (Node 24): any pnpm version accepted without a major gate (`13.0.0`), command order `pnpm --version` → `git --version` → `git config` name/email with a single pnpm call; missing pnpm abort with actionable instructions before prompts; valid pnpm proceeds |
| `prompts.test.ts` | Clack prompts with mocked `@clack/prompts`: framework English message/options + reject unknown; project name trim/validation; GitHub URL empty accepted and normalized/validated; six license choices with MIT default and unknown rejection; holder prompt no default, placeholder `Your name`, blank rejected; extras options with nothing preselected and cascade notes; base-docs multiselect with all preselected, partial selection and none; both open confirmations in English with Yes default |
| `publish-workflow.test.ts` | `.github/workflows/publish.yml`: full step order (including `typecheck`); `v*` tag trigger; stable/RC tag shape; tag == package.json and version unpublished; CHANGELOG section gate; tagged commit on `main` with `validate`/`e2e-vite`/`e2e-next` green; build + test before publish; shebang/runtime version check; tarball contents/checksum; `latest`/`next` dist-tags; post-publish `gitHead` check; clean-install smoke (`--version`, `--help`); job summary metadata + GitHub Release; no `--force`/history rewrite |
| `recovery.test.ts` | `shouldRemoveProjectDir` decision table; `run()` integration: mid-task failure removes generated dir + exit 1; pre-task failure restores reused empty dir + exit 1 |
| `validation.test.ts` | Project name rules (valid, empty/blank, uppercase, leading `.`/`_`, spaces, 214-char limit, reserved); GitHub URL rules (valid, https, host, malformed, credentials, owner/repo); `isFramework`/`validateFramework`; `satisfiesNodeVersion` |

Mock pattern: `vi.mock("../src/utils/exec.js", ... importOriginal + override execMock)`. Unit suites mock `exec`; E2E uses real `exec` except network/remote. Do not reduce coverage to make the suite pass; update tests when behavior changes.

---

## 17. Repository workflows and releases

- **`.github/workflows/ci.yml`** — on `main` pushes and pull requests, permissions `contents: read`: `validate` job (checkout, pnpm via packageManager 12.6.0, Node 24 + pnpm cache, `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`) plus `e2e-vite` and `e2e-next` jobs running `pnpm test --run tests/e2e.test.ts` with `E2E_FRAMEWORK`.
- **`.github/workflows/e2e-scheduled.yml`** — Mondays 06:00 UTC (`cron: "0 6 * * 1"`) and `workflow_dispatch`, permissions `contents: read`, concurrency `e2e-scheduled`, one `e2e` job over `[vite, next]` with `fail-fast: false`, timeout 30, Node 24 + pnpm cache, frozen install, E2E command with matrix `E2E_FRAMEWORK`. Observe-only: no secrets, no pin/lockfile updates, no pushes.
- **`.github/workflows/publish.yml`** — on pushed `v*` tags, permissions `contents: write` + `checks: read`, `GH_TOKEN` from `github.token`; step order:
  1. checkout (fetch-depth 0) + validate tag matches `^v[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$`, compute version/prerelease;
  2. resolve package name;
  3. verify tag version equals `package.json` version;
  4. verify version is not already published on npm;
  5. verify `CHANGELOG.md` contains `^## [<version>]`;
  6. verify tagged commit is an ancestor of `origin/main` and check runs `validate`, `e2e-vite`, `e2e-next` are `success`;
  7. setup pnpm, setup Node 24 with npmjs registry + pnpm cache, frozen install, typecheck, build, test;
  8. verify build output exists, shebang is `#!/usr/bin/env node`, and `node <entry> --version` equals `package.json`;
  9. verify tarball contents (entry, `package.json`, `README.md`, `LICENSE`) with `npm publish --dry-run --json`;
  10. record tarball filename + SHA-256 checksum;
  11. publish with `npm publish --access public --tag latest` (stable) or `next` (rc) using secret `NPM_TOKEN`;
  12. verify `gitHead` on npm equals `GITHUB_SHA` (poll up to 30 times);
  13. smoke test clean install from npm: `--version` equals version and `--help` contains `Usage:`;
  14. write job summary metadata (version, tag, commit, tarball, checksum, dist-tag, result) and create GitHub Release from the changelog section (with `--prerelease` for RCs).
- **Release policy:** [`docs/RELEASING.md`](RELEASING.md) is authoritative. Summary: SemVer derives from contract changes (MAJOR breaking, MINOR compatible additions, PATCH fixes); one coherent release per cut; `latest` stable only, `next` for `X.Y.Z-rc.N`; major releases go through `next` RC then `latest`; one version in `package.json` (source of truth for runtime `VERSION`), annotated tag `vX.Y.Z` on `main`, matching `CHANGELOG.md` section; release PR titled `chore(release): X.Y.Z` on `release/<issue>-X.Y.Z`; publish only through gated workflow; rollback by moving dist-tags, deprecating the bad version, and fixing forward — never unpublish or reuse a version. `2.0.0` is the current stable release; `1.5.1` remains the last stable 1.x release for rollback.

---

## 18. Design decisions and guarantees

- **No version anchors in generated projects:** no CLI-owned project manifest; no exact-pin rewrite of generated `package.json`; no `engines`/`packageManager` injection; no `.nvmrc` generated; official generator pins are preserved; packages added by the CLI use plain `pnpm add` / `pnpm add -D` and keep pnpm's standard ranges; `pnpm-lock.yaml` is kept. Only this CLI repository pins its own dependencies exactly.
- **Fixed baseline, opt-in extras and base files:** Tailwind CSS v4, Biome, Vitest + Testing Library + jsdom, Playwright, Husky + Commitlint, OpenCode config, `.env.example`, `AGENTS.md`, `README.md`, CHANGELOG and CI are always generated; the extras are `shadcn`, `Raulmoracode registry`, `Raulmoracode theme` with a strict cascade (theme → registry → shadcn) and all options start unselected; `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md` and `.editorconfig` are selectable in a separate base-files multiselect (all selected by default). Other presets from earlier versions are not part of the CLI.
- **License:** MIT is the default selection, but the holder is never defaulted — it is a required non-blank prompt whenever a license is chosen. `None` skips the holder prompt and omits `LICENSE`, `license` and `author`. Copyright uses the current year; license texts and field values are pure functions in `config/license.ts`.
- **Optional GitHub:** empty URL means fully local project (no network remote operations, no GitHub metadata, no README link). A provided URL is validated, checked with `git ls-remote`, connected as `origin`, and pushed with `git push -u origin main`; divergent remotes abort, never force-push, never delete the completed project on push failure. No GitHub CLI, tokens, PR creation, branch protection or rulesets.
- **English everywhere:** CLI messages/prompts/help/errors/warnings and all generated docs are English permanently.
- **Best-effort openings after both confirmations:** neither editor/terminal opens until both confirmations are answered; failures only warn and never fail creation.
- **Safe destination handling:** never deletes non-empty user directories; empty directories are reused and restored on pre-task failure; incomplete projects created by this run are removed on failure; push failures keep the complete local project.
- **AI-agent friendly:** non-interactive `--yes`/`-y` plus `--framework`, `--name`, `--github`, `--extras`, `--base-docs`, `--license`, `--holder` and `--no-open` flags, validated by pure `cli/options.ts` before any write; the `raulmoracode-create` Agent Skill lives in the `raulmoracode-skills` catalog, not in this repository or npm tarball. Modeled on Rattail's Agent Skills approach.
- **Bundled build:** `tsdown` 0.23.10 (Rolldown 1.5.1) bundles `src/index.ts` into a single minified executable `dist/index.js` (`format: esm`, `platform: node`, `target: node24`, `outDir: dist`, `clean: true`, `dts: false`, `minify: true`, `fixedExtension: false`, `deps.onlyBundle: false`). `@clack/prompts`, `mri`, `picocolors` and `tinyexec` are devDependencies bundled into the output, so the published package has zero runtime dependencies. `tsdown` does not typecheck, so `pnpm typecheck` (`tsc --noEmit`) runs in CI and the publish workflow. Observed build: one ~127 kB file (gzip ~43 kB), shebang preserved and executable bit set.
- **Verified tool details:**
  - `create-vite@8.3.1` does not exist; `create-vite@9.2.1` is used (Vite 8 line) and its pins are preserved.
  - `create-next-app@16.3.6` runs without `--tailwind` because the scaffolder configures Tailwind; flags `--ts --app --src-dir --import-alias "@/*" --biome --use-pnpm --disable-git --yes`.
  - `pnpm install --no-frozen-lockfile` at creation because `patchPackageJson` changes `package.json` after scaffolding.
  - `pnpm exec husky` must run after `git init`; `prepare: "husky"` is added after dependencies install to avoid a missing binary at install time.
  - `pnpm-workspace.yaml` is written after installs so `minimumReleaseAge: 10080` does not reject packages during creation; `pnpm list --depth Infinity --json` supplies the lockfile excludes.
  - Biome 2.5.14 uses `assist.actions.source.organizeImports` and needs formatter/linter/assist disabled for Tailwind v4 entry CSS files.
  - shadcn 4.x requires the full `components.json` configuration; `shadcn@4.21.0` is a pinned CLI tool used via `pnpm dlx` (not a dependency); the theme is a registry item and has no npm version pin; `tw-animate-css` is added only with the theme.
  - Vite needs the `@` alias in `vite.config.ts` and both tsconfigs, with JSONC parsing and no `baseUrl` (TypeScript 7 rejects it).
  - Next error pages are file conventions; the error component is named `ErrorPage` (`noShadowRestrictedNames`) and neither page depends on theme tokens.
  - `.env.example` negation must follow `.env.*`; `.opencode` negations keep the config trackable.
  - Playwright ports: 5173 Vite, 3000 Next; Chromium config with `webServer` running the local framework dev binary directly (`./node_modules/.bin/vite --port ${port}` for Vite, `./node_modules/.bin/next dev --port ${port}` for Next) instead of `pnpm dev`, because pnpm 12.6.0 wraps the dev server in a separate process group and Playwright's teardown left an orphaned server that hung `pnpm e2e` in CI.
  - `VERSION` is derived at runtime from `package.json` (single source of truth).
