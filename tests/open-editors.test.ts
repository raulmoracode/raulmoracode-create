import { beforeEach, describe, expect, it, vi } from "vitest";

const execMock = vi.hoisted(() => vi.fn());

vi.mock("../src/utils/exec.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/exec.js")>();
  return { ...actual, exec: execMock };
});

import {
  escapeAppleScriptString,
  manualOpencodeCommand,
  shellQuote,
  terminalOpenCandidates,
  vscodeOpenArgs,
} from "../src/config/open-editors.js";
import {
  opencodeWarning,
  openInOpencode,
  openInVsCode,
  VSCODE_FAILED_WARNING,
  VSCODE_MISSING_WARNING,
} from "../src/generators/configure-open-editors.js";
import { ExecError } from "../src/utils/exec.js";

function spawnError(command: string, args: string[]): ExecError {
  return new ExecError({
    command,
    args,
    code: null,
    signal: null,
    stdout: "",
    stderr: "",
    spawnError: `spawn ${command} ENOENT`,
  });
}

beforeEach(() => {
  execMock.mockReset();
  execMock.mockResolvedValue({ code: 0, stdout: "", stderr: "" });
});

describe("pure open-editor helpers", () => {
  it("builds VS Code arguments", () => {
    expect(vscodeOpenArgs("/tmp/project")).toEqual(["-n", "/tmp/project"]);
  });

  it("quotes POSIX shell values", () => {
    expect(shellQuote("/tmp/project")).toBe("'/tmp/project'");
    expect(shellQuote("/tmp/my project")).toBe("'/tmp/my project'");
    expect(shellQuote("it's")).toBe("'it'\\''s'");
    expect(shellQuote("")).toBe("''");
  });

  it("escapes backslashes and double quotes for AppleScript", () => {
    expect(escapeAppleScriptString("a\\b")).toBe("a\\\\b");
    expect(escapeAppleScriptString('say "hi"')).toBe('say \\"hi\\"');
    expect(escapeAppleScriptString('C:\\a "b"')).toBe('C:\\\\a \\"b\\"');
  });

  it("builds the manual OpenCode command per platform", () => {
    expect(manualOpencodeCommand("/tmp/my project", "linux")).toBe(
      "opencode '/tmp/my project'",
    );
    expect(manualOpencodeCommand("/tmp/it's", "darwin")).toBe(
      "opencode '/tmp/it'\\''s'",
    );
    expect(manualOpencodeCommand('C:\\my "project"', "win32")).toBe(
      'opencode "C:\\my ""project"""',
    );
  });
});

describe("terminalOpenCandidates", () => {
  it("returns an AppleScript osascript candidate on darwin", () => {
    const candidates = terminalOpenCandidates("darwin", '/tmp/a b"c\\d');
    expect(candidates).toHaveLength(1);
    const [candidate] = candidates;
    expect(candidate?.command).toBe("osascript");
    expect(candidate?.args).toHaveLength(2);
    expect(candidate?.args[0]).toBe("-e");
    const script = candidate?.args[1] ?? "";
    expect(script).toContain('tell application "Terminal" to do script');
    expect(script).toContain("opencode");
    expect(script).toContain("'/tmp/a b\\\"c\\\\d'");
    expect(script).toContain('tell application "Terminal" to activate');
  });

  it("escapes single quotes in the darwin command", () => {
    const [candidate] = terminalOpenCandidates("darwin", "/tmp/it's");
    const script = candidate?.args[1] ?? "";
    expect(script).toContain("opencode '/tmp/it'\\\\''s'");
  });

  it("returns the exact ordered Linux terminal candidates", () => {
    const dir = "/tmp/project dir";
    expect(terminalOpenCandidates("linux", dir)).toEqual([
      { command: "x-terminal-emulator", args: ["-e", "opencode", dir] },
      { command: "gnome-terminal", args: ["--", "opencode", dir] },
      { command: "konsole", args: ["-e", "opencode", dir] },
      { command: "xterm", args: ["-e", "opencode", dir] },
    ]);
  });

  it("returns Windows Terminal then cmd on win32", () => {
    const dir = 'C:\\my "project"';
    const candidates = terminalOpenCandidates("win32", dir);
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toEqual({
      command: "wt",
      args: ["-d", dir, "opencode", dir],
    });
    const cmd = candidates[1];
    expect(cmd?.command).toBe("cmd");
    expect(cmd?.args.slice(0, 5)).toEqual(["/c", "start", "", "cmd", "/k"]);
    expect(cmd?.args).toHaveLength(6);
    expect(cmd?.args[5]).toContain("opencode");
    expect(cmd?.args[5]).toContain('"C:\\my ""project"""');
  });

  it("returns no candidates on unsupported platforms", () => {
    expect(terminalOpenCandidates("freebsd", "/tmp/project")).toEqual([]);
    expect(terminalOpenCandidates("aix", "/tmp/project")).toEqual([]);
  });
});

