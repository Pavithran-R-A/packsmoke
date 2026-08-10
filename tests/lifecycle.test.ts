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
  const sentinelPrepack = join(fixtureDir, "prepack-sentinel.txt");
  const sentinelPrepare = join(fixtureDir, "prepare-sentinel.txt");
  const sentinelPostpack = join(fixtureDir, "postpack-sentinel.txt");
  const sentinelPostinstall = join(fixtureDir, "postinstall-sentinel.txt");

  beforeAll(() => {
    if (existsSync(sentinelPrepack)) rmSync(sentinelPrepack);
    if (existsSync(sentinelPrepare)) rmSync(sentinelPrepare);
    if (existsSync(sentinelPostpack)) rmSync(sentinelPostpack);
    if (existsSync(sentinelPostinstall)) rmSync(sentinelPostinstall);
  });

  afterAll(() => {
    if (existsSync(sentinelPrepack)) rmSync(sentinelPrepack);
    if (existsSync(sentinelPrepare)) rmSync(sentinelPrepare);
    if (existsSync(sentinelPostpack)) rmSync(sentinelPostpack);
    if (existsSync(sentinelPostinstall)) rmSync(sentinelPostinstall);
  });

  it("prepack sentinel is NOT created during npm pack --ignore-scripts", () => {
    const packDest = makeTemp("lifecycle-pack");
    runNpmPack(fixtureDir, packDest);
    expect(existsSync(sentinelPrepack)).toBe(false);
  });

  it("prepare sentinel is NOT created during npm pack --ignore-scripts", () => {
    const packDest = makeTemp("lifecycle-pack-prepare");
    runNpmPack(fixtureDir, packDest);
    expect(existsSync(sentinelPrepare)).toBe(false);
  });

  it("postpack sentinel is NOT created during npm pack --ignore-scripts", () => {
    const packDest = makeTemp("lifecycle-pack-postpack");
    runNpmPack(fixtureDir, packDest);
    expect(existsSync(sentinelPostpack)).toBe(false);
  });

  it("postinstall sentinel is NOT created during consumer install --ignore-scripts", () => {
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

    expect(existsSync(sentinelPostinstall)).toBe(false);
  });
});
