import { intro, log, outro } from "@clack/prompts";
import pc from "picocolors";

export function showIntro(): void {
  intro("Raulmoracode Create");
}

export function showInfo(message: string): void {
  log.info(pc.cyan(message));
}

export function showError(message: string): void {
  log.error(pc.red(message));
}

export function showWarning(message: string): void {
  log.warn(pc.yellow(message));
}

export interface SummaryParams {
  projectName: string;
  githubUrl: string;
  frameworkLabel: string;
  licenseLabel: string;
  holder: string | null;
  extras: string[];
}

export function showSummary(params: SummaryParams): void {
  log.success("Project created successfully.");
  log.message(`${pc.bold("Framework:")} ${params.frameworkLabel}`);
  log.message(`${pc.bold("License:")}   ${params.licenseLabel}`);
  if (params.holder !== null) {
    log.message(`${pc.bold("Holder:")}    ${params.holder}`);
  }
  log.message(`${pc.bold("Local:")}     ./${params.projectName}`);
  if (params.githubUrl.length > 0) {
    log.message(`${pc.bold("GitHub:")}    ${params.githubUrl}`);
  }
  log.message(
    `${pc.bold("Extras:")}    ${params.extras.length > 0 ? params.extras.join(", ") : "none"}`,
  );
}

export function showFarewell(): void {
  outro(pc.green("Happy coding!"));
}
