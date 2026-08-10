import { describe, it, expect } from "vitest";
import { resolve, join } from "node:path";
import { writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { loadManifest } from "../src/manifest.js";

const FIXTURES = resolve(import.meta.dirname, "fixtures");

function tmpDir(name: string): string {
  const dir = join(FIXTURES, "_tmp_manifest_" + name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function cleanup(dir: string): void {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
}

describe("manifest", () => {
  it("loads a valid manifest", () => {
    const dir = tmpDir("valid");
    try {
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({ name: "test-pkg", version: "1.0.0" }),
      );
      const result = loadManifest(dir);
      expect(result.manifest).not.toBeNull();
      expect(result.manifest!.name).toBe("test-pkg");
      expect(result.manifest!.version).toBe("1.0.0");
      expect(result.error).toBeUndefined();
    } finally {
      cleanup(dir);
    }
  });

  it("fails when package.json is missing", () => {
    const dir = tmpDir("missing");
    try {
      const result = loadManifest(dir);
      expect(result.manifest).toBeNull();
      expect(result.error).toContain("not found");
    } finally {
      cleanup(dir);
    }
  });

  it("fails when package.json is malformed JSON", () => {
    const dir = tmpDir("malformed");
    try {
      writeFileSync(join(dir, "package.json"), "{ invalid json }");
      const result = loadManifest(dir);
      expect(result.manifest).toBeNull();
      expect(result.error).toContain("malformed");
    } finally {
      cleanup(dir);
    }
  });

  it("fails when name is missing", () => {
    const dir = tmpDir("no-name");
    try {
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({ version: "1.0.0" }),
      );
      const result = loadManifest(dir);
      expect(result.manifest).toBeNull();
      expect(result.error).toContain("name");
    } finally {
      cleanup(dir);
    }
  });

  it("fails when version is missing", () => {
    const dir = tmpDir("no-version");
    try {
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({ name: "test-pkg" }),
      );
      const result = loadManifest(dir);
      expect(result.manifest).toBeNull();
      expect(result.error).toContain("version");
    } finally {
      cleanup(dir);
    }
  });

  it("loads manifest with all fields from good-cli fixture", () => {
    const result = loadManifest(join(FIXTURES, "good-cli"));
    expect(result.manifest).not.toBeNull();
    expect(result.manifest!.name).toBe("@packsmoke-fixtures/good-cli");
    expect(result.manifest!.version).toBe("1.0.0");
    expect(result.manifest!.bin).toBeDefined();
  });
});
