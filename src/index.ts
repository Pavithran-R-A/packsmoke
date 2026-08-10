import { resolve, basename, relative, isAbsolute } from "node:path";
import type { SmokeResult, CheckResult, SmokeOptions } from "./types.js";
import { loadManifest } from "./manifest.js";
import { runNpmPack, buildTarballInfo } from "./pack.js";
import { validateEntries } from "./entries.js";
import { validateBins } from "./bins.js";
import { validateDependencies } from "./dependencies.js";
import { validateSensitiveFiles } from "./sensitive.js";
import { installTarball, validateInstall } from "./install.js";
import { buildSummary, formatJson, formatPretty } from "./reporter.js";
import { createTempDir, cleanupPath } from "./temp.js";
import { existsSync } from "node:fs";
import { checkNpmVersion } from "./npm.js";

function check(
  id: string,
  category: string,
  status: CheckResult["status"],
  message: string,
): CheckResult {
  return { id, category, status, message };
}

function isContained(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  if (rel === "") {
    return true;
  }
  if (isAbsolute(rel)) {
    return false;
  }
  const firstSegment = rel.split(/[/\\]/)[0];
  return firstSegment !== "..";
}

export function runSmoke(options: SmokeOptions): SmokeResult {
  const targetDir = resolve(options.targetDir);
  const checks: CheckResult[] = [];
  let tarballPath: string | null = null;
  let packDest: string | null = null;
  let consumerDir: string | null = null;

  try {
    // 1. Load manifest
    const manifestResult = loadManifest(targetDir);
    if (!manifestResult.manifest) {
      checks.push(
        check("manifest.load", "MANIFEST", "fail", manifestResult.error!),
      );
      return { ...buildResult(manifestResult.error!, checks), configError: true };
    }
    const manifest = manifestResult.manifest;
    checks.push(
      check(
        "manifest.load",
        "MANIFEST",
        "pass",
        `loaded ${manifest.name}@${manifest.version}`,
      ),
    );

    // 1b. Verify npm version >= 11
    const npmVersion = checkNpmVersion();
    if (!npmVersion.ok) {
      checks.push(
        check(
          "npm.version",
          "ENVIRONMENT",
          "fail",
          npmVersion.error!,
        ),
      );
      return { ...buildResult(manifest, checks), configError: true };
    }

    // 2. Pack
    let packResult;
    try {
      packDest = createTempDir("pack-");
      packResult = runNpmPack(targetDir, packDest);
      
      // Safety: ensure filename doesn't contain path traversal
      const safeFilename = basename(packResult.filename);
      const resolvedTarball = resolve(packDest, safeFilename);
      
      if (!isContained(packDest, resolvedTarball)) {
        throw new Error(
          `tarball filename contains path traversal: ${packResult.filename}`,
        );
      }
      
      tarballPath = resolvedTarball;
      
      // Verify tarball physically exists
      if (!existsSync(tarballPath)) {
        throw new Error(`tarball file not found at ${tarballPath}`);
      }
      
      checks.push(
        check(
          "pack.create",
          "PACK",
          "pass",
          `${packResult.entryCount} files`,
        ),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      checks.push(check("pack.create", "PACK", "fail", `npm pack failed: ${msg}`));
      return buildResult(manifest, checks);
    }

    // 3. Build tarball info
    const tarballInfo = buildTarballInfo(packResult);

    // 4. Check entry points
    const entryChecks = validateEntries(manifest, tarballInfo.files, targetDir);
    checks.push(...entryChecks);

    // 5. Check bins
    const binChecks = validateBins(manifest, tarballInfo.files, targetDir);
    checks.push(...binChecks);

    // 6. Check dependencies
    const depChecks = validateDependencies(manifest);
    checks.push(...depChecks);

    // 7. Check sensitive files
    const sensitiveChecks = validateSensitiveFiles(tarballInfo.files);
    checks.push(...sensitiveChecks);

    // 8. Install
    let installResult = null;
    if (!options.noInstall) {
      try {
        consumerDir = createTempDir("consumer-");
        installResult = installTarball(
          tarballPath,
          consumerDir,
          manifest,
          tarballInfo.files,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        checks.push(
          check("install.fail", "INSTALL", "fail", `installation failed: ${msg}`),
        );
      }
    }

    const installChecks = validateInstall(
      manifest,
      installResult,
      options.noInstall ?? false,
    );
    checks.push(...installChecks);

    return buildResult(manifest, checks);
  } finally {
    // Cleanup
    if (consumerDir) cleanupPath(consumerDir);
    if (tarballPath) {
      cleanupPath(tarballPath);
    }
    if (packDest && existsSync(packDest)) {
      cleanupPath(packDest);
    }
    // Don't call cleanupAll here — let the CLI handle global cleanup
  }
}

function buildResult(
  manifestOrName: string | { name: string; version: string },
  checks: CheckResult[],
): SmokeResult {
  const name =
    typeof manifestOrName === "string" ? manifestOrName : manifestOrName.name;
  const version =
    typeof manifestOrName === "string" ? "?" : manifestOrName.version;

  const summary = buildSummary(checks);
  return {
    package: { name, version },
    tarball: { filename: "", files: 0, size: 0 },
    checks,
    summary,
    result: summary.failed > 0 ? "fail" : "pass",
  };
}

export { formatJson, formatPretty };
