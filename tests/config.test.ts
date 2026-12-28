import { describe, expect, it } from "vitest";
import {
  BASE_DOC_IDS,
  BASE_DOC_OPTIONS,
  DEFAULT_BASE_DOCS,
  selectedBaseDocFiles,
} from "../src/config/base-docs.js";
import { biomeConfig } from "../src/config/biome.js";
import { changelogMd } from "../src/config/changelog.js";
import { CI_VALIDATE_JOB, ciWorkflowYaml } from "../src/config/ci.js";
import { commitlintConfig } from "../src/config/commitlint.js";
import {
  componentsJson,
  RAULMORACODE_REGISTRY_NAME,
  RAULMORACODE_REGISTRY_URL,
  REGISTRY_PATH_ALIASES,
  REGISTRY_SCOPE_EXCLUDE,
  utilsTs,
  withRegistryAliases,
} from "../src/config/components.js";
import { editorconfigContent } from "../src/config/editorconfig.js";
import { envExample } from "../src/config/env-example.js";
import { nextErrorPage, nextNotFoundPage } from "../src/config/error-pages.js";
import {
  EXTRA_OPTIONS,
  NO_EXTRAS,
  resolveExtrasSelection,
  selectedExtraLabels,
} from "../src/config/extras.js";
import {
  mergeGitignoreEntries,
  REQUIRED_GITIGNORE_ENTRIES,
} from "../src/config/gitignore.js";
import { huskyCommitMsg, huskyPreCommit } from "../src/config/husky.js";
import { opencodeConfigJson } from "../src/config/opencode.js";
import {
  playwrightConfig,
  playwrightPort,
  playwrightSmokeSpec,
} from "../src/config/playwright.js";
import {
  nextPostcssConfig,
  tailwindCss,
  viteConfig,
} from "../src/config/tailwind.js";
import { smokeTest, vitestConfig } from "../src/config/testing.js";
import {
  collectLockedPackages,
  mergePnpmWorkspaceYaml,
  PNPM_MINIMUM_RELEASE_AGE,
  pnpmWorkspaceYaml,
} from "../src/config/workspace.js";

function expectSingleTrailingNewline(value: string): void {
  expect(value.endsWith("\n")).toBe(true);
  expect(value.endsWith("\n\n")).toBe(false);
}

describe("biomeConfig", () => {
  it("is valid JSON ending with a single newline", () => {
    const raw = biomeConfig();
    expectSingleTrailingNewline(raw);
    expect(() => JSON.parse(raw)).not.toThrow();
  });

  it("configures the formatter, assist organizeImports and ignores", () => {
    const config = JSON.parse(biomeConfig()) as {
      $schema: string;
      files: { includes: string[] };
      formatter: {
        enabled: boolean;
        indentStyle: string;
        indentWidth: number;
      };
      assist: {
        enabled: boolean;
        actions: { source: { organizeImports: string } };
      };
      linter: {
        enabled: boolean;
      };
    };
    expect(config.$schema).toBe(
      "./node_modules/@biomejs/biome/configuration_schema.json",
    );
    expect(config.files.includes).toEqual([
      "**",
      "!dist",
      "!.next",
      "!playwright-report",
      "!test-results",
    ]);
    expect(config.formatter).toEqual({
      enabled: true,
      indentStyle: "space",
      indentWidth: 2,
    });
    expect(config.assist.enabled).toBe(true);
    expect(config.assist.actions.source.organizeImports).toBe("on");
    expect(config.linter.enabled).toBe(true);
  });

  it("disables formatting, linting and assist for Tailwind entry files", () => {
    const config = JSON.parse(biomeConfig()) as {
      overrides: Array<{
        includes: string[];
        formatter: { enabled: boolean };
        linter: { enabled: boolean };
        assist: { enabled: boolean };
      }>;
    };
    expect(config.overrides).toHaveLength(1);
    const override = config.overrides[0];
    expect(override?.includes).toEqual([
      "src/index.css",
      "src/app/globals.css",
    ]);
    expect(override?.formatter.enabled).toBe(false);
    expect(override?.linter.enabled).toBe(false);
    expect(override?.assist.enabled).toBe(false);
  });
});

