import { describe, it, expect, afterEach, vi } from "vitest";
import { existsSync, mkdirSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { runSmoke } from "../src/index.js";
import { cleanupAll } from "../src/temp.js";

const FIXTURES = resolve(import.meta.dirname, "fixtures");

afterEach(() => {
  cleanupAll();
  vi.restoreAllMocks();
});

describe("failure-path cleanup: manifest load failure", () => {
  it("cleans up when manifest load fails before pack", () => {
    const fixtureDir = join(FIXTURES, "_tmp_pack_fail_cleanup");
    mkdirSync(fixtureDir, { recursive: true });

    try {
      writeFileSync(
        join(fixtureDir, "package.json"),
        JSON.stringify({ description: "invalid package" }),
      );

      const result = runSmoke({
        targetDir: fixtureDir,
        noInstall: true,
      });

      expect(result.result).toBe("fail");
      expect(result.configError).toBe(true);

      const tgzFiles = readdirSync(fixtureDir).filter((f) => f.endsWith(".tgz"));
      expect(tgzFiles.length).toBe(0);
      expect(existsSync(join(fixtureDir, "node_modules"))).toBe(false);
    } finally {
      if (existsSync(fixtureDir)) {
        rmSync(fixtureDir, { recursive: true, force: true });
      }
    }
  });
});

describe("failure-path cleanup: real npm pack subprocess failure", () => {
  it("cleans up pack temp dir after npm pack fails mid-operation", async () => {
    // Use a valid fixture so manifest loads and pack is attempted
    const fixtureDir = join(FIXTURES, "good-cli");

    // Mock runNpmPack to throw AFTER it would have been called,
    // simulating npm pack failing (e.g. npm error, disk full, etc.)
    vi.spyOn(await import("../src/pack.js"), "runNpmPack").mockImplementation(
      (_targetDir: string, destDir: string) => {
        // Verify packDest was created before we simulate failure
        expect(existsSync(destDir)).toBe(true);
        throw new Error("npm pack failed (exit 1)\nmocked npm error");
      },
    );

    const result = runSmoke({
      targetDir: fixtureDir,
      noInstall: true,
    });

    // pack.create check should report the failure
    const packCheck = result.checks.find((c) => c.id === "pack.create");
    expect(packCheck).toBeDefined();
    expect(packCheck!.status).toBe("fail");
    expect(packCheck!.message).toContain("npm pack failed");

    // Overall result should be fail (not config error — manifest was valid)
    expect(result.result).toBe("fail");
    expect(result.configError).toBeUndefined();

    // Verify: no .tgz left in the fixture directory
    const tgzFiles = readdirSync(fixtureDir).filter((f) => f.endsWith(".tgz"));
    expect(tgzFiles.length).toBe(0);

    // Verify: fixture directory is untouched
    const files = readdirSync(fixtureDir);
    expect(files).toContain("package.json");
    expect(files).toContain("dist");
    expect(files).toContain("LICENSE");
    expect(files).toContain("README.md");
  });
});

describe("failure-path cleanup: npm install failure", () => {
  it("cleans up consumer dir and tarball when install fails", () => {
    const fixtureDir = join(FIXTURES, "_tmp_install_fail_cleanup");
    mkdirSync(fixtureDir, { recursive: true });

    try {
      writeFileSync(
        join(fixtureDir, "package.json"),
        JSON.stringify({
          name: "@packsmoke-fixtures/install-fail",
          version: "1.0.0",
          main: "./index.js",
          dependencies: {
            "@packsmoke-fixtures/nonexistent-pkg-xyz": "1.0.0",
          },
          license: "MIT",
        }),
      );
      writeFileSync(join(fixtureDir, "index.js"), "module.exports = {};");

      const result = runSmoke({
        targetDir: fixtureDir,
      });

      expect(result.result).toBe("fail");

      const installFail = result.checks.find((c) => c.id === "install.fail");
      expect(installFail).toBeDefined();

      const tgzFiles = readdirSync(fixtureDir).filter((f) =>
        f.endsWith(".tgz"),
      );
      expect(tgzFiles.length).toBe(0);
      expect(existsSync(join(fixtureDir, "node_modules"))).toBe(false);

      const files = readdirSync(fixtureDir);
      expect(files).toContain("package.json");
      expect(files).toContain("index.js");
      expect(files.length).toBe(2);
    } finally {
      if (existsSync(fixtureDir)) {
        rmSync(fixtureDir, { recursive: true, force: true });
      }
    }
  });

  it("target fixture is untouched after install failure", () => {
    const fixtureDir = join(FIXTURES, "self-file-dependency");
    const filesBefore = readdirSync(fixtureDir);

    runSmoke({
      targetDir: fixtureDir,
    });

    const filesAfter = readdirSync(fixtureDir);
    expect(filesAfter.sort()).toEqual(filesBefore.sort());

    const tgzAfter = filesAfter.filter((f) => f.endsWith(".tgz"));
    expect(tgzAfter.length).toBe(0);
  });
});
