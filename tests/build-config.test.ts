import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("tsdown build configuration", () => {
  let config: string;
  let packageJson: string;

  beforeAll(async () => {
    [config, packageJson] = await Promise.all([
      readFile(join(root, "tsdown.config.ts"), "utf8"),
      readFile(join(root, "package.json"), "utf8"),
    ]);
  });

  it("bundles the single CLI entry into dist with Node 24 ESM and minification", () => {
    expect(config).toContain('entry: ["src/index.ts"]');
    expect(config).toContain('format: "esm"');
    expect(config).toContain('platform: "node"');
    expect(config).toContain('target: "node24"');
    expect(config).toContain('outDir: "dist"');
    expect(config).toContain("clean: true");
    expect(config).toContain("dts: false");
    expect(config).toContain("minify: true");
    expect(config).toContain("fixedExtension: false");
    expect(config).toContain("onlyBundle: false");
  });

  it("runs tsdown for build and tsc for typecheck", () => {
    const pkg = JSON.parse(packageJson) as {
      scripts: Record<string, string>;
      devDependencies: Record<string, string>;
      dependencies?: Record<string, string>;
    };
    expect(pkg.scripts.build).toBe("tsdown");
    expect(pkg.scripts.typecheck).toBe("tsc --noEmit");
    expect(pkg.devDependencies.tsdown).toBe("0.23.10");
    expect(pkg.dependencies).toBeUndefined();
  });
});
