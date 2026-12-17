import { type ExtrasSelection, NO_EXTRAS } from "../config/extras.js";
import {
  LICENSE_HOLDER,
  type LicenseChoice,
  licenseField,
  licenseFileContent,
} from "../config/license.js";
import type { PackageJson, ProjectFramework } from "../frameworks/types.js";
import { exec } from "../utils/exec.js";
import {
  joinPath,
  readJsonFile,
  removeIfExists,
  writeTextFile,
} from "../utils/filesystem.js";

export const PROJECT_AUTHOR = {
  name: "Raul Mora",
  url: "https://raulmoracode.com",
};

export interface ProjectOptions {
  author: { name: string; url: string };
  license: LicenseChoice;
}

export const DEFAULT_PROJECT_OPTIONS: ProjectOptions = {
  author: { ...PROJECT_AUTHOR },
  license: "MIT",
};

export function runtimeDependencies(extras: ExtrasSelection): string[] {
  return extras.shadcn ? ["clsx", "tailwind-merge"] : [];
}

export function devDependencies(
  framework: ProjectFramework,
  extras: ExtrasSelection = NO_EXTRAS,
): string[] {
  const dependencies = [
    "@biomejs/biome",
    "vitest",
    "@testing-library/react",
    "@testing-library/dom",
    "jsdom",
    "@playwright/test",
    "husky",
    "@commitlint/cli",
    "@commitlint/config-conventional",
    ...framework.tailwindDevDependencies(),
  ];
  if (extras.theme) {
    dependencies.push("tw-animate-css");
  }
  return [...new Set(dependencies)];
}

export function pnpmInstallArgs(): string[] {
  // Never frozen: the CLI patches package.json after the official scaffold
  // (Next.js ships its own lockfile), so the lockfile is stale by design.
  return ["install", "--no-frozen-lockfile"];
}

export function pnpmAddArgs(packages: string[]): string[] {
  return ["add", ...packages];
}

export function pnpmAddDevArgs(packages: string[]): string[] {
  return ["add", "-D", ...packages];
}

export function projectScripts(
  framework: ProjectFramework,
): Record<string, string> {
  return { ...framework.scripts() };
}

export async function patchPackageJson(
  projectDir: string,
  framework: ProjectFramework,
  projectName: string,
  githubUrl: string,
  options: ProjectOptions = DEFAULT_PROJECT_OPTIONS,
): Promise<void> {
  const packageJsonPath = joinPath(projectDir, "package.json");
  const pkg = await readJsonFile<PackageJson>(packageJsonPath);

  pkg.name = projectName;
  pkg.version = "0.1.0";
  pkg.private = true;
  pkg.type = "module";
  pkg.author = { ...options.author };
  pkg.homepage = githubUrl;
  pkg.repository = { type: "git", url: githubUrl };
  pkg.scripts = projectScripts(framework);
  delete pkg.engines;
  delete pkg.packageManager;
  const licenseValue = licenseField(options.license);
  if (licenseValue === null) {
    delete pkg.license;
  } else {
    pkg.license = licenseValue;
  }

  const removalPatterns = framework.removedDependencyPatterns();
  for (const section of [pkg.dependencies, pkg.devDependencies]) {
    if (!section) {
      continue;
    }
    for (const key of Object.keys(section)) {
      if (removalPatterns.some((pattern) => pattern.test(key))) {
        delete section[key];
      }
    }
  }

  await writeTextFile(packageJsonPath, `${JSON.stringify(pkg, null, 2)}\n`);
}

/**
 * Adds `prepare: husky` only after husky is installed: the hook binary must
 * exist when pnpm runs the lifecycle script, which is why the script cannot
 * be part of the first `pnpm install` on a fresh scaffold.
 */
export async function configureHuskyPrepare(projectDir: string): Promise<void> {
  const packageJsonPath = joinPath(projectDir, "package.json");
  const pkg = await readJsonFile<PackageJson>(packageJsonPath);
  pkg.scripts = { ...(pkg.scripts ?? {}), prepare: "husky" };
  await writeTextFile(packageJsonPath, `${JSON.stringify(pkg, null, 2)}\n`);
}

export async function removeToolingConfig(
  projectDir: string,
  relativePaths: string[],
): Promise<void> {
  for (const relativePath of relativePaths) {
    await removeIfExists(joinPath(projectDir, relativePath));
  }
}

export async function installDependencies(
  projectDir: string,
  framework: ProjectFramework,
  verbose: boolean,
  extras: ExtrasSelection = NO_EXTRAS,
): Promise<void> {
  await exec("pnpm", pnpmInstallArgs(), { cwd: projectDir, verbose });
  const runtime = runtimeDependencies(extras);
  if (runtime.length > 0) {
    await exec("pnpm", pnpmAddArgs(runtime), { cwd: projectDir, verbose });
  }
  const dev = devDependencies(framework, extras);
  await exec("pnpm", pnpmAddDevArgs(dev), { cwd: projectDir, verbose });
}

export async function writeProjectLicense(
  projectDir: string,
  year: number,
  options: { holder?: string; license?: LicenseChoice } = {},
): Promise<void> {
  const holder = options.holder ?? LICENSE_HOLDER;
  const content = licenseFileContent(options.license ?? "MIT", {
    holder,
    year,
  });
  const licensePath = joinPath(projectDir, "LICENSE");
  if (content === null) {
    await removeIfExists(licensePath);
    return;
  }
  await writeTextFile(licensePath, content);
}
