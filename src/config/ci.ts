/** Name of the CI job in the generated `.github/workflows/ci.yml`. */
export const CI_VALIDATE_JOB = "validate";

export function ciWorkflowYaml(): string {
  return [
    "name: CI",
    "",
    "on:",
    "  push:",
    "  pull_request:",
    "",
    "permissions:",
    "  contents: read",
    "",
    "jobs:",
    `  ${CI_VALIDATE_JOB}:`,
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - uses: actions/checkout@v4",
    "",
    "      - uses: pnpm/action-setup@v4",
    "        with:",
    "          version: 12.6.0",
    "",
    "      - uses: actions/setup-node@v4",
    "        with:",
    "          node-version: 24",
    "          cache: pnpm",
    "",
    "      - run: pnpm install --frozen-lockfile",
    "      - run: pnpm check",
    "      - run: pnpm typecheck",
    "      - run: pnpm test",
    "      - run: pnpm build",
    "      - run: pnpm exec playwright install --with-deps chromium",
    "      - run: pnpm e2e",
    "",
  ].join("\n");
}
