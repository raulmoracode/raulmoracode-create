import { beforeEach, describe, expect, it, vi } from "vitest";

const textMock = vi.hoisted(() => vi.fn());
const selectMock = vi.hoisted(() => vi.fn());
const multiselectMock = vi.hoisted(() => vi.fn());
const confirmMock = vi.hoisted(() => vi.fn());

vi.mock("@clack/prompts", () => ({
  text: textMock,
  select: selectMock,
  multiselect: multiselectMock,
  confirm: confirmMock,
  cancel: vi.fn(),
  isCancel: () => false,
}));

import { promptBaseDocs } from "../src/prompts/base-docs.js";
import { promptExtras } from "../src/prompts/extras.js";
import { promptFramework } from "../src/prompts/framework.js";
import { promptGitHubUrl } from "../src/prompts/github.js";
import {
  LICENSE_OPTIONS,
  promptLicense,
  promptLicenseHolder,
} from "../src/prompts/license.js";
import {
  promptOpenInOpencode,
  promptOpenInVscode,
} from "../src/prompts/open.js";
import { promptProjectName } from "../src/prompts/project.js";

beforeEach(() => {
  textMock.mockReset();
  selectMock.mockReset();
  multiselectMock.mockReset();
  confirmMock.mockReset();
});

describe("promptFramework", () => {
  it("asks in English with React + Vite and Next.js options", async () => {
    selectMock.mockResolvedValueOnce("next");
    await expect(promptFramework()).resolves.toBe("next");
    const config = selectMock.mock.calls[0]?.[0] as {
      message: string;
      initialValue: string;
      options: Array<{ value: string; label: string; hint: string }>;
    };
    expect(config.message).toBe("Which framework do you want to use?");
    expect(config.initialValue).toBe("vite");
    expect(config.options).toEqual([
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
    ]);
  });

  it("rejects an unknown framework", async () => {
    selectMock.mockResolvedValueOnce("svelte");
    await expect(promptFramework()).rejects.toThrow(
      "Unknown framework: svelte",
    );
  });
});

describe("promptProjectName", () => {
  it("returns the trimmed name and validates in English", async () => {
    textMock.mockResolvedValueOnce("  my-project  ");
    await expect(promptProjectName()).resolves.toBe("my-project");
    const config = textMock.mock.calls[0]?.[0] as {
      message: string;
      validate: (value: string) => string | undefined;
    };
    expect(config.message).toBe("What is the project name?");
    expect(config.validate("")).toBe("The project name cannot be empty.");
    expect(config.validate("Bad Name")).toContain("lowercase letters");
    expect(config.validate("good-name")).toBeUndefined();
  });
});

describe("promptGitHubUrl", () => {
  it("accepts an empty answer as no repository", async () => {
    textMock.mockResolvedValueOnce("");
    await expect(promptGitHubUrl()).resolves.toBe("");
    textMock.mockResolvedValueOnce("   ");
    await expect(promptGitHubUrl()).resolves.toBe("");
  });

  it("normalizes a github URL and validates it when provided", async () => {
    textMock.mockResolvedValueOnce(
      " https://github.com/raulmoracode/my-project.git ",
    );
    await expect(promptGitHubUrl()).resolves.toBe(
      "https://github.com/raulmoracode/my-project",
    );
    const config = textMock.mock.calls[0]?.[0] as {
      message: string;
      validate: (value: string) => string | undefined;
    };
    expect(config.message).toBe("Where will the code be hosted? (optional)");
    expect(config.validate("")).toBeUndefined();
    expect(config.validate("not-a-url")).toBe("The provided URL is not valid.");
    expect(
      config.validate("https://github.com/raulmoracode/my-project"),
    ).toBeUndefined();
  });
});

describe("promptLicense", () => {
  it("lists the six English choices with MIT as default", async () => {
    selectMock.mockResolvedValueOnce("Apache-2.0");
    await expect(promptLicense()).resolves.toBe("Apache-2.0");
    expect(LICENSE_OPTIONS).toEqual([
      { value: "MIT", label: "MIT", hint: "Permissive, most common" },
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
      { value: "GPL-3.0", label: "GPL-3.0", hint: "Strong copyleft" },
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
    ]);
    const config = selectMock.mock.calls[0]?.[0] as {
      message: string;
      initialValue: string;
    };
    expect(config.message).toBe("Which license do you want for the project?");
    expect(config.initialValue).toBe("MIT");
  });

  it("rejects a license the CLI does not know", async () => {
    selectMock.mockResolvedValueOnce("bogus");
    await expect(promptLicense()).rejects.toThrow("Unknown license: bogus");
  });
});

