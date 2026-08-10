import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve, basename } from "node:path";
import { tmpdir } from "node:os";
import { execNpm } from "../src/npm.js";
import { runNpmPack } from "../src/pack.js";
import { cleanupAll } from "../src/temp.js";

const FIXTURES = resolve(import.meta.dirname, "fixtures");
const tempDirs: string[] = [];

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

function makeTemp(prefix: string): string {
  const dir = join(tmpdir(), `${prefix}-${Math.random().toString(36).slice(2)}`);
  mkdirSync(dir, { recursive: true });
  tempDirs.push(dir);
  return dir;
}

describe("lifecycle script safety", () => {
  const fixtureDir = join(FIXTURES, "lifecycle");
  const sentinelPre = join(fixtureDir, "prepack-sentinel.txt");
  const sentinelPost = join(fixtureDir, "postinstall-sentinel.txt");

  beforeAll(() => {
    if (existsSync(sentinelPre)) rmSync(sentinelPre);
    if (existsSync(sentinelPost)) rmSync(sentinelPost);
  });

  afterAll(() => {
    if (existsSync(sentinelPre)) rmSync(sentinelPre);
    if (existsSync(sentinelPost)) rmSync(sentinelPost);
  });

  it("prepack sentinel is NOT created during npm pack --ignore-scripts", async () => {
    const packDest = makeTemp("lifecycle-pack");
    runNpmPack(fixtureDir, packDest);
    expect(existsSync(sentinelPre)).toBe(false);
  });

  it("postinstall sentinel is NOT created during consumer install --ignore-scripts", async () => {
    const packDest = makeTemp("lifecycle-pack2");
    const packResult = runNpmPack(fixtureDir, packDest);
    const tarballPath = join(packDest, basename(packResult.filename));

    const consumerDir = makeTemp("lifecycle-consumer");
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

    execNpm(
      [
        "install",
        tarballPath,
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "--bin-links=true",
      ],
      consumerDir,
    );

    expect(existsSync(sentinelPost)).toBe(false);
  });
});
