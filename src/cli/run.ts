import { intro, log, tasks } from "@clack/prompts";
import { DEFAULT_BASE_DOCS } from "../config/base-docs.js";
import { NO_EXTRAS, selectedExtraLabels } from "../config/extras.js";
import { licenseDisplayName } from "../config/license.js";
import { getFramework } from "../frameworks/index.js";
import {
  configureBiome,
  formatProject,
} from "../generators/configure-biome.js";
import { configureChangelog } from "../generators/configure-changelog.js";
import { configureCi } from "../generators/configure-ci.js";
import { configureDocs } from "../generators/configure-docs.js";
import {
  augmentGitignore,
  configureEditorconfig,
  configureEnvExample,
} from "../generators/configure-env.js";
import { configureGitHooks } from "../generators/configure-git-hooks.js";
import {
  openInOpencode,
  openInVsCode,
} from "../generators/configure-open-editors.js";
import { configureOpencode } from "../generators/configure-opencode.js";
import { configurePlaywright } from "../generators/configure-playwright.js";
import {
  configureHuskyPrepare,
  installDependencies,
  patchPackageJson,
  writeProjectLicense,
} from "../generators/configure-project.js";
import { configureShadcn } from "../generators/configure-shadcn.js";
import { configureTesting } from "../generators/configure-testing.js";
import { applyRegistryTheme } from "../generators/configure-theme.js";
import { configureWorkspace } from "../generators/configure-workspace.js";
import { createProject } from "../generators/create-project.js";
import { createCommit } from "../git/commit.js";
import { initRepository } from "../git/init.js";
import { push, remoteHasDivergentCommits } from "../git/push.js";
import { addRemote, lsRemote } from "../git/remote.js";
import { promptBaseDocs } from "../prompts/base-docs.js";
import { promptExtras } from "../prompts/extras.js";
import { promptFramework } from "../prompts/framework.js";
import { promptGitHubUrl } from "../prompts/github.js";
import { promptLicense, promptLicenseHolder } from "../prompts/license.js";
import { promptOpenInOpencode, promptOpenInVscode } from "../prompts/open.js";
import { promptProjectName } from "../prompts/project.js";
import { ExecError, exec } from "../utils/exec.js";
import {
  ensureDir,
  isDirectoryEmpty,
  pathExists,
  removeEmptyDir,
  removeIfExists,
  resolvePath,
} from "../utils/filesystem.js";
import { satisfiesNodeVersion } from "../utils/validation.js";
import type { CliArgs } from "./args.js";
import { parseFlagInputs } from "./options.js";
import { showFarewell, showInfo, showSummary, showWarning } from "./output.js";

const MINIMUM_NODE_MAJOR = 24;

export const REMOTE_CONFLICT_MESSAGE = [
  "The remote repository already contains changes that do not exist locally.",
  "",
  "No destructive push will be performed.",
  "Review the repository and run the process again.",
].join("\n");

export class PreflightError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "PreflightError";
  }
}

/**
 * Decides whether the generated directory must be removed after a failure.
 *
 * Past `checkDestination`, everything under `./<name>` was created by this run
 * (the destination either did not exist or was an empty dir we removed), so it
 * is safe to delete. Two exceptions:
 * - `null` (failure before any task ran): nothing was created, nothing to clean.
 * - `"Pushing to GitHub"`: the project is complete locally, only the push
 *   failed — deleting it would destroy a perfectly good project.
 */
export function shouldRemoveProjectDir(failedStep: string | null): boolean {
  if (failedStep === null) {
    return false;
  }
  if (failedStep === "Pushing to GitHub") {
    return false;
  }
  return true;
}

async function requireCommand(
  command: string,
  instructions: string,
  verbose: boolean,
): Promise<void> {
  try {
    await exec(command, ["--version"], { verbose });
  } catch (error) {
    if (error instanceof ExecError && error.spawnError) {
      throw new PreflightError(
        `${command} is not installed or not available in PATH.\n${instructions}`,
        { cause: error },
      );
    }
    throw new PreflightError(`Could not run "${command} --version".`, {
      cause: error,
    });
  }
}

async function requireGitIdentity(verbose: boolean): Promise<void> {
  const name = await exec("git", ["config", "--get", "user.name"], { verbose });
  const email = await exec("git", ["config", "--get", "user.email"], {
    verbose,
  });
  if (!name.stdout.trim() || !email.stdout.trim()) {
    throw new PreflightError(
      "Git identity is not configured (user.name and user.email), which is required to create the initial commit.\n" +
        'Run: git config --global user.name "Your Name" && git config --global user.email "you@example.com"',
    );
  }
}

