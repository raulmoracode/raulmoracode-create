import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { helpText, parseArgs, printHelp, VERSION } from "../src/cli/args.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const defaults = {
  help: false,
  version: false,
  verbose: false,
  yes: false,
  noOpen: false,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseArgs", () => {
  it("defaults to an interactive run without flags", () => {
    expect(parseArgs([])).toEqual(defaults);
  });

  it("detects --verbose", () => {
    expect(parseArgs(["--verbose"]).verbose).toBe(true);
  });

  it("detects --help and -h", () => {
    expect(parseArgs(["--help"]).help).toBe(true);
    expect(parseArgs(["-h"]).help).toBe(true);
  });

  it("detects --version and -V", () => {
    expect(parseArgs(["--version"]).version).toBe(true);
    expect(parseArgs(["-V"]).version).toBe(true);
    expect(parseArgs(["-v"]).version).toBe(false);
  });

  it("detects --yes, -y and --no-open", () => {
    expect(parseArgs(["--yes"])).toEqual({ ...defaults, yes: true });
    expect(parseArgs(["-y"])).toEqual({ ...defaults, yes: true });
    expect(parseArgs(["--no-open"])).toEqual({ ...defaults, noOpen: true });
  });

  it("parses agent flags with values", () => {
    expect(
      parseArgs([
        "--framework",
        "next",
        "--name",
        "my-app",
        "--github",
        "https://github.com/raulmoracode/my-app",
        "--extras",
        "shadcn,theme",
        "--base-docs",
        "contributing,editorconfig",
        "--license",
        "MIT",
        "--holder",
        "Jane Doe",
      ]),
    ).toEqual({
      ...defaults,
      framework: "next",
      name: "my-app",
      github: "https://github.com/raulmoracode/my-app",
      extras: "shadcn,theme",
      baseDocs: "contributing,editorconfig",
      license: "MIT",
      holder: "Jane Doe",
    });
  });

  it("combines flags", () => {
    expect(parseArgs(["--verbose", "--help"])).toEqual({
      ...defaults,
      help: true,
      verbose: true,
    });
  });

  it("ignores positional arguments", () => {
    expect(parseArgs(["something", "--verbose"])).toEqual({
      ...defaults,
      verbose: true,
    });
  });

  it("ignores unknown flags", () => {
    expect(parseArgs(["--whatever"])).toEqual(defaults);
  });
});

describe("help and version output", () => {
  it("VERSION matches package.json and is not duplicated in source", async () => {
    const pkg = JSON.parse(
      await readFile(join(root, "package.json"), "utf8"),
    ) as { version: string };
    expect(VERSION).toBe(pkg.version);
    const source = await readFile(join(root, "src/cli/args.ts"), "utf8");
    expect(source).not.toMatch(/VERSION\s*=\s*["']\d+\.\d+\.\d+/);
    expect(source).toContain("package.json");
  });

  it("help text documents creation, interactive and agent options", () => {
    const text = helpText();
    expect(text).toContain("Usage:");
    expect(text).toContain("raulmoracode-create [options]");
    for (const flag of [
      "--verbose",
      "--yes",
      "-y",
      "--no-open",
      "--framework",
      "--name",
      "--github",
      "--extras",
      "--base-docs",
      "--license",
      "--holder",
      "--help",
      "--version",
    ]) {
      expect(text, flag).toContain(flag);
    }
    expect(text).toContain("--yes --name my-app --framework next");
    expect(text).toContain(VERSION);
    expect(text).not.toContain("Commands:");
  });

  it("printHelp writes the help text to stdout", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    printHelp();
    expect(spy).toHaveBeenCalledWith(helpText());
  });
});
