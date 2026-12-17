import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  nextPostcssConfig,
  tailwindCss,
  viteConfig,
} from "../src/config/tailwind.js";
import { getFramework } from "../src/frameworks/index.js";
import { createProject } from "../src/generators/create-project.js";
import {
  joinPath,
  listDirEntries,
  pathExists,
  readJsonFile,
  readTextFile,
  writeTextFile,
} from "../src/utils/filesystem.js";

const execMock = vi.hoisted(() => vi.fn());

vi.mock("../src/utils/exec.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/exec.js")>();
  return { ...actual, exec: execMock };
});

const vite = getFramework("vite");
const next = getFramework("next");

let projectDir = "";

beforeEach(async () => {
  execMock.mockReset();
  projectDir = await mkdtemp(joinPath(tmpdir(), "raulmoracode-frameworks-"));
});

afterEach(async () => {
  await rm(projectDir, { recursive: true, force: true });
});

describe("getFramework", () => {
  it("returns the vite and next implementations with labels", () => {
    expect(getFramework("vite")).toBe(vite);
    expect(getFramework("vite").id).toBe("vite");
    expect(getFramework("vite").label).toBe("React + Vite");
    expect(getFramework("next")).toBe(next);
    expect(getFramework("next").id).toBe("next");
    expect(getFramework("next").label).toBe("Next.js");
  });
});