describe("tailwind templates", () => {
  it("tailwindCss imports Tailwind and maps tokens in @theme inline", () => {
    const css = tailwindCss();
    expect(css.startsWith('@import "tailwindcss";\n')).toBe(true);
    expect(css).toContain("@theme inline {");
    expect(css).toContain("--color-background: var(--background);");
    expect(css).toContain(
      "--color-destructive-foreground: var(--destructive-foreground);",
    );
    expect(css).toContain("--radius-xl: calc(var(--radius) + 4px);");
    expect(css.trimEnd().endsWith("}")).toBe(true);
    expectSingleTrailingNewline(css);
  });

  it("viteConfig wires react, tailwindcss and the @ alias without siteHead", () => {
    const config = viteConfig();
    expect(config).toContain('import react from "@vitejs/plugin-react";');
    expect(config).toContain('import tailwindcss from "@tailwindcss/vite";');
    expect(config).toContain("plugins: [react(), tailwindcss()],");
    expect(config).toContain(
      '"@": fileURLToPath(new URL("./src", import.meta.url)),',
    );
    expect(config).not.toContain("siteHead");
    expect(config).not.toContain("src/config/site");
    expectSingleTrailingNewline(config);
  });

  it("nextPostcssConfig registers the @tailwindcss/postcss plugin", () => {
    const config = nextPostcssConfig();
    expect(config).toContain('plugins: ["@tailwindcss/postcss"],');
    expect(config).toContain("export default config;");
    expectSingleTrailingNewline(config);
  });
});

describe("testing templates", () => {
  it("vitestConfig uses jsdom and the @ alias", () => {
    const config = vitestConfig();
    expect(config).toContain('import { defineConfig } from "vitest/config";');
    expect(config).toContain('environment: "jsdom"');
    expect(config).toContain(
      '"@": fileURLToPath(new URL("./src", import.meta.url)),',
    );
    expectSingleTrailingNewline(config);
  });

  it("smokeTest renders with Testing Library", () => {
    const spec = smokeTest();
    expect(spec).toContain(
      'import { render, screen } from "@testing-library/react";',
    );
    expect(spec).toContain('import { describe, expect, it } from "vitest";');
    expect(spec).toContain("render(<h1>raulmoracode</h1>);");
    expect(spec).toContain("screen.getByRole(");
    expectSingleTrailingNewline(spec);
  });
});

describe("playwright templates", () => {
  it("uses the framework dev server port", () => {
    expect(playwrightPort("vite")).toBe(5173);
    expect(playwrightPort("next")).toBe(3000);
  });

  it("configures chromium against the local vite binary", () => {
    const config = playwrightConfig("vite");
    expect(config).toContain("const port = 5173;");
    expect(config).toContain('testDir: "./e2e",');
    expect(config).toContain('testMatch: "**/*.e2e.ts",');
    expect(config).toContain('name: "chromium",');
    expect(config).toContain('use: { ...devices["Desktop Chrome"] },');
    const portExpr = ["$", "{port}"].join("");
    expect(config).toContain(
      `    command: \`./node_modules/.bin/vite --port ${portExpr}\`,`,
    );
    expect(config).not.toContain('command: "pnpm dev"');
    expect(config).toContain(`url: \`http://localhost:${portExpr}\`,`);
    expect(config).toContain(`baseURL: \`http://localhost:${portExpr}\`,`);
    expectSingleTrailingNewline(config);
  });

  it("configures port 3000 for next with the local next binary", () => {
    const config = playwrightConfig("next");
    expect(config).toContain("const port = 3000;");
    expect(config).toContain('testDir: "./e2e",');
    const portExpr = ["$", "{port}"].join("");
    expect(config).toContain(
      `    command: \`./node_modules/.bin/next dev --port ${portExpr}\`,`,
    );
    expect(config).not.toContain('command: "pnpm dev"');
  });

  it("playwrightSmokeSpec imports @playwright/test", () => {
    const spec = playwrightSmokeSpec();
    expect(
      spec.startsWith('import { expect, test } from "@playwright/test";'),
    ).toBe(true);
    expect(spec).toContain('await page.goto("/");');
    expectSingleTrailingNewline(spec);
  });
});

