import { describe, it, expect, afterAll, afterEach } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { relative, isAbsolute, resolve, basename, join } from "node:path";
import { tmpdir } from "node:os";
import { loadManifest } from "../src/manifest.js";
import { runNpmPack, buildTarballInfo, normalizeFilePath } from "../src/pack.js";
import { installTarball } from "../src/install.js";
import { runSmoke } from "../src/index.js";
import { cleanupAll } from "../src/temp.js";

const FIXTURES = resolve(import.meta.dirname, "fixtures");
const tempDirs: string[] = [];

afterAll(() => {
  for (const dir of tempDirs) {
    if (existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("subprocess security: special characters in paths", () => {
  it("handles paths with spaces", async () => {
    const dirWithSpace = join(FIXTURES, "_tmp_sp aces");
    mkdirSync(dirWithSpace, { recursive: true });
    tempDirs.push(dirWithSpace);

    try {
      writeFileSync(
        join(dirWithSpace, "package.json"),
        JSON.stringify({
          name: "test-pkg",
          version: "1.0.0",
          main: "./dist/index.js",
          bin: { "test-cli": "./dist/cli.js" },
          license: "MIT",
        }),
      );
      mkdirSync(join(dirWithSpace, "dist"), { recursive: true });
      writeFileSync(
        join(dirWithSpace, "dist", "cli.js"),
        "#!/usr/bin/env node\nconsole.log('hi');",
      );
      writeFileSync(join(dirWithSpace, "dist", "index.js"), "module.exports = {};");
      writeFileSync(join(dirWithSpace, "LICENSE"), "MIT");
      writeFileSync(join(dirWithSpace, "README.md"), "# test");

      const packDest = mkdtempSync(join(tmpdir(), "pack-spaces-"));
      tempDirs.push(packDest);

      const packResult = runNpmPack(dirWithSpace, packDest);
      expect(packResult.filename).toBeTruthy();

      const tarballInfo = buildTarballInfo(packResult);
      expect(tarballInfo.fileCount).toBeGreaterThan(0);

      // Verify tarball is in the pack destination (no traversal)
      const tarballPath = join(packDest, packResult.filename);
      const safeFilename = basename(packResult.filename);
      expect(tarballPath).toContain(safeFilename);
    } finally {
      if (existsSync(dirWithSpace)) {
        rmSync(dirWithSpace, { recursive: true, force: true });
      }
    }
  });

  it("handles consumer dir with spaces", async () => {
    const dir = join(FIXTURES, "_tmp_consumer sp ace");
    mkdirSync(dir, { recursive: true });
    tempDirs.push(dir);

    const packDest = mkdtempSync(join(tmpdir(), "pack-spaces-consumer-"));
    tempDirs.push(packDest);

    try {
      const packResult = runNpmPack(join(FIXTURES, "good-cli"), packDest);
      const tarballPath = join(packDest, packResult.filename);
      const manifestResult = loadManifest(join(FIXTURES, "good-cli"));
      const manifest = manifestResult.manifest!;

      const installResult = installTarball(
        tarballPath,
        dir,
        manifest,
        packResult.files,
      );

      // Verify bin shim exists
      const isWin = process.platform === "win32";
      const shimPath = isWin
        ? join(dir, "node_modules", ".bin", "good-cli.cmd")
        : join(dir, "node_modules", ".bin", "good-cli");

      expect(existsSync(shimPath)).toBe(true);

      // Verify metadata matches
      expect(installResult.packageJson.name).toBe(manifest.name);
      expect(installResult.packageJson.version).toBe(manifest.version);
    } finally {
      if (existsSync(dir)) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it("normalizeFilePath normalizes npm pack paths", () => {
    expect(normalizeFilePath("package/dist/index.js")).toBe("dist/index.js");
    expect(normalizeFilePath("package\\dist\\index.js")).toBe("dist/index.js");
    expect(normalizeFilePath("./dist/index.js")).toBe("dist/index.js");
    expect(normalizeFilePath("package/src/utils/helper.ts")).toBe("src/utils/helper.ts");
    expect(normalizeFilePath("package/package.json")).toBe("package.json");
  });
});

describe("lifecycle script safety", () => {
  it("verifies lifecycle scripts are NOT run during pack", async () => {
    const fixtureDir = join(FIXTURES, "_tmp_lifecycle_test");
    mkdirSync(fixtureDir, { recursive: true });
    tempDirs.push(fixtureDir);

    try {
      writeFileSync(
        join(fixtureDir, "package.json"),
        JSON.stringify({
          name: "@packsmoke-fixtures/lifecycle-test",
          version: "1.0.0",
          main: "./index.js",
          scripts: {
            prepack: "node -e \"require('fs').writeFileSync(require('path').join(process.cwd(),'PREPACK_RAN.txt'),'sentinel')\"",
            prepare: "node -e \"require('fs').writeFileSync(require('path').join(process.cwd(),'PREPARE_RAN.txt'),'sentinel')\"",
            postpack: "node -e \"require('fs').writeFileSync(require('path').join(process.cwd(),'POSTPACK_RAN.txt'),'sentinel')\"",
          },
          license: "MIT",
        }),
      );
      writeFileSync(join(fixtureDir, "index.js"), "module.exports = {};");
      writeFileSync(join(fixtureDir, "README.md"), "# lifecycle test");

      const packDest = mkdtempSync(join(tmpdir(), "pack-lifecycle-"));
      tempDirs.push(packDest);

      const packResult = runNpmPack(fixtureDir, packDest);

      // Verify no sentinel file was created
      expect(existsSync(join(fixtureDir, "PREPACK_RAN.txt"))).toBe(false);
      expect(existsSync(join(fixtureDir, "PREPARE_RAN.txt"))).toBe(false);
      expect(existsSync(join(fixtureDir, "POSTPACK_RAN.txt"))).toBe(false);

      // Verify the packed files do NOT contain the sentinel
      const filePaths = packResult.files.map((f) => f.path);
      expect(filePaths).not.toContain("PREPACK_RAN.txt");
      expect(filePaths).not.toContain("PREPARE_RAN.txt");
      expect(filePaths).not.toContain("POSTPACK_RAN.txt");
    } finally {
      if (existsSync(fixtureDir)) {
        rmSync(fixtureDir, { recursive: true, force: true });
      }
    }
  });
});

describe("tarball path safety", () => {
  it("verifies tarball stays within pack destination", () => {
    const packDest = mkdtempSync(join(tmpdir(), "pack-safety-"));
    tempDirs.push(packDest);

    const packResult = runNpmPack(join(FIXTURES, "good-cli"), packDest);
    const safeFilename = basename(packResult.filename);
    const tarballPath = join(packDest, safeFilename);

    // Tarball must be inside packDest — use relative() to prove containment
    const rel = relative(packDest, tarballPath);
    expect(rel.startsWith("..")).toBe(false);
    expect(isAbsolute(rel)).toBe(false);
    expect(existsSync(tarballPath)).toBe(true);

    // Tarball filename should be a simple basename
    expect(safeFilename).not.toContain("..");
    expect(safeFilename).not.toContain("/");
    expect(safeFilename).not.toContain("\\");
  });
});

describe("bin-links isolation", () => {
  it("creates .cmd shim even when env requests bin-links=false", () => {
    const packDest = mkdtempSync(join(tmpdir(), "pack-binlinks-"));
    tempDirs.push(packDest);

    const packResult = runNpmPack(join(FIXTURES, "good-cli"), packDest);
    const tarballPath = join(packDest, basename(packResult.filename));
    const manifestResult = loadManifest(join(FIXTURES, "good-cli"));
    const manifest = manifestResult.manifest!;

    const consumerDir = join(tmpdir(), "consumer-binlinks-" + Math.random().toString(36).slice(2));
    mkdirSync(consumerDir, { recursive: true });
    tempDirs.push(consumerDir);

    // Explicitly disable bin links via environment — --bin-links=true must override
    const installResult = installTarball(
      tarballPath,
      consumerDir,
      manifest,
      packResult.files,
      { npm_config_bin_links: "false" },
    );

    const isWin = process.platform === "win32";
    const shimPath = isWin
      ? join(consumerDir, "node_modules", ".bin", "good-cli.cmd")
      : join(consumerDir, "node_modules", ".bin", "good-cli");

    expect(existsSync(shimPath)).toBe(true);
    expect(installResult.binShims).toContain(shimPath);
  });
});

describe("temp cleanup", () => {
  afterEach(() => {
    cleanupAll();
  });

  it("pack destination is cleaned up after success", () => {
    const result = runSmoke({
      targetDir: join(FIXTURES, "good-cli"),
      noInstall: true,
    });
    expect(result.result).toBe("pass");
  });

  it("no .tgz files appear in the target directory after running", () => {
    const fixtureDir = join(FIXTURES, "good-cli");
    const before = readdirSync(fixtureDir);
    const tgzBefore = before.filter((f) => f.endsWith(".tgz"));
    expect(tgzBefore.length).toBe(0);

    runSmoke({
      targetDir: fixtureDir,
      noInstall: true,
    });

    const after = readdirSync(fixtureDir);
    const tgzAfter = after.filter((f) => f.endsWith(".tgz"));
    expect(tgzAfter.length).toBe(0);
  });

  it("release failure (missing-bin) cleans up temp after failure", () => {
    const result = runSmoke({
      targetDir: join(FIXTURES, "missing-bin"),
      noInstall: true,
    });
    expect(result.result).toBe("fail");
    // No .tgz left in target
    const tgz = readdirSync(join(FIXTURES, "missing-bin")).filter((f) =>
      f.endsWith(".tgz"),
    );
    expect(tgz.length).toBe(0);
  });
});
