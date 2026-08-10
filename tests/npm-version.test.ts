import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { join } from "node:path";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import {
  parseNpmMajor,
  checkNpmVersion,
  resetNpmResolution,
  REQUIRED_NPM_MAJOR,
} from "../src/npm.js";

beforeEach(() => {
  resetNpmResolution();
});

afterEach(() => {
  resetNpmResolution();
});

describe("parseNpmMajor", () => {
  it("parses 11.0.0", () => {
    expect(parseNpmMajor("11.0.0")).toBe(11);
  });

  it("parses 11.19.0", () => {
    expect(parseNpmMajor("11.19.0")).toBe(11);
  });

  it("parses 12.0.2", () => {
    expect(parseNpmMajor("12.0.2")).toBe(12);
  });

  it("parses 10.9.4", () => {
    expect(parseNpmMajor("10.9.4")).toBe(10);
  });

  it("parses 9.0.0", () => {
    expect(parseNpmMajor("9.0.0")).toBe(9);
  });

  it("parses 11.0.0-beta.1", () => {
    expect(parseNpmMajor("11.0.0-beta.1")).toBe(11);
  });

  it("parses 11.0.0-alpha.0", () => {
    expect(parseNpmMajor("11.0.0-alpha.0")).toBe(11);
  });

  it("returns null for empty string", () => {
    expect(parseNpmMajor("")).toBeNull();
  });

  it("returns null for whitespace only", () => {
    expect(parseNpmMajor("   ")).toBeNull();
  });

  it("returns null for non-version string", () => {
    expect(parseNpmMajor("not-a-version")).toBeNull();
  });

  it("returns null for malformed output", () => {
    expect(parseNpmMajor("abc.def.ghi")).toBeNull();
  });
});

describe("checkNpmVersion", () => {
  it("returns ok=true when npm >= 11", () => {
    const result = checkNpmVersion();
    expect(result.ok).toBe(true);
    expect(result.major).toBeGreaterThanOrEqual(REQUIRED_NPM_MAJOR);
    expect(typeof result.raw).toBe("string");
    expect(result.raw.length).toBeGreaterThan(0);
  });

  it("includes the raw version string", () => {
    const result = checkNpmVersion();
    expect(result.raw).toMatch(/^\d+\.\d+\.\d+/);
  });
});

describe("npm version guard: simulated npm 10 rejection", () => {
  it("rejects fake npm 10 CLI before packing", async () => {
    const fakeDir = join(
      tmpdir(),
      `fake-npm10-${Math.random().toString(36).slice(2)}`,
    );
    mkdirSync(fakeDir, { recursive: true });

    const fakeCli = join(fakeDir, "npm-cli.js");
    writeFileSync(
      fakeCli,
      `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args.includes("--version")) {
  process.stdout.write("10.9.4\\n");
  process.exit(0);
}
// For any other command, succeed silently
process.exit(0);
`,
    );

    try {
      const origExecpath = process.env["npm_execpath"];
      try {
        process.env["npm_execpath"] = fakeCli;
        resetNpmResolution();

        const result = checkNpmVersion();
        expect(result.ok).toBe(false);
        expect(result.major).toBe(10);
        expect(result.error).toContain("npm >=11");
        expect(result.error).toContain("npm 10");
      } finally {
        if (origExecpath !== undefined) {
          process.env["npm_execpath"] = origExecpath;
        } else {
          delete process.env["npm_execpath"];
        }
      }
    } finally {
      rmSync(fakeDir, { recursive: true, force: true });
    }
  });
});
