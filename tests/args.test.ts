import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { helpText, parseArgs, printHelp, VERSION } from "../src/cli/args.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseArgs", () => {
  it("defaults to an interactive run without flags", () => {
    expect(parseArgs([])).toEqual({
      help: false,
      version: false,
      verbose: false,
    });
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

  it("combines flags", () => {
    expect(parseArgs(["--verbose", "--help"])).toEqual({
      help: true,
      version: false,
      verbose: true,
    });
  });

  it("ignores removed commands and flags", () => {
    expect(parseArgs(["upgrade", "--check", "--adopt"])).toEqual({
      help: false,
      version: false,
      verbose: false,
    });
    expect(parseArgs(["doctor"])).toEqual({
      help: false,
      version: false,
      verbose: false,
    });
  });

  it("ignores unknown flags", () => {
    expect(parseArgs(["--whatever"])).toEqual({
      help: false,
      version: false,
      verbose: false,
    });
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

  it("help text documents only the creation command and its options", () => {
    const text = helpText();
    expect(text).toContain("Usage:");
    expect(text).toContain("raulmoracode-create [options]");
    expect(text).toContain("--verbose");
    expect(text).toContain("--help");
    expect(text).toContain("--version");
    expect(text).toContain(VERSION);
    expect(text).not.toContain("upgrade");
    expect(text).not.toContain("doctor");
    expect(text).not.toContain("--check");
    expect(text).not.toContain("--adopt");
    expect(text).not.toContain("--dry-run");
  });

  it("printHelp writes the help text to stdout", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    printHelp();
    expect(spy).toHaveBeenCalledWith(helpText());
  });
});
