import { select } from "@clack/prompts";
import { type Framework, isFramework } from "../utils/validation.js";
import { ensureNotCancelled } from "./cancel.js";

export async function promptFramework(): Promise<Framework> {
  const framework = ensureNotCancelled(
    await select({
      message: "Which framework do you want to use?",
      options: [
        {
          value: "vite",
          label: "React + Vite",
          hint: "Vite, React and TypeScript",
        },
        {
          value: "next",
          label: "Next.js",
          hint: "App Router, React and TypeScript",
        },
      ],
      initialValue: "vite",
    }),
  );
  if (!isFramework(framework)) {
    throw new Error(`Unknown framework: ${String(framework)}`);
  }
  return framework;
}
