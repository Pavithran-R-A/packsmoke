import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { CheckResult, PackageManifest, InstallResult } from "./types.js";
import { getBinNames } from "./bins.js";
import { execNpm, NPM_TIMEOUT } from "./npm.js";

export function installTarball(
  tarballPath: string,
  consumerDir: string,
  manifest: PackageManifest,
  _tarballFiles: Array<{ path: string }>,
  envOverride?: Record<string, string>,
): InstallResult {
  mkdirSync(consumerDir, { recursive: true });

  writeFileSync(
    join(consumerDir, "package.json"),
    JSON.stringify(
      {
        name: "packsmoke-consumer",
        version: "1.0.0",
        private: true,
        type: "module",
      },
      null,
      2,
    ),
  );

  const result = execNpm(
    [
      "install",
      tarballPath,
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--bin-links=true",
    ],
    consumerDir,
    NPM_TIMEOUT,
    envOverride,
  );

  if (result.status !== 0) {
    throw new Error(
      `npm install failed (exit ${result.status})${result.stderr ? `\n${result.stderr}` : ""}`,
    );
  }

  // Determine installed package path
  const pkgDir = join(
    consumerDir,
    "node_modules",
    ...manifest.name.split("/"),
  );

  if (!existsSync(pkgDir)) {
    throw new Error(`installed package not found at ${pkgDir}`);
  }

  const installedPkgPath = join(pkgDir, "package.json");
  const installedPkg: PackageManifest = JSON.parse(
    readFileSync(installedPkgPath, "utf-8"),
  );

  // Verify bin shims
  const binNames = getBinNames(manifest);
  const binShims: string[] = [];
  const isWin = process.platform === "win32";

  for (const name of binNames) {
    if (isWin) {
      const shimPath = join(consumerDir, "node_modules", ".bin", `${name}.cmd`);
      binShims.push(shimPath);
    } else {
      const shimPath = join(consumerDir, "node_modules", ".bin", name);
      binShims.push(shimPath);
    }
  }

  return { consumerDir, packageDir: pkgDir, packageJson: installedPkg, binShims };
}

export function validateInstall(
  manifest: PackageManifest,
  installResult: InstallResult | null,
  skip: boolean,
): CheckResult[] {
  const results: CheckResult[] = [];

  if (skip) {
    results.push({
      id: "install.skip",
      category: "INSTALL",
      status: "skip",
      message: "consumer installation skipped (--no-install)",
    });
    return results;
  }

  if (!installResult) {
    results.push({
      id: "install.fail",
      category: "INSTALL",
      status: "fail",
      message: "clean consumer installation failed",
    });
    return results;
  }

  results.push({
    id: "install.success",
    category: "INSTALL",
    status: "pass",
    message: "clean consumer installation succeeded",
  });

  // Verify package metadata
  if (
    installResult.packageJson.name === manifest.name &&
    installResult.packageJson.version === manifest.version
  ) {
    results.push({
      id: "install.metadata",
      category: "INSTALL",
      status: "pass",
      message: `installed package metadata matches (${manifest.name}@${manifest.version})`,
    });
  } else {
    results.push({
      id: "install.metadata",
      category: "INSTALL",
      status: "fail",
      message: `installed package metadata mismatch: expected ${manifest.name}@${manifest.version}, got ${installResult.packageJson.name}@${installResult.packageJson.version}`,
    });
  }

  // Verify bin shims
  const binNames = getBinNames(manifest);
  const isWin = process.platform === "win32";

  for (const name of binNames) {
    const shimPath = isWin
      ? join(
          installResult.consumerDir,
          "node_modules",
          ".bin",
          `${name}.cmd`,
        )
      : join(installResult.consumerDir, "node_modules", ".bin", name);

    if (existsSync(shimPath)) {
      results.push({
        id: `install.bin.${name}`,
        category: "INSTALL",
        status: "pass",
        message: `npm bin shim "${name}" exists (${isWin ? ".cmd" : "POSIX"})`,
      });
    } else {
      results.push({
        id: `install.bin.${name}`,
        category: "INSTALL",
        status: "fail",
        message: `npm bin shim "${name}" is missing (${isWin ? ".cmd" : "POSIX"} path: ${shimPath})`,
      });
    }
  }

  return results;
}
