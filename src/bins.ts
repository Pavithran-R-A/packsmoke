import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CheckResult, PackageManifest, NormalizedFile } from "./types.js";

function getBinEntries(
  manifest: PackageManifest,
): Array<{ name: string; target: string }> {
  if (!manifest.bin) return [];

  if (typeof manifest.bin === "string") {
    const name = manifest.name.startsWith("@")
      ? manifest.name.split("/").pop()!
      : manifest.name;
    return [{ name, target: manifest.bin }];
  }

  return Object.entries(manifest.bin).map(([name, target]) => ({
    name,
    target,
  }));
}

function extractBinName(binName: string): string {
  // For scoped packages like @scope/name, npm creates shims using the last segment
  if (binName.startsWith("@")) {
    const parts = binName.split("/");
    return parts[parts.length - 1] ?? binName;
  }
  return binName;
}

function hasNodeShebang(filePath: string): boolean {
  if (!existsSync(filePath)) return false;
  try {
    const fd = readFileSync(filePath, "utf-8");
    const firstLine = fd.split("\n")[0] ?? "";
    return (
      firstLine.startsWith("#!/usr/bin/env node") ||
      firstLine.startsWith("#!/usr/bin/node") ||
      firstLine.startsWith("#!/bin/env node")
    );
  } catch {
    return false;
  }
}

function isJavaScriptFile(target: string): boolean {
  return /\.(js|mjs|cjs|ts|mts|cts)$/.test(target);
}

export function validateBins(
  manifest: PackageManifest,
  packedFiles: NormalizedFile[],
  targetDir: string,
): CheckResult[] {
  const results: CheckResult[] = [];
  const binEntries = getBinEntries(manifest);
  const packedPaths = new Set(packedFiles.map((f) => f.path));

  if (binEntries.length === 0 && manifest.bin) {
    results.push({
      id: "bin.parse",
      category: "BIN",
      status: "warn",
      message: "bin field is present but could not be parsed",
    });
    return results;
  }

  for (const { name, target } of binEntries) {
    const normalized = target.replace(/^\.\//, "");

    // Check target exists in packed artifact
    if (packedPaths.has(normalized)) {
      results.push({
        id: `bin.${name}.exists`,
        category: "BIN",
        status: "pass",
        message: `bin "${name}" -> ${target}`,
      });
    } else {
      results.push({
        id: `bin.${name}.exists`,
        category: "BIN",
        status: "fail",
        message: `bin "${name}" -> ${target} is missing from packed artifact`,
      });
      continue;
    }

    // Check shebang for JS-like files
    if (isJavaScriptFile(target)) {
      const sourcePath = join(targetDir, target);
      if (hasNodeShebang(sourcePath)) {
        results.push({
          id: `bin.${name}.shebang`,
          category: "BIN",
          status: "pass",
          message: `bin "${name}" has valid Node shebang`,
        });
      } else {
        results.push({
          id: `bin.${name}.shebang`,
          category: "BIN",
          status: "fail",
          message: `bin "${name}" -> ${target} is missing Node shebang (#!/usr/bin/env node)`,
        });
      }
    }
  }

  return results;
}

export function getBinNames(manifest: PackageManifest): string[] {
  return getBinEntries(manifest).map((e) => extractBinName(e.name));
}
