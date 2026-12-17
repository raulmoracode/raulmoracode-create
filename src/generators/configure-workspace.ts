import { REGISTRY_SCOPE_EXCLUDE } from "../config/components.js";
import { type ExtrasSelection, NO_EXTRAS } from "../config/extras.js";
import {
  collectLockedPackages,
  mergePnpmWorkspaceYaml,
} from "../config/workspace.js";
import { exec } from "../utils/exec.js";
import { joinPath, writeTextFile } from "../utils/filesystem.js";

export function pnpmListJsonArgs(): string[] {
  return ["list", "--depth", "Infinity", "--json"];
}

export async function configureWorkspace(
  projectDir: string,
  extras: ExtrasSelection = NO_EXTRAS,
  verbose = false,
): Promise<void> {
  let locked: string[] = [];
  try {
    const result = await exec("pnpm", pnpmListJsonArgs(), {
      cwd: projectDir,
      verbose,
    });
    locked = collectLockedPackages(JSON.parse(result.stdout));
  } catch {
    // Best effort: if the lockfile cannot be listed, the workspace still gets
    // minimumReleaseAge and the registry scope exclusion.
    locked = [];
  }
  const excludes = [
    ...(extras.registry ? [REGISTRY_SCOPE_EXCLUDE] : []),
    ...locked,
  ];
  await writeTextFile(
    joinPath(projectDir, "pnpm-workspace.yaml"),
    mergePnpmWorkspaceYaml(null, excludes),
  );
}
