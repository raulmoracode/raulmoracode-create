import { existsSync } from "node:fs";
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const execMock = vi.hoisted(() => vi.fn());

vi.mock("../src/utils/exec.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/exec.js")>();
  return { ...actual, exec: execMock };
});

const state = vi.hoisted(() => ({
  answers: [] as string[],
  selectAnswers: [] as string[],
  extras: [] as string[],
  baseDocs: [] as string[],
  confirmAnswers: [] as boolean[],
  confirmCalls: [] as string[][],
  taskTitles: [] as string[],
}));

vi.mock("@clack/prompts", () => ({
  intro: vi.fn(),
  outro: vi.fn(),
  log: {
    success: vi.fn(),
    message: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    step: vi.fn(),
    info: vi.fn(),
  },
  tasks: vi.fn(
    async (
      list: Array<{
        title: string;
        task: (message: (text: string) => void) => Promise<string>;
      }>,
    ) => {
      state.taskTitles = list.map((item) => item.title);
      for (const item of list) {
        await item.task(vi.fn());
      }
    },
  ),
  select: vi.fn(async () => state.selectAnswers.shift() ?? "MIT"),
  multiselect: vi.fn(async (options?: { message?: string }) => {
    if (options?.message?.includes("base files")) {
      return [...state.baseDocs];
    }
    return [...state.extras];
  }),
  text: vi.fn(async () => state.answers.shift() ?? ""),
  confirm: vi.fn(async () => {
    state.confirmCalls.push(
      execMock.mock.calls.map(
        ([command, args]: [string, string[]]) => `${command} ${args.join(" ")}`,
      ),
    );
    return state.confirmAnswers.shift() ?? false;
  }),
  cancel: vi.fn(),
  isCancel: () => false,
}));

import {
  log,
  confirm as promptConfirm,
  multiselect as promptMultiselect,
  select as promptSelect,
  text as promptText,
} from "@clack/prompts";
import { parseArgs } from "../src/cli/args.js";
import { run } from "../src/cli/run.js";
import { BASE_DOC_IDS } from "../src/config/base-docs.js";
import { ExecError } from "../src/utils/exec.js";

const OPEN_COMMANDS = new Set([
  "code",
  "osascript",
  "x-terminal-emulator",
  "gnome-terminal",
  "konsole",
  "xterm",
  "wt",
  "cmd",
]);

const nodeMajor = Number(/^v?(\d+)/.exec(process.version)?.[1] ?? 0);
const itNode24 = nodeMajor >= 24 ? it : it.skip;

const originalCwd = process.cwd();
let workDir = "";
let exitSpy: ReturnType<typeof vi.spyOn>;

const textMock = promptText as unknown as ReturnType<typeof vi.fn>;
const selectMock = promptSelect as unknown as ReturnType<typeof vi.fn>;
const multiselectMock = promptMultiselect as unknown as ReturnType<
  typeof vi.fn
>;
const confirmMock = promptConfirm as unknown as ReturnType<typeof vi.fn>;
const warnMock = log.warn as unknown as ReturnType<typeof vi.fn>;
const errorMock = log.error as unknown as ReturnType<typeof vi.fn>;
const successMock = log.success as unknown as ReturnType<typeof vi.fn>;

function execFailure(command: string, args: string[]): ExecError {
  return new ExecError({
    command,
    args,
    code: null,
    signal: null,
    stdout: "",
    stderr: "",
    spawnError: "spawn ENOENT",
  });
}

