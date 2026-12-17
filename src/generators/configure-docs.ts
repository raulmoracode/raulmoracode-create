import {
  agentsNotice,
  architectureMd,
  codeOfConductMd,
  contributingMd,
  readmeMd,
  securityMd,
} from "../config/docs.js";
import { joinPath, writeTextFile } from "../utils/filesystem.js";

export interface DocsOptions {
  projectName: string;
  githubUrl: string;
  frameworkLabel: string;
}

export async function configureDocs(
  projectDir: string,
  options: DocsOptions,
): Promise<void> {
  await writeTextFile(joinPath(projectDir, "AGENTS.md"), agentsNotice());
  await writeTextFile(joinPath(projectDir, "SECURITY.md"), securityMd());
  await writeTextFile(
    joinPath(projectDir, "CODE_OF_CONDUCT.md"),
    codeOfConductMd(),
  );
  await writeTextFile(
    joinPath(projectDir, "CONTRIBUTING.md"),
    contributingMd(),
  );
  await writeTextFile(
    joinPath(projectDir, "ARCHITECTURE.md"),
    architectureMd(),
  );
  await writeTextFile(joinPath(projectDir, "README.md"), readmeMd(options));
}
