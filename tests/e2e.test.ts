import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

function runCommand(
  command: string,
  args: string[],
  cwd?: string,
  env?: NodeJS.ProcessEnv,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      ...(cwd ? { cwd } : {}),
      ...(env ? { env: { ...process.env, ...env } } : {}),
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (chunk: Buffer | string) => {
      stdout += chunk.toString();
    });
    child.stderr?.on("data", (chunk: Buffer | string) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(stderr));
      }
    });
  });
}

const answers = vi.hoisted(() => [
  "my-project",
  "https://github.com/raulmoracode/my-project",
  "Raul Mora",
]);
const selectAnswers = vi.hoisted(() => [
  process.env.E2E_FRAMEWORK ?? "vite",
  "MIT",
]);
let bareRemote: string;
let gitConfigDir: string;
let workDir: string;

vi.mock("@clack/prompts", () => ({
  intro: vi.fn(),
  outro: vi.fn(),
  log: {
    success: vi.fn(),
    message: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    step: vi.fn(),
    info: vi.fn(),
  },
  tasks: vi.fn(
    async (
      list: Array<{
        task: (message: (text: string) => void) => Promise<string>;
      }>,
    ) => {
      for (const item of list) {
        await item.task(vi.fn());
      }
    },
  ),
  select: vi.fn(async () => selectAnswers.shift() ?? "MIT"),
  multiselect: vi.fn(async () => ["shadcn", "registry", "theme"]),
  text: vi.fn(async () => answers.shift() ?? "my-project"),
  confirm: vi.fn(async () => false),
  cancel: vi.fn(),
  isCancel: () => false,
}));

const execMock = vi.hoisted(() => vi.fn());

vi.mock("../src/utils/exec.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/exec.js")>();
  return { ...actual, exec: execMock };
});

import { run } from "../src/cli/run.js";
import { opencodeConfigJson } from "../src/config/opencode.js";

function makeExecImplementation() {
  return async (command: string, args: string[], options: { cwd?: string }) => {
    if (command === "git") {
      if (args[0] === "ls-remote") {
        return { code: 0, stdout: "", stderr: "" };
      }
      if (args[0] === "remote" && args[1] === "add") {
        return runCommand(
          "git",
          ["remote", "add", args[2] as string, bareRemote],
          options.cwd,
        );
      }
      return runCommand(command, args, options.cwd);
    }
    if (command === "pnpm" && args[0] === "add") {
      return runCommand(command, args, options.cwd);
    }
    return runCommand(command, args, options.cwd);
  };
}

const e2e = ["vite", "next"].includes(process.env.E2E_FRAMEWORK ?? "")
  ? describe
  : describe.skip;