function baseExec(
  command: string,
  args: string[],
  options: { cwd?: string },
  failOpenings = false,
) {
  return (async () => {
    if (args[0] === "--version") {
      return {
        code: 0,
        stdout: command === "pnpm" ? "12.6.0\n" : "git version 2.50.0\n",
        stderr: "",
      };
    }
    if (command === "git" && args[0] === "config") {
      return { code: 0, stdout: "Test User\n", stderr: "" };
    }
    if (command === "pnpm" && args[0] === "create") {
      const name = args[2] as string;
      const projectDir = join(options.cwd ?? workDir, name);
      await mkdir(projectDir, { recursive: true });
      await writeFile(
        join(projectDir, "package.json"),
        `${JSON.stringify(
          {
            name,
            dependencies: { react: "^19.2.0" },
            devDependencies: {},
          },
          null,
          2,
        )}\n`,
      );
      return { code: 0, stdout: "", stderr: "" };
    }
    if (command === "pnpm" && args[0] === "list") {
      return { code: 0, stdout: "[]", stderr: "" };
    }
    if (failOpenings && OPEN_COMMANDS.has(command)) {
      throw execFailure(command, args);
    }
    return { code: 0, stdout: "", stderr: "" };
  })();
}

function calledCommands(): Array<[string, string[]]> {
  return execMock.mock.calls.map(([command, args]) => [command, args]);
}

function setupScenario(options: {
  answers: string[];
  selectAnswers: string[];
  extras?: string[];
  baseDocs?: string[];
  confirmAnswers: boolean[];
}): void {
  state.answers = [...options.answers];
  state.selectAnswers = [...options.selectAnswers];
  state.extras = [...(options.extras ?? [])];
  state.baseDocs = [...(options.baseDocs ?? BASE_DOC_IDS)];
  state.confirmAnswers = [...options.confirmAnswers];
  state.confirmCalls = [];
  state.taskTitles = [];
}

beforeEach(async () => {
  execMock.mockReset();
  textMock.mockClear();
  selectMock.mockClear();
  multiselectMock.mockClear();
  confirmMock.mockClear();
  warnMock.mockClear();
  errorMock.mockClear();
  successMock.mockClear();
  workDir = await realpath(await mkdtemp(join(tmpdir(), "raulmoracode-flow-")));
  process.chdir(workDir);
  exitSpy = vi
    .spyOn(process, "exit")
    .mockImplementation((() => undefined) as never);
});

afterEach(async () => {
  exitSpy.mockRestore();
  process.chdir(originalCwd);
  await rm(workDir, { recursive: true, force: true });
});

