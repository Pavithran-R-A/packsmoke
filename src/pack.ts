import { existsSync, mkdirSync } from "node:fs";
import type { PackResult, TarballInfo } from "./types.js";
import { execNpm } from "./npm.js";

export function runNpmPack(
  targetDir: string,
  destDir: string,
): PackResult {
  if (!existsSync(destDir)) {
    mkdirSync(destDir, { recursive: true });
  }

  const result = execNpm(
    ["pack", "--json", "--ignore-scripts", "--pack-destination", destDir],
    targetDir,
  );

  const stdout = result.stdout;
  const stderr = result.stderr;
  if (result.status !== 0) {
    const detail = stderr ? `\n${stderr}` : "";
    throw new Error(`npm pack failed (exit ${result.status})${detail}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error(
      `npm pack produced non-JSON output: ${stdout.slice(0, 200)}`,
    );
  }

  const entries = Array.isArray(parsed) ? parsed : [parsed];
  const first = entries[0];
  if (!first || typeof first !== "object") {
    throw new Error("npm pack JSON output is empty or malformed");
  }

  const filename: string | undefined = first.filename;
  if (!filename) {
    throw new Error("npm pack JSON output missing filename");
  }

  const files: Array<{ path: string; size: number }> =
    first.files ?? first.unpackedFiles ?? [];

  return {
    filename,
    files: files.map((f: { path: string; size: number }) => ({
      path: f.path,
      size: f.size ?? 0,
    })),
    fileSize: first.fileSize ?? first.size ?? 0,
    unpackedSize: first.unpackedSize ?? 0,
    entryCount: files.length,
  };
}

export function normalizeFilePath(raw: string): string {
  let p = raw;
  // normalize to forward slashes first
  p = p.replace(/\\/g, "/");
  // remove leading slash
  if (p.startsWith("/")) {
    p = p.slice(1);
  }
  // remove npm's package/ tar prefix
  if (p.startsWith("package/")) {
    p = p.slice("package/".length);
  }
  // remove leading ./
  if (p.startsWith("./")) {
    p = p.slice(2);
  }
  return p;
}

export function buildTarballInfo(packResult: PackResult): TarballInfo {
  return {
    filename: packResult.filename,
    files: packResult.files.map((f) => ({
      path: normalizeFilePath(f.path),
      size: f.size,
    })),
    fileCount: packResult.entryCount,
    totalSize: packResult.unpackedSize,
  };
}