e2e("end-to-end project creation", () => {
  beforeAll(async () => {
    gitConfigDir = await mkdtemp(join(tmpdir(), "raulmoracode-gitconfig-"));
    await writeFile(
      join(gitConfigDir, "gitconfig"),
      "[user]\n\tname = Raulmoracode Test\n\temail = test@raulmoracode.com\n",
    );
    process.env.GIT_CONFIG_GLOBAL = join(gitConfigDir, "gitconfig");
    bareRemote = await mkdtemp(join(tmpdir(), "raulmoracode-remote-"));
    await runCommand("git", ["init", "--bare"], bareRemote);
    workDir = await mkdtemp(join(tmpdir(), "raulmoracode-work-"));
    process.chdir(workDir);
    execMock.mockImplementation(makeExecImplementation());
  }, 30_000);

  afterAll(async () => {
    delete process.env.GIT_CONFIG_GLOBAL;
    vi.unstubAllGlobals();
    await rm(gitConfigDir, { recursive: true, force: true });
    if (process.env.KEEP === "1") {
      console.log(`Keeping generated project at: ${workDir}/my-project`);
      return;
    }
    await rm(bareRemote, { recursive: true, force: true });
    await rm(workDir, { recursive: true, force: true });
  });

  it("creates, configures, commits and pushes the project", async () => {
    const { log } = await import("@clack/prompts");
    const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
      const errors = (log.error as ReturnType<typeof vi.fn>).mock.calls
        .map(([message]) => String(message))
        .join("\n");
      throw new Error(
        `run() called process.exit(${code}): ${errors || "no log.error calls"}`,
      );
    });
    try {
      await run({ verbose: false });
    } finally {
      exitSpy.mockRestore();
    }

    const projectDir = join(workDir, "my-project");
    expect(existsSync(join(projectDir, "package.json"))).toBe(true);
    expect(existsSync(join(projectDir, ".git"))).toBe(true);

    const pkg = JSON.parse(
      await readFile(join(projectDir, "package.json"), "utf8"),
    ) as {
      name: string;
      author: { name: string; url: string };
      homepage: string;
      repository: { type: string; url: string };
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
      license?: string;
      packageManager?: string;
      engines?: Record<string, string>;
    };
    expect(pkg.name).toBe("my-project");
    expect(pkg.author).toEqual({
      name: "Raul Mora",
      url: "https://raulmoracode.com",
    });
    expect(pkg.homepage).toBe("https://github.com/raulmoracode/my-project");
    expect(pkg.repository).toEqual({
      type: "git",
      url: "https://github.com/raulmoracode/my-project",
    });
    expect(pkg.license).toBe("MIT");
    expect(pkg.scripts.test).toBe("vitest");
    expect(pkg.scripts.check).toBe("biome check .");
    expect(pkg.scripts.prepare).toBe("husky");
    expect(pkg.scripts.e2e).toBe("playwright test");
    expect(pkg.scripts.typecheck).toBe(
      process.env.E2E_FRAMEWORK === "next"
        ? "next typegen && tsc --noEmit"
        : "tsc -b",
    );
    expect(pkg.packageManager).toBeUndefined();
    expect(pkg.engines).toBeUndefined();
    expect(pkg.dependencies.react).toBeDefined();
    expect(pkg.dependencies.zustand).toBeUndefined();
    expect(pkg.dependencies.clsx).toBeDefined();
    expect(pkg.dependencies["tailwind-merge"]).toBeDefined();
    for (const dev of [
      "@biomejs/biome",
      "vitest",
      "@testing-library/react",
      "@testing-library/dom",
      "jsdom",
      "@playwright/test",
      "husky",
      "@commitlint/cli",
      "@commitlint/config-conventional",
      "tailwindcss",
      "tw-animate-css",
    ]) {
      expect(pkg.devDependencies[dev], dev).toBeDefined();
    }
    // The CLI adds extras and base tooling with standard ranges via pnpm add
    // and never rewrites the official generator's own pins into exact ones or
    // vice versa.
    expect(pkg.dependencies.clsx).toMatch(/^[\^~]/);
    expect(pkg.dependencies["tailwind-merge"]).toMatch(/^[\^~]/);
    expect(pkg.devDependencies["tw-animate-css"]).toMatch(/^[\^~]/);
    expect(pkg.devDependencies["@playwright/test"]).toMatch(/^[\^~]/);
    expect(pkg.devDependencies.husky).toMatch(/^[\^~]/);
    expect(pkg.devDependencies["@commitlint/cli"]).toMatch(/^[\^~]/);
    expect(pkg.devDependencies["@commitlint/config-conventional"]).toMatch(
      /^[\^~]/,
    );
    if (process.env.E2E_FRAMEWORK === "vite") {
      expect(pkg.devDependencies["@biomejs/biome"]).toMatch(/^[\^~]/);
    }

    const license = await readFile(join(projectDir, "LICENSE"), "utf8");
    expect(license.startsWith("MIT License\n")).toBe(true);
    expect(license).toContain("Raul Mora");

    for (const file of [
      ".editorconfig",
      ".env.example",
      ".opencode/opencode.json",
      "biome.json",
      "components.json",
      "vitest.config.ts",
      "playwright.config.ts",
      "e2e/smoke.e2e.ts",
      "src/lib/utils.ts",
      "src/test/smoke.test.tsx",
      ".husky/pre-commit",
      ".husky/commit-msg",
      "commitlint.config.ts",
      ".github/workflows/ci.yml",
      "CHANGELOG.md",
      "AGENTS.md",
      "SECURITY.md",
      "CODE_OF_CONDUCT.md",
      "CONTRIBUTING.md",
      "ARCHITECTURE.md",
      "README.md",
    ]) {
      expect(existsSync(join(projectDir, file)), file).toBe(true);
    }
    for (const removed of [
      "raulmoracode.json",
      ".nvmrc",
      ".github/dependabot.yml",
      ".github/pull_request_template.md",
      ".vscode/settings.json",
      "src/config/site.ts",
      "src/lib/query-client.ts",
    ]) {
      expect(existsSync(join(projectDir, removed)), removed).toBe(false);
    }

    const generatedComponentsJson = await readFile(
      join(projectDir, "components.json"),
      "utf8",
    );
    expect(generatedComponentsJson).toContain(
      "https://registry.raulmoracode.com/r/{name}.json",
    );
    const tsconfigFiles =
      process.env.E2E_FRAMEWORK === "next"
        ? ["tsconfig.json"]
        : ["tsconfig.app.json", "tsconfig.json"];
    for (const tsconfigFile of tsconfigFiles) {
      const tsconfig = JSON.parse(
        await readFile(join(projectDir, tsconfigFile), "utf8"),
      ) as { compilerOptions?: { paths?: Record<string, string[]> } };
      expect(
        tsconfig.compilerOptions?.paths?.["@components/*"],
        tsconfigFile,
      ).toEqual(["./src/components/*"]);
      expect(tsconfig.compilerOptions?.paths?.["@lib/*"], tsconfigFile).toEqual(
        ["./src/lib/*"],
      );
      expect(
        tsconfig.compilerOptions?.paths?.["@hooks/*"],
        tsconfigFile,
      ).toEqual(["./src/hooks/*"]);
      expect(tsconfig.compilerOptions?.paths?.["@/*"], tsconfigFile).toEqual([
        "./src/*",
      ]);
    }

    expect(
      await readFile(join(projectDir, ".husky", "pre-commit"), "utf8"),
    ).toBe("pnpm check\npnpm test\n");
    expect(
      await readFile(join(projectDir, ".husky", "commit-msg"), "utf8"),
    ).toBe('pnpm exec commitlint --edit "$1"\n');
    const commitlintConfig = await readFile(
      join(projectDir, "commitlint.config.ts"),
      "utf8",
    );
    expect(commitlintConfig).toContain("@commitlint/config-conventional");

    const ciWorkflow = await readFile(
      join(projectDir, ".github", "workflows", "ci.yml"),
      "utf8",
    );
    for (const expected of [
      "name: CI",
      "pnpm check",
      "pnpm typecheck",
      "pnpm test",
      "pnpm build",
      "pnpm exec playwright install --with-deps chromium",
      "pnpm e2e",
    ]) {
      expect(ciWorkflow).toContain(expected);
    }
    const changelog = await readFile(join(projectDir, "CHANGELOG.md"), "utf8");
    expect(changelog).toContain("# Changelog");
    expect(changelog).toContain("## [Unreleased]");
    if (process.platform !== "win32") {
      const { stat } = await import("node:fs/promises");
      for (const hook of ["pre-commit", "commit-msg"]) {
        const mode = (await stat(join(projectDir, ".husky", hook))).mode;
        expect(mode & 0o111).toBeGreaterThan(0);
      }
    }

    const agentsGuide = await readFile(join(projectDir, "AGENTS.md"), "utf8");
    expect(agentsGuide).toContain("@raulmoracode/create");
    expect(agentsGuide).toContain(".opencode/opencode.json");
    expect(agentsGuide).not.toContain("## Skills");
    expect(agentsGuide).not.toContain("## Project structure");
    const readme = await readFile(join(projectDir, "README.md"), "utf8");
    expect(readme).toContain("# my-project");
    expect(readme).toContain("github.com/raulmoracode/my-project");
    expect(readme).toContain("pnpm e2e");
    expect(readme).toContain("pnpm exec playwright install");

    expect(
      existsSync(join(projectDir, ".oxlintrc.json")),
      ".oxlintrc.json",
    ).toBe(false);
    expect(existsSync(join(projectDir, "node_modules")), "node_modules").toBe(
      true,
    );
    expect(existsSync(join(projectDir, "yarn.lock")), "yarn.lock").toBe(false);

    const workspace = await readFile(
      join(projectDir, "pnpm-workspace.yaml"),
      "utf8",
    );
    expect(workspace).toContain("minimumReleaseAge: 10080");
    expect(workspace).toContain("minimumReleaseAgeExclude:");
    expect(workspace).toMatch(/["']@raulmoracode\/\*["']/);
    expect(workspace).toContain("react@");

    const themedCss =
      process.env.E2E_FRAMEWORK === "next"
        ? join(projectDir, "src", "app", "globals.css")
        : join(projectDir, "src", "index.css");
    const css = await readFile(themedCss, "utf8");
    expect(css).toContain("oklch");
    expect(
      existsSync(join(projectDir, "src", "package.json")),
      "theme junk src/package.json",
    ).toBe(false);

    if (process.env.E2E_FRAMEWORK === "next") {
      const errorPage = await readFile(
        join(projectDir, "src", "app", "error.tsx"),
        "utf8",
      );
      expect(errorPage.startsWith('"use client";')).toBe(true);
      expect(errorPage).toContain("onClick={reset}");
      const notFoundPage = await readFile(
        join(projectDir, "src", "app", "not-found.tsx"),
        "utf8",
      );
      expect(notFoundPage).toContain('<Link href="/"');
      expect(pkg.scripts.dev).toBe("next dev");
      const { readdir } = await import("node:fs/promises");
      expect(await readdir(join(projectDir, "public"))).toEqual([]);
      const pageTsx = await readFile(
        join(projectDir, "src", "app", "page.tsx"),
        "utf8",
      );
      expect(pageTsx).toContain("return <div>hello</div>;");
      expect(
        existsSync(join(projectDir, "src", "app", "page.module.css")),
        "page.module.css",
      ).toBe(false);
      expect(existsSync(join(projectDir, "CLAUDE.md")), "CLAUDE.md").toBe(
        false,
      );
    } else {
      expect(pkg.scripts.dev).toBe("vite");
      const { readdir } = await import("node:fs/promises");
      expect(await readdir(join(projectDir, "public"))).toEqual([]);
      expect(await readdir(join(projectDir, "src", "assets"))).toEqual([]);
      const appTsx = await readFile(join(projectDir, "src", "App.tsx"), "utf8");
      expect(appTsx).toContain("return <div>hello</div>;");
      expect(appTsx).toContain('import "./App.css";');
      expect(await readFile(join(projectDir, "src", "App.css"), "utf8")).toBe(
        "",
      );
      const viteConfig = await readFile(
        join(projectDir, "vite.config.ts"),
        "utf8",
      );
      expect(viteConfig).toContain('"@": fileURLToPath(new URL("./src"');
      expect(viteConfig).toContain("tailwindcss()");
      expect(viteConfig).not.toContain("siteHead");
    }

    const gitLog = await runCommand(
      "git",
      ["log", "-1", "--pretty=%s"],
      projectDir,
    );
    expect(gitLog.stdout.trim()).toBe("chore: initial project setup");

    const trackedEnv = await runCommand(
      "git",
      ["ls-files", ".env.example"],
      projectDir,
    );
    expect(trackedEnv.stdout.trim()).toBe(".env.example");
    await runCommand("git", ["check-ignore", ".env"], projectDir);
    await expect(
      runCommand("git", ["check-ignore", ".env.example"], projectDir),
    ).rejects.toThrow();

    const trackedOpencode = await runCommand(
      "git",
      ["ls-files", ".opencode/opencode.json"],
      projectDir,
    );
    expect(trackedOpencode.stdout.trim()).toBe(".opencode/opencode.json");
    expect(
      await readFile(join(projectDir, ".opencode", "opencode.json"), "utf8"),
    ).toBe(opencodeConfigJson());

    const hooksPath = await runCommand(
      "git",
      ["config", "--get", "core.hooksPath"],
      projectDir,
    ).catch(() => ({ stdout: "", stderr: "" }));
    if (hooksPath.stdout.trim() !== "") {
      expect(hooksPath.stdout.trim()).toContain(".husky");
    }

    await runCommand("pnpm", ["check"], projectDir);
    await runCommand("pnpm", ["typecheck"], projectDir);
    await runCommand("pnpm", ["exec", "vitest", "run"], projectDir, {
      CI: "true",
    });
    await runCommand("pnpm", ["build"], projectDir);
    const playwrightList = await runCommand(
      "pnpm",
      ["exec", "playwright", "test", "--list"],
      projectDir,
      { CI: "true" },
    );
    expect(playwrightList.stdout).toContain("smoke.e2e.ts");

    if (process.env.E2E_FRAMEWORK === "next") {
      const built = await readdir(join(projectDir, ".next"), {
        recursive: true,
      });
      expect(built.some((entry) => entry.includes("not-found"))).toBe(true);
    } else {
      const builtHtml = await readFile(
        join(projectDir, "dist", "index.html"),
        "utf8",
      );
      expect(builtHtml).toContain('<div id="root">');
    }

    const remoteRefs = await runCommand(
      "git",
      ["rev-parse", "refs/heads/main"],
      bareRemote,
    );
    expect(remoteRefs.stdout.trim()).toMatch(/^[0-9a-f]{40}$/);
  }, 600_000);
});
