import { describe, expect, it } from "vitest";
import { parseArgs } from "../src/cli/args.js";
import {
  parseBaseDocsFlag,
  parseExtrasFlag,
  parseFlagInputs,
  parseFrameworkFlag,
  parseGitHubUrlFlag,
  parseHolderFlag,
  parseLicenseFlag,
  parseProjectNameFlag,
} from "../src/cli/options.js";

describe("agent flag parsers", () => {
  it("parses framework values", () => {
    expect(parseFrameworkFlag("vite")).toBe("vite");
    expect(parseFrameworkFlag(" NEXT ")).toBe("next");
    expect(() => parseFrameworkFlag("svelte")).toThrow(
      'Invalid --framework "svelte". Expected "vite" or "next".',
    );
  });

  it("validates and trims project names", () => {
    expect(parseProjectNameFlag("  my-app  ")).toBe("my-app");
    expect(() => parseProjectNameFlag("Bad Name")).toThrow("lowercase letters");
    expect(() => parseProjectNameFlag("")).toThrow(
      "The project name cannot be empty.",
    );
  });

  it("normalizes optional GitHub URLs", () => {
    expect(parseGitHubUrlFlag("")).toBe("");
    expect(parseGitHubUrlFlag("   ")).toBe("");
    expect(parseGitHubUrlFlag("https://github.com/o/r.git/")).toBe(
      "https://github.com/o/r",
    );
    expect(() => parseGitHubUrlFlag("http://github.com/o/r")).toThrow(
      "must use https://",
    );
  });

  it("parses extras with none, empty and cascade notes", () => {
    expect(parseExtrasFlag("none")).toEqual({
      selection: { shadcn: false, registry: false, theme: false },
      notes: [],
    });
    expect(parseExtrasFlag("")).toEqual({
      selection: { shadcn: false, registry: false, theme: false },
      notes: [],
    });
    expect(parseExtrasFlag("theme")).toEqual({
      selection: { shadcn: true, registry: true, theme: true },
      notes: [
        "The theme requires the registry: it will be included.",
        "The registry requires shadcn: it will be included.",
      ],
    });
    expect(parseExtrasFlag("shadcn,shadcn")).toEqual({
      selection: { shadcn: true, registry: false, theme: false },
      notes: [],
    });
    expect(() => parseExtrasFlag("shadcn,bogus")).toThrow(
      'Invalid --extras item "bogus". Expected shadcn, registry, theme or none.',
    );
  });

  it("parses base docs with none, ids and file-name aliases", () => {
    expect(parseBaseDocsFlag("none")).toEqual({
      codeOfConduct: false,
      contributing: false,
      security: false,
      architecture: false,
      editorconfig: false,
    });
    expect(parseBaseDocsFlag("contributing,.editorconfig")).toEqual({
      codeOfConduct: false,
      contributing: true,
      security: false,
      architecture: false,
      editorconfig: true,
    });
    expect(parseBaseDocsFlag("SECURITY.md,architecture")).toEqual({
      codeOfConduct: false,
      contributing: false,
      security: true,
      architecture: true,
      editorconfig: false,
    });
    expect(() => parseBaseDocsFlag("bogus")).toThrow(
      'Invalid --base-docs item "bogus".',
    );
  });

  it("parses license values case-insensitively", () => {
    expect(parseLicenseFlag("MIT")).toBe("MIT");
    expect(parseLicenseFlag("apache-2.0")).toBe("Apache-2.0");
    expect(parseLicenseFlag("BSD-3-Clause")).toBe("BSD-3-Clause");
    expect(parseLicenseFlag("gpl-3.0")).toBe("GPL-3.0");
    expect(parseLicenseFlag("Proprietary")).toBe("UNLICENSED");
    expect(parseLicenseFlag("unlicensed")).toBe("UNLICENSED");
    expect(parseLicenseFlag("None")).toBe("none");
    expect(() => parseLicenseFlag("WTFPL")).toThrow(
      'Invalid --license "WTFPL"',
    );
  });

  it("validates and trims the holder", () => {
    expect(parseHolderFlag("  Jane Doe  ")).toBe("Jane Doe");
    expect(() => parseHolderFlag("   ")).toThrow(
      "The license holder cannot be empty.",
    );
  });
});

describe("parseFlagInputs", () => {
  it("returns empty inputs without flags", () => {
    expect(parseFlagInputs(parseArgs([]))).toEqual({});
  });

  it("maps all provided flags", () => {
    expect(
      parseFlagInputs(
        parseArgs([
          "--framework",
          "next",
          "--name",
          "my-app",
          "--github",
          "https://github.com/o/r",
          "--extras",
          "shadcn",
          "--base-docs",
          "security",
          "--license",
          "MIT",
          "--holder",
          "Jane Doe",
        ]),
      ),
    ).toEqual({
      framework: "next",
      projectName: "my-app",
      githubUrl: "https://github.com/o/r",
      extras: {
        selection: { shadcn: true, registry: false, theme: false },
        notes: [],
      },
      baseDocs: {
        codeOfConduct: false,
        contributing: false,
        security: true,
        architecture: false,
        editorconfig: false,
      },
      license: "MIT",
      holder: "Jane Doe",
    });
  });

  it("requires --name with --yes", () => {
    expect(() => parseFlagInputs(parseArgs(["--yes"]))).toThrow(
      "Non-interactive mode (--yes) requires --name <project>.",
    );
  });

  it("requires --holder with --yes unless the license is None", () => {
    expect(() =>
      parseFlagInputs(parseArgs(["--yes", "--name", "my-app"])),
    ).toThrow(
      "Non-interactive mode (--yes) requires --holder <name> when --license is MIT.",
    );
    expect(
      parseFlagInputs(
        parseArgs(["--yes", "--name", "my-app", "--license", "None"]),
      ),
    ).toEqual({
      projectName: "my-app",
      license: "none",
    });
    expect(
      parseFlagInputs(
        parseArgs([
          "--yes",
          "--name",
          "my-app",
          "--license",
          "Apache-2.0",
          "--holder",
          "Jane Doe",
        ]),
      ),
    ).toEqual({
      projectName: "my-app",
      license: "Apache-2.0",
      holder: "Jane Doe",
    });
  });

  it("validates provided flags even without --yes", () => {
    expect(() => parseFlagInputs(parseArgs(["--framework", "svelte"]))).toThrow(
      'Invalid --framework "svelte"',
    );
    expect(() => parseFlagInputs(parseArgs(["--name", "Bad Name"]))).toThrow(
      "lowercase letters",
    );
  });
});
