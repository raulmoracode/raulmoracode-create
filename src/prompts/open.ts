import { confirm } from "@clack/prompts";
import { ensureNotCancelled } from "./cancel.js";

export async function promptOpenInVscode(): Promise<boolean> {
  const answer = ensureNotCancelled(
    await confirm({
      message: "Open the project in VS Code?",
      active: "Yes",
      inactive: "No",
      initialValue: true,
    }),
  );
  return Boolean(answer);
}

export async function promptOpenInOpencode(): Promise<boolean> {
  const answer = ensureNotCancelled(
    await confirm({
      message: "Open the project in OpenCode?",
      active: "Yes",
      inactive: "No",
      initialValue: true,
    }),
  );
  return Boolean(answer);
}
