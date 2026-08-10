import { describe, it, expect, afterEach } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { loadManifest } from "../src/manifest.js";
import { runNpmPack, buildTarballInfo } from "../src/pack.js";
import { validateEntries } from "../src/entries.js";
import { validateBins } from "../src/bins.js";
import { validateDependencies } from "../src/dependencies.js";
import { validateSensitiveFiles } from "../src/sensitive.js";
import { installTarball, validateInstall } from "../src/install.js";
import { cleanupAll } from "../src/temp.js";

const FIXTURES = resolve(import.meta.dirname, "fixtures");
const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  cleanupAll();
});

afterAll(() => {
  for (const dir of tempDirs) {
    if (existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("integration: good-cli fixture", () => {
  it("full pipeline: pack, inspect, install, verify", () => {
    const targetDir = join(FIXTURES, "good-cli");
    const packDest = makeTempDir("pack-good-");

    // 1. Load manifest
    const manifestResult = loadManifest(targetDir);
    expect(manifestResult.manifest).not.toBeNull();
    const manifest = manifestResult.manifest!;

    // 2. Pack
    const packResult = runNpmPack(targetDir, packDest);
    expect(packResult.filename).toBeTruthy();
    expect(packResult.entryCount).toBeGreaterThan(0);

    // 3. Build tarball info
    const tarballInfo = buildTarballInfo(packResult);
    expect(tarballInfo.fileCount).toBeGreaterThan(0);

    // 4. Check entry points
    const entryChecks = validateEntries(manifest, tarballInfo.files, targetDir);
    const mainCheck = entryChecks.find((r) => r.id === "entry.main.exists");
    expect(mainCheck).toBeDefined();
    expect(mainCheck!.status).toBe("pass");

    // 5. Check bins
    const binChecks = validateBins(manifest, tarballInfo.files, targetDir);
    const binExists = binChecks.find((r) => r.id === "bin.good-cli.exists");
    expect(binExists).toBeDefined();
    expect(binExists!.status).toBe("pass");
    const binShebang = binChecks.find((r) => r.id === "bin.good-cli.shebang");
    expect(binShebang).toBeDefined();
    expect(binShebang!.status).toBe("pass");

    // 6. Check dependencies
    const depChecks = validateDependencies(manifest);
    expect(depChecks).toHaveLength(0);

    // 7. Check sensitive files
    const sensitiveChecks = validateSensitiveFiles(tarballInfo.files);
    expect(sensitiveChecks.every((r) => r.status === "pass")).toBe(true);

    // 8. Install into clean consumer
    const consumerDir = makeTempDir("consumer-good-");
    const tarballPath = join(packDest, packResult.filename);
    const installResult = installTarball(tarballPath, consumerDir, manifest, tarballInfo.files);
    expect(installResult.packageDir).toBeTruthy();
    expect(installResult.packageJson.name).toBe(manifest.name);
    expect(installResult.packageJson.version).toBe(manifest.version);

    // 9. Verify bin shims
    for (const shimPath of installResult.binShims) {
      expect(existsSync(shimPath)).toBe(true);
    }
  });
});

describe("integration: missing-bin fixture", () => {
  it("detects missing bin target", () => {
    const targetDir = join(FIXTURES, "missing-bin");
    const packDest = makeTempDir("pack-missing-bin-");

    const manifestResult = loadManifest(targetDir);
    const manifest = manifestResult.manifest!;

    const packResult = runNpmPack(targetDir, packDest);
    const tarballInfo = buildTarballInfo(packResult);

    const binChecks = validateBins(manifest, tarballInfo.files, targetDir);
    const binExists = binChecks.find((r) => r.id === "bin.missing-bin.exists");
    expect(binExists).toBeDefined();
    expect(binExists!.status).toBe("fail");
  });
});

describe("integration: self-file-dependency fixture", () => {
  it("detects self-referencing file: dependency", () => {
    const targetDir = join(FIXTURES, "self-file-dependency");
    const manifestResult = loadManifest(targetDir);
    const manifest = manifestResult.manifest!;

    const depChecks = validateDependencies(manifest);
    const selfFile = depChecks.find((r) => r.id.includes("self-file"));
    expect(selfFile).toBeDefined();
    expect(selfFile!.status).toBe("fail");
    expect(selfFile!.message).toContain("self-referencing");
  });
});

describe("integration: file-dependency fixture", () => {
  it("detects file: dependency", () => {
    const targetDir = join(FIXTURES, "file-dependency");
    const manifestResult = loadManifest(targetDir);
    const manifest = manifestResult.manifest!;

    const depChecks = validateDependencies(manifest);
    const fileDep = depChecks.find((r) => r.id.includes("file") && !r.id.includes("self"));
    expect(fileDep).toBeDefined();
    expect(fileDep!.status).toBe("fail");
  });
});

describe("integration: sensitive-file fixture", () => {
  it("detects secret.pem in packed files", () => {
    const targetDir = join(FIXTURES, "sensitive-file");
    const packDest = makeTempDir("pack-sensitive-");

    const packResult = runNpmPack(targetDir, packDest);
    const tarballInfo = buildTarballInfo(packResult);

    const sensitiveChecks = validateSensitiveFiles(tarballInfo.files);
    const pemCheck = sensitiveChecks.find((r) => r.status === "fail");
    expect(pemCheck).toBeDefined();
  });
});

describe("integration: missing-entry fixture", () => {
  it("detects missing main entry", () => {
    const targetDir = join(FIXTURES, "missing-entry");
    const packDest = makeTempDir("pack-missing-entry-");

    const manifestResult = loadManifest(targetDir);
    const manifest = manifestResult.manifest!;

    const packResult = runNpmPack(targetDir, packDest);
    const tarballInfo = buildTarballInfo(packResult);

    const entryChecks = validateEntries(manifest, tarballInfo.files, targetDir);
    const mainCheck = entryChecks.find((r) => r.id === "entry.main.exists");
    expect(mainCheck).toBeDefined();
    expect(mainCheck!.status).toBe("fail");
  });
});

describe("integration: missing-types fixture", () => {
  it("detects missing types entry", () => {
    const targetDir = join(FIXTURES, "missing-types");
    const packDest = makeTempDir("pack-missing-types-");

    const manifestResult = loadManifest(targetDir);
    const manifest = manifestResult.manifest!;

    const packResult = runNpmPack(targetDir, packDest);
    const tarballInfo = buildTarballInfo(packResult);

    const entryChecks = validateEntries(manifest, tarballInfo.files, targetDir);
    const typesCheck = entryChecks.find((r) => r.id === "entry.types.exists");
    expect(typesCheck).toBeDefined();
    expect(typesCheck!.status).toBe("fail");
  });
});

describe("integration: no-identity fixture", () => {
  it("fails manifest load", () => {
    const targetDir = join(FIXTURES, "no-identity");
    const manifestResult = loadManifest(targetDir);
    expect(manifestResult.manifest).toBeNull();
    expect(manifestResult.error).toBeDefined();
  });
});

describe("integration: bin shim verification on Windows", () => {
  it("verifies .cmd shim exists after installation", () => {
    const targetDir = join(FIXTURES, "good-cli");
    const packDest = makeTempDir("pack-shim-");
    const consumerDir = makeTempDir("consumer-shim-");

    const manifestResult = loadManifest(targetDir);
    const manifest = manifestResult.manifest!;

    const packResult = runNpmPack(targetDir, packDest);
    const tarballInfo = buildTarballInfo(packResult);
    const tarballPath = join(packDest, packResult.filename);

    const installResult = installTarball(tarballPath, consumerDir, manifest, tarballInfo.files);

    const installChecks = validateInstall(manifest, installResult, false);
    const binCheck = installChecks.find((r) => r.id === "install.bin.good-cli");

    if (process.platform === "win32") {
      expect(binCheck).toBeDefined();
      expect(binCheck!.status).toBe("pass");
      expect(binCheck!.message).toContain(".cmd");
      // Physically verify the .cmd file exists
      const shimPath = join(consumerDir, "node_modules", ".bin", "good-cli.cmd");
      expect(existsSync(shimPath)).toBe(true);
    } else {
      expect(binCheck).toBeDefined();
      expect(binCheck!.status).toBe("pass");
    }
  });
});
