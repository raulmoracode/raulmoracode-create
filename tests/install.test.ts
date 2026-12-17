import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ExtrasSelection, NO_EXTRAS } from "../src/config/extras.js";
import { getFramework } from "../src/frameworks/index.js";
import { installDependencies } from "../src/generators/configure-project.js";
import { joinPath } from "../src/utils/filesystem.js";

const execMock = vi.hoisted(() => vi.fn());

vi.mock("../src/utils/exec.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/exec.js")>();
  return { ...actual, exec: execMock };
});

const vite = getFramework("vite");
const next = getFramework("next");

const BASE_DEV = [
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
const VITE_TAILWIND = ["tailwindcss", "@tailwindcss/vite"];
const NEXT_TAILWIND = ["tailwindcss", "@tailwindcss/postcss", "postcss"];

interface RecordedCall {
  command: string;
  args: string[];
  options: { cwd?: string; verbose?: boolean };
}

let projectDir = "";

beforeEach(async () => {
  execMock.mockReset();
  execMock.mockResolvedValue({ code: 0, stdout: "", stderr: "" });
  projectDir = await mkdtemp(joinPath(tmpdir(), "raulmoracode-install-"));
});

afterEach(async () => {
  await rm(projectDir, { recursive: true, force: true });
});

function recordedCalls(): RecordedCall[] {
  return execMock.mock.calls.map(([command, args, options]) => ({
    command: command as string,
    args: args as string[],
    options: (options ?? {}) as { cwd?: string; verbose?: boolean },
  }));
}

describe("installDependencies", () => {
  it("installs base deps first and skips the runtime add with no extras (vite)", async () => {
    await installDependencies(projectDir, vite, true, NO_EXTRAS);

    const calls = recordedCalls();
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual({
      command: "pnpm",
      args: ["install", "--no-frozen-lockfile"],
      options: { cwd: projectDir, verbose: true },
    });
    expect(calls[1]?.command).toBe("pnpm");
    expect(calls[1]?.args).toEqual([
      "add",
      "-D",
      ...BASE_DEV,
      ...VITE_TAILWIND,
    ]);
    expect(calls[1]?.options).toEqual({ cwd: projectDir, verbose: true });
    expect(calls[1]?.args).not.toContain("clsx");
    expect(calls[1]?.args).not.toContain("tailwind-merge");
    expect(calls[1]?.args).not.toContain("tw-animate-css");
  });

  it("uses next tailwind dev dependencies when framework is next", async () => {
    await installDependencies(projectDir, next, false, NO_EXTRAS);

    const calls = recordedCalls();
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual({
      command: "pnpm",
      args: ["install", "--no-frozen-lockfile"],
      options: { cwd: projectDir, verbose: false },
    });
    expect(calls[1]?.args).toEqual([
      "add",
      "-D",
      ...BASE_DEV,
      ...NEXT_TAILWIND,
    ]);
    expect(calls[1]?.options).toEqual({ cwd: projectDir, verbose: false });
  });

  it("adds shadcn runtime deps before dev deps when shadcn is selected", async () => {
    const extras: ExtrasSelection = {
      shadcn: true,
      registry: false,
      theme: false,
    };

    await installDependencies(projectDir, vite, true, extras);

    const calls = recordedCalls();
    expect(calls).toHaveLength(3);
    expect(calls.map((call) => call.args)).toEqual([
      ["install", "--no-frozen-lockfile"],
      ["add", "clsx", "tailwind-merge"],
      ["add", "-D", ...BASE_DEV, ...VITE_TAILWIND],
    ]);
    for (const call of calls) {
      expect(call.command).toBe("pnpm");
      expect(call.options).toEqual({ cwd: projectDir, verbose: true });
    }
    expect(calls[2]?.args).not.toContain("tw-animate-css");
  });

  it("includes tw-animate-css in dev deps only when theme is selected (next)", async () => {
    const extras: ExtrasSelection = {
      shadcn: true,
      registry: true,
      theme: true,
    };

    await installDependencies(projectDir, next, false, extras);

    const calls = recordedCalls();
    expect(calls).toHaveLength(3);
    expect(calls.map((call) => call.args)).toEqual([
      ["install", "--no-frozen-lockfile"],
      ["add", "clsx", "tailwind-merge"],
      ["add", "-D", ...BASE_DEV, ...NEXT_TAILWIND, "tw-animate-css"],
    ]);
    for (const call of calls) {
      expect(call.command).toBe("pnpm");
      expect(call.options).toEqual({ cwd: projectDir, verbose: false });
    }
  });

  it("passes only bare package names without version suffixes or duplicates", async () => {
    await installDependencies(projectDir, next, false, {
      shadcn: true,
      registry: true,
      theme: true,
    });

    const packages = recordedCalls()
      .filter((call) => call.args[0] === "add")
      .flatMap((call) => call.args.slice(1).filter((token) => token !== "-D"));
    expect(packages).toContain("clsx");
    expect(packages).toContain("tailwind-merge");
    expect(packages).toContain("tw-animate-css");
    for (const name of packages) {
      expect(name, name).not.toMatch(/@\d+\.\d+/);
      expect(name, name).not.toMatch(/[\s^~<>]/);
    }
    expect(new Set(packages).size).toBe(packages.length);
  });
});
