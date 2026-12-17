import { createRequire } from "node:module";
import mri from "mri";
import pc from "picocolors";

const require = createRequire(import.meta.url);
const packageJson = require("../../package.json") as { version: string };

/** Single source of truth: `package.json`. */
export const VERSION: string = packageJson.version;

export interface CliArgs {
  help: boolean;
  version: boolean;
  verbose: boolean;
}

interface ParsedArgs {
  help?: boolean;
  h?: boolean;
  version?: boolean;
  V?: boolean;
  verbose?: boolean;
}

export function parseArgs(argv: string[]): CliArgs {
  const parsed = mri<ParsedArgs>(argv, {
    boolean: ["help", "h", "version", "V", "verbose"],
    alias: { h: "help", V: "version" },
  });
  return {
    help: Boolean(parsed.help),
    version: Boolean(parsed.version),
    verbose: Boolean(parsed.verbose),
  };
}

export function helpText(): string {
  return [
    `raulmoracode-create v${VERSION} — scaffolds React + Vite / Next.js projects.`,
    "",
    pc.bold("Usage:"),
    "  raulmoracode-create [options]",
    "",
    pc.bold("Options:"),
    "  --verbose        Print the output of every external command.",
    "  -h, --help       Show this help message.",
    "  -V, --version    Show the installed version.",
    "",
    pc.bold("Examples:"),
    "  raulmoracode-create",
    "  raulmoracode-create --verbose",
    "",
  ].join("\n");
}

export function printHelp(): void {
  console.log(helpText());
}