describe("run() flow", () => {
  itNode24(
    "opens nothing until both confirmation answers are known, then opens both windows",
    async () => {
      setupScenario({
        answers: ["demo-local", "", "Jane Doe"],
        selectAnswers: ["vite", "MIT"],
        confirmAnswers: [true, true],
      });
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options),
      );

      await run({ verbose: false });

      expect(exitSpy).not.toHaveBeenCalled();
      expect(errorMock).not.toHaveBeenCalled();
      expect(state.taskTitles).toEqual([
        "Creating project",
        "Installing dependencies",
        "Configuring workspace",
        "Initializing Git",
        "Creating initial commit",
      ]);

      // No opening process ran before either confirmation answer was resolved.
      expect(state.confirmCalls).toHaveLength(2);
      for (const calls of state.confirmCalls) {
        for (const entry of calls) {
          const [command] = entry.split(" ");
          expect(OPEN_COMMANDS.has(command ?? ""), entry).toBe(false);
        }
      }

      const commands = calledCommands();
      expect(
        commands.some(
          ([command, args]) =>
            command === "code" &&
            args[0] === "-n" &&
            args[1] === resolve(workDir, "demo-local"),
        ),
      ).toBe(true);
      expect(
        commands.some(
          ([command]) => OPEN_COMMANDS.has(command) && command !== "code",
        ),
      ).toBe(true);

      // Optional GitHub URL was left empty: no remote, no ls-remote, no push.
      expect(
        commands.some(
          ([command, args]) =>
            command === "git" &&
            ["remote", "ls-remote", "push"].includes(args[0] ?? ""),
        ),
      ).toBe(false);

      const pkg = JSON.parse(
        await readFile(join(workDir, "demo-local", "package.json"), "utf8"),
      ) as Record<string, unknown>;
      expect(pkg.author).toBe("Jane Doe");
      expect(pkg.license).toBe("MIT");
      expect("homepage" in pkg).toBe(false);
      expect("repository" in pkg).toBe(false);
      const license = await readFile(
        join(workDir, "demo-local", "LICENSE"),
        "utf8",
      );
      expect(license).toContain("MIT License");
      expect(license).toContain("Copyright (c) ");
      expect(license).toContain("Jane Doe");
      const readme = await readFile(
        join(workDir, "demo-local", "README.md"),
        "utf8",
      );
      expect(readme).not.toContain("https://github.com");
      expect(warnMock).not.toHaveBeenCalled();
    },
  );

  itNode24(
    "skips the holder prompt and omits LICENSE, license and author when license is None",
    async () => {
      setupScenario({
        answers: ["demo-none", ""],
        selectAnswers: ["vite", "none"],
        confirmAnswers: [false, false],
      });
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options),
      );

      await run({ verbose: false });

      expect(exitSpy).not.toHaveBeenCalled();
      // Only project name and GitHub URL were asked; no holder prompt.
      expect(textMock).toHaveBeenCalledTimes(2);
      const pkg = JSON.parse(
        await readFile(join(workDir, "demo-none", "package.json"), "utf8"),
      ) as Record<string, unknown>;
      expect("license" in pkg).toBe(false);
      expect("author" in pkg).toBe(false);
      expect(existsSync(join(workDir, "demo-none", "LICENSE"))).toBe(false);
      expect(successMock).toHaveBeenCalledWith("Project created successfully.");
      // Both answers were No: no opening process ran at all.
      expect(
        calledCommands().some(([command]) => OPEN_COMMANDS.has(command)),
      ).toBe(false);
    },
  );

  itNode24(
    "attributes a GitHub URL to origin and includes remote and push tasks",
    async () => {
      setupScenario({
        answers: [
          "demo-remote",
          "https://github.com/raulmoracode/demo-remote",
          "Jane Doe",
        ],
        selectAnswers: ["vite", "MIT"],
        confirmAnswers: [false, false],
      });
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options),
      );

      await run({ verbose: false });

      expect(exitSpy).not.toHaveBeenCalled();
      expect(state.taskTitles).toEqual([
        "Creating project",
        "Installing dependencies",
        "Configuring workspace",
        "Initializing Git",
        "Configuring remote",
        "Creating initial commit",
        "Pushing to GitHub",
      ]);
      const commands = calledCommands();
      expect(
        commands.some(
          ([command, args]) =>
            command === "git" &&
            args[0] === "ls-remote" &&
            args[1] === "https://github.com/raulmoracode/demo-remote",
        ),
      ).toBe(true);
      expect(
        commands.some(
          ([command, args]) =>
            command === "git" &&
            args[0] === "remote" &&
            args[1] === "add" &&
            args[2] === "origin" &&
            args[3] === "https://github.com/raulmoracode/demo-remote",
        ),
      ).toBe(true);
      expect(
        commands.some(
          ([command, args]) =>
            command === "git" && args[0] === "push" && args[1] === "-u",
        ),
      ).toBe(true);
      const pkg = JSON.parse(
        await readFile(join(workDir, "demo-remote", "package.json"), "utf8"),
      ) as Record<string, unknown>;
      expect(pkg.homepage).toBe("https://github.com/raulmoracode/demo-remote");
      expect(pkg.repository).toEqual({
        type: "git",
        url: "https://github.com/raulmoracode/demo-remote",
      });
    },
  );

  itNode24(
    "warns in English when VS Code or OpenCode cannot be opened and still succeeds",
    async () => {
      setupScenario({
        answers: ["demo-warn", "", "Jane Doe"],
        selectAnswers: ["vite", "MIT"],
        confirmAnswers: [true, true],
      });
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options, true),
      );

      await run({ verbose: false });

      expect(exitSpy).not.toHaveBeenCalled();
      expect(successMock).toHaveBeenCalledWith("Project created successfully.");
      const warnings = warnMock.mock.calls.map(([message]) => String(message));
      expect(
        warnings.some((warning) =>
          warning.includes('The "code" command is not available'),
        ),
      ).toBe(true);
      expect(
        warnings.some(
          (warning) =>
            warning.includes("Could not open OpenCode") &&
            warning.includes("opencode"),
        ),
      ).toBe(true);
    },
  );
});

