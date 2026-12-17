import { describe, expect, it } from "vitest";
import {
  isLicenseChoice,
  LICENSE_CHOICES,
  type LicenseChoice,
  licenseDisplayName,
  licenseField,
  licenseFileContent,
} from "../src/config/license.js";

const OPTIONS = { holder: "Jane Doe", year: 2030 };

const LICENSE_MARKERS: ReadonlyArray<{
  choice: Exclude<LicenseChoice, "none">;
  markers: string[];
}> = [
  { choice: "MIT", markers: ["MIT License"] },
  { choice: "Apache-2.0", markers: ["Apache License", "Version 2.0"] },
  {
    choice: "BSD-3-Clause",
    markers: ["Redistribution and use in source and binary forms"],
  },
  {
    choice: "GPL-3.0",
    markers: ["GNU GENERAL PUBLIC LICENSE", "Version 3"],
  },
  { choice: "UNLICENSED", markers: ["All rights reserved."] },
];

describe("license choices", () => {
  it("lists the exact supported choices", () => {
    expect(LICENSE_CHOICES).toEqual([
      "MIT",
      "Apache-2.0",
      "BSD-3-Clause",
      "GPL-3.0",
      "UNLICENSED",
      "none",
    ]);
  });

  it("accepts every known choice and rejects unknown values", () => {
    for (const choice of LICENSE_CHOICES) {
      expect(isLicenseChoice(choice)).toBe(true);
    }
    for (const value of ["mit", "ISC", "", "MIT ", null, undefined, 42, {}]) {
      expect(isLicenseChoice(value)).toBe(false);
    }
  });
});

describe("licenseField", () => {
  it("returns null for none", () => {
    expect(licenseField("none")).toBeNull();
  });

  it("returns the license identifier for every other choice", () => {
    expect(licenseField("MIT")).toBe("MIT");
    expect(licenseField("Apache-2.0")).toBe("Apache-2.0");
    expect(licenseField("BSD-3-Clause")).toBe("BSD-3-Clause");
    expect(licenseField("GPL-3.0")).toBe("GPL-3.0");
    expect(licenseField("UNLICENSED")).toBe("UNLICENSED");
  });
});

describe("licenseDisplayName", () => {
  it("maps the special choices to their display names", () => {
    expect(licenseDisplayName("UNLICENSED")).toBe("Proprietary (UNLICENSED)");
    expect(licenseDisplayName("none")).toBe("None");
  });

  it("keeps the identifier for the remaining choices", () => {
    expect(licenseDisplayName("MIT")).toBe("MIT");
    expect(licenseDisplayName("Apache-2.0")).toBe("Apache-2.0");
    expect(licenseDisplayName("BSD-3-Clause")).toBe("BSD-3-Clause");
    expect(licenseDisplayName("GPL-3.0")).toBe("GPL-3.0");
  });
});

describe("licenseFileContent", () => {
  it("returns null for none", () => {
    expect(licenseFileContent("none", OPTIONS)).toBeNull();
  });

  it("renders a clean LF-only file with the family marker for every license", () => {
    for (const { choice, markers } of LICENSE_MARKERS) {
      const content = licenseFileContent(choice, OPTIONS);
      expect(content).not.toBeNull();
      if (content === null) {
        throw new Error(`expected content for ${choice}`);
      }
      expect(content.endsWith("\n")).toBe(true);
      expect(content.endsWith("\n\n")).toBe(false);
      expect(content).not.toContain("\r\n");
      expect(content).toContain("Copyright (c) 2030 Jane Doe");
      expect(content).toContain("Jane Doe");
      for (const marker of markers) {
        expect(content).toContain(marker);
      }
    }
  });

  it("produces distinct license texts", () => {
    const contents = LICENSE_MARKERS.map(({ choice }) =>
      licenseFileContent(choice, OPTIONS),
    );
    expect(new Set(contents).size).toBe(LICENSE_MARKERS.length);
  });

  it("includes the GPL warranty sections and fills the GPL header", () => {
    const content = licenseFileContent("GPL-3.0", OPTIONS);
    expect(content).not.toBeNull();
    if (content === null) {
      throw new Error("expected GPL content");
    }
    expect(content.startsWith("Copyright (c) 2030 Jane Doe\n")).toBe(true);
    expect(content).not.toContain("[yyyy]");
    expect(content).toContain(
      "THERE IS NO WARRANTY FOR THE PROGRAM, TO THE EXTENT PERMITTED BY",
    );
    expect(content).toContain(
      "IN NO EVENT UNLESS REQUIRED BY APPLICABLE LAW OR AGREED TO IN WRITING",
    );
  });
});
