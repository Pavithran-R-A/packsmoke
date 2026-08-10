import { describe, it, expect, afterAll } from "vitest";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { runCli } from "./cli-helpers.js";

const specialPaths: string[] = [];

afterAll(() => {
  for (const p of specialPaths) {
    if (existsSync(p)) {
      rmSync(p, { recursive: true, force: true });
    }
  }
});

function makeFixtureWithSpaces(): string {
  const base = join(
    tmpdir(),
    `pack smoke fixture ${Math.random().toString(36).slice(2)}`,
  );
  mkdirSync(base, { recursive: true });
  specialPaths.push(base);

  writeFileSync(
    join(base, "package.json"),
    JSON.stringify(
      {
        name: "@packsmoke-fixtures/special-spaces",
        version: "1.0.0",
        description: "Special path fixture with spaces",
        type: "module",
        main: "./index.js",
        license: "MIT",
      },
      null,
      2,
    ),
  );
  writeFileSync(
    join(base, "index.js"),
    "module.exports = {};\n",
  );
  writeFileSync(join(base, "README.md"), "# test\n");
  writeFileSync(
    join(base, "LICENSE"),
    "MIT License\ntest\n",
  );
  return base;
}

function makeFixtureWithAmpersand(): string {
  if (process.platform !== "win32") {
    return "";
  }
  const base = join(
    tmpdir(),
    `pack&smoke-fixture ${Math.random().toString(36).slice(2)}`,
  );
  mkdirSync(base, { recursive: true });
  specialPaths.push(base);

  writeFileSync(
    join(base, "package.json"),
    JSON.stringify(
      {
        name: "@packsmoke-fixtures/special-ampersand",
        version: "1.0.0",
        description: "Special path fixture with ampersand",
        type: "module",
        main: "./index.js",
        license: "MIT",
      },
      null,
      2,
    ),
  );
  writeFileSync(join(base, "index.js"), "module.exports = {};\n");
  writeFileSync(join(base, "README.md"), "# test\n");
  writeFileSync(
    join(base, "LICENSE"),
    "MIT License\ntest\n",
  );
  return base;
}

function makeFixtureWithParentheses(): string {
  if (process.platform !== "win32") {
    return "";
  }
  const base = join(
    tmpdir(),
    `pack(smoke)-fixture ${Math.random().toString(36).slice(2)}`,
  );
  mkdirSync(base, { recursive: true });
  specialPaths.push(base);

  writeFileSync(
    join(base, "package.json"),
    JSON.stringify(
      {
        name: "@packsmoke-fixtures/special-parens",
        version: "1.0.0",
        description: "Special path fixture with parentheses",
        type: "module",
        main: "./index.js",
        license: "MIT",
      },
      null,
      2,
    ),
  );
  writeFileSync(join(base, "index.js"), "module.exports = {};\n");
  writeFileSync(join(base, "README.md"), "# test\n");
  writeFileSync(
    join(base, "LICENSE"),
    "MIT License\ntest\n",
  );
  return base;
}

describe("special-character path handling", () => {
  it("handles paths with spaces", () => {
    const fixtureDir = makeFixtureWithSpaces();
    const result = runCli([fixtureDir, "--no-install", "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.result).toBe("pass");
  });

  it("handles paths with spaces and runs install", () => {
    const fixtureDir = makeFixtureWithSpaces();
    const result = runCli([fixtureDir, "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.result).toBe("pass");
    expect(parsed.summary.failed).toBe(0);
  });
});

describe("Windows shell metacharacter paths", () => {
  const isWin = process.platform === "win32";

  it("handles paths with ampersand (Windows only)", () => {
    if (!isWin) {
      return;
    }
    const fixtureDir = makeFixtureWithAmpersand();
    if (!fixtureDir) return;
    const result = runCli([fixtureDir, "--no-install", "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.result).toBe("pass");
  });

  it("handles paths with parentheses (Windows only)", () => {
    if (!isWin) {
      return;
    }
    const fixtureDir = makeFixtureWithParentheses();
    if (!fixtureDir) return;
    const result = runCli([fixtureDir, "--no-install", "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.result).toBe("pass");
  });
});
