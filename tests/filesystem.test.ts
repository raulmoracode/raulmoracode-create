import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  readTextFileIfExists,
  writeTextFile,
} from "../src/utils/filesystem.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "raulmoracode-filesystem-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe("readTextFileIfExists", () => {
  it("returns null when the file does not exist", async () => {
    const dir = await makeTempDir();
    await expect(readTextFileIfExists(join(dir, "missing.txt"))).resolves.toBe(
      null,
    );
  });

  it("returns the contents when the file exists", async () => {
    const dir = await makeTempDir();
    const file = join(dir, "present.txt");
    await writeTextFile(file, "hello\n");
    await expect(readTextFileIfExists(file)).resolves.toBe("hello\n");
  });

  it("rethrows errors other than ENOENT", async () => {
    const dir = await makeTempDir();
    await expect(readTextFileIfExists(dir)).rejects.toThrow();
  });
});
