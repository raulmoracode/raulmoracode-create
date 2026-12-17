export interface TerminalCandidate {
  command: string;
  args: string[];
}

export function vscodeOpenArgs(projectDir: string): string[] {
  return ["-n", projectDir];
}

/** POSIX single-quote escaping for a path used inside a shell command. */
export function shellQuote(value: string): string {
  if (value.length === 0) {
    return "''";
  }
  return `'${value.replaceAll("'", "'\\''")}'`;
}

/** Escapes a value for an AppleScript double-quoted string literal. */
export function escapeAppleScriptString(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

export function terminalOpenCandidates(
  platform: NodeJS.Platform,
  projectDir: string,
): TerminalCandidate[] {
  if (platform === "darwin") {
    const command = `opencode ${shellQuote(projectDir)}`;
    const script = [
      `tell application "Terminal" to do script "${escapeAppleScriptString(command)}"`,
      'tell application "Terminal" to activate',
    ].join("\n");
    return [{ command: "osascript", args: ["-e", script] }];
  }
  if (platform === "linux") {
    return [
      { command: "x-terminal-emulator", args: ["-e", "opencode", projectDir] },
      { command: "gnome-terminal", args: ["--", "opencode", projectDir] },
      { command: "konsole", args: ["-e", "opencode", projectDir] },
      { command: "xterm", args: ["-e", "opencode", projectDir] },
    ];
  }
  if (platform === "win32") {
    return [
      { command: "wt", args: ["-d", projectDir, "opencode", projectDir] },
      {
        command: "cmd",
        args: [
          "/c",
          "start",
          "",
          "cmd",
          "/k",
          `opencode "${projectDir.replaceAll('"', '""')}"`,
        ],
      },
    ];
  }
  return [];
}

export function manualOpencodeCommand(
  projectDir: string,
  platform: NodeJS.Platform = process.platform,
): string {
  if (platform === "win32") {
    return `opencode "${projectDir.replaceAll('"', '""')}"`;
  }
  return `opencode ${shellQuote(projectDir)}`;
}
