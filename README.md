# @raulmoracode/create

CLI that scaffolds a ready-to-publish **React + Vite** or **Next.js** project with a fixed, production-grade baseline and a few optional shadcn extras. It uses the official generators (`create-vite`, `create-next-app`), installs dependencies with pnpm, initializes Git and — only when you give a repository URL — configures the remote and pushes the initial commit.

- **Package:** [`@raulmoracode/create`](https://www.npmjs.com/package/@raulmoracode/create) (published to npmjs)
- **Repository:** [`raulmoracode/raulmoracode-create`](https://github.com/raulmoracode/raulmoracode-create)
- **Binary:** `raulmoracode-create`
- **Version in `package.json`:** `2.0.0`
- **Language:** all CLI messages and generated documentation are in English

## Requirements

- [Node.js](https://nodejs.org) **24 or newer**
- [pnpm](https://pnpm.io/installation) available in `PATH` (any version is accepted; generated CI pins pnpm 12.6.0)
- [Git](https://git-scm.com/downloads) installed, with `user.name` and `user.email` configured
- Network access for pnpm installs and, when you provide a repository URL, for `git ls-remote` and `git push`
- Optional: a GitHub repository (already created) with Git credentials configured, the `code` command for VS Code, and `opencode` plus a terminal for OpenCode

The CLI checks Node, pnpm, Git and your Git identity before it asks anything. It does not require the GitHub CLI.

## Install

```bash
npm install -g @raulmoracode/create
```

Verify:

```bash
raulmoracode-create --version
```

## Usage

```bash
raulmoracode-create
```

Flags:

```bash
raulmoracode-create --verbose   # stream the output of every external command
raulmoracode-create --help      # show help (-h)
raulmoracode-create --version   # show the installed version (-V)
```

The CLI is creation-only and works from any directory. Unknown arguments are ignored.

### AI agents (non-interactive)

AI coding agents can skip all prompts with `--yes` and explicit flags. The `raulmoracode-create` Agent Skill lives in the [`raulmoracode-skills` catalog](https://raulmoracode.github.io/raulmoracode-skills/), not in this package.

```bash
raulmoracode-create --yes --framework vite --name my-app \
  --license MIT --holder "Jane Doe" --no-open
```

- `--yes` (`-y`): never prompt; defaults are `vite`, no GitHub URL, no extras, all base files, `MIT`, no openings. It requires `--name` and, unless `--license None`, `--holder`.
- Agent flags: `--framework <vite|next>`, `--name <project>`, `--github <url>`, `--extras <shadcn,registry,theme|none>`, `--base-docs <ids|none>`, `--license <MIT|Apache-2.0|BSD-3-Clause|GPL-3.0|Proprietary|None>`, `--holder <name>`, `--no-open`.
- Any supplied flag skips its prompt; remaining values still prompt unless `--yes` is used. Invalid flags fail in English before writing anything.

### Prompt flow

All prompts are in English. The order is:

1. **Framework:** React + Vite or Next.js.
2. **Project name:** validated lowercase name; creates `./<name>` in the current directory. If that directory exists and is empty it is reused; if it has content the CLI stops and never deletes it.
3. **GitHub repository URL (optional):** leave empty for a local-only repository, or enter `https://github.com/<owner>/<repo>`. Trailing `/` and `.git` are removed. Credentials in URLs are rejected.
4. **Extras:** a multiselect with nothing preselected — `shadcn`, `Raulmoracode registry` and `Raulmoracode theme`. Required dependencies cascade automatically (`theme` → `registry` → `shadcn`) and the CLI logs an info note for each implied extra.
5. **Base files:** a multiselect with all options preselected — `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md` and `.editorconfig`. Deselect any file you do not want generated; `AGENTS.md`, `README.md`, `CHANGELOG.md` and `LICENSE` remain in the fixed baseline.
6. **License:** `MIT` (default), `Apache-2.0`, `BSD-3-Clause`, `GPL-3.0`, `Proprietary` (`UNLICENSED`) or `None`.
7. **License holder:** only when the license is not `None`. There is no default value: the prompt has the placeholder `Your name`, and blank answers are rejected.

If a repository URL was provided, access is checked with `git ls-remote` before any file is generated.

The task list then runs:

- `Creating project`
- `Installing dependencies`
- `Configuring workspace`
- `Initializing Git`
- `Configuring remote` (only with a URL)
- `Creating initial commit`
- `Pushing to GitHub` (only with a URL)

Finally the CLI shows a summary (Framework, License, Holder when applicable, Local, GitHub when provided, Extras), then — unless `--no-open` or `--yes` — asks **“Open the project in VS Code?”** and **“Open the project in OpenCode?”** (both default to Yes), and only after both answers have been collected does it open the selected editors. Opening failures produce a warning in English and never fail the run.

### Extras

- **shadcn:** writes `components.json` (new-york, TypeScript, CSS variables, aliases) and `src/lib/utils.ts` with the `cn()` helper, and installs `clsx` + `tailwind-merge` with `pnpm add`. No components are preinstalled; add them later:
  ```bash
  pnpm dlx shadcn@4.21.0 add card
  ```
- **Raulmoracode registry** (implies shadcn): adds the `@raulmoracode` registry to `components.json` (`https://registry.raulmoracode.com/r/{name}.json`), adds the `@components/*`, `@lib/*` and `@hooks/*` tsconfig path aliases, and excludes `@raulmoracode/*` from `minimumReleaseAge` in `pnpm-workspace.yaml`. Registry items work out of the box:
  ```bash
  pnpm dlx shadcn@4.21.0 add @raulmoracode/<component>
  ```
- **Raulmoracode theme** (implies registry and shadcn): runs `pnpm dlx shadcn@4.21.0 add @raulmoracode/theme --yes --overwrite` during creation, removes the shadcn CLI's `src/`-prefixed leftovers, restores the registry path aliases, and adds `tw-animate-css` as a devDependency. The theme tokens land in the Tailwind entry CSS.

Every project (with or without shadcn) gets the standard `@/*` → `src/*` alias for Vite (in `vite.config.ts`, `tsconfig.app.json` and `tsconfig.json`) and Next.js (in `tsconfig.json`).

### License and holder

Choosing a license other than `None` requires a non-blank holder name. The CLI then:

- writes `LICENSE` with the selected license text, the current year and that holder;
- sets `package.json` `license` to `MIT`, `Apache-2.0`, `BSD-3-Clause`, `GPL-3.0` or `UNLICENSED` (Proprietary);
- sets `package.json` `author` to the holder string.

With `None`, no holder is asked, no `LICENSE` file is created, and both `license` and `author` are absent from `package.json`.

### Optional GitHub behavior

- **No URL:** the project is initialized as a local Git repository on `main` with the initial commit. No remote is added, no `ls-remote` runs, no push happens, and `package.json` has no `homepage`/`repository` fields.
- **URL provided:** the CLI validates the URL, checks access with `git ls-remote`, adds `origin`, stages everything, creates `chore: initial project setup`, fetches `origin`, and refuses to push if the remote already contains divergent commits that are not ancestors of the local commit. Otherwise it runs `git push -u origin main` (never `--force`). On success, `package.json` gets `homepage` and `repository`, and the generated `README.md` links the repository. GitHub authentication is whatever Git itself uses (credential helper or SSH). There is no GitHub CLI call, no pull request creation and no branch ruleset setup.

If the push fails, the completed project is kept and the CLI prints the exact retry command. Failures earlier in the task list remove the new project directory only when every file in it was created by this run.

## What the generated project contains

Always included:

- **Official scaffold:** React + Vite (`create-vite@9.2.1`, `react-ts` template) or Next.js (`create-next-app@16.3.6`, App Router, `src/`, `@/*` alias, TypeScript, Biome, pnpm, no Git). The official generator's dependency pins are preserved; the CLI does not rewrite them.
- **Tailwind CSS v4:** CSS-first setup (`@tailwindcss/vite` for Vite, `@tailwindcss/postcss` + `postcss.config.mjs` for Next.js) with a `@theme inline` block mapping the shadcn design tokens.
- **Biome:** `biome.json` with formatting, linting and organize imports; ESLint/Oxlint leftovers removed.
- **Vitest + Testing Library + jsdom:** `vitest.config.ts` with the `@` alias, `src/test/smoke.test.tsx`, `test: "vitest"`.
- **Playwright:** `playwright.config.ts` (Chromium project, `webServer` starts the local framework dev binary directly — `./node_modules/.bin/vite --port <port>` for Vite, `./node_modules/.bin/next dev --port <port>` for Next.js — with the per-framework port), `e2e/smoke.e2e.ts`, `e2e: "playwright test"`.
- **Husky + Commitlint:** executable `.husky/pre-commit` (`pnpm check` and `pnpm test`), `.husky/commit-msg` (`pnpm exec commitlint --edit "$1"`), `commitlint.config.ts` extending `@commitlint/config-conventional`, and `prepare: "husky"` added after dependencies are installed.
- **OpenCode:** `.opencode/opencode.json` pointing at the `@raulmoracode` skills catalog (`https://raulmoracode.github.io/raulmoracode-skills/`). `.gitignore` keeps `.opencode/` and `.env.example` trackable while ignoring `.env` and `.env.*`.
- **`pnpm-workspace.yaml`:** `minimumReleaseAge: 10080` plus sorted `minimumReleaseAgeExclude` entries collected from `pnpm list --depth Infinity --json` after installation (plus `@raulmoracode/*` when the registry extra is selected).
- **`pnpm-lock.yaml`** (the official generator pins and pnpm-added ranges are kept; no exact-pin normalization is applied).
- **English project docs:** a short `README.md` (title, optional repository link, stack line, requirements, quick start, scripts table, Playwright browser note) and a template `AGENTS.md` notice pointing at `@raulmoracode/create` and `.opencode/opencode.json` are always written. `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md` and `.editorconfig` are generated only when selected in the base-files prompt (all selected by default).
- **`CHANGELOG.md`:** Keep a Changelog skeleton with `## [Unreleased]`.
- **`LICENSE`:** per the selected license and holder (unless `None`).
- **`.github/workflows/ci.yml`:** Node 24, pnpm 12.6.0, frozen install, `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, Playwright Chromium install and `pnpm e2e` on pushes and pull requests.
- **Git repository on `main`** with the initial commit (`chore: initial project setup`); remote and push only when a URL was given.

Framework specifics:

- **React + Vite:** `vite.config.ts` (React + Tailwind plugins and `@` alias), `src/index.css`, cleared `public/` and `src/assets/`, minimal `src/App.tsx` rendering `hello`, empty `src/App.css`, `@/*` paths in both tsconfigs.
- **Next.js:** `src/app/globals.css`, `postcss.config.mjs`, minimal `src/app/page.tsx` rendering `hello`, `src/app/error.tsx` (client component named `ErrorPage`) and `src/app/not-found.tsx` (file conventions using only built-in Tailwind utilities); `page.module.css` and `CLAUDE.md` removed.

### Scripts in a generated project

| Script | React + Vite | Next.js |
| --- | --- | --- |
| `pnpm dev` | `vite` | `next dev` |
| `pnpm build` | `tsc -b && vite build` | `next build` |
| `pnpm start` | — | `next start` |
| `pnpm typecheck` | `tsc -b` | `next typegen && tsc --noEmit` |
| `pnpm check` | `biome check .` | `biome check .` |
| `pnpm format` | `biome format --write .` | `biome format --write .` |
| `pnpm lint` | `biome lint .` | `biome lint .` |
| `pnpm test` | `vitest` | `vitest` |
| `pnpm e2e` | `playwright test` | `playwright test` |
| `prepare` | `husky` | `husky` |

`pnpm test` starts Vitest in watch mode locally (`CI=true pnpm test` or `pnpm test --run` runs once). `pnpm e2e` requires a local browser: run `pnpm exec playwright install` once (CI installs Chromium automatically).

## Releases

The release policy is documented in [`docs/RELEASING.md`](docs/RELEASING.md): SemVer derived from the public contract, `latest` for stable releases and `next` for release candidates, immutable version identity across `package.json`, tag and changelog, gated publishing from `v*` tags, and fix-forward rollback (never unpublish or reuse a version). `2.0.0` is the current stable release; `1.5.1` remains the last stable 1.x release for rollback. Repository workflows: CI on `main` pushes and pull requests (validation plus one E2E job per framework), a scheduled observe-only E2E matrix every Monday at 06:00 UTC, and npm publishing on `v*` tags via `.github/workflows/publish.yml`.

## Development (this repository)

```bash
pnpm install
pnpm build       # tsdown -> single bundled dist/index.js
pnpm typecheck   # tsc --noEmit
pnpm check       # biome check .
pnpm format      # biome format --write .
pnpm lint        # biome lint .
pnpm test        # vitest run (offline tests; opt-in E2E is skipped)
```

End-to-end tests require Node 24 + network and one framework at a time:

```bash
E2E_FRAMEWORK=vite pnpm test --run tests/e2e.test.ts
E2E_FRAMEWORK=next pnpm test --run tests/e2e.test.ts
```

The CLI is bundled into a single minified `dist/index.js` with tsdown (Rolldown); the published package has no runtime dependencies because the prompt, command, flag and color libraries are bundled at build time. The source is organized by layer: `src/cli/` (orchestration and Clack output), `src/prompts/` (interaction), `src/frameworks/` (Vite/Next differences), `src/generators/` (project configuration steps), `src/config/` (pure templates), `src/git/` (Git arg builders and wrappers) and `src/utils/` (`exec`, `filesystem`, `validation`). See [`docs/PROJECT_SPEC.md`](docs/PROJECT_SPEC.md) and [`AGENTS.md`](AGENTS.md) for the full reference. See [`ARCHITECTURE.md`](ARCHITECTURE.md) for the codebase map, [`CONTRIBUTING.md`](CONTRIBUTING.md) for the development workflow, [`SECURITY.md`](SECURITY.md) to report vulnerabilities privately, and [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) for community expectations.

## License

[MIT](LICENSE)
