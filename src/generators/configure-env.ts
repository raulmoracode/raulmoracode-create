import { editorconfigContent } from "../config/editorconfig.js";
import { envExample } from "../config/env-example.js";
import {
  mergeGitignoreEntries,
  REQUIRED_GITIGNORE_ENTRIES,
} from "../config/gitignore.js";
import { joinPath, readTextFile, writeTextFile } from "../utils/filesystem.js";
import type { Framework } from "../utils/validation.js";

export const ENV_EXAMPLE_PATH = ".env.example";

export async function configureEnvExample(
  projectDir: string,
  frameworkId: Framework,
): Promise<void> {
  await writeTextFile(
    joinPath(projectDir, ENV_EXAMPLE_PATH),
    envExample(frameworkId),
  );
}

export async function configureEditorconfig(projectDir: string): Promise<void> {
  await writeTextFile(
    joinPath(projectDir, ".editorconfig"),
    editorconfigContent(),
  );
}

export function requiredGitignoreEntries(): string[] {
  return [...REQUIRED_GITIGNORE_ENTRIES];
}

export async function augmentGitignore(projectDir: string): Promise<void> {
  const gitignorePath = joinPath(projectDir, ".gitignore");
  let content = "";
  try {
    content = await readTextFile(gitignorePath);
  } catch {
    content = "";
  }
  const merged = mergeGitignoreEntries(content) ?? content;
  if (merged === content) {
    return;
  }
  await writeTextFile(gitignorePath, merged);
}
