import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  agentsNotice,
  architectureMd,
  codeOfConductMd,
  contributingMd,
  readmeMd,
  securityMd,
} from "../src/config/docs.js";
import { configureDocs } from "../src/generators/configure-docs.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "raulmoracode-docs-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

const readmeOptions = {
  projectName: "demo-app",
  githubUrl: "https://github.com/acme/demo-app",
  frameworkLabel: "React + Vite",
};

const templates: Array<[string, () => string]> = [
  ["agentsNotice", agentsNotice],
  ["securityMd", securityMd],
  ["codeOfConductMd", codeOfConductMd],
  ["contributingMd", contributingMd],
  ["architectureMd", architectureMd],
  ["readmeMd", () => readmeMd(readmeOptions)],
];

describe("documentation templates", () => {
  it("end with a single newline and use LF only", () => {
    for (const [name, render] of templates) {
      const content = render();
      expect(content.endsWith("\n"), name).toBe(true);
      expect(content.endsWith("\n\n"), name).toBe(false);
      expect(content, name).not.toContain("\r");
    }
  });

  it("contain no machine paths or tokens", () => {
    for (const [name, render] of templates) {
      const content = render();
      expect(content, name).not.toContain(process.cwd());
      expect(content, name).not.toContain(homedir());
      expect(content, name).not.toMatch(/ghp_|npm_[A-Za-z0-9]|NPM_TOKEN/);
    }
  });
});

describe("agentsNotice", () => {
  it("is only the template notice", () => {
    const content = agentsNotice();
    expect(content).toContain("@raulmoracode/create");
    expect(content).toContain(".opencode/opencode.json");
    expect(content).not.toContain("## Skills");
    expect(content).not.toContain("## Git");
    expect(content).not.toMatch(/^## /m);
    expect(content).not.toContain("pnpm dev");
    expect(content).not.toContain("pnpm test");
    expect(content).not.toContain("├──");
  });
});

describe("readmeMd", () => {
  it("describes the stack, scripts and Playwright install", () => {
    const content = readmeMd(readmeOptions);
    expect(content).toContain("# demo-app");
    expect(content).toContain("React + Vite");
    expect(content).toContain("TypeScript");
    expect(content).toContain("Tailwind CSS");
    expect(content).toContain("Biome");
    expect(content).toContain("Vitest");
    expect(content).toContain("Playwright");
    expect(content).toContain("Husky + Commitlint");
    expect(content).toContain("Node.js 24+");
    expect(content).toContain("pnpm");
    for (const script of [
      "pnpm dev",
      "pnpm check",
      "pnpm format",
      "pnpm lint",
      "pnpm typecheck",
      "pnpm test",
      "pnpm build",
      "pnpm e2e",
    ]) {
      expect(content).toContain(script);
    }
    expect(content).toContain("pnpm exec playwright install");
    expect(content).not.toContain("## Skills");
  });

  it("includes the GitHub URL only when provided", () => {
    const withUrl = readmeMd(readmeOptions);
    expect(withUrl).toContain(
      "[github.com/acme/demo-app](https://github.com/acme/demo-app)",
    );

    const withoutUrl = readmeMd({ ...readmeOptions, githubUrl: "" });
    expect(withoutUrl).not.toContain("https://github.com");
    expect(withoutUrl).not.toContain("github.com");
    expect(withoutUrl).not.toContain("[](");
  });
});

describe("configureDocs", () => {
  it("writes all six documentation files with exact content", async () => {
    const projectDir = await makeTempDir();
    await configureDocs(projectDir, readmeOptions);

    const expected: Record<string, string> = {
      "AGENTS.md": agentsNotice(),
      "SECURITY.md": securityMd(),
      "CODE_OF_CONDUCT.md": codeOfConductMd(),
      "CONTRIBUTING.md": contributingMd(),
      "ARCHITECTURE.md": architectureMd(),
      "README.md": readmeMd(readmeOptions),
    };

    for (const [name, content] of Object.entries(expected)) {
      expect(await readFile(join(projectDir, name), "utf8"), name).toBe(
        content,
      );
    }
  });
});

describe("configureDocs selection", () => {
  it("writes only the selected optional docs and always writes AGENTS/README", async () => {
    const projectDir = await makeTempDir();
    await configureDocs(projectDir, {
      ...readmeOptions,
      baseDocs: {
        codeOfConduct: false,
        contributing: true,
        security: false,
        architecture: false,
        editorconfig: true,
      },
    });

    expect(existsSync(join(projectDir, "AGENTS.md"))).toBe(true);
    expect(existsSync(join(projectDir, "README.md"))).toBe(true);
    expect(existsSync(join(projectDir, "CONTRIBUTING.md"))).toBe(true);
    expect(existsSync(join(projectDir, "CODE_OF_CONDUCT.md"))).toBe(false);
    expect(existsSync(join(projectDir, "SECURITY.md"))).toBe(false);
    expect(existsSync(join(projectDir, "ARCHITECTURE.md"))).toBe(false);
  });
});