describe("openInVsCode", () => {
  it("opens VS Code without waiting and returns null", async () => {
    const result = await openInVsCode("/tmp/project", true);
    expect(result).toBeNull();
    expect(execMock).toHaveBeenCalledTimes(1);
    expect(execMock).toHaveBeenCalledWith("code", ["-n", "/tmp/project"], {
      verbose: true,
    });
  });

  it("returns the missing-command warning on a spawn failure", async () => {
    execMock.mockRejectedValueOnce(spawnError("code", ["-n", "/tmp/project"]));
    const result = await openInVsCode("/tmp/project", false);
    expect(result).toBe(VSCODE_MISSING_WARNING);
    expect(execMock).toHaveBeenCalledWith("code", ["-n", "/tmp/project"], {
      verbose: false,
    });
  });

  it("returns the generic failure warning on a non-spawn failure", async () => {
    execMock.mockRejectedValueOnce(
      new ExecError({
        command: "code",
        args: ["-n", "/tmp/project"],
        code: 1,
        signal: null,
        stdout: "",
        stderr: "boom",
      }),
    );
    const result = await openInVsCode("/tmp/project", false);
    expect(result).toBe(VSCODE_FAILED_WARNING);
  });
});

describe("openInOpencode", () => {
  it("uses osascript on darwin and returns null on success", async () => {
    const result = await openInOpencode("/tmp/project", true, "darwin");
    expect(result).toBeNull();
    expect(execMock).toHaveBeenCalledTimes(1);
    expect(execMock).toHaveBeenCalledWith(
      "osascript",
      ["-e", expect.stringContaining('tell application "Terminal"')],
      { verbose: true },
    );
  });

  it("falls back to the next Linux candidate after a spawn failure", async () => {
    execMock.mockImplementation(async (command: string, args: string[]) => {
      if (command === "x-terminal-emulator") {
        throw spawnError(command, args);
      }
      return { code: 0, stdout: "", stderr: "" };
    });

    const result = await openInOpencode("/tmp/project", false, "linux");
    expect(result).toBeNull();
    expect(execMock).toHaveBeenCalledTimes(2);
    expect(execMock.mock.calls.map(([command]) => command)).toEqual([
      "x-terminal-emulator",
      "gnome-terminal",
    ]);
  });

  it("returns the warning without throwing when every candidate fails", async () => {
    execMock.mockImplementation(async (command: string, args: string[]) => {
      throw spawnError(command, args);
    });

    const result = await openInOpencode("/tmp/my project", false, "linux");
    expect(result).not.toBeNull();
    expect(result).toContain("Could not open OpenCode");
    expect(result).toContain("opencode");
    expect(result).toContain("'/tmp/my project'");
    expect(execMock).toHaveBeenCalledTimes(4);
  });

  it("returns the manual-command warning on unsupported platforms without spawning", async () => {
    const platform = "aix" as NodeJS.Platform;
    const result = await openInOpencode("/tmp/project", false, platform);
    expect(result).toBe(opencodeWarning("/tmp/project", platform));
    expect(result).toContain("Could not open OpenCode");
    expect(result).toContain("opencode '/tmp/project'");
    expect(execMock).not.toHaveBeenCalled();
  });

  it("propagates the verbose flag to each candidate call", async () => {
    execMock
      .mockRejectedValueOnce(spawnError("x-terminal-emulator", []))
      .mockResolvedValueOnce({ code: 0, stdout: "", stderr: "" });

    const result = await openInOpencode("/tmp/project", true, "linux");
    expect(result).toBeNull();
    expect(execMock).toHaveBeenNthCalledWith(
      1,
      "x-terminal-emulator",
      ["-e", "opencode", "/tmp/project"],
      { verbose: true },
    );
    expect(execMock).toHaveBeenNthCalledWith(
      2,
      "gnome-terminal",
      ["--", "opencode", "/tmp/project"],
      { verbose: true },
    );
  });
});
