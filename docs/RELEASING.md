# Releasing `@raulmoracode/create`

This document is the authoritative policy for versions, releases, publishing and
rollback of the CLI package. The publish workflow and `CHANGELOG.md` enforce it.

## 1. SemVer is the contract

| Change | Version bump |
| --- | --- |
| Breaks the contract: removes commands or flags, changes the generated project or expected behavior | MAJOR |
| New backward-compatible capability (option, command, optional technology, new file that does not break users) | MINOR |
| Fixes existing behavior without adding capabilities | PATCH |

The classification comes from the real diff and the public contract, not from the
commit prefix. When in doubt, choose the higher version and justify it in the
changelog.

## 2. Cadence and channels

- One planned release per coherent cut (weekly or per milestone), never per PR or
  commit. Changes accumulate under `## [Unreleased]` in `CHANGELOG.md`.
- A hotfix is only for a visible, bounded regression in the latest published line:
  only the fix, never features or refactors.
- Do not publish two versions on the same day unless it is a real hotfix.
- Dist-tags:
  - `latest`: stable releases only (`X.Y.Z`).
  - `next`: pre-releases (`X.Y.Z-rc.N`). A pre-release tag never updates `latest`.
- A major release (e.g. `2.0.0`) is first published as an RC on `next`, validated by
  installing it from npm, and then published as stable on `latest`.

## 3. Immutable release identity

A release has exactly one identity:

- version `X.Y.Z` in `package.json` (single source of truth; `VERSION` in the CLI is
  derived from it at runtime),
- annotated tag `vX.Y.Z` on a commit of `main`,
- section `## [X.Y.Z] - YYYY-MM-DD` in `CHANGELOG.md`,
- the same artifact built once in CI.

Never reuse a version, move a tag or overwrite a tarball. A mistake is fixed with a
new version.

## 4. Branch, PR and commit convention

- Branch: `release/<issue>-X.Y.Z` (or `release/X.Y.Z` when no issue is involved).
- One release pull request titled `chore(release): X.Y.Z` containing:
  - the version bump in `package.json`,
  - `CHANGELOG.md`: move `[Unreleased]` to `[X.Y.Z] - YYYY-MM-DD`, leave
    `Unreleased` empty, update the comparison links,
  - version references in docs.
- After the PR is merged to `main` with the required checks green and an approving review: create the annotated tag `vX.Y.Z`
  on that commit and push it. Pushing the tag triggers
  `.github/workflows/publish.yml`. Pushing a tag and publishing require explicit
  authorization.

## 5. Publish workflow gates

`.github/workflows/publish.yml` refuses to publish unless all of these hold:

1. The tag matches `vX.Y.Z` or `vX.Y.Z-rc.N`.
2. The tag, `package.json` and the compiled CLI (`dist/index.js --version`) report the
   same version.
3. The version does not already exist on npm.
4. `CHANGELOG.md` contains a `## [<version>]` section.
5. The tagged commit is an ancestor of `main` and the required CI checks
   (`validate`, `e2e-vite`, `e2e-next`) are green on that commit.
6. Frozen install, typecheck, build and tests pass; the dist entry point keeps its
   shebang and `VERSION`; the tarball ships `dist`, `package.json`, `README.md` and `LICENSE`;
   the tarball SHA-256 is recorded.
7. The package is published with `--tag latest` (stable) or `--tag next`
   (pre-release).
8. After publishing: `gitHead` on npm equals the tagged commit, and a clean install
   from npm answers `--version` with the released version and `--help` with the usage
   text.
9. The job summary records version, tag, commit, tarball checksum, dist-tag and
   result, and a GitHub Release is created from the changelog section.

## 6. Checklist

```bash
# 1. Prepare the release on a branch (release/<issue>-X.Y.Z)
#    - bump package.json version
#    - move [Unreleased] to [X.Y.Z] - YYYY-MM-DD in CHANGELOG.md
#    - update version references in docs
pnpm check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
# 2. Open the release PR, wait for green CI, merge it
# 3. Tag and push (explicit authorization required)
git fetch origin
git switch main && git pull --ff-only
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
# 4. Watch the publish workflow and verify the release
gh run list --workflow publish.yml --limit 1
npm view @raulmoracode/create@X.Y.Z version dist-tags gitHead
npm view @raulmoracode/create dist-tags
```

For a release candidate, publish `X.Y.Z-rc.N` first (tag `vX.Y.Z-rc.N`), install it
from `next`, validate it, then repeat the stable step with `vX.Y.Z`.

## 7. Post-release verification

- Confirm `npm view @raulmoracode/create@X.Y.Z dist-tags`, `gitHead` and the tarball.
- Confirm the previous version is still installable.
- Confirm the GitHub Release carries the changelog notes.

## 8. Rollback

Never unpublish and never reuse a version: the history stays in the tag, the
changelog and npm.

1. Point `latest` back to the previous good version:
   ```bash
   npm dist-tag add @raulmoracode/create@<previous> latest
   ```
2. Deprecate the bad version with an actionable message:
   ```bash
   npm dist-tag rm @raulmoracode/create@<bad> latest   # if it still points there
   npm deprecate @raulmoracode/create@<bad> "Use <previous>; fixed in <next>."
   ```
3. Fix forward and publish a new version with the appropriate bump.

For a bad pre-release, move `next` to the previous RC or to the stable release with
`npm dist-tag add`, and deprecate the bad RC.

## 9. Current policy state

- `1.5.1` is frozen as the last stable release of the 1.x line. Only critical hotfixes
  are published on 1.x.
- The next release is `2.0.0` (breaking change: removal of `upgrade`, `doctor`,
  `--check`, `--dry-run` and `--adopt`, and the minimal standalone scaffolder pivot
  with selectable base files, bundled CLI and non-interactive flags).
- The historical 1.0.0/1.0.1 incident (`1.0.0` published without a tag and
  deprecated, `1.0.1` unpublished) is recorded in `CHANGELOG.md` and is not rewritten.
