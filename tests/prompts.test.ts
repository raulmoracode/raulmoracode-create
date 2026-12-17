import { describe, expect, it, vi } from "vitest";

const textMock = vi.hoisted(() => vi.fn());
const selectMock = vi.hoisted(() => vi.fn());
const multiselectMock = vi.hoisted(() => vi.fn());

vi.mock("@clack/prompts", () => ({
  text: textMock,
  select: selectMock,
  multiselect: multiselectMock,
  cancel: vi.fn(),
  isCancel: () => false,
}));

import {
  DEFAULT_AUTHOR_NAME,
  DEFAULT_AUTHOR_URL,
  promptAuthor,
} from "../src/prompts/author.js";
import { promptExtras } from "../src/prompts/extras.js";
import { promptLicense } from "../src/prompts/license.js";

describe("promptAuthor", () => {
  it("returns the typed name with the default URL", async () => {
    textMock.mockResolvedValueOnce("Jane Doe");
    await expect(promptAuthor()).resolves.toEqual({
      name: "Jane Doe",
      url: DEFAULT_AUTHOR_URL,
    });
  });

  it("trims the typed name", async () => {
    textMock.mockResolvedValueOnce("  Jane Doe  ");
    await expect(promptAuthor()).resolves.toEqual({
      name: "Jane Doe",
      url: DEFAULT_AUTHOR_URL,
    });
  });

  it("falls back to the default author when the answer is empty", async () => {
    textMock.mockResolvedValueOnce("");
    await expect(promptAuthor()).resolves.toEqual({
      name: DEFAULT_AUTHOR_NAME,
      url: DEFAULT_AUTHOR_URL,
    });
  });

  it("falls back to the default author when the answer is blank", async () => {
    textMock.mockResolvedValueOnce("   ");
    await expect(promptAuthor()).resolves.toEqual({
      name: DEFAULT_AUTHOR_NAME,
      url: DEFAULT_AUTHOR_URL,
    });
  });

  it("falls back to the default author when no answer is given", async () => {
    textMock.mockResolvedValueOnce(undefined as never);
    await expect(promptAuthor()).resolves.toEqual({
      name: DEFAULT_AUTHOR_NAME,
      url: DEFAULT_AUTHOR_URL,
    });
  });
});

describe("promptLicense", () => {
  it("returns the selected license", async () => {
    selectMock.mockResolvedValueOnce("Apache-2.0");
    await expect(promptLicense()).resolves.toBe("Apache-2.0");
  });

  it("rejects a license the CLI does not know", async () => {
    selectMock.mockResolvedValueOnce("bogus");
    await expect(promptLicense()).rejects.toThrow(
      "Licencia desconocida: bogus",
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
