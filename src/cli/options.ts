import {
  BASE_DOC_IDS,
  type BaseDocId,
  type BaseDocsSelection,
} from "../config/base-docs.js";
import {
  type ExtrasSelection,
  NO_EXTRAS,
  type ResolvedExtrasSelection,
  resolveExtrasSelection,
} from "../config/extras.js";
import { type LicenseChoice, licenseDisplayName } from "../config/license.js";
import {
  type Framework,
  isFramework,
  validateGitHubUrl,
  validateLicenseHolder,
  validateProjectName,
} from "../utils/validation.js";
import type { CliArgs } from "./args.js";

export interface FlagInputs {
  framework?: Framework;
  projectName?: string;
  githubUrl?: string;
  extras?: ResolvedExtrasSelection;
  baseDocs?: BaseDocsSelection;
  license?: LicenseChoice;
  holder?: string;
}

export function parseFrameworkFlag(value: string): Framework {
  const normalized = value.trim().toLowerCase();
  if (!isFramework(normalized)) {
    throw new Error(
      `Invalid --framework "${value}". Expected "vite" or "next".`,
    );
  }
  return normalized;
}

export function parseProjectNameFlag(value: string): string {
  const trimmed = value.trim();
  const result = validateProjectName(trimmed);
  if (!result.valid) {
    throw new Error(result.error ?? `Invalid --name "${value}".`);
  }
  return trimmed;
}

export function parseGitHubUrlFlag(value: string): string {
  const raw = value.trim();
  if (raw.length === 0) {
    return "";
  }
  const normalized = raw.replace(/\/+$/, "").replace(/\.git$/, "");
  const result = validateGitHubUrl(normalized);
  if (!result.valid) {
    throw new Error(result.error ?? `Invalid --github "${value}".`);
  }
  return normalized;
}

export function parseExtrasFlag(value: string): ResolvedExtrasSelection {
  const raw = value.trim();
  if (raw.length === 0 || raw.toLowerCase() === "none") {
    return resolveExtrasSelection(NO_EXTRAS);
  }
  const selection: ExtrasSelection = { ...NO_EXTRAS };
  for (const part of raw.split(",")) {
    const item = part.trim().toLowerCase();
    if (item.length === 0) {
      continue;
    }
    if (item === "shadcn" || item === "registry" || item === "theme") {
      selection[item] = true;
      continue;
    }
    throw new Error(
      `Invalid --extras item "${part.trim()}". Expected shadcn, registry, theme or none.`,
    );
  }
  return resolveExtrasSelection(selection);
}

const BASE_DOC_ALIASES: Record<string, BaseDocId> = {
  codeofconduct: "codeOfConduct",
  "code-of-conduct": "codeOfConduct",
  "code_of_conduct.md": "codeOfConduct",
  contributing: "contributing",
  "contributing.md": "contributing",
  security: "security",
  "security.md": "security",
  architecture: "architecture",
  "architecture.md": "architecture",
  editorconfig: "editorconfig",
  ".editorconfig": "editorconfig",
};

export function parseBaseDocsFlag(value: string): BaseDocsSelection {
  const selection = Object.fromEntries(
    BASE_DOC_IDS.map((id) => [id, false]),
  ) as BaseDocsSelection;
  const raw = value.trim();
  if (raw.length === 0 || raw.toLowerCase() === "none") {
    return selection;
  }
  for (const part of raw.split(",")) {
    const item = part.trim().toLowerCase();
    if (item.length === 0) {
      continue;
    }
    const id = BASE_DOC_ALIASES[item];
    if (id === undefined) {
      throw new Error(
        `Invalid --base-docs item "${part.trim()}". Expected ${BASE_DOC_IDS.join(", ")} or none.`,
      );
    }
    selection[id] = true;
  }
  return selection;
}

export function parseLicenseFlag(value: string): LicenseChoice {
  const normalized = value.trim().toLowerCase();
  switch (normalized) {
    case "mit":
      return "MIT";
    case "apache-2.0":
      return "Apache-2.0";
    case "bsd-3-clause":
      return "BSD-3-Clause";
    case "gpl-3.0":
      return "GPL-3.0";
    case "proprietary":
    case "unlicensed":
      return "UNLICENSED";
    case "none":
      return "none";
    default:
      throw new Error(
        `Invalid --license "${value}". Expected MIT, Apache-2.0, BSD-3-Clause, GPL-3.0, Proprietary or None.`,
      );
  }
}

export function parseHolderFlag(value: string): string {
  const trimmed = value.trim();
  const result = validateLicenseHolder(trimmed);
  if (!result.valid) {
    throw new Error(result.error ?? "The license holder cannot be empty.");
  }
  return trimmed;
}

export function parseFlagInputs(cli?: CliArgs): FlagInputs {
  const flags: FlagInputs = {};
  if (cli?.framework !== undefined) {
    flags.framework = parseFrameworkFlag(cli.framework);
  }
  if (cli?.name !== undefined) {
    flags.projectName = parseProjectNameFlag(cli.name);
  }
  if (cli?.github !== undefined) {
    flags.githubUrl = parseGitHubUrlFlag(cli.github);
  }
  if (cli?.extras !== undefined) {
    flags.extras = parseExtrasFlag(cli.extras);
  }
  if (cli?.baseDocs !== undefined) {
    flags.baseDocs = parseBaseDocsFlag(cli.baseDocs);
  }
  if (cli?.license !== undefined) {
    flags.license = parseLicenseFlag(cli.license);
  }
  if (cli?.holder !== undefined) {
    flags.holder = parseHolderFlag(cli.holder);
  }
  if (cli?.yes) {
    if (flags.projectName === undefined) {
      throw new Error(
        "Non-interactive mode (--yes) requires --name <project>.",
      );
    }
    const license = flags.license ?? "MIT";
    if (license !== "none" && flags.holder === undefined) {
      throw new Error(
        `Non-interactive mode (--yes) requires --holder <name> when --license is ${licenseDisplayName(license)}.`,
      );
    }
  }
  return flags;
}
