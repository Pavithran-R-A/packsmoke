import { describe, it, expect } from "vitest";
import { resolve, join } from "node:path";
import { writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { validateEntries } from "../src/entries.js";
import type { PackageManifest, NormalizedFile } from "../src/types.js";

const FIXTURES = resolve(import.meta.dirname, "fixtures");

function tmpDir(name: string): string {
  const dir = join(FIXTURES, "_tmp_entries_" + name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function cleanup(dir: string): void {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
}

function files(...paths: string[]): NormalizedFile[] {
  return paths.map((path) => ({ path, size: 0 }));
}

describe("entries", () => {
  it("passes when main exists in packed artifact", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0", main: "./dist/index.js" };
    const packed = files("package.json", "dist/index.js");
    const results = validateEntries(manifest, packed, FIXTURES);
    const mainCheck = results.find((r) => r.id === "entry.main.exists");
    expect(mainCheck).toBeDefined();
    expect(mainCheck!.status).toBe("pass");
  });

  it("fails when main is missing from packed artifact", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0", main: "./dist/missing.js" };
    const packed = files("package.json", "dist/index.js");
    const results = validateEntries(manifest, packed, FIXTURES);
    const mainCheck = results.find((r) => r.id === "entry.main.exists");
    expect(mainCheck).toBeDefined();
    expect(mainCheck!.status).toBe("fail");
  });

  it("passes when types exists in packed artifact", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0", types: "./dist/index.d.ts" };
    const packed = files("package.json", "dist/index.d.ts");
    const results = validateEntries(manifest, packed, FIXTURES);
    const typesCheck = results.find((r) => r.id === "entry.types.exists");
    expect(typesCheck).toBeDefined();
    expect(typesCheck!.status).toBe("pass");
  });

  it("fails when types is missing from packed artifact", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0", types: "./dist/missing.d.ts" };
    const packed = files("package.json", "dist/index.js");
    const results = validateEntries(manifest, packed, FIXTURES);
    const typesCheck = results.find((r) => r.id === "entry.types.exists");
    expect(typesCheck).toBeDefined();
    expect(typesCheck!.status).toBe("fail");
  });

  it("supports typings field", () => {
    const manifest: PackageManifest = { name: "test", version: "1.0.0", typings: "./dist/index.d.ts" };
    const packed = files("package.json", "dist/index.d.ts");
    const results = validateEntries(manifest, packed, FIXTURES);
    const typesCheck = results.find((r) => r.id === "entry.types.exists");
    expect(typesCheck).toBeDefined();
    expect(typesCheck!.status).toBe("pass");
  });

  it("warns when source has README but it is not packed", () => {
    const dir = tmpDir("readme-warn");
    try {
      writeFileSync(join(dir, "package.json"), "{}");
      writeFileSync(join(dir, "README.md"), "# Test");
      const manifest: PackageManifest = { name: "test", version: "1.0.0" };
      const packed = files("package.json");
      const results = validateEntries(manifest, packed, dir);
      const readmeCheck = results.find((r) => r.id === "doc.readme.exists");
      expect(readmeCheck).toBeDefined();
      expect(readmeCheck!.status).toBe("warn");
    } finally {
      cleanup(dir);
    }
  });

  it("passes when source has README and it is packed", () => {
    const dir = tmpDir("readme-pass");
    try {
      writeFileSync(join(dir, "package.json"), "{}");
      writeFileSync(join(dir, "README.md"), "# Test");
      const manifest: PackageManifest = { name: "test", version: "1.0.0" };
      const packed = files("package.json", "README.md");
      const results = validateEntries(manifest, packed, dir);
      const readmeCheck = results.find((r) => r.id === "doc.readme.exists");
      expect(readmeCheck).toBeDefined();
      expect(readmeCheck!.status).toBe("pass");
    } finally {
      cleanup(dir);
    }
  });

  it("does not require README when source has none", () => {
    const dir = tmpDir("no-readme");
    try {
      writeFileSync(join(dir, "package.json"), "{}");
      const manifest: PackageManifest = { name: "test", version: "1.0.0" };
      const packed = files("package.json");
      const results = validateEntries(manifest, packed, dir);
      const readmeCheck = results.find((r) => r.id === "doc.readme.exists");
      expect(readmeCheck).toBeUndefined();
    } finally {
      cleanup(dir);
    }
  });

  it("warns when source has LICENSE but it is not packed", () => {
    const dir = tmpDir("license-warn");
    try {
      writeFileSync(join(dir, "package.json"), "{}");
      writeFileSync(join(dir, "LICENSE"), "MIT");
      const manifest: PackageManifest = { name: "test", version: "1.0.0" };
      const packed = files("package.json");
      const results = validateEntries(manifest, packed, dir);
      const licenseCheck = results.find((r) => r.id === "doc.license.exists");
      expect(licenseCheck).toBeDefined();
      expect(licenseCheck!.status).toBe("warn");
    } finally {
      cleanup(dir);
    }
  });
});
