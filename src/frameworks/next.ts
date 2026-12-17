import { nextErrorPage, nextNotFoundPage } from "../config/error-pages.js";
import { nextPostcssConfig, tailwindCss } from "../config/tailwind.js";
import { exec } from "../utils/exec.js";
import {
  isDirectory,
  joinPath,
  listDirEntries,
  removeIfExists,
  writeTextFile,
} from "../utils/filesystem.js";
import type { ProjectFramework } from "./types.js";

const CREATE_NEXT_APP_VERSION = "16.3.6";

const NEXT_PAGE_TSX = [
  "export default function Home() {",
  "  return <div>hello</div>;",
  "}",
  "",
].join("\n");

export const nextFramework: ProjectFramework = {
  id: "next",
  label: "Next.js",

  async createProject(name, cwd, verbose) {
    await exec(
      "pnpm",
      [
        "create",
        `next-app@${CREATE_NEXT_APP_VERSION}`,
        name,
        "--ts",
        "--app",
        "--src-dir",
        "--import-alias",
        "@/*",
        "--biome",
        "--use-pnpm",
        "--disable-git",
        "--yes",
      ],
      { cwd, verbose },
    );
    return joinPath(cwd, name);
  },

  scripts() {
    return {
      dev: "next dev",
      build: "next build",
      start: "next start",
      typecheck: "next typegen && tsc --noEmit",
      check: "biome check .",
      format: "biome format --write .",
      lint: "biome lint .",
      test: "vitest",
      e2e: "playwright test",
    };
  },

  removedDependencyPatterns() {
    return [/eslint/i, /oxlint/i];
  },

  componentsJsonOptions() {
    return { rsc: true, tailwindCssPath: "src/app/globals.css" };
  },

  tailwindDevDependencies() {
    return ["tailwindcss", "@tailwindcss/postcss", "postcss"];
  },

  async configureTailwind(projectDir) {
    await writeTextFile(
      joinPath(projectDir, "src", "app", "globals.css"),
      tailwindCss(),
    );
    await writeTextFile(
      joinPath(projectDir, "postcss.config.mjs"),
      nextPostcssConfig(),
    );
  },

  async configureStarter(projectDir) {
    const publicDir = joinPath(projectDir, "public");
    if (await isDirectory(publicDir)) {
      for (const entry of await listDirEntries(publicDir)) {
        await removeIfExists(joinPath(publicDir, entry));
      }
    }
    await writeTextFile(
      joinPath(projectDir, "src", "app", "page.tsx"),
      NEXT_PAGE_TSX,
    );
    await removeIfExists(joinPath(projectDir, "src", "app", "page.module.css"));
    await writeTextFile(
      joinPath(projectDir, "src", "app", "error.tsx"),
      nextErrorPage(),
    );
    await writeTextFile(
      joinPath(projectDir, "src", "app", "not-found.tsx"),
      nextNotFoundPage(),
    );
    await removeIfExists(joinPath(projectDir, "CLAUDE.md"));
  },
};
