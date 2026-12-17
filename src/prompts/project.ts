import { text } from "@clack/prompts";
import { validateProjectName } from "../utils/validation.js";
import { ensureNotCancelled } from "./cancel.js";

export async function promptProjectName(): Promise<string> {
  const name = ensureNotCancelled(
    await text({
      message: "What is the project name?",
      placeholder: "my-project",
      validate(value) {
        if (!value) {
          return "The project name cannot be empty.";
        }
        const result = validateProjectName(value);
        return result.valid ? undefined : result.error;
      },
    }),
  );
  const trimmed = name.trim();
  const check = validateProjectName(trimmed);
  if (!check.valid) {
    throw new Error(check.error);
  }
  return trimmed;
}
