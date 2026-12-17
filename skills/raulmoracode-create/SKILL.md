---
name: raulmoracode-create
description: >-
  Guides use of the raulmoracode-create CLI to scaffold standalone React + Vite
  or Next.js projects non-interactively. Covers flags, defaults, prompts, the
  generated baseline, optional shadcn extras, base-file selection, license and
  holder rules, optional GitHub push and editor openings.
license: MIT
---

# raulmoracode-create

`@raulmoracode/create` is a creation-only CLI that scaffolds a standalone React + Vite or Next.js project. For agents, run it non-interactively with `--yes` and explicit flags instead of driving Clack prompts.

**IMPORTANT:** Read [`references/cli.md`](references/cli.md) for every flag, prompt default and error rule, and [`references/generated-project.md`](references/generated-project.md) for exactly what the generated project contains.

## Quick start (non-interactive)

```bash
raulmoracode-create --yes \
  --framework vite \
  --name my-app \
  --license MIT \
  --holder "Jane Doe" \
  --no-open
```

- `--yes` never prompts. Defaults: framework `vite`, no GitHub URL, no extras, all base files, license `MIT`, no editor/terminal openings.
- `--yes` requires `--name <project>` and, unless `--license None` is used, `--holder <name>`.
- Supplying an individual flag skips only its prompt; the remaining values still prompt unless `--yes` is set.
- Invalid flags fail fast with an English error and exit code `1` before any file is written.

## Common agent invocations

```bash
# Next.js with the Raulmoracode registry (implies shadcn), local-only
raulmoracode-create --yes --framework next --name dashboard \
  --license Apache-2.0 --holder "Acme Inc" --extras registry --no-open

# Minimal docs: only CONTRIBUTING.md and .editorconfig; no license file
raulmoracode-create --yes --name scratch --license None \
  --base-docs contributing,editorconfig --no-open

# Interactive mode without opening windows
raulmoracode-create --no-open
```

## Flags at a glance

| Flag | Value |
|---|---|
| `--yes`, `-y` | Never prompt; use defaults for omitted values |
| `--no-open` | Skip both open confirmations and open nothing |
| `--framework <name>` | `vite` or `next` |
| `--name <project>` | Validated project directory name |
| `--github <url>` | Optional `https://github.com/<owner>/<repo>`; empty string means local-only |
| `--extras <list>` | Comma-separated `shadcn`, `registry`, `theme`, or `none` |
| `--base-docs <list>` | Comma-separated `codeOfConduct`, `contributing`, `security`, `architecture`, `editorconfig`, or `none` |
| `--license <name>` | `MIT`, `Apache-2.0`, `BSD-3-Clause`, `GPL-3.0`, `Proprietary`, `None` |
| `--holder <name>` | Required unless license is `None`; trimmed, non-blank |
| `--verbose` | Print output of every external command |
| `--help`, `-h` | Show English help |
| `--version`, `-V` | Show installed version |

## After creation

The CLI creates `./<name>`, installs dependencies, configures the workspace, initializes Git on `main`, creates `chore: initial project setup` and, only with `--github`, pushes to `origin`. Verify with:

```bash
cd my-app
pnpm check
pnpm typecheck
pnpm test
pnpm build
```

## References

- [`references/cli.md`](references/cli.md) — complete CLI flag, prompt and exit-code reference.
- [`references/generated-project.md`](references/generated-project.md) — generated files, fixed baseline, extras cascade, licenses, Git and opening behavior.
