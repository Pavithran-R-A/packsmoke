import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let tempRoot: string | null = null;

export function ensureTempRoot(): string {
  if (tempRoot && existsSync(tempRoot)) {
    return tempRoot;
  }
  tempRoot = mkdtempSync(join(tmpdir(), "packsmoke-"));
  return tempRoot;
}

export function createTempDir(prefix: string): string {
  const root = ensureTempRoot();
  return mkdtempSync(join(root, prefix));
}

export function createTempSubdir(parent: string, prefix: string): string {
  return mkdtempSync(join(parent, prefix));
}

export function cleanupAll(): void {
  if (tempRoot && existsSync(tempRoot)) {
    try {
      rmSync(tempRoot, { recursive: true, force: true });
    } catch {
      // best effort
    }
    tempRoot = null;
  }
}

export function cleanupPath(p: string): void {
  if (existsSync(p)) {
    try {
      rmSync(p, { recursive: true, force: true });
    } catch {
      // best effort
    }
  }
}
