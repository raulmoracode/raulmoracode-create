export type Framework = "vite" | "next";

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

const MAX_PROJECT_NAME_LENGTH = 214;

const RESERVED_PROJECT_NAMES = new Set([
  "node_modules",
  "favicon.ico",
  "con",
  "prn",
  "aux",
  "nul",
  "com1",
  "com2",
  "com3",
  "com4",
  "com5",
  "com6",
  "com7",
  "com8",
  "com9",
  "lpt1",
  "lpt2",
  "lpt3",
  "lpt4",
  "lpt5",
  "lpt6",
  "lpt7",
  "lpt8",
  "lpt9",
]);

const PROJECT_NAME_REGEX = /^[a-z0-9][a-z0-9._~-]*$/;

const GITHUB_OWNER_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/;
const GITHUB_REPO_REGEX = /^[a-zA-Z0-9._-]+$/;

export function validateProjectName(name: string): ValidationResult {
  if (name.length === 0) {
    return {
      valid: false,
      error: "The project name cannot be empty.",
    };
  }
  if (name !== name.trim()) {
    return {
      valid: false,
      error: "The project name cannot start or end with whitespace.",
    };
  }
  if (name.length > MAX_PROJECT_NAME_LENGTH) {
    return {
      valid: false,
      error: `The project name cannot exceed ${MAX_PROJECT_NAME_LENGTH} characters.`,
    };
  }
  if (name.startsWith(".") || name.startsWith("_")) {
    return {
      valid: false,
      error: "The project name cannot start with '.' or '_'.",
    };
  }
  if (!PROJECT_NAME_REGEX.test(name)) {
    return {
      valid: false,
      error:
        "The project name can only contain lowercase letters, numbers and the characters '-', '_', '.', '~'.",
    };
  }
  if (RESERVED_PROJECT_NAMES.has(name.toLowerCase())) {
    return {
      valid: false,
      error: `"${name}" is a reserved name and cannot be used.`,
    };
  }
  return { valid: true };
}

export interface GitHubUrlResult extends ValidationResult {
  owner?: string;
  repo?: string;
}

export function validateGitHubUrl(url: string): GitHubUrlResult {
  if (url.length === 0) {
    return {
      valid: false,
      error: "The repository URL cannot be empty.",
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { valid: false, error: "The provided URL is not valid." };
  }
  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      error: "The repository URL must use https://.",
    };
  }
  if (parsed.hostname !== "github.com") {
    return { valid: false, error: "The URL must point to github.com." };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: "The URL must not include credentials." };
  }
  const parts = parsed.pathname
    .replace(/\/+$/, "")
    .replace(/\.git$/, "")
    .split("/")
    .filter(Boolean);
  if (parts.length !== 2) {
    return {
      valid: false,
      error: "Expected format: https://github.com/<owner>/<repository>",
    };
  }
  const [owner, repo] = parts as [string, string];
  if (!GITHUB_OWNER_REGEX.test(owner)) {
    return {
      valid: false,
      error: "The GitHub username is not valid.",
    };
  }
  if (!GITHUB_REPO_REGEX.test(repo) || repo === "." || repo === "..") {
    return { valid: false, error: "The repository name is not valid." };
  }
  return { valid: true, owner, repo };
}

export function isFramework(value: unknown): value is Framework {
  return value === "vite" || value === "next";
}

export function validateFramework(value: unknown): ValidationResult {
  if (isFramework(value)) {
    return { valid: true };
  }
  return {
    valid: false,
    error: `Unknown framework: ${String(value)}. Valid values: "vite", "next".`,
  };
}

export function validateLicenseHolder(name: string): ValidationResult {
  if (name.trim().length === 0) {
    return { valid: false, error: "The license holder cannot be empty." };
  }
  return { valid: true };
}

export function satisfiesNodeVersion(
  version: string,
  minimumMajor: number,
): ValidationResult {
  const match = /^v?(\d+)/.exec(version);
  if (!match) {
    return {
      valid: false,
      error: `Could not parse the Node.js version: ${version}`,
    };
  }
  const major = Number(match[1]);
  if (!Number.isFinite(major)) {
    return {
      valid: false,
      error: `Could not parse the Node.js version: ${version}`,
    };
  }
  if (major < minimumMajor) {
    return {
      valid: false,
      error: `Node.js ${minimumMajor} or higher is required. Current version: ${version}.`,
    };
  }
  return { valid: true };
}
