import {
  type BaseDocsSelection,
  DEFAULT_BASE_DOCS,
} from "../config/base-docs.js";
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
  baseDocs?: BaseDocsSelection;
}

export async function configureDocs(
  projectDir: string,
  options: DocsOptions,
): Promise<void> {
  const baseDocs = options.baseDocs ?? DEFAULT_BASE_DOCS;
  await writeTextFile(joinPath(projectDir, "AGENTS.md"), agentsNotice());
  if (baseDocs.security) {
    await writeTextFile(joinPath(projectDir, "SECURITY.md"), securityMd());
  }
  if (baseDocs.codeOfConduct) {
    await writeTextFile(
      joinPath(projectDir, "CODE_OF_CONDUCT.md"),
      codeOfConductMd(),
    );
  }
  if (baseDocs.contributing) {
    await writeTextFile(
      joinPath(projectDir, "CONTRIBUTING.md"),
      contributingMd(),
    );
  }
  if (baseDocs.architecture) {
    await writeTextFile(
      joinPath(projectDir, "ARCHITECTURE.md"),
      architectureMd(),
    );
  }
  await writeTextFile(joinPath(projectDir, "README.md"), readmeMd(options));
}
