import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PackageManifest } from "./types.js";

export interface ManifestResult {
  manifest: PackageManifest | null;
  error?: string;
}

export function loadManifest(targetDir: string): ManifestResult {
  const pkgPath = join(targetDir, "package.json");

  if (!existsSync(pkgPath)) {
    return { manifest: null, error: "package.json not found" };
  }

  let raw: string;
  try {
    raw = readFileSync(pkgPath, "utf-8");
  } catch {
    return { manifest: null, error: "cannot read package.json" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { manifest: null, error: "malformed package.json (invalid JSON)" };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { manifest: null, error: "package.json root is not an object" };
  }

  const manifest = parsed as PackageManifest;

  if (!manifest.name || typeof manifest.name !== "string") {
    return { manifest: null, error: "package.json missing required \"name\"" };
  }

  if (!manifest.version || typeof manifest.version !== "string") {
    return {
      manifest: null,
      error: "package.json missing required \"version\"",
    };
  }

  return { manifest };
}
