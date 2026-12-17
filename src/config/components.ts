export const RAULMORACODE_REGISTRY_NAME = "@raulmoracode";
export const RAULMORACODE_REGISTRY_URL =
  "https://registry.raulmoracode.com/r/{name}.json";
export const RAULMORACODE_REGISTRY_CATALOG_URL =
  "https://registry.raulmoracode.com";
/** Pinned shadcn CLI used when applying the registry theme. */
export const SHADCN_VERSION = "4.21.0";

/** Registry item applied by the optional theme preset. */
export const REGISTRY_THEME_SPEC = "@raulmoracode/theme";

/**
 * Path aliases required by the `@raulmoracode` registry items. Registry file
 * targets use the `@components/...`, `@lib/...` and `@hooks/...` prefixes,
 * which the default `@/*` alias does not cover.
 */
export const REGISTRY_PATH_ALIASES: Record<string, string[]> = {
  "@components/*": ["./src/components/*"],
  "@lib/*": ["./src/lib/*"],
  "@hooks/*": ["./src/hooks/*"],
};

/**
 * Merges the registry aliases into an existing tsconfig `paths` map.
 * Existing entries always win so project-specific mappings are preserved.
 */
export function withRegistryAliases(
  existing?: Record<string, string[]>,
): Record<string, string[]> {
  return { ...REGISTRY_PATH_ALIASES, ...existing };
}

/**
 * Scope exclusion so `shadcn add @raulmoracode/<component>` can install
 * fresh `@raulmoracode/*` packages despite `minimumReleaseAge`.
 */
export const REGISTRY_SCOPE_EXCLUDE = `${RAULMORACODE_REGISTRY_NAME}/*`;

export interface ComponentsJsonOptions {
  rsc: boolean;
  tailwindCssPath: string;
  registry: boolean;
}

export function componentsJson(options: ComponentsJsonOptions): string {
  const config: Record<string, unknown> = {
    $schema: "https://ui.shadcn.com/schema.json",
    style: "new-york",
    rsc: options.rsc,
    tsx: true,
    tailwind: {
      css: options.tailwindCssPath,
      baseColor: "neutral",
      cssVariables: true,
    },
    aliases: {
      components: "@/components",
      ui: "@/components/ui",
      lib: "@/lib",
      hooks: "@/hooks",
      utils: "@/lib/utils",
    },
  };
  if (options.registry) {
    config.registries = {
      [RAULMORACODE_REGISTRY_NAME]: RAULMORACODE_REGISTRY_URL,
    };
  }
  return `${JSON.stringify(config, null, 2)}\n`;
}

export function utilsTs(): string {
  return [
    'import { clsx, type ClassValue } from "clsx";',
    'import { twMerge } from "tailwind-merge";',
    "",
    "export function cn(...inputs: ClassValue[]) {",
    "  return twMerge(clsx(inputs));",
    "}",
    "",
  ].join("\n");
}