describe("shadcn and registry templates", () => {
  it("componentsJson includes the registry when enabled", () => {
    const raw = componentsJson({
      rsc: true,
      tailwindCssPath: "src/index.css",
      registry: true,
    });
    expectSingleTrailingNewline(raw);
    const config = JSON.parse(raw) as {
      $schema: string;
      style: string;
      rsc: boolean;
      tsx: boolean;
      tailwind: {
        css: string;
        baseColor: string;
        cssVariables: boolean;
      };
      aliases: Record<string, string>;
      registries?: Record<string, string>;
    };
    expect(config.$schema).toBe("https://ui.shadcn.com/schema.json");
    expect(config.style).toBe("new-york");
    expect(config.rsc).toBe(true);
    expect(config.tsx).toBe(true);
    expect(config.tailwind).toEqual({
      css: "src/index.css",
      baseColor: "neutral",
      cssVariables: true,
    });
    expect(config.aliases).toEqual({
      components: "@/components",
      ui: "@/components/ui",
      lib: "@/lib",
      hooks: "@/hooks",
      utils: "@/lib/utils",
    });
    expect(config.registries?.[RAULMORACODE_REGISTRY_NAME]).toBe(
      "https://registry.raulmoracode.com/r/{name}.json",
    );
    expect(config.registries?.["@raulmoracode"]).toBe(
      RAULMORACODE_REGISTRY_URL,
    );
  });

  it("componentsJson omits registries when disabled", () => {
    const config = JSON.parse(
      componentsJson({
        rsc: false,
        tailwindCssPath: "src/app/globals.css",
        registry: false,
      }),
    ) as Record<string, unknown>;
    expect(config.rsc).toBe(false);
    expect(config.tailwind).toEqual({
      css: "src/app/globals.css",
      baseColor: "neutral",
      cssVariables: true,
    });
    expect("registries" in config).toBe(false);
  });

  it("REGISTRY_SCOPE_EXCLUDE matches the registry scope", () => {
    expect(REGISTRY_SCOPE_EXCLUDE).toBe("@raulmoracode/*");
  });

  it("withRegistryAliases adds registry aliases and preserves existing ones", () => {
    const aliases = withRegistryAliases({
      "@existing/*": ["./custom/*"],
      "@components/*": ["./my-components/*"],
    });
    expect(aliases["@existing/*"]).toEqual(["./custom/*"]);
    expect(aliases["@components/*"]).toEqual(["./my-components/*"]);
    expect(aliases["@lib/*"]).toEqual(["./src/lib/*"]);
    expect(aliases["@hooks/*"]).toEqual(["./src/hooks/*"]);
    expect(REGISTRY_PATH_ALIASES).toEqual({
      "@components/*": ["./src/components/*"],
      "@lib/*": ["./src/lib/*"],
      "@hooks/*": ["./src/hooks/*"],
    });
    expect(withRegistryAliases()).toEqual(REGISTRY_PATH_ALIASES);
  });

  it("utilsTs exports cn combining clsx and tailwind-merge", () => {
    const source = utilsTs();
    expect(source).toContain('import { clsx, type ClassValue } from "clsx";');
    expect(source).toContain('import { twMerge } from "tailwind-merge";');
    expect(source).toContain("export function cn(...inputs: ClassValue[]) {");
    expect(source).toContain("return twMerge(clsx(inputs));");
    expectSingleTrailingNewline(source);
  });
});

