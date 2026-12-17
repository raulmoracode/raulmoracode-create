export const EXTRA_IDS = ["shadcn", "registry", "theme"] as const;

export type ExtraId = (typeof EXTRA_IDS)[number];

export type ExtrasSelection = Record<ExtraId, boolean>;

export interface ExtraOption {
  id: ExtraId;
  label: string;
  hint: string;
}

export const EXTRA_OPTIONS: ExtraOption[] = [
  {
    id: "shadcn",
    label: "shadcn",
    hint: "components.json, cn() and standard aliases",
  },
  {
    id: "registry",
    label: "Raulmoracode registry",
    hint: "registry.raulmoracode.com and aliases (requires shadcn)",
  },
  {
    id: "theme",
    label: "Raulmoracode theme",
    hint: "registry theme (requires registry)",
  },
];

export const NO_EXTRAS: ExtrasSelection = {
  shadcn: false,
  registry: false,
  theme: false,
};

export interface ResolvedExtrasSelection {
  selection: ExtrasSelection;
  notes: string[];
}

/**
 * Enforces the cascade theme -> registry -> shadcn. Every option that a
 * selected extra requires is enabled and reported as an info note.
 */
export function resolveExtrasSelection(
  input: ExtrasSelection,
): ResolvedExtrasSelection {
  const selection: ExtrasSelection = { ...input };
  const notes: string[] = [];
  if (selection.theme && !selection.registry) {
    selection.registry = true;
    notes.push("The theme requires the registry: it will be included.");
  }
  if (selection.registry && !selection.shadcn) {
    selection.shadcn = true;
    notes.push("The registry requires shadcn: it will be included.");
  }
  return { selection, notes };
}

export function selectedExtraLabels(selection: ExtrasSelection): string[] {
  return EXTRA_OPTIONS.filter((option) => selection[option.id]).map(
    (option) => option.label,
  );
}
