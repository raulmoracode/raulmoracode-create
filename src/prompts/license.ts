import { select, text } from "@clack/prompts";
import { isLicenseChoice, type LicenseChoice } from "../config/license.js";
import { validateLicenseHolder } from "../utils/validation.js";
import { ensureNotCancelled } from "./cancel.js";

export const LICENSE_OPTIONS: ReadonlyArray<{
  value: LicenseChoice;
  label: string;
  hint: string;
}> = [
  {
    value: "MIT",
    label: "MIT",
    hint: "Permissive, most common",
  },
  {
    value: "Apache-2.0",
    label: "Apache-2.0",
    hint: "Permissive, with patent grant",
  },
  {
    value: "BSD-3-Clause",
    label: "BSD-3-Clause",
    hint: "Permissive three-clause",
  },
  {
    value: "GPL-3.0",
    label: "GPL-3.0",
    hint: "Strong copyleft",
  },
  {
    value: "UNLICENSED",
    label: "Proprietary",
    hint: "All rights reserved (UNLICENSED)",
  },
  {
    value: "none",
    label: "None",
    hint: "No LICENSE file and no license field",
  },
];

export async function promptLicense(): Promise<LicenseChoice> {
  const choice = ensureNotCancelled(
    await select({
      message: "Which license do you want for the project?",
      options: LICENSE_OPTIONS.map((option) => ({
        value: option.value,
        label: option.label,
        hint: option.hint,
      })),
      initialValue: "MIT",
    }),
  );
  if (!isLicenseChoice(choice)) {
    throw new Error(`Unknown license: ${String(choice)}`);
  }
  return choice;
}

export async function promptLicenseHolder(): Promise<string> {
  const value = ensureNotCancelled(
    await text({
      message: "Which name should appear in the license?",
      placeholder: "Your name",
      validate(input) {
        const result = validateLicenseHolder(input ?? "");
        return result.valid ? undefined : result.error;
      },
    }),
  );
  const trimmed = (value ?? "").trim();
  if (trimmed.length === 0) {
    throw new Error("The license holder cannot be empty.");
  }
  return trimmed;
}
