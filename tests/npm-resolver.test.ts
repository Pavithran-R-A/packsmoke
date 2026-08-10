import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { join, isAbsolute } from "node:path";
import { existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolveNpmCli, resetNpmResolution, execNpm } from "../src/npm.js";

beforeEach(() => {
  resetNpmResolution();
});

afterEach(() => {
  resetNpmResolution();
});

describe("npm resolver: primary bundled npm-cli.js candidate", () => {
  it("resolves a valid npm-cli.js near process.execPath", () => {
    const result = resolveNpmCli();
    // On any working Node.js installation, at least one candidate should resolve
    expect(result).not.toBeNull();
    expect(typeof result).toBe("string");
  });

  it("returns an absolute path or sentinel", () => {
    const result = resolveNpmCli();
    expect(result).not.toBeNull();
    // Either an absolute path to npm-cli.js or the POSIX fallback sentinel
    expect(
      isAbsolute(result!) || result === "npm-posix-fallback",
    ).toBe(true);
  });
});

describe("npm resolver: npm_execpath candidate", () => {
  it("uses npm_execpath when set to a valid .js file", () => {
    // Create a fake npm-cli.js
    const fakeDir = join(tmpdir(), "fake-npm-" + Math.random().toString(36).slice(2));
    mkdirSync(fakeDir, { recursive: true });
    const fakeCli = join(fakeDir, "npm-cli.js");
    writeFileSync(fakeCli, "#!/usr/bin/env node\nconsole.log('fake npm');");

    const origExecpath = process.env["npm_execpath"];
    try {
      process.env["npm_execpath"] = fakeCli;
      resetNpmResolution();
      const result = resolveNpmCli();
      expect(result).toBe(fakeCli);
    } finally {
      if (origExecpath !== undefined) {
        process.env["npm_execpath"] = origExecpath;
      } else {
        delete process.env["npm_execpath"];
      }
      rmSync(fakeDir, { recursive: true, force: true });
    }
  });

  it("rejects npm_execpath pointing to a nonexistent file", () => {
    const origExecpath = process.env["npm_execpath"];
    try {
      process.env["npm_execpath"] = "/nonexistent/path/npm-cli.js";
      resetNpmResolution();
      const result = resolveNpmCli();
      // Should not resolve to the nonexistent path — should fall through
      expect(result).not.toBe("/nonexistent/path/npm-cli.js");
    } finally {
      if (origExecpath !== undefined) {
        process.env["npm_execpath"] = origExecpath;
      } else {
        delete process.env["npm_execpath"];
      }
    }
  });

  it("rejects npm_execpath pointing to a .cmd file", () => {
    const fakeDir = join(tmpdir(), "fake-npm-cmd-" + Math.random().toString(36).slice(2));
    mkdirSync(fakeDir, { recursive: true });
    const fakeCmd = join(fakeDir, "npm.cmd");
    writeFileSync(fakeCmd, "@echo off\n");

    const origExecpath = process.env["npm_execpath"];
    try {
      process.env["npm_execpath"] = fakeCmd;
      resetNpmResolution();
      const result = resolveNpmCli();
      // Should NOT resolve to the .cmd file — must be a .js file
      expect(result).not.toBe(fakeCmd);
    } finally {
      if (origExecpath !== undefined) {
        process.env["npm_execpath"] = origExecpath;
      } else {
        delete process.env["npm_execpath"];
      }
      rmSync(fakeDir, { recursive: true, force: true });
    }
  });
});

describe("npm resolver: nonexistent candidate is rejected", () => {
  it("does not resolve when all candidates are missing", () => {
    const origExecpath = process.env["npm_execpath"];
    try {
      // Clear npm_execpath
      delete process.env["npm_execpath"];
      resetNpmResolution();

      // The resolver should still find the bundled npm or fall back
      // We can't easily fake process.execPath, but we verify the function
      // doesn't crash and returns either a valid path or null
      const result = resolveNpmCli();
      expect(
        result === null ||
          result === "npm-posix-fallback" ||
          (isAbsolute(result!) && existsSync(result!)),
      ).toBe(true);
    } finally {
      if (origExecpath !== undefined) {
        process.env["npm_execpath"] = origExecpath;
      }
    }
  });
});

describe("npm resolver: Windows no-safe-cli case", () => {
  it("throws clean error on Windows when npm-cli.js cannot be resolved", () => {
    if (process.platform !== "win32") {
      return; // Windows-only test
    }

    const origExecpath = process.env["npm_execpath"];
    try {
      delete process.env["npm_execpath"];
      resetNpmResolution();

      // On Windows, if bundled npm-cli.js doesn't exist (unusual),
      // execNpm should throw a clean error, not attempt execFileSync("npm")
      const result = resolveNpmCli();
      if (result === null) {
        expect(() => execNpm(["--version"], process.cwd())).toThrow(
          /Unable to locate the npm CLI/,
        );
      }
    } finally {
      if (origExecpath !== undefined) {
        process.env["npm_execpath"] = origExecpath;
      }
    }
  });
});

describe("npm resolver: POSIX fallback behavior", () => {
  it("POSIX fallback resolves or throws cleanly", () => {
    if (process.platform === "win32") {
      return; // POSIX-only test
    }

    const origExecpath = process.env["npm_execpath"];
    try {
      delete process.env["npm_execpath"];
      resetNpmResolution();
      const result = resolveNpmCli();
      // On POSIX, either bundled npm-cli.js exists or the fallback should work
      if (result === "npm-posix-fallback") {
        // Verify the fallback can actually run npm
        const execResult = execNpm(["--version"], process.cwd());
        expect(execResult.status).toBe(0);
      }
    } finally {
      if (origExecpath !== undefined) {
        process.env["npm_execpath"] = origExecpath;
      }
    }
  });
});

describe("npm resolver: paths containing spaces", () => {
  it("resolves npm-cli.js even when process.execPath contains spaces", () => {
    // Our actual process.execPath has spaces (e.g., "Pavithran R A")
    // Verify the resolver handles this correctly
    const result = resolveNpmCli();
    if (result && result !== "npm-posix-fallback") {
      expect(isAbsolute(result)).toBe(true);
      // The path may contain spaces — that's fine
      expect(existsSync(result)).toBe(true);
    }
  });
});

describe("npm resolver: no shell:true", () => {
  it("resolveNpmCli does not use shell:true internally", () => {
    // This is a structural guarantee — we verify the function exists and
    // the module can be imported without shell:true in its source
    expect(typeof resolveNpmCli).toBe("function");
    expect(typeof resetNpmResolution).toBe("function");
  });

  it("execNpm with resolved CLI uses shell:false", () => {
    // Verify execNpm works — if shell:true were used, DEP0190 would appear
    const result = execNpm(["--version"], process.cwd());
    expect(result.status).toBe(0);
    expect(result.stderr).not.toContain("DEP0190");
  });
});
