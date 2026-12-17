import { intro, log, outro } from "@clack/prompts";

export function showIntro(): void {
  intro("Raulmoracode Create");
}

export function showInfo(message: string): void {
  log.info(message);
}

export function showError(message: string): void {
  log.error(message);
}

export function showWarning(message: string): void {
  log.warn(message);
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
  log.message(`Framework: ${params.frameworkLabel}`);
  log.message(`License:   ${params.licenseLabel}`);
  if (params.holder !== null) {
    log.message(`Holder:    ${params.holder}`);
  }
  log.message(`Local:     ./${params.projectName}`);
  if (params.githubUrl.length > 0) {
    log.message(`GitHub:    ${params.githubUrl}`);
  }
  log.message(
    `Extras:    ${params.extras.length > 0 ? params.extras.join(", ") : "none"}`,
  );
}

export function showFarewell(): void {
  outro("Happy coding!");
}
