import {
  manualOpencodeCommand,
  terminalOpenCandidates,
  vscodeOpenArgs,
} from "../config/open-editors.js";
import { ExecError, exec } from "../utils/exec.js";

export const VSCODE_MISSING_WARNING =
  'The "code" command is not available. Open the project manually in VS Code.';
export const VSCODE_FAILED_WARNING =
  "Could not open VS Code automatically. Open the project manually in VS Code.";

export async function openInVsCode(
  projectDir: string,
  verbose: boolean,
): Promise<string | null> {
  try {
    await exec("code", vscodeOpenArgs(projectDir), { verbose });
    return null;
  } catch (error) {
    if (error instanceof ExecError && error.spawnError) {
      return VSCODE_MISSING_WARNING;
    }
    return VSCODE_FAILED_WARNING;
  }
}

export function opencodeWarning(
  projectDir: string,
  platform: NodeJS.Platform = process.platform,
): string {
  return `Could not open OpenCode in a new terminal window. Run it manually: ${manualOpencodeCommand(projectDir, platform)}`;
}

export async function openInOpencode(
  projectDir: string,
  verbose: boolean,
  platform: NodeJS.Platform = process.platform,
): Promise<string | null> {
  for (const candidate of terminalOpenCandidates(platform, projectDir)) {
    try {
      await exec(candidate.command, candidate.args, { verbose });
      return null;
    } catch {
      // Try the next terminal emulator; all openings are best-effort.
    }
  }
  return opencodeWarning(projectDir, platform);
}
