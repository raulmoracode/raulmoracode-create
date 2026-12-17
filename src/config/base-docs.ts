export const BASE_DOC_IDS = [
  "codeOfConduct",
  "contributing",
  "security",
  "architecture",
  "editorconfig",
] as const;

export type BaseDocId = (typeof BASE_DOC_IDS)[number];

export type BaseDocsSelection = Record<BaseDocId, boolean>;

export interface BaseDocOption {
  id: BaseDocId;
  label: string;
  hint: string;
  file: string;
}

export const BASE_DOC_OPTIONS: BaseDocOption[] = [
  {
    id: "codeOfConduct",
    label: "CODE_OF_CONDUCT.md",
    hint: "Community code of conduct template",
    file: "CODE_OF_CONDUCT.md",
  },
  {
    id: "contributing",
    label: "CONTRIBUTING.md",
    hint: "Contribution guide template",
    file: "CONTRIBUTING.md",
  },
  {
    id: "security",
    label: "SECURITY.md",
    hint: "Security policy template",
    file: "SECURITY.md",
  },
  {
    id: "architecture",
    label: "ARCHITECTURE.md",
    hint: "Architecture overview template",
    file: "ARCHITECTURE.md",
  },
  {
    id: "editorconfig",
    label: ".editorconfig",
    hint: "Editor defaults (UTF-8, LF, 2 spaces)",
    file: ".editorconfig",
  },
];

export const DEFAULT_BASE_DOCS: BaseDocsSelection = {
  codeOfConduct: true,
  contributing: true,
  security: true,
  architecture: true,
  editorconfig: true,
};

export function selectedBaseDocFiles(selection: BaseDocsSelection): string[] {
  return BASE_DOC_OPTIONS.filter((option) => selection[option.id]).map(
    (option) => option.file,
  );
}