async function preflightChecks(verbose: boolean): Promise<void> {
  const nodeCheck = satisfiesNodeVersion(process.version, MINIMUM_NODE_MAJOR);
  if (!nodeCheck.valid) {
    throw new PreflightError(
      `${nodeCheck.error}\nInstall Node.js ${MINIMUM_NODE_MAJOR} or newer: https://nodejs.org`,
    );
  }
  await requireCommand(
    "pnpm",
    "Install pnpm: https://pnpm.io/installation",
    verbose,
  );
  await requireCommand(
    "git",
    "Install Git: https://git-scm.com/downloads",
    verbose,
  );
  await requireGitIdentity(verbose);
}

async function checkDestination(projectName: string): Promise<{
  projectDir: string;
  reusedEmptyDir: boolean;
}> {
  const projectDir = resolvePath(process.cwd(), projectName);
  if (await pathExists(projectDir)) {
    if (await isDirectoryEmpty(projectDir)) {
      await removeEmptyDir(projectDir);
      return { projectDir, reusedEmptyDir: true };
    }
    throw new PreflightError(
      `The "./${projectName}" directory already exists and is not empty.\n` +
        "Move, rename or delete it before continuing. No existing content will be deleted.",
    );
  }
  return { projectDir, reusedEmptyDir: false };
}

async function checkRemoteAccess(
  githubUrl: string,
  verbose: boolean,
): Promise<void> {
  try {
    await lsRemote(githubUrl, verbose);
  } catch (error) {
    throw new PreflightError(
      `Could not access repository ${githubUrl}.\n` +
        "Check the URL, your internet connection and your Git credentials (https or ssh).",
      { cause: error },
    );
  }
}

export interface RunOptions {
  verbose?: boolean;
  cli?: CliArgs;
}

interface RunTask {
  title: string;
  task: (message: (text: string) => void) => Promise<string>;
}

