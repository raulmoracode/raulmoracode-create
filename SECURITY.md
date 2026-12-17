# Security Policy

## Supported versions

Security fixes are provided for the latest published major version of `@raulmoracode/create`. The `1.x` line is frozen at `1.5.1` and receives only critical hotfixes, as described in [`docs/RELEASING.md`](docs/RELEASING.md).

## Reporting a vulnerability

Do **not** open a public issue for a security vulnerability. Report it privately through GitHub Security Advisories:

https://github.com/raulmoracode/raulmoracode-create/security/advisories/new

Please include:

- the affected CLI version (`raulmoracode-create --version`) and your operating system/Node.js version;
- a clear description of the vulnerability and its impact;
- minimal reproduction steps or a proof of concept;
- any suggested mitigation or fix.

Do not include real credentials, tokens, personal data or production URLs. Use placeholders or redact secrets; if a secret was exposed, rotate it immediately.

You can expect an initial acknowledgement and a best-effort assessment. Please allow time for a fix and a coordinated disclosure before publishing details.

## Scope

This policy covers the `@raulmoracode/create` CLI package and its source in this repository.

Generated projects are standalone repositories with their own dependency trees and configuration. They are not managed or updated by this CLI, so vulnerabilities in the third-party packages of a generated project should be reported upstream to those projects (or through the generated project's own security policy).

There is no token-based preflight and generated projects contain no `.npmrc` or private integrations; the CLI only uses local tools (`pnpm`, `git`, and the optional `code`/`opencode` commands for opening the project).
