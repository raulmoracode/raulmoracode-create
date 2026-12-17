import { mkdtemp, rm, stat, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { biomeConfig } from "../src/config/biome.js";
import { changelogMd } from "../src/config/changelog.js";
import { ciWorkflowYaml } from "../src/config/ci.js";
import { commitlintConfig } from "../src/config/commitlint.js";
import {
  RAULMORACODE_REGISTRY_NAME,
  RAULMORACODE_REGISTRY_URL,
  REGISTRY_PATH_ALIASES,
  REGISTRY_SCOPE_EXCLUDE,
  utilsTs,
} from "../src/config/components.js";
import { editorconfigContent } from "../src/config/editorconfig.js";
import { envExample } from "../src/config/env-example.js";
import { type ExtrasSelection, NO_EXTRAS } from "../src/config/extras.js";
import { REQUIRED_GITIGNORE_ENTRIES } from "../src/config/gitignore.js";
import { huskyCommitMsg, huskyPreCommit } from "../src/config/husky.js";
import { LICENSE_HOLDER, licenseFileContent } from "../src/config/license.js";
import { opencodeConfigJson } from "../src/config/opencode.js";
import {
  playwrightConfig,
  playwrightSmokeSpec,
} from "../src/config/playwright.js";
import { smokeTest, vitestConfig } from "../src/config/testing.js";
import { mergePnpmWorkspaceYaml } from "../src/config/workspace.js";
import { getFramework } from "../src/frameworks/index.js";
import type { PackageJson } from "../src/frameworks/types.js";
import {
  configureBiome,
  formatProject,
  TOOLING_CONFIG_FILES,
} from "../src/generators/configure-biome.js";
import { configureChangelog } from "../src/generators/configure-changelog.js";
import { configureCi } from "../src/generators/configure-ci.js";
import { configureDocs } from "../src/generators/configure-docs.js";
import {
  augmentGitignore,
  configureEditorconfig,
  configureEnvExample,
  requiredGitignoreEntries,
} from "../src/generators/configure-env.js";
import { configureGitHooks } from "../src/generators/configure-git-hooks.js";
import { configureOpencode } from "../src/generators/configure-opencode.js";
import { configurePlaywright } from "../src/generators/configure-playwright.js";
import {
  configureHuskyPrepare,
  devDependencies,
  patchPackageJson,
  runtimeDependencies,
  writeProjectLicense,
} from "../src/generators/configure-project.js";
import { configureShadcn } from "../src/generators/configure-shadcn.js";
import { configureTesting } from "../src/generators/configure-testing.js";
import { applyRegistryTheme } from "../src/generators/configure-theme.js";
import { configureWorkspace } from "../src/generators/configure-workspace.js";
import {
  joinPath,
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

const SHADCN_ONLY: ExtrasSelection = {
  shadcn: true,
  registry: false,
  theme: false,
};
const FULL_EXTRAS: ExtrasSelection = {
  shadcn: true,
  registry: true,
  theme: true,
};

let projectDir = "";

beforeEach(async () => {
  execMock.mockReset();
  projectDir = await mkdtemp(joinPath(tmpdir(), "raulmoracode-generators-"));
});

afterEach(async () => {
  await rm(projectDir, { recursive: true, force: true });
});

async function writeTsconfig(
  file: string,
  paths: Record<string, string[]>,
): Promise<void> {
  await writeTextFile(
    joinPath(projectDir, file),
    `${JSON.stringify({ compilerOptions: { paths } }, null, 2)}\n`,
  );
}

async function readTsconfigPaths(
  file: string,
): Promise<Record<string, string[]>> {
  const config = await readJsonFile<{
    compilerOptions?: { paths?: Record<string, string[]> };
  }>(joinPath(projectDir, file));
  return config.compilerOptions?.paths ?? {};
}

function workspaceExcludes(yaml: string): string[] {
  const entries: string[] = [];
  for (const line of yaml.split("\n")) {
    const match = /^ {2}- '(.+)'$/.exec(line);
    if (match?.[1]) {
      entries.push(match[1]);
    }
  }
  return entries;
}

describe("configureBiome", () => {
  it("writes biome.json and removes tooling configs", async () => {
    for (const file of TOOLING_CONFIG_FILES) {
      await writeTextFile(joinPath(projectDir, file), "old");
    }
    await writeTextFile(joinPath(projectDir, "keep.config.js"), "keep");

    await configureBiome(projectDir);

    expect(await readTextFile(joinPath(projectDir, "biome.json"))).toBe(
      biomeConfig(),
    );
    for (const file of TOOLING_CONFIG_FILES) {
      expect(await pathExists(joinPath(projectDir, file)), file).toBe(false);
    }
    expect(await readTextFile(joinPath(projectDir, "keep.config.js"))).toBe(
      "keep",
    );
  });

  it("formatProject runs Biome check --write in the project cwd", async () => {
    execMock.mockResolvedValue({ code: 0, stdout: "", stderr: "" });

    await formatProject(projectDir, true);

    expect(execMock).toHaveBeenCalledTimes(1);
    expect(execMock).toHaveBeenCalledWith(
      "pnpm",
      ["exec", "biome", "check", "--write", "."],
      { cwd: projectDir, verbose: true },
    );
  });
});

describe("configureChangelog", () => {
  it("writes the minimal changelog", async () => {
    await configureChangelog(projectDir);

    const content = await readTextFile(joinPath(projectDir, "CHANGELOG.md"));
    expect(content).toBe(changelogMd());
    expect(content.startsWith("# Changelog\n")).toBe(true);
    expect(content).toContain("## [Unreleased]");
  });
});

describe("configureCi", () => {
  it("writes the CI workflow with check, typecheck, test, build and e2e", async () => {
    await configureCi(projectDir);

    const workflow = await readTextFile(
      joinPath(projectDir, ".github", "workflows", "ci.yml"),
    );
    expect(workflow).toBe(ciWorkflowYaml());
    expect(workflow).toContain("name: CI");
    for (const command of [
      "pnpm check",
      "pnpm typecheck",
      "pnpm test",
      "pnpm build",
      "pnpm exec playwright install --with-deps chromium",
      "pnpm e2e",
    ]) {
      expect(workflow).toContain(`- run: ${command}`);
    }
    expect(workflow).toContain("playwright install --with-deps chromium");
  });
});

describe("configureEnvExample", () => {
  it("writes framework-specific .env.example files", async () => {
    await configureEnvExample(projectDir, "vite");
    const viteEnv = await readTextFile(joinPath(projectDir, ".env.example"));
    expect(viteEnv).toBe(envExample("vite"));
    expect(viteEnv).toContain("VITE_API_URL=");
    expect(viteEnv).not.toContain("NEXT_PUBLIC_");

    await configureEnvExample(projectDir, "next");
    const nextEnv = await readTextFile(joinPath(projectDir, ".env.example"));
    expect(nextEnv).toBe(envExample("next"));
    expect(nextEnv).toContain("NEXT_PUBLIC_API_URL=");
    expect(nextEnv).not.toContain("VITE_API_URL");
  });
});

describe("configureEditorconfig", () => {
  it("writes the shared .editorconfig", async () => {
    await configureEditorconfig(projectDir);

    const content = await readTextFile(joinPath(projectDir, ".editorconfig"));
    expect(content).toBe(editorconfigContent());
    expect(content).toContain("root = true");
  });
});

describe("gitignore", () => {
  it("requiredGitignoreEntries includes .env.example and .opencode negations", () => {
    const entries = requiredGitignoreEntries();
    expect(entries).toEqual([...REQUIRED_GITIGNORE_ENTRIES]);
    expect(entries).toContain("!.env.example");
    expect(entries).toContain("!.opencode/");
    expect(entries).toContain("!.opencode/opencode.json");
    expect(entries.indexOf("!.env.example")).toBeGreaterThan(
      entries.indexOf(".env.*"),
    );
  });

  it("augmentGitignore merges missing entries keeping existing lines", async () => {
    const gitignorePath = joinPath(projectDir, ".gitignore");
    await writeTextFile(gitignorePath, "node_modules\ncustom.txt\n\n# local\n");

    await augmentGitignore(projectDir);

    const first = await readTextFile(gitignorePath);
    expect(first.startsWith("node_modules\ncustom.txt\n\n# local\n")).toBe(
      true,
    );
    const lines = first.split("\n");
    for (const entry of requiredGitignoreEntries()) {
      expect(lines).toContain(entry);
    }
    expect(lines.filter((line) => line === "node_modules")).toHaveLength(1);
    expect(lines.filter((line) => line === "custom.txt")).toHaveLength(1);
  });

  it("augmentGitignore does not rewrite the file when already complete", async () => {
    const gitignorePath = joinPath(projectDir, ".gitignore");
    await augmentGitignore(projectDir);
    const first = await readTextFile(gitignorePath);
    expect(first).toBe(`${REQUIRED_GITIGNORE_ENTRIES.join("\n")}\n`);

    const oldTime = new Date("2000-01-01T00:00:00.000Z");
    await utimes(gitignorePath, oldTime, oldTime);
    const before = await stat(gitignorePath);

    await augmentGitignore(projectDir);

    expect(await readTextFile(gitignorePath)).toBe(first);
    const after = await stat(gitignorePath);
    expect(after.mtimeMs).toBe(before.mtimeMs);
  });
});

describe("configureGitHooks", () => {
  it("writes hooks and commitlint config with executable hooks", async () => {
    const preCommitPath = joinPath(projectDir, ".husky", "pre-commit");
    const commitMsgPath = joinPath(projectDir, ".husky", "commit-msg");

    await configureGitHooks(projectDir);

    const preCommit = await readTextFile(preCommitPath);
    expect(preCommit).toBe(huskyPreCommit());
    expect(preCommit).toBe("pnpm check\npnpm test\n");
    const commitMsg = await readTextFile(commitMsgPath);
    expect(commitMsg).toBe(huskyCommitMsg());
    expect(commitMsg).toBe('pnpm exec commitlint --edit "$1"\n');
    expect(
      await readTextFile(joinPath(projectDir, "commitlint.config.ts")),
    ).toBe(commitlintConfig());
    if (process.platform !== "win32") {
      expect((await stat(preCommitPath)).mode & 0o777).toBe(0o755);
      expect((await stat(commitMsgPath)).mode & 0o777).toBe(0o755);
    }
  });
});

describe("configureOpencode", () => {
  it("writes .opencode/opencode.json equal to opencodeConfigJson()", async () => {
    await configureOpencode(projectDir);

    const raw = await readTextFile(
      joinPath(projectDir, ".opencode", "opencode.json"),
    );
    expect(raw).toBe(opencodeConfigJson());
    const config = JSON.parse(raw) as { $schema: string; skills: string[] };
    expect(config.$schema).toBe("https://opencode.ai/config.json");
    expect(config.skills).toContain(
      "https://raulmoracode.github.io/raulmoracode-skills/",
    );
  });
});

describe("configureTesting", () => {
  it("writes vitest.config.ts and the smoke test", async () => {
    await configureTesting(projectDir);

    expect(await readTextFile(joinPath(projectDir, "vitest.config.ts"))).toBe(
      vitestConfig(),
    );
    expect(
      await readTextFile(joinPath(projectDir, "src", "test", "smoke.test.tsx")),
    ).toBe(smokeTest());
  });
});

describe("configurePlaywright", () => {
  for (const id of ["vite", "next"] as const) {
    it(`writes config and smoke spec for ${id}`, async () => {
      await configurePlaywright(projectDir, getFramework(id));

      const config = await readTextFile(
        joinPath(projectDir, "playwright.config.ts"),
      );
      expect(config).toBe(playwrightConfig(id));
      expect(config).toContain(
        id === "vite" ? "const port = 5173;" : "const port = 3000;",
      );
      expect(
        await readTextFile(joinPath(projectDir, "e2e", "smoke.e2e.ts")),
      ).toBe(playwrightSmokeSpec());
    });
  }
});

describe("configureShadcn", () => {
  it("omits registries and leaves tsconfig aliases untouched without registry", async () => {
    const existing = { "@/*": ["./src/*"], "@custom/*": ["./custom/*"] };
    await writeTsconfig("tsconfig.app.json", existing);
    await writeTsconfig("tsconfig.json", existing);

    await configureShadcn(projectDir, vite, SHADCN_ONLY);

    const config = JSON.parse(
      await readTextFile(joinPath(projectDir, "components.json")),
    ) as {
      rsc: boolean;
      tailwind: { css: string };
      aliases: Record<string, string>;
      registries?: unknown;
    };
    expect(config.rsc).toBe(false);
    expect(config.tailwind.css).toBe("src/index.css");
    expect("registries" in config).toBe(false);
    expect(config.aliases).toMatchObject({
      components: "@/components",
      ui: "@/components/ui",
      lib: "@/lib",
      hooks: "@/hooks",
      utils: "@/lib/utils",
    });
    expect(
      await readTextFile(joinPath(projectDir, "src", "lib", "utils.ts")),
    ).toBe(utilsTs());
    expect(await readTsconfigPaths("tsconfig.app.json")).toEqual(existing);
    expect(await readTsconfigPaths("tsconfig.json")).toEqual(existing);
  });

  it("writes registries and adds aliases to both vite tsconfigs preserving @/*", async () => {
    const existing = { "@/*": ["./src/*"], "@custom/*": ["./custom/*"] };
    await writeTsconfig("tsconfig.app.json", existing);
    await writeTsconfig("tsconfig.json", existing);

    await configureShadcn(projectDir, vite, {
      ...SHADCN_ONLY,
      registry: true,
    });

    const config = JSON.parse(
      await readTextFile(joinPath(projectDir, "components.json")),
    ) as {
      rsc: boolean;
      registries?: Record<string, string>;
    };
    expect(config.rsc).toBe(false);
    expect(config.registries).toEqual({
      [RAULMORACODE_REGISTRY_NAME]: RAULMORACODE_REGISTRY_URL,
    });
    expect(config.registries?.["@raulmoracode"]).toBe(
      "https://registry.raulmoracode.com/r/{name}.json",
    );
    const expectedPaths = { ...REGISTRY_PATH_ALIASES, ...existing };
    expect(await readTsconfigPaths("tsconfig.app.json")).toEqual(expectedPaths);
    expect(await readTsconfigPaths("tsconfig.json")).toEqual(expectedPaths);
  });

  it("adds aliases to the next root tsconfig.json and keeps rsc options", async () => {
    const existing = { "@/*": ["./src/*"] };
    await writeTsconfig("tsconfig.json", existing);

    await configureShadcn(projectDir, next, {
      ...SHADCN_ONLY,
      registry: true,
    });

    const config = JSON.parse(
      await readTextFile(joinPath(projectDir, "components.json")),
    ) as {
      rsc: boolean;
      tailwind: { css: string };
      registries?: Record<string, string>;
    };
    expect(config.rsc).toBe(true);
    expect(config.tailwind.css).toBe("src/app/globals.css");
    expect(config.registries?.["@raulmoracode"]).toBe(
      RAULMORACODE_REGISTRY_URL,
    );
    expect(await readTsconfigPaths("tsconfig.json")).toEqual({
      ...REGISTRY_PATH_ALIASES,
      ...existing,
    });
    expect(await pathExists(joinPath(projectDir, "tsconfig.app.json"))).toBe(
      false,
    );
  });
});

describe("applyRegistryTheme", () => {
  it("runs the theme add, cleans vite leftovers and restores aliases", async () => {
    execMock.mockResolvedValue({ code: 0, stdout: "", stderr: "" });
    const existing = { "@/*": ["./src/*"] };
    await writeTsconfig("tsconfig.app.json", existing);
    await writeTsconfig("tsconfig.json", existing);
    await writeTextFile(joinPath(projectDir, "src", "package.json"), "{}");
    await writeTextFile(joinPath(projectDir, "src", "tsconfig.json"), "{}");
    await writeTextFile(
      joinPath(projectDir, "src", "postcss.config.mjs"),
      "export default {};",
    );
    await writeTextFile(
      joinPath(projectDir, "src", "app", "globals.css"),
      '@import "tailwindcss";',
    );

    await applyRegistryTheme(projectDir, vite, true);

    expect(execMock).toHaveBeenCalledTimes(1);
    expect(execMock).toHaveBeenCalledWith(
      "pnpm",
      [
        "dlx",
        "shadcn@4.21.0",
        "add",
        "@raulmoracode/theme",
        "--yes",
        "--overwrite",
      ],
      { cwd: projectDir, verbose: true },
    );
    for (const file of [
      "package.json",
      "tsconfig.json",
      "postcss.config.mjs",
    ]) {
      expect(await pathExists(joinPath(projectDir, "src", file)), file).toBe(
        false,
      );
    }
    expect(
      await pathExists(joinPath(projectDir, "src", "app", "globals.css")),
    ).toBe(false);
    expect(await pathExists(joinPath(projectDir, "src", "app"))).toBe(false);
    const expectedAliases = { ...REGISTRY_PATH_ALIASES, ...existing };
    expect(await readTsconfigPaths("tsconfig.app.json")).toEqual(
      expectedAliases,
    );
    expect(await readTsconfigPaths("tsconfig.json")).toEqual(expectedAliases);
  });

  it("keeps next globals.css and still restores registry aliases", async () => {
    execMock.mockResolvedValue({ code: 0, stdout: "", stderr: "" });
    const existing = { "@custom/*": ["./custom/*"] };
    await writeTsconfig("tsconfig.json", existing);
    await writeTextFile(joinPath(projectDir, "src", "package.json"), "{}");
    await writeTextFile(joinPath(projectDir, "src", "tsconfig.json"), "{}");
    await writeTextFile(
      joinPath(projectDir, "src", "postcss.config.mjs"),
      "export default {};",
    );
    const globalsPath = joinPath(projectDir, "src", "app", "globals.css");
    await writeTextFile(globalsPath, "keep");

    await applyRegistryTheme(projectDir, next, false);

    expect(execMock).toHaveBeenCalledWith(
      "pnpm",
      [
        "dlx",
        "shadcn@4.21.0",
        "add",
        "@raulmoracode/theme",
        "--yes",
        "--overwrite",
      ],
      { cwd: projectDir, verbose: false },
    );
    for (const file of [
      "package.json",
      "tsconfig.json",
      "postcss.config.mjs",
    ]) {
      expect(await pathExists(joinPath(projectDir, "src", file)), file).toBe(
        false,
      );
    }
    expect(await readTextFile(globalsPath)).toBe("keep");
    expect(await readTsconfigPaths("tsconfig.json")).toEqual({
      ...REGISTRY_PATH_ALIASES,
      ...existing,
    });
  });
});

describe("configureWorkspace", () => {
  const locked = [
    "nested@1.0.0",
    "react-dom@19.2.0",
    "react@19.2.0",
    "typescript@7.0.2",
    "vitest@5.0.2",
  ];
  const listJson = JSON.stringify([
    {
      name: "demo",
      dependencies: {
        react: { version: "19.2.0" },
        "react-dom": { version: "19.2.0" },
      },
      devDependencies: {
        vitest: { version: "5.0.2" },
        typescript: {
          version: "7.0.2",
          dependencies: {
            nested: { version: "1.0.0" },
          },
        },
      },
    },
  ]);

  it("writes minimumReleaseAge and sorted lockfile excludes", async () => {
    execMock.mockResolvedValue({ code: 0, stdout: listJson, stderr: "" });

    await configureWorkspace(projectDir, NO_EXTRAS, true);

    expect(execMock).toHaveBeenCalledWith(
      "pnpm",
      ["list", "--depth", "Infinity", "--json"],
      { cwd: projectDir, verbose: true },
    );
    const yaml = await readTextFile(
      joinPath(projectDir, "pnpm-workspace.yaml"),
    );
    expect(yaml).toContain("minimumReleaseAge: 10080\n");
    expect(yaml).toBe(mergePnpmWorkspaceYaml(null, locked));
    expect(workspaceExcludes(yaml)).toEqual(locked);
    expect(workspaceExcludes(yaml)).toEqual(
      [...workspaceExcludes(yaml)].sort(),
    );
    expect(yaml).not.toContain("@raulmoracode/*");
  });

  it("adds the registry scope exclusion when registry is enabled", async () => {
    execMock.mockResolvedValue({ code: 0, stdout: listJson, stderr: "" });

    await configureWorkspace(
      projectDir,
      { ...NO_EXTRAS, shadcn: true, registry: true },
      false,
    );

    const yaml = await readTextFile(
      joinPath(projectDir, "pnpm-workspace.yaml"),
    );
    const expected = [...locked, REGISTRY_SCOPE_EXCLUDE].sort();
    expect(yaml).toBe(mergePnpmWorkspaceYaml(null, expected));
    expect(workspaceExcludes(yaml)).toEqual(expected);
    expect(workspaceExcludes(yaml)).toContain("@raulmoracode/*");
  });

  it("still writes minimumReleaseAge when pnpm list fails", async () => {
    execMock.mockRejectedValue(new Error("pnpm list failed"));

    await configureWorkspace(projectDir, NO_EXTRAS, false);

    const yaml = await readTextFile(
      joinPath(projectDir, "pnpm-workspace.yaml"),
    );
    expect(yaml).toBe("minimumReleaseAge: 10080\n");
    expect(yaml).not.toContain("minimumReleaseAgeExclude");
  });

  it("still writes minimumReleaseAge and the registry scope when pnpm list fails with registry on", async () => {
    execMock.mockRejectedValue(new Error("pnpm list failed"));

    await configureWorkspace(
      projectDir,
      { ...NO_EXTRAS, shadcn: true, registry: true },
      false,
    );

    const yaml = await readTextFile(
      joinPath(projectDir, "pnpm-workspace.yaml"),
    );
    expect(yaml).toBe(mergePnpmWorkspaceYaml(null, [REGISTRY_SCOPE_EXCLUDE]));
    expect(yaml).toContain("minimumReleaseAge: 10080\n");
    expect(workspaceExcludes(yaml)).toEqual(["@raulmoracode/*"]);
  });
});

describe("patchPackageJson", () => {
  const githubUrl = "https://github.com/ada/demo-app";
  const authorOptions = {
    author: { name: "Ada Lovelace", url: "https://example.com/ada" },
    license: "MIT" as const,
  };

  it("patches metadata, scripts, dependencies and preserves unknown fields (vite)", async () => {
    const fixture = {
      name: "scaffold-name",
      version: "0.0.0",
      private: false,
      type: "commonjs",
      scripts: { dev: "old", build: "old-build" },
      dependencies: {
        react: "^19.2.0",
        "react-dom": "^19.2.0",
        clsx: "^2.1.1",
        eslint: "^9.39.0",
        "@eslint/js": "^9.39.0",
        oxlint: "^1.30.0",
        globals: "^16.4.0",
      },
      devDependencies: {
        "@vitejs/plugin-react": "^5.1.0",
        vite: "^8.0.0",
        typescript: "~5.9.0",
        eslint: "^9.39.0",
        "eslint-plugin-react-hooks": "^7.0.0",
        "@typescript-eslint/parser": "^8.46.0",
        oxlint: "^1.30.0",
        globals: "^16.4.0",
      },
      engines: { node: ">=20" },
      packageManager: "pnpm@9.15.0",
      customField: { nested: [1, 2, 3] },
      unknownString: "keep-me",
    };
    await writeTextFile(
      joinPath(projectDir, "package.json"),
      `${JSON.stringify(fixture, null, 2)}\n`,
    );

    await patchPackageJson(
      projectDir,
      vite,
      "demo-app",
      githubUrl,
      authorOptions,
    );

    const pkg = await readJsonFile<PackageJson>(
      joinPath(projectDir, "package.json"),
    );
    expect(pkg.name).toBe("demo-app");
    expect(pkg.version).toBe("0.1.0");
    expect(pkg.private).toBe(true);
    expect(pkg.type).toBe("module");
    expect(pkg.scripts).toEqual(vite.scripts());
    expect(pkg.scripts?.typecheck).toBe("tsc -b");
    expect(pkg.author).toEqual(authorOptions.author);
    expect(pkg.homepage).toBe(githubUrl);
    expect(pkg.repository).toEqual({ type: "git", url: githubUrl });
    expect(pkg.license).toBe("MIT");
    for (const dep of ["eslint", "@eslint/js", "oxlint", "globals"]) {
      expect(pkg.dependencies).not.toHaveProperty(dep);
      expect(pkg.devDependencies).not.toHaveProperty(dep);
    }
    expect(pkg.devDependencies).not.toHaveProperty("eslint-plugin-react-hooks");
    expect(pkg.devDependencies).not.toHaveProperty("@typescript-eslint/parser");
    expect(pkg.dependencies).toMatchObject({
      react: "^19.2.0",
      "react-dom": "^19.2.0",
      clsx: "^2.1.1",
    });
    expect(pkg.devDependencies).toMatchObject({
      "@vitejs/plugin-react": "^5.1.0",
      vite: "^8.0.0",
      typescript: "~5.9.0",
    });
    expect("engines" in pkg).toBe(false);
    expect("packageManager" in pkg).toBe(false);
    expect(pkg.customField).toEqual({ nested: [1, 2, 3] });
    expect(pkg.unknownString).toBe("keep-me");
    const raw = await readTextFile(joinPath(projectDir, "package.json"));
    expect(raw.endsWith("\n")).toBe(true);
    expect(JSON.parse(raw)).toEqual(pkg);
  });

  it("patches next scripts and removes eslint/oxlint from both sections", async () => {
    const fixture = {
      name: "scaffold-next",
      dependencies: {
        next: "^16.0.0",
        react: "^19.2.0",
        "react-dom": "^19.2.0",
        eslint: "^9.0.0",
      },
      devDependencies: {
        typescript: "^5.9.0",
        "@types/react": "^19.0.0",
        "@types/node": "^24.0.0",
        eslint: "^9.0.0",
        "eslint-config-next": "^16.0.0",
        oxlint: "^1.30.0",
      },
    };
    await writeTextFile(
      joinPath(projectDir, "package.json"),
      `${JSON.stringify(fixture, null, 2)}\n`,
    );

    await patchPackageJson(
      projectDir,
      next,
      "next-app",
      "https://github.com/ada/next-app",
      authorOptions,
    );

    const pkg = await readJsonFile<PackageJson>(
      joinPath(projectDir, "package.json"),
    );
    expect(pkg.scripts).toEqual(next.scripts());
    expect(pkg.scripts?.typecheck).toBe("next typegen && tsc --noEmit");
    for (const dep of ["eslint", "eslint-config-next", "oxlint"]) {
      expect(pkg.dependencies).not.toHaveProperty(dep);
      expect(pkg.devDependencies).not.toHaveProperty(dep);
    }
    expect(pkg.dependencies).toMatchObject({
      next: "^16.0.0",
      react: "^19.2.0",
      "react-dom": "^19.2.0",
    });
    expect(pkg.devDependencies).toMatchObject({
      typescript: "^5.9.0",
      "@types/react": "^19.0.0",
      "@types/node": "^24.0.0",
    });
  });

  it("deletes license when the choice is none", async () => {
    await writeTextFile(
      joinPath(projectDir, "package.json"),
      `${JSON.stringify(
        { name: "demo", license: "MIT", dependencies: { react: "^19.0.0" } },
        null,
        2,
      )}\n`,
    );

    await patchPackageJson(projectDir, vite, "demo", githubUrl, {
      author: authorOptions.author,
      license: "none",
    });

    const pkg = await readJsonFile<PackageJson>(
      joinPath(projectDir, "package.json"),
    );
    expect("license" in pkg).toBe(false);
  });

  it.each(["Apache-2.0", "UNLICENSED"] as const)(
    "writes license %s",
    async (license) => {
      await writeTextFile(
        joinPath(projectDir, "package.json"),
        `${JSON.stringify({ name: "demo" }, null, 2)}\n`,
      );

      await patchPackageJson(projectDir, vite, "demo", githubUrl, {
        author: authorOptions.author,
        license,
      });

      const pkg = await readJsonFile<PackageJson>(
        joinPath(projectDir, "package.json"),
      );
      expect(pkg.license).toBe(license);
    },
  );

  it("configureHuskyPrepare adds prepare: husky after patchPackageJson and stays stable", async () => {
    await writeTextFile(
      joinPath(projectDir, "package.json"),
      `${JSON.stringify(
        {
          name: "scaffold",
          dependencies: { react: "^19.2.0" },
        },
        null,
        2,
      )}\n`,
    );
    await patchPackageJson(
      projectDir,
      vite,
      "demo-app",
      githubUrl,
      authorOptions,
    );

    await configureHuskyPrepare(projectDir);

    const first = await readTextFile(joinPath(projectDir, "package.json"));
    const pkg = JSON.parse(first) as PackageJson;
    expect(pkg.scripts).toEqual({ ...vite.scripts(), prepare: "husky" });
    expect(pkg.scripts?.check).toBe("biome check .");

    await configureHuskyPrepare(projectDir);

    const second = await readTextFile(joinPath(projectDir, "package.json"));
    expect(second).toBe(first);
    expect(JSON.parse(second)).toEqual(pkg);
  });
});

describe("dependency lists", () => {
  const baseDev = [
    "@biomejs/biome",
    "vitest",
    "@testing-library/react",
    "@testing-library/dom",
    "jsdom",
    "@playwright/test",
    "husky",
    "@commitlint/cli",
    "@commitlint/config-conventional",
  ];

  it("runtimeDependencies adds clsx and tailwind-merge only for shadcn", () => {
    expect(runtimeDependencies(NO_EXTRAS)).toEqual([]);
    expect(runtimeDependencies(SHADCN_ONLY)).toEqual([
      "clsx",
      "tailwind-merge",
    ]);
    expect(runtimeDependencies({ ...NO_EXTRAS, registry: true })).toEqual([]);
    expect(runtimeDependencies({ ...NO_EXTRAS, theme: true })).toEqual([]);
  });

  it("devDependencies includes base tools and framework tailwind deps", () => {
    expect(devDependencies(vite, NO_EXTRAS)).toEqual([
      ...baseDev,
      "tailwindcss",
      "@tailwindcss/vite",
    ]);
    expect(devDependencies(next, NO_EXTRAS)).toEqual([
      ...baseDev,
      "tailwindcss",
      "@tailwindcss/postcss",
      "postcss",
    ]);
  });

  it("adds tw-animate-css only with the theme extra", () => {
    expect(
      devDependencies(vite, { ...SHADCN_ONLY, registry: true }),
    ).not.toContain("tw-animate-css");
    expect(devDependencies(vite, FULL_EXTRAS)).toEqual([
      ...baseDev,
      "tailwindcss",
      "@tailwindcss/vite",
      "tw-animate-css",
    ]);
    expect(devDependencies(next, FULL_EXTRAS)).toEqual([
      ...baseDev,
      "tailwindcss",
      "@tailwindcss/postcss",
      "postcss",
      "tw-animate-css",
    ]);
  });

  it("returns bare package names without versions, ranges or duplicates", () => {
    const runtime = runtimeDependencies(SHADCN_ONLY);
    const devLists = [
      devDependencies(vite, FULL_EXTRAS),
      devDependencies(next, FULL_EXTRAS),
    ];
    for (const name of [...runtime, ...devLists.flat()]) {
      expect(name).not.toMatch(/@\d+\.\d+/);
      expect(name).not.toMatch(/[\s^~<>]/);
    }
    for (const list of devLists) {
      expect(new Set(list).size).toBe(list.length);
    }
  });
});

describe("writeProjectLicense", () => {
  it("uses MIT and the default holder when no options are given", async () => {
    await writeProjectLicense(projectDir, 2030);

    const content = await readTextFile(joinPath(projectDir, "LICENSE"));
    expect(content).toBe(
      licenseFileContent("MIT", { holder: LICENSE_HOLDER, year: 2030 }),
    );
    expect(content).toContain("MIT License");
    expect(content).toContain(`Copyright (c) 2030 ${LICENSE_HOLDER}`);
  });

  it("writes MIT, Apache-2.0 and UNLICENSED with holder and year", async () => {
    await writeProjectLicense(projectDir, 2031, {
      holder: "Ada Lovelace",
      license: "MIT",
    });
    expect(await readTextFile(joinPath(projectDir, "LICENSE"))).toBe(
      licenseFileContent("MIT", { holder: "Ada Lovelace", year: 2031 }),
    );

    await writeProjectLicense(projectDir, 2032, {
      holder: "Grace Hopper",
      license: "Apache-2.0",
    });
    const apache = await readTextFile(joinPath(projectDir, "LICENSE"));
    expect(apache).toBe(
      licenseFileContent("Apache-2.0", { holder: "Grace Hopper", year: 2032 }),
    );
    expect(apache).toContain("Copyright (c) 2032 Grace Hopper");
    expect(apache).toContain("Apache License");
    expect(apache).toContain("Version 2.0");

    await writeProjectLicense(projectDir, 2033, {
      holder: "Alan Turing",
      license: "UNLICENSED",
    });
    const unlicensed = await readTextFile(joinPath(projectDir, "LICENSE"));
    expect(unlicensed).toBe(
      licenseFileContent("UNLICENSED", { holder: "Alan Turing", year: 2033 }),
    );
    expect(unlicensed).toContain("All rights reserved.");
    expect(unlicensed).toContain("Copyright (c) 2033 Alan Turing");
  });

  it("removes LICENSE when the choice is none", async () => {
    const licensePath = joinPath(projectDir, "LICENSE");
    await writeTextFile(licensePath, "old license");

    await writeProjectLicense(projectDir, 2034, { license: "none" });

    expect(await pathExists(licensePath)).toBe(false);
  });
});

describe("configureDocs", () => {
  it("writes the six documentation files", async () => {
    await configureDocs(projectDir, {
      projectName: "demo-app",
      githubUrl: "https://github.com/ada/demo-app",
      frameworkLabel: "React + Vite",
    });

    for (const file of [
      "AGENTS.md",
      "SECURITY.md",
      "CODE_OF_CONDUCT.md",
      "CONTRIBUTING.md",
      "ARCHITECTURE.md",
      "README.md",
    ]) {
      const content = await readTextFile(joinPath(projectDir, file));
      expect(content.trim().length, file).toBeGreaterThan(0);
    }
    const readme = await readTextFile(joinPath(projectDir, "README.md"));
    expect(readme).toContain("# demo-app");
    expect(readme).toContain("React + Vite");
  });
});
