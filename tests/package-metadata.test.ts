import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { VERSION } from "../src/cli/args.js";
import { readJsonFile } from "../src/utils/filesystem.js";

interface RepoPackageJson {
  name: string;
  version: string;
  bin: Record<string, string>;
  files: string[];
  main: string;
  exports: Record<string, string>;
  engines: Record<string, string>;
  packageManager: string;
  license: string;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  publishConfig: { registry: string; access: string };
}

const exactVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

let pkg = {} as RepoPackageJson;

beforeAll(async () => {
  pkg = await readJsonFile<RepoPackageJson>(
    fileURLToPath(new URL("../package.json", import.meta.url)),
  );
});

describe("package metadata", () => {
  it("is named @raulmoracode/create and matches the runtime VERSION", () => {
    expect(pkg.name).toBe("@raulmoracode/create");
    expect(pkg.version).toBe(VERSION);
    expect(pkg.version).toMatch(exactVersion);
  });

  it("exposes a single raulmoracode-create bin pointing to dist/index.js", () => {
    expect(pkg.bin).toEqual({
      "raulmoracode-create": "./dist/index.js",
    });
    expect(Object.keys(pkg.bin)).toEqual(["raulmoracode-create"]);
    expect(pkg.main).toBe("./dist/index.js");
    expect(pkg.exports).toEqual({
      ".": "./dist/index.js",
      "./package.json": "./package.json",
    });
  });

  it("publishes dist, README.md and LICENSE", () => {
    for (const file of ["dist", "README.md", "LICENSE"]) {
      expect(pkg.files).toContain(file);
    }
  });

  it("requires Node 24+ and pins pnpm 12.6.0", () => {
    expect(pkg.engines).toEqual({ node: ">=24" });
    expect(pkg.packageManager).toBe("pnpm@12.6.0");
  });

  it("declares the MIT license and expected scripts", () => {
    expect(pkg.license).toBe("MIT");
    for (const script of [
      "build",
      "check",
      "format",
      "lint",
      "test",
      "prepublishOnly",
    ]) {
      expect(pkg.scripts[script], script).toBeTruthy();
    }
    expect(pkg.scripts.build).toBe("tsc -p tsconfig.json");
    expect(pkg.scripts.check).toBe("biome check .");
    expect(pkg.scripts.format).toBe("biome format --write .");
    expect(pkg.scripts.lint).toBe("biome lint .");
    expect(pkg.scripts.test).toBe("vitest run");
    expect(pkg.scripts.prepublishOnly).toBe("pnpm build");
  });

  it("pins the runtime dependencies and every dependency to exact versions", () => {
    for (const name of ["@clack/prompts", "mri", "picocolors", "tinyexec"]) {
      expect(pkg.dependencies[name], name).toBeDefined();
    }
    for (const [name, version] of Object.entries(pkg.dependencies)) {
      expect(version, name).toMatch(exactVersion);
      expect(version, name).not.toMatch(/^[\^~]/);
    }
    const devNames = Object.keys(pkg.devDependencies);
    expect(devNames.length).toBeGreaterThan(0);
    for (const [name, version] of Object.entries(pkg.devDependencies)) {
      expect(version, name).toMatch(exactVersion);
      expect(version, name).not.toMatch(/^[\^~]/);
    }
  });

  it("publishes publicly to the npm registry", () => {
    expect(pkg.publishConfig).toEqual({
      registry: "https://registry.npmjs.org/",
      access: "public",
    });
  });
});
