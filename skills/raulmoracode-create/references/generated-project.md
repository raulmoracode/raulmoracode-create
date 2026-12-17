# Generated project reference

The CLI scaffolds with the official generator (`create-vite@9.2.1 --template react-ts` or `create-next-app@16.3.6` with `--ts --app --src-dir --import-alias "@/*" --biome --use-pnpm --disable-git --yes`) and then applies a fixed baseline plus opt-in extras.

## Fixed baseline

- TypeScript, Tailwind CSS v4 (`@tailwindcss/vite` on Vite; `@tailwindcss/postcss` + `postcss.config.mjs` on Next.js), Biome (`biome.json`), Vitest + Testing Library + jsdom (`vitest.config.ts`, `src/test/smoke.test.tsx`), Playwright (`playwright.config.ts`, `e2e/smoke.e2e.ts`, `e2e` script).
- Husky + Commitlint: executable `.husky/pre-commit` (`pnpm check`, `pnpm test`), `.husky/commit-msg` (`pnpm exec commitlint --edit "$1"`), `commitlint.config.ts`, `prepare: "husky"` added after installs.
- `.opencode/opencode.json` (skills catalog), `.env.example`, `.gitignore` (keeps `.opencode/` and `.env.example` trackable), `CHANGELOG.md`, `LICENSE` (unless license is `None`).
- `AGENTS.md` template notice and short `README.md` are always written.
- Selected base files (all selected by default): `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md`, `.editorconfig`.
- `.github/workflows/ci.yml`: Node 24, pnpm 12.6.0, frozen install, `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, Playwright Chromium install, `pnpm e2e`.
- `pnpm-workspace.yaml` written after installs: `minimumReleaseAge: 10080` plus sorted `minimumReleaseAgeExclude` entries from `pnpm list --depth Infinity --json` (plus `@raulmoracode/*` only with the registry extra).
- No CLI-owned project metadata, no forced `engines`/`packageManager`/`.nvmrc`, no exact-pin normalization: official generator pins are preserved, CLI-added packages use standard pnpm ranges, `pnpm-lock.yaml` is kept.

## Extras cascade

| Extra | Effect |
|---|---|
| `shadcn` | `components.json` (full standard config), `src/lib/utils.ts` with `cn()`, standard `@/*` aliases, `clsx` + `tailwind-merge` |
| `registry` (implies `shadcn`) | `registries["@raulmoracode"] = "https://registry.raulmoracode.com/r/{name}.json"` in `components.json`, `@components/*`/`@lib/*`/`@hooks/*` tsconfig aliases, `@raulmoracode/*` excluded from `minimumReleaseAge` |
| `theme` (implies `registry` → `shadcn`) | runs `pnpm dlx shadcn@4.21.0 add @raulmoracode/theme --yes --overwrite`, removes shadcn CLI leftovers, restores registry aliases, adds `tw-animate-css` devDependency |

## License and holder

- `MIT` (default), `Apache-2.0`, `BSD-3-Clause`, `GPL-3.0`, `Proprietary` (`UNLICENSED`), `None`.
- Non-`None`: `LICENSE` contains the chosen license text with `Copyright (c) <current year> <holder>`; `package.json` gets `license` and `author: <holder>`.
- `None`: no holder prompt, no `LICENSE`, and `license`/`author` are absent from `package.json`.

## Git and GitHub

- Always: `git init`, `git branch -M main`, `pnpm exec husky`, `git add .`, `git commit -m "chore: initial project setup"`.
- No GitHub URL: no `ls-remote`, no remote, no push; no `homepage`/`repository` in `package.json`; no repository link in `README.md`.
- With GitHub URL: `git ls-remote` preflight, `git remote add origin <url>`, `git fetch origin` divergence check (aborts on divergent commits without destructive push), then `git push -u origin main` (never `--force`). `package.json` gets `homepage`/`repository` and README links the repository.
- No GitHub CLI, tokens, branch protection or pull request creation.

## Scripts in the generated project

`dev`, `build`, `typecheck`, `check`, `format`, `lint`, `test` (`vitest`), `e2e` (`playwright test`), `prepare` (`husky`); Next.js also has `start` (`next start`). `pnpm test` is watch mode locally (`CI=true pnpm test` or `pnpm test --run` runs once). Local `pnpm e2e` needs `pnpm exec playwright install`.

## Openings

After the summary, the CLI asks `Open the project in VS Code?` and `Open the project in OpenCode?` (Yes default) and only after both answers runs `code -n <dir>` and/or a new terminal window with `opencode <dir>` (macOS `osascript`/Terminal, Linux ordered terminal emulators, Windows `wt`/`cmd`). Failures warn in English and do not fail creation. `--no-open` skips both prompts; `--yes` skips them too.
