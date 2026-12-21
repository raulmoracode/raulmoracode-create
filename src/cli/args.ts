import { createRequire } from "node:module";
import mri from "mri";
import pc from "picocolors";

const require = createRequire(import.meta.url);

function readVersion(): string {
  // Source/tests resolve ../../package.json (src/cli -> repo root); the bundled
  // dist/index.js resolves ../package.json (dist -> package root).
  let lastError: unknown;
  for (const candidate of ["../../package.json", "../package.json"]) {
    try {
      const packageJson = require(candidate) as { version?: unknown };
      if (typeof packageJson.version === "string" && packageJson.version) {
        return packageJson.version;
      }
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error("Could not read the version from package.json", {
    cause: lastError,
  });
}

/** Single source of truth: `package.json`. */
export const VERSION: string = readVersion();

export interface CliArgs {
  help: boolean;
  version: boolean;
  verbose: boolean;
  yes: boolean;
  noOpen: boolean;
  framework?: string;
  name?: string;
  github?: string;
  extras?: string;
  baseDocs?: string;
  license?: string;
  holder?: string;
}

interface ParsedArgs {
  help?: boolean;
  h?: boolean;
  version?: boolean;
  V?: boolean;
  verbose?: boolean;
  yes?: boolean;
  y?: boolean;
  open?: boolean;
  framework?: string;
  name?: string;
  github?: string;
  extras?: string;
  "base-docs"?: string;
  license?: string;
  holder?: string;
}

export function parseArgs(argv: string[]): CliArgs {
  const parsed = mri<ParsedArgs>(argv, {
    boolean: ["help", "h", "version", "V", "verbose", "yes", "y", "open"],
    string: [
      "framework",
      "name",
      "github",
      "extras",
      "base-docs",
      "license",
      "holder",
    ],
    alias: { h: "help", V: "version", y: "yes" },
  });
  const args: CliArgs = {
    help: Boolean(parsed.help),
    version: Boolean(parsed.version),
    verbose: Boolean(parsed.verbose),
    yes: Boolean(parsed.yes),
    noOpen: parsed.open === false,
  };
  if (typeof parsed.framework === "string") {
    args.framework = parsed.framework;
  }
  if (typeof parsed.name === "string") {
    args.name = parsed.name;
  }
  if (typeof parsed.github === "string") {
    args.github = parsed.github;
  }
  if (typeof parsed.extras === "string") {
    args.extras = parsed.extras;
  }
  if (typeof parsed["base-docs"] === "string") {
    args.baseDocs = parsed["base-docs"];
  }
  if (typeof parsed.license === "string") {
    args.license = parsed.license;
  }
  if (typeof parsed.holder === "string") {
    args.holder = parsed.holder;
  }
  return args;
}

export function helpText(): string {
  return [
    `raulmoracode-create v${VERSION} — scaffolds React + Vite / Next.js projects.`,
    "",
    pc.bold("Usage:"),
    "  raulmoracode-create [options]",
    "",
    pc.bold("Options:"),
    "  --verbose          Print the output of every external command.",
    "  --yes, -y          Non-interactive mode: never prompt (requires --name and,",
    "                     unless --license None, --holder). Defaults: vite, no",
    "                     extras, all base files, MIT, no GitHub, no openings.",
    "  --no-open          Skip both open prompts and open nothing.",
    "  --framework <name> Framework: vite or next.",
    "  --name <project>   Project name.",
    "  --github <url>     Optional GitHub repository URL (empty string for none).",
    "  --extras <list>    Comma-separated extras: shadcn, registry, theme or none.",
    "  --base-docs <list> Comma-separated base files: codeOfConduct, contributing,",
    "                     security, architecture, editorconfig or none.",
    "  --license <name>   MIT, Apache-2.0, BSD-3-Clause, GPL-3.0, Proprietary or None.",
    "  --holder <name>    License holder (required unless license is None).",
    "  -h, --help         Show this help message.",
    "  -V, --version      Show the installed version.",
    "",
    pc.bold("Examples:"),
    "  raulmoracode-create",
    "  raulmoracode-create --verbose",
    '  raulmoracode-create --yes --name my-app --framework next --license MIT --holder "Jane Doe" --no-open',
    "  raulmoracode-create --name my-app --extras shadcn,registry --base-docs contributing,security",
    "",
  ].join("\n");
}

export function printHelp(): void {
  console.log(helpText());
}
