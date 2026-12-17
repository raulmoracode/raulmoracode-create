# CLI reference

Binary: `raulmoracode-create` (npm package `@raulmoracode/create`). Creation-only: there are no subcommands; unknown flags and positional arguments are ignored.

## Flags

| Flag | Type | Behavior |
|---|---|---|
| `--yes`, `-y` | boolean | Non-interactive mode: never prompt. Defaults: `vite`, empty GitHub URL, no extras, all base files, `MIT`, no openings. Requires `--name` and (unless `--license None`) `--holder`. |
| `--no-open` | boolean | Skip both open confirmations and open nothing (also in interactive mode). |
| `--framework <vite\|next>` | string | Skips the framework prompt. Invalid value fails before writing. |
| `--name <project>` | string | Skips the project-name prompt. Same validation as the prompt: lowercase letters/digits/`._~-`, max 214 chars, cannot start with `.`/`_`, no surrounding whitespace, reserved names rejected. |
| `--github <url>` | string | Skips the optional GitHub URL prompt. Empty string means local-only. Validated as `https://github.com/<owner>/<repo>` (no credentials); trailing `/` and `.git` stripped. |
| `--extras <list>` | string | Comma-separated `shadcn`, `registry`, `theme` (case-insensitive) or `none`/empty. Cascade theme → registry → shadcn applies and its English notes are printed. |
| `--base-docs <list>` | string | Comma-separated `codeOfConduct`, `contributing`, `security`, `architecture`, `editorconfig` (ids or file names, case-insensitive) or `none`/empty. |
| `--license <name>` | string | `MIT`, `Apache-2.0`, `BSD-3-Clause`, `GPL-3.0`, `Proprietary`/`UNLICENSED` or `None` (case-insensitive). |
| `--holder <name>` | string | License holder; trimmed and required non-blank when the license is not `None`. |
| `--verbose` | boolean | Stream stdout/stderr of every external command. |
| `--help`, `-h` | boolean | Print English help and exit `0`. |
| `--version`, `-V` | boolean | Print the version from `package.json` and exit `0`. (`-v` is not an alias.) |

## Interactive prompt order and defaults

1. Framework — `React + Vite` (default) or `Next.js`.
2. Project name.
3. GitHub repository URL — optional; empty means local-only.
4. Extras multiselect — nothing preselected (`shadcn`, `Raulmoracode registry`, `Raulmoracode theme`; cascade theme → registry → shadcn).
5. Base files multiselect — all preselected (`CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ARCHITECTURE.md`, `.editorconfig`).
6. License — `MIT` default, `Apache-2.0`, `BSD-3-Clause`, `GPL-3.0`, `Proprietary` (`UNLICENSED`), `None`.
7. License holder — only when license is not `None`; no default, placeholder `Your name`, blank rejected.
8. After creation: `Open the project in VS Code?` and `Open the project in OpenCode?` (Yes default), both collected before opening anything.

Any supplied flag skips its prompt; `--yes` additionally skips all remaining prompts using the defaults above.

## Tasks and outputs

Task titles, in order: `Creating project`, `Installing dependencies`, `Configuring workspace`, `Initializing Git`, optional `Configuring remote` (only with a GitHub URL), `Creating initial commit`, optional `Pushing to GitHub` (only with a GitHub URL).

On success the CLI prints the summary (`Framework`, `License`, `Holder` when present, `Local`, `GitHub` when present, `Extras`) and exits `0`.

## Errors and exit codes

- Invalid flag values or missing `--name`/`--holder` under `--yes`: English error, exit `1`, nothing written.
- Preflights: Node >= 24, pnpm available, git available with `user.name`/`user.email`; failures are English and exit `1`.
- Non-empty destination directory: refuses without deleting content, exit `1`.
- GitHub URL provided: `git ls-remote` is checked before writing; divergent remote commits abort without pushing; never `--force`.
- Task failure: removes `./<name>` only when everything in it was created by this run; a push failure keeps the complete local project and prints the retry command.
- Prompt cancellation (`Esc`/Ctrl+C) exits `0` with `Operation cancelled.`; signal cancellation during a task exits `130`.

## Examples

```bash
# Fully non-interactive Vite project with GitHub push
raulmoracode-create --yes --framework vite --name my-app \
  --github https://github.com/owner/my-app --license MIT \
  --holder "Jane Doe" --no-open

# Next.js with theme (cascades registry + shadcn), no docs except README/AGENTS
raulmoracode-create --yes --framework next --name portal \
  --extras theme --base-docs none --license Proprietary \
  --holder "Acme Inc" --no-open
```