describe("run() base docs selection", () => {
  itNode24(
    "writes only the selected optional base files and always writes AGENTS and README",
    async () => {
      setupScenario({
        answers: ["demo-docs", "", "Jane Doe"],
        selectAnswers: ["vite", "MIT"],
        baseDocs: ["contributing", "editorconfig"],
        confirmAnswers: [false, false],
      });
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options),
      );

      await run({ verbose: false });

      expect(exitSpy).not.toHaveBeenCalled();
      const projectDir = resolve(workDir, "demo-docs");
      expect(existsSync(join(projectDir, "AGENTS.md"))).toBe(true);
      expect(existsSync(join(projectDir, "README.md"))).toBe(true);
      expect(existsSync(join(projectDir, "CONTRIBUTING.md"))).toBe(true);
      expect(existsSync(join(projectDir, ".editorconfig"))).toBe(true);
      expect(existsSync(join(projectDir, "CODE_OF_CONDUCT.md"))).toBe(false);
      expect(existsSync(join(projectDir, "SECURITY.md"))).toBe(false);
      expect(existsSync(join(projectDir, "ARCHITECTURE.md"))).toBe(false);
    },
  );
});

describe("run() agent / non-interactive mode", () => {
  itNode24(
    "runs --yes with flags and defaults without calling any prompt",
    async () => {
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options),
      );
      const args = parseArgs([
        "--yes",
        "--name",
        "agent-app",
        "--framework",
        "vite",
        "--license",
        "MIT",
        "--holder",
        "Agent Bot",
        "--extras",
        "shadcn",
        "--base-docs",
        "contributing,editorconfig",
      ]);

      await run({ verbose: false, cli: args });

      expect(exitSpy).not.toHaveBeenCalled();
      expect(errorMock).not.toHaveBeenCalled();
      expect(textMock).not.toHaveBeenCalled();
      expect(selectMock).not.toHaveBeenCalled();
      expect(multiselectMock).not.toHaveBeenCalled();
      expect(confirmMock).not.toHaveBeenCalled();

      const projectDir = resolve(workDir, "agent-app");
      const pkg = JSON.parse(
        await readFile(join(projectDir, "package.json"), "utf8"),
      ) as Record<string, unknown>;
      expect(pkg.author).toBe("Agent Bot");
      expect(pkg.license).toBe("MIT");
      expect(existsSync(join(projectDir, "LICENSE"))).toBe(true);
      expect(existsSync(join(projectDir, "components.json"))).toBe(true);
      expect(existsSync(join(projectDir, "AGENTS.md"))).toBe(true);
      expect(existsSync(join(projectDir, "README.md"))).toBe(true);
      expect(existsSync(join(projectDir, "CONTRIBUTING.md"))).toBe(true);
      expect(existsSync(join(projectDir, ".editorconfig"))).toBe(true);
      expect(existsSync(join(projectDir, "CODE_OF_CONDUCT.md"))).toBe(false);
      expect(existsSync(join(projectDir, "SECURITY.md"))).toBe(false);
      expect(existsSync(join(projectDir, "ARCHITECTURE.md"))).toBe(false);
      expect(
        calledCommands().some(([command]) => OPEN_COMMANDS.has(command)),
      ).toBe(false);
    },
  );

  itNode24(
    "--yes defaults to vite, no extras, all base docs, MIT and skips openings when given name and holder",
    async () => {
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options),
      );
      await run({
        verbose: false,
        cli: parseArgs([
          "--yes",
          "--name",
          "defaults-app",
          "--holder",
          "Jane Doe",
        ]),
      });

      expect(exitSpy).not.toHaveBeenCalled();
      const projectDir = resolve(workDir, "defaults-app");
      expect(existsSync(join(projectDir, "components.json"))).toBe(false);
      for (const file of [
        "CODE_OF_CONDUCT.md",
        "CONTRIBUTING.md",
        "SECURITY.md",
        "ARCHITECTURE.md",
        ".editorconfig",
      ]) {
        expect(existsSync(join(projectDir, file)), file).toBe(true);
      }
    },
  );

  itNode24("--yes fails early when --name is missing", async () => {
    await run({ verbose: false, cli: parseArgs(["--yes"]) });

    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(errorMock).toHaveBeenCalledWith(
      "Non-interactive mode (--yes) requires --name <project>.",
    );
    expect(textMock).not.toHaveBeenCalled();
    expect(execMock).not.toHaveBeenCalled();
  });

  itNode24(
    "--yes fails early when --holder is missing for a non-None license",
    async () => {
      await run({
        verbose: false,
        cli: parseArgs(["--yes", "--name", "no-holder"]),
      });

      expect(exitSpy).toHaveBeenCalledWith(1);
      expect(errorMock).toHaveBeenCalledWith(
        "Non-interactive mode (--yes) requires --holder <name> when --license is MIT.",
      );
      expect(execMock).not.toHaveBeenCalled();
    },
  );

  itNode24(
    "--yes allows omitting --holder when --license is None",
    async () => {
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options),
      );
      await run({
        verbose: false,
        cli: parseArgs(["--yes", "--name", "none-app", "--license", "None"]),
      });

      expect(exitSpy).not.toHaveBeenCalled();
      const projectDir = resolve(workDir, "none-app");
      const pkg = JSON.parse(
        await readFile(join(projectDir, "package.json"), "utf8"),
      ) as Record<string, unknown>;
      expect("license" in pkg).toBe(false);
      expect("author" in pkg).toBe(false);
      expect(existsSync(join(projectDir, "LICENSE"))).toBe(false);
    },
  );

  itNode24("--no-open skips the open prompts in interactive mode", async () => {
    setupScenario({
      answers: ["no-open-app", "", "Jane Doe"],
      selectAnswers: ["vite", "MIT"],
      confirmAnswers: [true, true],
    });
    execMock.mockImplementation((command, args, options) =>
      baseExec(command, args, options),
    );

    await run({ verbose: false, cli: parseArgs(["--no-open"]) });

    expect(exitSpy).not.toHaveBeenCalled();
    expect(confirmMock).not.toHaveBeenCalled();
    expect(
      calledCommands().some(([command]) => OPEN_COMMANDS.has(command)),
    ).toBe(false);
  });

  itNode24(
    "individual flags skip only their prompts in interactive mode",
    async () => {
      setupScenario({
        answers: ["", "Jane Doe"],
        selectAnswers: ["MIT"],
        confirmAnswers: [false, false],
      });
      execMock.mockImplementation((command, args, options) =>
        baseExec(command, args, options),
      );

      await run({
        verbose: false,
        cli: parseArgs([
          "--framework",
          "vite",
          "--name",
          "partial-app",
          "--extras",
          "none",
          "--base-docs",
          "contributing",
          "--license",
          "MIT",
        ]),
      });

      expect(exitSpy).not.toHaveBeenCalled();
      // Prompts skipped: framework, name, extras, base-docs, license.
      // Only GitHub URL (empty) and holder were prompted via text;
      // select/multiselect were never called.
      expect(selectMock).not.toHaveBeenCalled();
      expect(multiselectMock).not.toHaveBeenCalled();
      expect(textMock).toHaveBeenCalledTimes(2);
      const projectDir = resolve(workDir, "partial-app");
      expect(existsSync(join(projectDir, "CONTRIBUTING.md"))).toBe(true);
      expect(existsSync(join(projectDir, "CODE_OF_CONDUCT.md"))).toBe(false);
    },
  );
});
