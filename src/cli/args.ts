import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const packageJson = require("../../package.json") as { version: string };

/** Single source of truth: `package.json`. */
export const VERSION: string = packageJson.version;

export type CliCommand = "create" | "upgrade" | "doctor";

export interface CliArgs {
  command: CliCommand;
  help: boolean;
  version: boolean;
  verbose: boolean;
  check: boolean;
  adopt: boolean;
}

export function parseArgs(argv: string[]): CliArgs {
  const positional = argv.filter((arg) => !arg.startsWith("-"));
  const command = positional[0];
  return {
    command: command === "upgrade" || command === "doctor" ? command : "create",
    help: argv.includes("--help") || argv.includes("-h"),
    version: argv.includes("--version") || argv.includes("-V"),
    verbose: argv.includes("--verbose"),
    check: argv.includes("--check") || argv.includes("--dry-run"),
    adopt: argv.includes("--adopt"),
  };
}

export function helpText(): string {
  return [
    `raulmoracode-create v${VERSION} — scaffolds React + Vite / Next.js projects.`,
    "",
    "Usage:",
    "  raulmoracode-create [options]           Create a new project",
    "  raulmoracode-create upgrade [options]   Upgrade the current project to this CLI version (opens a pull request)",
    "  raulmoracode-create doctor              Diagnose the current project without touching it",
    "",
    "Options:",
    "  --verbose        Print the output of every external command.",
    "  --check, --dry-run",
    "                   (upgrade only) Show the planned upgrade without touching the project.",
    "                   Exits 1 when changes are pending, 0 when the project is up to date.",
    "  --adopt          (upgrade only) Adopt a project created before raulmoracode.json (1.0.8),",
    "                   which has no manifest: the CLI builds one from the current state.",
    "  -h, --help       Show this help message.",
    "  -V, --version    Show the installed version.",
    "",
    "Examples:",
    "  raulmoracode-create",
    "  raulmoracode-create --verbose",
    "  raulmoracode-create upgrade",
    "  raulmoracode-create upgrade --check",
    "  raulmoracode-create doctor",
    "",
  ].join("\n");
}

export function printHelp(): void {
  console.log(helpText());
}