describe("promptLicenseHolder", () => {
  it("asks in English with no default value and requires a non-blank name", async () => {
    textMock.mockResolvedValueOnce("  Jane Doe  ");
    await expect(promptLicenseHolder()).resolves.toBe("Jane Doe");
    const config = textMock.mock.calls[0]?.[0] as {
      message: string;
      placeholder: string;
      initialValue?: string;
      validate: (value: string | undefined) => string | undefined;
    };
    expect(config.message).toBe("Which name should appear in the license?");
    expect(config.placeholder).toBe("Your name");
    expect(config.initialValue).toBeUndefined();
    expect(config.validate("")).toBe("The license holder cannot be empty.");
    expect(config.validate("   ")).toBe("The license holder cannot be empty.");
    expect(config.validate("Jane Doe")).toBeUndefined();
  });

  it("rejects a blank answer after the prompt", async () => {
    textMock.mockResolvedValueOnce("   ");
    await expect(promptLicenseHolder()).rejects.toThrow(
      "The license holder cannot be empty.",
    );
  });
});

describe("promptExtras", () => {
  it("offers shadcn, registry and theme with nothing preselected", async () => {
    multiselectMock.mockResolvedValueOnce([]);
    await expect(promptExtras()).resolves.toEqual({
      selection: { shadcn: false, registry: false, theme: false },
      notes: [],
    });
    const options = multiselectMock.mock.calls.at(-1)?.[0] as {
      message: string;
      initialValues: string[];
      options: Array<{ value: string }>;
    };
    expect(options.message).toBe(
      "Which extras do you want to include? (space to toggle)",
    );
    expect(options.initialValues).toEqual([]);
    expect(options.options.map((option) => option.value)).toEqual([
      "shadcn",
      "registry",
      "theme",
    ]);
  });

  it("cascades theme -> registry -> shadcn and reports English notes", async () => {
    multiselectMock.mockResolvedValueOnce(["theme"]);
    await expect(promptExtras()).resolves.toEqual({
      selection: { shadcn: true, registry: true, theme: true },
      notes: [
        "The theme requires the registry: it will be included.",
        "The registry requires shadcn: it will be included.",
      ],
    });
  });

  it("cascades a selected registry to shadcn only", async () => {
    multiselectMock.mockResolvedValueOnce(["registry"]);
    await expect(promptExtras()).resolves.toEqual({
      selection: { shadcn: true, registry: true, theme: false },
      notes: ["The registry requires shadcn: it will be included."],
    });
  });
});

describe("open prompts", () => {
  it("asks both confirmations in English with Yes as default", async () => {
    confirmMock.mockResolvedValueOnce(true);
    await expect(promptOpenInVscode()).resolves.toBe(true);
    expect(confirmMock.mock.calls[0]?.[0]).toEqual({
      message: "Open the project in VS Code?",
      active: "Yes",
      inactive: "No",
      initialValue: true,
    });
    confirmMock.mockResolvedValueOnce(false);
    await expect(promptOpenInOpencode()).resolves.toBe(false);
    expect(confirmMock.mock.calls[1]?.[0]).toEqual({
      message: "Open the project in OpenCode?",
      active: "Yes",
      inactive: "No",
      initialValue: true,
    });
  });
});

describe("promptBaseDocs", () => {
  it("offers the five optional files with all preselected", async () => {
    multiselectMock.mockResolvedValueOnce([
      "codeOfConduct",
      "contributing",
      "security",
      "architecture",
      "editorconfig",
    ]);
    await expect(promptBaseDocs()).resolves.toEqual({
      codeOfConduct: true,
      contributing: true,
      security: true,
      architecture: true,
      editorconfig: true,
    });
    const options = multiselectMock.mock.calls.at(-1)?.[0] as {
      message: string;
      initialValues: string[];
      options: Array<{ value: string; label: string }>;
    };
    expect(options.message).toBe(
      "Which base files do you want to include? (space to toggle)",
    );
    expect(options.initialValues).toEqual([
      "codeOfConduct",
      "contributing",
      "security",
      "architecture",
      "editorconfig",
    ]);
    expect(options.options.map((option) => option.value)).toEqual([
      "codeOfConduct",
      "contributing",
      "security",
      "architecture",
      "editorconfig",
    ]);
  });

  it("maps deselected files to false and allows selecting none", async () => {
    multiselectMock.mockResolvedValueOnce(["contributing", "editorconfig"]);
    await expect(promptBaseDocs()).resolves.toEqual({
      codeOfConduct: false,
      contributing: true,
      security: false,
      architecture: false,
      editorconfig: true,
    });
    multiselectMock.mockResolvedValueOnce([]);
    await expect(promptBaseDocs()).resolves.toEqual({
      codeOfConduct: false,
      contributing: false,
      security: false,
      architecture: false,
      editorconfig: false,
    });
  });
});
