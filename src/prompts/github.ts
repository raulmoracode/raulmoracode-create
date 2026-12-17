import { text } from "@clack/prompts";
import { validateGitHubUrl } from "../utils/validation.js";
import { ensureNotCancelled } from "./cancel.js";

export async function promptGitHubUrl(): Promise<string> {
  const url = ensureNotCancelled(
    await text({
      message: "Where will the code be hosted? (optional)",
      placeholder: "https://github.com/raulmoracode/my-project",
      validate(value) {
        if (!value?.trim()) {
          return undefined;
        }
        const result = validateGitHubUrl(value.trim());
        return result.valid ? undefined : result.error;
      },
    }),
  );
  const raw = (url ?? "").trim();
  if (raw.length === 0) {
    return "";
  }
  const trimmed = raw.replace(/\/+$/, "").replace(/\.git$/, "");
  const check = validateGitHubUrl(trimmed);
  if (!check.valid) {
    throw new Error(check.error);
  }
  return trimmed;
}
