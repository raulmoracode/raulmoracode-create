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

export function showSummary(params: {
  projectName: string;
  githubUrl: string;
  frameworkLabel: string;
  extras: string[];
}): void {
  const { projectName, githubUrl, frameworkLabel, extras } = params;
  log.success("Project created successfully!");
  log.message(`Framework: ${frameworkLabel}`);
  log.message(`Local:     ./${projectName}`);
  log.message(`GitHub:    ${githubUrl}`);
  log.message(`Extras:    ${extras.length > 0 ? extras.join(", ") : "none"}`);
}

export function showFarewell(): void {
  outro("Proyecto creado correctamente.\n¡Hasta pronto!");
}