export async function run(options: RunOptions = {}): Promise<void> {
  const verbose = options.verbose ?? false;
  const nonInteractive = options.cli?.yes ?? false;
  intro("Raulmoracode Create");

  let projectName = "";
  let cleanupDir: string | null = null;
  let restoreEmptyDir = false;
  let failedStep: string | null = null;

  try {
    const flags = parseFlagInputs(options.cli);
    await preflightChecks(verbose);

    const frameworkId =
      flags.framework ?? (nonInteractive ? "vite" : await promptFramework());
    projectName =
      flags.projectName ?? (nonInteractive ? "" : await promptProjectName());
    const githubUrl =
      flags.githubUrl ?? (nonInteractive ? "" : await promptGitHubUrl());
    const extrasResult =
      flags.extras ??
      (nonInteractive
        ? { selection: NO_EXTRAS, notes: [] }
        : await promptExtras());
    for (const note of extrasResult.notes) {
      showInfo(note);
    }
    const extras = extrasResult.selection;
    const baseDocs =
      flags.baseDocs ??
      (nonInteractive ? DEFAULT_BASE_DOCS : await promptBaseDocs());
    const license =
      flags.license ?? (nonInteractive ? "MIT" : await promptLicense());
    const holder =
      license === "none"
        ? null
        : (flags.holder ?? (nonInteractive ? "" : await promptLicenseHolder()));

    const { projectDir, reusedEmptyDir } = await checkDestination(projectName);
    cleanupDir = projectDir;
    restoreEmptyDir = reusedEmptyDir;
    if (githubUrl.length > 0) {
      await checkRemoteAccess(githubUrl, verbose);
    }

    const framework = getFramework(frameworkId);
    const hasGitHub = githubUrl.length > 0;
    const runTasks: RunTask[] = [
      {
        title: "Creating project",
        task: async (message) => {
          failedStep = "Creating project";
          message(`Scaffolding with ${framework.label}`);
          await createProject(framework, projectName, process.cwd(), verbose);
          message("Configuring Tailwind CSS");
          await framework.configureTailwind(projectDir);
          message("Configuring starter");
          await framework.configureStarter(projectDir);
          if (extras.shadcn) {
            message("Configuring shadcn");
            await configureShadcn(projectDir, framework, extras);
          }
          if (extras.theme) {
            message("Applying Raulmoracode theme");
            await applyRegistryTheme(projectDir, framework, verbose);
          }
          message("Configuring Biome");
          await configureBiome(projectDir);
          message("Configuring testing");
          await configureTesting(projectDir);
          message("Configuring Playwright");
          await configurePlaywright(projectDir, framework);
          message("Configuring Git hooks");
          await configureGitHooks(projectDir);
          message("Writing editor and environment config");
          if (baseDocs.editorconfig) {
            await configureEditorconfig(projectDir);
          }
          await configureEnvExample(projectDir, frameworkId);
          message("Writing documentation");
          await configureDocs(projectDir, {
            projectName,
            githubUrl,
            frameworkLabel: framework.label,
            baseDocs,
          });
          message("Writing CHANGELOG");
          await configureChangelog(projectDir);
          message("Writing LICENSE");
          await writeProjectLicense(projectDir, new Date().getFullYear(), {
            license,
            holder: holder ?? "",
          });
          await augmentGitignore(projectDir);
          message("Configuring OpenCode");
          await configureOpencode(projectDir);
          message("Configuring CI");
          await configureCi(projectDir);
          await patchPackageJson(
            projectDir,
            framework,
            projectName,
            githubUrl,
            {
              license,
              holder,
            },
          );
          return "Project created";
        },
      },
      {
        title: "Installing dependencies",
        task: async (message) => {
          failedStep = "Installing dependencies";
          message("Installing base and extra dependencies");
          await installDependencies(projectDir, framework, verbose, extras);
          await configureHuskyPrepare(projectDir);
          return "Dependencies installed";
        },
      },
      {
        title: "Configuring workspace",
        task: async (message) => {
          failedStep = "Configuring workspace";
          message("Configuring pnpm workspace");
          await configureWorkspace(projectDir, extras, verbose);
          message("Formatting project with Biome");
          await formatProject(projectDir, verbose);
          return "Workspace configured";
        },
      },
      {
        title: "Initializing Git",
        task: async () => {
          failedStep = "Initializing Git";
          await initRepository(projectDir, verbose);
          await exec("pnpm", ["exec", "husky"], {
            cwd: projectDir,
            verbose,
          });
          return "Git initialized";
        },
      },
    ];
    if (hasGitHub) {
      runTasks.push({
        title: "Configuring remote",
        task: async () => {
          failedStep = "Configuring remote";
          await addRemote(projectDir, githubUrl, verbose);
          return "Remote configured";
        },
      });
    }
    runTasks.push({
      title: "Creating initial commit",
      task: async () => {
        failedStep = "Creating initial commit";
        await createCommit(projectDir, verbose);
        return "Initial commit created";
      },
    });
    if (hasGitHub) {
      runTasks.push({
        title: "Pushing to GitHub",
        task: async () => {
          failedStep = "Pushing to GitHub";
          const hasConflicts = await remoteHasDivergentCommits(
            projectDir,
            verbose,
          );
          if (hasConflicts) {
            throw new Error(REMOTE_CONFLICT_MESSAGE);
          }
          await push(projectDir, verbose);
          return "Pushed to GitHub";
        },
      });
    }
    await tasks(runTasks);

    showSummary({
      projectName,
      githubUrl,
      frameworkLabel: framework.label,
      licenseLabel: licenseDisplayName(license),
      holder,
      extras: selectedExtraLabels(extras),
    });

    let openVscode = false;
    let openOpencode = false;
    if (!options.cli?.noOpen && !nonInteractive) {
      openVscode = await promptOpenInVscode();
      openOpencode = await promptOpenInOpencode();
    }
    if (openVscode) {
      const warning = await openInVsCode(projectDir, verbose);
      if (warning) {
        showWarning(warning);
      }
    }
    if (openOpencode) {
      const warning = await openInOpencode(projectDir, verbose);
      if (warning) {
        showWarning(warning);
      }
    }
    showFarewell();
  } catch (error) {
    const cancelled =
      error instanceof ExecError &&
      (error.signal === "SIGINT" || error.signal === "SIGTERM");
    let cleaned = false;
    if (shouldRemoveProjectDir(failedStep) && cleanupDir !== null) {
      try {
        await removeIfExists(cleanupDir);
        cleaned = true;
      } catch {
        cleaned = false;
      }
    } else if (failedStep === null && restoreEmptyDir && cleanupDir !== null) {
      try {
        await ensureDir(cleanupDir);
      } catch {
        // Best effort: restoring an empty dir must never hide the real error.
      }
    }
    if (cancelled) {
      if (cleaned) {
        log.error(
          `Operation cancelled. Removed "./${projectName}" (all its content was created by the CLI).`,
        );
      } else {
        log.error("Operation cancelled by the user.");
      }
      process.exit(130);
    }
    if (error instanceof Error) {
      log.error(error.message);
    } else {
      log.error(String(error));
    }
    if (cleaned) {
      showWarning(
        `Removed "./${projectName}" (all its content was created by the CLI). Run raulmoracode-create again to retry.`,
      );
    } else if (failedStep === "Pushing to GitHub") {
      showWarning(
        `The project is complete in "./${projectName}": only the push failed. Retry with: git -C "./${projectName}" push -u origin main`,
      );
    }
    process.exit(1);
  }
}