describe("git hooks templates", () => {
  it("huskyPreCommit runs check and tests", () => {
    const hook = huskyPreCommit();
    expect(hook).toBe("pnpm check\npnpm test\n");
  });

  it("huskyCommitMsg runs commitlint against the message file", () => {
    const hook = huskyCommitMsg();
    expect(hook).toContain('pnpm exec commitlint --edit "$1"');
    expectSingleTrailingNewline(hook);
  });

  it("commitlintConfig extends the conventional config", () => {
    const config = commitlintConfig();
    expect(config).toContain("export default {");
    expect(config).toContain('extends: ["@commitlint/config-conventional"],');
    expectSingleTrailingNewline(config);
  });
});

describe("envExample", () => {
  it("renders VITE_* placeholders for vite", () => {
    const env = envExample("vite");
    expect(env).toContain("# Environment variables");
    expect(env).toContain("cp .env.example .env");
    expect(env).toContain("VITE_API_URL=");
    expect(env).toContain("VITE_PUBLIC_KEY=");
    expect(env).not.toContain("NEXT_PUBLIC_");
    expectSingleTrailingNewline(env);
  });

  it("renders NEXT_PUBLIC_* and server placeholders for next", () => {
    const env = envExample("next");
    expect(env).toContain("NEXT_PUBLIC_API_URL=");
    expect(env).toContain("NEXT_PUBLIC_ANALYTICS_ID=");
    expect(env).toContain("DATABASE_URL=");
    expect(env).not.toContain("VITE_API_URL");
    expectSingleTrailingNewline(env);
  });
});

describe("editorconfigContent", () => {
  it("declares root and the shared formatting rules", () => {
    const config = editorconfigContent();
    expect(config).toBe(
      [
        "root = true",
        "",
        "[*]",
        "charset = utf-8",
        "end_of_line = lf",
        "indent_style = space",
        "indent_size = 2",
        "insert_final_newline = true",
        "trim_trailing_whitespace = true",
        "",
      ].join("\n"),
    );
    expectSingleTrailingNewline(config);
  });
});

describe("opencodeConfigJson", () => {
  it("is valid JSON pointing at the skills catalog", () => {
    const raw = opencodeConfigJson();
    expectSingleTrailingNewline(raw);
    const config = JSON.parse(raw) as {
      $schema: string;
      skills: string[];
    };
    expect(config.$schema).toBe("https://opencode.ai/config.json");
    expect(config.skills).toContain(
      "https://raulmoracode.github.io/raulmoracode-skills/",
    );
  });
});

