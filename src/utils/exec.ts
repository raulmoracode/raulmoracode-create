import { x } from "tinyexec";

export interface ExecOptions {
  cwd?: string;
  verbose?: boolean;
  env?: NodeJS.ProcessEnv;
}

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

export class ExecError extends Error {
  readonly command: string;
  readonly args: string[];
  readonly code: number | null;
  readonly signal: string | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly spawnError: string | null;

  constructor(params: {
    command: string;
    args: string[];
    code: number | null;
    signal: string | null;
    stdout: string;
    stderr: string;
    spawnError?: string;
    cause?: unknown;
  }) {
    const label = `${params.command} ${params.args.join(" ")}`.trim();
    const detail = params.spawnError
      ? `Failed to spawn "${params.command}": ${params.spawnError}`
      : params.stderr.trim() ||
        params.stdout.trim() ||
        (params.signal
          ? `Terminated by signal ${params.signal}`
          : `Exited with code ${params.code}`);
    super(`Command failed: ${label}\n${detail}`, { cause: params.cause });
    this.name = "ExecError";
    this.command = params.command;
    this.args = params.args;
    this.code = params.code;
    this.signal = params.signal;
    this.stdout = params.stdout;
    this.stderr = params.stderr;
    this.spawnError = params.spawnError ?? null;
  }
}

function resolveExecutable(name: string): string {
  if (process.platform !== "win32") return name;
  if (/[\\/]/.test(name)) return name;
  if (name.endsWith(".cmd") || name.endsWith(".exe") || name.endsWith(".bat"))
    return name;
  if (name === "cmd") return "cmd.exe";
  if (name === "wt") return "wt.exe";
  return `${name}.cmd`;
}

export function resolveCommand(command: string): string {
  return resolveExecutable(command);
}

export function formatCommand(command: string, args: string[]): string {
  return [command, ...args].join(" ");
}

export async function exec(
  command: string,
  args: string[],
  options: ExecOptions = {},
): Promise<ExecResult> {
  const resolved = resolveExecutable(command);
  try {
    const proc = x(resolved, args, {
      throwOnError: false,
      nodePath: false,
      nodeOptions: {
        stdio: ["ignore", "pipe", "pipe"],
        ...(options.cwd !== undefined ? { cwd: options.cwd } : {}),
        ...(options.env !== undefined ? { env: options.env } : {}),
      },
    });
    if (options.verbose) {
      proc.process?.stdout?.on("data", (chunk: Buffer | string) => {
        process.stdout.write(chunk);
      });
      proc.process?.stderr?.on("data", (chunk: Buffer | string) => {
        process.stderr.write(chunk);
      });
    }
    const result = await proc;
    const signal = proc.signalCode ?? null;
    const code = result.exitCode ?? null;
    if (code === 0 && signal === null) {
      return { code: 0, stdout: result.stdout, stderr: result.stderr };
    }
    throw new ExecError({
      command,
      args,
      code,
      signal,
      stdout: result.stdout,
      stderr: result.stderr,
    });
  } catch (error) {
    if (error instanceof ExecError) {
      throw error;
    }
    throw new ExecError({
      command,
      args,
      code: null,
      signal: null,
      stdout: "",
      stderr: "",
      spawnError: error instanceof Error ? error.message : String(error),
      cause: error,
    });
  }
}
