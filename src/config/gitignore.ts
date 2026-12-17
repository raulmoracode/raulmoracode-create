/**
 * Entries every generated `.gitignore` has to carry. `augmentGitignore`
 * merges them into the scaffold's `.gitignore` keeping every existing line.
 */
export const REQUIRED_GITIGNORE_ENTRIES = [
  "node_modules",
  "dist",
  ".env",
  ".env.*",
  // The negation must follow `.env.*` (git applies the last matching pattern),
  // otherwise `.env.example` would be ignored and could never be committed.
  "# Keep .env.example trackable (negates .env.*)",
  "!.env.example",
  ".next",
  "coverage",
  // Structural negations: they must win over any ignore rule a machine's
  // global git excludes file could apply to dotfolders, and the merge function
  // keeps them idempotent, so `.opencode/` always travels with the repository.
  "# Keep .opencode/ trackable (dotfolders must travel with the repo)",
  "!.opencode/",
  "!.opencode/opencode.json",
] as const;

/**
 * Merges the required entries into an existing `.gitignore`, keeping every
 * line the user wrote (order, comments and blank lines included) and only
 * appending what is missing. Returns `null` when nothing is missing.
 */
export function mergeGitignoreEntries(
  content: string,
  required: readonly string[] = REQUIRED_GITIGNORE_ENTRIES,
): string | null {
  const existing = new Set(
    content
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
  );
  const missing = required.filter((entry) => !existing.has(entry));
  if (missing.length === 0) {
    return null;
  }
  const merged = content.replace(/\s+$/, "");
  return merged
    ? `${merged}\n${missing.join("\n")}\n`
    : `${missing.join("\n")}\n`;
}
