import { tailwindCss, viteConfig } from "../config/tailwind.js";
import { exec } from "../utils/exec.js";
import {
  isDirectory,
  joinPath,
  listDirEntries,
  parseJsonc,
  readTextFile,
  removeIfExists,
  writeTextFile,
} from "../utils/filesystem.js";
import type { ProjectFramework } from "./types.js";

const CREATE_VITE_VERSION = "9.2.1";

const VITE_APP_TSX = [
  'import "./App.css";',
  "",
  "function App() {",
  "  return <div>hello</div>;",
  "}",
  "",
  "export default App;",
  "",
].join("\n");

async function ensurePathAlias(projectDir: string): Promise<void> {
  for (const file of ["tsconfig.app.json", "tsconfig.json"]) {
    const tsconfigPath = joinPath(projectDir, file);
    let raw: string | null = null;
    try {
      raw = await readTextFile(tsconfigPath);
    } catch {
      continue;
    }
    const tsconfig = parseJsonc<{
      compilerOptions?: Record<string, unknown>;
    }>(raw);
    const compilerOptions = tsconfig.compilerOptions ?? {};
    // No baseUrl: TypeScript 7 removed the option (TS5102), and `paths`
    // resolve fine without it. Merge instead of replacing: registry aliases
    // written earlier must be preserved.
    const existingPaths = (compilerOptions.paths ?? {}) as Record<
      string,
      string[]
    >;
    compilerOptions.paths = { ...existingPaths, "@/*": ["./src/*"] };
    tsconfig.compilerOptions = compilerOptions;
    await writeTextFile(tsconfigPath, `${JSON.stringify(tsconfig, null, 2)}\n`);
  }
}

export const viteFramework: ProjectFramework = {
  id: "vite",
  label: "React + Vite",

  async createProject(name, cwd, verbose) {
    await exec(
      "pnpm",
      ["create", `vite@${CREATE_VITE_VERSION}`, name, "--template", "react-ts"],
      {
        cwd,
        verbose,
      },
    );
    return joinPath(cwd, name);
  },

  scripts() {
    return {
      dev: "vite",
      build: "tsc -b && vite build",
      typecheck: "tsc -b",
      check: "biome check .",
      format: "biome format --write .",
      lint: "biome lint .",
      test: "vitest",
      e2e: "playwright test",
    };
  },

  removedDependencyPatterns() {
    return [/eslint/i, /oxlint/i, /^globals$/];
  },

  componentsJsonOptions() {
    return { rsc: false, tailwindCssPath: "src/index.css" };
  },

  tailwindDevDependencies() {
    return ["tailwindcss", "@tailwindcss/vite"];
  },

  async configureTailwind(projectDir) {
    await writeTextFile(joinPath(projectDir, "vite.config.ts"), viteConfig());
    await writeTextFile(
      joinPath(projectDir, "src", "index.css"),
      tailwindCss(),
    );
  },

  async configureStarter(projectDir) {
    for (const dir of [
      joinPath(projectDir, "public"),
      joinPath(projectDir, "src", "assets"),
    ]) {
      if (!(await isDirectory(dir))) {
        continue;
      }
      for (const entry of await listDirEntries(dir)) {
        await removeIfExists(joinPath(dir, entry));
      }
    }
    await writeTextFile(joinPath(projectDir, "src", "App.tsx"), VITE_APP_TSX);
    await writeTextFile(joinPath(projectDir, "src", "App.css"), "");
    await ensurePathAlias(projectDir);
  },
};