describe("createProject", () => {
  it("scaffolds vite with create-vite@9.2.1 react-ts", async () => {
    execMock.mockResolvedValue({ code: 0, stdout: "", stderr: "" });

    const result = await createProject(vite, "demo-app", projectDir, true);

    expect(execMock).toHaveBeenCalledTimes(1);
    expect(execMock).toHaveBeenCalledWith(
      "pnpm",
      ["create", "vite@9.2.1", "demo-app", "--template", "react-ts"],
      { cwd: projectDir, verbose: true },
    );
    expect(result).toBe(joinPath(projectDir, "demo-app"));
  });

  it("scaffolds next with create-next-app@16.3.6 flags", async () => {
    execMock.mockResolvedValue({ code: 0, stdout: "", stderr: "" });

    const result = await createProject(next, "demo-app", projectDir, false);

    expect(execMock).toHaveBeenCalledTimes(1);
    expect(execMock).toHaveBeenCalledWith(
      "pnpm",
      [
        "create",
        "next-app@16.3.6",
        "demo-app",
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
      { cwd: projectDir, verbose: false },
    );
    expect(result).toBe(joinPath(projectDir, "demo-app"));
  });
});

describe("framework contracts", () => {
  it("exposes exact scripts for vite", () => {
    expect(vite.scripts()).toEqual({
      dev: "vite",
      build: "tsc -b && vite build",
      typecheck: "tsc -b",
      check: "biome check .",
      format: "biome format --write .",
      lint: "biome lint .",
      test: "vitest",
      e2e: "playwright test",
    });
  });

  it("exposes exact scripts for next", () => {
    expect(next.scripts()).toEqual({
      dev: "next dev",
      build: "next build",
      start: "next start",
      typecheck: "next typegen && tsc --noEmit",
      check: "biome check .",
      format: "biome format --write .",
      lint: "biome lint .",
      test: "vitest",
      e2e: "playwright test",
    });
  });

  it("removes eslint, oxlint and globals dependencies on vite", () => {
    const patterns = vite.removedDependencyPatterns();
    const removed = (name: string) =>
      patterns.some((pattern) => pattern.test(name));
    for (const dep of [
      "eslint",
      "@eslint/js",
      "eslint-plugin-react-hooks",
      "@typescript-eslint/parser",
      "oxlint",
      "@oxlint/plugins",
      "globals",
    ]) {
      expect(removed(dep), dep).toBe(true);
    }
    for (const dep of [
      "react",
      "react-dom",
      "vite",
      "typescript",
      "globalize",
      "my-globals",
    ]) {
      expect(removed(dep), dep).toBe(false);
    }
  });

  it("removes eslint and oxlint dependencies on next", () => {
    const patterns = next.removedDependencyPatterns();
    const removed = (name: string) =>
      patterns.some((pattern) => pattern.test(name));
    for (const dep of ["eslint", "eslint-config-next", "oxlint"]) {
      expect(removed(dep), dep).toBe(true);
    }
    for (const dep of ["next", "react", "globals", "typescript", "globalize"]) {
      expect(removed(dep), dep).toBe(false);
    }
  });

  it("exposes components.json options per framework", () => {
    expect(vite.componentsJsonOptions()).toEqual({
      rsc: false,
      tailwindCssPath: "src/index.css",
    });
    expect(next.componentsJsonOptions()).toEqual({
      rsc: true,
      tailwindCssPath: "src/app/globals.css",
    });
  });

  it("exposes framework tailwind dev dependencies", () => {
    expect(vite.tailwindDevDependencies()).toEqual([
      "tailwindcss",
      "@tailwindcss/vite",
    ]);
    expect(next.tailwindDevDependencies()).toEqual([
      "tailwindcss",
      "@tailwindcss/postcss",
      "postcss",
    ]);
  });
});

describe("configureTailwind", () => {
  it("writes vite.config.ts and index.css for vite", async () => {
    await vite.configureTailwind(projectDir);

    const config = await readTextFile(joinPath(projectDir, "vite.config.ts"));
    expect(config).toBe(viteConfig());
    expect(config).toContain('import react from "@vitejs/plugin-react";');
    expect(config).toContain('import tailwindcss from "@tailwindcss/vite";');
    expect(config).toContain("plugins: [react(), tailwindcss()],");
    expect(config).toContain(
      '"@": fileURLToPath(new URL("./src", import.meta.url)),',
    );
    expect(config).not.toContain("siteHead");
    expect(config).not.toContain("config/site");

    const css = await readTextFile(joinPath(projectDir, "src", "index.css"));
    expect(css).toBe(tailwindCss());
    expect(css.startsWith('@import "tailwindcss";')).toBe(true);
  });

  it("writes globals.css and postcss.config.mjs for next", async () => {
    await next.configureTailwind(projectDir);

    const css = await readTextFile(
      joinPath(projectDir, "src", "app", "globals.css"),
    );
    expect(css).toBe(tailwindCss());
    expect(css.startsWith('@import "tailwindcss";')).toBe(true);

    const postcss = await readTextFile(
      joinPath(projectDir, "postcss.config.mjs"),
    );
    expect(postcss).toBe(nextPostcssConfig());
    expect(postcss).toContain("@tailwindcss/postcss");
    expect(await pathExists(joinPath(projectDir, "vite.config.ts"))).toBe(
      false,
    );
  });
});

describe("configureStarter", () => {
  it("clears vite public/assets and adds the @ alias preserving tsconfig paths", async () => {
    await writeTextFile(joinPath(projectDir, "public", "vite.svg"), "<svg/>");
    await writeTextFile(
      joinPath(projectDir, "public", "nested", "file.txt"),
      "x",
    );
    await writeTextFile(
      joinPath(projectDir, "src", "assets", "logo.png"),
      "png",
    );
    await writeTextFile(
      joinPath(projectDir, "src", "assets", "nested", "deep.txt"),
      "y",
    );
    await writeTextFile(joinPath(projectDir, "src", "App.tsx"), "old");
    await writeTextFile(joinPath(projectDir, "src", "App.css"), "old css");
    await writeTextFile(
      joinPath(projectDir, "tsconfig.app.json"),
      `${JSON.stringify(
        { compilerOptions: { paths: { "@custom/*": ["./custom/*"] } } },
        null,
        2,
      )}\n`,
    );
    await writeTextFile(
      joinPath(projectDir, "tsconfig.json"),
      `{
        // root project references
        "compilerOptions": {
          "paths": {
            "@shared/*": ["./shared/*"]
          }
        }
      }\n`,
    );

    await vite.configureStarter(projectDir);

    expect(await listDirEntries(joinPath(projectDir, "public"))).toEqual([]);
    expect(await listDirEntries(joinPath(projectDir, "src", "assets"))).toEqual(
      [],
    );
    expect(await pathExists(joinPath(projectDir, "public", "vite.svg"))).toBe(
      false,
    );
    expect(await pathExists(joinPath(projectDir, "public", "nested"))).toBe(
      false,
    );
    const appTsx = await readTextFile(joinPath(projectDir, "src", "App.tsx"));
    expect(appTsx).toContain("<div>hello</div>");
    expect(appTsx).toContain('import "./App.css";');
    expect(await readTextFile(joinPath(projectDir, "src", "App.css"))).toBe("");

    const appTsconfig = await readJsonFile<{
      compilerOptions?: { paths?: Record<string, string[]> };
    }>(joinPath(projectDir, "tsconfig.app.json"));
    expect(appTsconfig.compilerOptions?.paths).toEqual({
      "@custom/*": ["./custom/*"],
      "@/*": ["./src/*"],
    });
    const rootTsconfig = await readJsonFile<{
      compilerOptions?: { paths?: Record<string, string[]> };
    }>(joinPath(projectDir, "tsconfig.json"));
    expect(rootTsconfig.compilerOptions?.paths).toEqual({
      "@shared/*": ["./shared/*"],
      "@/*": ["./src/*"],
    });
  });

  it("clears next public and writes the starter pages while removing leftovers", async () => {
    await writeTextFile(joinPath(projectDir, "public", "next.svg"), "<svg/>");
    await writeTextFile(
      joinPath(projectDir, "public", "nested", "file.txt"),
      "x",
    );
    await writeTextFile(joinPath(projectDir, "src", "app", "page.tsx"), "old");
    await writeTextFile(
      joinPath(projectDir, "src", "app", "page.module.css"),
      "old css",
    );
    await writeTextFile(joinPath(projectDir, "CLAUDE.md"), "old");

    await next.configureStarter(projectDir);

    expect(await listDirEntries(joinPath(projectDir, "public"))).toEqual([]);
    const page = await readTextFile(
      joinPath(projectDir, "src", "app", "page.tsx"),
    );
    expect(page).toContain("export default function Home()");
    expect(page).toContain("<div>hello</div>");
    expect(
      await pathExists(joinPath(projectDir, "src", "app", "page.module.css")),
    ).toBe(false);

    const errorPage = await readTextFile(
      joinPath(projectDir, "src", "app", "error.tsx"),
    );
    expect(errorPage.startsWith('"use client";\n')).toBe(true);
    expect(errorPage).toContain("export default function ErrorPage(");
    const notFound = await readTextFile(
      joinPath(projectDir, "src", "app", "not-found.tsx"),
    );
    expect(notFound).toContain("export default function NotFound()");
    expect(await pathExists(joinPath(projectDir, "CLAUDE.md"))).toBe(false);
  });
});