describe("changelogMd", () => {
  it("starts with # Changelog and has one Unreleased section", () => {
    const changelog = changelogMd();
    expect(changelog.startsWith("# Changelog\n")).toBe(true);
    expect(changelog).toContain("\n## [Unreleased]\n");
    expect(changelog.match(/## \[Unreleased\]/g)).toHaveLength(1);
    expectSingleTrailingNewline(changelog);
  });
});

describe("error pages", () => {
  const themeTokenPattern =
    /\b(?:bg|text|border|ring|fill|stroke)-(?:background|foreground|card|card-foreground|popover|popover-foreground|primary|primary-foreground|secondary|secondary-foreground|muted|muted-foreground|accent|accent-foreground|destructive|destructive-foreground|border|input|ring|sidebar[a-z-]*)\b|var\(--/;

  it("nextErrorPage is a client component named ErrorPage without theme tokens", () => {
    const page = nextErrorPage();
    expect(page.startsWith('"use client";\n')).toBe(true);
    expect(page).toContain("export default function ErrorPage(");
    expect(page).not.toMatch(/export default function Error\b/);
    expect(page).toContain("reset");
    expect(page).not.toMatch(themeTokenPattern);
    expectSingleTrailingNewline(page);
  });

  it("nextNotFoundPage links home without theme tokens", () => {
    const page = nextNotFoundPage();
    expect(page).toContain('import Link from "next/link";');
    expect(page).toContain("export default function NotFound()");
    expect(page).toContain("404");
    expect(page).toContain('<Link href="/"');
    expect(page).not.toMatch(themeTokenPattern);
    expectSingleTrailingNewline(page);
  });
});

describe("ciWorkflowYaml", () => {
  it("runs the validation pipeline on pushes and pull requests", () => {
    const workflow = ciWorkflowYaml();
    expect(workflow).toContain("name: CI\n");
    expect(workflow).toContain("\non:\n  push:\n  pull_request:\n");
    expect(workflow).toContain("\npermissions:\n  contents: read\n");
    expect(workflow).toContain(`  ${CI_VALIDATE_JOB}:\n`);
    expect(workflow).toContain("pnpm install --frozen-lockfile");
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
    const order = [
      "pnpm check",
      "pnpm typecheck",
      "pnpm test",
      "pnpm build",
      "pnpm exec playwright install --with-deps chromium",
      "pnpm e2e",
    ].map((command) => workflow.indexOf(`- run: ${command}`));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(workflow).not.toContain("--force");
    expectSingleTrailingNewline(workflow);
  });
});

describe("gitignore", () => {
  it("requires .env.example negation after .env.* and .opencode negations", () => {
    const entries: readonly string[] = REQUIRED_GITIGNORE_ENTRIES;
    const envPattern = entries.indexOf(".env.*");
    const envExample = entries.indexOf("!.env.example");
    expect(envPattern).toBeGreaterThanOrEqual(0);
    expect(envExample).toBeGreaterThan(envPattern);
    expect(entries).toContain("!.opencode/");
    expect(entries).toContain("!.opencode/opencode.json");
    expect(entries.some((entry) => entry.includes(".vscode"))).toBe(false);
  });

  it("mergeGitignoreEntries appends missing entries keeping existing lines", () => {
    const merged = mergeGitignoreEntries("node_modules\ncustom.txt\n");
    expect(merged).not.toBeNull();
    expect(merged?.startsWith("node_modules\ncustom.txt\n")).toBe(true);
    const lines = (merged ?? "").split("\n");
    expect(lines.filter((line) => line === "node_modules")).toHaveLength(1);
    expect(lines).toContain("custom.txt");
    for (const entry of REQUIRED_GITIGNORE_ENTRIES) {
      expect(lines).toContain(entry);
    }
    expectSingleTrailingNewline(merged ?? "");
  });

  it("returns null when all required entries are already present", () => {
    const complete = `${REQUIRED_GITIGNORE_ENTRIES.join("\n")}\n`;
    expect(mergeGitignoreEntries(complete)).toBeNull();
  });

  it("is idempotent and handles empty content", () => {
    const first = mergeGitignoreEntries("dist\n");
    expect(first).not.toBeNull();
    expect(mergeGitignoreEntries(first ?? "")).toBeNull();
    const empty = mergeGitignoreEntries("");
    expect(empty).toBe(`${REQUIRED_GITIGNORE_ENTRIES.join("\n")}\n`);
  });
});

describe("extras", () => {
  it("exposes shadcn, registry and theme options", () => {
    expect(EXTRA_OPTIONS.map((option) => option.id)).toEqual([
      "shadcn",
      "registry",
      "theme",
    ]);
    for (const option of EXTRA_OPTIONS) {
      expect(option.label.length).toBeGreaterThan(0);
      expect(option.hint.length).toBeGreaterThan(0);
    }
  });

  it("NO_EXTRAS disables every extra", () => {
    expect(NO_EXTRAS).toEqual({
      shadcn: false,
      registry: false,
      theme: false,
    });
  });

  it("cascades theme to registry and shadcn with English notes", () => {
    const input = { shadcn: false, registry: false, theme: true };
    const resolved = resolveExtrasSelection(input);
    expect(resolved.selection).toEqual({
      shadcn: true,
      registry: true,
      theme: true,
    });
    expect(resolved.notes).toEqual([
      "The theme requires the registry: it will be included.",
      "The registry requires shadcn: it will be included.",
    ]);
    expect(input).toEqual({ shadcn: false, registry: false, theme: true });
  });

  it("cascades registry to shadcn only", () => {
    const resolved = resolveExtrasSelection({
      shadcn: false,
      registry: true,
      theme: false,
    });
    expect(resolved.selection).toEqual({
      shadcn: true,
      registry: true,
      theme: false,
    });
    expect(resolved.notes).toEqual([
      "The registry requires shadcn: it will be included.",
    ]);
  });

  it("leaves valid selections untouched without notes", () => {
    const resolved = resolveExtrasSelection({
      shadcn: true,
      registry: false,
      theme: false,
    });
    expect(resolved.selection).toEqual({
      shadcn: true,
      registry: false,
      theme: false,
    });
    expect(resolved.notes).toEqual([]);
    expect(resolveExtrasSelection(NO_EXTRAS)).toEqual({
      selection: NO_EXTRAS,
      notes: [],
    });
  });

  it("selectedExtraLabels returns labels in option order", () => {
    const all = selectedExtraLabels({
      shadcn: true,
      registry: true,
      theme: true,
    });
    expect(all).toEqual(EXTRA_OPTIONS.map((option) => option.label));
    expect(selectedExtraLabels(NO_EXTRAS)).toEqual([]);
    expect(
      selectedExtraLabels({ shadcn: true, registry: false, theme: true }),
    ).toEqual(["shadcn", "Raulmoracode theme"]);
  });
});

describe("pnpm workspace", () => {
  it("pnpmWorkspaceYaml pins minimumReleaseAge", () => {
    expect(PNPM_MINIMUM_RELEASE_AGE).toBe(10080);
    expect(pnpmWorkspaceYaml()).toBe("minimumReleaseAge: 10080\n");
  });

  it("mergePnpmWorkspaceYaml creates the file from scratch", () => {
    expect(mergePnpmWorkspaceYaml(null)).toBe("minimumReleaseAge: 10080\n");
    expect(mergePnpmWorkspaceYaml("   \n")).toBe("minimumReleaseAge: 10080\n");
  });

  it("preserves existing lines and replaces the release age", () => {
    const existing = [
      "packages:",
      "  - 'apps/*'",
      "minimumReleaseAge: 5",
      "onlyBuiltDependencies:",
      "  - esbuild",
      "",
    ].join("\n");
    const merged = mergePnpmWorkspaceYaml(existing);
    expect(merged).toContain("packages:\n  - 'apps/*'\n");
    expect(merged).toContain("onlyBuiltDependencies:\n  - esbuild\n");
    expect(merged).toContain("minimumReleaseAge: 10080\n");
    expect(merged).not.toContain("minimumReleaseAge: 5");
    expect(merged.match(/minimumReleaseAge:/g)).toHaveLength(1);
    expectSingleTrailingNewline(merged);
  });

  it("merges, dedupes and sorts excludes while unquoting existing entries", () => {
    const existing = [
      "packages:",
      "  - apps/*",
      "minimumReleaseAge: 10080",
      "minimumReleaseAgeExclude:",
      "  - 'z-pkg'",
      '  - "@scope/b"',
      "  - '@scope/a'",
      "  - 'it''s'",
      "",
    ].join("\n");
    const merged = mergePnpmWorkspaceYaml(existing, [
      "@scope/a",
      "a-pkg",
      "z-pkg",
      "",
    ]);
    expect(merged).toContain("minimumReleaseAgeExclude:\n");
    expect(merged).toContain("  - '@scope/a'\n");
    expect(merged).toContain("  - '@scope/b'\n");
    expect(merged).toContain("  - 'a-pkg'\n");
    expect(merged).toContain("  - 'it''s'\n");
    expect(merged).toContain("  - 'z-pkg'\n");
    expect(merged).not.toContain("''@scope/a''");
    const excludeLines = merged
      .split("\n")
      .filter((line) => line.startsWith("  - '"));
    expect(excludeLines).toEqual([
      "  - '@scope/a'",
      "  - '@scope/b'",
      "  - 'a-pkg'",
      "  - 'it''s'",
      "  - 'z-pkg'",
    ]);
    expect(merged.match(/minimumReleaseAgeExclude:/g)).toHaveLength(1);
  });

  it("is idempotent", () => {
    const first = mergePnpmWorkspaceYaml(
      "packages:\n  - apps/*\nminimumReleaseAgeExclude:\n  - 'react'\n",
      ["vitest", "react"],
    );
    const second = mergePnpmWorkspaceYaml(first, ["vitest", "react"]);
    expect(second).toBe(first);
  });

  it("collectLockedPackages walks arrays, sections and nested deps sorted", () => {
    const tree = [
      {
        name: "app",
        dependencies: {
          react: { version: "19.0.0" },
          shared: { version: "1.0.0" },
        },
        devDependencies: {
          vitest: {
            version: "5.0.0",
            dependencies: {
              nested: { version: "0.5.0" },
            },
          },
        },
      },
      {
        name: "package-b",
        optionalDependencies: { optional: { version: "2.0.0" } },
        peerDependencies: { peer: { version: "3.0.0" } },
        devDependencies: { shared: { version: "1.0.0" } },
      },
    ];
    expect(collectLockedPackages(tree)).toEqual([
      "nested@0.5.0",
      "optional@2.0.0",
      "peer@3.0.0",
      "react@19.0.0",
      "shared@1.0.0",
      "vitest@5.0.0",
    ]);
  });

  it("collectLockedPackages accepts a single object and ignores junk", () => {
    expect(collectLockedPackages(null)).toEqual([]);
    expect(collectLockedPackages("nope")).toEqual([]);
    expect(
      collectLockedPackages({
        dependencies: {
          broken: { version: "" },
          missing: {},
          notObject: "1.0.0",
          good: { version: "1.2.3" },
        },
      }),
    ).toEqual(["good@1.2.3"]);
  });
});

describe("base docs selection", () => {
  it("offers the five optional base files in order", () => {
    expect(BASE_DOC_IDS).toEqual([
      "codeOfConduct",
      "contributing",
      "security",
      "architecture",
      "editorconfig",
    ]);
    expect(BASE_DOC_OPTIONS.map((option) => option.file)).toEqual([
      "CODE_OF_CONDUCT.md",
      "CONTRIBUTING.md",
      "SECURITY.md",
      "ARCHITECTURE.md",
      ".editorconfig",
    ]);
    expect(BASE_DOC_OPTIONS.map((option) => option.label)).toEqual([
      "CODE_OF_CONDUCT.md",
      "CONTRIBUTING.md",
      "SECURITY.md",
      "ARCHITECTURE.md",
      ".editorconfig",
    ]);
  });

  it("selects all base files by default", () => {
    expect(DEFAULT_BASE_DOCS).toEqual({
      codeOfConduct: true,
      contributing: true,
      security: true,
      architecture: true,
      editorconfig: true,
    });
    expect(selectedBaseDocFiles(DEFAULT_BASE_DOCS)).toEqual([
      "CODE_OF_CONDUCT.md",
      "CONTRIBUTING.md",
      "SECURITY.md",
      "ARCHITECTURE.md",
      ".editorconfig",
    ]);
  });

  it("returns only the selected files", () => {
    expect(
      selectedBaseDocFiles({
        codeOfConduct: false,
        contributing: true,
        security: false,
        architecture: true,
        editorconfig: false,
      }),
    ).toEqual(["CONTRIBUTING.md", "ARCHITECTURE.md"]);
    expect(
      selectedBaseDocFiles({
        codeOfConduct: false,
        contributing: false,
        security: false,
        architecture: false,
        editorconfig: false,
      }),
    ).toEqual([]);
  });
});
