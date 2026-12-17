import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("publish workflow", () => {
  let yaml: string;
  let stepNames: string[];

  beforeAll(async () => {
    yaml = await readFile(join(root, ".github/workflows/publish.yml"), "utf8");
    stepNames = [...yaml.matchAll(/^ {6}- name: (.+)$/gm)].map(
      (match) => match[1] ?? "",
    );
  });

  function indexOf(name: string): number {
    const index = stepNames.indexOf(name);
    expect(index, `missing step: ${name}`).toBeGreaterThanOrEqual(0);
    return index;
  }

  it("parses and exposes the expected steps in order", () => {
    expect(stepNames).toEqual([
      "Checkout",
      "Validate tag is semver",
      "Resolve package name",
      "Verify tag matches package.json",
      "Verify version is not already published",
      "Verify CHANGELOG.md contains the release section",
      "Verify tag is on main with green CI",
      "Setup pnpm",
      "Setup Node.js",
      "Install dependencies",
      "Typecheck",
      "Build",
      "Test",
      "Verify the build output",
      "Verify the tarball contents",
      "Record tarball checksum",
      "Publish to npm",
      "Verify the published version was built from this commit",
      "Smoke test a clean install from npm",
      "Record release metadata",
      "Create GitHub Release",
    ]);
  });

  it("publishes only from pushed tags, with contents write for the release and checks read", () => {
    expect(yaml).toContain('- "v*"');
    expect(yaml).toContain("permissions:\n  contents: write\n  checks: read");
  });

  it("accepts stable and release-candidate tags only", () => {
    expect(yaml).toContain("^v[0-9]+\\.[0-9]+\\.[0-9]+(-rc\\.[0-9]+)?$");
    expect(yaml).toContain("vX.Y.Z or vX.Y.Z-rc.N");
    expect(yaml).toContain("prerelease=true");
  });

  it("requires the tag to match package.json and be unpublished", () => {
    expect(yaml).toContain(
      `"${"$"}{{ steps.tag.outputs.version }}" != "$version"`,
    );
    expect(yaml).toContain("npm view");
    expect(yaml).toContain("already published on npm");
  });

  it("requires the versioned CHANGELOG section before publishing", () => {
    expect(
      indexOf("Verify CHANGELOG.md contains the release section"),
    ).toBeLessThan(indexOf("Publish to npm"));
    expect(yaml).toContain(`^## \\[${"$"}{version}\\]`);
    expect(yaml).toContain("CHANGELOG.md has no");
  });

  it("requires the tag commit to be on main with required checks green", () => {
    expect(indexOf("Verify tag is on main with green CI")).toBeLessThan(
      indexOf("Publish to npm"),
    );
    expect(yaml).toContain("git merge-base --is-ancestor");
    expect(yaml).toContain("origin/main");
    expect(yaml).toContain("validate e2e-vite e2e-next");
    expect(yaml).toContain("check-runs");
    expect(yaml).toContain("CI must be green on main before publishing");
  });

  it("builds and tests before publishing", () => {
    expect(indexOf("Build")).toBeLessThan(indexOf("Test"));
    expect(indexOf("Test")).toBeLessThan(indexOf("Publish to npm"));
  });

  it("verifies the single-source runtime version and shebang before publishing", () => {
    expect(indexOf("Verify the build output")).toBeLessThan(
      indexOf("Publish to npm"),
    );
    expect(yaml).toContain("#!/usr/bin/env node");
    expect(yaml).toContain(`runtime_version="$(node "$entry" --version)"`);
    expect(yaml).toContain(`"$runtime_version" != "$version"`);
  });

  it("verifies the tarball contents and records its checksum before publishing", () => {
    expect(indexOf("Verify the tarball contents")).toBeLessThan(
      indexOf("Publish to npm"),
    );
    expect(indexOf("Record tarball checksum")).toBeLessThan(
      indexOf("Publish to npm"),
    );
    expect(yaml).toContain("npm publish --dry-run --json");
    expect(yaml).toContain("npm pack --pack-destination");
    expect(yaml).toContain("sha256sum");
    for (const required of [
      "README.md",
      "LICENSE",
      "skills/raulmoracode-create/SKILL.md",
    ]) {
      expect(yaml).toContain(`"${required}"`);
    }
  });

  it("publishes stable tags to latest and pre-releases to next", () => {
    expect(yaml).toContain('dist_tag="next"');
    expect(yaml).toContain('dist_tag="latest"');
    expect(yaml).toContain('npm publish --access public --tag "$dist_tag"');
    expect(yaml).toContain(`NODE_AUTH_TOKEN: ${"$"}{{ secrets.NPM_TOKEN }}`);
  });

  it("verifies after publishing that npm recorded this exact commit", () => {
    expect(
      indexOf("Verify the published version was built from this commit"),
    ).toBeGreaterThan(indexOf("Publish to npm"));
    expect(yaml).toContain("gitHead");
    expect(yaml).toContain('"$published" != "$GITHUB_SHA"');
  });

  it("smoke tests a clean install from npm after publishing", () => {
    expect(indexOf("Smoke test a clean install from npm")).toBeGreaterThan(
      indexOf("Publish to npm"),
    );
    expect(yaml).toContain(`npm install "$pkg@$version"`);
    expect(yaml).toContain(`./node_modules/.bin/raulmoracode-create --version`);
    expect(yaml).toContain(`./node_modules/.bin/raulmoracode-create --help`);
  });

  it("records release metadata and creates a GitHub Release from the changelog", () => {
    expect(indexOf("Record release metadata")).toBeGreaterThan(
      indexOf("Publish to npm"),
    );
    expect(indexOf("Create GitHub Release")).toBeGreaterThan(
      indexOf("Record release metadata"),
    );
    expect(yaml).toContain("GITHUB_STEP_SUMMARY");
    expect(yaml).toContain("Tarball SHA-256");
    expect(yaml).toContain("gh release create");
    expect(yaml).toContain("--notes-file");
    expect(yaml).toContain("--prerelease");
  });

  it("never force-publishes or rewrites history", () => {
    expect(yaml).not.toContain("--force");
    expect(yaml).not.toContain("git push");
  });
});
