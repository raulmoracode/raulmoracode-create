import { multiselect } from "@clack/prompts";
import {
  EXTRA_IDS,
  EXTRA_OPTIONS,
  type ExtrasSelection,
  resolveExtrasSelection,
} from "../config/extras.js";
import { ensureNotCancelled } from "./cancel.js";

export interface ExtrasPromptResult {
  selection: ExtrasSelection;
  notes: string[];
}

export async function promptExtras(): Promise<ExtrasPromptResult> {
  const values = ensureNotCancelled(
    await multiselect({
      message: "Which extras do you want to include? (space to toggle)",
      options: EXTRA_OPTIONS.map((option) => ({
        value: option.id,
        label: option.label,
        hint: option.hint,
      })),
      initialValues: [],
      required: false,
    }),
  );
  const selected = new Set(values);
  const input = Object.fromEntries(
    EXTRA_IDS.map((id) => [id, selected.has(id)]),
  ) as ExtrasSelection;
  return resolveExtrasSelection(input);
}
