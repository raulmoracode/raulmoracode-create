import type { Framework } from "../utils/validation.js";

export interface PackageJson {
  name?: string;
  version?: string;
  private?: boolean;
  type?: string;
  author?: { name?: string; url?: string } | string;
  homepage?: string;
  repository?: { type?: string; url?: string } | string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  license?: string;
  engines?: Record<string, string>;
  packageManager?: string;
  [key: string]: unknown;
}

export interface ProjectFramework {
  readonly id: Framework;
  readonly label: string;
  createProject(name: string, cwd: string, verbose: boolean): Promise<string>;
  scripts(): Record<string, string>;
  removedDependencyPatterns(): RegExp[];
  componentsJsonOptions(): { rsc: boolean; tailwindCssPath: string };
  tailwindDevDependencies(): string[];
  configureTailwind(projectDir: string): Promise<void>;
  configureStarter(projectDir: string): Promise<void>;
}
