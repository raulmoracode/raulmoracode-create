import { multiselect } from "@clack/prompts";
import {
  BASE_DOC_IDS,
  BASE_DOC_OPTIONS,
  type BaseDocsSelection,
} from "../config/base-docs.js";
import { ensureNotCancelled } from "./cancel.js";

export async function promptBaseDocs(): Promise<BaseDocsSelection> {
  const values = ensureNotCancelled(
    await multiselect({
      message: "Which base files do you want to include? (space to toggle)",
      options: BASE_DOC_OPTIONS.map((option) => ({
        value: option.id,
        label: option.label,
        hint: option.hint,
      })),
      initialValues: [...BASE_DOC_IDS],
      required: false,
    }),
  );
  const selected = new Set(values);
  return Object.fromEntries(
    BASE_DOC_IDS.map((id) => [id, selected.has(id)]),
  ) as BaseDocsSelection;
}
