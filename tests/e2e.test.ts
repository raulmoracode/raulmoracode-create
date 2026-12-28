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

const ALL_BASE_DOCS = [
  "codeOfConduct",
  "contributing",
  "security",
  "architecture",
  "editorconfig",
];

const state = vi.hoisted(() => ({
  answers: [] as string[],
  selectAnswers: [] as string[],
  baseDocs: [] as string[],
}));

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
  select: vi.fn(async () => state.selectAnswers.shift() ?? "MIT"),
  multiselect: vi.fn(async (options?: { message?: string }) => {
    if (options?.message?.includes("base files")) {
      return [...state.baseDocs];
    }
    return ["shadcn", "registry", "theme"];
  }),
  text: vi.fn(async () => state.answers.shift() ?? ""),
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

const framework = process.env.E2E_FRAMEWORK ?? "vite";

async function runScenario(
  projectName: string,
  githubUrl: string,
  license = "MIT",
  baseDocs: string[] = ALL_BASE_DOCS,
): Promise<void> {
  const { log } = await import("@clack/prompts");
  state.answers = [projectName, githubUrl, "Jane Doe"];
  state.selectAnswers = [framework, license];
  state.baseDocs = [...baseDocs];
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
}

async function verifyProject(
  projectDir: string,
  options: { projectName: string; githubUrl: string; baseDocs?: string[] },
): Promise<void> {
  const { projectName, githubUrl } = options;
  const baseDocs = options.baseDocs ?? ALL_BASE_DOCS;
  const withUrl = githubUrl.length > 0;
  expect(existsSync(join(projectDir, "package.json"))).toBe(true);
  expect(existsSync(join(projectDir, ".git"))).toBe(true);

  const pkg = JSON.parse(
    await readFile(join(projectDir, "package.json"), "utf8"),
  ) as {
    name: string;
    author?: string;
    homepage?: string;
    repository?: { type: string; url: string };
    scripts: Record<string, string>;
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    license?: string;
    packageManager?: string;
    engines?: Record<string, string>;
  };
  expect(pkg.name).toBe(projectName);
  expect(pkg.author).toBe("Jane Doe");
  expect(pkg.license).toBe("MIT");
  if (withUrl) {
    expect(pkg.homepage).toBe(githubUrl);
    expect(pkg.repository).toEqual({ type: "git", url: githubUrl });
  } else {
    expect(pkg.homepage).toBeUndefined();
    expect(pkg.repository).toBeUndefined();
  }
  expect(pkg.scripts.test).toBe("vitest");
  expect(pkg.scripts.check).toBe("biome check .");
  expect(pkg.scripts.prepare).toBe("husky");
  expect(pkg.scripts.e2e).toBe("playwright test");
  expect(pkg.scripts.typecheck).toBe(
    framework === "next" ? "next typegen && tsc --noEmit" : "tsc -b",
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
  expect(pkg.dependencies.clsx).toMatch(/^[\^~]/);
  expect(pkg.dependencies["tailwind-merge"]).toMatch(/^[\^~]/);
  expect(pkg.devDependencies["tw-animate-css"]).toMatch(/^[\^~]/);
  expect(pkg.devDependencies["@playwright/test"]).toMatch(/^[\^~]/);
  expect(pkg.devDependencies.husky).toMatch(/^[\^~]/);
  expect(pkg.devDependencies["@commitlint/cli"]).toMatch(/^[\^~]/);
  expect(pkg.devDependencies["@commitlint/config-conventional"]).toMatch(
    /^[\^~]/,
  );
  if (framework === "vite") {
    expect(pkg.devDependencies["@biomejs/biome"]).toMatch(/^[\^~]/);
  }

  const license = await readFile(join(projectDir, "LICENSE"), "utf8");
  expect(license.startsWith("MIT License\n")).toBe(true);
  expect(license).toContain("Jane Doe");

  for (const file of [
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
    "README.md",
  ]) {
    expect(existsSync(join(projectDir, file)), file).toBe(true);
  }
  const optionalFiles: Array<[string, string]> = [
    [".editorconfig", "editorconfig"],
    ["CODE_OF_CONDUCT.md", "codeOfConduct"],
    ["CONTRIBUTING.md", "contributing"],
    ["SECURITY.md", "security"],
    ["ARCHITECTURE.md", "architecture"],
  ];
  for (const [file, id] of optionalFiles) {
    expect(existsSync(join(projectDir, file)), file).toBe(
      baseDocs.includes(id),
    );
  }
  for (const removed of [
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
    framework === "next"
      ? ["tsconfig.json"]
      : ["tsconfig.app.json", "tsconfig.json"];
  for (const tsconfigFile of tsconfigFiles) {
    const tsconfig = JSON.parse(
      await readFile(join(projectDir, tsconfigFile), "utf8"),
    ) as { compilerOptions?: { paths?: Record<string, string[]> } };
    expect(tsconfig.compilerOptions?.paths?.["@components/*"]).toEqual([
      "./src/components/*",
    ]);
    expect(tsconfig.compilerOptions?.paths?.["@lib/*"]).toEqual([
      "./src/lib/*",
    ]);
    expect(tsconfig.compilerOptions?.paths?.["@hooks/*"]).toEqual([
      "./src/hooks/*",
    ]);
    expect(tsconfig.compilerOptions?.paths?.["@/*"]).toEqual(["./src/*"]);
  }

  expect(await readFile(join(projectDir, ".husky", "pre-commit"), "utf8")).toBe(
    "pnpm check\npnpm test\n",
  );
  expect(await readFile(join(projectDir, ".husky", "commit-msg"), "utf8")).toBe(
    'pnpm exec commitlint --edit "$1"\n',
  );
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
  expect(readme).toContain(`# ${projectName}`);
  expect(readme).toContain("pnpm e2e");
  expect(readme).toContain("pnpm exec playwright install");
  if (withUrl) {
    expect(readme).toContain(
      `[github.com/raulmoracode/${projectName}](${githubUrl})`,
    );
  } else {
    expect(readme).not.toContain("https://github.com");
  }

  expect(existsSync(join(projectDir, ".oxlintrc.json"))).toBe(false);
  expect(existsSync(join(projectDir, "node_modules"))).toBe(true);
  expect(existsSync(join(projectDir, "yarn.lock"))).toBe(false);

  const workspace = await readFile(
    join(projectDir, "pnpm-workspace.yaml"),
    "utf8",
  );
  expect(workspace).toContain("minimumReleaseAge: 10080");
  expect(workspace).toContain("minimumReleaseAgeExclude:");
  expect(workspace).toMatch(/["']@raulmoracode\/\*["']/);
  expect(workspace).toContain("react@");

  const themedCss =
    framework === "next"
      ? join(projectDir, "src", "app", "globals.css")
      : join(projectDir, "src", "index.css");
  expect(await readFile(themedCss, "utf8")).toContain("oklch");
  expect(existsSync(join(projectDir, "src", "package.json"))).toBe(false);

  if (framework === "next") {
    const errorPage = await readFile(
      join(projectDir, "src", "app", "error.tsx"),
      "utf8",
    );
    expect(errorPage.startsWith('"use client";')).toBe(true);
    const pageTsx = await readFile(
      join(projectDir, "src", "app", "page.tsx"),
      "utf8",
    );
    expect(pageTsx).toContain("return <div>hello</div>;");
    expect(existsSync(join(projectDir, "src", "app", "page.module.css"))).toBe(
      false,
    );
  } else {
    const appTsx = await readFile(join(projectDir, "src", "App.tsx"), "utf8");
    expect(appTsx).toContain("return <div>hello</div>;");
    expect(await readFile(join(projectDir, "src", "App.css"), "utf8")).toBe("");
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
  const playwrightConfigFile = await readFile(
    join(projectDir, "playwright.config.ts"),
    "utf8",
  );
  const portExpr = ["$", "{port}"].join("");
  expect(playwrightConfigFile).toContain(
    framework === "next"
      ? `command: \`./node_modules/.bin/next dev --port ${portExpr}\`,`
      : `command: \`./node_modules/.bin/vite --port ${portExpr}\`,`,
  );
  expect(playwrightConfigFile).not.toContain('command: "pnpm dev"');
  const playwrightList = await runCommand(
    "pnpm",
    ["exec", "playwright", "test", "--list"],
    projectDir,
    { CI: "true" },
  );
  expect(playwrightList.stdout).toContain("smoke.e2e.ts");

  if (framework === "next") {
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
}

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
      console.log(`Keeping generated project at: ${workDir}`);
      return;
    }
    await rm(bareRemote, { recursive: true, force: true });
    await rm(workDir, { recursive: true, force: true });
  });

  it("creates, configures, commits and pushes a project with a GitHub URL", async () => {
    const projectName = "with-url";
    const githubUrl = `https://github.com/raulmoracode/${projectName}`;
    await runScenario(projectName, githubUrl);
    const projectDir = join(workDir, projectName);
    await verifyProject(projectDir, { projectName, githubUrl });

    const remoteRefs = await runCommand(
      "git",
      ["rev-parse", "refs/heads/main"],
      bareRemote,
    );
    const localRefs = await runCommand(
      "git",
      ["rev-parse", "refs/heads/main"],
      projectDir,
    );
    expect(remoteRefs.stdout.trim()).toMatch(/^[0-9a-f]{40}$/);
    expect(remoteRefs.stdout.trim()).toBe(localRefs.stdout.trim());
  }, 600_000);

  it("creates and commits a local-only project when no GitHub URL is given", async () => {
    const remoteBefore = await runCommand(
      "git",
      ["rev-parse", "refs/heads/main"],
      bareRemote,
    );
    const projectName = "without-url";
    await runScenario(projectName, "");
    const projectDir = join(workDir, projectName);
    await verifyProject(projectDir, { projectName, githubUrl: "" });

    const remotes = await runCommand("git", ["remote"], projectDir);
    expect(remotes.stdout.trim()).toBe("");
    const remoteAfter = await runCommand(
      "git",
      ["rev-parse", "refs/heads/main"],
      bareRemote,
    );
    expect(remoteAfter.stdout).toBe(remoteBefore.stdout);
  }, 600_000);
});
