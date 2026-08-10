import { describe, it, expect } from "vitest";
import { resolve, join } from "node:path";
import { writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { validateBins, getBinNames } from "../src/bins.js";
import type { PackageManifest, NormalizedFile } from "../src/types.js";

const FIXTURES = resolve(import.meta.dirname, "fixtures");

function tmpDir(name: string): string {
  const dir = join(FIXTURES, "_tmp_bins_" + name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function cleanup(dir: string): void {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
}

function files(...paths: string[]): NormalizedFile[] {
  return paths.map((path) => ({ path, size: 0 }));
}

describe("bins", () => {
  it("passes when object-form bin exists with valid shebang", () => {
    const dir = tmpDir("obj-bin-pass");
    try {
      const cliPath = join(dir, "dist", "cli.js");
      mkdirSync(join(dir, "dist"), { recursive: true });
      writeFileSync(cliPath, "#!/usr/bin/env node\nconsole.log('hi');");
      const manifest: PackageManifest = {
        name: "test-pkg",
        version: "1.0.0",
        bin: { cli: "./dist/cli.js" },
      };
      const packed = files("package.json", "dist/cli.js");
      const results = validateBins(manifest, packed, dir);
      const existsCheck = results.find((r) => r.id === "bin.cli.exists");
      const shebangCheck = results.find((r) => r.id === "bin.cli.shebang");
      expect(existsCheck!.status).toBe("pass");
      expect(shebangCheck!.status).toBe("pass");
    } finally {
      cleanup(dir);
    }
  });

  it("fails when bin target is missing from packed artifact", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      bin: { cli: "./dist/cli.js" },
    };
    const packed = files("package.json");
    const results = validateBins(manifest, packed, FIXTURES);
    const existsCheck = results.find((r) => r.id === "bin.cli.exists");
    expect(existsCheck!.status).toBe("fail");
  });

  it("fails when bin has no Node shebang", () => {
    const dir = tmpDir("no-shebang");
    try {
      const cliPath = join(dir, "dist", "cli.js");
      mkdirSync(join(dir, "dist"), { recursive: true });
      writeFileSync(cliPath, "console.log('hi');");
      const manifest: PackageManifest = {
        name: "test-pkg",
        version: "1.0.0",
        bin: { cli: "./dist/cli.js" },
      };
      const packed = files("package.json", "dist/cli.js");
      const results = validateBins(manifest, packed, dir);
      const shebangCheck = results.find((r) => r.id === "bin.cli.shebang");
      expect(shebangCheck!.status).toBe("fail");
    } finally {
      cleanup(dir);
    }
  });

  it("handles string-form bin", () => {
    const manifest: PackageManifest = {
      name: "my-cli",
      version: "1.0.0",
      bin: "./dist/cli.js",
    };
    const bins = getBinNames(manifest);
    expect(bins).toEqual(["my-cli"]);
  });

  it("handles scoped package string-form bin", () => {
    const manifest: PackageManifest = {
      name: "@scope/my-cli",
      version: "1.0.0",
      bin: "./dist/cli.js",
    };
    const bins = getBinNames(manifest);
    expect(bins).toEqual(["my-cli"]);
  });

  it("handles object-form bin", () => {
    const manifest: PackageManifest = {
      name: "test-pkg",
      version: "1.0.0",
      bin: { cli: "./dist/cli.js", helper: "./dist/helper.js" },
    };
    const bins = getBinNames(manifest);
    expect(bins).toContain("cli");
    expect(bins).toContain("helper");
  });

  it("returns empty when no bin", () => {
    const manifest: PackageManifest = { name: "test-pkg", version: "1.0.0" };
    const bins = getBinNames(manifest);
    expect(bins).toEqual([]);
  });
});
